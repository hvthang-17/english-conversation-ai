# BR-07 — Tiến độ chuyển persistence ngoài hội thoại

Ngày 28/11/2026. **BR-07 hoàn tất** sau đợt cuối: toàn bộ service/job đã hết SQL nghiệp vụ và Row/Map tại biên persistence. Hai câu advisory lock của AiAdmissionService giữ nguyên theo ngoại lệ BR-03/BR-13. Các trạng thái “còn mở” bên dưới là lịch sử từng đợt; kết quả nghiệm thu cuối nằm cuối báo cáo.

## Phần đã chuyển

| Consumer | Repository mới | Giữ nguyên |
| --- | --- | --- |
| AccountLifecycleService | auth/AccountLifecycleRepository | Owner → token FOR UPDATE, token một lần, mã hóa outbox, revoke phiên, atomicity khi yêu cầu xóa |
| AccountRateLimiter | auth/AccountRateRepository | REQUIRES_NEW, khóa bucket, reset cửa sổ/cooldown |
| AccountDeletionWorker | auth/AccountDeletionRepository | Claim job, retry lỗi sau rollback, không hoàn tất trước cleanup file |
| AvatarService | profile/AvatarRepository | Kiểm tra owner, thay/xóa key trong transaction, file cleanup theo luồng cũ |
| PracticeScheduleService | profile/PracticeScheduleRepository | Upsert/version, ngày đã chọn và hủy delivery cùng transaction |
| LearningAccountCleanup | learning/LearningCleanupRepository | Giữ tham chiếu audio đến khi file được xóa, lỗi rollback và retry |
| AccountMailWorker | mail/AccountMailRepository | Claim token/lease, schedule version và expiry; SMTP ngoài transaction, retry/UNKNOWN như trước |

SQL/tham số và thứ tự gọi giữ nguyên. Record có trường cụ thể thay cho Row; service/job không đọc tên cột hoặc Map. Repository không mở transaction riêng; caller giữ ranh giới và thứ tự khóa. Các write rate-limit/deletion giữ propagation và callback hiện có.

AccountMailRepository dùng danh sách cho phép `account_mail_outbox`/`practice_reminder_deliveries` trước dựng SQL động. Logic reclaim mail reset giữ riêng với reminder UNKNOWN; worker không tự ghép SQL. MailMessage có dữ liệu nullable cho các nhánh email/nhắc học, không chứa Map ẩn. Token gốc vẫn chỉ giải mã trong worker ngay trước SMTP, không thêm log payload.

Không đổi auth.AccountPrincipal, auth.security.AccountPrincipal, serialVersionUID, readResolve hoặc payload Session JDBC. Không thêm migration/dependency, không reset schema sản phẩm, không gửi email/provider thật.

## Bằng chứng

- `.runtime/br07/mysql.log`: clean verify + phase2 MySQL BUILD SUCCESS, 154 test, không lỗi, 52 skipped theo điều kiện; gồm account deletion trong hội thoại, avatar/schedule và fake mail reminder stale/locked/deleting/timeout.
- Script mới `scripts/phase2/test-account-lifecycle.ps1` tạo schema `g1_test_<12 hex>` và user riêng trên portable MySQL 3307, chạy AccountLifecycleMysqlTest với FakeMail cùng PasswordResetAvailabilityTest. Test account chỉ mở thêm cổng portable 3307 vào allowlist; vẫn bắt schema g1_test riêng. Script khôi phục environment trong finally, không xuất credential, giữ schema test.
- Lượt lifecycle `.runtime/br07/lifecycle.log` sẽ ghi kết quả khi tiến trình kết thúc. Không suy ra test g1 đã chạy từ kết quả phase2 (phase2 mặc định skip g1).

Kết quả lifecycle cuối `.runtime/br07/final-lifecycle.log`: **BUILD SUCCESS**, 14 test, 0 failure/error, không skipped; 13 ca AccountLifecycleMysqlTest và một ca disabled-mail unit. Đã chạy reset token một lần/race/resend/expiry, thu hồi mọi phiên, rate-limit cạnh tranh, mail retry/xóa ciphertext, schedule cancel/version, avatar và deletion failure rồi retry. FakeMail kiểm tra SMTP ngoài transaction.

