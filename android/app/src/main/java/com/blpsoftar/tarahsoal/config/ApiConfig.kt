package com.blpsoftar.tarahsoal.config

object ApiConfig {
    const val APP_VERSION = "0.91.0"
    const val VERSION_CODE = 91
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
        // Remove trailing slashes and any accidental query string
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
}
