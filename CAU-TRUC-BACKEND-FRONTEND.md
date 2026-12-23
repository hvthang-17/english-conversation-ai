# Tra cứu mã nguồn backend và frontend

Có 337 tệp backend và 163 tệp frontend trong cây làm việc ngày 18/12/2026. Gồm tệp Git theo dõi và tệp mới chưa bị bỏ qua. Không liệt kê thư viện cài cục bộ, sản phẩm build hay cấu hình riêng bị Git bỏ qua.

Đọc theo luồng trong [hướng dẫn nghiệp vụ](LUONG-CHUC-NANG-VA-MA-NGUON.md). Dùng Ctrl+F để tìm tên tệp trong bảng dưới đây. Các tên hàm, kiểu là ví dụ trích tự động để định vị mã. Đây là bản tra cứu tĩnh, chưa kiểm tra dịch vụ đang chạy.

## Lần theo một lượt hội thoại

1. React khởi động ở main.tsx. App.tsx dùng routes.ts để nhận diện đường dẫn dạng #/practice/42.
2. PracticeChat.tsx gửi content và clientRequestId qua client.ts đến POST /api/v1/practice-sessions/42/turns. Số 42 là ví dụ về mã buổi.
3. PracticeController chuyển người dùng đã xác thực, mã buổi và nội dung cho PracticeService.send. PracticeSessionService phối hợp kiểm tra buổi, ghi nhận lượt và điều phối AI.
4. PracticeRepository làm việc với dữ liệu buổi. AiRequestCoordinator theo dõi yêu cầu AI. Trình duyệt dùng messages để vẽ hội thoại và turns để theo dõi trạng thái lượt.

## Quy ước đọc thư mục

Backend chia theo nghiệp vụ. Controller tiếp nhận HTTP, DTO mô tả dữ liệu trao đổi, service xử lý quy tắc và repository làm việc với MySQL. Các migration SQL và Java chạy theo số phiên bản V1–V37.

Frontend chia thành app điều phối, features chứa màn hình nghiệp vụ và shared cung cấp công cụ dùng chung. Tệp .tsx thường chứa JSX, .ts chứa logic hoặc kiểu dữ liệu, .css định dạng giao diện.

## Backend

### backend/.mvn/wrapper



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [maven-wrapper.properties](backend/.mvn/wrapper/maven-wrapper.properties) | Cấu hình bản Maven mà wrapper tải |

### backend



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AGENTS.md](backend/AGENTS.md) | Quy ước làm việc trong thư mục |
| [mvnw](backend/mvnw) | Chạy Maven Wrapper trên Linux hoặc macOS |
| [mvnw.cmd](backend/mvnw.cmd) | Chạy Maven Wrapper trên Windows |
| [pom.xml](backend/pom.xml) | Khai báo phiên bản Java, thư viện và quy trình build Maven |
| [README.md](backend/README.md) | Hướng dẫn và phạm vi của thư mục |

### backend/src/main/java/db/migration



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [V10__starter_language_materials.java](backend/src/main/java/db/migration/V10__starter_language_materials.java) | Flyway · Nạp học liệu mẫu |
| [V12__starter_listening_exercises.java](backend/src/main/java/db/migration/V12__starter_listening_exercises.java) | Flyway · Nạp bài nghe mẫu |

### backend/src/main/java/vn/englishconversation/admin

Quản trị tài khoản, nội dung, thông báo và nhật ký

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/AccountAdminController.java](backend/src/main/java/vn/englishconversation/admin/controller/AccountAdminController.java) | Nhận yêu cầu HTTP · /api/v1/admin/users · list, access |
| [controller/AdminActivityController.java](backend/src/main/java/vn/englishconversation/admin/controller/AdminActivityController.java) | Nhận yêu cầu HTTP · /api/v1/admin · metrics, audit, attempts, auditPage |
| [controller/AdminAnnouncementController.java](backend/src/main/java/vn/englishconversation/admin/controller/AdminAnnouncementController.java) | Nhận yêu cầu HTTP · /api/v1/admin/announcements · list, preview, create, update |
| [controller/CatalogAdminController.java](backend/src/main/java/vn/englishconversation/admin/controller/CatalogAdminController.java) | Nhận yêu cầu HTTP · /api/v1/admin · overview, topics, createTopic, updateTopic |
| [controller/MaterialAdminController.java](backend/src/main/java/vn/englishconversation/admin/controller/MaterialAdminController.java) | Nhận yêu cầu HTTP · /api/v1/admin/materials/{kind} · list, lessonCatalogOptions, create, update |
| [dto/AdminActivity.java](backend/src/main/java/vn/englishconversation/admin/dto/AdminActivity.java) | Cấu trúc dữ liệu trao đổi |
| [dto/AdminAnnouncement.java](backend/src/main/java/vn/englishconversation/admin/dto/AdminAnnouncement.java) | Cấu trúc dữ liệu trao đổi · Audience, Level, Draft, Save |
| [dto/AdminCatalog.java](backend/src/main/java/vn/englishconversation/admin/dto/AdminCatalog.java) | Cấu trúc dữ liệu trao đổi · TopicInput, Topic, ScenarioVariant, ScenarioInput |
| [dto/AdminMetrics.java](backend/src/main/java/vn/englishconversation/admin/dto/AdminMetrics.java) | Cấu trúc dữ liệu trao đổi · Accounts, Learning, Catalog, Content |
| [dto/AdminOverview.java](backend/src/main/java/vn/englishconversation/admin/dto/AdminOverview.java) | Cấu trúc dữ liệu trao đổi |
| [dto/AdminPage.java](backend/src/main/java/vn/englishconversation/admin/dto/AdminPage.java) | Cấu trúc dữ liệu trao đổi |
| [dto/LessonCatalogOptions.java](backend/src/main/java/vn/englishconversation/admin/dto/LessonCatalogOptions.java) | Cấu trúc dữ liệu trao đổi · Lesson, Topic, Scenario |
| [dto/MaterialKind.java](backend/src/main/java/vn/englishconversation/admin/dto/MaterialKind.java) | Cấu trúc dữ liệu trao đổi · List |
| [dto/UpdateAccountAccessRequest.java](backend/src/main/java/vn/englishconversation/admin/dto/UpdateAccountAccessRequest.java) | Cấu trúc dữ liệu trao đổi |
| [repository/AdminActivityStore.java](backend/src/main/java/vn/englishconversation/admin/repository/AdminActivityStore.java) | Đọc hoặc ghi dữ liệu · list |
| [repository/AdminAnnouncementStore.java](backend/src/main/java/vn/englishconversation/admin/repository/AdminAnnouncementStore.java) | Đọc hoặc ghi dữ liệu · list, get, create, update |
| [repository/AdminAudit.java](backend/src/main/java/vn/englishconversation/admin/repository/AdminAudit.java) | Đọc hoặc ghi dữ liệu · account, catalog, record, catalogDeleted |
| [repository/AdminMetricsStore.java](backend/src/main/java/vn/englishconversation/admin/repository/AdminMetricsStore.java) | Đọc hoặc ghi dữ liệu · utcNow, accounts, learning, popularContent |
| [repository/AdminStore.java](backend/src/main/java/vn/englishconversation/admin/repository/AdminStore.java) | Đọc hoặc ghi dữ liệu · users, topics, topic, saveTopic |
| [repository/MaterialAdminRepository.java](backend/src/main/java/vn/englishconversation/admin/repository/MaterialAdminRepository.java) | Đọc hoặc ghi dữ liệu · PronunciationContent, MaterialState, LessonVisibility, TopicContent |
| [service/AdminActivityService.java](backend/src/main/java/vn/englishconversation/admin/service/AdminActivityService.java) | Xử lý nghiệp vụ · list |
| [service/AdminAnnouncementService.java](backend/src/main/java/vn/englishconversation/admin/service/AdminAnnouncementService.java) | Xử lý nghiệp vụ · list, preview, create, update |
| [service/AdminMetricsService.java](backend/src/main/java/vn/englishconversation/admin/service/AdminMetricsService.java) | Xử lý nghiệp vụ · metrics, validateDays |
| [service/AdminService.java](backend/src/main/java/vn/englishconversation/admin/service/AdminService.java) | Xử lý nghiệp vụ · users, topics, scenarios, scenarioVariants |
| [service/MaterialAdminService.java](backend/src/main/java/vn/englishconversation/admin/service/MaterialAdminService.java) | Xử lý nghiệp vụ · lessonCatalogOptions, list, save, change |

### backend/src/main/java/vn/englishconversation/ai

Điều phối yêu cầu AI, giới hạn lượt và kết nối nhà cung cấp

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [config/ChatSettings.java](backend/src/main/java/vn/englishconversation/ai/config/ChatSettings.java) | Thiết lập cấu hình · fingerprintsReady |
| [package-info.java](backend/src/main/java/vn/englishconversation/ai/package-info.java) | Tài liệu phạm vi package |
| [provider/GeminiTextProvider.java](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java) | Giao tiếp với dịch vụ ngoài · TextProvider, ready, providerName, model |
| [provider/TextProvider.java](backend/src/main/java/vn/englishconversation/ai/provider/TextProvider.java) | Giao tiếp với dịch vụ ngoài · failure, success |
| [repository/AiWorkRepository.java](backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java) | Đọc hoặc ghi dữ liệu · SelectedOperation, ExpiredRequest, RequestState, retryDelayCount |
| [service/AdmissionEvent.java](backend/src/main/java/vn/englishconversation/ai/service/AdmissionEvent.java) | Xử lý nghiệp vụ · outcome |
| [service/AiAdmissionService.java](backend/src/main/java/vn/englishconversation/ai/service/AiAdmissionService.java) | Xử lý nghiệp vụ · reserve, afterCompletion |
| [service/AiRequestCoordinator.java](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java) | Quản lý trạng thái và chống xử lý trùng yêu cầu AI |

### backend/src/main/java/vn/englishconversation/auth

Xác thực, phiên đăng nhập và vòng đời tài khoản

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AccountPrincipal.java](backend/src/main/java/vn/englishconversation/auth/AccountPrincipal.java) | Định nghĩa dùng trong mô-đun · getName |
| [bootstrap/AdminBootstrap.java](backend/src/main/java/vn/englishconversation/auth/bootstrap/AdminBootstrap.java) | Khởi tạo tài khoản quản trị · ApplicationRunner, run |
| [controller/AccountLifecycleController.java](backend/src/main/java/vn/englishconversation/auth/controller/AccountLifecycleController.java) | Nhận yêu cầu HTTP · /api/v1/auth · Email, Reset, Delete, resetRequest |
| [controller/AuthController.java](backend/src/main/java/vn/englishconversation/auth/controller/AuthController.java) | Nhận yêu cầu HTTP · /api/v1/auth · csrf, register, login, me |
| [dto/ChangePasswordRequest.java](backend/src/main/java/vn/englishconversation/auth/dto/ChangePasswordRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/CredentialsRequest.java](backend/src/main/java/vn/englishconversation/auth/dto/CredentialsRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/CsrfResponse.java](backend/src/main/java/vn/englishconversation/auth/dto/CsrfResponse.java) | Cấu trúc dữ liệu trao đổi |
| [job/AccountDeletionWorker.java](backend/src/main/java/vn/englishconversation/auth/job/AccountDeletionWorker.java) | Tác vụ nền · sweep |
| [repository/AccountDeletionRepository.java](backend/src/main/java/vn/englishconversation/auth/repository/AccountDeletionRepository.java) | Đọc hoặc ghi dữ liệu · JobId, DeletionJob, AccountId, AvatarKey |
| [repository/AccountLifecycleRepository.java](backend/src/main/java/vn/englishconversation/auth/repository/AccountLifecycleRepository.java) | Đọc hoặc ghi dữ liệu · TokenOwner, TokenEmail, consumeActiveTokens, cancelPendingMail |
| [repository/AccountRateRepository.java](backend/src/main/java/vn/englishconversation/auth/repository/AccountRateRepository.java) | Đọc hoặc ghi dữ liệu · Bucket, ensureBucket, lockBucket, resetWindow |
| [security/AccountPrincipal.java](backend/src/main/java/vn/englishconversation/auth/security/AccountPrincipal.java) | Xử lý bảo mật · getName |
| [security/AccountStateFilter.java](backend/src/main/java/vn/englishconversation/auth/security/AccountStateFilter.java) | Kiểm tra trạng thái tài khoản khi xử lý request |
| [security/TokenCipher.java](backend/src/main/java/vn/englishconversation/auth/security/TokenCipher.java) | Xử lý bảo mật · available, hash, encrypt, decrypt |
| [service/AccountLifecycleService.java](backend/src/main/java/vn/englishconversation/auth/service/AccountLifecycleService.java) | Xử lý nghiệp vụ · publicUrl, mailAvailable, invalidateReset, requestReset |
| [service/AccountRateLimiter.java](backend/src/main/java/vn/englishconversation/auth/service/AccountRateLimiter.java) | Xử lý nghiệp vụ · check |
| [service/AccountService.java](backend/src/main/java/vn/englishconversation/auth/service/AccountService.java) | Xử lý nghiệp vụ · email, password, register, login |

