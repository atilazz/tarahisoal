package com.blpsoftar.tarahsoal.data

import com.google.gson.JsonElement

// ---------------------------------------------------------------------------
// Core Auth & User
// ---------------------------------------------------------------------------
data class AppPolicy(
    val minAndroidVersionCode: Int = 1,
    val latestAndroidVersionCode: Int = 104,
    val forceUpdateEnabled: Boolean = false,
    val androidUpdateUrl: String = "",
    val androidUpdateMessage: String = "",
    val requireAppSignature: Boolean = false
)

data class HealthResponse(
    val ok: Boolean = false,
    val service: String? = null,
    val apiVersion: String? = null,
    val appVersion: String? = null,
    val serverTime: String? = null,
    val appPolicy: AppPolicy? = null
)

data class AuthUser(
    val id: String = "",
    val username: String = "",
    val firstName: String = "",
    val lastName: String = "",
    val fullName: String = "",
    val mobile: String = "",
    val email: String = "",
    val jobTitle: String = "",
    val schoolName: String = "",
    val role: String = "teacher",
    val plan: String = "free",
    val storageQuotaBytes: Long = 10485760L,
    val createdAt: String? = null
) {
    val isSuperAdmin: Boolean get() = role.equals("super_admin", ignoreCase = true)
    val displayName: String
        get() = fullName.ifBlank { "$firstName $lastName".trim().ifBlank { username.ifBlank { mobile } } }
}

data class LoginRequest(val identifier: String, val password: String)
data class RegisterRequest(
    val username: String,
    val password: String,
    val firstName: String,
    val lastName: String = "",
    val mobile: String = "",
    val email: String = ""
)
data class RequestOtpBody(val target: String)
data class RequestOtpResponse(
    val ok: Boolean = false,
    val target: String? = null,
    val expiresInSeconds: Int = 300,
    val demoMode: Boolean = false,
    val message: String? = null,
    val error: String? = null
)
data class VerifyOtpBody(
    val target: String,
    val code: String,
    val firstName: String? = null,
    val lastName: String? = null
)
data class UpdateProfileBody(
    val firstName: String? = null,
    val lastName: String? = null,
    val email: String? = null,
    val mobile: String? = null,
    val jobTitle: String? = null,
    val schoolName: String? = null,
    val password: String? = null
)
data class AuthResult(
    val ok: Boolean = false,
    val token: String = "",
    val expiresAt: String? = null,
    val user: AuthUser? = null,
    val error: String? = null
)
data class MeResponse(val ok: Boolean = false, val user: AuthUser? = null, val error: String? = null)

// ---------------------------------------------------------------------------
// Exam, Rich Header (11 templates), Rich Questions (Images, Tables, Matching)
// ---------------------------------------------------------------------------
data class HeaderTemplateInfo(
    val id: String,
    val titleFa: String,
    val titleEn: String,
    val subtitleFa: String
)

val OFFICIAL_HEADER_TEMPLATES = listOf(
    HeaderTemplateInfo("none", "بدون سربرگ", "No Header", "شروع مستقیم از جدول سوالات"),
    HeaderTemplateInfo("classic", "۱. جدول رسمی استاندارد", "1. Standard Official", "قالب جدولی آموزش‌وپرورش"),
    HeaderTemplateInfo("highschool", "۲. دبیرستان و هنرستان", "2. High School", "مشخصات کامل رشته و کلاس"),
    HeaderTemplateInfo("logo_exam", "۳. سربرگ لوگو دار", "3. Logo Branded", "لوگو و عنوان اختصاصی مدرسه"),
    HeaderTemplateInfo("formal_double_frame", "۴. کادر دوتایی رسمی", "4. Formal Double Frame", "قاب رسمی دوتایی امتحانات نهایی"),
    HeaderTemplateInfo("classic_circle_num", "۵. شماره‌دار کلاسیک", "5. Classic Circle Num", "طراحی دایره‌ای مدرن"),
    HeaderTemplateInfo("modern_rounded_card", "۶. کارت مدرن گرد", "6. Modern Rounded Card", "ظاهر تمیز با گوشه‌های نرم"),
    HeaderTemplateInfo("academic_double_rule", "۷. خط‌کشی آکادمیک", "7. Academic Rule", "چیدمان دانشگاهی و منظم"),
    HeaderTemplateInfo("formal_side_student", "۸. ستون مشخصات کناری", "8. Side Student Box", "کادر مشخصات دانش‌آموز در کنار"),
    HeaderTemplateInfo("minimal_dashed_box", "۹. مینیمال نقطه‌چین", "9. Minimal Dashed", "کم‌جوهر و اقتصادی"),
    HeaderTemplateInfo("timeline_modern", "۱۰. تایم‌لاین مدرن", "10. Timeline Modern", "نوار زمان و متادیتای مدرن")
)

