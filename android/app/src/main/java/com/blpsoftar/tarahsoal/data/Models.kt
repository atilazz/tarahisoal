package com.blpsoftar.tarahsoal.data

import com.google.gson.JsonElement

data class HealthResponse(
    val ok: Boolean = false,
    val service: String? = null,
    val apiVersion: String? = null,
    val appVersion: String? = null,
    val serverTime: String? = null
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

data class LoginRequest(
    val identifier: String,
    val password: String
)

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

data class MeResponse(
    val ok: Boolean = false,
    val user: AuthUser? = null,
    val error: String? = null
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

data class ExamsListResponse(
    val ok: Boolean = false,
    val exams: List<ExamSummary> = emptyList(),
    val error: String? = null
)

data class PublicBankResponse(
    val ok: Boolean = false,
    val items: List<ExamSummary> = emptyList(),
    val error: String? = null
)

data class ExamHeader(
    val courseName: String = "",
    val gradeLevel: String = "",
    val examGrade: String = "",
    val examTerm: String = "",
    val examTrack: String = "",
    val teacherName: String = "",
    val examDate: String = "",
    val duration: String = "90 دقیقه",
    val headerTemplate: String = "classic",
    val examDensity: String = "normal",
    val digitMode: String = "auto",
    val questionLineSpacing: Float = 0f,
    val optionLineSpacing: Float = 0f,
    val codeLineSpacing: Float = 0f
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
    val optionStyle: String = "none",
    val optionLayout: String = "auto",
    val options: List<String> = listOf("", "", "", ""),
    val score: String = "1",
    val blankLines: Int = 0,
    val matching: JsonElement? = null,
    val answer: QuestionAnswer? = null
)

data class ExamDetail(
    val id: String = "",
    val title: String = "",
    val header: ExamHeader = ExamHeader(),
    val isPublic: Boolean = false,
    val questions: List<QuestionItem> = emptyList(),
    val updatedAt: String? = null
)

data class ExamDetailResponse(
    val ok: Boolean = false,
    val exam: ExamDetail? = null,
    val error: String? = null
)

data class CreateExamBody(
    val title: String,
    val header: ExamHeader = ExamHeader()
)

data class UpdateExamBody(
    val title: String? = null,
    val header: ExamHeader? = null,
    val isPublic: Boolean? = null
)

data class IdResponse(
    val ok: Boolean = false,
    val id: String = "",
    val title: String? = null,
    val questionCount: Int? = null,
    val error: String? = null
)

data class ImportJsonBody(
    val questions: List<JsonElement>
)

data class ImportJsonResponse(
    val ok: Boolean = false,
    val importedCount: Int = 0,
    val error: String? = null
)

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

data class PlansResponse(
    val ok: Boolean = false,
    val plans: List<PlanInfo> = emptyList(),
    val error: String? = null
)

data class AdminOverview(
    val totalUsers: Int = 0,
    val totalAdmins: Int = 0,
    val totalExams: Int = 0,
    val publicExams: Int = 0,
    val totalQuestions: Int = 0,
    val totalStorageBytes: Long = 0L,
    val serverVersion: String = "v0.89.0"
)

data class AdminOverviewResponse(
    val ok: Boolean = false,
    val overview: AdminOverview? = null,
    val error: String? = null
)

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

data class AdminUsersResponse(
    val ok: Boolean = false,
    val users: List<AdminUser> = emptyList(),
    val error: String? = null
)

data class AdminUserResponse(
    val ok: Boolean = false,
    val user: AdminUser? = null,
    val error: String? = null
)

data class AdminUpdateUserBody(
    val role: String? = null,
    val plan: String? = null,
    val storageQuotaBytes: Long? = null
)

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

data class AdminExamsResponse(
    val ok: Boolean = false,
    val exams: List<AdminExam> = emptyList(),
    val error: String? = null
)

data class AdminExamResponse(
    val ok: Boolean = false,
    val exam: AdminExam? = null,
    val error: String? = null
)

data class AdminUpdateExamBody(
    val isPublic: Boolean? = null,
    val title: String? = null
)

data class ChangelogEntry(
    val version: String = "",
    val date: String = "",
    val titleFa: String = "",
    val titleEn: String = "",
    val itemsFa: List<String> = emptyList(),
    val itemsEn: List<String> = emptyList(),
    val tags: List<String> = emptyList()
)

data class ChangelogResponse(
    val ok: Boolean = false,
    val entries: List<ChangelogEntry> = emptyList(),
    val error: String? = null
)

data class MessageResponse(
    val ok: Boolean = false,
    val deleted: Boolean? = null,
    val message: String? = null,
    val error: String? = null
)