Lượt lifecycle đầu có một assertion cũ kỳ vọng SENT khi reminder claim hết hạn; mã trước và sau refactor đều chuyển UNKNOWN để tránh gửi trùng. Test được đổi tên và kiểm tra UNKNOWN + DELIVERY_UNKNOWN + attempt không tăng + không gửi email, không sửa hành vi worker để làm test xanh. Chính sách reclaim reset-mail vẫn được giữ riêng.

Kiểm tra tĩnh bảy consumer không còn SQL/JDBC/Row; liên kết và diff whitespace đã kiểm tra. MySQL portable do tác vụ khởi động được dừng sạch sau kiểm thử. Schema test giữ lại theo script, không commit/push.

## Consumer còn lại

AdminAnnouncementService, MaterialAdminService; LearningPlanService, LearningService, NotebookService, ProgressService, RecommendationService; LessonMaterialsService; ListeningAttempts, ListeningPublication; SupportService. ConversationPronunciation, VoiceStorage và LearningService được xử lý ở đợt audio bên dưới.

Phải tiếp tục chuyển SQL và Row/projection của các consumer này theo từng module và chạy bộ MySQL tương ứng. AiAdmissionService chỉ còn SQL advisory lock hạ tầng đã được ghi ngoại lệ ở BR-03/BR-13, không chuyển cơ chế đó trong BR-07. Chưa đóng BR-07, không coi bảy consumer đã chuyển là toàn bộ phạm vi.

## Đợt tiếp theo — audio và projection thẻ

Đã chuyển VoiceStorage sang VoiceStorageRepository: TTL nháp, chọn/khóa hàng cleanup, đánh dấu file xóa, kiểm tra bản sao scoring và dọn orphan. File IO, retry và việc giữ tham chiếu đến khi scoring cleanup xong vẫn thuộc service.

ConversationPronunciation dùng ConversationPronunciationRepository với RawAudio, Preparation và ScoreRow (BigDecimal nullable); không còn Row/Map đại diện DB tại service. Map<Long,Score> trả cho UI vẫn là hợp đồng nghiệp vụ, không phải hàng DB. Không gộp hợp đồng Azure vào coordinator Gemini, không gọi Azure thật.

LearningStore.suggestion/priorAnswer và saveCard nhận/trả Suggestion/PriorAnswer có kiểu; LearningService không nhận Row. Giữ kiểm tra meaningVerified, owner và chống trùng lượt ôn. Các Row nội bộ repository không đổi thành JPA.

Lượt clean phase2 được ghi tại `.runtime/br07b/mysql.log`; chốt kết quả sau khi tiến trình hoàn tất. BR-07 vẫn mở vì các consumer còn lại chưa chuyển hết.

Kết quả đợt audio: **BUILD SUCCESS**, clean verify + phase2 MySQL 154 test, 0 failure/error, 52 skipped theo điều kiện. VoiceStorage, ConversationPronunciation và LearningService không còn SQL/JdbcStore/Row ở biên service; các mapping nullable score và thông tin nguồn thẻ ở repository. Không kết luận đã gọi/chấm Azure thật từ các fixture không bật. Lần thử đầu chưa kết nối được vì MySQL chưa báo ready; đã đợi ready rồi chạy lại thành công. MySQL portable dừng sạch sau hồi quy; schema test giữ lại, không commit/push.

Consumer còn mở sau đợt này: AdminAnnouncementService, MaterialAdminService, LearningPlanService, NotebookService, ProgressService, RecommendationService, LessonMaterialsService, ListeningAttempts, ListeningPublication, SupportService. Không đóng checklist BR-07 trước khi chuyển và kiểm chứng các nhóm này.

## Đợt projection học tập/quản trị/hỗ trợ

Đã chuyển biên persistence của sáu consumer: AdminAnnouncementService, LearningPlanService, NotebookService, RecommendationService, LessonMaterialsService và SupportService. Repository trả record cụ thể thay Row; các helper Row còn lại chỉ dùng nội bộ repository.