### backend/src/main/java/vn/englishconversation/common

Tiện ích JDBC và hợp đồng lỗi dùng chung

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [dto/ApiErrorResponse.java](backend/src/main/java/vn/englishconversation/common/dto/ApiErrorResponse.java) | Cấu trúc dữ liệu trao đổi |
| [exception/ApiErrors.java](backend/src/main/java/vn/englishconversation/common/exception/ApiErrors.java) | Chuyển ngoại lệ thành phản hồi lỗi HTTP |
| [exception/ApiException.java](backend/src/main/java/vn/englishconversation/common/exception/ApiException.java) | Định nghĩa dùng trong mô-đun · RuntimeException |
| [package-info.java](backend/src/main/java/vn/englishconversation/common/package-info.java) | Tài liệu phạm vi package |
| [repository/JdbcStore.java](backend/src/main/java/vn/englishconversation/common/repository/JdbcStore.java) | Đọc hoặc ghi dữ liệu · Row, text, number, flag |

### backend/src/main/java/vn/englishconversation/config

Cấu hình bảo mật, cơ sở dữ liệu và bật tắt tính năng

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [BootstrapSecurityConfig.java](backend/src/main/java/vn/englishconversation/config/BootstrapSecurityConfig.java) | Thiết lập cấu hình |
| [features/DisabledFeatureRoutes.java](backend/src/main/java/vn/englishconversation/config/features/DisabledFeatureRoutes.java) | Điều kiện bật tính năng · matches |
| [features/FeatureCondition.java](backend/src/main/java/vn/englishconversation/config/features/FeatureCondition.java) | Điều kiện bật tính năng · matches |
| [features/FeatureConfiguration.java](backend/src/main/java/vn/englishconversation/config/features/FeatureConfiguration.java) | Điều kiện bật tính năng · featureSet |
| [features/FeatureEnabled.java](backend/src/main/java/vn/englishconversation/config/features/FeatureEnabled.java) | Điều kiện bật tính năng |
| [features/FeatureProperties.java](backend/src/main/java/vn/englishconversation/config/features/FeatureProperties.java) | Điều kiện bật tính năng · Stage |
| [features/FeatureSet.java](backend/src/main/java/vn/englishconversation/config/features/FeatureSet.java) | Điều kiện bật tính năng · full, enabled, resolve |
| [PhaseZeroDatabaseConfig.java](backend/src/main/java/vn/englishconversation/config/PhaseZeroDatabaseConfig.java) | Thiết lập cấu hình |
| [SecurityConfig.java](backend/src/main/java/vn/englishconversation/config/SecurityConfig.java) | Quy định quyền truy cập HTTP và bảo vệ phiên |

### backend/src/main/java/vn/englishconversation/conversation

Tạo buổi, xử lý lượt nói, gợi ý và giải thích

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/PracticeController.java](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java) | Nhận yêu cầu HTTP · /api/v1/practice-sessions · create, get, updateMode, send |
| [dto/ChangePracticeModeRequest.java](backend/src/main/java/vn/englishconversation/conversation/dto/ChangePracticeModeRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/CreatePracticeRequest.java](backend/src/main/java/vn/englishconversation/conversation/dto/CreatePracticeRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/ExplanationRequest.java](backend/src/main/java/vn/englishconversation/conversation/dto/ExplanationRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/ExplanationResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/ExplanationResponse.java) | Cấu trúc dữ liệu trao đổi |
| [dto/HintRequest.java](backend/src/main/java/vn/englishconversation/conversation/dto/HintRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/HintResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/HintResponse.java) | Cấu trúc dữ liệu trao đổi |
| [dto/MessageResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/MessageResponse.java) | Cấu trúc dữ liệu trao đổi |
| [dto/OperationResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/OperationResponse.java) | Cấu trúc dữ liệu trao đổi |
| [dto/PracticeResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/PracticeResponse.java) | Cấu trúc dữ liệu trao đổi |
| [dto/RetryRequest.java](backend/src/main/java/vn/englishconversation/conversation/dto/RetryRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/SendTextRequest.java](backend/src/main/java/vn/englishconversation/conversation/dto/SendTextRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/TurnCoachResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/TurnCoachResponse.java) | Cấu trúc dữ liệu trao đổi · VocabularySuggestion |
| [dto/TurnResponse.java](backend/src/main/java/vn/englishconversation/conversation/dto/TurnResponse.java) | Cấu trúc dữ liệu trao đổi |
| [package-info.java](backend/src/main/java/vn/englishconversation/conversation/package-info.java) | Tài liệu phạm vi package |
| [repository/AssistantHelpRepository.java](backend/src/main/java/vn/englishconversation/conversation/repository/AssistantHelpRepository.java) | Đọc hoặc ghi dữ liệu · ExplanationState, HelpMessage, HelpOperation, HintLink |
| [repository/ConversationHistoryRepository.java](backend/src/main/java/vn/englishconversation/conversation/repository/ConversationHistoryRepository.java) | Đọc hoặc ghi dữ liệu · history, lockSession, lockAllSessions, deletePractice |
| [repository/PracticeRepository.java](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java) | Đọc hoặc ghi dữ liệu · Message, Session, ownedSession, session |
| [repository/TurnCoachRepository.java](backend/src/main/java/vn/englishconversation/conversation/repository/TurnCoachRepository.java) | Đọc hoặc ghi dữ liệu · Existing, find, create, save |
| [service/ConversationHistoryService.java](backend/src/main/java/vn/englishconversation/conversation/service/ConversationHistoryService.java) | Xử lý nghiệp vụ · history, delete, clearLocked |
| [service/ExplanationAnalysis.java](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationAnalysis.java) | Xử lý nghiệp vụ |
| [service/ExplanationService.java](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationService.java) | Xử lý nghiệp vụ · getExplanation, explain |
| [service/HintService.java](backend/src/main/java/vn/englishconversation/conversation/service/HintService.java) | Xử lý nghiệp vụ · hint, getHint |
| [service/PracticeService.java](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java) | Điểm gọi chung cho các thao tác trong buổi luyện |
| [service/PracticeSessionService.java](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java) | Điều phối giao dịch, lượt hội thoại và công việc AI |
| [service/TurnCoachService.java](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java) | Xử lý nghiệp vụ · coach, practicePronunciation |

### backend/src/main/java/vn/englishconversation



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [EnglishConversationApplication.java](backend/src/main/java/vn/englishconversation/EnglishConversationApplication.java) | Điểm vào Spring Boot, khởi tạo ứng dụng và quét bean |

### backend/src/main/java/vn/englishconversation/feedback

Phân tích, kiểm tra và trình bày nhận xét cuối buổi

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/FeedbackController.java](backend/src/main/java/vn/englishconversation/feedback/controller/FeedbackController.java) | Nhận yêu cầu HTTP · /api/v1/practice-sessions/{id}/feedback · get, generate, retry |
| [dto/FeedbackResponse.java](backend/src/main/java/vn/englishconversation/feedback/dto/FeedbackResponse.java) | Cấu trúc dữ liệu trao đổi · RepeatedError |
| [dto/FeedbackResult.java](backend/src/main/java/vn/englishconversation/feedback/dto/FeedbackResult.java) | Cấu trúc dữ liệu trao đổi · Correction, Suggestion, SuggestionSource, Coaching |
| [package-info.java](backend/src/main/java/vn/englishconversation/feedback/package-info.java) | Tài liệu phạm vi package |
| [repository/FeedbackStore.java](backend/src/main/java/vn/englishconversation/feedback/repository/FeedbackStore.java) | Đọc hoặc ghi dữ liệu · create, setStatus, vocabularyReferences, save |
| [service/FeedbackAnalysis.java](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackAnalysis.java) | Xử lý nghiệp vụ · VERSION, PREVIOUS_VERSION, canRetryRejectedV3, canRetryAfterValidatorUpdate |
| [service/FeedbackAnswerGuide.java](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackAnswerGuide.java) | Xử lý nghiệp vụ · needsFrame, withFrames |
| [service/FeedbackService.java](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackService.java) | Xử lý nghiệp vụ · getFeedback, generateFeedback |
| [service/FeedbackValidationService.java](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackValidationService.java) | Xử lý nghiệp vụ · validate |
| [service/FeedbackVocabulary.java](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackVocabulary.java) | Xử lý nghiệp vụ · Reference, verify |

### backend/src/main/java/vn/englishconversation/learning

