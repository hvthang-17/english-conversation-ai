# Kế hoạch chỉnh cấu trúc và mã nguồn backend

Ngày lập: 28/11/2026. Trạng thái: **Hoàn tất phạm vi refactor BR-00–15**; giới hạn môi trường/provider tại [bàn giao BR-15](evidence/br15-handover.md). Xem [tiến độ và bằng chứng](evidence/implementation-progress.md).

Kế hoạch kỹ thuật bổ sung cho [G1–G10](../full-system-implementation-plan.md), xử lý bảy điểm trong review backend. Không thay thế trạng thái nghiệm thu chức năng hiện có. Checklist này là nơi theo dõi công việc refactor; chỉ đánh dấu hoàn tất khi có bằng chứng kiểm tra.

## 1. Mục tiêu và giới hạn

- Sửa ánh xạ lỗi ràng buộc dữ liệu; giữ lỗi đăng ký email trùng theo hợp đồng auth.
- Tách điều phối hội thoại, persistence, âm thanh, feedback và tác vụ AI thành các thành phần có trách nhiệm rõ.
- Thống nhất nơi sở hữu dữ liệu thẻ/lượt ôn; tách lịch sử và thống kê khỏi kho dữ liệu tổng hợp.
- Làm rõ cấu hình tính năng, tổ chức test theo nghiệp vụ và đo giới hạn của khóa cấp quota.
- Giữ nguyên HTTP routes, DTO, idempotency, role/ownership, Session JDBC và dữ liệu hiện có, trừ sửa lỗi đã nêu. Nếu cần đổi hợp đồng, cập nhật API và consumer trong cùng đợt có kiểm chứng.
- Chỉ dùng provider giả lập, SMTP nội bộ và dữ liệu hư cấu trong kiểm thử. Kế hoạch không cấp quyền gọi Gemini/Azure hoặc gửi email thật.
- Không thêm dependency, đổi schema, commit, push hay triển khai mặc định. Nếu phát sinh nhu cầu schema, lập migration Flyway mới và kế hoạch upgrade trước khi thực hiện; không sửa migration đã áp dụng.

Nguồn đối chiếu: [backend](../../architecture/backend.md), [quy ước](../coding-conventions.md), [testing](../testing.md), [auth API](../../api/auth.md), [practice API](../../api/practice.md), [learning API](../../api/learning.md).

## 2. Bản đồ bảy vấn đề

| Review | Vấn đề | Task xử lý |
| --- | --- | --- |
| 1 | Handler chung báo mọi lỗi integrity thành email trùng | BR-02 |
| 2 | PracticeService nhiều trách nhiệm | BR-04, BR-05, BR-06 |
| 3 | SQL và Row/Map lan vào service | BR-03, BR-04, BR-07 |
| 4 | LearningStore/NotebookRepository chồng lấn; lịch sử/thống kê thiếu chủ sở hữu rõ | BR-08, BR-09 |
| 5 | Điều kiện profile giai đoạn rải trong nghiệp vụ | BR-10, BR-11 |
| 6 | PracticeMysqlTest gom nhiều nghiệp vụ | BR-01, BR-12 |
| 7 | Reservation dùng khóa toàn database | BR-13, BR-14 |

## 3. Thứ tự và phụ thuộc

| Đợt | Task theo thứ tự | Kết quả bàn giao |
| --- | --- | --- |
| A · Bảo vệ hành vi hiện tại | BR-00 → BR-01 → BR-02 | Baseline, fixture và sửa handler lỗi |
| B · Hội thoại và persistence | BR-03 → BR-04 → BR-05 → BR-06 → BR-07 | Repository có kiểu; service hội thoại được phân trách nhiệm |
| C · Quyền sở hữu dữ liệu học | BR-08 → BR-09 | Một nơi sở hữu thẻ; lịch sử/thống kê riêng |
| D · Cấu hình và test | BR-10 → BR-11 → BR-12 | Ma trận cấu hình rõ; test chia theo nghiệp vụ |
| E · Quota và hoàn tất | BR-13 → BR-14 → BR-15 | Bằng chứng tải, cơ chế cấp quota đã đánh giá, tài liệu và hồi quy |

BR-10 cần kiểm kê mọi bean trước khi BR-11 thay điều kiện kích hoạt. BR-13 cần BR-05 và BR-12 để đo độc lập cơ chế admission. Mỗi task là một thay đổi có thể review; nếu phạm vi vượt một buổi làm việc thì chia theo luồng nhỏ mà vẫn giữ nguyên tiêu chí đạt.

