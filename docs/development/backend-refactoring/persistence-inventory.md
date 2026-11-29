# Danh mục SQL và Row ở service/worker — BR-03

Ngày kiểm kê: 28/11/2026. Phạm vi toàn bộ package service và job trong src/main/java/vn/englishconversation, gồm import/type Row, JdbcStore/JdbcTemplate, truy cập data() và dòng SQL. Đây là danh mục vị trí để chuyển từng luồng; số dòng khớp không phải số truy vấn. Các record/projection ở repository không thuộc danh mục vi phạm này. Tái kiểm kê sau mỗi đợt vì số dòng có thể thay đổi.

## Nơi sở hữu và hướng chuyển

| Consumer | Module sở hữu dữ liệu / đích | Cần bảo toàn |
| --- | --- | --- |
| conversation/PracticeService (đã chuyển persistence ở BR-04) | conversation/repository: session/turn/message; ai/repository: request/attempt; voice: submission; feedback: kết quả | Khóa owner rồi session, transaction ngắn, idempotency/lease; không đưa Row qua biên mới |
| auth/AccountLifecycleService | auth/repository: reset token, yêu cầu xóa; mail/repository: outbox | Một lần dùng token, mã hóa outbox, revocation và atomicity |
| auth/job/AccountDeletionWorker | auth: trạng thái job; gọi repository/module sở hữu cho dữ liệu học và storage | Retry, không báo xong khi file chưa dọn |
| learning/LearningAccountCleanup | conversation, ai, review sở hữu phần dữ liệu tương ứng | Xóa buổi giữ bản sao thẻ; xóa toàn bộ dọn đủ; kết quả muộn không tái tạo dữ liệu |
| mail/job/AccountMailWorker | mail/repository: outbox/delivery; profile: lịch/version; auth/user: trạng thái người nhận | Claim/lease/version và hạn gửi, SMTP ngoài transaction |
| profile/service | profile/repository: avatar, schedule; mail: delivery cần hủy | Ownership, FK, dọn file, lịch UTC/IANA |
| pronunciation/service, voice/service | pronunciation/repository, voice/repository; ai: attempt/request dùng chung | TTL, cleanup, trạng thái provider và owner |
| learning, listening, admin, support service | Repository module tương ứng; thẻ/lượt ôn đã thuộc review ở BR-08 | Projection có kiểu, phân trang/role/owner và atomicity hiện có |
| ai/AiAdmissionService | ai admission infrastructure, không phải SQL nghiệp vụ | GET_LOCK/RELEASE_LOCK giữ ở hạ tầng admission; BR-13 đánh giá trước khi đổi |

Không di chuyển mọi câu SQL chỉ dựa vào tên bảng: repository module chủ quản cung cấp thao tác có tên nghiệp vụ, service điều phối transaction xuyên module. Không tạo repository chung nhận SQL tùy ý để thay JdbcStore hoặc interface một implementation.

AccountRateLimiter thuộc auth (bucket/rate-limit persistence); không đưa quy tắc khóa tài khoản hoặc quota AI vào common. Các service chỉ dùng repository có kiểu, như ProfileService, không nằm trong bảng cần chuyển nếu không có SQL/Row trực tiếp. Worker không có SQL/Row trực tiếp cũng không bị coi là vi phạm chỉ vì gọi repository.

Khi tái kiểm kê, quét tất cả file Java dưới service/job với các dấu hiệu `SELECT`, `INSERT INTO`, `UPDATE`, `DELETE`, `GET_LOCK`, `RELEASE_LOCK`, `JdbcStore`, `JdbcTemplate`, `NamedParameterJdbcTemplate`, type `Row` và `.data()`. Đọc từng kết quả để phân biệt SQL, mapping và type import; không chỉ đếm số lần gọi `db` vì nhiều consumer nhận Row từ repository khác. BR-03 ghi nhận 22 consumer. Sau BR-04, PracticeService không còn SQL/Row nên đã bỏ khỏi bảng vị trí còn cần chuyển (21 consumer); BR-06 tách facade và PracticeSessionService/service tác vụ, vẫn không thêm SQL/Row trong các service mới; không coi đây là số repository cần tạo.