Sổ tay, kế hoạch, tiến độ và đề xuất học

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/FoundationLearningDataController.java](backend/src/main/java/vn/englishconversation/learning/controller/FoundationLearningDataController.java) | Nhận yêu cầu HTTP · /api/v1/learning · deleteData, deleteSession |
| [controller/LearningController.java](backend/src/main/java/vn/englishconversation/learning/controller/LearningController.java) | Nhận yêu cầu HTTP · /api/v1/learning · cards, save, answer, history |
| [controller/LearningPlanController.java](backend/src/main/java/vn/englishconversation/learning/controller/LearningPlanController.java) | Nhận yêu cầu HTTP · /api/v1/learning/plans · list, detail, create, edit |
| [controller/NotebookController.java](backend/src/main/java/vn/englishconversation/learning/controller/NotebookController.java) | Nhận yêu cầu HTTP · /api/v1/learning/notebook · cards, spaced, save, savePhrase |
| [controller/ProgressController.java](backend/src/main/java/vn/englishconversation/learning/controller/ProgressController.java) | Nhận yêu cầu HTTP · /api/v1/learning/progress · Pulse, dashboard, completion, mark |
| [controller/RecommendationController.java](backend/src/main/java/vn/englishconversation/learning/controller/RecommendationController.java) | Nhận yêu cầu HTTP · /api/v1/learning/recommendations · difficulty, list |
| [dto/DifficultyAdvice.java](backend/src/main/java/vn/englishconversation/learning/dto/DifficultyAdvice.java) | Cấu trúc dữ liệu trao đổi · Suggestion |
| [dto/LearningData.java](backend/src/main/java/vn/englishconversation/learning/dto/LearningData.java) | Cấu trúc dữ liệu trao đổi · ReviewAnswer, Page, Card, HistoryEntry |
| [dto/LearningPlanData.java](backend/src/main/java/vn/englishconversation/learning/dto/LearningPlanData.java) | Cấu trúc dữ liệu trao đổi · SourceType, Result, Settings, Create |
| [dto/LearningRecommendation.java](backend/src/main/java/vn/englishconversation/learning/dto/LearningRecommendation.java) | Cấu trúc dữ liệu trao đổi · Focus |
| [dto/NotebookData.java](backend/src/main/java/vn/englishconversation/learning/dto/NotebookData.java) | Cấu trúc dữ liệu trao đổi · Status, Mode, Rating, Card |
| [repository/LearningCleanupRepository.java](backend/src/main/java/vn/englishconversation/learning/repository/LearningCleanupRepository.java) | Đọc hoặc ghi dữ liệu · AudioKey, pendingAudio, pendingAudioCount, deleteAudio |
| [repository/LearningPlanRepository.java](backend/src/main/java/vn/englishconversation/learning/repository/LearningPlanRepository.java) | Đọc hoặc ghi dữ liệu · timeZone, insert, archive, edit |
| [repository/LearningStore.java](backend/src/main/java/vn/englishconversation/learning/repository/LearningStore.java) | Đọc hoặc ghi dữ liệu · lockAccount, deletePlans |
| [repository/ProgressRepository.java](backend/src/main/java/vn/englishconversation/learning/repository/ProgressRepository.java) | Đọc hoặc ghi dữ liệu · clear, completed, complete, previous |
| [repository/RecommendationRepository.java](backend/src/main/java/vn/englishconversation/learning/repository/RecommendationRepository.java) | Đọc hoặc ghi dữ liệu · Difficulty, CardSource, LessonSource, difficulty |
| [service/FoundationLearningCleanupService.java](backend/src/main/java/vn/englishconversation/learning/service/FoundationLearningCleanupService.java) | Xử lý nghiệp vụ · deleteData |
| [service/LearningAccountCleanup.java](backend/src/main/java/vn/englishconversation/learning/service/LearningAccountCleanup.java) | Xử lý nghiệp vụ · remove |
| [service/LearningPlanService.java](backend/src/main/java/vn/englishconversation/learning/service/LearningPlanService.java) | Xử lý nghiệp vụ · list, detail, create, edit |
| [service/LearningService.java](backend/src/main/java/vn/englishconversation/learning/service/LearningService.java) | Xử lý nghiệp vụ · cards, save, answer, history |
| [service/NotebookService.java](backend/src/main/java/vn/englishconversation/learning/service/NotebookService.java) | Xử lý nghiệp vụ · cards, detail, save, savePhrase |
| [service/ProgressService.java](backend/src/main/java/vn/englishconversation/learning/service/ProgressService.java) | Xử lý nghiệp vụ · Activity, Completion, Topic, CompletedLesson |
| [service/RecommendationService.java](backend/src/main/java/vn/englishconversation/learning/service/RecommendationService.java) | Xử lý nghiệp vụ · difficulty, suggest |
| [service/ReviewViews.java](backend/src/main/java/vn/englishconversation/learning/service/ReviewViews.java) | Xử lý nghiệp vụ |
| [service/StudyTime.java](backend/src/main/java/vn/englishconversation/learning/service/StudyTime.java) | Xử lý nghiệp vụ · Interval, byDay, streak, qualified |

### backend/src/main/java/vn/englishconversation/lesson

Danh mục bài học và học liệu

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/LessonCatalogController.java](backend/src/main/java/vn/englishconversation/lesson/controller/LessonCatalogController.java) | Nhận yêu cầu HTTP · /api/v1/lessons · list, detail, saved, save |
| [controller/LessonMaterialsController.java](backend/src/main/java/vn/englishconversation/lesson/controller/LessonMaterialsController.java) | Nhận yêu cầu HTTP · get |
| [dto/LessonMaterials.java](backend/src/main/java/vn/englishconversation/lesson/dto/LessonMaterials.java) | Cấu trúc dữ liệu trao đổi · Item, Dialogue, Line |
| [dto/LessonResponse.java](backend/src/main/java/vn/englishconversation/lesson/dto/LessonResponse.java) | Cấu trúc dữ liệu trao đổi · BookmarkKind, Page |
| [dto/PartOfSpeech.java](backend/src/main/java/vn/englishconversation/lesson/dto/PartOfSpeech.java) | Cấu trúc dữ liệu trao đổi · codes |
| [repository/LessonCatalogRepository.java](backend/src/main/java/vn/englishconversation/lesson/repository/LessonCatalogRepository.java) | Đọc hoặc ghi dữ liệu · catalog, detail, saved, lockVisible |
| [repository/LessonMaterialsRepository.java](backend/src/main/java/vn/englishconversation/lesson/repository/LessonMaterialsRepository.java) | Đọc hoặc ghi dữ liệu · visible, items, DialogueSource, dialogues |
| [service/LessonCatalogService.java](backend/src/main/java/vn/englishconversation/lesson/service/LessonCatalogService.java) | Xử lý nghiệp vụ · list, detail, saved, save |
| [service/LessonMaterialsService.java](backend/src/main/java/vn/englishconversation/lesson/service/LessonMaterialsService.java) | Xử lý nghiệp vụ · get |
| [service/SampleDialogueFormat.java](backend/src/main/java/vn/englishconversation/lesson/service/SampleDialogueFormat.java) | Xử lý nghiệp vụ · validate, text |

### backend/src/main/java/vn/englishconversation/listening

Xuất bản bài nghe, làm bài và chấm điểm

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/ListeningController.java](backend/src/main/java/vn/englishconversation/listening/controller/ListeningController.java) | Nhận yêu cầu HTTP · /api/v1 · available, history, start, detail |
| [dto/ListeningData.java](backend/src/main/java/vn/englishconversation/listening/dto/ListeningData.java) | Cấu trúc dữ liệu trao đổi · Kind, Option, Segment, Question |
| [repository/ListeningRepository.java](backend/src/main/java/vn/englishconversation/listening/repository/ListeningRepository.java) | Đọc hoặc ghi dữ liệu · available, availableCount, exercise, lockExercise |
| [service/AzureListeningSpeech.java](backend/src/main/java/vn/englishconversation/listening/service/AzureListeningSpeech.java) | Xử lý nghiệp vụ · synthesize |
| [service/ListeningAttempts.java](backend/src/main/java/vn/englishconversation/listening/service/ListeningAttempts.java) | Xử lý nghiệp vụ · available, start, get, save |
| [service/ListeningPublication.java](backend/src/main/java/vn/englishconversation/listening/service/ListeningPublication.java) | Xử lý nghiệp vụ · versions, publish, audio |
| [service/ListeningRules.java](backend/src/main/java/vn/englishconversation/listening/service/ListeningRules.java) | Xử lý nghiệp vụ · validate, answers, grade, ssml |

### backend/src/main/java/vn/englishconversation/mail

Hàng đợi và gửi email tài khoản

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [job/AccountMailWorker.java](backend/src/main/java/vn/englishconversation/mail/job/AccountMailWorker.java) | Tác vụ nền · tick, generate, cleanup |
| [provider/MailGateway.java](backend/src/main/java/vn/englishconversation/mail/provider/MailGateway.java) | Giao tiếp với dịch vụ ngoài |
| [provider/SmtpMailGateway.java](backend/src/main/java/vn/englishconversation/mail/provider/SmtpMailGateway.java) | Giao tiếp với dịch vụ ngoài · MailGateway, available, send |
| [repository/AccountMailRepository.java](backend/src/main/java/vn/englishconversation/mail/repository/AccountMailRepository.java) | Đọc hoặc ghi dữ liệu · Schedule, includesDay, DeliveryId, MailMessage |

### backend/src/main/java/vn/englishconversation/profile

Hồ sơ, ảnh đại diện và lịch luyện tập

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/AvatarController.java](backend/src/main/java/vn/englishconversation/profile/controller/AvatarController.java) | Nhận yêu cầu HTTP · get, getVersion, upload, delete |
| [controller/PracticeScheduleController.java](backend/src/main/java/vn/englishconversation/profile/controller/PracticeScheduleController.java) | Nhận yêu cầu HTTP · /api/v1/profile/me/practice-schedule · get, save |
| [controller/ProfileController.java](backend/src/main/java/vn/englishconversation/profile/controller/ProfileController.java) | Nhận yêu cầu HTTP · /api/v1/profile/me · me, update |
| [dto/ProfileResponse.java](backend/src/main/java/vn/englishconversation/profile/dto/ProfileResponse.java) | Cấu trúc dữ liệu trao đổi |
| [dto/UpdateProfileRequest.java](backend/src/main/java/vn/englishconversation/profile/dto/UpdateProfileRequest.java) | Cấu trúc dữ liệu trao đổi |
| [entity/LearnerProfile.java](backend/src/main/java/vn/englishconversation/profile/entity/LearnerProfile.java) | Ánh xạ dữ liệu lưu trữ |
| [repository/AvatarRepository.java](backend/src/main/java/vn/englishconversation/profile/repository/AvatarRepository.java) | Đọc hoặc ghi dữ liệu · AvatarKey, currentKey, profileCount, setKey |
| [repository/PracticeScheduleRepository.java](backend/src/main/java/vn/englishconversation/profile/repository/PracticeScheduleRepository.java) | Đọc hoặc ghi dữ liệu · Schedule, ScheduleDay, ScheduleId, schedule |
| [repository/ProfileRepository.java](backend/src/main/java/vn/englishconversation/profile/repository/ProfileRepository.java) | Đọc hoặc ghi dữ liệu · JpaRepository |
| [service/AvatarService.java](backend/src/main/java/vn/englishconversation/profile/service/AvatarService.java) | Xử lý nghiệp vụ · API_PATH, url, normalize, save |
| [service/PracticeScheduleService.java](backend/src/main/java/vn/englishconversation/profile/service/PracticeScheduleService.java) | Xử lý nghiệp vụ · Input, View, get, save |
| [service/ProfileService.java](backend/src/main/java/vn/englishconversation/profile/service/ProfileService.java) | Xử lý nghiệp vụ · createDefault, get, update |

### backend/src/main/java/vn/englishconversation/pronunciation

Thu âm và đánh giá phát âm

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/PronunciationController.java](backend/src/main/java/vn/englishconversation/pronunciation/controller/PronunciationController.java) | Nhận yêu cầu HTTP · /api/v1/pronunciation · Catalog, drills, submit, attempt |
| [dto/PronunciationData.java](backend/src/main/java/vn/englishconversation/pronunciation/dto/PronunciationData.java) | Cấu trúc dữ liệu trao đổi · Drill, Attempt, History, Word |
| [job/PronunciationWorker.java](backend/src/main/java/vn/englishconversation/pronunciation/job/PronunciationWorker.java) | Tác vụ nền · assessPending, cleanup |
| [repository/ConversationPronunciationRepository.java](backend/src/main/java/vn/englishconversation/pronunciation/repository/ConversationPronunciationRepository.java) | Đọc hoặc ghi dữ liệu · RawAudio, Preparation, ScoreRow, lockConfirmedAudio |
| [repository/PronunciationRepository.java](backend/src/main/java/vn/englishconversation/pronunciation/repository/PronunciationRepository.java) | Đọc hoặc ghi dữ liệu · drills, activeDrill, lockActiveUser, submitted |
| [service/AzureAssessmentOutput.java](backend/src/main/java/vn/englishconversation/pronunciation/service/AzureAssessmentOutput.java) | Xử lý nghiệp vụ |
| [service/AzurePronunciationProvider.java](backend/src/main/java/vn/englishconversation/pronunciation/service/AzurePronunciationProvider.java) | Xử lý nghiệp vụ · PronunciationProvider, available, assess |
| [service/ConversationPronunciation.java](backend/src/main/java/vn/englishconversation/pronunciation/service/ConversationPronunciation.java) | Xử lý nghiệp vụ · available, schedule, preparePending, afterCompletion |
| [service/LocalPronunciationProvider.java](backend/src/main/java/vn/englishconversation/pronunciation/service/LocalPronunciationProvider.java) | Xử lý nghiệp vụ · PronunciationProvider, providerName, assessmentVersion, available |
| [service/PronunciationAudio.java](backend/src/main/java/vn/englishconversation/pronunciation/service/PronunciationAudio.java) | Xử lý nghiệp vụ · save, path, remove, removeOrphans |
| [service/PronunciationProvider.java](backend/src/main/java/vn/englishconversation/pronunciation/service/PronunciationProvider.java) | Xử lý nghiệp vụ · retryable, unknown |
| [service/PronunciationService.java](backend/src/main/java/vn/englishconversation/pronunciation/service/PronunciationService.java) | Xử lý nghiệp vụ · drills, scoringAvailable, conversationScoringAvailable, submit |