## 4. Backlog thực thi

### Đợt A — Baseline và sửa lỗi

- [x] **BR-00 · Chốt baseline và điều kiện kiểm thử** — nền tảng cho mọi task.
  - **Cách thực hiện:** ghi trạng thái working tree và phạm vi file đang sửa; lập bảng endpoint/profile/provider cần giữ. Kiểm tra JDK, Maven cache, MySQL test và script hiện có. Không hoàn nguyên thay đổi của người dùng. Chạy baseline trước sửa ứng dụng.
  - **Kiểm thử:** chạy `.\mvnw.cmd verify` tại thư mục backend; đọc script MySQL và xác minh schema đích trước khi chạy. Ghi rõ test bị skip và nguyên nhân.
  - **Điều kiện đạt:** có baseline tái lập hoặc danh sách blocker môi trường cụ thể; không coi build lỗi vì môi trường là lỗi mã nguồn. Lần review trước `-o verify` dừng vì không mở được lock trong Maven cache, chưa có kết quả test.

- [x] **BR-01 · Tách fixture và lập danh mục ca hồi quy** — phụ thuộc BR-00. Đã kiểm chứng clean suite và chạy riêng helper; xem báo cáo tiến độ và danh mục 47 ca.
  - **Cách thực hiện:** kiểm kê các test trong PracticeMysqlTest; đưa helper tài khoản, CSRF/session, seed và fake provider vào test fixture dùng chung theo nhu cầu thực. Giữ các ca kiểm tra hiện có trước khi tách lớp lớn.
  - **Kiểm thử:** chạy các ca gốc sau khi thay helper; kiểm tra chạy riêng không phụ thuộc thứ tự hoặc dữ liệu test trước.
  - **Điều kiện đạt:** danh mục đối chiếu ca cũ/mới; fixture không bật dịch vụ ngoài và không lộ secret. Các ca duplicate, retry, owner, deletion và completion muộn được giữ.

- [x] **BR-02 · Sửa ánh xạ lỗi integrity** — đã kiểm chứng riêng trong khi BR-01 còn mở; xem báo cáo tiến độ. Ưu tiên sửa đầu tiên.
  - **Cách thực hiện:** đối chiếu AccountService.register, thời điểm JPA flush/commit, UserRepository và ApiErrors. Chỉ ánh xạ vi phạm unique email đã xác định thành ACCOUNT_CONFLICT; lỗi integrity ngoài auth dùng thông báo xung đột trung tính. Không bắt mọi lỗi persistence ở auth thành email trùng.
  - **Kiểm thử:** hai request đăng ký đồng thời cùng email chuẩn hóa; một lỗi unique/FK ở nghiệp vụ khác; lỗi không dự kiến vẫn không lộ SQL/constraint/stack trace.
  - **Điều kiện đạt:** email trùng giữ hợp đồng auth; lỗi ngoài auth không mang mã/thông báo tài khoản. Test MySQL chứng minh lỗi phát sinh lúc flush/commit được xử lý đúng; cập nhật hợp đồng lỗi liên quan.

### Đợt B — Persistence và chia nhỏ điều phối

- [x] **BR-03 · Chốt quy ước repository và projection có kiểu** — phụ thuộc BR-02. Xem [bằng chứng MySQL và bàn giao](evidence/br03-persistence-contract.md).
  - **Cách thực hiện:** lập danh mục SQL/Row trong service và worker, phân loại theo nơi sở hữu dữ liệu. Quy định record persistence ở package repository của module, mapping tại repository; DTO HTTP ở dto. Giữ JdbcStore là tiện ích nội bộ, không đổi toàn bộ sang JPA.
  - **Kiểm thử:** chọn một truy vấn có nullable, thời gian UTC và số để xác minh mapping trên MySQL.
  - **Điều kiện đạt:** cập nhật quy ước bằng ví dụ từ mã thực; có danh sách consumer cần chuyển, gồm conversation, auth lifecycle, cleanup và mail. Không tạo interface chỉ có một implementation nếu chưa có nhu cầu thay thế.

