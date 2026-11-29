# Ma trận profile và cấu hình tính năng — BR-10

> Snapshot trước BR-11: annotation/profile và cột production dưới đây là lịch sử kiểm kê. Runtime hiện dùng FeatureSet, production đơn lẻ/profile lạ bị từ chối. Xem [cấu hình BR-11](evidence/br11-feature-configuration.md) cho trạng thái và bằng chứng hiện tại.

Ngày 28/11/2026. Bảng điều kiện dưới đây là kiểm kê tĩnh từ annotation thực, không chứng minh mọi context đầy đủ khởi động được. Dấu ✓ là bean đủ điều kiện profile, không đồng nghĩa endpoint/provider hoạt động hoặc schema tương thích. Không thay đổi cấu hình runtime trong BR-10.

## Profile và lệnh chạy hiện tại

| Cách chạy | Profile/hiệu ứng |
| --- | --- |
| Maven `backend/mvnw.cmd -f backend/pom.xml spring-boot:run` | pom đặt spring-boot.run.profiles=g6; khác spring.profiles.default |
| Maven có `-Dspring-boot.run.profiles=g1` (tương tự bootstrap/g2–g6) | chọn rõ stage; tiếp tục hỗ trợ |
| `java -jar backend/target/backend-0.0.1-SNAPSHOT.jar` | khi không có override từ env/CLI/config: spring.profiles.default=bootstrap; không lấy thuộc tính Maven |
| JAR `--spring.profiles.active=g6` hoặc `g6,production` | stage rõ ràng; production thêm cookie Secure |
| Chỉ production | cookie Secure, không cấu hình Flyway/target; expression phủ định có thể bật hội thoại nhưng thiếu bean chỉ g6; không coi là full production hợp lệ |
| SPRING_PROFILES_ACTIVE / SPRING_PROFILES_DEFAULT | có thể ghi đè lựa chọn theo precedence Spring; “bỏ profile” không có nghĩa xóa override môi trường |

| Profile | Flyway/DB trong file profile |
| --- | --- |
| bootstrap | Tắt datasource/JPA/Flyway qua auto-config exclusion |
| g1 | Bật Flyway, target V5 |
| g2 | Bật Flyway, target V8 |
| g3 | Bật Flyway, target V10 |
| g4 | Bật Flyway, target V12 |
| g5 | Bật Flyway, target V15 |
| g6 | Bật Flyway, target V33 |
| production | Chỉ cookie Secure; kế thừa base Flyway=false |

## Controller và nhóm endpoint

