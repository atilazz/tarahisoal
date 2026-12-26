package com.blpsoftar.tarahsoal.data

import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.Streaming

interface TarrahApiService {

    @GET("health")
    suspend fun health(): Response<HealthResponse>

    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): Response<AuthResult>

    @POST("auth/register")
    suspend fun register(@Body body: RegisterRequest): Response<AuthResult>

    @POST("auth/request-otp")
    suspend fun requestOtp(@Body body: RequestOtpBody): Response<RequestOtpResponse>

    @POST("auth/verify-otp")
    suspend fun verifyOtp(@Body body: VerifyOtpBody): Response<AuthResult>

    @GET("auth/me")
    suspend fun me(): Response<MeResponse>

    @PUT("auth/me")
    suspend fun updateProfile(@Body body: UpdateProfileBody): Response<MeResponse>

    @POST("auth/logout")
    suspend fun logout(): Response<MessageResponse>

    @GET("plans")
    suspend fun getPlans(): Response<PlansResponse>

    @GET("changelog")
    suspend fun getChangelog(): Response<ChangelogResponse>

    // Exams & Rich Questions
    @GET("exams")
    suspend fun listExams(): Response<ExamsListResponse>

    @POST("exams")
    suspend fun createExam(@Body body: CreateExamBody): Response<IdResponse>

    @GET("exams/{id}")
    suspend fun getExam(@Path("id") id: String): Response<ExamDetailResponse>

    @PUT("exams/{id}")
    suspend fun updateExam(@Path("id") id: String, @Body body: UpdateExamBody): Response<IdResponse>

    @POST("exams/{id}/update")
    suspend fun updateExamPost(@Path("id") id: String, @Body body: UpdateExamBody): Response<IdResponse>

    @DELETE("exams/{id}")
    suspend fun deleteExam(@Path("id") id: String): Response<MessageResponse>

    @POST("exams/{id}/questions")
    suspend fun addQuestion(@Path("id") examId: String, @Body body: QuestionItem): Response<IdResponse>

    @PUT("exams/{id}/questions/{qid}")
    suspend fun updateQuestion(
        @Path("id") examId: String,
        @Path("qid") questionId: String,
        @Body body: QuestionItem
    ): Response<IdResponse>

    @POST("exams/{id}/questions/{qid}/update")
    suspend fun updateQuestionPost(
        @Path("id") examId: String,
        @Path("qid") questionId: String,
        @Body body: QuestionItem
    ): Response<IdResponse>

    @DELETE("exams/{id}/questions/{qid}")
    suspend fun deleteQuestion(
        @Path("id") examId: String,
        @Path("qid") questionId: String
    ): Response<MessageResponse>

    @POST("exams/{id}/reorder-questions")
    suspend fun reorderQuestions(
        @Path("id") examId: String,
        @Body body: ReorderQuestionsBody
    ): Response<MessageResponse>

    @POST("exams/{id}/import-json")
    suspend fun importJson(@Path("id") examId: String, @Body body: ImportJsonBody): Response<ImportJsonResponse>

    @Streaming
    @GET("exams/{id}/export/{fmt}")
    suspend fun exportExam(@Path("id") examId: String, @Path("fmt") format: String): Response<ResponseBody>

    // Public Bank
    @GET("public-bank")
    suspend fun publicBank(
        @Query("q") query: String? = null,
        @Query("examGrade") examGrade: String? = null,
        @Query("examTerm") examTerm: String? = null,
        @Query("examTrack") examTrack: String? = null
    ): Response<PublicBankResponse>

    @POST("public-bank/{id}/clone")
    suspend fun clonePublicExam(@Path("id") id: String): Response<IdResponse>

    // Media Library
    @GET("media")
    suspend fun listMedia(): Response<MediaListResponse>

    @POST("media/upload")
    suspend fun uploadMedia(@Body body: UploadMediaBody): Response<UploadMediaResponse>

    @DELETE("media/{id}")
    suspend fun deleteMedia(@Path("id") id: String): Response<MessageResponse>

    // Colleagues & Shares
    @GET("shares")
    suspend fun listShares(): Response<SharesResponse>

    @POST("shares")
    suspend fun createShare(@Body body: CreateShareBody): Response<IdResponse>

    @DELETE("shares/{id}")
    suspend fun deleteShare(@Path("id") id: String): Response<MessageResponse>

    // Notifications & Push Token Registration
    @POST("devices/register-token")
    suspend fun registerPushToken(@Body body: RegisterPushTokenBody): Response<MessageResponse>

    @GET("notifications")
    suspend fun getNotifications(): Response<NotificationsResponse>

    // Super Admin routes
    @GET("admin/overview")
    suspend fun adminOverview(): Response<AdminOverviewResponse>

    @GET("admin/users")
    suspend fun adminListUsers(@Query("q") query: String? = null): Response<AdminUsersResponse>

    @PUT("admin/users/{id}")
    suspend fun adminUpdateUser(@Path("id") id: String, @Body body: AdminUpdateUserBody): Response<AdminUserResponse>

    @DELETE("admin/users/{id}")
    suspend fun adminDeleteUser(@Path("id") id: String): Response<MessageResponse>

    @GET("admin/exams")
    suspend fun adminListExams(@Query("q") query: String? = null): Response<AdminExamsResponse>

    @PUT("admin/exams/{id}")
    suspend fun adminUpdateExam(@Path("id") id: String, @Body body: AdminUpdateExamBody): Response<AdminExamResponse>

    @GET("admin/landing")
    suspend fun adminGetLanding(): Response<LandingSettingsResponse>

    @PUT("admin/landing")
    suspend fun adminSaveLanding(@Body body: SaveLandingBody): Response<LandingSettingsResponse>

    @GET("admin/backups")
    suspend fun adminListBackups(): Response<BackupsResponse>

    @POST("admin/backups")
    suspend fun adminCreateBackup(): Response<CreateBackupResponse>
}
