package com.blpsoftar.tarahsoal.data

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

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

    @GET("exams")
    suspend fun listExams(): Response<ExamsListResponse>

    @POST("exams")
    suspend fun createExam(@Body body: CreateExamBody): Response<IdResponse>

    @GET("exams/{id}")
    suspend fun getExam(@Path("id") id: String): Response<ExamDetailResponse>

    @PUT("exams/{id}")
    suspend fun updateExam(@Path("id") id: String, @Body body: UpdateExamBody): Response<IdResponse>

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

    @DELETE("exams/{id}/questions/{qid}")
    suspend fun deleteQuestion(
        @Path("id") examId: String,
        @Path("qid") questionId: String
    ): Response<MessageResponse>

    @POST("exams/{id}/import-json")
    suspend fun importJson(@Path("id") examId: String, @Body body: ImportJsonBody): Response<ImportJsonResponse>

    @GET("public-bank")
    suspend fun publicBank(
        @Query("q") query: String? = null,
        @Query("examGrade") examGrade: String? = null,
        @Query("examTerm") examTerm: String? = null,
        @Query("examTrack") examTrack: String? = null
    ): Response<PublicBankResponse>

    @POST("public-bank/{id}/clone")
    suspend fun clonePublicExam(@Path("id") id: String): Response<IdResponse>

    // Super Admin routes
    @GET("admin/overview")
    suspend fun adminOverview(): Response<AdminOverviewResponse>

    @GET("admin/users")
    suspend fun adminListUsers(@Query("q") query: String? = null): Response<AdminUsersResponse>

    @PUT("admin/users/{id}")
    suspend fun adminUpdateUser(
        @Path("id") id: String,
        @Body body: AdminUpdateUserBody
    ): Response<AdminUserResponse>

    @DELETE("admin/users/{id}")
    suspend fun adminDeleteUser(@Path("id") id: String): Response<MessageResponse>

    @GET("admin/exams")
    suspend fun adminListExams(@Query("q") query: String? = null): Response<AdminExamsResponse>

    @PUT("admin/exams/{id}")
    suspend fun adminUpdateExam(
        @Path("id") id: String,
        @Body body: AdminUpdateExamBody
    ): Response<AdminExamResponse>
}