| Controller / route khai báo | Điều kiện | bootstrap | g1 | g2 | g3 | g4 | g5 | g6 | production |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AccountAdminController<br>REQUEST: "/api/v1/admin/users")<br>PATCH: "/{id}/access") | "!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5" | — | — | — | — | — | — | ✓ | ✓ |
| AdminActivityController<br>REQUEST: "/api/v1/admin")<br>GET: "/metrics")<br>GET: value = "/audit", params = "!page")<br>GET: value = "/ai-attempts", params = "!page")<br>GET: value = "/audit", params = "page")<br>GET: value = "/ai-attempts", params = "page") | "g6" | — | — | — | — | — | — | ✓ | — |
| AdminAnnouncementController<br>REQUEST: "/api/v1/admin/announcements")<br>POST: "/preview")<br>PUT: "/{id}")<br>POST: "/{id}/publish")<br>POST: "/{id}/archive") | "g6" | — | — | — | — | — | — | ✓ | — |
| CatalogAdminController<br>REQUEST: "/api/v1/admin")<br>GET: "/overview")<br>GET: "/topics")<br>POST: "/topics")<br>PUT: "/topics/{id}")<br>GET: "/topics/{topicId}/scenarios")<br>GET: "/topics/{topicId}/scenarios/{id}/roles")<br>POST: "/topics/{topicId}/scenarios")<br>PUT: "/topics/{topicId}/scenarios/{id}")<br>DELETE: "/topics/{topicId}/scenarios/{id}")<br>POST: "/topics/{topicId}/scenarios/{id}/archive")<br>POST: "/topics/{topicId}/scenarios/{id}/restore") | "!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5" | — | — | — | — | — | — | ✓ | ✓ |
| MaterialAdminController<br>REQUEST: "/api/v1/admin/materials/{kind}")<br>GET: "/lesson-catalog-options")<br>PUT: "/{id}")<br>POST: "/{id}/{action:publish/archive}")<br>DELETE: "/{id}") | "g6" | — | — | — | — | — | — | ✓ | — |
| AccountLifecycleController<br>REQUEST: "/api/v1/auth")<br>POST: "/password-reset/request")<br>POST: "/password-reset/confirm")<br>DELETE: "/account") | "!bootstrap" | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| AuthController<br>REQUEST: "/api/v1/auth")<br>GET: "/csrf")<br>POST: "/register")<br>POST: "/login")<br>GET: "/me")<br>POST: "/password") | "!bootstrap" | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| PracticeController<br>REQUEST: "/api/v1/practice-sessions")<br>GET: "/{id}")<br>PATCH: "/{id}/mode")<br>POST: "/{id}/turns")<br>POST: path = "/{id}/audio", consumes = "multipart/form-data")<br>GET: "/{id}/audio")<br>GET: "/{id}/audio/{audioId}")<br>POST: "/{id}/audio/{audioId}/confirm")<br>DELETE: "/{id}/audio/{audioId}")<br>POST: "/{id}/hints")<br>GET: "/{id}/messages/{messageId}/hint")<br>GET: "/{id}/messages/{messageId}/explanation")<br>POST: "/{id}/messages/{messageId}/explanation")<br>POST: "/{id}/operations/{operation}/retry")<br>POST: "/{id}/operations/{operation}/skip")<br>POST: "/{id}/finish") | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" | — | — | — | — | — | — | ✓ | ✓ |
| FeedbackController<br>REQUEST: "/api/v1/practice-sessions/{id}/feedback")<br>POST: "/retry") | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" | — | — | — | — | — | — | ✓ | ✓ |
| FoundationLearningDataController<br>REQUEST: "/api/v1/learning")<br>DELETE: "/data")<br>DELETE: "/history/{id}") | {"g1", "g2", "g3", "g4", "g5"} | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| LearningController<br>REQUEST: "/api/v1/learning")<br>GET: "/cards")<br>POST: "/cards/from-suggestion/{suggestion}")<br>POST: "/cards/{id}/attempts")<br>GET: "/history")<br>DELETE: "/history/{id}")<br>DELETE: "/data")<br>GET: "/stats") | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" | — | — | — | — | — | — | ✓ | ✓ |
| LearningPlanController<br>REQUEST: "/api/v1/learning/plans")<br>GET: "/{id}")<br>PUT: "/{id}")<br>POST: "/{id}/items")<br>PUT: "/{id}/items/{item}")<br>POST: "/{id}/items/{item}/finish") | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" | — | — | — | — | — | — | ✓ | ✓ |
| NotebookController<br>REQUEST: "/api/v1/learning/notebook")<br>GET: "/spaced")<br>POST: "/from-language-item/{id}")<br>DELETE: "/{id}")<br>GET: "/{id}")<br>POST: "/{id}/attempts") | "!bootstrap & !g1 & !g2" | — | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| ProgressController<br>REQUEST: "/api/v1/learning/progress")<br>GET: "/lessons/{id}")<br>POST: "/lessons/{id}")<br>POST: "/heartbeat")<br>GET: "/notifications")<br>PUT: "/notifications/{id}/read") | "g6" | — | — | — | — | — | — | ✓ | — |
| RecommendationController<br>REQUEST: "/api/v1/learning/recommendations")<br>GET: "/difficulty") | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" | — | — | — | — | — | — | ✓ | ✓ |
| LessonCatalogController<br>REQUEST: "/api/v1/lessons")<br>GET: "/{id}")<br>GET: "/saved")<br>PUT: "/{id}/bookmarks/{kind}")<br>DELETE: "/{id}/bookmarks/{kind}") | "!bootstrap & !g1" | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| LessonMaterialsController<br>GET: "/api/v1/lessons/{id}/materials") | "!bootstrap & !g1 & !g2" | — | — | — | ✓ | ✓ | ✓ | ✓ | ✓ |
| ListeningController<br>REQUEST: "/api/v1")<br>GET: "/lessons/{id}/listening")<br>GET: "/listening/exercises")<br>GET: "/listening/attempts")<br>POST: "/listening/exercises/{id}/attempts")<br>GET: "/listening/attempts/{id}")<br>PUT: "/listening/attempts/{id}/draft")<br>POST: "/listening/attempts/{id}/submit")<br>POST: "/listening/attempts/{id}/abandon")<br>GET: "/listening/attempts/{id}/audio")<br>GET: "/admin/listening-exercises")<br>POST: "/admin/listening-exercises/{id}/publish") | {"g4", "g5", "g6"} | — | — | — | — | ✓ | ✓ | ✓ | — |
| AvatarController<br>REQUEST: AvatarService.API_PATH)<br>GET: "/{key}")<br>PUT: consumes = MediaType.MULTIPART_FORM_DATA_VALUE) | "!bootstrap" | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| PracticeScheduleController<br>REQUEST: "/api/v1/profile/me/practice-schedule") | "!bootstrap" | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| ProfileController<br>REQUEST: "/api/v1/profile/me") | "!bootstrap" | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| PronunciationController<br>REQUEST: "/api/v1/pronunciation")<br>GET: "/drills")<br>POST: value = "/drills/{id}/attempts", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)<br>GET: "/attempts/{id}")<br>GET: "/attempts") | {"g5", "g6"} | — | — | — | — | — | ✓ | ✓ | — |
| CatalogController<br>REQUEST: "/api/v1")<br>GET: "/topics")<br>GET: "/scenarios")<br>GET: "/scenarios/{id}") | "!bootstrap & !g1" | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| FoundationTopicsController<br>GET: "/api/v1/topics") | "g1" | — | ✓ | — | — | — | — | — | — |
| SupportController<br>POST: USER + "/preview")<br>POST: USER)<br>GET: USER)<br>GET: USER + "/{id}")<br>GET: USER + "/{id}/messages")<br>POST: USER + "/{id}/messages")<br>GET: ADMIN)<br>GET: ADMIN + "/assignees")<br>GET: ADMIN + "/{id}")<br>PATCH: ADMIN + "/{id}/assignment")<br>GET: ADMIN + "/{id}/messages")<br>POST: ADMIN + "/{id}/messages")<br>PATCH: ADMIN + "/{id}/status") | "g6" | — | — | — | — | — | — | ✓ | — |
| HealthController<br>REQUEST: "/api/v1/system")<br>GET: "/health")<br>GET: "/features") |  | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