### backend/src/main/java/vn/englishconversation/review

Flashcard và lịch ôn cách quãng

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [model/ReviewData.java](backend/src/main/java/vn/englishconversation/review/model/ReviewData.java) | Mô hình và quy tắc dữ liệu · Status, Mode, Rating, Card |
| [package-info.java](backend/src/main/java/vn/englishconversation/review/package-info.java) | Tài liệu phạm vi package |
| [repository/ReviewRepository.java](backend/src/main/java/vn/englishconversation/review/repository/ReviewRepository.java) | Đọc hoặc ghi dữ liệu · cards, card, timeZone, firstReviews |
| [service/ReviewService.java](backend/src/main/java/vn/englishconversation/review/service/ReviewService.java) | Xử lý nghiệp vụ · cards, legacyCards, saveSuggestion, detail |
| [service/SpacedReviewSchedule.java](backend/src/main/java/vn/englishconversation/review/service/SpacedReviewSchedule.java) | Tính lịch ôn tiếp theo cho thẻ |

### backend/src/main/java/vn/englishconversation/scenario

Chủ đề, tình huống và vai hội thoại

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/CatalogController.java](backend/src/main/java/vn/englishconversation/scenario/controller/CatalogController.java) | Nhận yêu cầu HTTP · /api/v1 · topics, list, detail |
| [controller/FoundationTopicsController.java](backend/src/main/java/vn/englishconversation/scenario/controller/FoundationTopicsController.java) | Nhận yêu cầu HTTP · topics |
| [dto/ScenarioDetail.java](backend/src/main/java/vn/englishconversation/scenario/dto/ScenarioDetail.java) | Cấu trúc dữ liệu trao đổi |
| [dto/ScenarioPage.java](backend/src/main/java/vn/englishconversation/scenario/dto/ScenarioPage.java) | Cấu trúc dữ liệu trao đổi |
| [dto/ScenarioRole.java](backend/src/main/java/vn/englishconversation/scenario/dto/ScenarioRole.java) | Cấu trúc dữ liệu trao đổi |
| [dto/ScenarioSummary.java](backend/src/main/java/vn/englishconversation/scenario/dto/ScenarioSummary.java) | Cấu trúc dữ liệu trao đổi |
| [dto/TopicResponse.java](backend/src/main/java/vn/englishconversation/scenario/dto/TopicResponse.java) | Cấu trúc dữ liệu trao đổi |
| [package-info.java](backend/src/main/java/vn/englishconversation/scenario/package-info.java) | Tài liệu phạm vi package |
| [repository/CatalogRepository.java](backend/src/main/java/vn/englishconversation/scenario/repository/CatalogRepository.java) | Đọc hoặc ghi dữ liệu · topics, activeTopics, interests, lockActiveTopics |
| [repository/PracticeScenarioRepository.java](backend/src/main/java/vn/englishconversation/scenario/repository/PracticeScenarioRepository.java) | Đọc hoặc ghi dữ liệu · ScenarioSource, availableScenario, roleVariant |
| [service/CatalogService.java](backend/src/main/java/vn/englishconversation/scenario/service/CatalogService.java) | Xử lý nghiệp vụ · level, id, topics, list |

### backend/src/main/java/vn/englishconversation/statistics

Tổng hợp hoạt động và tiến độ học

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [package-info.java](backend/src/main/java/vn/englishconversation/statistics/package-info.java) | Tài liệu phạm vi package |
| [repository/LearningStatisticsRepository.java](backend/src/main/java/vn/englishconversation/statistics/repository/LearningStatisticsRepository.java) | Đọc hoặc ghi dữ liệu · statistics |
| [service/LearningStatisticsService.java](backend/src/main/java/vn/englishconversation/statistics/service/LearningStatisticsService.java) | Xử lý nghiệp vụ · statistics |

### backend/src/main/java/vn/englishconversation/support

Yêu cầu hỗ trợ

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/SupportController.java](backend/src/main/java/vn/englishconversation/support/controller/SupportController.java) | Nhận yêu cầu HTTP · preview, create, list, detail |
| [dto/SupportData.java](backend/src/main/java/vn/englishconversation/support/dto/SupportData.java) | Cấu trúc dữ liệu trao đổi · Kind, Status, SourceType, Source |
| [repository/SupportRepository.java](backend/src/main/java/vn/englishconversation/support/repository/SupportRepository.java) | Đọc hoặc ghi dữ liệu · source, tickets, queue, create |
| [service/SupportService.java](backend/src/main/java/vn/englishconversation/support/service/SupportService.java) | Xử lý nghiệp vụ · preview, create, list, detail |

### backend/src/main/java/vn/englishconversation/system

Kiểm tra tình trạng backend

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [controller/HealthController.java](backend/src/main/java/vn/englishconversation/system/controller/HealthController.java) | Nhận yêu cầu HTTP · /api/v1/system · health, features, Features |
| [dto/HealthResponse.java](backend/src/main/java/vn/englishconversation/system/dto/HealthResponse.java) | Cấu trúc dữ liệu trao đổi |

### backend/src/main/java/vn/englishconversation/user

Tài khoản lưu trong cơ sở dữ liệu

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [dto/UserResponse.java](backend/src/main/java/vn/englishconversation/user/dto/UserResponse.java) | Cấu trúc dữ liệu trao đổi |
| [entity/UserAccount.java](backend/src/main/java/vn/englishconversation/user/entity/UserAccount.java) | Ánh xạ dữ liệu lưu trữ |
| [package-info.java](backend/src/main/java/vn/englishconversation/user/package-info.java) | Tài liệu phạm vi package |
| [repository/UserRepository.java](backend/src/main/java/vn/englishconversation/user/repository/UserRepository.java) | Đọc hoặc ghi dữ liệu · JpaRepository |

### backend/src/main/java/vn/englishconversation/voice

Bản ghi âm tạm và bản chép lời cho lượt hội thoại

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [dto/ConfirmVoiceRequest.java](backend/src/main/java/vn/englishconversation/voice/dto/ConfirmVoiceRequest.java) | Cấu trúc dữ liệu trao đổi |
| [dto/VoiceDraft.java](backend/src/main/java/vn/englishconversation/voice/dto/VoiceDraft.java) | Cấu trúc dữ liệu trao đổi |
| [repository/VoiceDraftRepository.java](backend/src/main/java/vn/englishconversation/voice/repository/VoiceDraftRepository.java) | Đọc hoặc ghi dữ liệu · AudioLink, AudioPrior, AudioState, priorAudio |
| [repository/VoiceStorageRepository.java](backend/src/main/java/vn/englishconversation/voice/repository/VoiceStorageRepository.java) | Đọc hoặc ghi dữ liệu · AudioId, CleanupAudio, markFileDeleted, expireDrafts |
| [service/VoiceDraftService.java](backend/src/main/java/vn/englishconversation/voice/service/VoiceDraftService.java) | Xử lý nghiệp vụ · uploadVoice, getVoice, recoverVoice, confirmVoice |
| [service/VoiceStorage.java](backend/src/main/java/vn/englishconversation/voice/service/VoiceStorage.java) | Xử lý nghiệp vụ · rawSeconds, draftSeconds, path, stage |
| [service/WaveAudio.java](backend/src/main/java/vn/englishconversation/voice/service/WaveAudio.java) | Xử lý nghiệp vụ · MIME, CONVERSATION_MAX_SECONDS, read |

### backend/src/main/resources



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [application-bootstrap.yaml](backend/src/main/resources/application-bootstrap.yaml) | Ghi đè cấu hình khi dùng profile bootstrap |
| [application-g1.yaml](backend/src/main/resources/application-g1.yaml) | Ghi đè cấu hình khi dùng profile g1 |
| [application-g2.yaml](backend/src/main/resources/application-g2.yaml) | Ghi đè cấu hình khi dùng profile g2 |
| [application-g3.yaml](backend/src/main/resources/application-g3.yaml) | Ghi đè cấu hình khi dùng profile g3 |
| [application-g4.yaml](backend/src/main/resources/application-g4.yaml) | Ghi đè cấu hình khi dùng profile g4 |
| [application-g5.yaml](backend/src/main/resources/application-g5.yaml) | Ghi đè cấu hình khi dùng profile g5 |
| [application-g6.yaml](backend/src/main/resources/application-g6.yaml) | Ghi đè cấu hình khi dùng profile g6 |
| [application-p0-db.yaml](backend/src/main/resources/application-p0-db.yaml) | Ghi đè cấu hình khi dùng profile p0-db |
| [application-production.yaml](backend/src/main/resources/application-production.yaml) | Ghi đè cấu hình khi dùng profile production |
| [application.yaml](backend/src/main/resources/application.yaml) | Cấu hình cơ sở, đọc tham số môi trường |

### backend/src/main/resources/content



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [starter-language-materials.json](backend/src/main/resources/content/starter-language-materials.json) | Dữ liệu mẫu cho học liệu |
| [starter-listening-exercises.json](backend/src/main/resources/content/starter-listening-exercises.json) | Dữ liệu mẫu cho bài nghe |

