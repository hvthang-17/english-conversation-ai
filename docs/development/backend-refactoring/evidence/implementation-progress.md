# Tiến độ refactor backend

Ngày: 28/11/2026. Đối chiếu [kế hoạch BR-00–BR-15](../plan.md).

## Phạm vi đã thay đổi

- Sửa ApiErrors: integrity ngoài trường hợp email trùng dùng `409 DATA_CONFLICT`, không tiết lộ SQL/constraint.
- AccountService.register xử lý riêng `uk_users_email` tại saveAndFlush; giữ `ACCOUNT_CONFLICT` khi cạnh tranh insert. Các constraint khác được chuyển cho handler chung.
- Tách `AiAdmissionService` khỏi PracticeService; giữ tên advisory lock, timeout, isolation, thứ tự commit/rollback trước release và thông báo lỗi hiện có. Chưa thu hẹp khóa hoặc tuyên bố cải thiện throughput.
- Tạo PracticeRepository với projection Message có kiểu và thao tác ghi message/turn/touch. SQL khác và Row trong PracticeService chưa chuyển hết.
- Sửa test quản trị theo dependency AdminMetricsService và tham số days hiện tại. Bổ sung explicit g6 cho hai bộ MySQL cũ để không rơi về bootstrap.
- Bổ sung test HTTP handler, phân biệt constraint email, commit/rollback/release admission và đăng ký cùng email đồng thời trên MySQL. Sửa fixture buổi VOICE cho ca xóa tài khoản và chủ đề B1 cho ca thống kê.
- Đồng bộ hợp đồng lỗi auth, kiến trúc backend và quy ước projection mới. Không thay schema, Session principal hoặc gọi provider thật.

## Baseline và kết quả

| Kiểm tra | Kết quả |
| --- | --- |
| Baseline `.\mvnw.cmd -o verify` trước sửa | 139 test được báo cáo; 1 failure, 2 errors, 99 skipped. Nguyên nhân: test admin dùng chữ ký cũ và thiếu mock metrics. |
| Sau sửa handler/test admin/tách admission | Verify thành công: 142 test, 0 failure/error, 99 skipped. |
| Sau repository và test admission | Verify thành công: 145 test, 0 failure/error, 99 skipped. Đây chưa phải bằng chứng MySQL. |
| Verify cuối sau thêm ca đăng ký đồng thời và sửa fixture | Thành công: 146 test, 0 failure/error, 100 skipped. Log: `.runtime/phase2/backend-refactor-final-verify.log`; MySQL được kiểm chứng riêng trong lượt tập trung bên dưới. |
| Script phase2 khi DB chưa chạy | Kết nối 127.0.0.1:3307 bị từ chối; không tạo schema thành công. |
| Script phase2 sau khởi động portable MySQL | Lượt đầu lộ profile bootstrap trong test. Sau thêm g6, context nghiệp vụ khởi tạo được và test đăng ký đồng thời đã chạy; tập đầy đủ còn lỗi fixture/upgrade cũ. |
| Tập hồi quy có MySQL sau sửa fixture hội thoại, trên schema mới | Thành công: 56 test, 0 failure/error, 7 skipped (Azure/Mailpit tùy chọn). PracticeMysqlTest: 47 test, 0 failure/error, 7 skipped; bao gồm đăng ký đồng thời, quota, retry và xóa dữ liệu. |

Log riêng của lượt đầy đủ: `.runtime/phase2/backend-refactor-verification.log`; lượt tập trung trên schema mới: `.runtime/phase2/backend-refactor-focused-fresh.log`. Lệnh tái lập: đặt `MAVEN_ARGS=-o -Dtest=PracticeMysqlTest,RegistrationConflictTest,ApiErrorsTest,AiAdmissionServiceTest,AdminActivityServiceTest,AdminActivityApiTest` trong process thử rồi chạy script phase2. Một lượt chạy lại trên schema đã có dữ liệu làm assertion tổng quản trị bị cộng dồn; kết quả đó không dùng để nghiệm thu. File credential test trong runtime không đưa vào Git hoặc báo cáo.

## Công việc còn mở