data class ExamSummary(
    val id: String = "",
    val title: String = "",
    val courseName: String = "",
    val gradeLevel: String = "",
    val examGrade: String = "",
    val examTerm: String = "",
    val examTrack: String = "",
    val examDate: String = "",
    val headerTemplate: String = "classic",
    val examDensity: String = "normal",
    val digitMode: String = "auto",
    val isPublic: Boolean = false,
    val questionCount: Int = 0,
    val publisherName: String? = null,
    val ownerRole: String? = null,
    val updatedAt: String? = null
)

data class ExamsListResponse(val ok: Boolean = false, val exams: List<ExamSummary> = emptyList(), val error: String? = null)
data class PublicBankResponse(val ok: Boolean = false, val items: List<ExamSummary> = emptyList(), val error: String? = null)

data class ExamHeader(
    val courseName: String = "",
    val gradeLevel: String = "",
    val examGrade: String = "",
    val examTerm: String = "",
    val examTrack: String = "",
    val teacherName: String = "",
    val examDate: String = "",
    val startTime: String = "",
    val duration: String = "90 دقیقه",
    val headerTemplate: String = "classic",
    val showHeader: Boolean = true,
    val headerRepeatMode: String = "first",
    val graderRowMode: String = "double",
    val examInstruction: String = "پاسخ‌ها را خوانا و با خودکار آبی یا مشکی بنویسید.",
    val provinceOffice: String = "اداره کل آموزش و پرورش",
    val districtOffice: String = "",
    val schoolAndShift: String = "",
    val examTitleAndYear: String = "",
    val className: String = "",
    val fieldOfStudy: String = "",
    val examShift: String = "صبح / عصر",
    val questionDesigner: String = "",
    val answerSheetText: String = "دارد / ندارد",
    val gradingDate: String = "",
    val stampText: String = "محل مهر مدرسه",
    val footerMessage: String = "موفق و پیروز باشید",
    val questionsColumnTitle: String = "سوالات",
    val persianFont: String = "B Mitra",
    val englishFont: String = "Courier New",
    val examDensity: String = "normal",
    val digitMode: String = "auto",
    val questionLineSpacing: Float = 0f,
    val optionLineSpacing: Float = 0f,
    val codeLineSpacing: Float = 0f,
    val logoDataUrl: String = "",
    val logoBrandTitle: String = "",
    val logoBrandSubtitle: String = "",
    val examBadgeText: String = "",
    val headerNoticeText: String = ""
)

data class QuestionImage(
    val id: String = "",
    val name: String = "",
    val dataUrl: String = "",
    val url: String = "",
    val width: Int = 200,
    val widthPercent: Int = 45,
    val align: String = "center",
    val caption: String = "",
    val slot: String = "question"
) {
    /** Returns the best usable source (dataUrl or relative/absolute url). */
    val effectiveSrc: String
        get() = dataUrl.ifBlank { url }
}

/**
 * Note: PHP API stores table matrix in `rows` (2D array) whereas some clients use `cells`.
 * Using JsonElement avoids Gson JsonSyntaxException when `rows` is an array instead of Int.
 */
data class QuestionTable(
    val id: String = "",
    val rows: JsonElement? = null,
    val cells: JsonElement? = null,
    val widthPercent: Int = 100,
    val align: String = "center",
    val cellAlign: String = "",
    val direction: String = "rtl",
    val headerRow: Boolean = true,
    val outerBorder: Boolean = true,
    val innerBorder: Boolean = true
) {
    fun matrix(): List<List<String>> {
        val el = cells?.takeIf { it.isJsonArray } ?: rows?.takeIf { it.isJsonArray } ?: return emptyList()
        return runCatching {
            el.asJsonArray.mapNotNull { rowEl ->
                if (rowEl.isJsonArray) rowEl.asJsonArray.map { cellEl ->
                    if (cellEl.isJsonNull) "" else cellEl.asString
                } else null
            }
        }.getOrDefault(emptyList())
    }

    val rowCount: Int get() = matrix().size
    val colCount: Int get() = matrix().maxOfOrNull { it.size } ?: 0

    companion object {
        fun fromMatrix(
            id: String,
            data: List<List<String>>,
            widthPercent: Int = 100,
            align: String = "center",
            direction: String = "rtl",
            headerRow: Boolean = true,
            outerBorder: Boolean = true,
            innerBorder: Boolean = true
        ): QuestionTable {
            val gson = com.google.gson.Gson()
            val arr = gson.toJsonTree(data)
            return QuestionTable(
                id = id,
                rows = arr,
                cells = arr,
                widthPercent = widthPercent,
                align = align,
                direction = direction,
                headerRow = headerRow,
                outerBorder = outerBorder,
                innerBorder = innerBorder
            )
        }
    }
}

