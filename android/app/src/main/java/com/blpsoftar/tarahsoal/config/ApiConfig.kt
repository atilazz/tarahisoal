package com.blpsoftar.tarahsoal.config

enum class WebSection(val tab: String, val isAdminOnly: Boolean = false) {
    DASHBOARD("dashboard"),
    BUILDER("builder"),
    PUBLIC_BANK("public"),
    MEDIA("media"),
    COLLEAGUES("colleagues"),
    PLANS("plans"),
    ADMIN("admin", isAdminOnly = true),
    LANDING_THEMES("landing_themes", isAdminOnly = true),
    LANDING_CONTENT("landing_content", isAdminOnly = true),
    LANDING_FOOTER("landing_footer", isAdminOnly = true),
    BACKUPS("backups", isAdminOnly = true),
    PROFILE("profile");

    companion object {
        fun fromTab(tab: String?): WebSection? {
            if (tab.isNullOrBlank()) return null
            return entries.firstOrNull { it.tab.equals(tab.trim(), ignoreCase = true) }
        }
    }
}

object ApiConfig {
    const val APP_VERSION = "0.92.0"
    const val VERSION_CODE = 92
    const val PACKAGE_ID = "com.blpsoftar.tarahsoal"
    const val STORAGE_FOLDER_NAME = "tarahsaol"

    const val DEFAULT_BASE_URL = "https://ts.azmoongram.ir/api.php/v1/"

    val PRESET_URLS = listOf(
        "https://ts.azmoongram.ir/api.php/v1/",
        "https://ts.azmoongram.ir/api/v1/",
        "http://10.0.2.2:3000/api/v1/",
        "http://192.168.1.10:3000/api/v1/"
    )

    fun normalizeBaseUrl(raw: String): String {
        var url = raw.trim().replace("\\", "/")
        if (url.isEmpty()) return DEFAULT_BASE_URL
        if (!url.startsWith("http://", ignoreCase = true) && !url.startsWith("https://", ignoreCase = true)) {
            url = "https://$url"
        }
        url = url.substringBefore("?").substringBefore("#").trimEnd('/')

        val lower = url.lowercase()
        return when {
            lower.endsWith("/api.php/v1") -> "$url/"
            lower.endsWith("/api/v1") -> "$url/"
            lower.endsWith("/api.php") -> "$url/v1/"
            lower.endsWith("/api") -> "$url/v1/"
            lower.contains("/api.php/v1/") -> "${url.substringBefore("/api.php/v1/")}/api.php/v1/"
            lower.contains("/api/v1/") -> "${url.substringBefore("/api/v1/")}/api/v1/"
            else -> "$url/api.php/v1/"
        }
    }

    /**
     * Derives the website root URL (e.g. https://ts.azmoongram.ir/) from any API base URL.
     */
    fun webRootUrl(baseUrl: String): String {
        var url = baseUrl.trim().replace("\\", "/")
        if (url.isEmpty()) return "https://ts.azmoongram.ir/"
        if (!url.startsWith("http://", ignoreCase = true) && !url.startsWith("https://", ignoreCase = true)) {
            url = "https://$url"
        }
        url = url.substringBefore("?").substringBefore("#").trimEnd('/')
        val markers = listOf("/api.php/v1", "/api/v1", "/api.php", "/api")
        for (marker in markers) {
            val idx = url.lowercase().indexOf(marker)
            if (idx > 0) {
                url = url.substring(0, idx)
                break
            }
        }
        return "${url.trimEnd('/')}/"
    }

    fun panelUrl(baseUrl: String, section: WebSection, examId: String? = null): String {
        val root = webRootUrl(baseUrl)
        val base = "${root}panel.php?tab=${section.tab}"
        return if (section == WebSection.BUILDER && !examId.isNullOrBlank()) {
            "$base&exam_id=$examId"
        } else {
            base
        }
    }

    fun logoutUrl(baseUrl: String): String = "${webRootUrl(baseUrl)}logout.php"
    fun loginUrl(baseUrl: String): String = "${webRootUrl(baseUrl)}login.php"
    fun exportUrl(baseUrl: String, script: String, examId: String, extraQuery: String = ""): String {
        val root = webRootUrl(baseUrl)
        val extra = if (extraQuery.isNotBlank()) "&$extraQuery" else ""
        return "${root}$script?exam_id=$examId$extra"
    }
}