| Task | Trạng thái thực tế |
| --- | --- |
| BR-00 | Có baseline và blocker tái lập; schema test được tạo riêng, giữ thay đổi chưa commit sẵn có. |
| BR-01 | Hoàn tất: tách provider/reset, HTTP/CSRF và account/scenario fixture; danh mục đủ 47 ca. Clean suite và lượt chạy riêng helper trên schema mới đều đạt. |
| BR-02 | Đạt unit/API và MySQL concurrent registration; hợp đồng lỗi đã cập nhật. |
| BR-03 | Hoàn tất: kiểm kê 22 consumer service/job, chốt quy ước và ví dụ Session; test MySQL nullable/UTC/BIGINT đạt. Xem [bằng chứng](br03-persistence-contract.md). |
| BR-04 | Hoàn tất: PracticeService không còn SQL/JdbcStore/Row; projection theo nhóm và hợp đồng khóa đã ghi. Clean verify + MySQL đạt; xem [bằng chứng](br04-conversation-persistence.md). |
| BR-05 | Hoàn tất: coordinator reserve/claim/quota/attempt/lease/completion và usage; callback riêng năm tác vụ; guard provider ngoài transaction. Xem [bằng chứng](br05-ai-request-coordinator.md). |
| BR-06 | Hoàn tất tách service theo tác vụ; xem nghiệm thu bên dưới. |
| BR-07 | Hoàn tất: repository có kiểu cho toàn bộ consumer ngoài hội thoại, gồm hai consumer phát âm nhận Row qua var; xem [bằng chứng](br07-persistence-progress.md). |
| BR-08 | Hoàn tất: review sở hữu thẻ/lượt ôn, hai adapter cùng quy tắc replay; giữ legacy và lịch cũ. Xem [bằng chứng](br08-review-ownership.md). |
| BR-09 | Hoàn tất: lịch sử/xóa buổi thuộc conversation, tổng hợp thuộc statistics, learning điều phối xóa toàn bộ; xem [bằng chứng](br09-history-statistics.md). |
| BR-10 | Hoàn tất kiểm kê và ADR phương án typed; xem [bằng chứng](br10-profile-matrix.md). Chưa thay runtime. |
| BR-11 | Hoàn tất áp cấu hình tập trung; lệnh chưa smoke được ghi chờ. Xem [bằng chứng](br11-feature-configuration.md). |
| BR-12–BR-15 | Chưa hoàn tất. Không đánh dấu đóng toàn bộ vấn đề review. |

## Lỗi bộ test cũ phát hiện ở đợt trước

ProfileCatalogMysqlTest còn giả định catalog tám tình huống, các mã seed cũ và migration upgrade có practice_sessions trước thời điểm bảng đó được tạo. Lượt MySQL g6 ghi nhận một failure và ba errors ở bộ này. Cần thiết kế lại fixture theo dòng migration hiện tại, giữ đúng ý nghĩa kiểm tra upgrade; không giảm assertion chỉ để báo xanh.

Hai fixture hội thoại sai chế độ/chủ đề đã sửa; tập tập trung được chạy lại riêng để phân biệt hồi quy mã vừa đổi với bộ profile/upgrade chưa tương thích. Các test Azure/Mailpit tùy chọn tiếp tục giữ điều kiện riêng và được báo skipped nếu chưa bật.

MySQL portable do tác vụ khởi động đã được dừng sạch sau kiểm thử bằng script stop-mysql; các schema test được giữ lại theo quy ước script. Không gọi provider hoặc gửi email thật.

## Bước tiếp theo

Hoàn tất BR-01 và bộ upgrade phù hợp schema hiện tại; chuyển phần persistence còn lại của BR-04 theo từng luồng, sau đó tách coordinator và các service BR-05–BR-06. Đo admission hai instance ở BR-13 trước khi thay cơ chế khóa. Mọi task chưa có đủ bằng chứng giữ trạng thái mở.

## Đợt tiếp theo ngày 28/11/2026