data class MatchingPair(
    val left: String = "",
    val right: String = ""
)

data class MatchingBlockData(
    val leftTitle: String = "ستون الف",
    val rightTitle: String = "ستون ب",
    val pairs: List<MatchingPair> = listOf(MatchingPair(), MatchingPair()),
    val showAnswerBox: Boolean = true
)

val OFFICIAL_PERSIAN_FONTS: List<String> = listOf(
    "B Mitra",
    "B Nazanin",
    "B Zar",
    "B Lotus",
    "B Yekan",
    "B Roya",
    "Vazirmatn",
    "Tahoma"
)

val OFFICIAL_ENGLISH_FONTS: List<String> = listOf(
    "Courier New",
    "Times New Roman",
    "Arial",
    "Calibri",
    "Cambria",
    "Consolas",
    "Georgia",
    "Segoe UI"
)

data class QuestionAnswer(
    val kind: String = "descriptive",
    val correctOption: Int? = null,
    val answerText: String = ""
)

data class QuestionItem(
    val id: String = "",
    val prompt: String = "",
    val codeBlock: String = "",
    val optionStyle: String = "none", // none, abcd_fa, abcd_en, tf_fa, tf_en
    val optionLayout: String = "auto", // auto, row, grid, stack
    val options: List<String> = listOf("", "", "", ""),
    val score: String = "1",
    val blankLines: Int = 0,
    val images: List<QuestionImage> = emptyList(),
    val imageLayout: String = "row",
    val afterImagesText: String = "",
    val afterImagesPosition: String = "below",
    val tables: List<QuestionTable> = emptyList(),
    val matching: JsonElement? = null,
    val answer: JsonElement? = null // JsonElement avoids crash when PHP returns [] instead of {}
) {
    fun parsedAnswer(): QuestionAnswer {
        val el = answer ?: return QuestionAnswer()
        if (!el.isJsonObject) return QuestionAnswer()
        return runCatching {
            val obj = el.asJsonObject
            QuestionAnswer(
                kind = obj.get("kind")?.takeIf { !it.isJsonNull }?.asString ?: "descriptive",
                correctOption = obj.get("correctOption")?.takeIf { !it.isJsonNull && it.isJsonPrimitive }?.asInt,
                answerText = obj.get("answerText")?.takeIf { !it.isJsonNull }?.asString.orEmpty()
            )
        }.getOrDefault(QuestionAnswer())
    }

    fun withAnswer(ans: QuestionAnswer): QuestionItem {
        return copy(answer = com.google.gson.Gson().toJsonTree(ans))
    }
}

val OFFICIAL_EXAM_GRADES = listOf("اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم", "یازدهم", "دوازدهم")
val OFFICIAL_EXAM_TERMS = listOf("مستمر اول", "پایانی اول", "مستمر دوم", "پایانی دوم", "شهریور")
val OFFICIAL_EXAM_TRACKS = listOf("دوره اول دبستان", "دوره دوم دبستان", "متوسطه اول", "متوسطه دوم", "هنرستان")

fun localizePlanName(plan: String?, isFa: Boolean): String {
    if (!isFa) return (plan ?: "free").uppercase()
    return when (plan?.lowercase()) {
        "pro" -> "حرفه‌ای"
        "vip" -> "ویژه"
        "school" -> "مدرسه‌ای"
        "enterprise" -> "سازمانی"
        else -> "رایگان"
    }
}

fun toPersianDigits(input: String): String {
    val fa = charArrayOf('۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹')
    return buildString(input.length) {
        for (ch in input) {
            if (ch in '0'..'9') append(fa[ch - '0']) else append(ch)
        }
    }
}