## Tái kiểm kê mã sau đợt cuối BR-07

| Consumer (dưới base package) | Dòng SQL/type cần rà |
| --- | --- |
| [ai/service/AiAdmissionService.java](../../../backend/src/main/java/vn/englishconversation/ai/service/AiAdmissionService.java) | 30, 38 |

Hai dòng còn lại là advisory lock hạ tầng, đã ghi ngoại lệ BR-03/BR-13, không phải SQL nghiệp vụ cần chuyển trong BR-07. MaterialAdminService, ListeningAttempts và ListeningPublication đã dùng projection cụ thể. Rà cả accessor `.text/.number/.flag` phát hiện thêm PronunciationService/PronunciationWorker nhận Row qua biến `var`; đã chuyển sang SubmittedAttempt/Candidate. Không chỉ dựa vào import hoặc type Row khi tái kiểm kê.

Log `.runtime/br07d/audit.log` rà 52 file service/job và public signature repository: không còn SQL nghiệp vụ/JDBC/Row hoặc Map đại diện hàng DB qua biên repository. Map HTTP, đáp án JSON hoặc tập hợp nghiệp vụ vẫn được giữ theo hợp đồng, không gộp với Row/Map persistence. Các mapper nhận Row chỉ dùng trong repository đã chuyển private. Trạng thái nghiệm thu cuối theo [báo cáo BR-07](evidence/br07-persistence-progress.md); các ghi chú bên dưới là lịch sử từng đợt.

## BR-07 — Tiến độ kiểm kê lại

Bảy consumer account lifecycle/rate-limit/deletion, avatar/schedule, learning cleanup và mail đã chuyển sang repository có record cụ thể. Bảng vị trí còn lại giữ các consumer cần chuyển tiếp; AiAdmissionService là ngoại lệ hạ tầng. Xem [tiến độ và bằng chứng BR-07](evidence/br07-persistence-progress.md). Task chưa hoàn tất vì các module khác vẫn còn SQL/Row; không gộp trạng thái này với nghiệm thu BR-03.

Đợt BR-07 tiếp theo chuyển VoiceStorage, ConversationPronunciation và LearningService khỏi SQL/Row. Danh mục còn lại tiếp tục mở; xem bằng chứng BR-07 trước khi đóng toàn bộ.

Đợt projection tiếp theo xử lý AdminAnnouncementService, LearningPlanService, NotebookService, ProgressService, RecommendationService, LessonMaterialsService và SupportService. Còn MaterialAdminService và hai service listening; BR-07 vẫn mở.

**Trạng thái cuối BR-07:** các consumer còn lại nêu trong lịch sử đã chuyển hết, bao gồm PronunciationService/PronunciationWorker phát hiện qua accessor Row trên biến `var`. Mã cuối qua clean verify/phase2, G4, G5 và lifecycle/FakeMail trên MySQL. BR-07 hoàn tất; SQL advisory lock hạ tầng vẫn là phạm vi BR-13. Xem báo cáo nghiệm thu liên kết phía trên để phân biệt test đã chạy và các ca tùy chọn skipped.

Sau BR-08, mọi DML thẻ/lượt ôn thuộc review/ReviewRepository; LearningStore không còn persistence thẻ và NotebookRepository đã được thay thế. ReviewService giữ quy tắc ôn/replay, LearningService/NotebookService chuyển DTO tại hai adapter HTTP. Rà biên hiện tại gồm 54 file service/job; các query đọc thẻ ở kế hoạch/gợi ý/học liệu tiếp tục ở module đọc, không ghi sang hai bảng. [Bằng chứng BR-08](evidence/br08-review-ownership.md).