- Announcement: Previous và LockedAnnouncement chứa Draft đã map timestamp UTC tại repository; service giữ version/role và trạng thái công bố.
- Kế hoạch: Plan, PlanItem và SourceTitle; giữ owner/version/position/date và nguồn học. Mapper item dùng cho query đầy đủ/chi tiết; available mặc định false khi query chi tiết không chọn projection khả dụng (trường này không dùng để cấp quyền).
- Notebook: CardState chứa view, scheduleVersion/interval/due nullable; PriorState chứa attempt và fingerprint legacy nullable. MaterialSource từ học liệu đi vào save thay Row. Không đổi thuật toán SpacedReviewSchedule.
- Học liệu: DialogueSource có id/title/linesJson; parse và SampleDialogueFormat.validate vẫn ở service để giữ lỗi MATERIAL_UNAVAILABLE.
- Recommendation: Difficulty, CardSource, LessonSource; giữ ngưỡng độ khó và lý do gợi ý.
- Support: TicketState có assignee nullable và PriorMessage; giữ owner, người phụ trách, preview revision và chống trùng body.

Log clean phase2 `.runtime/br07c/mysql.log`; chỉ ghi nghiệm thu sau khi chạy xong. BR-07 vẫn mở cho MaterialAdminService, ProgressService, ListeningAttempts và ListeningPublication; không đánh dấu hoàn tất toàn bộ dự án khi bốn consumer này còn SQL/Row.


Tiếp tục đợt này đã chuyển ProgressService sang các projection LessonState/LessonLink, Interval, ProfileState, CompletionRow, TopicRow, ListeningRow, PronunciationRow, ErrorRow và NotificationRow. Mapping Integer/BigDecimal nullable tại repository; service không giữ helper tra tên cột hoặc Map DB. Kiểm tra test cũ gọi number(sentences) được chuyển sang accessor typed sentences().

Sau khi mã cuối qua hồi quy, phạm vi còn mở là MaterialAdminService, ListeningAttempts và ListeningPublication (AiAdmissionService là ngoại lệ khóa hạ tầng BR-13). BR-07 chưa được đánh dấu hoàn tất. Log mã cuối `.runtime/br07c/final-mysql.log`.

Kết quả mã cuối: **clean verify + phase2 MySQL BUILD SUCCESS**, 154 test, 0 failure/error, 52 skipped theo điều kiện. Bao gồm các ca plan version/source/position, spaced review, recommendation difficulty, announcement publish/dedupe, support ownership/assignee và progress. Các fixture NotebookServiceTest và accessor ErrorRow trong test đã được cập nhật theo projection mới. Không thay assertion nghiệp vụ hoặc schema để làm test qua. Link/diff whitespace đã kiểm tra. MySQL portable dừng sau kiểm thử, schema riêng giữ lại theo script. Principal bridge/payload Session không thay đổi, không commit/push hoặc gọi provider thật.

## Đợt cuối — học liệu, nghe và consumer Row suy luận qua var

Đã chuyển MaterialAdminService sang MaterialAdminRepository. Repository trả MaterialState với sealed Content gồm sáu record Topic/Lesson/Word/Dialogue/Listening/Pronunciation có trường cụ thể; mutation cũng nhận Content, không nhận Map hoặc SQL tùy ý. Tên bảng/cột/tham chiếu chỉ lấy từ MaterialKind đóng. Map chỉ còn trong hợp đồng HTTP và validation của service, được dựng từ accessor có kiểu, không chứa Row hoặc Map DB bên trong record. Giữ thứ tự kiểm tra admin → khóa bản ghi → validation/tham chiếu → ghi/audit, publish/ẩn/xóa draft và lọc WORD/PHRASE trước phân trang.

ListeningRepository trả ExerciseSummary, ExerciseState, AttemptState, RequestAttempt và AttemptId. Điểm chưa nộp dùng Integer nullable, ID/version/max score dùng số có kiểu; JSON vẫn được kiểm tra/giải mã trong nghiệp vụ. startedAt giữ chuỗi ISO UTC cũ. updatedAt dùng Instant với SQL định dạng UTC rõ và giữ đủ microsecond; publication so sánh version trước khi activate. Query khóa vẫn FOR UPDATE/FOR SHARE ở cùng vị trí, không mở transaction chờ Azure.

