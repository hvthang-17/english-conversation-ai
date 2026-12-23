# Học mã nguồn English Conversation AI để bảo vệ

Bản V37 sau khi hoàn tác thay đổi nhận diện bằng Azure. Đây là hướng dẫn đọc mã tĩnh. Các tình huống tự kiểm tra bên dưới là bài tập, không phải kết quả chạy thử mới.

**Cách dùng trong VS Code** — Mở Markdown Preview bằng Ctrl+Shift+V, bấm liên kết tên file. Trong file bấm Ctrl+Shift+O rồi gõ tên hàm. F12 đi tới khai báo, Shift+F12 xem nơi sử dụng. Đặt breakpoint bằng F9. Mở Chrome DevTools → Network → Fetch/XHR, đối chiếu đường dẫn, trạng thái và ID. Dùng tài khoản thử, không chiếu cookie, khóa, WAV cá nhân hay thông tin đăng nhập.

Các đường dẫn HTTP dưới đây lược tiền tố /api/v1. Trong phần hội thoại, **S** là /practice-sessions/{id}. Các chuỗi file là thứ tự nên đọc, có thể đi qua lớp trung gian. Muốn biết chính xác lời gọi, dùng F12 tại vị trí gọi. Tên kết thúc bằng Test là ca kiểm thử để đọc hành vi mong đợi.

**Lộ trình nhanh** — Nếu chỉ còn một buổi, học mục 1, 2, 5–10 và 16 trước. Sau đó tự vẽ lại đường đi của một câu ghi âm mà không mở tài liệu.

## 1. Khởi động, điều hướng và gọi API

**Frontend** · [main](frontend/src/main.tsx) → [App](frontend/src/app/App.tsx) → [routes](frontend/src/app/routing/routes.ts) → [LearningWorkspace](frontend/src/app/workspace/LearningWorkspace.tsx) → [client](frontend/src/shared/api/client.ts) → [useApiQuery](frontend/src/shared/hooks/useApiQuery.ts)

**Backend** · [EnglishConversationApplication](backend/src/main/java/vn/englishconversation/EnglishConversationApplication.java) → [FeatureSet](backend/src/main/java/vn/englishconversation/config/features/FeatureSet.java) → [SecurityConfig](backend/src/main/java/vn/englishconversation/config/SecurityConfig.java) → [HealthController](backend/src/main/java/vn/englishconversation/system/controller/HealthController.java) · [Cấu hình chung](backend/src/main/resources/application.yaml) · [Profile g6](backend/src/main/resources/application-g6.yaml)

1. Đọc main.tsx để tìm điểm React gắn vào DOM. Trong App tìm nơi đọc phiên và chọn màn hình. Mở routes để phân biệt đường dẫn trên trình duyệt với endpoint HTTP.
2. Trong client.ts, getJson dùng cho đọc, mutateJson cho dữ liệu JSON và mutateForm cho biểu mẫu như âm thanh. Đọc csrfHeaders và request để thấy cách gửi thông tin phiên và đưa lỗi về giao diện. TypeScript không tự kiểm tra nội dung JSON từ mạng.
3. Spring Boot tạo bean theo cấu hình, kết nối MySQL và chạy Flyway theo profile. Xem FeatureSet để biết chức năng nào được bật. GET /system/features và /system/health trả lời hai câu hỏi khác nhau.
4. Khi lỗi, xem yêu cầu có rời trình duyệt chưa. Nếu không có request, kiểm tra handler và điều kiện disabled. Nếu đã có, xem HTTP status rồi tìm phương thức controller tương ứng.

**Hỏi — Tại sao trang mở được nhưng gửi hội thoại lỗi?** Giao diện, phiên, quyền, trạng thái buổi, quota và kết nối provider là các lớp độc lập. Health UP chưa chứng minh API key hợp lệ. Nếu khởi động lần hai báo cổng 8080 bận, endpoint có thể đang trả lời từ tiến trình cũ.

**Tự kiểm tra** · [FeatureConfigurationTest](backend/src/test/java/vn/englishconversation/config/FeatureConfigurationTest.java) · [HealthEndpointTest](backend/src/test/java/vn/englishconversation/system/HealthEndpointTest.java)

## 2. G1 · Đăng nhập, khôi phục mật khẩu và hồ sơ

**Đọc theo thứ tự** · [AuthPanel](frontend/src/features/auth/components/AuthPanel.tsx) → [AuthController](backend/src/main/java/vn/englishconversation/auth/controller/AuthController.java) → [AccountService](backend/src/main/java/vn/englishconversation/auth/service/AccountService.java) → [SecurityConfig](backend/src/main/java/vn/englishconversation/config/SecurityConfig.java) · [RecoveryPanel](frontend/src/features/auth/components/RecoveryPanel.tsx) → [AccountLifecycleController](backend/src/main/java/vn/englishconversation/auth/controller/AccountLifecycleController.java) → [AccountLifecycleService](backend/src/main/java/vn/englishconversation/auth/service/AccountLifecycleService.java) → [AccountMailWorker](backend/src/main/java/vn/englishconversation/mail/job/AccountMailWorker.java) · [ProfileForm](frontend/src/features/profile/components/ProfileForm.tsx) → [ProfileController](backend/src/main/java/vn/englishconversation/profile/controller/ProfileController.java) → [ProfileService](backend/src/main/java/vn/englishconversation/profile/service/ProfileService.java) → [AvatarService](backend/src/main/java/vn/englishconversation/profile/service/AvatarService.java)

| Thao tác | Điểm dừng | Câu hỏi cần tự trả lời |
|---|---|---|
| Đăng ký | POST /auth/register → register | Chuẩn hóa email ở đâu? Nếu hai yêu cầu cùng email đến đồng thời thì điều gì bảo vệ dữ liệu? |
| Đăng nhập | GET /auth/csrf → POST /auth/login → login | Backend kiểm tra mật khẩu và tạo ngữ cảnh xác thực khi nào? |
| Tải lại trang | GET /auth/me → me | Vì sao không cần gửi lại mật khẩu? |
| Quên mật khẩu | /auth/password-reset/request và /confirm → requestReset, confirmReset | Phân biệt yêu cầu gửi email với bước đặt mật khẩu mới. Đọc invalidateReset để hiểu khi nào liên kết mất hiệu lực. |
| Cập nhật hồ sơ | /profile/me → get, update | Người dùng có thể tự truyền ID của người khác để sửa hồ sơ không? |