### backend/src/main/resources/db/migration



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [README.md](backend/src/main/resources/db/migration/README.md) | Hướng dẫn và phạm vi của thư mục |
| [V11__listening_exercises_and_attempts.sql](backend/src/main/resources/db/migration/V11__listening_exercises_and_attempts.sql) | Flyway · Bài nghe và lượt làm |
| [V13__ai_work_tracking.sql](backend/src/main/resources/db/migration/V13__ai_work_tracking.sql) | Flyway · Theo dõi tác vụ AI |
| [V14__pronunciation_practice.sql](backend/src/main/resources/db/migration/V14__pronunciation_practice.sql) | Flyway · Luyện phát âm |
| [V15__starter_pronunciation_drills.sql](backend/src/main/resources/db/migration/V15__starter_pronunciation_drills.sql) | Flyway · Bài phát âm mẫu |
| [V16__conversation_and_feedback.sql](backend/src/main/resources/db/migration/V16__conversation_and_feedback.sql) | Flyway · Hội thoại và nhận xét |
| [V17__conversation_pronunciation.sql](backend/src/main/resources/db/migration/V17__conversation_pronunciation.sql) | Flyway · Phát âm trong hội thoại |
| [V18__admin_audit.sql](backend/src/main/resources/db/migration/V18__admin_audit.sql) | Flyway · Nhật ký quản trị |
| [V19__admin_topic_drafts.sql](backend/src/main/resources/db/migration/V19__admin_topic_drafts.sql) | Flyway · Chủ đề nháp |
| [V1__users_and_learner_profiles.sql](backend/src/main/resources/db/migration/V1__users_and_learner_profiles.sql) | Flyway · Tài khoản và hồ sơ |
| [V20__listening_grading_version.sql](backend/src/main/resources/db/migration/V20__listening_grading_version.sql) | Flyway · Phiên bản chấm bài nghe |
| [V21__learning_plans.sql](backend/src/main/resources/db/migration/V21__learning_plans.sql) | Flyway · Kế hoạch học |
| [V22__learning_progress.sql](backend/src/main/resources/db/migration/V22__learning_progress.sql) | Flyway · Tiến độ |
| [V23__starter_scenario_reverse_roles.sql](backend/src/main/resources/db/migration/V23__starter_scenario_reverse_roles.sql) | Flyway · Đảo vai tình huống mẫu |
| [V24__backfill_reverse_roles_for_edited_starter_scenarios.sql](backend/src/main/resources/db/migration/V24__backfill_reverse_roles_for_edited_starter_scenarios.sql) | Flyway · Bổ sung vai cho tình huống đã sửa |
| [V25__complete_starter_scenario_role_variants.sql](backend/src/main/resources/db/migration/V25__complete_starter_scenario_role_variants.sql) | Flyway · Hoàn thiện biến thể vai |
| [V26__spaced_flashcard_reviews.sql](backend/src/main/resources/db/migration/V26__spaced_flashcard_reviews.sql) | Flyway · Ôn thẻ cách quãng |
| [V27__vocabulary_parts_of_speech.sql](backend/src/main/resources/db/migration/V27__vocabulary_parts_of_speech.sql) | Flyway · Từ loại |
| [V28__support_and_announcements.sql](backend/src/main/resources/db/migration/V28__support_and_announcements.sql) | Flyway · Hỗ trợ và thông báo |
| [V29__admin_support_announcements.sql](backend/src/main/resources/db/migration/V29__admin_support_announcements.sql) | Flyway · Quản trị hỗ trợ và thông báo |
| [V2__spring_session.sql](backend/src/main/resources/db/migration/V2__spring_session.sql) | Flyway · Phiên Spring Session |
| [V30__persist_assistant_hints.sql](backend/src/main/resources/db/migration/V30__persist_assistant_hints.sql) | Flyway · Lưu gợi ý |
| [V31__conversation_pronunciation_status.sql](backend/src/main/resources/db/migration/V31__conversation_pronunciation_status.sql) | Flyway · Trạng thái phát âm |
| [V32__conversation_feedback_coaching.sql](backend/src/main/resources/db/migration/V32__conversation_feedback_coaching.sql) | Flyway · Hướng dẫn sau hội thoại |
| [V33__profile_avatar_url.sql](backend/src/main/resources/db/migration/V33__profile_avatar_url.sql) | Flyway · URL ảnh đại diện |
| [V34__persist_practice_coach_results.sql](backend/src/main/resources/db/migration/V34__persist_practice_coach_results.sql) | Flyway · Lưu kết quả huấn luyện từng lượt |
| [V35__separate_coach_admission.sql](backend/src/main/resources/db/migration/V35__separate_coach_admission.sql) | Flyway · Tách kiểm soát yêu cầu coach |
| [V36__separate_explanation_admission.sql](backend/src/main/resources/db/migration/V36__separate_explanation_admission.sql) | Flyway · Tách kiểm soát yêu cầu giải thích |
| [V37__index_admin_activity_windows.sql](backend/src/main/resources/db/migration/V37__index_admin_activity_windows.sql) | Flyway · Chỉ mục hoạt động quản trị |
| [V3__learner_topics.sql](backend/src/main/resources/db/migration/V3__learner_topics.sql) | Flyway · Chủ đề học |
| [V4__account_lifecycle.sql](backend/src/main/resources/db/migration/V4__account_lifecycle.sql) | Flyway · Vòng đời tài khoản |
| [V5__starter_topics.sql](backend/src/main/resources/db/migration/V5__starter_topics.sql) | Flyway · Chủ đề mẫu |
| [V6__lesson_catalog.sql](backend/src/main/resources/db/migration/V6__lesson_catalog.sql) | Flyway · Danh mục bài học |
| [V7__starter_lessons.sql](backend/src/main/resources/db/migration/V7__starter_lessons.sql) | Flyway · Bài học mẫu |
| [V8__refine_reviewed_scenarios.sql](backend/src/main/resources/db/migration/V8__refine_reviewed_scenarios.sql) | Flyway · Hiệu chỉnh tình huống |
| [V9__language_materials_and_notebook.sql](backend/src/main/resources/db/migration/V9__language_materials_and_notebook.sql) | Flyway · Học liệu và sổ tay |

### backend/src/main/resources/META-INF



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [additional-spring-configuration-metadata.json](backend/src/main/resources/META-INF/additional-spring-configuration-metadata.json) | Mô tả thuộc tính cấu hình cho IDE |

### backend/src/test/java/vn/englishconversation/account

Kiểm thử vòng đời tài khoản

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AccountLifecycleMysqlTest.java](backend/src/test/java/vn/englishconversation/account/AccountLifecycleMysqlTest.java) | Kiểm thử · isolated, concurrentRateBucketDoesNotUpgradeSharedLocks |
| [AccountRulesTest.java](backend/src/test/java/vn/englishconversation/account/AccountRulesTest.java) | Kiểm thử · encryptsWithFreshNonceAndRejectsTampering, skipsDstGapAndUsesFirstOverlapOnly |
| [SmtpGatewayTest.java](backend/src/test/java/vn/englishconversation/account/SmtpGatewayTest.java) | Kiểm thử · sendsToLocalSmtpOnlyAndDisabledGatewayDoesNotSend |

### backend/src/test/java/vn/englishconversation/admin

Quản trị tài khoản, nội dung, thông báo và nhật ký

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AdminIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/admin/AdminIntegrationMysqlTest.java) | Kiểm thử · adminPublishesOneSnapshotAndAggregatesLearningAndAiSeparately, adminManagesCatalogAndAccountsWithAuditAndPreservesPractice |
| [controller/AdminActivityApiTest.java](backend/src/test/java/vn/englishconversation/admin/controller/AdminActivityApiTest.java) | Kiểm thử · unlistedRoutesAreDeniedEvenForAuthenticatedAdmin, bothEndpointsRequireAdminBeforeServiceInvocation |
| [repository/AdminActivityMysqlTest.java](backend/src/test/java/vn/englishconversation/admin/repository/AdminActivityMysqlTest.java) | Kiểm thử · pagesAndFiltersMetadataOnMysqlWithoutChangingPersistentTables |
| [service/AdminActivityServiceTest.java](backend/src/test/java/vn/englishconversation/admin/service/AdminActivityServiceTest.java) | Kiểm thử · validatesPageAndFiltersBeforeReading |
| [service/MaterialFilteringTest.java](backend/src/test/java/vn/englishconversation/admin/service/MaterialFilteringTest.java) | Kiểm thử · omittedFilterPreservesCombinedListing, filtersRowsAndCountBeforePaginationForBothExpressionKinds |

### backend/src/test/java/vn/englishconversation/ai

Điều phối yêu cầu AI, giới hạn lượt và kết nối nhà cung cấp

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AiRequestCoordinatorMysqlTest.java](backend/src/test/java/vn/englishconversation/ai/AiRequestCoordinatorMysqlTest.java) | Kiểm thử · allGeminiTaskKindsPersistUsageAndKeepProviderOutsideTransactions, expiredLeaseFencesLateCompletionAndRetryLimitStillApplies |
| [provider/CoachModelTest.java](backend/src/test/java/vn/englishconversation/ai/provider/CoachModelTest.java) | Kiểm thử · missingOrBlankOverrideKeepsTheChatModelAndRejectsPaths, onlyCoachUsesTheOverrideEvenWhenTheResponseOmitsModelVersion |
| [provider/ProviderFailureLoggingTest.java](backend/src/test/java/vn/englishconversation/ai/provider/ProviderFailureLoggingTest.java) | Kiểm thử · statusMappingKeepsDiagnosticMetadataAndOmitsProviderBody |
| [service/AdmissionApplication.java](backend/src/test/java/vn/englishconversation/ai/service/AdmissionApplication.java) | Hỗ trợ kiểm thử · main, seed |
| [service/AdmissionApplicationsMysqlTest.java](backend/src/test/java/vn/englishconversation/ai/service/AdmissionApplicationsMysqlTest.java) | Kiểm thử · measuresRealApplicationsAndFencesQuotaRollbackTimeoutAndCrash, baseline |
| [service/AdmissionProcess.java](backend/src/test/java/vn/englishconversation/ai/service/AdmissionProcess.java) | Hỗ trợ kiểm thử · main |
| [service/AdmissionProcessesMysqlTest.java](backend/src/test/java/vn/englishconversation/ai/service/AdmissionProcessesMysqlTest.java) | Kiểm thử · twoJvmsSerializeReservationsWithoutLostUpdates |
| [service/AiAdmissionServiceTest.java](backend/src/test/java/vn/englishconversation/ai/service/AiAdmissionServiceTest.java) | Kiểm thử · releasesLockOnlyAfterReservationCommits, rollsBackAndReleasesLockWhenReservationFails |
| [service/AiRequestCoordinatorTest.java](backend/src/test/java/vn/englishconversation/ai/service/AiRequestCoordinatorTest.java) | Kiểm thử · refusesProviderInsideTransactionAndDoesNotDispatchReplays, normalizesProviderExceptionAndInvalidText |

### backend/src/test/java/vn/englishconversation/auth

Xác thực, phiên đăng nhập và vòng đời tài khoản

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AccountDeletionIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/auth/AccountDeletionIntegrationMysqlTest.java) | Kiểm thử · accountDeletionRejectsLateAiAndRemovesPracticeAudioAndRequests |
| [AccountRulesTest.java](backend/src/test/java/vn/englishconversation/auth/AccountRulesTest.java) | Kiểm thử · normalizesOnlyEmailAndKeepsPlusDotAndAccentsDistinct, passwordBoundsDoNotTransformContent |
| [LoginReservationTest.java](backend/src/test/java/vn/englishconversation/auth/LoginReservationTest.java) | Kiểm thử · rateLimitIsCheckedBeforeCallingPasswordVerification, verifiesVersionAndAccountStateAfterRunningPasswordCheckWithoutWriteLock |
| [PasswordResetAvailabilityTest.java](backend/src/test/java/vn/englishconversation/auth/PasswordResetAvailabilityTest.java) | Kiểm thử · disabledMailAcceptsResetRequestWithoutQueuing |
| [ProductionCookieMysqlTest.java](backend/src/test/java/vn/englishconversation/auth/ProductionCookieMysqlTest.java) | Kiểm thử · isolated, productionCookieIsAlwaysSecureEvenOnLocalHttpProbe |
| [RegistrationConflictTest.java](backend/src/test/java/vn/englishconversation/auth/RegistrationConflictTest.java) | Kiểm thử · concurrentEmailInsertMapsOnlyTheEmailConstraint, unrelatedAndUnknownIntegrityErrorsAreNotEmailConflicts |
| [RegistrationIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/auth/RegistrationIntegrationMysqlTest.java) | Kiểm thử · concurrentRegistrationsPreserveEmailConflictContract |
| [SessionMysqlTest.java](backend/src/test/java/vn/englishconversation/auth/SessionMysqlTest.java) | Kiểm thử · isolatedDatabase, login |

### backend/src/test/java/vn/englishconversation/common

Tiện ích JDBC và hợp đồng lỗi dùng chung

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [exception/ApiErrorsTest.java](backend/src/test/java/vn/englishconversation/common/exception/ApiErrorsTest.java) | Kiểm thử · conflict, nonAccountIntegrityFailureReturnsNeutralConflictWithoutPersistenceDetails |

### backend/src/test/java/vn/englishconversation/config