- [x] **BR-04 · Đưa persistence hội thoại khỏi PracticeService** — phụ thuộc BR-03. Xem [hợp đồng khóa và bằng chứng MySQL](evidence/br04-conversation-persistence.md).
  - **Cách thực hiện:** tạo PracticeRepository và các projection cần thiết; chuyển truy vấn session, turn, message, snapshot và request theo từng nhóm. Định nghĩa rõ phương thức cần transaction/khóa; giữ thứ tự khóa, isolation và điều kiện owner/version hiện tại.
  - **Kiểm thử:** create/send/get/finish, request trùng cùng/khác nội dung, hai lượt đồng thời, truy cập chéo owner và kết quả provider về sau khi xóa buổi.
  - **Điều kiện đạt:** SQL hội thoại được chuyển khỏi service; service không nhận Row/Map của nhóm đã chuyển; snapshot/response và hành vi khóa không đổi.

- [x] **BR-05 · Tách điều phối tác vụ AI dùng chung** — phụ thuộc BR-04. Xem [bằng chứng coordinator/MySQL](evidence/br05-ai-request-coordinator.md) và ADR 0019.
  - **Cách thực hiện:** tách AiRequestCoordinator và AiAdmissionService cho reserve/claim/attempt/lease/quota/completion; giữ khóa hiện tại trước khi có kết quả BR-13. Tách callback theo loại tác vụ, tránh chuyển toàn bộ PracticeService sang một lớp lớn khác. Dùng transaction ngắn trước/sau provider.
  - **Kiểm thử:** success, timeout, quota, retry giới hạn, lease hết hạn, kết quả muộn và hai request cùng khóa chống trùng; kiểm tra transaction không hoạt động tại thời điểm fake provider được gọi.
  - **Điều kiện đạt:** CHAT, HINT, EXPLANATION, FEEDBACK và TRANSCRIPTION vẫn ghi trạng thái/usage đúng; không giữ transaction DB chờ provider; không tự gom cơ chế Azure có hợp đồng khác.

- [x] **BR-06 · Tách voice, feedback, hint và explanation** — phụ thuộc BR-05. Xem [bàn giao và hồi quy](evidence/br06-task-services.md).
  - **Cách thực hiện:** chia thành các thay đổi nhỏ: VoiceDraftService; FeedbackService; HintService/ExplanationService theo trách nhiệm. Chuyển FeedbackController sang FeedbackService; giữ FeedbackAnalysis và các bộ kiểm tra đầu ra hiện có. PracticeService còn điều phối vòng đời buổi và lượt.
  - **Kiểm thử:** upload/recover/confirm/discard, nháp hết hạn, dọn file khi lỗi; hint không tăng lượt; feedback không giữ transaction lúc phân tích; lỗi phân tích không mất transcript; explanation chỉ áp dụng câu hợp lệ.
  - **Điều kiện đạt:** controller gọi service sở hữu nghiệp vụ; không tạo vòng phụ thuộc service; HTTP/DTO và giới hạn 20 lượt giữ nguyên. Đánh giá theo trách nhiệm đã tách, không lấy số dòng làm điều kiện duy nhất.

- [x] **BR-07 · Hoàn tất chuyển SQL ngoài hội thoại về repository** — phụ thuộc BR-03 và BR-06.
  - **Cách thực hiện:** xử lý lần lượt account lifecycle/token/outbox, account deletion, avatar/schedule, learning cleanup và mail theo danh mục BR-03. Worker gọi nghiệp vụ/port có tên rõ; Row/Map không đi qua biên repository sang service/worker. Giữ quy tắc claim/version, retry và dọn file.
  - **Kiểm thử:** reset token dùng một lần, thu hồi phiên, mail claim hết hạn, lịch bị tắt trước gửi, xóa tài khoản bị gián đoạn và chạy lại. SMTP/provider dùng giả lập.
  - **Điều kiện đạt:** rà soát toàn bộ service/job không còn SQL nghiệp vụ và JdbcStore.Row/Map tại biên persistence; không thay đổi payload Session serialized hoặc principal bridge.

### Đợt C — Dữ liệu học và ranh giới module