**Câu trả lời mẫu** — Khi đăng nhập, backend đối chiếu mật khẩu bằng bộ mã hóa PBKDF2. Spring Security đổi ID phiên và làm mới trạng thái CSRF. Cookie SESSION giúp tìm phiên JDBC trên máy chủ. HttpOnly hạn chế JavaScript đọc cookie, còn CSRF token bảo vệ thao tác ghi khi trình duyệt tự gửi cookie. Kiểm tra vai trò chỉ cho biết người đó thuộc nhóm nào. Để đọc buổi cụ thể còn phải kiểm tra chủ sở hữu.

**Thử phản biện** — Vì sao không dùng JWT? Web cần đăng xuất và thu hồi phiên tập trung, Session JDBC đáp ứng trực tiếp. Đổi lại, kho phiên phải sẵn sàng và chịu tải tra cứu. Phân biệt timeout phiên đăng nhập với thời hạn nháp âm thanh.

**Bằng chứng để đọc** · [SessionMysqlTest](backend/src/test/java/vn/englishconversation/auth/SessionMysqlTest.java) · [RegistrationConflictTest](backend/src/test/java/vn/englishconversation/auth/RegistrationConflictTest.java) · [AccountLifecycleMysqlTest](backend/src/test/java/vn/englishconversation/account/AccountLifecycleMysqlTest.java) · [ProfileAvatarMysqlTest](backend/src/test/java/vn/englishconversation/profile/ProfileAvatarMysqlTest.java)

## 3. G2–G3 · Chủ đề, vai, học liệu và sổ tay

- **Tình huống** · [ScenarioList](frontend/src/features/scenarios/components/ScenarioList.tsx) → [ScenarioDetail](frontend/src/features/scenarios/components/ScenarioDetail.tsx) → [CatalogController](backend/src/main/java/vn/englishconversation/scenario/controller/CatalogController.java) → [CatalogService](backend/src/main/java/vn/englishconversation/scenario/service/CatalogService.java). GET /topics, /scenarios và /scenarios/{id} cung cấp danh sách và chi tiết. Khi bắt đầu hội thoại, theo tiếp create ở mục 5. Phân biệt vai trong kịch bản, ví dụ khách hàng, với quyền hệ thống LEARNER.
- **Bài học** · [LessonCatalog](frontend/src/features/lessons/components/LessonCatalog.tsx) → [LessonCatalogController](backend/src/main/java/vn/englishconversation/lesson/controller/LessonCatalogController.java) → [LessonCatalogService](backend/src/main/java/vn/englishconversation/lesson/service/LessonCatalogService.java). So sánh list, detail, saved, save và remove. Đánh dấu bài qua /lessons/{id}/bookmarks/{kind} phục vụ truy cập lại, chưa chứng minh đã học xong.
- **Học liệu** · [LessonMaterialsPanel](frontend/src/features/lessons/components/LessonMaterialsPanel.tsx) → [LessonMaterialsController](backend/src/main/java/vn/englishconversation/lesson/controller/LessonMaterialsController.java) → [LessonMaterialsService](backend/src/main/java/vn/englishconversation/lesson/service/LessonMaterialsService.java). GET /lessons/{id}/materials lấy dữ liệu theo bài. Chọn lưu một mục rồi theo /learning/notebook/from-language-item/{id} đến [NotebookController](backend/src/main/java/vn/englishconversation/learning/controller/NotebookController.java) và [NotebookService](backend/src/main/java/vn/englishconversation/learning/service/NotebookService.java).
- **Cụm từ hội thoại** · [SavePracticePhrase](frontend/src/features/learning/components/SavePracticePhrase.tsx) → savePhrase → [ReviewService](backend/src/main/java/vn/englishconversation/review/service/ReviewService.java). Đối chiếu nguồn lưu từ học liệu, cụm tự lưu và gợi ý sau buổi. Ba nguồn này có điều kiện kiểm tra khác nhau.

**Hỏi — Tại sao cần kiểm tra lại tình huống khi tạo buổi?** Người dùng có thể giữ một tab cũ trong khi quản trị viên đã thay đổi nội dung. Giao diện cũ không có quyền quyết định tình huống nào còn dùng được. Xem [PracticeScenarioRepository](backend/src/main/java/vn/englishconversation/scenario/repository/PracticeScenarioRepository.java) và [ProfileCatalogMysqlTest](backend/src/test/java/vn/englishconversation/profile/ProfileCatalogMysqlTest.java).

## 4. G4 · Từ xuất bản bài nghe đến chấm bài

**Tạo nội dung** · [ListeningPublication](backend/src/main/java/vn/englishconversation/listening/service/ListeningPublication.java) → [ListeningRules](backend/src/main/java/vn/englishconversation/listening/service/ListeningRules.java) → [AzureListeningSpeech](backend/src/main/java/vn/englishconversation/listening/service/AzureListeningSpeech.java). Tìm validate, ssml và đường dẫn /admin/listening-exercises/{id}/publish. TTS chuyển lời thoại thành MP3 chuẩn bị trước. Việc phát lại file không cần tổng hợp lại giọng nói mỗi lần.

**Làm bài** · [ListeningScreens](frontend/src/features/listening/components/ListeningScreens.tsx) → [ListeningController](backend/src/main/java/vn/englishconversation/listening/controller/ListeningController.java) → [ListeningAttempts](backend/src/main/java/vn/englishconversation/listening/service/ListeningAttempts.java) → [ListeningRepository](backend/src/main/java/vn/englishconversation/listening/repository/ListeningRepository.java)