Tái kiểm kê thêm các accessor `.text/.number/.flag` phát hiện PronunciationService và PronunciationWorker nhận Row qua `var`, dù không import/type Row. Đã đổi submitted/candidates/cleanupCandidates sang SubmittedAttempt/Candidate; giữ nguyên predicate/claim/retry/TTL và thứ tự khóa. Các mapper chỉ nhận Row trong NotebookRepository, SupportRepository và AdminAnnouncementStore đã chuyển private; overload typed dùng bởi service vẫn public.

### Kiểm chứng đợt cuối

- `.runtime/br07d/listening.log`: **5 test, 0 failure/error, 0 skipped**, MySQL + Azure TTS giả lập. Bao gồm HTTP owner/CSRF, draft/version, submit đồng thời, lịch sử nullable/UTC, nâng cấp V10 → V12. Ca mới chỉnh updated_at đúng một microsecond trong fake TTS xác minh kết quả bị chặn (409), bản ghi vẫn DRAFT, file sinh bị dọn và retry phải synthesize lại; fake provider kiểm tra không có transaction đang hoạt động.
- `.runtime/br07d/final-pronunciation.log`: **5 test, 0 failure/error, 0 skipped**. Bao gồm idempotency fingerprint, ownership, claim/retry/UNKNOWN/no speech, cleanup retry, kết quả muộn sau xóa và quota không bị reset khi xóa dữ liệu học. Upgrade V12 → V33 giữ dữ liệu nghe/bài học và chạy lại không áp migration thêm.
- Fixture G5 cũ mặc định root không mật khẩu và kỳ vọng migration dừng ở V15. Đã dùng credential schema test riêng, kiểm tra đầy đủ V33. Lượt G5 đầu thất bại quota vì `.env` local đặt giới hạn 1000; fixture nay cố định 6, giữ nguyên assertion 429 và mã nghiệp vụ. Không sửa `.env` hoặc schema để làm test qua.
- `.runtime/br07d/audit.log`: rà 52 file service/job, gồm biến `var` và public signature repository; không còn SQL nghiệp vụ/JDBC/Row/accessor tên cột hoặc public biên Row/Map. Chỉ còn hai câu GET_LOCK/RELEASE_LOCK ở AiAdmissionService, ngoại lệ hạ tầng của BR-03/BR-13; cơ chế không thay đổi.

Lượt mã cuối `.runtime/br07d/final-mysql.log`: **clean verify + phase2 MySQL BUILD SUCCESS, 154 test, 0 failure/error, 52 skipped** theo điều kiện. Bao gồm hồi quy quản trị sáu loại học liệu, hội thoại, hỗ trợ, học tập, auth/Session bridge, profile/catalog và upgrade hiện tại. Không suy ra provider thật đã chạy từ các ca giả lập hoặc skipped.

Lượt `.runtime/br07d/final-lifecycle.log`: **BUILD SUCCESS, 14 test, 0 failure/error, 0 skipped**. Reset token một lần/race/expiry, thu hồi phiên, mail lease/version/schedule cancel, cleanup và xóa tài khoản lỗi rồi retry được kiểm chứng lại trên mã cuối với FakeMail. Bộ G4/G5 tùy chọn nêu trên được chạy riêng, không bị bỏ qua do điều kiện của clean suite.

**Đóng BR-07.** Không có migration/dependency mới; payload Session serialized, principal bridge và khóa admission giữ nguyên. BR-08 trở đi, đặc biệt BR-13, không được đánh dấu hoàn tất từ kết quả này. Các script giữ schema test riêng, không reset dữ liệu sản phẩm, không gọi SMTP/Gemini/Azure thật, không commit/push. Kiểm tra diff whitespace đạt; liên kết tới báo cáo/mã liên quan tồn tại. Liên kết cũ `ui/frontend-consistency-review.md` trong testing.md hiện thiếu đích và nằm ngoài phạm vi BR-07; không coi toàn bộ liên kết tài liệu đã sạch.