- Tách provider giả lập sang `testing/FixtureProvider`, thêm reset trước mỗi test, giữ guard không gọi provider trong transaction. JSON/CSRF helper dùng chung ở `testing/HttpTestRequests` cho cả hội thoại và profile/catalog.
- [Danh mục hồi quy](regression-test-inventory.md) giữ tên từng ca trước khi chia nhóm; chưa chuyển các ca sang module mới của BR-12.
- Bộ upgrade chuyển sang V16 → V33, vì V16 mới có bảng hội thoại của dòng schema hiện tại. Fixture tạo tài khoản, hồ sơ, transcript và sửa title trước upgrade; kiểm tra mật khẩu, hồ sơ, lời thoại, mode/role, title và migrate lặp lại không chạy thêm migration. Không sửa migration gốc. Không còn tuyên bố đây là bài kiểm tra backfill hồ sơ từ V2.
- Script phase2 tạo thêm schema catalog riêng, truyền PROFILE_CATALOG_DB_URL để test profile không dùng catalog bị test admin chỉnh sửa. Các assertion vẫn kiểm tra đủ public fields/không lộ instruction và lọc trạng thái/topic/level; không xóa level đang có FK từ học liệu.
- BR-04: chuyển thêm kiểm tra khóa tài khoản, số lượt, opening, busy, trao đổi thành công, assistant source/latest và đọc/khóa session/snapshot sang PracticeRepository. Session là record có kiểu. Phần SQL request/attempt/voice/feedback vẫn còn trong PracticeService; BR-04 chưa đóng.
- BR-05–BR-06 chưa đóng; chưa tách coordinator và service khi phần persistence còn chưa hoàn tất.
- Đã có [baseline admission hai JVM](admission-process-baseline.md), không thay khóa. BR-13 còn thiếu phép đo hai ứng dụng đầy đủ và các ca lỗi/tải mục tiêu.
- Một lượt lộ accessor session cũ còn sót, đã sửa và chạy clean verify thay vì dựa vào class có sẵn. Kết quả clean được bổ sung khi tiến trình kết thúc.

### Kết quả clean suite

Chạy `MAVEN_ARGS='-o clean'` rồi `scripts/phase2/test-mysql.ps1`: **BUILD SUCCESS**, 147 test, 0 failure/error, 52 skipped do các bộ MySQL giai đoạn khác/Azure/Mailpit có điều kiện riêng. ProfileCatalogMysqlTest: 8/8 đạt, bao gồm upgrade V16 → V33 và migrate lặp lại. PracticeMysqlTest giữ 47 ca; admission hai JVM đạt. Log: `.runtime/phase2/backend-refactor-clean.log`.

Lượt chạy độc lập `.runtime/phase2/backend-refactor-helpers.log` kiểm tra helper account/scenario vừa chuyển sau cùng bằng hai ca registration/quota và toàn bộ profile/upgrade: **BUILD SUCCESS**, không lỗi. Những lần test lỗi trước đó được giữ như lịch sử debug, không coi là trạng thái hiện hành của bộ upgrade.

BR-04 còn mở cho request/attempt/voice/feedback; BR-05–BR-06 chưa hoàn tất. BR-13 mới có baseline qua hai process và còn mở theo các giới hạn trong báo cáo admission. Không đổi cơ chế khóa, không gọi provider thật, không commit/push. MySQL portable do tác vụ khởi động được dừng sạch sau lượt helper; schema test giữ lại theo script.

## Nghiệm thu BR-04

Phần request/attempt/voice/feedback nêu còn mở ở đợt trước đã được chuyển hết khỏi PracticeService. Lượt cuối `.runtime/br04/final-mysql.log`: clean verify + script phase2 thành công, 148 test, 0 failure/error, 52 skipped theo điều kiện. PracticeMysqlTest có 47 ca, 0 lỗi và 7 skipped cho provider tùy chọn. Không gọi provider thật, không đổi migration/dependency/API hoặc cơ chế admission. BR-05–BR-06 và BR-13 vẫn mở. Xem báo cáo BR-04 cho phương thức và điều kiện transaction/khóa.

## Nghiệm thu BR-05

Đã tách AiRequestCoordinator độc lập module nghiệp vụ; vòng đời request/attempt/lease/quota/usage dùng chung và completion có fencing, callback riêng năm task. Guard invoke ngăn provider chạy trong transaction. Admission giữ nguyên; Azure không đổi. ADR 0019 ghi hợp đồng callback và retry đặc thù.