1. available trả đề công khai. start tạo lượt theo bài. Phân biệt exerciseId của đề dùng chung và attemptId của lần làm thuộc một người.
2. GET /listening/attempts/{id}/audio lấy âm thanh theo quyền truy cập lượt làm. save cập nhật nháp qua /draft. Nếu hai tab giữ hai phiên bản, nháp cũ nhận 409 LISTENING_DRAFT_CHANGED.
3. submit khóa lượt làm và xử lý đáp án. Trong ListeningRules đọc answers, grade, normalize và order. Mỗi câu đúng được 1, sai được 0. Xem nhánh theo loại câu hỏi để biết khi nào so văn bản và khi nào thứ tự là bắt buộc.
4. Nộp lại cùng đáp án có thể lấy kết quả cũ. Đổi đáp án sau khi khóa nhận LISTENING_ALREADY_SUBMITTED. Sau nộp mới có lời giải. Theo tiếp ProgressService.listeningSubmitted.

**Hỏi — Học viên sửa điểm trong DevTools được không?** Có thể sửa nội dung hiển thị cục bộ. Điểm lưu do backend tính từ đáp án và quy tắc của đề. Đọc [ListeningRulesTest](backend/src/test/java/vn/englishconversation/listening/service/ListeningRulesTest.java) và [ListeningMysqlTest](backend/src/test/java/vn/englishconversation/listening/service/ListeningMysqlTest.java) để minh họa.

## 5. G6 · Tạo buổi và gửi câu bằng chữ

**Đường đọc chính** · [PracticeChat](frontend/src/features/conversation/components/PracticeChat.tsx) → [PracticeController](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java) → [PracticeService](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java) → [PracticeSessionService](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java) → [PracticeRepository](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java) → [AiRequestCoordinator](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java) → [GeminiTextProvider](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java)

| Bước | Hàm cần tìm | Dữ liệu và quyết định |
|---|---|---|
| 1. Mở buổi | create, createSession | POST /practice-sessions nhận lựa chọn tình huống, vai, chế độ và mã yêu cầu. Phân biệt mã chống gửi trùng với ID buổi do hệ thống cấp. |
| 2. Xem buổi | get, snapshot, view | GET S dựng dữ liệu cho giao diện. So sánh messages với các thao tác đang chờ. |
| 3. Gửi câu | send, action → send, acceptLearner | POST S/turns. Backend kiểm tra quyền, trạng thái, nội dung và yêu cầu đã có. Đọc addTurn và addLearnerMessage để tìm nơi lưu câu người học. |
| 4. Đặt chỗ | reserve, claimConversation, claim | Kiểm tra điều kiện và ghi nhận tác vụ trước khi gọi ngoài. Hai request cùng đến không được cùng nhận quyền xử lý một công việc. |
| 5. Gọi Gemini | execute → invoke → generate | Tìm payload để xem nội dung thực gửi đi và parse để xem cách lấy phản hồi. Xem model(Prompt) để hiểu cách chọn model theo tác vụ. |
| 6. Hoàn tất | complete, lockForCompletion, applyChatOutcome | Đọc lại trạng thái dưới khóa. Xử lý kết quả thành công hoặc lỗi rồi dựng lại dữ liệu trả về. Đừng giả định một lần bấm gửi luôn tạo được câu AI. |

**Ví dụ khi nói trước hội đồng** — Người học gửi “I play football.” Câu này thuộc một buổi và một lượt. Phản hồi “Who do you play with?” là một tin nhắn khác. Nếu yêu cầu xin góp ý về câu đầu đến muộn, hệ thống phải liên kết nó với ID tin nhắn đầu. Vị trí cuối danh sách đã thay đổi nên không thể dùng vị trí đó thay cho ID.

**Đọc ERD** · [V16](backend/src/main/resources/db/migration/V16__conversation_and_feedback.sql) có practice_sessions, conversation_turns, messages và audio_submissions. Tìm uk_practice_create để giải thích UNIQUE(user_id, client_request_id). [V13](backend/src/main/resources/db/migration/V13__ai_work_tracking.sql) phân biệt ai_requests với ai_attempts. Một yêu cầu nghiệp vụ có thể có nhiều lần thử.

**Bài tập** · [PracticeHttpMysqlTest](backend/src/test/java/vn/englishconversation/conversation/PracticeHttpMysqlTest.java) → [PracticeMysqlTest](backend/src/test/java/vn/englishconversation/conversation/PracticeMysqlTest.java). Tìm hai lần gửi cùng mã. So sánh số lượt và số lần gọi provider với trường hợp gửi câu mới có nội dung giống hệt. Hai câu giống chữ có thể là hai lượt hợp lệ.

## 6. G6 · VOICE từ micro tới câu hội thoại

**Đường đọc** · [VoiceTurn](frontend/src/features/conversation/components/VoiceTurn.tsx) → [recording](frontend/src/shared/lib/audio/recording.ts) → [client](frontend/src/shared/api/client.ts) → [PracticeController](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java) → [VoiceDraftService](backend/src/main/java/vn/englishconversation/voice/service/VoiceDraftService.java) → [VoiceDraftRepository](backend/src/main/java/vn/englishconversation/voice/repository/VoiceDraftRepository.java) → [VoiceStorage](backend/src/main/java/vn/englishconversation/voice/service/VoiceStorage.java)

~~~mermaid
sequenceDiagram
    participant U as Người học
    participant F as VoiceTurn
    participant B as Backend
    participant G as Gemini
    participant A as Azure Speech
    U->>F: Bắt đầu rồi dừng ghi
    F->>B: POST audio với WAV
    B->>G: TRANSCRIPTION
    G-->>B: Văn bản
    B-->>F: Nháp READY và audioId
    F->>B: POST audio/{audioId}/confirm
    B->>G: CHAT với văn bản
    opt Đủ điều kiện chấm
        B->>A: Worker gửi âm thanh gốc để chấm
        A-->>B: Điểm và các từ nhận diện
    end
    F->>B: Đọc trạng thái buổi
    B-->>F: Câu trả lời và điểm hiện có
~~~

Sơ đồ diễn tả phụ thuộc dữ liệu. CHAT và worker chấm điểm có thể hoàn tất ở thời điểm khác nhau.