private fun gregorianToJalali(gy: Int, gm: Int, gd: Int): Triple<Int, Int, Int> {
    val gdm = intArrayOf(0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334)
    val gy2 = if (gm > 2) gy + 1 else gy
    var days = 355666 + (365 * gy) + ((gy2 + 3) / 4) - ((gy2 + 99) / 100) + ((gy2 + 399) / 400) + gd + gdm[(gm - 1).coerceIn(0, 11)]
    var jy = -1595 + (33 * (days / 12053))
    days %= 12053
    jy += 4 * (days / 1461)
    days %= 1461
    if (days > 365) {
        jy += (days - 1) / 365
        days = (days - 1) % 365
    }
    val jm = if (days < 186) 1 + (days / 31) else 7 + ((days - 186) / 30)
    val jd = 1 + if (days < 186) (days % 31) else ((days - 186) % 30)
    return Triple(jy, jm, jd)
}

fun formatJalaliDateTime(raw: String, includeTime: Boolean = true): String {
    val s = raw.trim()
    if (s.isBlank()) return "—"
    val rx = Regex("^(\\d{4})[-/](\\d{1,2})[-/](\\d{1,2})(?:[T\\s]+(\\d{1,2}):(\\d{2}))?")
    val m = rx.find(s) ?: return toPersianDigits(s)
    val y = m.groupValues[1].toIntOrNull() ?: return toPersianDigits(s)
    val mo = m.groupValues[2].toIntOrNull() ?: return toPersianDigits(s)
    val d = m.groupValues[3].toIntOrNull() ?: return toPersianDigits(s)
    val h = m.groupValues[4]
    val min = m.groupValues[5]
    val timePart = if (includeTime && h.isNotBlank() && min.isNotBlank()) " · ${h.padStart(2, '0')}:$min" else ""
    if (y in 1300..1599) {
        return toPersianDigits("$y/${mo.toString().padStart(2, '0')}/${d.toString().padStart(2, '0')}$timePart")
    }
    if (y >= 1900 && mo in 1..12 && d in 1..31) {
        val (jy, jm, jd) = gregorianToJalali(y, mo, d)
        return toPersianDigits("$jy/${jm.toString().padStart(2, '0')}/${jd.toString().padStart(2, '0')}$timePart")
    }
    return toPersianDigits(s)
}

data class ExamDetail(
    val id: String = "",
    val title: String = "",
    val header: ExamHeader = ExamHeader(),
    val isPublic: Boolean = false,
    val questions: List<QuestionItem> = emptyList(),
    val updatedAt: String? = null
)

data class ExamDetailResponse(val ok: Boolean = false, val exam: ExamDetail? = null, val error: String? = null)
data class CreateExamBody(val title: String, val header: ExamHeader = ExamHeader())
data class UpdateExamBody(val title: String? = null, val header: ExamHeader? = null, val isPublic: Boolean? = null)
data class IdResponse(
    val ok: Boolean = false,
    val id: String = "",
    val title: String? = null,
    val header: ExamHeader? = null,
    val questionCount: Int? = null,
    val error: String? = null
)
data class ImportJsonBody(val questions: List<JsonElement>)
data class ReorderQuestionsBody(val questionIds: List<String>)
data class ImportJsonResponse(val ok: Boolean = false, val importedCount: Int = 0, val error: String? = null)

data class AppNotificationItem(
    val id: String = "",
    val title: String = "",
    val body: String = "",
    val targetRole: String = "all",
    val linkUrl: String = "",
    val createdAt: String = ""
)

data class NotificationsResponse(
    val ok: Boolean = false,
    val notifications: List<AppNotificationItem> = emptyList(),
    val error: String? = null
)

data class RegisterPushTokenBody(
    val token: String,
    val platform: String = "android",
    val appVersionCode: Int = 104
)

// ---------------------------------------------------------------------------
// Media Library
// ---------------------------------------------------------------------------
data class MediaItem(
    val id: String = "",
    val fileName: String = "",
    val url: String = "",
    val dataUrl: String = "",
    val mimeType: String = "image/png",
    val sizeBytes: Long = 0L,
    val usageCount: Int = 0,
    val createdAt: String = "",
    val source: String = "upload", // "upload" | "exam"
    val examTitle: String = ""
) {
    val effectiveSrc: String get() = dataUrl.ifBlank { url }
}