Lượt cuối `.runtime/br05/final-mysql.log`: clean verify + phase2 MySQL BUILD SUCCESS, 154 test, 0 failure/error, 52 skipped. PracticeMysqlTest: 49 ca, 0 lỗi, 7 skipped; AiRequestCoordinatorTest: 4/4 đạt. Hai ca MySQL mới xác minh token/latency/trạng thái cho đủ năm task và lease hết hạn/late completion/retry limit. BR-05 đóng; BR-06 và BR-13 tiếp tục mở. Không commit/push, thay schema hoặc gọi provider thật. MySQL portable do tác vụ khởi động được dừng sạch sau kiểm thử.

## BR-06 — Bước đầu, chưa nghiệm thu

Đã tách FeedbackValidationService để sở hữu kiểm tra output và đối chiếu từ vựng qua FeedbackAnalysis/FeedbackVocabulary hiện có; thêm guard không chạy phân tích trong transaction. PracticeService gọi validation service trước completion transaction. Không có chiều phụ thuộc ngược về PracticeService.

BR-06 **vẫn mở**: FeedbackController chưa chuyển sang FeedbackService, voice/hint/explanation và điều phối feedback chưa tách. Chưa có hồi quy MySQL cho bước này; log verify thường tại `.runtime/br05/br06-initial-verify.log` không thay thế nghiệm thu tích hợp. Không thay HTTP/DTO, migration hoặc cơ chế Azure.

## BR-06 — Hoàn tất sau bước đầu

Đã tách VoiceDraftService, FeedbackService, HintService, ExplanationService và chuyển controller; giữ FeedbackValidationService và các validator hiện có. PracticeSessionService sở hữu lifecycle/khóa/20 lượt; PracticeService chỉ chuyển tiếp tương thích caller. Không có service dependency cycle. Prompt feedback thuộc FeedbackService.

Lượt cuối `.runtime/br06/final-mysql.log`: clean verify + phase2 MySQL BUILD SUCCESS, 154 test, không lỗi, 52 skipped; PracticeMysqlTest 49 ca, không lỗi, 7 skipped theo điều kiện. BR-06 được đóng; BR-07 và BR-13 vẫn mở. Xem [bàn giao](br06-task-services.md). Không commit/push, gọi provider thật hoặc thay migration. MySQL portable dừng sạch sau kiểm thử.

## BR-07 — Bảy consumer ưu tiên đã chuyển, task còn mở

Account lifecycle/rate-limit/deletion, avatar/schedule, learning cleanup và mail đã gọi repository có tên thao tác rõ và record cụ thể; không còn SQL/JDBC/Row trong bảy consumer này. Không đổi principal bridge/payload Session. Phase2 MySQL đạt 154 test (52 skipped); bộ riêng lifecycle/FakeMail đạt 14/14, kiểm chứng token/session/mail claim/version/cleanup retry. [Chi tiết và danh mục còn lại](br07-persistence-progress.md).

BR-07 chưa đóng: các consumer admin, learning, lesson, listening, pronunciation, support và VoiceStorage vẫn cần chuyển SQL/Row; toàn backend chưa đạt điều kiện sạch biên persistence. Checklist giữ mở. Không đổi migration, gọi provider thật hoặc commit/push.

Đợt tiếp theo đã chuyển VoiceStorage, ConversationPronunciation và projection Suggestion/PriorAnswer của LearningStore/LearningService; clean phase2 MySQL đạt 154 test, 0 lỗi, 52 skipped (`.runtime/br07b/mysql.log`). BR-07 vẫn mở cho 10 consumer còn lại được liệt kê trong báo cáo BR-07. Không đổi principal bridge/payload Session, không gọi provider thật.

Đợt projection tiếp theo đã chuyển bảy consumer: AdminAnnouncementService, LearningPlanService, NotebookService, ProgressService, RecommendationService, LessonMaterialsService và SupportService. Clean verify + phase2 MySQL mã cuối thành công, 154 test, 0 lỗi, 52 skipped (`.runtime/br07c/final-mysql.log`). BR-07 còn mở cho ba consumer MaterialAdminService, ListeningAttempts, ListeningPublication. Không coi SQL advisory lock của AiAdmissionService là SQL nghiệp vụ cần thay trong task này. Chi tiết trong báo cáo BR-07.