1. **Quyền micro** · Tìm acquireMicrophone trong PracticeChat. Hai chủ thể voice và coach phải phối hợp sử dụng thiết bị. Kiểm tra nhánh người dùng từ chối cấp quyền và khi rời màn hình. Dừng phát âm thanh mẫu và dừng ghi là hai sự kiện khác nhau.
2. **Định dạng** · start → uploadCapture → toWave. Audio từ MediaRecorder được chuyển sang WAV PCM mono 16 kHz, 16 bit. 30 giây × 16.000 mẫu × 2 byte + 44 byte header = 960.044 byte. Backend kiểm tra tệp thực. Không thể tin phần mở rộng .wav.
3. **Chép lời** · POST S/audio → uploadVoice. Xem createAudio, claim và readyTranscript. Âm thanh là đầu vào TRANSCRIPTION của Gemini. Phân biệt ID bản ghi, mã client và ID yêu cầu AI.
4. **Nháp** · parseDraft đọc kết quả. Khi READY, sendDraft tự POST S/audio/{audioId}/confirm. API confirm vẫn tồn tại dù giao diện không yêu cầu bấm thêm. recoverVoice đọc nháp còn hiệu lực, discardVoice hủy nháp.
5. **Xác nhận** · confirmVoice chuyển nội dung đã xác nhận thành lượt học qua acceptLearner. Tìm pronunciation.schedule để thấy chỗ chuyển việc chấm cho bước riêng. Nếu chép lời chưa thành công, không được tự tạo một câu do AI suy đoán.
6. **Dọn dữ liệu** · Đọc [VoiceStorageRepository](backend/src/main/java/vn/englishconversation/voice/repository/VoiceStorageRepository.java) cùng tác vụ @Scheduled trong VoiceStorage. Phân biệt thời hạn file WAV, thời hạn nháp và tuổi thọ tin nhắn. Không coi việc xóa bản ghi tạm là xóa toàn bộ lịch sử.

**Hỏi — Hai dòng trong bong bóng chat của ai?** Dòng văn bản là nội dung xác nhận từ nháp Gemini. Các từ tô màu đến từ nhận diện khi Azure đánh giá âm thanh. Hai bên có thể nghe khác nhau. Ví dụ “Sir” và “that” chưa đủ để kết luận chắc chắn người học sai. Muốn đánh giá độ đúng phải có bản ghi thử và bản chép chuẩn.

**Kiểm tra** · [VoicePracticeMysqlTest](backend/src/test/java/vn/englishconversation/voice/VoicePracticeMysqlTest.java) · [Hợp đồng VOICE](docs/api/voice.md). Khi timeout, kiểm tra trạng thái nháp trước khi quyết định gửi lại. Đọc trạng thái không đồng nghĩa gọi Gemini thêm.

## 7. G5 và G6 · Chấm phát âm có câu mẫu và nói tự do

| Trường hợp | Điểm bắt đầu | Đường xử lý |
|---|---|---|
| G5 đọc theo mẫu | [PronunciationScreen](frontend/src/features/pronunciation/components/PronunciationScreen.tsx) → [PronunciationController](backend/src/main/java/vn/englishconversation/pronunciation/controller/PronunciationController.java) | GET /pronunciation/drills → POST /pronunciation/drills/{id}/attempts → [PronunciationService](backend/src/main/java/vn/englishconversation/pronunciation/service/PronunciationService.java).submit → GET /pronunciation/attempts/{id} |
| G6 nói tự do | confirmVoice | [ConversationPronunciation](backend/src/main/java/vn/englishconversation/pronunciation/service/ConversationPronunciation.java).schedule → preparePending → prepare → [ConversationPronunciationRepository](backend/src/main/java/vn/englishconversation/pronunciation/repository/ConversationPronunciationRepository.java) |
| G6 đọc lại câu góp ý | CoachPracticeMic trong [PracticeChat](frontend/src/features/conversation/components/PracticeChat.tsx) | POST S/coach-practice → [TurnCoachService](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java).practicePronunciation. Đọc lại câu được gợi ý là tác vụ khác với chấm âm thanh gốc. |

**Đọc phần xử lý nền** · [PronunciationWorker](backend/src/main/java/vn/englishconversation/pronunciation/job/PronunciationWorker.java) → [PronunciationRepository](backend/src/main/java/vn/englishconversation/pronunciation/repository/PronunciationRepository.java) → [AzurePronunciationProvider](backend/src/main/java/vn/englishconversation/pronunciation/service/AzurePronunciationProvider.java) → [AzureAssessmentOutput](backend/src/main/java/vn/englishconversation/pronunciation/service/AzureAssessmentOutput.java) → [PronunciationAudio](backend/src/main/java/vn/englishconversation/pronunciation/service/PronunciationAudio.java)

1. Tìm ineligible để biết khi nào việc chấm hội thoại không thể thực hiện. Tìm preparePending để phân biệt đang chuẩn bị âm thanh với đang đợi kết quả chấm.
2. Trong worker, assessPending lấy công việc, assess xử lý từng lượt, cleanup dọn dữ liệu. Lần theo nơi gọi provider và nơi ghi kết quả. Không suy ra điểm 0 từ trạng thái chưa có kết quả.
3. Mở AzureAssessmentOutput để chỉ ra nơi đọc phản hồi điểm và từng từ. scores(session) ghép kết quả vào buổi. Tìm pronunciationPending, PronunciationDetails và PronunciationScoreSummary trong React để phân biệt chờ, lỗi và đã có điểm.
4. SCRIPTED có văn bản tham chiếu. UNSCRIPTED dành cho câu tự do. [LocalPronunciationProvider](backend/src/main/java/vn/englishconversation/pronunciation/service/LocalPronunciationProvider.java) và [Python app](pronunciation-service/app.py) là phương án theo mẫu tùy cấu hình. Azure TTS của bài nghe làm chiều ngược lại, từ chữ ra âm thanh.

**Hỏi — Vì sao có câu AI nhưng chưa có điểm?** CHAT có thể thành công trước khi worker chấm xong. Kiểm tra cờ hỗ trợ, yêu cầu chấm, tình trạng audio, quota và trạng thái attempt trước khi kết luận Azure lỗi. Xem [AzureAssessmentOutputTest](backend/src/test/java/vn/englishconversation/pronunciation/service/AzureAssessmentOutputTest.java) · [PronunciationWorkerBatchTest](backend/src/test/java/vn/englishconversation/pronunciation/job/PronunciationWorkerBatchTest.java) · [PronunciationMysqlTest](backend/src/test/java/vn/englishconversation/pronunciation/service/PronunciationMysqlTest.java).