data class MediaListResponse(
    val ok: Boolean = false,
    val items: List<MediaItem> = emptyList(),
    val usedBytes: Long = 0L,
    val quotaBytes: Long = 10485760L,
    val error: String? = null
)

data class UploadMediaBody(val fileName: String, val dataUrl: String)
data class UploadMediaResponse(val ok: Boolean = false, val item: MediaItem? = null, val error: String? = null)

// ---------------------------------------------------------------------------
// Colleagues & Sharing
// ---------------------------------------------------------------------------
data class ShareRecord(
    val id: String = "",
    val examId: String = "",
    val examTitle: String = "",
    val colleagueName: String = "",
    val permission: String = "view",
    val direction: String = "outgoing"
)

data class SharesResponse(
    val ok: Boolean = false,
    val outgoing: List<ShareRecord> = emptyList(),
    val incoming: List<ShareRecord> = emptyList(),
    val error: String? = null
)

data class CreateShareBody(val examId: String, val targetIdentifier: String, val permission: String = "view")

// ---------------------------------------------------------------------------
// Plans, Changelog & Admin
// ---------------------------------------------------------------------------
data class PlanInfo(
    val id: String = "",
    val name: String = "",
    val priceRials: Long = 0L,
    val priceDisplay: String = "",
    val period: String = "",
    val quotaMb: Int = 10,
    val featured: Boolean = false,
    val features: List<String> = emptyList()
)

data class PlansResponse(val ok: Boolean = false, val plans: List<PlanInfo> = emptyList(), val error: String? = null)

data class AdminOverview(
    val totalUsers: Int = 0,
    val totalAdmins: Int = 0,
    val totalExams: Int = 0,
    val publicExams: Int = 0,
    val totalQuestions: Int = 0,
    val totalStorageBytes: Long = 0L,
    val serverVersion: String = "v0.113.0"
)
data class AdminOverviewResponse(val ok: Boolean = false, val overview: AdminOverview? = null, val error: String? = null)

data class AdminUser(
    val id: String = "",
    val username: String = "",
    val firstName: String = "",
    val lastName: String = "",
    val fullName: String = "",
    val mobile: String = "",
    val email: String = "",
    val role: String = "teacher",
    val plan: String = "free",
    val storageQuotaBytes: Long = 10485760L,
    val examCount: Int = 0,
    val createdAt: String? = null
) {
    val displayName: String
        get() = fullName.ifBlank { "$firstName $lastName".trim().ifBlank { username.ifBlank { mobile } } }
}
data class AdminUsersResponse(val ok: Boolean = false, val users: List<AdminUser> = emptyList(), val error: String? = null)
data class AdminUserResponse(val ok: Boolean = false, val user: AdminUser? = null, val error: String? = null)
data class AdminUpdateUserBody(val role: String? = null, val plan: String? = null, val storageQuotaBytes: Long? = null)

data class AdminExam(
    val id: String = "",
    val title: String = "",
    val courseName: String = "",
    val gradeLevel: String = "",
    val examTerm: String = "",
    val ownerId: String = "",
    val ownerName: String = "",
    val isPublic: Boolean = false,
    val questionCount: Int = 0,
    val updatedAt: String? = null
)
data class AdminExamsResponse(val ok: Boolean = false, val exams: List<AdminExam> = emptyList(), val error: String? = null)
data class AdminExamResponse(val ok: Boolean = false, val exam: AdminExam? = null, val error: String? = null)
data class AdminUpdateExamBody(val isPublic: Boolean? = null, val title: String? = null)

// ---------------------------------------------------------------------------
// Landing CMS (6 Themes, Content, Footer & Section Visibility)
// ---------------------------------------------------------------------------
data class LandingSectionVisibility(
    val interactiveLab: Boolean = true,
    val specializedTools: Boolean = true,
    val headerShowcase: Boolean = true,
    val features: Boolean = true,
    val steps: Boolean = true,
    val mobileApp: Boolean = true,
    val plans: Boolean = true,
    val testimonials: Boolean = true,
    val faqs: Boolean = true,
    val finalCta: Boolean = true
)

