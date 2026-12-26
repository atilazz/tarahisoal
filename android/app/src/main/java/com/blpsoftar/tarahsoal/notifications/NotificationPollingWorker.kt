package com.blpsoftar.tarahsoal.notifications

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.blpsoftar.tarahsoal.MainActivity
import com.blpsoftar.tarahsoal.R
import com.blpsoftar.tarahsoal.data.AppNotificationItem
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.TarrahRepository
import kotlinx.coroutines.flow.first
import java.util.concurrent.TimeUnit

/**
 * Direct notification engine using AndroidX WorkManager + foreground polling.
 * Fetches announcements straight from the user's server (works reliably in Iran
 * with zero Firebase / Google Play Services / FCM / VPN dependency).
 */
class NotificationPollingWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val context = applicationContext
        val sessionManager = SessionManager(context)
        val session = runCatching { sessionManager.stateFlow.first() }.getOrNull() ?: return Result.success()
        if (!session.isLoggedIn || session.token.isBlank()) {
            return Result.success()
        }

        val repository = TarrahRepository(sessionManager, context)
        val list = repository.fetchNotifications().getOrElse {
            return Result.success()
        }
        processIncomingNotifications(context, list, notifyLatestOnFirstRun = false)
        return Result.success()
    }

    companion object {
        const val CHANNEL_ID = "tarahsoal_announcements_v2"
        private const val WORK_NAME = "tarahsoal_notification_poll"
        private const val IMMEDIATE_WORK_NAME = "tarahsoal_notification_poll_now"
        private const val PREFS_NAME = "tarahsoal_notif_prefs"
        private const val KEY_LAST_NOTIFIED_ID = "last_notified_notif_id"
        private const val KEY_LAST_READ_ID = "last_read_notif_id"

        fun schedule(context: Context) {
            ensureChannel(context)
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = PeriodicWorkRequestBuilder<NotificationPollingWorker>(15, TimeUnit.MINUTES)
                .setConstraints(constraints)
                .build()
            runCatching {
                WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                    WORK_NAME,
                    ExistingPeriodicWorkPolicy.KEEP,
                    req
                )
            }
        }

        fun pollNow(context: Context) {
            ensureChannel(context)
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = OneTimeWorkRequestBuilder<NotificationPollingWorker>()
                .setConstraints(constraints)
                .build()
            runCatching {
                WorkManager.getInstance(context).enqueueUniqueWork(
                    IMMEDIATE_WORK_NAME,
                    ExistingWorkPolicy.REPLACE,
                    req
                )
            }
        }

        fun hasNotificationPermission(context: Context): Boolean {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) return false
            }
            return NotificationManagerCompat.from(context).areNotificationsEnabled()
        }

        /**
         * Shows heads-up system notifications for any item newer than last_notified_notif_id.
         * Never marks notifications as "read" so the bell badge stays accurate until opened.
         */
        fun processIncomingNotifications(
            context: Context,
            list: List<AppNotificationItem>,
            notifyLatestOnFirstRun: Boolean = true
        ): Int {
            if (list.isEmpty()) return 0
            val valid = list.mapNotNull { item ->
                item.id.toLongOrNull()?.let { idNum -> idNum to item }
            }.sortedBy { it.first }
            if (valid.isEmpty()) return 0

            val maxId = valid.last().first
            val lastNotified = getLastNotifiedId(context)

            if (lastNotified < 0L) {
                if (notifyLatestOnFirstRun) {
                    ensureChannel(context)
                    showSystemNotification(context, valid.last().second)
                }
                setLastNotifiedId(context, maxId)
                return if (notifyLatestOnFirstRun) 1 else 0
            }

            val fresh = valid.filter { it.first > lastNotified }.map { it.second }
            if (fresh.isNotEmpty()) {
                ensureChannel(context)
                fresh.takeLast(3).forEach { item ->
                    showSystemNotification(context, item)
                }
                setLastNotifiedId(context, maxId)
            }
            return fresh.size
        }

        fun getUnreadCount(context: Context, list: List<AppNotificationItem>): Int {
            val lastRead = getLastReadId(context)
            return list.count { (it.id.toLongOrNull() ?: 0L) > lastRead }
        }

        fun markAllRead(context: Context, list: List<AppNotificationItem>) {
            val maxId = list.mapNotNull { it.id.toLongOrNull() }.maxOrNull() ?: return
            if (maxId > getLastReadId(context)) {
                setLastReadId(context, maxId)
            }
            if (maxId > getLastNotifiedId(context)) {
                setLastNotifiedId(context, maxId)
            }
        }

        private fun showSystemNotification(context: Context, item: AppNotificationItem) {
            if (!hasNotificationPermission(context)) return

            val tapIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val pendingIntent = PendingIntent.getActivity(
                context,
                item.id.hashCode(),
                tapIntent,
                pendingFlags
            )

            val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher_round)
                .setContentTitle(item.title.ifBlank { "اعلان جدید طراح سوال" })
                .setContentText(item.body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(item.body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            runCatching {
                NotificationManagerCompat.from(context).notify(item.id.hashCode(), notif)
            }
        }

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
                if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                    val ch = NotificationChannel(
                        CHANNEL_ID,
                        "اعلان‌های طراح سوال",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "دریافت مستقیم اطلاعیه‌ها و پیام‌های مدیریت سامانه"
                        enableVibration(true)
                        enableLights(true)
                        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    }
                    nm.createNotificationChannel(ch)
                }
            }
        }

        private fun getLastNotifiedId(context: Context): Long {
            return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getLong(KEY_LAST_NOTIFIED_ID, -1L)
        }

        private fun setLastNotifiedId(context: Context, id: Long) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putLong(KEY_LAST_NOTIFIED_ID, id)
                .apply()
        }

        private fun getLastReadId(context: Context): Long {
            return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getLong(KEY_LAST_READ_ID, 0L)
        }

        private fun setLastReadId(context: Context, id: Long) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putLong(KEY_LAST_READ_ID, id)
                .apply()
        }
    }
}
