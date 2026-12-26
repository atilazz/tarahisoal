package com.blpsoftar.tarahsoal.notifications

import android.Manifest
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
import androidx.work.NetworkType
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
 * Direct background notification checker using AndroidX WorkManager.
 * Fetches announcements straight from the user's server (works cleanly in Iran
 * even without Firebase / Google Play Services / VPN).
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
        if (list.isEmpty()) return Result.success()

        val maxId = list.mapNotNull { it.id.toLongOrNull() }.maxOrNull() ?: return Result.success()
        val lastSeen = getLastSeenId(context)

        // First run: remember latest ID so old announcements don't spam the user
        if (lastSeen < 0L) {
            setLastSeenId(context, maxId)
            return Result.success()
        }

        val fresh = list
            .filter { (it.id.toLongOrNull() ?: 0L) > lastSeen }
            .sortedBy { it.id.toLongOrNull() ?: 0L }

        if (fresh.isNotEmpty()) {
            ensureChannel(context)
            fresh.takeLast(3).forEach { item ->
                showSystemNotification(context, item)
            }
            setLastSeenId(context, maxId)
        }
        return Result.success()
    }

    private fun showSystemNotification(context: Context, item: AppNotificationItem) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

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
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        runCatching {
            NotificationManagerCompat.from(context).notify(item.id.hashCode(), notif)
        }
    }

    companion object {
        const val CHANNEL_ID = "tarahsoal_announcements"
        private const val WORK_NAME = "tarahsoal_notification_poll"
        private const val PREFS_NAME = "tarahsoal_notif_prefs"
        private const val KEY_LAST_SEEN_ID = "last_seen_notif_id"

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

        fun markSeenFromForeground(context: Context, list: List<AppNotificationItem>) {
            val maxId = list.mapNotNull { it.id.toLongOrNull() }.maxOrNull() ?: return
            if (maxId > getLastSeenId(context)) {
                setLastSeenId(context, maxId)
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
                    }
                    nm.createNotificationChannel(ch)
                }
            }
        }

        private fun getLastSeenId(context: Context): Long {
            return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getLong(KEY_LAST_SEEN_ID, -1L)
        }

        private fun setLastSeenId(context: Context, id: Long) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putLong(KEY_LAST_SEEN_ID, id)
                .apply()
        }
    }
}
