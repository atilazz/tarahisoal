package com.blpsoftar.tarahsoal.data

import com.blpsoftar.tarahsoal.config.ApiConfig
import com.google.gson.Gson
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

class TarrahRepository(private val sessionManager: SessionManager) {

    private val gson = Gson()
    @Volatile
    private var cachedBaseUrl: String? = null
    @Volatile
    private var cachedToken: String = ""
    @Volatile
    private var cachedService: TarrahApiService? = null

    private fun buildClient(): OkHttpClient {
        val authInterceptor = Interceptor { chain ->
            val requestBuilder = chain.request().newBuilder()
                .addHeader("Accept", "application/json")
                .addHeader("X-Client-Platform", "android")
                .addHeader("X-Client-Version", ApiConfig.APP_VERSION)
            val tok = cachedToken
            if (tok.isNotBlank()) {
                requestBuilder.addHeader("Authorization", "Bearer $tok")
            }
            chain.proceed(requestBuilder.build())
        }

        val logger = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }

        return OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .addInterceptor(authInterceptor)
            .addInterceptor(logger)
            .build()
    }

    private suspend fun api(): TarrahApiService {
        val state = sessionManager.current()
        cachedToken = state.token
        val url = ApiConfig.normalizeBaseUrl(state.baseUrl)
        val existing = cachedService
        if (existing != null && cachedBaseUrl == url) {
            return existing
        }
        val retrofit = Retrofit.Builder()
            .baseUrl(url)
            .client(buildClient())
            .addConverterFactory(GsonConverterFactory.create(gson))
            .build()
        return retrofit.create(TarrahApiService::class.java).also {
            cachedBaseUrl = url
            cachedService = it
        }
    }

    private fun <T> parseError(response: Response<T>, fallback: String): String {
        val raw = runCatching { response.errorBody()?.string() }.getOrNull()
        if (!raw.isNullOrBlank()) {
            val parsed = runCatching { gson.fromJson(raw, JsonObject::class.java) }.getOrNull()
            val msg = parsed?.get("error")?.asString ?: parsed?.get("message")?.asString
            if (!msg.isNullOrBlank()) return msg
        }
        return "$fallback (HTTP ${response.code()})"
    }

    suspend fun pingHealth(): Result<HealthResponse> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().health()
            if (res.isSuccessful && res.body() != null) res.body()!!
            else throw IllegalStateException(parseError(res, "خطا در اتصال به سرور"))
        }
    }

    suspend fun login(identifier: String, password: String): Result<AuthUser> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().login(LoginRequest(identifier.trim(), password))
            val body = res.body()
            if (res.isSuccessful && body != null && body.ok && body.user != null && body.token.isNotBlank()) {
                cachedToken = body.token
                sessionManager.saveAuth(body.token, body.user)
                body.user
            } else {
                throw IllegalStateException(body?.error ?: parseError(res, "ورود ناموفق بود"))
            }
        }
    }

    suspend fun register(req: RegisterRequest): Result<AuthUser> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().register(req)
            val body = res.body()
            if (res.isSuccessful && body != null && body.ok && body.user != null && body.token.isNotBlank()) {
                cachedToken = body.token
                sessionManager.saveAuth(body.token, body.user)
                body.user
            } else {
                throw IllegalStateException(body?.error ?: parseError(res, "ثبت‌نام ناموفق بود"))
            }
        }
    }

    suspend fun requestOtp(target: String): Result<RequestOtpResponse> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().requestOtp(RequestOtpBody(target.trim()))
            if (res.isSuccessful && res.body() != null) res.body()!!
            else throw IllegalStateException(parseError(res, "ارسال کد ناموفق بود"))
        }
    }

    suspend fun verifyOtp(target: String, code: String, firstName: String? = null, lastName: String? = null): Result<AuthUser> =
        withContext(Dispatchers.IO) {
            runCatching {
                val res = api().verifyOtp(VerifyOtpBody(target.trim(), code.trim(), firstName, lastName))
                val body = res.body()
                if (res.isSuccessful && body != null && body.ok && body.user != null && body.token.isNotBlank()) {
                    cachedToken = body.token
                    sessionManager.saveAuth(body.token, body.user)
                    body.user
                } else {
                    throw IllegalStateException(body?.error ?: parseError(res, "کد تایید نامعتبر است"))
                }
            }
        }

    suspend fun refreshMe(): Result<AuthUser> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().me()
            val body = res.body()
            if (res.isSuccessful && body?.user != null) {
                sessionManager.saveUser(body.user)
                body.user
            } else {
                throw IllegalStateException(body?.error ?: parseError(res, "دریافت پروفایل ناموفق بود"))
            }
        }
    }

    suspend fun updateProfile(req: UpdateProfileBody): Result<AuthUser> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().updateProfile(req)
            val body = res.body()
            if (res.isSuccessful && body?.user != null) {
                sessionManager.saveUser(body.user)
                body.user
            } else {
                throw IllegalStateException(body?.error ?: parseError(res, "بروزرسانی پروفایل ناموفق بود"))
            }
        }
    }

    suspend fun logout() = withContext(Dispatchers.IO) {
        runCatching { api().logout() }
        cachedToken = ""
        sessionManager.clearAuth()
    }

    suspend fun listExams(): Result<List<ExamSummary>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().listExams()
            if (res.isSuccessful) res.body()?.exams ?: emptyList()
            else throw IllegalStateException(parseError(res, "خطا در دریافت آزمون‌ها"))
        }
    }

    suspend fun createExam(body: CreateExamBody): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().createExam(body)
            val id = res.body()?.id
            if (res.isSuccessful && !id.isNullOrBlank()) id
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ساخت آزمون ناموفق بود"))
        }
    }

    suspend fun getExam(id: String): Result<ExamDetail> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().getExam(id)
            val exam = res.body()?.exam
            if (res.isSuccessful && exam != null) exam
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "آزمون یافت نشد"))
        }
    }

    suspend fun updateExam(id: String, body: UpdateExamBody): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().updateExam(id, body)
            if (res.isSuccessful && res.body()?.ok != false) Unit
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ذخیره آزمون ناموفق بود"))
        }
    }

    suspend fun deleteExam(id: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().deleteExam(id)
            if (res.isSuccessful) Unit
            else throw IllegalStateException(parseError(res, "حذف آزمون ناموفق بود"))
        }
    }

    suspend fun addQuestion(examId: String, q: QuestionItem): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().addQuestion(examId, q)
            if (res.isSuccessful && res.body()?.ok != false) res.body()?.id.orEmpty()
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "افزودن سوال ناموفق بود"))
        }
    }

    suspend fun updateQuestion(examId: String, q: QuestionItem): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().updateQuestion(examId, q.id, q)
            if (res.isSuccessful && res.body()?.ok != false) Unit
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ویرایش سوال ناموفق بود"))
        }
    }

    suspend fun deleteQuestion(examId: String, qid: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().deleteQuestion(examId, qid)
            if (res.isSuccessful) Unit
            else throw IllegalStateException(parseError(res, "حذف سوال ناموفق بود"))
        }
    }

    suspend fun importJson(examId: String, rawJson: String): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val el = JsonParser.parseString(rawJson.trim())
            val list: List<JsonElement> = when {
                el.isJsonArray -> el.asJsonArray.toList()
                el.isJsonObject && el.asJsonObject.has("questions") && el.asJsonObject.get("questions").isJsonArray ->
                    el.asJsonObject.getAsJsonArray("questions").toList()
                else -> throw IllegalArgumentException("JSON باید یک آرایه از سوالات یا آبجکت دارای فیلد questions باشد.")
            }
            val res = api().importJson(examId, ImportJsonBody(list))
            if (res.isSuccessful && res.body()?.ok != false) res.body()?.importedCount ?: 0
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ورود JSON ناموفق بود"))
        }
    }

    suspend fun publicBank(
        query: String? = null,
        grade: String? = null,
        term: String? = null,
        track: String? = null
    ): Result<List<ExamSummary>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().publicBank(
                query?.takeIf { it.isNotBlank() },
                grade?.takeIf { it.isNotBlank() },
                term?.takeIf { it.isNotBlank() },
                track?.takeIf { it.isNotBlank() }
            )
            if (res.isSuccessful) res.body()?.items ?: emptyList()
            else throw IllegalStateException(parseError(res, "خطا در بارگذاری بانک عمومی"))
        }
    }

    suspend fun clonePublicExam(id: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().clonePublicExam(id)
            val newId = res.body()?.id
            if (res.isSuccessful && !newId.isNullOrBlank()) newId
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "کپی آزمون ناموفق بود"))
        }
    }

    suspend fun getPlans(): Result<List<PlanInfo>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().getPlans()
            if (res.isSuccessful) res.body()?.plans ?: emptyList()
            else throw IllegalStateException(parseError(res, "دریافت تعرفه‌ها ناموفق بود"))
        }
    }

    suspend fun getChangelog(): Result<List<ChangelogEntry>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().getChangelog()
            val remote = res.body()?.entries
            if (res.isSuccessful && !remote.isNullOrEmpty()) remote else ChangelogData.entries
        }.recover { ChangelogData.entries }
    }

    // Admin
    suspend fun adminOverview(): Result<AdminOverview> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminOverview()
            val data = res.body()?.overview
            if (res.isSuccessful && data != null) data
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "دریافت آمار مدیریت ناموفق بود"))
        }
    }

    suspend fun adminUsers(query: String? = null): Result<List<AdminUser>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminListUsers(query?.takeIf { it.isNotBlank() })
            if (res.isSuccessful) res.body()?.users ?: emptyList()
            else throw IllegalStateException(parseError(res, "دریافت لیست کاربران ناموفق بود"))
        }
    }

    suspend fun adminUpdateUser(id: String, body: AdminUpdateUserBody): Result<AdminUser> =
        withContext(Dispatchers.IO) {
            runCatching {
                val res = api().adminUpdateUser(id, body)
                val data = res.body()?.user
                if (res.isSuccessful && data != null) data
                else throw IllegalStateException(res.body()?.error ?: parseError(res, "بروزرسانی کاربر ناموفق بود"))
            }
        }

    suspend fun adminDeleteUser(id: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminDeleteUser(id)
            if (res.isSuccessful) Unit
            else throw IllegalStateException(parseError(res, "حذف کاربر ناموفق بود"))
        }
    }

    suspend fun adminExams(query: String? = null): Result<List<AdminExam>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminListExams(query?.takeIf { it.isNotBlank() })
            if (res.isSuccessful) res.body()?.exams ?: emptyList()
            else throw IllegalStateException(parseError(res, "دریافت آزمون‌های سامانه ناموفق بود"))
        }
    }

    suspend fun adminUpdateExam(id: String, body: AdminUpdateExamBody): Result<AdminExam> =
        withContext(Dispatchers.IO) {
            runCatching {
                val res = api().adminUpdateExam(id, body)
                val data = res.body()?.exam
                if (res.isSuccessful && data != null) data
                else throw IllegalStateException(res.body()?.error ?: parseError(res, "بروزرسانی آزمون ناموفق بود"))
            }
        }

    fun toJson(obj: Any): String = gson.toJson(obj)
}