- [x] **BR-08 · Thống nhất quyền sở hữu thẻ và lượt ôn** — phụ thuộc BR-07.
  - **Cách thực hiện:** dùng review làm module sở hữu review_items/review_attempts; chuyển persistence và quy tắc ôn dùng chung vào đây. Giữ hai adapter API learning/cards và learning/notebook, với DTO theo hợp đồng cũ. Hai nguồn suggestion/language item dùng chung lưu trữ nhưng vẫn giữ provenance, IPA và kiểm tra nghĩa tương ứng.
  - **Kiểm thử:** lưu từ hai nguồn; tự đánh dấu FLASHCARD; SPACED_REVIEW đủ/chưa đến hạn; cùng clientRequestId qua hai API; truy cập chéo owner; nguồn bị xóa vẫn giữ bản sao; xóa thẻ dọn lượt ôn.
  - **Điều kiện đạt:** mọi đường ghi thẻ/lượt ôn đi qua module review; giữ dữ liệu QUICK_QUIZ lịch sử; không áp quy tắc lịch mới lên FLASHCARD cũ một cách ngầm định. Xác minh cả payload mới và hàng legacy thiếu fingerprint.

- [x] **BR-09 · Tách lịch sử, thống kê và điều phối xóa dữ liệu** — phụ thuộc BR-08.
  - **Cách thực hiện:** lịch sử và xóa buổi thuộc conversation; statistics sở hữu truy vấn tổng hợp; learning giữ vai trò điều phối xóa toàn bộ dữ liệu học và các tính năng học khác. Xóa LearningStore hoặc thu hẹp đúng phần còn thuộc learning. Không để statistics ghi ngược dữ liệu hội thoại.
  - **Kiểm thử:** phân trang/thứ tự lịch sử; buổi hoàn thành phải có trao đổi thành công theo hợp đồng; timezone thống kê; xóa buổi giữ thẻ; xóa toàn bộ dọn thẻ/lộ trình/tiến độ và dữ liệu nghe/phát âm; AI trả muộn không tái tạo dữ liệu.
  - **Điều kiện đạt:** mapping bảng → module sở hữu được cập nhật; response learning/history và learning/stats tương thích; quy trình xóa và khóa owner giữ nguyên.

### Đợt D — Cấu hình và tổ chức test

- [x] **BR-10 · Lập ma trận profile và đề xuất cấu hình tính năng** — phụ thuộc BR-09.
  - **Cách thực hiện:** kiểm kê bootstrap, g1–g6, production và các cách khởi chạy Maven/JAR. Liệt kê bean/endpoint/provider, Optional dependency và controller thay thế. Đề xuất thuộc tính tính năng typed, giá trị mặc định và tổ hợp bị cấm; ghi ADR trước thay đổi kiến trúc cấu hình đáng kể.
  - **Kiểm thử:** dựng các context đại diện bằng fixture; đối chiếu ma trận với controller và SecurityConfig, gồm denyAll của route chưa bật.
  - **Điều kiện đạt:** có phương án tương thích các lệnh giai đoạn đang dùng, phân biệt Maven run profile với spring.profiles.default; không tự mở tính năng hoặc dịch vụ ngoài khi bỏ profile.

- [x] **BR-11 · Áp dụng cấu hình tập trung theo ma trận** — phụ thuộc BR-10.
  - **Cách thực hiện:** đưa điều kiện kích hoạt vào configuration, dùng property rõ nghĩa cho tính năng; chuyển kiểm tra environment.matchesProfiles khỏi nghiệp vụ. Giữ adapter profile giai đoạn khi cần; chuyển Foundation controller sang điều phối service nếu còn dùng. Cập nhật README, cấu hình mẫu và script liên quan.
  - **Kiểm thử:** context không duplicate/missing bean; bootstrap chỉ health theo hợp đồng; từng giai đoạn giữ endpoint; tổ hợp không hợp lệ fail fast; thiếu key khi provider tắt không gây gọi ngoài; quyền/CSRF không suy giảm.
  - **Điều kiện đạt:** không còn biểu thức profile giai đoạn rải ở service/repository; Optional còn lại có lý do tính năng rõ; các lệnh đã công bố được kiểm chứng hoặc ghi chờ.