## BR-07 — Hoàn tất sau đợt cuối

MaterialAdminService và hai service listening đã dùng record cụ thể; Map HTTP được dựng tại service, không đi qua biên persistence. Rà cả accessor Row qua `var` phát hiện và chuyển thêm PronunciationService/PronunciationWorker sang SubmittedAttempt/Candidate. Rà 52 file service/job và public signature repository không còn SQL nghiệp vụ/JDBC/Row/Map DB; chỉ giữ advisory lock hạ tầng AiAdmissionService theo ngoại lệ BR-03/BR-13.

Mã cuối: `.runtime/br07d/final-mysql.log` clean verify + phase2 MySQL **154 test, 0 lỗi, 52 skipped**; `.runtime/br07d/final-lifecycle.log` **14/14 đạt**. G4 riêng `.runtime/br07d/listening.log` **5/5 đạt**, G5 `.runtime/br07d/final-pronunciation.log` **5/5 đạt**, không skip; provider/SMTP giả lập. Xác minh nullable/UTC/microsecond publication fencing, idempotency/claim/retry/late result/cleanup/quota cùng lifecycle/token/session/mail/deletion. Chi tiết fixture G5 và bằng chứng tại [BR-07](br07-persistence-progress.md).

BR-07 đóng; BR-08–BR-15 giữ mở. Không thay migration/dependency, principal bridge, payload Session hoặc cơ chế admission; không gọi provider thật, commit/push.

## BR-08 — Hoàn tất quyền sở hữu thẻ và lượt ôn

ReviewRepository là nơi duy nhất ghi/xóa review_items/review_attempts; ReviewService và SpacedReviewSchedule sở hữu quy tắc dùng chung. LearningService/NotebookService giữ hai adapter với DTO cũ. Các nguồn suggestion và language item dùng Snapshot có kiểu, giữ provenance/IPA/meaning verification; cleanup đi qua module review. Replay chéo API chuẩn hóa fingerprint, chỉ nhận legacy không fingerprint khi mode FLASHCARD/result trùng; giữ QUICK_QUIZ lịch sử và không tự áp lịch mới lên FLASHCARD.

Clean verify + phase2 MySQL `.runtime/br08/mysql.log` đạt **155 test, 0 lỗi, 52 skipped**. G4 **5/5**, G5 **5/5**, lifecycle/FakeMail **14/14** đều đạt trên schema riêng; các bộ này được chạy riêng, không suy ra từ skipped. Rà 54 file service/job và mọi tham chiếu hai bảng xác nhận DML chỉ thuộc review. [Báo cáo BR-08](br08-review-ownership.md) và [ADR 0020](../../../decisions/0020-review-data-ownership.md) ghi hành vi, phạm vi và bằng chứng. BR-08 đóng; BR-09 trở đi tiếp tục mở. Không đổi migration/dependency, Session/principal bridge hoặc admission; không gọi provider thật, commit/push.


## BR-09 — Hoàn tất

ConversationHistoryService/Repository sở hữu lịch sử và xóa buổi; LearningStatisticsService/Repository chỉ đọc tổng hợp. LearningService giữ adapter DTO và điều phối xóa toàn bộ, LearningStore chỉ còn khóa owner/xóa lộ trình. clearLocked bắt buộc transaction caller; thứ tự khóa owner/session không đổi. Clean phase2 MySQL đạt 156 test, 0 lỗi, 52 skipped; lifecycle/FakeMail đạt 14/14. Đã đối chiếu pagination/tie-break, trao đổi thành công, timezone, giữ thẻ, cleanup toàn bộ và late AI. [BR-09](br09-history-statistics.md) ghi ca kiểm thử và log. BR-10 trở đi tiếp tục mở.


## BR-10 — Hoàn tất kiểm kê cấu hình

