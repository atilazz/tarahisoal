package com.blpsoftar.tarahsoal.config

/**
 * All 12 pure-native destinations mirroring every section of the website.
 */
enum class AppSection(val key: String, val isAdminOnly: Boolean = false) {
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
    PROFILE("profile"),
    SETTINGS("settings"),
    CHANGELOG("changelog")
}

object ApiConfig {
    const val APP_VERSION = "0.113.0"
    const val VERSION_CODE = 113
    const val PACKAGE_ID = "com.blpsoftar.tarahsoal"
    const val STORAGE_FOLDER_NAME = "tarahsaol"
    // Optional HMAC secret matching server admin panel "App API Security" setting
    const val APP_SIGNATURE_SECRET = ""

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

    fun resolveMediaUrl(baseUrl: String, relativeOrAbsolute: String): String {
        if (relativeOrAbsolute.isBlank()) return ""
        if (relativeOrAbsolute.startsWith("http://") ||
            relativeOrAbsolute.startsWith("https://") ||
            relativeOrAbsolute.startsWith("data:")
        ) return relativeOrAbsolute
        return webRootUrl(baseUrl) + relativeOrAbsolute.trimStart('/')
    }
}
