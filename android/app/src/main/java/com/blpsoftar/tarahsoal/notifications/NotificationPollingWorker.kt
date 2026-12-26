package com.blpsoftar.tarahsoal.notifications

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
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
        const val EXTRA_OPEN_TARGET = "tarahsoal_open_target"
        private const val WORK_NAME = "tarahsoal_notification_poll"
        private const val IMMEDIATE_WORK_NAME = "tarahsoal_notification_poll_now"
        private const val PREFS_NAME = "tarahsoal_notif_prefs"
        private const val KEY_LAST_NOTIFIED_ID = "last_notified_notif_id"
        private const val KEY_LAST_READ_ID = "last_read_notif_id"
        private const val KEY_SHOWN_KEYS = "shown_notif_dedupe_v1"
        private const val DEDUPE_TTL_MS = 6L * 60L * 60L * 1000L // 6 hours
        private val dedupeLock = Any()

        fun isExternalWebUrl(linkUrl: String): Boolean {
            val s = linkUrl.trim()
            return s.startsWith("https://", ignoreCase = true) || s.startsWith("http://", ignoreCase = true)
        }

        fun isInAppTarget(linkUrl: String): Boolean {
            return linkUrl.trim().startsWith("app://", ignoreCase = true)
        }

        fun inAppTargetLabel(linkUrl: String): String = when (linkUrl.trim().lowercase()) {
            "app://notifications" -> "صندوق اعلان‌ها"
            "app://exams", "app://builder" -> "آزمون‌ها و طراح سوال"
            "app://bank" -> "بانک سوالات عمومی"
            "app://colleagues" -> "همکاران و اشتراک‌گذاری"
            "app://plans" -> "پلن و اشتراک"
            "app://settings", "app://profile" -> "تنظیمات و پروفایل"
            else -> "صفحه اصلی اپلیکیشن"
        }

        /**
         * Builds the tap Intent shared by both FCM push and polling notifications:
         * - http/https opens strictly in an external browser (never intercepted by the app)
         * - empty or app:// opens MainActivity directly on the requested in-app screen
         */
        fun buildTapIntent(context: Context, linkUrl: String): Intent {
            val clean = linkUrl.trim()
            if (isExternalWebUrl(clean)) {
                return Intent(Intent.ACTION_VIEW, Uri.parse(clean)).apply {
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
            }
            return Intent(context, MainActivity::class.java).apply {
                if (isInAppTarget(clean)) {
                    putExtra(EXTRA_OPEN_TARGET, clean.lowercase())
                }
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
        }

        /**
         * Atomically checks whether a notification (by numeric ID or title+body signature)
         * was already shown via FCM, foreground polling, or WorkManager.
         * Returns true ONLY ONCE per unique notification so every user receives strictly 1 alert.
         */
        fun claimNotificationForDisplay(
            context: Context,
            notificationId: String,
            title: String,
            body: String
        ): Boolean = synchronized(dedupeLock) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val raw = prefs.getString(KEY_SHOWN_KEYS, "").orEmpty()
            val entries = LinkedHashMap<String, Long>()
            if (raw.isNotBlank()) {
                raw.split(";").forEach { part ->
                    val sep = part.lastIndexOf('=')
                    if (sep > 0) {
                        val k = part.substring(0, sep)
                        val ts = part.substring(sep + 1).toLongOrNull() ?: 0L
                        if (now - ts < DEDUPE_TTL_MS) {
                            entries[k] = ts
                        }
                    }
                }
            }

            val cleanId = notificationId.trim()
            val idKey = if (cleanId.isNotEmpty()) "id:$cleanId" else ""
            val sigHash = (title.trim() + "||" + body.trim()).hashCode().toUInt().toString(16)
            val sigKey = "sig:$sigHash"

            if ((idKey.isNotEmpty() && entries.containsKey(idKey)) || entries.containsKey(sigKey)) {
                return false
            }

            if (idKey.isNotEmpty()) {
                entries[idKey] = now
                cleanId.toLongOrNull()?.let { numId ->
                    val curLast = prefs.getLong(KEY_LAST_NOTIFIED_ID, -1L)
                    if (numId > curLast) {
                        prefs.edit().putLong(KEY_LAST_NOTIFIED_ID, numId).apply()
                    }
                }
            }
            entries[sigKey] = now

            // Keep latest 120 entries bounded
            val trimmed = entries.entries.toList().takeLast(120)
            val serialized = trimmed.joinToString(";") { "${it.key}=${it.value}" }
            prefs.edit().putString(KEY_SHOWN_KEYS, serialized).apply()
            return true
        }

        fun buildNotifTag(notificationId: String, title: String, body: String): String {
            val cleanId = notificationId.trim().replace(Regex("[^a-zA-Z0-9_-]"), "")
            if (cleanId.isNotEmpty()) return "tarah_notif_$cleanId"
            val hash = (title.trim() + "||" + body.trim()).hashCode().toUInt().toString(16)
            return "tarah_notif_$hash"
        }

        fun stableNotifIntId(tag: String): Int {
            return 10000 + (Math.abs(tag.hashCode().toLong()) % 50000L).toInt()
        }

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
         * Shows heads-up system notifications for any item newer than last_notified_notif_id
         * that has NOT already been displayed via FCM push.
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
                var shown = 0
                if (notifyLatestOnFirstRun) {
                    ensureChannel(context)
                    if (showSystemNotification(context, valid.last().second)) shown = 1
                }
                setLastNotifiedId(context, maxId)
                return shown
            }

            val fresh = valid.filter { it.first > lastNotified }.map { it.second }
            var shownCount = 0
            if (fresh.isNotEmpty()) {
                ensureChannel(context)
                fresh.takeLast(3).forEach { item ->
                    if (showSystemNotification(context, item)) shownCount++
                }
                setLastNotifiedId(context, maxId)
            }
            return shownCount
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

        private fun showSystemNotification(context: Context, item: AppNotificationItem): Boolean {
            if (!hasNotificationPermission(context)) return false
            val title = item.title.ifBlank { "اعلان جدید طراح سوال" }
            val body = item.body
            if (!claimNotificationForDisplay(context, item.id, title, body)) return false

            val tag = buildNotifTag(item.id, title, body)
            val stableId = stableNotifIntId(tag)
            val tapIntent = buildTapIntent(context, item.linkUrl)
            val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val pendingIntent = PendingIntent.getActivity(context, stableId, tapIntent, pendingFlags)

            val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher_round)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            return runCatching {
                NotificationManagerCompat.from(context).notify(tag, stableId, notif)
                true
            }.getOrDefault(false)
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
