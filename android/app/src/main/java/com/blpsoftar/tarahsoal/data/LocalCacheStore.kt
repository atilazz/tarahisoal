package com.blpsoftar.tarahsoal.data

import android.content.Context
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import java.io.File
import java.lang.reflect.Type

/**
 * Lightweight JSON offline cache store in app internal storage.
 * Provides instant screen rendering, offline resilience, and last-synced timestamps.
 */
class LocalCacheStore(context: Context) {
    private val cacheDir = File(context.filesDir, "tarahsoal_cache").apply {
        if (!exists()) mkdirs()
    }
    private val gson = Gson()

    fun <T> save(key: String, value: T) {
        runCatching {
            val safe = key.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
            File(cacheDir, "$safe.json").writeText(gson.toJson(value), Charsets.UTF_8)
        }
    }

    fun <T> load(key: String, type: Type): T? = runCatching {
        val safe = key.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
        val file = File(cacheDir, "$safe.json")
        if (!file.exists()) return null
        gson.fromJson<T>(file.readText(Charsets.UTF_8), type)
    }.getOrNull()

    fun lastModified(key: String): Long? {
        val safe = key.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
        val file = File(cacheDir, "$safe.json")
        return if (file.exists()) file.lastModified() else null
    }

    fun clearAll() {
        runCatching {
            cacheDir.listFiles()?.forEach { it.delete() }
        }
    }

    inline fun <reified T> loadTyped(key: String): T? =
        load(key, object : TypeToken<T>() {}.type)

    // Convenience typed helpers
    fun saveExams(list: List<ExamSummary>) = save("exams_list", list)
    fun loadExams(): List<ExamSummary> = loadTyped<List<ExamSummary>>("exams_list") ?: emptyList()

    fun saveExamDetail(exam: ExamDetail) = save("exam_${exam.id}", exam)
    fun loadExamDetail(id: String): ExamDetail? = loadTyped<ExamDetail>("exam_$id")

    fun savePublicBank(list: List<ExamSummary>) = save("public_bank", list)
    fun loadPublicBank(): List<ExamSummary> = loadTyped<List<ExamSummary>>("public_bank") ?: emptyList()

    fun saveMedia(resp: MediaListResponse) = save("media_list", resp)
    fun loadMedia(): MediaListResponse? = loadTyped<MediaListResponse>("media_list")

    fun saveShares(resp: SharesResponse) = save("shares_list", resp)
    fun loadShares(): SharesResponse? = loadTyped<SharesResponse>("shares_list")

    fun saveLanding(cfg: LandingSettings) = save("landing_settings", cfg)
    fun loadLanding(): LandingSettings? = loadTyped<LandingSettings>("landing_settings")

    fun savePlans(list: List<PlanInfo>) = save("plans_list", list)
    fun loadPlans(): List<PlanInfo> = loadTyped<List<PlanInfo>>("plans_list") ?: emptyList()

    fun saveBackups(list: List<BackupItem>) = save("backups_list", list)
    fun loadBackups(): List<BackupItem> = loadTyped<List<BackupItem>>("backups_list") ?: emptyList()

    fun saveAdminOverview(ov: AdminOverview) = save("admin_overview", ov)
    fun loadAdminOverview(): AdminOverview? = loadTyped<AdminOverview>("admin_overview")

    fun saveAdminUsers(list: List<AdminUser>) = save("admin_users", list)
    fun loadAdminUsers(): List<AdminUser> = loadTyped<List<AdminUser>>("admin_users") ?: emptyList()

    fun saveAdminExams(list: List<AdminExam>) = save("admin_exams", list)
    fun loadAdminExams(): List<AdminExam> = loadTyped<List<AdminExam>>("admin_exams") ?: emptyList()
}