## Bean có điều kiện (mọi module)

| File | @Profile thực |
| --- | --- |
| admin/controller/AccountAdminController.java | "!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5" |
| admin/controller/AdminActivityController.java | "g6" |
| admin/controller/AdminAnnouncementController.java | "g6" |
| admin/controller/CatalogAdminController.java | "!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5" |
| admin/controller/MaterialAdminController.java | "g6" |
| admin/repository/AdminActivityStore.java | "g6" |
| admin/repository/AdminAnnouncementStore.java | "g6" |
| admin/repository/AdminAudit.java | "!bootstrap" |
| admin/repository/AdminMetricsStore.java | "g6" |
| admin/repository/AdminStore.java | "!bootstrap" |
| admin/repository/MaterialAdminRepository.java | "g6" |
| admin/service/AdminActivityService.java | "g6" |
| admin/service/AdminAnnouncementService.java | "g6" |
| admin/service/AdminMetricsService.java | "g6" |
| admin/service/AdminService.java | "!bootstrap" |
| admin/service/MaterialAdminService.java | "g6" |
| ai/config/ChatSettings.java | "!bootstrap" |
| ai/provider/GeminiTextProvider.java | "!bootstrap" |
| ai/repository/AiWorkRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| ai/service/AiAdmissionService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| ai/service/AiRequestCoordinator.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| auth/bootstrap/AdminBootstrap.java | "!bootstrap" |
| auth/controller/AccountLifecycleController.java | "!bootstrap" |
| auth/controller/AuthController.java | "!bootstrap" |
| auth/job/AccountDeletionWorker.java | "!bootstrap" |
| auth/repository/AccountDeletionRepository.java | "!bootstrap" |
| auth/repository/AccountLifecycleRepository.java | "!bootstrap" |
| auth/repository/AccountRateRepository.java | "!bootstrap" |
| auth/security/TokenCipher.java | "!bootstrap" |
| auth/service/AccountLifecycleService.java | "!bootstrap" |
| auth/service/AccountRateLimiter.java | "!bootstrap" |
| auth/service/AccountService.java | "!bootstrap" |
| common/repository/JdbcStore.java | "!bootstrap" |
| config/BootstrapSecurityConfig.java | "bootstrap" |
| config/PhaseZeroDatabaseConfig.java | "p0-db" |
| config/SecurityConfig.java | "!bootstrap" |
| conversation/controller/PracticeController.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/repository/AssistantHelpRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/repository/ConversationHistoryRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/repository/PracticeRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/service/ConversationHistoryService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/service/ExplanationService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/service/HintService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/service/PracticeService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| conversation/service/PracticeSessionService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| feedback/controller/FeedbackController.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| feedback/repository/FeedbackStore.java | "!bootstrap" |
| feedback/service/FeedbackService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| feedback/service/FeedbackValidationService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/controller/FoundationLearningDataController.java | {"g1", "g2", "g3", "g4", "g5"} |
| learning/controller/LearningController.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/controller/LearningPlanController.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/controller/NotebookController.java | "!bootstrap & !g1 & !g2" |
| learning/controller/ProgressController.java | "g6" |
| learning/controller/RecommendationController.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/repository/LearningCleanupRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/repository/LearningPlanRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/repository/LearningStore.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/repository/ProgressRepository.java | "g6" |
| learning/repository/RecommendationRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/service/LearningAccountCleanup.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/service/LearningPlanService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/service/LearningService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| learning/service/NotebookService.java | "!bootstrap & !g1 & !g2" |
| learning/service/ProgressService.java | "g6" |
| learning/service/RecommendationService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| lesson/controller/LessonCatalogController.java | "!bootstrap & !g1" |
| lesson/controller/LessonMaterialsController.java | "!bootstrap & !g1 & !g2" |
| lesson/repository/LessonCatalogRepository.java | "!bootstrap & !g1" |
| lesson/repository/LessonMaterialsRepository.java | "!bootstrap & !g1 & !g2" |
| lesson/service/LessonCatalogService.java | "!bootstrap & !g1" |
| lesson/service/LessonMaterialsService.java | "!bootstrap & !g1 & !g2" |
| listening/controller/ListeningController.java | {"g4", "g5", "g6"} |
| listening/repository/ListeningRepository.java | {"g4", "g5", "g6"} |
| listening/service/AzureListeningSpeech.java | {"g4", "g5", "g6"} |
| listening/service/ListeningAttempts.java | {"g4", "g5", "g6"} |
| listening/service/ListeningPublication.java | {"g4", "g5", "g6"} |
| mail/job/AccountMailWorker.java | "!bootstrap" |
| mail/provider/SmtpMailGateway.java | "!bootstrap" |
| mail/repository/AccountMailRepository.java | "!bootstrap" |
| profile/controller/AvatarController.java | "!bootstrap" |
| profile/controller/PracticeScheduleController.java | "!bootstrap" |
| profile/controller/ProfileController.java | "!bootstrap" |
| profile/repository/AvatarRepository.java | "!bootstrap" |
| profile/repository/PracticeScheduleRepository.java | "!bootstrap" |
| profile/repository/ProfileRepository.java | "!bootstrap" |
| profile/service/AvatarService.java | "!bootstrap" |
| profile/service/PracticeScheduleService.java | "!bootstrap" |
| profile/service/ProfileService.java | "!bootstrap" |
| pronunciation/controller/PronunciationController.java | {"g5", "g6"} |
| pronunciation/job/PronunciationWorker.java | {"g5", "g6"} |
| pronunciation/repository/ConversationPronunciationRepository.java | "g6" |
| pronunciation/repository/PronunciationRepository.java | {"g5", "g6"} |
| pronunciation/service/AzureAssessmentOutput.java | {"g5", "g6"} |
| pronunciation/service/AzurePronunciationProvider.java | {"g5", "g6"} |
| pronunciation/service/ConversationPronunciation.java | "g6" |
| pronunciation/service/PronunciationAudio.java | {"g5", "g6"} |
| pronunciation/service/PronunciationService.java | {"g5", "g6"} |
| review/repository/ReviewRepository.java | "!bootstrap & !g1 & !g2" |
| review/service/ReviewService.java | "!bootstrap & !g1 & !g2" |
| scenario/controller/CatalogController.java | "!bootstrap & !g1" |
| scenario/controller/FoundationTopicsController.java | "g1" |
| scenario/repository/CatalogRepository.java | "!bootstrap" |
| scenario/repository/PracticeScenarioRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| scenario/service/CatalogService.java | "!bootstrap" |
| statistics/repository/LearningStatisticsRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| statistics/service/LearningStatisticsService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| support/controller/SupportController.java | "g6" |
| support/repository/SupportRepository.java | "g6" |
| support/service/SupportService.java | "g6" |
| user/repository/UserRepository.java | "!bootstrap" |
| voice/repository/VoiceDraftRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| voice/repository/VoiceStorageRepository.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| voice/service/VoiceDraftService.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |
| voice/service/VoiceStorage.java | "g6 &#124; (!bootstrap & !g1 & !g2 & !g3 & !g4 & !g5)" |