## 8. G6 · COACH, HINT và EXPLAIN

| Tính năng | Đọc file | Dữ liệu gắn với |
|---|---|---|
| Xin gợi ý | [AssistantMessage](frontend/src/features/conversation/components/AssistantMessage.tsx) → [HintService](backend/src/main/java/vn/englishconversation/conversation/service/HintService.java).hint, getHint | POST S/hints, đọc lại qua S/messages/{messageId}/hint. Hỗ trợ trả lời câu AI hiện tại. |
| Giải thích | [MessageExplanation](frontend/src/features/conversation/components/MessageExplanation.tsx) → [ExplanationService](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationService.java).explain, getExplanation | S/messages/{messageId}/explanation. Câu tiếng Anh đơn giản và nghĩa tiếng Việt. |
| Góp ý | [PracticeChat](frontend/src/features/conversation/components/PracticeChat.tsx).analyzeTurn → [TurnCoachService](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java).coach | S/messages/{messageId}/coach. Phân tích câu của người học, gắn kết quả với messageId. |

### Mở TurnCoachService và trình bày theo năm điểm

1. **Nguồn dữ liệu** · Tìm coach(owner, sessionId, messageId, retry). Xác định ai đang đăng nhập, buổi nào và câu nào được yêu cầu. Người dùng có thể xem lại câu cũ nên không lấy mặc định câu mới nhất.
2. **Prompt** · Tìm prompt(sessionId, messageId). Chỉ ra dữ liệu ngữ cảnh và chỉ dẫn sửa câu. Ví dụ “I likes football” cần sửa thành “I like football”. Đổi thành “I love football” có thể làm ý mạnh hơn. Phân biệt câu sửa tối thiểu với diễn đạt tự nhiên.
3. **Schema** · Tìm required, properties, correctedSentence, naturalExpression, similarExample và vocabularySuggestions. Mỗi gợi ý từ vựng có expression, meaningVi và ipa. So sánh phần bắt buộc với cách đọc optionalIpa, coachField, vocabularySuggestions. Có trường dữ liệu đúng kiểu vẫn có thể sai nghĩa.
4. **Gọi và lưu** · Đọc [ChatSettings](backend/src/main/java/vn/englishconversation/ai/config/ChatSettings.java) và [GeminiTextProvider](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java).model(Prompt), payload, generate, parse. Máy đang được cấu hình tách model CHAT và COACH ở lần rà soát. Không cần mở .env khi chiếu. Xem [V34](backend/src/main/resources/db/migration/V34__persist_practice_coach_results.sql) để giải thích nơi lưu kết quả.
5. **Hiển thị và thử lại** · Tìm coachMap, loadingId, errorMap, coachFailure và canRetry. Chọn câu B khi A đang chờ rồi kiểm tra kết quả A có về đúng câu hay không. Đọc [TurnCoachMysqlTest](backend/src/test/java/vn/englishconversation/conversation/TurnCoachMysqlTest.java) · [TurnCoachValidationTest](backend/src/test/java/vn/englishconversation/conversation/service/TurnCoachValidationTest.java) · [CoachModelTest](backend/src/test/java/vn/englishconversation/ai/provider/CoachModelTest.java) · [AssistantHelpMysqlTest](backend/src/test/java/vn/englishconversation/conversation/AssistantHelpMysqlTest.java).

**Hỏi — Vì sao góp ý không chặn lượt sau?** Xem claimCoach và claimExplanation trong [AiRequestCoordinator](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java), cùng [V35](backend/src/main/resources/db/migration/V35__separate_coach_admission.sql) và [V36](backend/src/main/resources/db/migration/V36__separate_explanation_admission.sql). Hai tác vụ phụ có kiểm soát đồng thời và hạn mức nội bộ riêng. Cùng tài khoản nhà cung cấp vẫn có thể gặp giới hạn chung. Phải kiểm tra cả backend cho phép gửi lẫn nút gửi trên UI.

## 9. Điều phối AI · Lỗi mạng, retry và chống trùng

**Đường đọc** · [AiAdmissionService](backend/src/main/java/vn/englishconversation/ai/service/AiAdmissionService.java).reserve → [AiRequestCoordinator](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java) → [AiWorkRepository](backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java) → [GeminiTextProvider](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java)

| Giai đoạn | Điều cần giải thích |
|---|---|
| reserve / claim | Xác thực, kiểm tra quyền, trạng thái và hạn mức. Ghi nhận tác vụ đang thực hiện. Chỉ thao tác đã nhận quyền mới gọi provider. |
| invoke | Gọi ngoài transaction để tránh giữ kết nối và khóa trong suốt thời gian đợi mạng. Provider có thể thành công nhưng phản hồi bị mất. |
| complete | Khóa lại dữ liệu cần thiết và đối chiếu tác vụ, lần thử, trạng thái hiện hành. Kết quả về muộn không được tùy ý ghi lên công việc mới. |
| expire / retry / skip | Xử lý tác vụ quá hạn, kiểm tra khả năng thử lại hoặc bỏ qua. Đọc POST S/operations/{operation}/retry và /skip trong controller. COACH có đường retry riêng. |

**Ba khái niệm thường bị nhầm**

- Idempotency giải quyết gửi lặp cùng thao tác. Ví dụ hai lần bấm tạo buổi với cùng mã.
- Concurrency limit giới hạn số công việc cùng chạy. Hai yêu cầu khác mã vẫn có thể tranh cùng một buổi.
- Rate limit giới hạn lượng gọi trong một cửa sổ thời gian. Phân biệt với hạn mức ngày của dịch vụ phát âm và quota bên ngoài.