Cấu hình bảo mật, cơ sở dữ liệu và bật tắt tính năng

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [EnvImportTest.java](backend/src/test/java/vn/englishconversation/config/EnvImportTest.java) | Kiểm thử · importsPropertiesStyleEnvAndKeepsEnvironmentPrecedence |
| [FeatureConfigurationTest.java](backend/src/test/java/vn/englishconversation/config/FeatureConfigurationTest.java) | Kiểm thử · enabledGeminiRequiresItsKeyAndModel, providerValidationIsFailFastButDisabledProvidersNeedNoSecrets |
| [PhaseZeroMysqlTest.java](backend/src/test/java/vn/englishconversation/config/PhaseZeroMysqlTest.java) | Kiểm thử · appliesV1AndRestartsOnTheSameDevelopmentSchema, reportsOnlyTheMissingConfigurationName |
| [ProfileControllerMatrixTest.java](backend/src/test/java/vn/englishconversation/config/ProfileControllerMatrixTest.java) | Kiểm thử · actualControllerConditionsPreserveStageAdaptersAndExposeProductionDifference |
| [StageSecurityTest.java](backend/src/test/java/vn/englishconversation/config/StageSecurityTest.java) | Kiểm thử · stageRoutesRemainProtectedAndDisabledFeaturesAreDenied |

### backend/src/test/java/vn/englishconversation/conversation

Tạo buổi, xử lý lượt nói, gợi ý và giải thích

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [AiLatencyMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/AiLatencyMysqlTest.java) | Kiểm thử · measuresLoopbackConversationWithFixedProviderDelay |
| [AssistantHelpMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/AssistantHelpMysqlTest.java) | Kiểm thử · geminiRecordsAttemptsAndKeepsExplanationOutsideTextBudget, explainsLatestAssistantOnceAndKeepsItOutsideDialogue |
| [ConversationHistoryMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/ConversationHistoryMysqlTest.java) | Kiểm thử · historyPaginationUsesTimestampThenIdAndBulkDeletionRequiresTransaction, deletingWhileProviderRunsDiscardsLateResultAndDetachesMetadata |
| [FeedbackCoachingTest.java](backend/src/test/java/vn/englishconversation/conversation/FeedbackCoachingTest.java) | Kiểm thử · acceptsShortAnswersWithoutMakingThemLanguageErrors, suggestsTheRequestedSchoolTimeInsteadOfReusingArrivalTime |
| [PracticeHttpMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/PracticeHttpMysqlTest.java) | Kiểm thử · httpFlowEnforcesSessionAndCsrf |
| [PracticeMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/PracticeMysqlTest.java) | Kiểm thử · clubIntroOffersBothRolesAndStartsInTheSelectedRole, selectingRoleChangesPromptAndPreservesSnapshotAndRequestIdentity |
| [repository/PracticeProjectionMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/repository/PracticeProjectionMysqlTest.java) | Kiểm thử · mapsNullableUtcMicrosecondsAndBigintWithoutDependingOnJvmTimeZone |
| [service/PracticeReservationPreparationTest.java](backend/src/test/java/vn/englishconversation/conversation/service/PracticeReservationPreparationTest.java) | Kiểm thử · createReplayStillWorksWithoutFingerprintConfiguration, textReplayPreparesNormalizedFingerprintOutsideReservation |
| [service/TurnCoachValidationTest.java](backend/src/test/java/vn/englishconversation/conversation/service/TurnCoachValidationTest.java) | Kiểm thử · rejectsMissingFieldsWrongTypesUnknownLevelsAndOversizedStrings, acceptsBoundedVocabularyAndIpaWhilePreservingOlderFeedback |
| [TurnCoachMysqlTest.java](backend/src/test/java/vn/englishconversation/conversation/TurnCoachMysqlTest.java) | Kiểm thử · persistsUsageAndReplaysWithoutAnotherProviderCall, rejectsInvalidJsonWithoutPositiveFallbackOrRetry |

### backend/src/test/java/vn/englishconversation/feedback

Phân tích, kiểm tra và trình bày nhận xét cuối buổi

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [FeedbackIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/feedback/FeedbackIntegrationMysqlTest.java) | Kiểm thử · aggregatesOnlyRepeatedErrorsAcrossDifferentMessages, feedbackShowsSchoolAnswerFrameForNewAndSavedReviews |

### backend/src/test/java/vn/englishconversation/learning

Sổ tay, kế hoạch, tiến độ và đề xuất học

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [LearningPlanIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/learning/LearningPlanIntegrationMysqlTest.java) | Kiểm thử · learningPlanGuardsVersionsSourcesAndDeletion |
| [ProgressIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/learning/ProgressIntegrationMysqlTest.java) | Kiểm thử · progressRecordsCompletionMergesIntervalsAndOwnsInbox |
| [RecommendationIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/learning/RecommendationIntegrationMysqlTest.java) | Kiểm thử · difficultyRequiresThreeComparableExercisesAndUsesExactThresholds, recommendationsUseOwnedEvidenceAndAvailableCatalogInStableOrder |
| [StudyTimeTest.java](backend/src/test/java/vn/englishconversation/learning/StudyTimeTest.java) | Kiểm thử · mergesOverlapsAndSplitsAtLocalMidnight |

### backend/src/test/java/vn/englishconversation/lesson

Danh mục bài học và học liệu

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [LessonCatalogMysqlTest.java](backend/src/test/java/vn/englishconversation/lesson/LessonCatalogMysqlTest.java) | Kiểm thử · isolatedDatabase, seedAndSearchRespectUnicodeFiltersAndStablePaging |
| [LessonMaterialsMysqlTest.java](backend/src/test/java/vn/englishconversation/lesson/LessonMaterialsMysqlTest.java) | Kiểm thử · isolatedDatabase, eightLessonsHaveCompleteMaterialAndHiddenLessonsReturn404 |
| [SampleDialogueFormatTest.java](backend/src/test/java/vn/englishconversation/lesson/SampleDialogueFormatTest.java) | Kiểm thử · validatesTurnCountOrderTextAndVoice |
| [StarterLessonSeedMysqlTest.java](backend/src/test/java/vn/englishconversation/lesson/StarterLessonSeedMysqlTest.java) | Kiểm thử · freshDatabaseSeedsTheExpectedCatalogAndDoesNotReseedOnRestart, upgradeFromV5PreservesTheExistingLearnerInterestAndLaterCatalogEdits |
| [StarterMaterialsMigrationMysqlTest.java](backend/src/test/java/vn/englishconversation/lesson/StarterMaterialsMigrationMysqlTest.java) | Kiểm thử · upgradeFromV8PreservesHistoryBookmarksAndInterestsAcrossRestart |

### backend/src/test/java/vn/englishconversation/listening

Xuất bản bài nghe, làm bài và chấm điểm

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [service/ListeningMigrationMysqlTest.java](backend/src/test/java/vn/englishconversation/listening/service/ListeningMigrationMysqlTest.java) | Kiểm thử · upgradesG3AndOnlyCreatesDrafts |
| [service/ListeningMysqlTest.java](backend/src/test/java/vn/englishconversation/listening/service/ListeningMysqlTest.java) | Kiểm thử · isolated, publishesValidatedAudioAndSupportsPrivateVersionedAttempts |
| [service/ListeningRulesTest.java](backend/src/test/java/vn/englishconversation/listening/service/ListeningRulesTest.java) | Kiểm thử · scoresEachTypeAndOnlyExplicitTextVariants, validatesAuthoredContentAndEscapesSsml |

### backend/src/test/java/vn/englishconversation/mail

Hàng đợi và gửi email tài khoản

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [ReminderIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/mail/ReminderIntegrationMysqlTest.java) | Kiểm thử · reminderWorkersSendOnceThroughMailpit, reminderRejectsStaleSchedulesAndDoesNotRetryAmbiguousDelivery |

### backend/src/test/java/vn/englishconversation/profile

Hồ sơ, ảnh đại diện và lịch luyện tập

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [ProfileAvatarMysqlTest.java](backend/src/test/java/vn/englishconversation/profile/ProfileAvatarMysqlTest.java) | Kiểm thử · avatarUrlIsPersistedAndOnlyServesTheOwnersCurrentFile |
| [ProfileCatalogMysqlTest.java](backend/src/test/java/vn/englishconversation/profile/ProfileCatalogMysqlTest.java) | Kiểm thử · isolated, signupCreatesProfileAndUpdatesOnlyCurrentOwner |

### backend/src/test/java/vn/englishconversation/pronunciation

Thu âm và đánh giá phát âm

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [job/PronunciationWorkerBatchTest.java](backend/src/test/java/vn/englishconversation/pronunciation/job/PronunciationWorkerBatchTest.java) | Kiểm thử · processesABoundedBatchWithoutSkippingQuotaOrClaimChecks, measuresEightJobsWithOneOrFourClaimsPerPoll |
| [service/AzureAssessmentOutputTest.java](backend/src/test/java/vn/englishconversation/pronunciation/service/AzureAssessmentOutputTest.java) | Kiểm thử · returnsValidatedIpaTimingAndProviderMiscues, leavesMissingScoresBlankAndRejectsInvalidScoresAndEvidence |
| [service/LocalPronunciationProviderTest.java](backend/src/test/java/vn/englishconversation/pronunciation/service/LocalPronunciationProviderTest.java) | Kiểm thử · onlySupportsAssessmentWithAReference, keepsWordScoresWithoutInventingATranscriptForScriptedAssessment |
| [service/PronunciationMysqlTest.java](backend/src/test/java/vn/englishconversation/pronunciation/service/PronunciationMysqlTest.java) | Kiểm thử · isolated, upgradesV12AndPreservesListeningAndLessonData |

### backend/src/test/java/vn/englishconversation/review

Flashcard và lịch ôn cách quãng

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [ReviewIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/review/ReviewIntegrationMysqlTest.java) | Kiểm thử · savesPracticePhraseOnceAndKeepsItPrivate, reviewAdaptersShareReplayRulesAndPreserveLegacyRowsAndSnapshots |
| [service/ReviewServiceTest.java](backend/src/test/java/vn/englishconversation/review/service/ReviewServiceTest.java) | Kiểm thử · setup, rejectsRetiredQuizWithoutWritingAttempts |
| [service/SpacedReviewScheduleTest.java](backend/src/test/java/vn/englishconversation/review/service/SpacedReviewScheduleTest.java) | Kiểm thử · handlesInitialIntervalsAndRelearning, extendsFromTheActualRatingTimeWithAnUpperBound |

### backend/src/test/java/vn/englishconversation/statistics

Tổng hợp hoạt động và tiến độ học

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [LearningStatisticsIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/statistics/LearningStatisticsIntegrationMysqlTest.java) | Kiểm thử · statisticsCountLearnerMessagesAcrossRetryAndVietnamDayBoundary |

### backend/src/test/java/vn/englishconversation/support

Yêu cầu hỗ trợ

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [SupportIntegrationMysqlTest.java](backend/src/test/java/vn/englishconversation/support/SupportIntegrationMysqlTest.java) | Kiểm thử · supportReportsProtectSourcesAndPublishOnlyEligibleInboxItems |

### backend/src/test/java/vn/englishconversation/system

Kiểm tra tình trạng backend

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [HealthEndpointTest.java](backend/src/test/java/vn/englishconversation/system/HealthEndpointTest.java) | Kiểm thử · healthIsPublicAndReturnsProcessStatus, businessPathsAreClosedUntilAuthenticationIsImplemented |
| [PhaseZeroApiTest.java](backend/src/test/java/vn/englishconversation/system/PhaseZeroApiTest.java) | Kiểm thử · acquiresCsrfAndRejectsRequestsBeforeServiceInvocation, preservesFirstAndEndPageParametersInTheHttpContract |

### backend/src/test/java/vn/englishconversation/testing

