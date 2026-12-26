package com.blpsoftar.tarahsoal.data

import android.content.Context
import com.blpsoftar.tarahsoal.config.ApiConfig
import com.blpsoftar.tarahsoal.ui.components.ImageAuthHolder
import com.google.gson.Gson
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

data class CachedResult<T>(
    val data: T,
    val fromCache: Boolean = false,
    val error: String? = null
)

class TarrahRepository(
    private val sessionManager: SessionManager,
    context: Context
) {
    private val cache = LocalCacheStore(context.applicationContext)
    private val gson = Gson()

    @Volatile
    private var cachedBaseUrl: String? = null
    @Volatile
    private var cachedToken: String = ""
    @Volatile
    private var cachedService: TarrahApiService? = null

    private val _forceUpdatePolicy = MutableStateFlow<AppPolicy?>(null)
    val forceUpdatePolicy: StateFlow<AppPolicy?> = _forceUpdatePolicy.asStateFlow()

    private fun computeAppSignature(method: String, encodedPath: String, timestamp: String): String {
        val secret = ApiConfig.APP_SIGNATURE_SECRET
        if (secret.isBlank()) return ""
        return runCatching {
            var route = encodedPath
            val v1Idx = route.indexOf("/v1/")
            if (v1Idx >= 0) route = route.substring(v1Idx + 3)
            if (!route.startsWith("/")) route = "/$route"
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(secret.toByteArray(Charsets.UTF_8), "HmacSHA256"))
            val raw = mac.doFinal("${method.uppercase()}|$route|$timestamp".toByteArray(Charsets.UTF_8))
            raw.joinToString("") { "%02x".format(it) }
        }.getOrDefault("")
    }

    private fun buildClient(): OkHttpClient {
        val authInterceptor = Interceptor { chain ->
            val orig = chain.request()
            val ts = (System.currentTimeMillis() / 1000L).toString()
            val requestBuilder = orig.newBuilder()
                .addHeader("Accept", "application/json")
                .addHeader("X-Client-Platform", "android-native")
                .addHeader("X-Client-Version", ApiConfig.APP_VERSION)
                .addHeader("X-App-Id", ApiConfig.PACKAGE_ID)
                .addHeader("X-App-Version-Code", ApiConfig.VERSION_CODE.toString())
                .addHeader("X-App-Timestamp", ts)
            val sig = computeAppSignature(orig.method, orig.url.encodedPath, ts)
            if (sig.isNotBlank()) {
                requestBuilder.addHeader("X-App-Signature", sig)
            }
            val tok = cachedToken
            if (tok.isNotBlank()) {
                requestBuilder.addHeader("Authorization", "Bearer $tok")
            }
            val resp = chain.proceed(requestBuilder.build())
            if (resp.code == 426) {
                runCatching {
                    val raw = resp.peekBody(4096).string()
                    val obj = gson.fromJson(raw, JsonObject::class.java)
                    _forceUpdatePolicy.value = AppPolicy(
                        minAndroidVersionCode = obj.get("minVersionCode")?.asInt ?: (ApiConfig.VERSION_CODE + 1),
                        latestAndroidVersionCode = obj.get("latestVersionCode")?.asInt ?: (ApiConfig.VERSION_CODE + 1),
                        forceUpdateEnabled = true,
                        androidUpdateUrl = obj.get("updateUrl")?.asString.orEmpty(),
                        androidUpdateMessage = obj.get("error")?.asString.orEmpty()
                            .ifBlank { "نسخه جدید اپلیکیشن طراح سوال منتشر شده است. لطفاً به‌روزرسانی کنید." }
                    )
                }
            }
            resp
        }

        val logger = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }

        return OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(45, TimeUnit.SECONDS)
            .addInterceptor(authInterceptor)
            .addInterceptor(logger)
            .build()
    }

    private suspend fun api(): TarrahApiService {
        val state = sessionManager.current()
        cachedToken = state.token
        ImageAuthHolder.token = state.token
        val url = ApiConfig.normalizeBaseUrl(state.baseUrl)
        val existing = cachedService
        if (existing != null && cachedBaseUrl == url) return existing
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
            if (res.isSuccessful && res.body() != null) {
                val body = res.body()!!
                val pol = body.appPolicy
                if (pol != null && pol.forceUpdateEnabled && pol.minAndroidVersionCode > ApiConfig.VERSION_CODE) {
                    _forceUpdatePolicy.value = pol
                } else if (pol != null && !pol.forceUpdateEnabled) {
                    _forceUpdatePolicy.value = null
                }
                body
            } else throw IllegalStateException(parseError(res, "خطا در اتصال به سرور"))
        }
    }

    suspend fun fetchNotifications(): Result<List<AppNotificationItem>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().getNotifications()
            if (res.isSuccessful && res.body()?.ok == true) res.body()?.notifications ?: emptyList()
            else emptyList()
        }
    }

    suspend fun registerPushToken(token: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().registerPushToken(
                RegisterPushTokenBody(token = token, platform = "android", appVersionCode = ApiConfig.VERSION_CODE)
            )
            if (res.isSuccessful && res.body()?.ok == true) Unit
            else throw IllegalStateException(parseError(res, "ثبت توکن اعلان ناموفق بود"))
        }
    }

    suspend fun login(identifier: String, password: String): Result<AuthUser> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().login(LoginRequest(identifier.trim(), password))
            val body = res.body()
            if (res.isSuccessful && body != null && body.ok && body.user != null && body.token.isNotBlank()) {
                cachedToken = body.token
                ImageAuthHolder.token = body.token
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
                ImageAuthHolder.token = body.token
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
                    ImageAuthHolder.token = body.token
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
            } else throw IllegalStateException(body?.error ?: parseError(res, "دریافت پروفایل ناموفق بود"))
        }
    }

    suspend fun updateProfile(req: UpdateProfileBody): Result<AuthUser> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().updateProfile(req)
            val body = res.body()
            if (res.isSuccessful && body?.user != null) {
                sessionManager.saveUser(body.user)
                body.user
            } else throw IllegalStateException(body?.error ?: parseError(res, "بروزرسانی پروفایل ناموفق بود"))
        }
    }

    suspend fun logout() = withContext(Dispatchers.IO) {
        runCatching { api().logout() }
        cachedToken = ""
        ImageAuthHolder.token = ""
        cache.clearAll()
        sessionManager.clearAuth()
    }

    // Exams with offline cache fallback
    suspend fun listExamsCached(): CachedResult<List<ExamSummary>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().listExams()
            if (res.isSuccessful) {
                val list = res.body()?.exams ?: emptyList()
                cache.saveExams(list)
                CachedResult(list, fromCache = false)
            } else throw IllegalStateException(parseError(res, "خطا در دریافت آزمون‌ها"))
        }.getOrElse { err ->
            val cached = cache.loadExams()
            CachedResult(cached, fromCache = true, error = err.message)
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

    suspend fun getExamCached(id: String): CachedResult<ExamDetail?> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().getExam(id)
            val exam = res.body()?.exam
            if (res.isSuccessful && exam != null) {
                cache.saveExamDetail(exam)
                CachedResult<ExamDetail?>(exam, fromCache = false)
            } else throw IllegalStateException(res.body()?.error ?: parseError(res, "آزمون یافت نشد"))
        }.getOrElse { err ->
            CachedResult<ExamDetail?>(cache.loadExamDetail(id), fromCache = true, error = err.message)
        }
    }

    suspend fun updateExam(id: String, body: UpdateExamBody): Result<ExamHeader?> = withContext(Dispatchers.IO) {
        runCatching {
            // Try standard PUT first; if shared hosting blocks PUT/drops body, fall back to POST /exams/{id}/update
            val putRes = runCatching { api().updateExam(id, body) }.getOrNull()
            if (putRes != null && putRes.isSuccessful && putRes.body()?.ok == true) {
                return@runCatching putRes.body()?.header
            }
            val postRes = runCatching { api().updateExamPost(id, body) }.getOrNull()
            if (postRes != null && postRes.isSuccessful && postRes.body()?.ok == true) {
                return@runCatching postRes.body()?.header
            }
            val failRes = postRes ?: putRes
            if (failRes != null) {
                throw IllegalStateException(failRes.body()?.error ?: parseError(failRes, "ذخیره سربرگ در سرور تایید نشد"))
            }
            throw IllegalStateException("خطا در ارتباط با سرور هنگام ذخیره سربرگ")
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
            if (res.isSuccessful && res.body()?.ok == true) res.body()?.id.orEmpty()
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "افزودن سوال ناموفق بود"))
        }
    }

    suspend fun updateQuestion(examId: String, q: QuestionItem): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val putRes = runCatching { api().updateQuestion(examId, q.id, q) }.getOrNull()
            if (putRes != null && putRes.isSuccessful && putRes.body()?.ok == true) return@runCatching Unit
            val postRes = runCatching { api().updateQuestionPost(examId, q.id, q) }.getOrNull()
            if (postRes != null && postRes.isSuccessful && postRes.body()?.ok == true) return@runCatching Unit
            val failRes = postRes ?: putRes
            if (failRes != null) {
                throw IllegalStateException(failRes.body()?.error ?: parseError(failRes, "ویرایش سوال ناموفق بود"))
            }
            throw IllegalStateException("خطا در ارتباط با سرور هنگام ویرایش سوال")
        }
    }

    suspend fun deleteQuestion(examId: String, qid: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().deleteQuestion(examId, qid)
            if (res.isSuccessful) Unit
            else throw IllegalStateException(parseError(res, "حذف سوال ناموفق بود"))
        }
    }

    suspend fun reorderQuestions(examId: String, questionIds: List<String>): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().reorderQuestions(examId, ReorderQuestionsBody(questionIds))
            if (res.isSuccessful && res.body()?.ok == true) Unit
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ذخیره ترتیب سوالات ناموفق بود"))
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
            if (res.isSuccessful && res.body()?.ok == true) res.body()?.importedCount ?: 0
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ورود JSON ناموفق بود"))
        }
    }

    suspend fun fetchExamPreviewHtml(examId: String, mode: Int): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val state = sessionManager.current()
            val tok = state.token
            cachedToken = tok
            ImageAuthHolder.token = tok
            val encTok = java.net.URLEncoder.encode(tok, "UTF-8")
            val root = ApiConfig.webRootUrl(state.baseUrl)
            val (fmt, script) = when (mode) {
                1 -> "answer_html" to "export_answer_html.php"
                2 -> "sheet_html" to "export_sheet_html.php"
                else -> "html" to "export_html.php"
            }
            val bust = System.currentTimeMillis()
            val urls = listOf(
                "${root}api.php?route=/v1/exams/$examId/export/$fmt&inline=1&token=$encTok&_t=$bust",
                "${root}$script?exam_id=$examId&inline=1&token=$encTok&_t=$bust",
                "${state.baseUrl}exams/$examId/export/$fmt?inline=1&token=$encTok&_t=$bust"
            )
            val client = buildClient()
            var lastCode = 0
            var lastDetail = ""
            for (u in urls) {
                val req = okhttp3.Request.Builder()
                    .url(u)
                    .get()
                    .header("Accept", "text/html,application/xhtml+xml,*/*")
                    .header("Cache-Control", "no-cache, no-store")
                    .header("Pragma", "no-cache")
                    .apply { if (tok.isNotBlank()) addHeader("Authorization", "Bearer $tok") }
                    .build()
                var matchedHtml: String? = null
                runCatching {
                    client.newCall(req).execute().use { resp ->
                        lastCode = resp.code
                        val cType = resp.header("Content-Type").orEmpty().lowercase()
                        val bodyStr = resp.body?.string().orEmpty()
                        if (resp.isSuccessful && !cType.contains("application/json")) {
                            val isLoginPage = bodyStr.contains("name=\"password\"", ignoreCase = true) ||
                                (bodyStr.contains("login.php", ignoreCase = true) && bodyStr.length < 15000)
                            if ((bodyStr.contains("<html", ignoreCase = true) || bodyStr.contains("<!doctype", ignoreCase = true) || bodyStr.contains("exam-sheet", ignoreCase = true)) && !isLoginPage && bodyStr.length > 120) {
                                matchedHtml = bodyStr
                            } else if (isLoginPage) {
                                lastDetail = "سرور صفحه ورود را برگرداند؛ لطفاً خارج شده و مجدد وارد شوید."
                            }
                        } else if (bodyStr.isNotBlank()) {
                            runCatching {
                                val obj = JsonParser.parseString(bodyStr).asJsonObject
                                if (obj.has("error")) lastDetail = obj.get("error").asString
                            }
                        }
                    }
                }.onFailure { err ->
                    lastDetail = err.message.orEmpty()
                }
                if (matchedHtml != null) {
                    return@runCatching matchedHtml!!
                }
            }
            val suffix = if (lastDetail.isNotBlank()) ": $lastDetail" else ""
            throw IllegalStateException("خطا در دریافت پیش‌نمایش دقیق از سرور (HTTP $lastCode)$suffix")
        }
    }

    suspend fun downloadExamExport(examId: String, format: String): Result<ByteArray> = withContext(Dispatchers.IO) {
        runCatching {
            val state = sessionManager.current()
            val tok = state.token
            cachedToken = tok
            ImageAuthHolder.token = tok
            val encTok = java.net.URLEncoder.encode(tok, "UTF-8")
            val root = ApiConfig.webRootUrl(state.baseUrl)
            val tokParam = if (tok.isNotBlank()) "&token=$encTok" else ""

            // Try ?route= first (works even when LiteSpeed/Apache disables PATH_INFO), then direct PHP script with ?token=, then PATH_INFO
            val candidateUrls = mutableListOf(
                "${root}api.php?route=/v1/exams/$examId/export/$format$tokParam"
            )
            when (format) {
                "docx" -> candidateUrls.add("${root}export_word.php?exam_id=$examId$tokParam")
                "doc" -> candidateUrls.add("${root}export_word.php?exam_id=$examId&format=doc$tokParam")
                "html" -> candidateUrls.add("${root}export_html.php?exam_id=$examId$tokParam")
                "excel", "csv" -> candidateUrls.add("${root}export_excel.php?exam_id=$examId$tokParam")
                "answer_docx" -> candidateUrls.add("${root}export_answer_word.php?exam_id=$examId$tokParam")
                "answer_html" -> candidateUrls.add("${root}export_answer_html.php?exam_id=$examId$tokParam")
                "sheet_docx" -> candidateUrls.add("${root}export_sheet_word.php?exam_id=$examId$tokParam")
                "sheet_html" -> candidateUrls.add("${root}export_sheet_html.php?exam_id=$examId$tokParam")
            }
            candidateUrls.add("${state.baseUrl}exams/$examId/export/$format" + if (tok.isNotBlank()) "?token=$encTok" else "")

            val client = buildClient()
            var lastCode = 0
            var lastDetail = ""
            for (u in candidateUrls) {
                val req = okhttp3.Request.Builder()
                    .url(u)
                    .get()
                    .header("Accept", "*/*")
                    .apply {
                        if (tok.isNotBlank()) addHeader("Authorization", "Bearer $tok")
                    }
                    .build()
                var matchedBytes: ByteArray? = null
                runCatching {
                    client.newCall(req).execute().use { resp ->
                        lastCode = resp.code
                        val cType = resp.header("Content-Type").orEmpty().lowercase()
                        val bytes = resp.body?.bytes() ?: ByteArray(0)
                        val sample = if (bytes.isNotEmpty()) String(bytes, 0, bytes.size.coerceAtMost(2000), Charsets.UTF_8) else ""
                        if (resp.isSuccessful && bytes.isNotEmpty() && !cType.contains("application/json")) {
                            val looksLikeLogin = sample.contains("name=\"password\"", ignoreCase = true) ||
                                ((format.contains("docx") || format == "doc" || format == "excel" || format == "csv") &&
                                    sample.contains("<!doctype html", ignoreCase = true))
                            if (!looksLikeLogin) {
                                matchedBytes = bytes
                            } else {
                                lastDetail = "سرور فایل معتبر برنگرداند (احتمال انقضای نشست)."
                            }
                        } else if (sample.isNotBlank()) {
                            runCatching {
                                val obj = JsonParser.parseString(sample).asJsonObject
                                if (obj.has("error")) lastDetail = obj.get("error").asString
                            }
                        }
                    }
                }.onFailure { err ->
                    lastDetail = err.message.orEmpty()
                }
                if (matchedBytes != null) {
                    return@runCatching matchedBytes!!
                }
            }
            if (lastCode == 404) {
                throw IllegalStateException("مسیر خروجی در سرور یافت نشد (404). لطفاً فایل‌های سرور نسخه v0.109.0 را جایگزین کنید.")
            }
            if (lastCode == 403 || lastCode == 401) {
                throw IllegalStateException(lastDetail.ifBlank { "عدم دسترسی یا انقضای نشست (HTTP $lastCode). لطفاً خارج شده و مجدد وارد شوید." })
            }
            val suffix = if (lastDetail.isNotBlank()) ": $lastDetail" else ""
            throw IllegalStateException("خطا در دریافت خروجی از سرور (HTTP $lastCode)$suffix")
        }
    }

    fun cacheExamLocally(exam: ExamDetail) {
        cache.saveExamDetail(exam)
    }

    // Public Bank
    suspend fun publicBankCached(
        query: String? = null,
        grade: String? = null,
        term: String? = null,
        track: String? = null
    ): CachedResult<List<ExamSummary>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().publicBank(
                query?.takeIf { it.isNotBlank() },
                grade?.takeIf { it.isNotBlank() },
                term?.takeIf { it.isNotBlank() },
                track?.takeIf { it.isNotBlank() }
            )
            if (res.isSuccessful) {
                val items = res.body()?.items ?: emptyList()
                if (query.isNullOrBlank() && grade.isNullOrBlank() && term.isNullOrBlank()) {
                    cache.savePublicBank(items)
                }
                CachedResult(items, fromCache = false)
            } else throw IllegalStateException(parseError(res, "خطا در بارگذاری بانک عمومی"))
        }.getOrElse { err ->
            CachedResult(cache.loadPublicBank(), fromCache = true, error = err.message)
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

    // Media Library
    suspend fun listMediaCached(): CachedResult<MediaListResponse> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().listMedia()
            val body = res.body()
            if (res.isSuccessful && body != null) {
                cache.saveMedia(body)
                CachedResult(body, fromCache = false)
            } else throw IllegalStateException(parseError(res, "خطا در دریافت کتابخانه تصاویر"))
        }.getOrElse { err ->
            CachedResult(cache.loadMedia() ?: MediaListResponse(), fromCache = true, error = err.message)
        }
    }

    suspend fun uploadMedia(fileName: String, dataUrl: String): Result<MediaItem> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().uploadMedia(UploadMediaBody(fileName, dataUrl))
            val item = res.body()?.item
            if (res.isSuccessful && item != null) item
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "آپلود تصویر ناموفق بود"))
        }
    }

    suspend fun deleteMedia(id: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().deleteMedia(id)
            if (res.isSuccessful) Unit
            else throw IllegalStateException(parseError(res, "حذف تصویر ناموفق بود"))
        }
    }

    // Colleagues & Shares
    suspend fun listSharesCached(): CachedResult<SharesResponse> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().listShares()
            val body = res.body()
            if (res.isSuccessful && body != null) {
                cache.saveShares(body)
                CachedResult(body, fromCache = false)
            } else throw IllegalStateException(parseError(res, "خطا در دریافت لیست اشتراک‌ها"))
        }.getOrElse { err ->
            CachedResult(cache.loadShares() ?: SharesResponse(), fromCache = true, error = err.message)
        }
    }

    suspend fun createShare(examId: String, target: String, permission: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().createShare(CreateShareBody(examId, target.trim(), permission))
            if (res.isSuccessful && res.body()?.ok != false) res.body()?.id.orEmpty()
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "اشتراک‌گذاری ناموفق بود"))
        }
    }

    suspend fun deleteShare(id: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().deleteShare(id)
            if (res.isSuccessful) Unit
            else throw IllegalStateException(parseError(res, "لغو اشتراک ناموفق بود"))
        }
    }

    // Plans & Changelog
    suspend fun getPlans(): Result<List<PlanInfo>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().getPlans()
            if (res.isSuccessful) {
                val list = res.body()?.plans ?: emptyList()
                cache.savePlans(list)
                list
            } else throw IllegalStateException(parseError(res, "دریافت تعرفه‌ها ناموفق بود"))
        }.recoverCatching { cache.loadPlans() }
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
            if (res.isSuccessful && data != null) {
                cache.saveAdminOverview(data)
                data
            } else throw IllegalStateException(res.body()?.error ?: parseError(res, "دریافت آمار مدیریت ناموفق بود"))
        }.recoverCatching { cache.loadAdminOverview() ?: throw it }
    }

    suspend fun adminUsers(query: String? = null): Result<List<AdminUser>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminListUsers(query?.takeIf { it.isNotBlank() })
            if (res.isSuccessful) {
                val list = res.body()?.users ?: emptyList()
                if (query.isNullOrBlank()) cache.saveAdminUsers(list)
                list
            } else throw IllegalStateException(parseError(res, "دریافت لیست کاربران ناموفق بود"))
        }.recoverCatching { cache.loadAdminUsers() }
    }

    suspend fun adminUpdateUser(id: String, body: AdminUpdateUserBody): Result<AdminUser> = withContext(Dispatchers.IO) {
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
            if (res.isSuccessful) {
                val list = res.body()?.exams ?: emptyList()
                if (query.isNullOrBlank()) cache.saveAdminExams(list)
                list
            } else throw IllegalStateException(parseError(res, "دریافت آزمون‌های سامانه ناموفق بود"))
        }.recoverCatching { cache.loadAdminExams() }
    }

    suspend fun adminUpdateExam(id: String, body: AdminUpdateExamBody): Result<AdminExam> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminUpdateExam(id, body)
            val data = res.body()?.exam
            if (res.isSuccessful && data != null) data
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "بروزرسانی آزمون ناموفق بود"))
        }
    }

    // Landing CMS
    suspend fun getLandingSettings(): CachedResult<LandingSettings> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminGetLanding()
            val cfg = res.body()?.settings
            if (res.isSuccessful && cfg != null) {
                cache.saveLanding(cfg)
                CachedResult(cfg, fromCache = false)
            } else throw IllegalStateException(parseError(res, "دریافت تنظیمات صفحه اصلی ناموفق بود"))
        }.getOrElse { err ->
            CachedResult(cache.loadLanding() ?: LandingSettings(), fromCache = true, error = err.message)
        }
    }

    suspend fun saveLandingSettings(cfg: LandingSettings): Result<LandingSettings> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminSaveLanding(SaveLandingBody(cfg))
            val saved = res.body()?.settings ?: cfg
            if (res.isSuccessful) {
                cache.saveLanding(saved)
                saved
            } else throw IllegalStateException(res.body()?.error ?: parseError(res, "ذخیره تنظیمات صفحه اصلی ناموفق بود"))
        }
    }

    // Backups
    suspend fun listBackups(): CachedResult<List<BackupItem>> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminListBackups()
            if (res.isSuccessful) {
                val list = res.body()?.backups ?: emptyList()
                cache.saveBackups(list)
                CachedResult(list, fromCache = false)
            } else throw IllegalStateException(parseError(res, "دریافت لیست پشتیبان‌ها ناموفق بود"))
        }.getOrElse { err ->
            CachedResult(cache.loadBackups(), fromCache = true, error = err.message)
        }
    }

    suspend fun createBackup(): Result<BackupItem> = withContext(Dispatchers.IO) {
        runCatching {
            val res = api().adminCreateBackup()
            val item = res.body()?.backup
            if (res.isSuccessful && item != null) item
            else throw IllegalStateException(res.body()?.error ?: parseError(res, "ساخت پشتیبان ناموفق بود"))
        }
    }

    fun toJson(obj: Any): String = gson.toJson(obj)
}