Đã lập ma trận controller/route/bean/Optional/provider cho bootstrap, g1–g6 và production, phân biệt thuộc tính Maven run với default profile của JAR và giữ ngoại lệ P0 có guard. ADR 0021 đề xuất typed preset, dependency validator, tương thích lệnh cũ và provider tắt mặc định. Kiểm thử context fixture tám profile cùng MVC security/bootstrap đạt 7/7, không skip; log .runtime/br10/final-contexts.log. Không thay runtime, không coi context controller fixture là full application/schema hoặc production smoke. [Bằng chứng BR-10](br10-profile-matrix.md). BR-11 trở đi vẫn mở.


## BR-11 — Hoàn tất cấu hình tập trung

FeatureProperties/FeatureSet và FeatureEnabled thay điều kiện stage rải trong nghiệp vụ; chỉ config còn bridge/guard P0. Security chặn feature chưa bật trước matcher rộng và denyAll route đã bỏ, giữ role/owner/CSRF. Foundation cleanup chuyển sang service; dependency luôn có trong FULL là bắt buộc, Optional còn lại theo preset và có guard ở cleanup. Capability metadata và voice/mail/review dùng cùng FeatureSet.

Clean MySQL 163 test, 0 lỗi, 52 skipped; context/security 12/12; G1 14/14, G2 3/3, G3 2/2, G4 5/5, G5 5/5. JAR default selection đã smoke bootstrap với guard, health UP và business 401. [BR-11](br11-feature-configuration.md) ghi giới hạn fixture, lỗi đã xử lý và từng lệnh process còn chờ. Không suy ra mọi startup command đã chạy; không gọi provider thật hoặc thêm migration/dependency. BR-12 trở đi giữ mở.

## BR-12 — Hoàn tất chia kiểm thử theo nghiệp vụ

Đã chuyển nguyên 51 ca từ PracticeMysqlTest sang 18 lớp trong module sở hữu, dùng FullSystemMysqlFixture và fixture BR-01. PracticeMysqlTest chỉ còn bảy ca hội thoại. Helper riêng nằm tại nhóm tương ứng, fixture cha không có @Test; manifest lưu method/class/guard/SHA-256 để đối chiếu từng ca. Selector 14 nhóm và script test-module-mysql hỗ trợ chạy riêng/gộp với seed ngẫu nhiên, schema độc lập và kiểm tra report mới.

14 nhóm chạy riêng đều đạt; chạy gộp seed 20261129 đạt 51 ca, 7 skip; clean verify seed 20261130 đạt 163 ca, 0 failure/error, 52 skip. Ba lượt có cùng đủ 51 cặp method/class và trạng thái skip; hash toàn bộ method/annotation không đổi. Bảy ca tùy chọn chưa bật guard giữ nguyên, không tính là bằng chứng đường chạy provider/Mailpit đã được nghiệm thu lại. [Báo cáo BR-12](br12-module-tests.md) ghi bảng từng nhóm, môi trường, seed và log. BR-12 đóng; BR-13 trở đi vẫn mở, không thay cơ chế khóa admission.

## BR-13 — Hoàn tất đo và đánh giá admission

JFR admission mặc định tắt ghi riêng chờ monitor/connection/GET_LOCK, giữ khóa, tổng reservation và outcome, không có nội dung/định danh. Giữ monitor theo instance, GET_LOCK timeout 2 giây và transaction READ_COMMITTED qua commit trước release. Harness test-only dựng hai Spring Boot JVM/Tomcat/pool riêng trên cùng schema, 12 owner/16 session, provider fake ngoài transaction; storage fixture được cô lập theo schema. Không đóng gói control driver vào JAR.

Bốn lượt độc lập đo 768 reservation baseline: P95 mỗi lượt cấu hình 23,166–71,512 ms, đạt ngưỡng đề xuất ≤500 ms; throughput burst fake ≥1 tác vụ/s, pool pending=0, peak active tối đa 5/10. Các ca global/user RPM, concurrency, total-attempt-limit qua hai app, GET_LOCK timeout, rollback và kill giữa claim đều đạt. Pool pressure tái hiện CannotCreateTransactionException khi chín connection khác bị giữ; khóa vẫn được nhả, app kia nhận tác vụ. Đây là giới hạn cần giữ trong quyết định BR-14, không phải bằng chứng pool 10 an toàn dưới mọi tải.