Dữ liệu và công cụ hỗ trợ kiểm thử

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [FixtureProvider.java](backend/src/test/java/vn/englishconversation/testing/FixtureProvider.java) | Hỗ trợ kiểm thử · reset |
| [FullSystemMysqlFixture.java](backend/src/test/java/vn/englishconversation/testing/FullSystemMysqlFixture.java) | Hỗ trợ kiểm thử · ageAttemptsFromPreviousTestsOutOfTheQuotaWindow, isolated |
| [HttpTestRequests.java](backend/src/test/java/vn/englishconversation/testing/HttpTestRequests.java) | Hỗ trợ kiểm thử |
| [PracticeFixtures.java](backend/src/test/java/vn/englishconversation/testing/PracticeFixtures.java) | Hỗ trợ kiểm thử |

### backend/src/test/java/vn/englishconversation/voice

Bản ghi âm tạm và bản chép lời cho lượt hội thoại

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [VoicePracticeMysqlTest.java](backend/src/test/java/vn/englishconversation/voice/VoicePracticeMysqlTest.java) | Kiểm thử · scoredVoiceIsAvailableInTheConversationWithoutAnInboxNotification, unavailableUnscriptedCapabilitySkipsAssessmentWithoutConsumingQuota |

## Frontend

### frontend



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [.env.example](frontend/.env.example) | Mẫu biến môi trường frontend |
| [.nvmrc](frontend/.nvmrc) | Phiên bản Node dùng cho dự án |
| [AGENTS.md](frontend/AGENTS.md) | Quy ước làm việc trong thư mục |
| [eslint.config.js](frontend/eslint.config.js) | Quy tắc lint và ranh giới import |
| [index.html](frontend/index.html) | Trang HTML chứa phần tử root |
| [package-lock.json](frontend/package-lock.json) | Khóa cây phiên bản thư viện cho npm ci |
| [package.json](frontend/package.json) | Khai báo script npm và thư viện |
| [README.md](frontend/README.md) | Hướng dẫn và phạm vi của thư mục |
| [tsconfig.app.json](frontend/tsconfig.app.json) | Cấu hình TypeScript cho tsconfig.app |
| [tsconfig.json](frontend/tsconfig.json) | Cấu hình TypeScript cho tsconfig |
| [tsconfig.node.json](frontend/tsconfig.node.json) | Cấu hình TypeScript cho tsconfig.node |
| [vite.config.ts](frontend/vite.config.ts) | Cấu hình Vite và proxy API khi phát triển |

### frontend/public/fonts/be-vietnam-pro



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [BeVietnamPro-Bold.ttf](frontend/public/fonts/be-vietnam-pro/BeVietnamPro-Bold.ttf) | Phông chữ BeVietnamPro-Bold |
| [BeVietnamPro-Regular.ttf](frontend/public/fonts/be-vietnam-pro/BeVietnamPro-Regular.ttf) | Phông chữ BeVietnamPro-Regular |
| [BeVietnamPro-SemiBold.ttf](frontend/public/fonts/be-vietnam-pro/BeVietnamPro-SemiBold.ttf) | Phông chữ BeVietnamPro-SemiBold |
| [OFL.txt](frontend/public/fonts/be-vietnam-pro/OFL.txt) | Giấy phép phông chữ |

### frontend/scripts



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [check-ui-consistency.mjs](frontend/scripts/check-ui-consistency.mjs) | Kiểm tra tính nhất quán của giao diện |

### frontend/src/app

Khởi động giao diện, điều hướng và bố cục

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [App.tsx](frontend/src/app/App.tsx) | Quản lý phiên, chọn trang và bố cục |
| [layouts/AppFrame.tsx](frontend/src/app/layouts/AppFrame.tsx) | Khung trang và menu người học |
| [layouts/HeaderAccount.tsx](frontend/src/app/layouts/HeaderAccount.tsx) | Menu tài khoản trên thanh đầu trang |
| [layouts/PublicLayout.tsx](frontend/src/app/layouts/PublicLayout.tsx) | Bố cục trang công khai |
| [README.md](frontend/src/app/README.md) | Hướng dẫn và phạm vi của thư mục |
| [routing/routes.ts](frontend/src/app/routing/routes.ts) | Phân tích phần hash của URL và nhận diện trang |
| [styles/app-frame.css](frontend/src/app/styles/app-frame.css) | Định dạng giao diện app-frame |
| [styles/global.css](frontend/src/app/styles/global.css) | Định dạng giao diện global |
| [styles/public-layout.css](frontend/src/app/styles/public-layout.css) | Định dạng giao diện public-layout |
| [workspace/LearningWorkspace.tsx](frontend/src/app/workspace/LearningWorkspace.tsx) | Ghép các màn hình học theo trang đang mở |

### frontend/src/features/admin

Quản trị tài khoản, nội dung, thông báo và nhật ký

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [accounts/api/accounts-api.ts](frontend/src/features/admin/accounts/api/accounts-api.ts) | Giao tiếp API · updateAccountAccess |
| [accounts/components/AccountAccessReview.tsx](frontend/src/features/admin/accounts/components/AccountAccessReview.tsx) | Xem lại thay đổi quyền truy cập |
| [accounts/components/AdminAccounts.tsx](frontend/src/features/admin/accounts/components/AdminAccounts.tsx) | Quản lý tài khoản |
| [accounts/styles/accounts.css](frontend/src/features/admin/accounts/styles/accounts.css) | Định dạng giao diện accounts |
| [accounts/types.ts](frontend/src/features/admin/accounts/types.ts) | Kiểu dữ liệu của tính năng |
| [activity/components/AdminActivity.tsx](frontend/src/features/admin/activity/components/AdminActivity.tsx) | Tra cứu nhật ký hoạt động |
| [activity/model/activity.ts](frontend/src/features/admin/activity/model/activity.ts) | Mô hình và quy tắc dữ liệu · Activity, actionLabel, subjectLabel, statusLabel |
| [activity/styles/activity.css](frontend/src/features/admin/activity/styles/activity.css) | Định dạng giao diện activity |
| [announcements/components/AdminAnnouncements.tsx](frontend/src/features/admin/announcements/components/AdminAnnouncements.tsx) | Quản lý thông báo |
| [announcements/styles/announcements.css](frontend/src/features/admin/announcements/styles/announcements.css) | Định dạng giao diện announcements |
| [components/AdminNavigation.tsx](frontend/src/features/admin/components/AdminNavigation.tsx) | Menu quản trị |
| [components/AdminWorkspace.tsx](frontend/src/features/admin/components/AdminWorkspace.tsx) | Chọn phân hệ quản trị |
| [materials/components/MaterialAdmin.tsx](frontend/src/features/admin/materials/components/MaterialAdmin.tsx) | Điều phối quản lý học liệu |
| [materials/components/MaterialEditor.tsx](frontend/src/features/admin/materials/components/MaterialEditor.tsx) | Biểu mẫu sửa học liệu |
| [materials/components/MaterialPreview.tsx](frontend/src/features/admin/materials/components/MaterialPreview.tsx) | Xem trước học liệu |
| [materials/components/MaterialTable.tsx](frontend/src/features/admin/materials/components/MaterialTable.tsx) | Bảng liệt kê học liệu |
| [materials/model/catalog-options.ts](frontend/src/features/admin/materials/model/catalog-options.ts) | Mô hình và quy tắc dữ liệu · LessonCatalogOptions |
| [materials/model/editor-groups.ts](frontend/src/features/admin/materials/model/editor-groups.ts) | Mô hình và quy tắc dữ liệu |
| [materials/model/material-definitions.ts](frontend/src/features/admin/materials/model/material-definitions.ts) | Mô hình và quy tắc dữ liệu · Material, Field, statuses, voices |
| [materials/model/material-sections.ts](frontend/src/features/admin/materials/model/material-sections.ts) | Mô hình và quy tắc dữ liệu · materialSections, MaterialSection |
| [materials/styles/materials.css](frontend/src/features/admin/materials/styles/materials.css) | Định dạng giao diện materials |
| [model/navigation.ts](frontend/src/features/admin/model/navigation.ts) | Mô hình và quy tắc dữ liệu · sections, AdminSection |
| [overview/components/AdminMetrics.tsx](frontend/src/features/admin/overview/components/AdminMetrics.tsx) | Chỉ số quản trị |
| [overview/components/AdminOverview.tsx](frontend/src/features/admin/overview/components/AdminOverview.tsx) | Tổng quan quản trị |
| [overview/styles/overview.css](frontend/src/features/admin/overview/styles/overview.css) | Định dạng giao diện overview |
| [README.md](frontend/src/features/admin/README.md) | Hướng dẫn và phạm vi của thư mục |
| [scenarios/components/CatalogAdmin.tsx](frontend/src/features/admin/scenarios/components/CatalogAdmin.tsx) | Quản lý danh mục tình huống |
| [scenarios/components/ScenarioEditor.tsx](frontend/src/features/admin/scenarios/components/ScenarioEditor.tsx) | Chỉnh sửa tình huống |
| [scenarios/components/ScenarioPreview.tsx](frontend/src/features/admin/scenarios/components/ScenarioPreview.tsx) | Xem trước tình huống |
| [scenarios/model/scenario-fields.ts](frontend/src/features/admin/scenarios/model/scenario-fields.ts) | Mô hình và quy tắc dữ liệu · Topic, Scenario, scenarioFields, variantFields |
| [scenarios/styles/scenarios.css](frontend/src/features/admin/scenarios/styles/scenarios.css) | Định dạng giao diện scenarios |
| [styles/admin.css](frontend/src/features/admin/styles/admin.css) | Định dạng giao diện admin |
| [styles/operations.css](frontend/src/features/admin/styles/operations.css) | Định dạng giao diện operations |
| [support/components/AdminTickets.tsx](frontend/src/features/admin/support/components/AdminTickets.tsx) | Xử lý yêu cầu hỗ trợ |
| [support/styles/support.css](frontend/src/features/admin/support/styles/support.css) | Định dạng giao diện support |
| [topics/components/TopicEditor.tsx](frontend/src/features/admin/topics/components/TopicEditor.tsx) | Chỉnh sửa chủ đề |
| [topics/components/TopicList.tsx](frontend/src/features/admin/topics/components/TopicList.tsx) | Liệt kê chủ đề |
| [topics/styles/topics.css](frontend/src/features/admin/topics/styles/topics.css) | Định dạng giao diện topics |

### frontend/src/features/auth

Xác thực, phiên đăng nhập và vòng đời tài khoản

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/AccountLifecycleActions.tsx](frontend/src/features/auth/components/AccountLifecycleActions.tsx) | Thao tác vòng đời tài khoản |
| [components/AuthField.tsx](frontend/src/features/auth/components/AuthField.tsx) | Trường nhập biểu mẫu xác thực |
| [components/AuthPanel.tsx](frontend/src/features/auth/components/AuthPanel.tsx) | Đăng nhập và đăng ký |
| [components/RecoveryPanel.tsx](frontend/src/features/auth/components/RecoveryPanel.tsx) | Khôi phục mật khẩu |
| [model/user.ts](frontend/src/features/auth/model/user.ts) | Mô hình và quy tắc dữ liệu · User, userResponse |
| [README.md](frontend/src/features/auth/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/auth.css](frontend/src/features/auth/styles/auth.css) | Định dạng giao diện auth |

### frontend/src/features/conversation

Tạo buổi, xử lý lượt nói, gợi ý và giải thích

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/AssistantMessage.tsx](frontend/src/features/conversation/components/AssistantMessage.tsx) | Hiển thị câu của trợ lý |
| [components/MessageExplanation.tsx](frontend/src/features/conversation/components/MessageExplanation.tsx) | Giải thích một tin nhắn |
| [components/PracticeChat.tsx](frontend/src/features/conversation/components/PracticeChat.tsx) | Hiển thị tin nhắn, gửi lượt và cập nhật trạng thái buổi |
| [components/VoiceTurn.tsx](frontend/src/features/conversation/components/VoiceTurn.tsx) | Điều khiển ghi âm và gửi lượt bằng giọng nói |
| [README.md](frontend/src/features/conversation/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/practice-chat.css](frontend/src/features/conversation/styles/practice-chat.css) | Định dạng giao diện practice-chat |
| [types.ts](frontend/src/features/conversation/types.ts) | Kiểu dữ liệu của tính năng |

