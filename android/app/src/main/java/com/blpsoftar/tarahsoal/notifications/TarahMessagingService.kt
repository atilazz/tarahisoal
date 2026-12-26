package com.blpsoftar.tarahsoal.notifications

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.blpsoftar.tarahsoal.BuildConfig
import com.blpsoftar.tarahsoal.MainActivity
import com.blpsoftar.tarahsoal.R
import com.blpsoftar.tarahsoal.data.SessionManager
import com.blpsoftar.tarahsoal.data.TarrahRepository
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

/**
 * Receives instant Firebase Cloud Messaging (FCM HTTP v1) push notifications
 * relayed via Cloudflare Worker — works even when the app is completely closed.
 */
class TarahMessagingService : FirebaseMessagingService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val clean = token.trim()
        if (clean.length < 10) return
        savePendingToken(applicationContext, clean)
        serviceScope.launch {
            runCatching {
                val sessionManager = SessionManager(applicationContext)
                val session = sessionManager.stateFlow.first()
                if (session.isLoggedIn && session.token.isNotBlank()) {
                    val repo = TarrahRepository(sessionManager, applicationContext)
                    repo.registerPushToken(clean).onSuccess {
                        markTokenSynced(applicationContext, clean)
                    }
                }
            }
        }
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        val title = remoteMessage.notification?.title?.takeIf { it.isNotBlank() }
            ?: remoteMessage.data["title"]?.takeIf { it.isNotBlank() }
            ?: "اعلان جدید طراح سوال"
        val body = remoteMessage.notification?.body?.takeIf { it.isNotBlank() }
            ?: remoteMessage.data["body"]?.takeIf { it.isNotBlank() }
            ?: return
        val linkUrl = remoteMessage.data["linkUrl"]?.trim().orEmpty()
        val notificationId = remoteMessage.data["notificationId"]?.trim().orEmpty()

        showPushNotification(applicationContext, notificationId, title, body, linkUrl)
    }

    private fun showPushNotification(
        context: Context,
        notificationId: String,
        title: String,
        body: String,
        linkUrl: String
    ) {
        if (!NotificationPollingWorker.hasNotificationPermission(context)) return
        NotificationPollingWorker.ensureChannel(context)
        if (!NotificationPollingWorker.claimNotificationForDisplay(context, notificationId, title, body)) {
            return
        }

        val tag = NotificationPollingWorker.buildNotifTag(notificationId, title, body)
        val stableId = NotificationPollingWorker.stableNotifIntId(tag)

        val tapIntent = if (linkUrl.startsWith("https://") || linkUrl.startsWith("http://")) {
            Intent(Intent.ACTION_VIEW, Uri.parse(linkUrl)).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
        } else {
            Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
        }

        val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val pendingIntent = PendingIntent.getActivity(context, stableId, tapIntent, pendingFlags)

        val notif = NotificationCompat.Builder(context, NotificationPollingWorker.CHANNEL_ID)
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

        runCatching {
            NotificationManagerCompat.from(context).notify(tag, stableId, notif)
        }
    }

    companion object {
        private const val PREFS_NAME = "tarahsoal_fcm_prefs"
        private const val KEY_FCM_TOKEN = "fcm_device_token"
        private const val KEY_SYNCED_TOKEN = "fcm_synced_token"
        private const val KEY_SYNCED_USER_ID = "fcm_synced_user_id"

        private fun savePendingToken(context: Context, token: String) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_FCM_TOKEN, token)
                .apply()
        }

        private fun markTokenSynced(context: Context, token: String, userId: String = "") {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_FCM_TOKEN, token)
                .putString(KEY_SYNCED_TOKEN, token)
                .apply {
                    if (userId.isNotBlank()) putString(KEY_SYNCED_USER_ID, userId)
                }
                .apply()
        }

        /**
         * Safely fetches the device FCM token (only when google-services.json was bundled)
         * and registers it with the user's server so Cloudflare Worker can deliver instant
         * push notifications even while the app is closed.
         */
        fun syncCurrentToken(context: Context, repository: TarrahRepository, userId: String = "") {
            if (!BuildConfig.FCM_CONFIGURED) return
            val appCtx = context.applicationContext
            val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

            runCatching {
                FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                    if (!task.isSuccessful) return@addOnCompleteListener
                    val token = task.result?.trim().orEmpty()
                    if (token.length < 10) return@addOnCompleteListener
                    savePendingToken(appCtx, token)

                    val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    val lastSyncedToken = prefs.getString(KEY_SYNCED_TOKEN, "").orEmpty()
                    val lastSyncedUser = prefs.getString(KEY_SYNCED_USER_ID, "").orEmpty()
                    if (token == lastSyncedToken && (userId.isBlank() || userId == lastSyncedUser)) {
                        return@addOnCompleteListener
                    }

                    scope.launch {
                        repository.registerPushToken(token).onSuccess {
                            markTokenSynced(appCtx, token, userId)
                        }
                    }
                }
            }
        }
    }
}