Clean verify production cuối: 164 ca được phát hiện, 111 chạy, 53 skip, 0 lỗi; thêm một skip harness có guard riêng. Verify riêng fixture cuối đạt 4/4, không skip. [Báo cáo](br13-admission-measurements.md), [số liệu](br13-admission-results.json), [workload đặt trước](br13-workload.md) và [ADR 0022](../../../decisions/0022-admission-lock-evaluation.md) ghi cấu hình, cỡ mẫu, giới hạn và đề xuất giữ khóa trong phạm vi demo đã đo. BR-13 đóng; BR-14/BR-15 giữ mở. Không thay quota mặc định, thuật toán khóa, dependency/schema/API hoặc gọi provider thật; không suy ra throughput duy trì vượt RPM, production đa host, network partition hoặc soak đã nghiệm thu.

## BR-14 — Hoàn tất admission dùng connection transaction chung

Giữ GET_LOCK theo schema và monitor mỗi app, chuyển named lock sang connection đã bind của transaction READ_COMMITTED. afterCompletion nhả sau commit/rollback, trước pool cleanup. Guard chặn nested transaction/binding datasource sai. HMAC thuần create/text/hint/explanation/feedback/upload WAV được chuẩn bị trước reserve; owner → session, version/replay, snapshot, quota/claim giữ nguyên tử. Provider vẫn ngoài transaction; không đổi quota mặc định hoặc giảm pool triển khai xuống một connection.

Hai lượt mã cuối lặp workload BR-13 đo 384 reservation: P95 24,746–50,953 ms, đạt mục tiêu 500 ms, không lỗi baseline/pool pending. Pool peak tuần tự 1/10 (trước 2/10), tối đa ba connection khi bốn client (trước năm). Ca giữ chín connection nay SUCCESS, đúng chỉ một slot cho transaction/named lock; giữ đủ mười trả ADMISSION_UNAVAILABLE 503 rồi phục hồi. Global/user RPM, concurrency, total cap, timeout, rollback cùng owner/session và crash qua hai app đều đạt; không tuyên bố throughput/độ trễ mọi cấu hình đều tăng.

Unit admission 10/10, preparation 2/2; mỗi verify benchmark cuối 11/11. Clean verify `.runtime/br14/full.log` đạt 173 ca, 120 chạy/53 skip, 0 lỗi; đối chiếu đủ từng method/class/guard của 51 ca BR-12, không đổi trạng thái skip. [Báo cáo](br14-admission.md), [số liệu](br14-admission-results.json) và [ADR 0023](../../../decisions/0023-admission-transaction-connection.md) chốt phương án/giới hạn và các ngưỡng đánh giá lại. BR-14 đóng, BR-15 giữ mở. Không thêm migration/dependency hoặc thay Session/principal/DTO; phân loại lỗi pool 503 đã đồng bộ API. Không gọi provider thật, commit/push/triển khai.

## BR-15 — Hoàn tất hồi quy và bàn giao

Clean verify đạt 173 ca (120 chạy, 53 skip), không lỗi. Các bộ MySQL riêng lifecycle/FakeMail 14/14, catalog 3/3, materials 2/2, listening 5/5, pronunciation 5/5 đều đạt. Đối chiếu đủ 51 ca BR-12, 7 skip đúng guard; không suy ra ca skip/provider thật đã chạy. Không đổi nghiệp vụ sau BR-14; benchmark hai instance vẫn theo bằng chứng BR-14.

[Bàn giao](br15-handover.md) nối bảy vấn đề → task → bằng chứng; [import audit](br15-import-audit.json) ghi phạm vi 207 file và vòng helper static AccountService/ProfileService, không phải constructor injection cycle. Cập nhật cây backend, module ownership, ADR/API lỗi/config/test; xóa hai placeholder package-info auth/admin sai trạng thái, giữ Session/principal bridge. Compile cuối xác minh sau xóa file tài liệu package. Không thay schema/dependency/DTO/consumer frontend nên không chạy lại frontend; không nghiệm thu UI sẵn có từ task backend. Giới hạn production/provider/network/soak và startup command chưa có bằng chứng vẫn ghi rõ trong bàn giao. BR-15 đóng trong phạm vi refactor; không commit/push/triển khai.