- [x] **BR-12 · Chia test tích hợp theo nghiệp vụ** — phụ thuộc BR-01 và BR-11. Bằng chứng: [BR-12](evidence/br12-module-tests.md), manifest từng ca/guard và ba lượt đối chiếu riêng/gộp/clean verify.
  - **Cách thực hiện:** chuyển ca của PracticeMysqlTest sang nhóm conversation, voice, feedback, review, learning plan, progress, support, admin, profile và reminder tương ứng. Dùng fixture chung BR-01; thống nhất package test với module mới; cập nhật test selector trong script/tài liệu.
  - **Kiểm thử:** chạy riêng từng nhóm rồi chạy tập tích hợp; đối chiếu danh mục BR-01, điều kiện môi trường và số ca thực chạy/skip; không chỉ so tổng số test.
  - **Điều kiện đạt:** không mất ca hồi quy, không phụ thuộc thứ tự; PracticeMysqlTest chỉ còn nghiệp vụ hội thoại; ca mail/Azure vẫn bị chặn bởi điều kiện riêng phù hợp.

### Đợt E — Admission/quota và nghiệm thu

- [x] **BR-13 · Đo và đánh giá khóa admission** — phụ thuộc BR-05 và BR-12. Bằng chứng: [baseline hai app và ca lỗi](evidence/br13-admission-measurements.md), [số liệu](evidence/br13-admission-results.json), [ADR 0022](../../decisions/0022-admission-lock-evaluation.md). Không thay thuật toán khóa; BR-14/BR-15 còn mở.
  - **Cách thực hiện:** thêm phép đo tại biên admission bằng công cụ hiện có; fake provider có độ trễ kiểm soát. Đo một và hai instance chung schema, nhiều owner/session; thu thời gian chờ/giữ khóa, reservation P50/P95, throughput, lỗi admission và mức dùng connection pool. Không log transcript/secret.
  - **Kiểm thử:** tải tuần tự và đồng thời, hết quota, GET_LOCK timeout, rollback, instance dừng giữa claim; xác nhận RPM/concurrency/total-attempt-limit không bị vượt và khóa được giải phóng.
  - **Điều kiện đạt:** có báo cáo cấu hình, cỡ mẫu, số liệu baseline và quyết định cụ thể. Đề xuất trước ngưỡng tải mục tiêu dựa trên quy mô triển khai; không tự đặt số cải thiện khi chưa đo. ADR phân tích cả nguy cơ một connection giữ advisory lock và connection khác chạy transaction.

- [x] **BR-14 · Thu hẹp admission hoặc giữ khóa có căn cứ** — phụ thuộc BR-13. [Bằng chứng so sánh](evidence/br14-admission.md), [số liệu](evidence/br14-admission-results.json), [ADR 0023](../../decisions/0023-admission-transaction-connection.md): giữ GET_LOCK, cùng connection transaction, HMAC thuần trước reserve; BR-15 còn mở.
  - **Cách thực hiện:** trước tiên đưa công việc không cần tính nguyên tử ra khỏi vùng khóa khi vẫn bảo đảm snapshot/idempotency; dùng khóa owner/session cho trạng thái cục bộ, giữ cơ chế nguyên tử liên instance cho quota toàn hệ thống. Không thay GET_LOCK bằng khóa JVM. Nếu baseline đạt tải mục tiêu và chưa có phương án tốt hơn an toàn, ghi rõ quyết định giữ khóa với phạm vi ngắn, giới hạn vận hành và điều kiện đánh giá lại.
  - **Kiểm thử:** lặp cùng workload BR-13; quota không vượt dưới hai instance; commit/rollback và crash không làm mất quyền nhận tác vụ; pool không cạn vì mẫu giữ hai connection; so sánh độ trễ/lỗi trước-sau.
  - **Điều kiện đạt:** hoàn tất tách trách nhiệm admission và giảm vùng khóa hoặc có ADR quyết định giữ kèm bằng chứng đạt tải mục tiêu. Không tuyên bố đã bỏ nút thắt nếu chỉ đổi tên lớp. Nếu không đạt tải mục tiêu, task tiếp tục mở và bổ sung phương án tối ưu/migration có kiểm thử.

- [x] **BR-15 · Hồi quy tổng thể và đồng bộ bàn giao** — phụ thuộc BR-02 đến BR-14.
  - **Cách thực hiện:** cập nhật cây backend, module ownership, ADR, API lỗi, cấu hình và hướng dẫn test theo mã cuối. Rà dependency giữa module bằng import; loại placeholder package chỉ khi trách nhiệm đã được triển khai/chuyển và không liên quan Session serialized. Ghi báo cáo bảy vấn đề → task → bằng chứng.
  - **Kiểm thử:** Maven verify, các bộ MySQL phù hợp auth/profile/catalog/conversation/review/admin và upgrade nếu có migration; smoke bằng provider giả lập cho CHAT/VOICE/feedback/ôn/xóa dữ liệu. Nếu DTO hoặc consumer đổi, chạy kiểm tra frontend theo manifest.
  - **Điều kiện đạt:** mọi task bắt buộc có bằng chứng đạt; phần chờ ghi rõ điều kiện và không được đánh dấu hoàn tất. Không có thay đổi API/schema ngoài danh mục đã ghi nhận; không còn vòng phụ thuộc service mới.