**Hỏi — Có bảo đảm Gemini chỉ tính phí đúng một lần không?** Không thể suy ra điều đó từ khóa duy nhất trong MySQL. Nếu nhà cung cấp đã nhận yêu cầu nhưng phản hồi bị mất, ứng dụng có thể không biết kết quả. Vì vậy cần lưu từng lần thử và giải thích rủi ro trước khi gọi lại.

**Thực hành đọc test** · [AiRequestCoordinatorTest](backend/src/test/java/vn/englishconversation/ai/service/AiRequestCoordinatorTest.java) · [AiRequestCoordinatorMysqlTest](backend/src/test/java/vn/englishconversation/ai/AiRequestCoordinatorMysqlTest.java) · [AdmissionProcessesMysqlTest](backend/src/test/java/vn/englishconversation/ai/service/AdmissionProcessesMysqlTest.java). So sánh khóa trong bộ nhớ một JVM với điều phối bằng MySQL khi có hai tiến trình.

## 10. Kết thúc, nhận xét cuối buổi và lịch sử

**Đường đọc** · [PracticeSessionService](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java).finish → [SessionFeedback](frontend/src/features/feedback/components/SessionFeedback.tsx) → [FeedbackController](backend/src/main/java/vn/englishconversation/feedback/controller/FeedbackController.java) → [FeedbackService](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackService.java) → [FeedbackValidationService](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackValidationService.java) → [FeedbackCoaching](frontend/src/features/feedback/components/FeedbackCoaching.tsx) → [PracticeHistory](frontend/src/features/history/components/PracticeHistory.tsx) → [LearningService](backend/src/main/java/vn/englishconversation/learning/service/LearningService.java)

- POST S/finish khóa buổi. Nếu đang ACTIVE, xử lý tác vụ hết hạn rồi kiểm tra pendingSessionRequests. Còn tác vụ chặn thì trả busy. Có trao đổi thành công thì COMPLETED, nếu không thì ABANDONED. expireSessionDrafts kết thúc các nháp còn chờ.
- Tách việc đóng buổi khỏi sinh nhận xét. Tìm getFeedback, generateFeedback và /feedback/retry. Khi FEEDBACK gặp 429, kiểm tra lại lịch sử trước khi kết luận mất buổi. Xem [FeedbackIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/feedback/FeedbackIntegrationMysqlTest.java).
- GET /learning/history trả danh sách phân trang. Mở một buổi để đọc tin nhắn và kết quả. So sánh deleteSession và deleteAll. Xóa một buổi vẫn giữ bản sao thẻ đã lưu và bỏ liên kết nguồn. Xóa toàn bộ dữ liệu học có phạm vi rộng hơn. Xem [ConversationHistoryRepository](backend/src/main/java/vn/englishconversation/conversation/repository/ConversationHistoryRepository.java) và [ConversationHistoryMysqlTest](backend/src/test/java/vn/englishconversation/conversation/ConversationHistoryMysqlTest.java).

**Hỏi — Vì sao không để AI quyết định buổi đã hoàn thành?** Trạng thái nghiệp vụ phải dựa trên dữ liệu và điều kiện backend. Một câu chào tạm biệt do AI sinh không chứng minh giao dịch hoàn thành.

## 11. G3 · Thuật toán flashcard và ôn cách quãng

**Đường đọc** · [NotebookPanel](frontend/src/features/learning/components/NotebookPanel.tsx) → [ScheduledReview](frontend/src/features/review/components/ScheduledReview.tsx) → [NotebookController](backend/src/main/java/vn/englishconversation/learning/controller/NotebookController.java) → [ReviewService](backend/src/main/java/vn/englishconversation/review/service/ReviewService.java).queue, review → [ReviewRepository](backend/src/main/java/vn/englishconversation/review/repository/ReviewRepository.java) → [SpacedReviewSchedule](backend/src/main/java/vn/englishconversation/review/service/SpacedReviewSchedule.java).next

Đọc thẻ đến hạn qua /learning/notebook/spaced. Khi gửi kết quả qua /learning/notebook/{id}/attempts, phân biệt FLASHCARD, QUICK_QUIZ và SPACED_REVIEW. Tự đánh dấu đã nhớ ở flashcard thông thường không tự khởi tạo lịch cách quãng.

Gọi d là khoảng ôn trước tính theo ngày. INTERVAL_V1 giới hạn khoảng mới ở 180 ngày.

| Mức | d = 0 | d > 0 | Ví dụ d = 5 |
|---|---|---|---|
| AGAIN | 10 phút | 10 phút, đặt d về 0 | 10 phút |
| HARD | 1 ngày | max(d + 1, làm tròn lên 1,2 × d) | 6 ngày |
| GOOD | 3 ngày | max(d + 2, 2 × d) | 10 ngày |
| EASY | 7 ngày | max(d + 3, 3 × d) | 15 ngày |

**Hỏi — Có phải hệ thống tự học từ dữ liệu không?** Đây là quy tắc xác định dựa trên mức tự đánh giá và khoảng trước. Thẻ mới chọn GOOD rồi GOOD rồi AGAIN sẽ lần lượt hẹn sau 3 ngày, 6 ngày, 10 phút. Để chứng minh hiệu quả ghi nhớ cần đo tỷ lệ nhớ lại. Đọc [SpacedReviewScheduleTest](backend/src/test/java/vn/englishconversation/review/service/SpacedReviewScheduleTest.java) · [ReviewIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/review/ReviewIntegrationMysqlTest.java).

## 12. G7 · Kế hoạch học và đề xuất trình độ

**Lộ trình** · [LearningPlanScreen](frontend/src/features/learning/components/LearningPlanScreen.tsx) → [PlanSourcePicker](frontend/src/features/learning/components/PlanSourcePicker.tsx) → [LearningPlanController](backend/src/main/java/vn/englishconversation/learning/controller/LearningPlanController.java) → [LearningPlanService](backend/src/main/java/vn/englishconversation/learning/service/LearningPlanService.java) → [LearningPlanRepository](backend/src/main/java/vn/englishconversation/learning/repository/LearningPlanRepository.java). Phân biệt create và edit của kế hoạch với addItem, editItem và finishItem của từng mục. Tìm /learning/plans/{id}/items/{item}/finish. Hoàn thành một mục và hoàn thành toàn bộ kế hoạch là hai chuyện khác nhau.

