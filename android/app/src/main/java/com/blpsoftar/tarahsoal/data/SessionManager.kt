package com.blpsoftar.tarahsoal.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.google.gson.Gson
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.tarrahDataStore by preferencesDataStore(name = "tarahsoal_prefs")

enum class FontChoice(val id: String, val labelFa: String, val labelEn: String) {
    VAZIR("vazir", "وزیر (Vazir)", "Vazir"),
    LALEZAR("lalezar", "لاله‌زار (Lalezar)", "Lalezar"),
    KARA("kara", "کارا (Kara)", "Kara");

    companion object {
        fun fromId(id: String?): FontChoice = entries.firstOrNull { it.id == id } ?: VAZIR
    }
}

enum class AppLanguage(val code: String, val labelFa: String, val labelEn: String) {
    FA("fa", "فارسی (راست‌به‌چپ)", "Persian (RTL)"),
    EN("en", "English (LTR)", "English (LTR)");

    companion object {
        fun fromCode(code: String?): AppLanguage = entries.firstOrNull { it.code == code } ?: FA
    }
}

enum class ColorThemeChoice(
    val id: String,
    val labelFa: String,
    val labelEn: String,
    val descFa: String
) {
    DEFAULT("default", "پیش‌فرض (آبی آموزشی)", "Default (Blue)", "ظاهر رسمی آبی و نیلی طراح سوال"),
    GOLDEN("golden", "تم طلایی", "Golden Turquoise", "ترکیب فیروزه‌ای و طلایی گرم"),
    ENERGETIC("energetic", "تم انرژی‌ک", "Energetic Red", "قرمز پرانرژی و مرجانی باکنتراست"),
    JOY("joy", "تم شادی", "Joy EdTech", "نارنجی شاد، بنفش، آبی و زرد");

    companion object {
        fun fromId(id: String?): ColorThemeChoice = entries.firstOrNull { it.id == id } ?: DEFAULT
    }
}

enum class StorageTarget(val id: String, val folderPath: String) {
    DOWNLOADS("downloads", "Downloads/${ApiConfig.STORAGE_FOLDER_NAME}"),
    DOCUMENTS("documents", "Documents/${ApiConfig.STORAGE_FOLDER_NAME}");

    companion object {
        fun fromId(id: String?): StorageTarget = entries.firstOrNull { it.id == id } ?: DOWNLOADS
    }
}

data class SessionState(
    val token: String = "",
    val user: AuthUser? = null,
    val baseUrl: String = ApiConfig.DEFAULT_BASE_URL,
    val darkMode: Boolean = false,
    val fontChoice: FontChoice = FontChoice.VAZIR,
    val colorTheme: ColorThemeChoice = ColorThemeChoice.DEFAULT,
    val language: AppLanguage = AppLanguage.FA,
    val storageTarget: StorageTarget = StorageTarget.DOWNLOADS
) {
    val isLoggedIn: Boolean get() = token.isNotBlank() && user != null
}

class SessionManager(private val context: Context) {
    private val gson = Gson()

    private object Keys {
        val TOKEN = stringPreferencesKey("auth_token")
        val USER_JSON = stringPreferencesKey("auth_user_json")
        val BASE_URL = stringPreferencesKey("api_base_url")
        val DARK_MODE = booleanPreferencesKey("dark_mode")
        val FONT_CHOICE = stringPreferencesKey("font_choice")
        val COLOR_THEME = stringPreferencesKey("color_theme")
        val LANGUAGE = stringPreferencesKey("app_language")
        val STORAGE_TARGET = stringPreferencesKey("storage_target")
    }

    val stateFlow: Flow<SessionState> = context.tarrahDataStore.data.map { prefs ->
        val userJson = prefs[Keys.USER_JSON]
        val parsedUser = userJson?.takeIf { it.isNotBlank() }?.let {
            runCatching { gson.fromJson(it, AuthUser::class.java) }.getOrNull()
        }
        SessionState(
            token = prefs[Keys.TOKEN].orEmpty(),
            user = parsedUser,
            baseUrl = ApiConfig.normalizeBaseUrl(prefs[Keys.BASE_URL] ?: ApiConfig.DEFAULT_BASE_URL),
            darkMode = prefs[Keys.DARK_MODE] ?: false,
            fontChoice = FontChoice.fromId(prefs[Keys.FONT_CHOICE]),
            colorTheme = ColorThemeChoice.fromId(prefs[Keys.COLOR_THEME]),
            language = AppLanguage.fromCode(prefs[Keys.LANGUAGE]),
            storageTarget = StorageTarget.fromId(prefs[Keys.STORAGE_TARGET])
        )
    }

    suspend fun current(): SessionState = stateFlow.first()

    suspend fun saveAuth(token: String, user: AuthUser) {
        context.tarrahDataStore.edit { prefs ->
            prefs[Keys.TOKEN] = token
            prefs[Keys.USER_JSON] = gson.toJson(user)
        }
    }

    suspend fun saveUser(user: AuthUser) {
        context.tarrahDataStore.edit { prefs ->
            prefs[Keys.USER_JSON] = gson.toJson(user)
        }
    }

    suspend fun clearAuth() {
        context.tarrahDataStore.edit { prefs ->
            prefs.remove(Keys.TOKEN)
            prefs.remove(Keys.USER_JSON)
        }
    }

    suspend fun setBaseUrl(raw: String) {
        val normalized = ApiConfig.normalizeBaseUrl(raw)
        context.tarrahDataStore.edit { it[Keys.BASE_URL] = normalized }
    }

    suspend fun setDarkMode(enabled: Boolean) {
        context.tarrahDataStore.edit { it[Keys.DARK_MODE] = enabled }
    }

    suspend fun setFontChoice(font: FontChoice) {
        context.tarrahDataStore.edit { it[Keys.FONT_CHOICE] = font.id }
    }

    suspend fun setColorTheme(theme: ColorThemeChoice) {
        context.tarrahDataStore.edit { it[Keys.COLOR_THEME] = theme.id }
    }

    suspend fun setLanguage(language: AppLanguage) {
        context.tarrahDataStore.edit { it[Keys.LANGUAGE] = language.code }
    }

    suspend fun setStorageTarget(target: StorageTarget) {
        context.tarrahDataStore.edit { it[Keys.STORAGE_TARGET] = target.id }
    }
}