### frontend/src/features/feedback

Phân tích, kiểm tra và trình bày nhận xét cuối buổi

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/FeedbackCoaching.tsx](frontend/src/features/feedback/components/FeedbackCoaching.tsx) | Hướng dẫn cải thiện sau buổi |
| [components/SessionFeedback.tsx](frontend/src/features/feedback/components/SessionFeedback.tsx) | Hiển thị nhận xét cuối buổi |
| [README.md](frontend/src/features/feedback/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/feedback.css](frontend/src/features/feedback/styles/feedback.css) | Định dạng giao diện feedback |

### frontend/src/features/history

Tra cứu buổi đã luyện

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/PracticeHistory.tsx](frontend/src/features/history/components/PracticeHistory.tsx) | Xem lịch sử luyện tập |
| [README.md](frontend/src/features/history/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/history.css](frontend/src/features/history/styles/history.css) | Định dạng giao diện history |
| [types.ts](frontend/src/features/history/types.ts) | Kiểu dữ liệu của tính năng |

### frontend/src/features/learning

Sổ tay, kế hoạch, tiến độ và đề xuất học

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/notebook-api.ts](frontend/src/features/learning/api/notebook-api.ts) | Giao tiếp API · NotebookCard, ReviewAttempt, Rating, ScheduledCard |
| [api/plan-api.ts](frontend/src/features/learning/api/plan-api.ts) | Giao tiếp API · planPath, recommendationPath, Focus, Plan |
| [components/LearningDataPanel.tsx](frontend/src/features/learning/components/LearningDataPanel.tsx) | Quản lý dữ liệu học |
| [components/LearningPlanScreen.tsx](frontend/src/features/learning/components/LearningPlanScreen.tsx) | Xem và chỉnh kế hoạch |
| [components/NotebookPanel.tsx](frontend/src/features/learning/components/NotebookPanel.tsx) | Xem sổ tay |
| [components/PlanSourcePicker.tsx](frontend/src/features/learning/components/PlanSourcePicker.tsx) | Chọn nguồn cho kế hoạch |
| [components/SavePracticePhrase.tsx](frontend/src/features/learning/components/SavePracticePhrase.tsx) | Lưu cụm từ từ buổi luyện |
| [components/StudyHeartbeat.tsx](frontend/src/features/learning/components/StudyHeartbeat.tsx) | Gửi tín hiệu hoạt động để ghi nhận thời gian học |
| [README.md](frontend/src/features/learning/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/learning.css](frontend/src/features/learning/styles/learning.css) | Định dạng giao diện learning |
| [styles/plans.css](frontend/src/features/learning/styles/plans.css) | Định dạng giao diện plans |

### frontend/src/features/lessons

Danh mục bài học và học liệu

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/lesson-api.ts](frontend/src/features/lessons/api/lesson-api.ts) | Giao tiếp API · BookmarkKind, AvailableLesson, Lesson, LessonPage |
| [components/LessonCatalog.tsx](frontend/src/features/lessons/components/LessonCatalog.tsx) | Danh sách bài học |
| [components/LessonCompletion.tsx](frontend/src/features/lessons/components/LessonCompletion.tsx) | Thao tác hoàn thành bài |
| [components/LessonMaterialsPanel.tsx](frontend/src/features/lessons/components/LessonMaterialsPanel.tsx) | Hiển thị học liệu của bài |
| [README.md](frontend/src/features/lessons/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/lesson-catalog.css](frontend/src/features/lessons/styles/lesson-catalog.css) | Định dạng giao diện lesson-catalog |
| [styles/lesson-materials.css](frontend/src/features/lessons/styles/lesson-materials.css) | Định dạng giao diện lesson-materials |

### frontend/src/features/listening

Xuất bản bài nghe, làm bài và chấm điểm

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/listening-api.ts](frontend/src/features/listening/api/listening-api.ts) | Giao tiếp API · Exercise, Version, Question, Answer |
| [components/ListeningScreens.tsx](frontend/src/features/listening/components/ListeningScreens.tsx) | Làm bài nghe và xem kết quả |
| [README.md](frontend/src/features/listening/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/listening.css](frontend/src/features/listening/styles/listening.css) | Định dạng giao diện listening |

### frontend/src/features/profile

Hồ sơ, ảnh đại diện và lịch luyện tập

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/profile-api.ts](frontend/src/features/profile/api/profile-api.ts) | Giao tiếp API · Profile, ProfileInput, avatarImageUrl, getProfile |
| [components/DifficultySuggestion.tsx](frontend/src/features/profile/components/DifficultySuggestion.tsx) | Đề xuất thay đổi độ khó |
| [components/ProfileExtras.tsx](frontend/src/features/profile/components/ProfileExtras.tsx) | Tùy chọn hồ sơ bổ sung |
| [components/ProfileForm.tsx](frontend/src/features/profile/components/ProfileForm.tsx) | Biểu mẫu hồ sơ |
| [README.md](frontend/src/features/profile/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/profile.css](frontend/src/features/profile/styles/profile.css) | Định dạng giao diện profile |

### frontend/src/features/pronunciation

Thu âm và đánh giá phát âm

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/PronunciationScreen.tsx](frontend/src/features/pronunciation/components/PronunciationScreen.tsx) | Luyện phát âm theo mẫu |
| [hooks/usePronunciationRecorder.ts](frontend/src/features/pronunciation/hooks/usePronunciationRecorder.ts) | Logic React dùng lại · Recording |
| [README.md](frontend/src/features/pronunciation/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/pronunciation.css](frontend/src/features/pronunciation/styles/pronunciation.css) | Định dạng giao diện pronunciation |

### frontend/src/features/review

Flashcard và lịch ôn cách quãng

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/FlashcardAnswer.tsx](frontend/src/features/review/components/FlashcardAnswer.tsx) | Hiển thị đáp án thẻ |
| [components/FlipCardFrame.tsx](frontend/src/features/review/components/FlipCardFrame.tsx) | Khung lật thẻ |
| [components/ReviewAudio.tsx](frontend/src/features/review/components/ReviewAudio.tsx) | Phát âm thanh khi ôn |
| [components/ReviewCards.tsx](frontend/src/features/review/components/ReviewCards.tsx) | Điều khiển phiên ôn thẻ |
| [components/ScheduledReview.tsx](frontend/src/features/review/components/ScheduledReview.tsx) | Ôn theo lịch |
| [README.md](frontend/src/features/review/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/review.css](frontend/src/features/review/styles/review.css) | Định dạng giao diện review |
| [types.ts](frontend/src/features/review/types.ts) | Kiểu dữ liệu của tính năng |

### frontend/src/features/scenarios

Chủ đề, tình huống và vai hội thoại

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/catalog-api.ts](frontend/src/features/scenarios/api/catalog-api.ts) | Giao tiếp API · Topic, Scenario, ScenarioRole, ScenarioDetail |
| [components/ScenarioDetail.tsx](frontend/src/features/scenarios/components/ScenarioDetail.tsx) | Xem tình huống và chọn vai |
| [components/ScenarioList.tsx](frontend/src/features/scenarios/components/ScenarioList.tsx) | Liệt kê tình huống |
| [README.md](frontend/src/features/scenarios/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/scenarios.css](frontend/src/features/scenarios/styles/scenarios.css) | Định dạng giao diện scenarios |

### frontend/src/features/statistics

Tổng hợp hoạt động và tiến độ học

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/ActivityCharts.tsx](frontend/src/features/statistics/components/ActivityCharts.tsx) | Biểu đồ hoạt động |
| [components/LearningStats.tsx](frontend/src/features/statistics/components/LearningStats.tsx) | Thống kê học tập |
| [components/ProgressDashboard.tsx](frontend/src/features/statistics/components/ProgressDashboard.tsx) | Tổng quan tiến độ |
| [README.md](frontend/src/features/statistics/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/notifications.css](frontend/src/features/statistics/styles/notifications.css) | Định dạng giao diện notifications |
| [styles/statistics.css](frontend/src/features/statistics/styles/statistics.css) | Định dạng giao diện statistics |
| [types.ts](frontend/src/features/statistics/types.ts) | Kiểu dữ liệu của tính năng |

### frontend/src/features/support

Yêu cầu hỗ trợ

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [components/SupportWorkspace.tsx](frontend/src/features/support/components/SupportWorkspace.tsx) | Gửi và theo dõi yêu cầu hỗ trợ |
| [styles/support.css](frontend/src/features/support/styles/support.css) | Định dạng giao diện support |

### frontend/src/features/system

Kiểm tra tình trạng backend

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/system-api.ts](frontend/src/features/system/api/system-api.ts) | Giao tiếp API · getBackendHealth |
| [components/BackendStatus.tsx](frontend/src/features/system/components/BackendStatus.tsx) | Hiển thị trạng thái kết nối backend |
| [types.ts](frontend/src/features/system/types.ts) | Kiểu dữ liệu của tính năng |

### frontend/src



| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [main.tsx](frontend/src/main.tsx) | Gắn App vào root và nạp CSS toàn cục |
| [vite-env.d.ts](frontend/src/vite-env.d.ts) | Khai báo kiểu môi trường Vite |

### frontend/src/shared

Thành phần và tiện ích dùng chung

| Tệp | Vai trò và điểm tra cứu |
|---|---|
| [api/client.ts](frontend/src/shared/api/client.ts) | Gửi HTTP dùng chung, xử lý CSRF và phản hồi |
| [api/errors.ts](frontend/src/shared/api/errors.ts) | Chuẩn hóa lỗi để hiển thị |
| [hooks/useApiQuery.ts](frontend/src/shared/hooks/useApiQuery.ts) | Logic React dùng lại |
| [hooks/useSpeech.ts](frontend/src/shared/hooks/useSpeech.ts) | Điều khiển đọc văn bản thành tiếng |
| [lib/audio/recording.ts](frontend/src/shared/lib/audio/recording.ts) | Tiện ích thu và xử lý âm thanh trên trình duyệt |
| [lib/learning-level.ts](frontend/src/shared/lib/learning-level.ts) | Hàm tiện ích · Level, isLevel |
| [lib/part-of-speech.ts](frontend/src/shared/lib/part-of-speech.ts) | Hàm tiện ích · partOfSpeechLabel |
| [lib/profile-events.ts](frontend/src/shared/lib/profile-events.ts) | Hàm tiện ích · profileChangedEvent, notifyProfileChanged |
| [lib/README.md](frontend/src/shared/lib/README.md) | Hướng dẫn và phạm vi của thư mục |
| [styles/learning-content.css](frontend/src/shared/styles/learning-content.css) | Định dạng giao diện learning-content |
| [types/api.ts](frontend/src/shared/types/api.ts) | Khai báo kiểu · SessionGuard, Page |
| [ui/Brand.tsx](frontend/src/shared/ui/Brand.tsx) | Nhận diện thương hiệu |
| [ui/Icon.tsx](frontend/src/shared/ui/Icon.tsx) | Biểu tượng dùng chung |
| [ui/PageHeading.tsx](frontend/src/shared/ui/PageHeading.tsx) | Tiêu đề trang |
| [ui/Pagination.tsx](frontend/src/shared/ui/Pagination.tsx) | Điều khiển phân trang |
| [ui/README.md](frontend/src/shared/ui/README.md) | Hướng dẫn và phạm vi của thư mục |
| [ui/shared-ui.css](frontend/src/shared/ui/shared-ui.css) | Định dạng giao diện shared-ui |