**Đề xuất** · [DifficultySuggestion](frontend/src/features/profile/components/DifficultySuggestion.tsx) → [RecommendationController](backend/src/main/java/vn/englishconversation/learning/controller/RecommendationController.java) → [RecommendationService](backend/src/main/java/vn/englishconversation/learning/service/RecommendationService.java) → [RecommendationRepository](backend/src/main/java/vn/englishconversation/learning/repository/RecommendationRepository.java).difficultyRows

1. CTE latest lấy bài nghe SUBMITTED đúng người, mức đã chọn, nội dung đang hoạt động. ROW_NUMBER chia theo bài học, ưu tiên lần nộp mới nhất rồi ID để phân định khi trùng thời gian.
2. formats dùng JSON_TABLE để đọc dạng câu hỏi và tạo nhóm có cấu trúc tương đương. ranked chia theo phiên bản chấm và cấu trúc đề, sắp mới nhất trước.
3. Chọn ba bài mới nhất trong nhóm. Với ngưỡng mặc định, A2 cần cả ba bài từ 80% trở lên để gợi ý B1. B1 cần cả ba bài dưới 60% để gợi ý A2. Kiểm tra cấu hình khi trình bày vì ngưỡng có thể thay đổi.
4. Ví dụ 100%, 90%, 70% có trung bình trên 80% nhưng không đủ điều kiện tăng. Bộ 80%, 80%, 90% đủ nếu cùng nhóm và đáp ứng điều kiện dữ liệu. Ba lần làm lại cùng một bài không thay thế ba bài khác nhau.

**Hỏi — Có dùng Gemini để xếp trình độ không?** Gợi ý này dựa trên truy vấn và ngưỡng. Nó chỉ phản ánh một tập kết quả nghe. Không suy rộng thành chứng chỉ nói hoặc CEFR. Xem [RecommendationIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/learning/RecommendationIntegrationMysqlTest.java) và [LearningPlanIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/learning/LearningPlanIntegrationMysqlTest.java).

## 13. G8 · Tiến độ, chuỗi ngày học và nhắc học

**Đường đọc** · [StudyHeartbeat](frontend/src/features/learning/components/StudyHeartbeat.tsx) → [ProgressController](backend/src/main/java/vn/englishconversation/learning/controller/ProgressController.java).pulse → [ProgressService](backend/src/main/java/vn/englishconversation/learning/service/ProgressService.java).heartbeat, dashboard → [ProgressRepository](backend/src/main/java/vn/englishconversation/learning/repository/ProgressRepository.java) → [StudyTime](backend/src/main/java/vn/englishconversation/learning/service/StudyTime.java) → [ProgressDashboard](frontend/src/features/statistics/components/ProgressDashboard.tsx)

- Mở /learning/progress/heartbeat rồi tìm byDay. Thuật toán sắp khoảng thời gian theo giờ bắt đầu, bỏ khoảng rỗng, gộp khoảng giao nhau hoặc liền nhau. Với n khoảng, sắp xếp tốn O(n log n), duyệt gộp O(n), cộng thêm công tách ngày.
- Ví dụ hai tab ghi 09:00–09:04 và 09:02–09:06. Hợp hai khoảng là 6 phút. Cộng thẳng ra 8 phút sẽ đếm trùng.
- add cắt theo nửa đêm ở múi giờ người học. Ví dụ 23:59:30–00:00:30 cho mỗi ngày 30 giây. Nếu không có khoảng nào khác, cả hai ngày đều chưa đủ 60.000 ms theo qualified.
- streak bắt đầu từ hôm nay nếu đủ điều kiện, nếu chưa thì từ hôm qua rồi đếm lùi liên tục. Ví dụ hôm qua đủ và hôm nay mới học 20 giây, chuỗi đến hôm qua vẫn được giữ.
- Phân biệt dashboard với /learning/stats trong [LearningController](backend/src/main/java/vn/englishconversation/learning/controller/LearningController.java) và [LearningStatisticsService](backend/src/main/java/vn/englishconversation/statistics/service/LearningStatisticsService.java). Số buổi hoàn thành, số tin LEARNER và số ngày luyện có đơn vị khác nhau. Đọc [StudyTimeTest](backend/src/test/java/vn/englishconversation/learning/StudyTimeTest.java) và [LearningStatisticsIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/statistics/LearningStatisticsIntegrationMysqlTest.java).

**Nhắc học** · [PracticeScheduleController](backend/src/main/java/vn/englishconversation/profile/controller/PracticeScheduleController.java) → [PracticeScheduleService](backend/src/main/java/vn/englishconversation/profile/service/PracticeScheduleService.java).get, save, occurrence, next → [PracticeScheduleRepository](backend/src/main/java/vn/englishconversation/profile/repository/PracticeScheduleRepository.java) → [AccountMailWorker](backend/src/main/java/vn/englishconversation/mail/job/AccountMailWorker.java). Kiểm tra lịch, múi giờ và cờ email. Thông báo trong ứng dụng qua notifications, read có trạng thái riêng. Xem [ReminderIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/mail/ReminderIntegrationMysqlTest.java).

## 14. G9 · Hỗ trợ người dùng

**Đường đọc** · [SupportWorkspace](frontend/src/features/support/components/SupportWorkspace.tsx) → [SupportController](backend/src/main/java/vn/englishconversation/support/controller/SupportController.java) → [SupportService](backend/src/main/java/vn/englishconversation/support/service/SupportService.java) → [SupportRepository](backend/src/main/java/vn/englishconversation/support/repository/SupportRepository.java) → [AdminTickets](frontend/src/features/admin/support/components/AdminTickets.tsx)

Học viên tạo phiếu tại /support/tickets, đọc detail và gửi reply. Quản trị viên dùng /admin/support/tickets để xem queue, assign, adminReply và transition. Kiểm tra cả quyền đọc và quyền trả lời. Phiếu CLOSED từ chối thêm phản hồi với TICKET_CLOSED. Danh sách phiếu và danh sách tin trong một phiếu là hai tập dữ liệu khác nhau.