data class LandingSettings(
    val activeTemplate: String = "deep-learning",
    val allowVisitorThemeSwitch: Boolean = true,
    val brandName: String = "طراح سوال",
    val brandTagline: String = "سامانه هوشمند طراحی آزمون و بانک سوال",
    val heroTitle: String = "طراحی برگه امتحان استاندارد در چند دقیقه",
    val heroSubtitle: String = "ویرایشگر حرفه‌ای، فرمول ریاضی، جدول، تصویر و خروجی Word و PDF",
    val heroPrimaryCta: String = "شروع طراحی آزمون",
    val heroSecondaryCta: String = "مشاهده امکانات",
    val seoTitle: String = "طراح سوال — طراحی آزمون مدارس",
    val seoDescription: String = "",
    val mobileSectionTitle: String = "اپلیکیشن موبایل طراح سوال",
    val mobileSectionSubtitle: String = "آزمون‌هایتان را همیشه همراه داشته باشید",
    val bazaarUrl: String = "",
    val myketUrl: String = "",
    val mobileComingSoon: Boolean = false,
    val finalCtaTitle: String = "همین حالا اولین آزمون خود را بسازید",
    val finalCtaSubtitle: String = "",
    val finalCtaButton: String = "ساخت حساب رایگان",
    val footerPrivacyNote: String = "تمامی حقوق محفوظ است",
    val supportContact: String = "",
    val footerAboutText: String = "",
    val footerPhone: String = "",
    val footerEmail: String = "",
    val footerAddress: String = "",
    val footerHours: String = "",
    val socialTelegram: String = "",
    val socialInstagram: String = "",
    val socialEitaa: String = "",
    val socialBale: String = "",
    val socialAparat: String = "",
    val socialLinkedin: String = "",
    val footerTrustTitle: String = "",
    val footerTrustDesc: String = "",
    val sectionsVisibility: LandingSectionVisibility = LandingSectionVisibility()
)

data class LandingThemeMeta(
    val id: String,
    val nameFa: String,
    val nameEn: String,
    val descFa: String,
    val primaryHex: Long,
    val accentHex: Long,
    val bgHex: Long,
    val isDark: Boolean
)

val LANDING_THEMES = listOf(
    LandingThemeMeta("deep-learning", "یادگیری عمیق", "Deep Learning", "گرادیانت مدرن تیره و حرفه‌ای", 0xFF6366F1, 0xFFD946EF, 0xFF0F172A, true),
    LandingThemeMeta("edtech", "آموزش هوشمند", "EdTech", "آبی و سفید شاداب مخصوص مدارس", 0xFF517BFE, 0xFF22B573, 0xFFF8FAFF, false),
    LandingThemeMeta("healthtech", "سبز آکادمیک", "Clean Academy", "ساده، آرام و خوانا برای دبیران", 0xFF059669, 0xFF0F172A, 0xFFF8FAFC, false),
    LandingThemeMeta("corporate-radial", "شرکتی مدرن", "Corporate Radial", "ساختارمند و رسمی برای موسسات", 0xFF1E3A8A, 0xFF38BDF8, 0xFF0B1120, true),
    LandingThemeMeta("voxel-isometric", "ایزومتریک سه‌بعدی", "Voxel Isometric", "کارت‌های حجمی و پرانرژی", 0xFFEA580C, 0xFFF59E0B, 0xFFFFF7ED, false),
    LandingThemeMeta("sketch-note", "یادداشت دست‌ساز", "Sketch Note", "حس کاغذ و مداد کلاس درس", 0xFF1F2937, 0xFFDB2777, 0xFFFFFBEB, false)
)

data class LandingSettingsResponse(val ok: Boolean = false, val settings: LandingSettings? = null, val error: String? = null)
data class SaveLandingBody(val settings: LandingSettings)

// ---------------------------------------------------------------------------
// Backups & Changelog
// ---------------------------------------------------------------------------
data class BackupItem(
    val id: String = "",
    val fileName: String = "",
    val sizeBytes: Long = 0L,
    val createdAt: String = ""
)
data class BackupsResponse(val ok: Boolean = false, val backups: List<BackupItem> = emptyList(), val error: String? = null)
data class CreateBackupResponse(val ok: Boolean = false, val backup: BackupItem? = null, val error: String? = null)

data class ChangelogEntry(
    val version: String = "",
    val date: String = "",
    val titleFa: String = "",
    val titleEn: String = "",
    val itemsFa: List<String> = emptyList(),
    val itemsEn: List<String> = emptyList(),
    val tags: List<String> = emptyList()
)
data class ChangelogResponse(val ok: Boolean = false, val entries: List<ChangelogEntry> = emptyList(), val error: String? = null)

data class MessageResponse(
    val ok: Boolean = false,
    val deleted: Boolean? = null,
    val message: String? = null,
    val error: String? = null
)