## 5. Hình dạng mã nguồn mục tiêu

Đây là hướng phân trách nhiệm, chưa phải cây đã triển khai. Tên lớp được điều chỉnh theo mã thực khi làm task.

```text
vn.englishconversation/
  conversation/  controller, dto, service, repository
                 PracticeService, VoiceDraftService, HintService, ExplanationService
  feedback/      controller, dto, service, repository
                 FeedbackService, FeedbackAnalysis
  ai/            config, provider, service, repository
                 AiRequestCoordinator, AiAdmissionService
  review/        service, repository, model
                 chủ sở hữu thẻ và lượt ôn; adapter HTTP cũ được giữ
  statistics/    service, repository
                 truy vấn thống kê; adapter HTTP cũ được giữ
  learning/      controller, dto, service, repository
                 lộ trình, tiến độ, đề xuất và điều phối xóa dữ liệu học
  auth/          controller, dto, service, repository, security, job
  voice/         dto, service; kiểm tra/lưu/dọn audio dùng chung
  config/        cấu hình và điều kiện kích hoạt tập trung
  common/        hợp đồng lỗi và tiện ích thực sự dùng chung
```

Không buộc mọi module có đủ tất cả thư mục. Migration Java giữ dưới `db.migration` theo cơ chế Flyway; auth.AccountPrincipal cũ giữ để đọc Session JDBC theo hướng dẫn kiến trúc.

## 6. Kiểm tra và ghi bằng chứng

Lệnh đã được tài liệu/manifest công bố; xác minh môi trường và đọc script trước khi chạy:

```powershell
# Tại backend
.\mvnw.cmd verify

# Tại gốc repository, kiểm tra cấu hình/schema test trước khi thực thi
.\scripts\phase2\test-mysql.ps1
```

Script MySQL giai đoạn 2 không mặc nhiên bao phủ mọi bộ G3–G10; kiểm kê biến kích hoạt/selector của từng bộ trong BR-00 và BR-12. Không dùng kết quả bootstrap hoặc test bị skip để đóng ca MySQL.

Mỗi task ghi: mã task, file thay đổi, lệnh và môi trường, ca chạy/skip, kết quả, báo cáo/log đã lọc, phần chưa xác minh. Review code và kiểm tra import đủ cho việc chuyển file thuần túy; test mới tập trung vào hành vi, transaction, cạnh tranh, phân quyền và lỗi có rủi ro.

## 7. Rủi ro cần bảo toàn qua từng đợt

| Rủi ro | Cách kiểm soát |
| --- | --- |
| Mất transaction khi chuyển method hoặc gọi nội bộ qua proxy | Kiểm tra điểm vào transaction, lock order và ca rollback/cạnh tranh; không chỉ chuyển annotation |
| Gọi provider trong transaction sau khi tách service | Fake provider kiểm tra transaction; tách reserve/call/complete |
| Bỏ sót endpoint cũ hoặc payload legacy | Danh mục hợp đồng và test hai adapter; giữ principal bridge và dữ liệu cũ |
| Xóa dữ liệu khi provider đang chạy | Hoàn tất muộn phải khóa/kiểm tra lại và không tái tạo session/message; dọn file có retry |
| Refactor chồng lên working tree hiện có | Thay đổi nhỏ theo task, review diff phạm vi; không reset hoặc ghi đè thay đổi chưa commit |
| Đổi profile vô tình mở chức năng hoặc gọi dịch vụ thật | Ma trận bean/route, cấu hình mặc định tắt provider, fixture và denyAll regression |
| Thu hẹp khóa làm vượt quota liên instance | Đo và kiểm thử nguyên tử trên MySQL thật trước thay cơ chế admission |

Rollback theo từng đợt nhỏ bằng thay đổi mã được review; không tự rollback dữ liệu. Nếu phát sinh schema mới hoặc thay định dạng Session, phải có phương án tương thích trước triển khai.