## Optional dependency / provider lười

| Consumer | Field |
| --- | --- |
| auth/job/AccountDeletionWorker.java | `private final Optional<LearningAccountCleanup> learning;` |
| auth/job/AccountDeletionWorker.java | `private final Optional<PronunciationService> pronunciation;` |
| conversation/service/PracticeSessionService.java | `private final java.util.Optional<vn.englishconversation.pronunciation.service.ConversationPronunciation> pronunciation;` |
| feedback/repository/FeedbackStore.java | `private final Optional<ProgressRepository> progress;` |
| learning/controller/FoundationLearningDataController.java | `private final Optional<LessonCatalogService> lessons;` |
| learning/controller/FoundationLearningDataController.java | `private final Optional<NotebookService> notebook;` |
| learning/controller/FoundationLearningDataController.java | `private final Optional<ListeningAttempts> listening;` |
| learning/controller/FoundationLearningDataController.java | `private final Optional<PronunciationService> pronunciation;` |
| learning/service/LearningService.java | `private final java.util.Optional<vn.englishconversation.listening.service.ListeningAttempts> listening;` |
| learning/service/LearningService.java | `private final java.util.Optional<vn.englishconversation.pronunciation.service.PronunciationService> pronunciation;` |
| learning/service/LearningService.java | `private final java.util.Optional<vn.englishconversation.learning.repository.ProgressRepository> progress;` |
| listening/service/ListeningAttempts.java | `private final java.util.Optional<vn.englishconversation.learning.service.ProgressService> progress;` |
| pronunciation/job/PronunciationWorker.java | `private final java.util.Optional<vn.englishconversation.learning.service.ProgressService> progress;` |
| voice/service/VoiceDraftService.java | `private final java.util.Optional<vn.englishconversation.pronunciation.service.ConversationPronunciation> pronunciation;` |