**Hỏi — Ẩn nút trả lời trên giao diện đã đủ chưa?** Người dùng vẫn có thể gửi HTTP trực tiếp hoặc giữ tab cũ. Backend phải kiểm tra lại trạng thái tại thời điểm ghi. Xem [SupportIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/support/SupportIntegrationMysqlTest.java).

## 15. G10 · Quản trị và truy vết

| Chức năng | Đường đọc | Điểm phản biện |
|---|---|---|
| Tài khoản | [AdminAccounts](frontend/src/features/admin/accounts/components/AdminAccounts.tsx) → [AccountAdminController](backend/src/main/java/vn/englishconversation/admin/controller/AccountAdminController.java) → [AccountService](backend/src/main/java/vn/englishconversation/auth/service/AccountService.java).changeAccess | Tìm requireAdminForWrite, revoke. Phân biệt thay quyền và xử lý phiên đang có. |
| Chủ đề, tình huống | [CatalogAdmin](frontend/src/features/admin/scenarios/components/CatalogAdmin.tsx) → [CatalogAdminController](backend/src/main/java/vn/englishconversation/admin/controller/CatalogAdminController.java) → [AdminService](backend/src/main/java/vn/englishconversation/admin/service/AdminService.java) | So sánh saveScenario, removeScenario, restoreScenario. Dữ liệu cũ còn được tham chiếu nên phải xét ràng buộc trước khi xóa. |
| Học liệu | [MaterialAdmin](frontend/src/features/admin/materials/components/MaterialAdmin.tsx) → [MaterialAdminController](backend/src/main/java/vn/englishconversation/admin/controller/MaterialAdminController.java) → [MaterialAdminService](backend/src/main/java/vn/englishconversation/admin/service/MaterialAdminService.java) | Phân biệt lưu nháp, publish, archive và deleteDraft. |
| Thông báo | [AdminAnnouncements](frontend/src/features/admin/announcements/components/AdminAnnouncements.tsx) → [AdminAnnouncementController](backend/src/main/java/vn/englishconversation/admin/controller/AdminAnnouncementController.java) → [AdminAnnouncementService](backend/src/main/java/vn/englishconversation/admin/service/AdminAnnouncementService.java) | Phân biệt preview, create, update, publish và archive. |
| Báo cáo | [AdminActivity](frontend/src/features/admin/activity/components/AdminActivity.tsx) → [AdminActivityController](backend/src/main/java/vn/englishconversation/admin/controller/AdminActivityController.java) → [AdminMetricsService](backend/src/main/java/vn/englishconversation/admin/service/AdminMetricsService.java) và [AdminActivityService](backend/src/main/java/vn/englishconversation/admin/service/AdminActivityService.java) | Phân biệt số liệu tổng hợp, bản ghi kiểm toán và lần gọi AI. |

**Hỏi — Chứng minh hiệu quả index thế nào?** [V37](backend/src/main/resources/db/migration/V37__index_admin_activity_windows.sql) tạo index messages(sender, created_at) và review_attempts(reviewed_at). Với truy vấn đếm tin LEARNER trong một khoảng, điều kiện bằng trên sender rồi khoảng trên created_at phù hợp thứ tự index. So sánh EXPLAIN, số dòng đọc và độ trễ trên cùng dữ liệu. Có index chưa chứng minh truy vấn đã nhanh hơn. Xem [AdminIntegrationMysqlTest](backend/src/test/java/vn/englishconversation/admin/AdminIntegrationMysqlTest.java) · [AdminActivityMysqlTest](backend/src/test/java/vn/englishconversation/admin/repository/AdminActivityMysqlTest.java).

## 16. Bài tập bảo vệ trực tiếp trên mã nguồn

| Hội đồng yêu cầu | Mở đầu tiên | Điểm dừng tiếp theo | Câu chốt |
|---|---|---|---|
| Chỉ nơi xử lý tệp ghi âm | VoiceTurn.uploadCapture | [WaveAudio](backend/src/main/java/vn/englishconversation/voice/service/WaveAudio.java) rồi VoiceDraftService.uploadVoice | Kiểm tra file trước khi tiêu quota. |
| Vì sao câu có chữ mà chưa có điểm? | VoiceDraftService.confirmVoice | ConversationPronunciation.schedule và PronunciationWorker.assess | Chép lời và chấm là hai tác vụ. |
| Vì sao có điểm nhưng lỗi góp ý? | PracticeChat.coachFailure | TurnCoachService.failure và GeminiTextProvider.parse | Kiểm tra tác vụ COACH theo đúng messageId. |
| Tại sao không khóa DB suốt lúc chờ AI? | AiRequestCoordinator.invoke | complete và lockForCompletion | Giảm thời gian giữ connection và khóa, phải kiểm tra lại khi ghi. |
| Chỉ một thuật toán tự xây dựng | StudyTime.byDay | add, qualified và streak | Dùng ví dụ hai tab để chứng minh tránh đếm trùng. |
| Chỉ một truy vấn SQL phức tạp | RecommendationRepository.difficultyRows | latest, formats và ranked | Ba bài có thể so sánh, mỗi bài phải đạt ngưỡng. |
| Trình bày giới hạn của AI | TurnCoachService.prompt | schema và kết quả kiểm tra | JSON đúng kiểu vẫn có thể sai nghĩa. |

**Cách tự chấm** — Với mỗi mục, đóng tài liệu rồi nói trong 60 giây theo thứ tự người dùng làm gì → endpoint nào → hàm nào quyết định → dữ liệu nào thay đổi → lỗi nào có thể xảy ra → test nào chứng minh. Khi đọc test, tìm dữ liệu chuẩn bị, thao tác và assertion. Một test dùng provider giả chỉ chứng minh cách ứng dụng xử lý dữ liệu được mô phỏng.

**Đọc tiếp** · [Bài thuyết trình](BAI-THUYET-TRINH-BAO-VE.md) · [Checklist](ON-TAP-BAO-VE.md) · [Kiểm thử](docs/development/testing.md) · [Hồi quy Chrome](scripts/phase2/browser/practice-regression.mjs) · [Kết quả gọi thật lịch sử](docs/development/acceptance/g6-live-chrome.md)
