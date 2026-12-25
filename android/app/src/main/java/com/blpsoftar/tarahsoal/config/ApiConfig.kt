package com.blpsoftar.tarahsoal.config

object ApiConfig {
    const val APP_VERSION = "0.89.0"
    const val VERSION_CODE = 89
    const val PACKAGE_ID = "com.blpsoftar.tarahsoal"
    const val STORAGE_FOLDER_NAME = "tarahsaol"

    const val DEFAULT_BASE_URL = "https://example.com/api/v1/"

    val PRESET_URLS = listOf(
        "https://example.com/api/v1/",
        "http://10.0.2.2:3000/api/v1/",
        "http://192.168.1.10:3000/api/v1/"
    )

    fun normalizeBaseUrl(raw: String): String {
        var url = raw.trim()
        if (url.isEmpty()) return DEFAULT_BASE_URL
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            url = "https://$url"
        }
        if (!url.endsWith("/")) {
            url += "/"
        }
        if (!url.endsWith("api/v1/")) {
            url = if (url.endsWith("api/")) {
                "${url}v1/"
            } else {
                "${url}api/v1/"
            }
        }
        return url
    }
}