## Security và controller thay thế

- BootstrapSecurityConfig cho phép GET health/features; route khác vẫn bị chặn. HealthEndpointTest xác minh HTTP methods và business path.
- SecurityConfig (!bootstrap) yêu cầu Session/CSRF, /admin/** là ADMIN; progress/plans/support có role LEARNER hoặc role tương ứng; cuối chain là anyRequest.denyAll. Auth public gồm CSRF/login/register/reset, system GET health/features. Xem source cho danh sách matcher đầy đủ; không diễn giải matcher authenticated thành cờ bật tính năng.
- Route nằm ngoài matcher bị denyAll kể cả admin đã đăng nhập. Route được matcher cho phép nhưng controller vắng có thể đi tới 404 sau xác thực; hiện chưa có cơ chế tự denyAll theo feature flag. BR-11 phải đồng bộ controller và security khi áp dụng flags.
- FoundationLearningDataController (g1–g5) thay LearningController (g6 hoặc biểu thức phủ định) cho DELETE learning/data và history/{id}; history stage nền trả 404. Không ghép nhiều stage vì có thể trùng handler. Cleanup foundation dùng Optional các module, không tự tạo module thiếu.
- GeminiTextProvider được tạo ở !bootstrap, nhưng app.gemini.enabled=false mặc định; g1–g5 ép false. Azure listening chỉ g4/g5/g6, pronunciation chỉ g5/g6; enabled mặc định false, còn cần key/region và giới hạn. SMTP bean/worker ở !bootstrap nhưng MAIL_ENABLED và MAIL_REMINDERS_ENABLED mặc định false. Không suy ra được phép gọi thật từ việc có bean hoặc key.
- Các profile thấp dùng target schema cũ; code hiện tại có mapper dùng cột mới (ví dụ review schedule V26) và bean chỉ g6. Đây là rủi ro tương thích cần BR-11/BR-12, không khẳng định mọi endpoint stage đều đã chạy đủ chỉ từ kiểm kê.

## Đề xuất typed và lộ trình

Xem [ADR 0021](../../decisions/0021-feature-configuration-plan.md). Chưa triển khai flags hoặc validator trong runtime. Bằng chứng context và giới hạn nằm tại [nghiệm thu BR-10](evidence/br10-profile-matrix.md).

Ngoại lệ công cụ P0: `bootstrap,p0-db` là cấu hình kiểm tra DB riêng, không phải ghép bootstrap với stage nghiệp vụ. PhaseZeroDatabaseConfig có guard bắt bootstrap, URL/schema english_conversation và cổng 3306 cùng marker/credential P0; không áp dụng script portable 3307 tùy tiện và không chạy trong BR-10. Bridge/validator BR-11 phải giữ ngoại lệ công cụ này riêng hoặc cung cấp lệnh thay thế được kiểm chứng, không vô tình chặn quy trình P0 cũ. Profile p0-db đứng riêng không được coi là cấu hình nghiệp vụ hợp lệ.
