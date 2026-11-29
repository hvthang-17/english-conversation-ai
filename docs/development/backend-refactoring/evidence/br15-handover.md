# BR-15 — Hồi quy tổng thể và bàn giao

**BR-15 hoàn tất trong phạm vi refactor backend**. Các giới hạn nghiệm thu môi trường ngoài được ghi riêng bên dưới. Bằng chứng tại `.runtime/br15`.

## Bảy vấn đề → task → bằng chứng

| Vấn đề | Task | Báo cáo |
| --- | --- | --- |
| Ánh xạ integrity sai | BR-02 | [Tiến độ](implementation-progress.md) |
| Điều phối hội thoại quá lớn | BR-04–06 | [Persistence](br04-conversation-persistence.md), [coordinator](br05-ai-request-coordinator.md), [service](br06-task-services.md) |
| SQL/Row ngoài repository | BR-03/04/07 | [Quy ước](br03-persistence-contract.md), [rà persistence](br07-persistence-progress.md) |
| Thẻ/lượt ôn và lịch sử/thống kê chồng lấn | BR-08/09 | [Review](br08-review-ownership.md), [history/stats](br09-history-statistics.md) |
| Profile rải trong nghiệp vụ | BR-10/11 | [Ma trận](br10-profile-matrix.md), [cấu hình](br11-feature-configuration.md) |
| Test tích hợp gom một lớp | BR-01/12 | [Manifest](br12-regression-manifest.json), [chia module](br12-module-tests.md) |
| Admission toàn schema/hai connection | BR-13/14 | [Đo baseline](br13-admission-measurements.md), [một connection](br14-admission.md), [ADR 0023](../../../decisions/0023-admission-transaction-connection.md) |

## Rà dependency

Rà 207 file Java bằng explicit import: [kết quả máy đọc](br15-import-audit.json). Đây là đồ thị phụ thuộc mã, không đồng nghĩa dependency injection. Các vòng giữa module do DTO/repository/coordinator có thể tồn tại; không tuyên bố kiến trúc module hoàn toàn acyclic. Explicit import chưa bao phủ wildcard hoặc tên fully qualified; startup context và constructor cần được đối chiếu riêng.

Vòng class import phát hiện AccountService → ProfileService → AccountService: AccountService inject ProfileService; ProfileService chỉ gọi static AccountService.valid, không inject ngược. Đây là coupling helper còn lại, không phải vòng service bean mới. Không đổi principal bridge hoặc Session serialized chỉ để xóa vòng import này. Các full application context là bằng chứng bổ sung về wiring runtime, không chứng minh mọi tổ hợp production đã chạy.

## Chủ sở hữu hiện tại

- conversation: practice_sessions, conversation_turns/messages, snapshot, lịch sử/xóa buổi; ai: request/attempt và quota/lifecycle dùng chung.
- review: review_items/review_attempts và quy tắc lịch/replay; learning: adapter API cũ, lộ trình/tiến độ/đề xuất và điều phối xóa toàn bộ.
- statistics: truy vấn tổng hợp chỉ đọc; feedback: phân tích/kết quả/validator; voice: nháp, file tạm và cleanup.
- auth/user/profile/mail: tài khoản/phiên/token/deletion, hồ sơ/avatar/lịch và outbox/claim theo repository; admin và các module học liệu sở hữu kho dữ liệu nghiệp vụ tương ứng.

Cây backend README đã cập nhật repository/service mới. API practice ghi ADMISSION_BUSY/ADMISSION_UNAVAILABLE và giữ key cũ khi retry sau 503; ADR 0023 cập nhật mô hình hai connection lịch sử của ADR 0022. FeatureSet/ma trận preset giữ theo BR-11. Không có migration/dependency mới trong BR-15; schema cuối V33, không thay principal bridge hoặc DTO.

## Phần chưa nghiệm thu

Provider thật, SMTP ngoài, Azure live, production nhiều host/network partition/soak và các lệnh startup còn chờ trong BR-11 vẫn cần điều kiện riêng; không được suy ra từ fixture hoặc skip. Frontend working tree có thay đổi sẵn có của người dùng, không thuộc phạm vi sửa backend đợt này. Kết quả từng bộ test và trạng thái BR-15 sẽ cập nhật sau khi chạy xong.

## Kết quả hồi quy cuối

| Lệnh script phase2 | Ca phát hiện | Chạy | Skip | Kết quả |
| --- | ---: | ---: | ---: | --- |
| test-mysql.ps1 với MAVEN_ARGS=-o clean (Maven verify) | 173 | 120 | 53 | BUILD SUCCESS |
| test-account-lifecycle.ps1 | 14 | 14 | 0 | BUILD SUCCESS |
| test-catalog-stage.ps1 | 3 | 3 | 0 | BUILD SUCCESS |
| test-materials.ps1 | 2 | 2 | 0 | BUILD SUCCESS |
| test-listening.ps1 | 5 | 5 | 0 | BUILD SUCCESS |
| test-pronunciation.ps1 | 5 | 5 | 0 | BUILD SUCCESS |

Mỗi bộ dùng schema/user riêng trên MySQL portable 8.4; không reset database sản phẩm. Java 21, Maven wrapper/cache offline; provider và mail giả lập, không gọi Gemini/Azure/SMTP ngoài. Logs có cùng tên script dưới .runtime/br15. Full suite có auth/profile/catalog/upgrade V16→V33, conversation/voice/feedback/review/admin và cleanup. Các ca smoke nghiệp vụ dùng fixture gọi service/HTTP hiện có, không phải bằng chứng chất lượng mô hình hoặc trình duyệt end-to-end. Không cộng các bộ trùng phạm vi thành số ca duy nhất.

Đối chiếu 51 ca BR-12 trên report full trước khi các bộ selector ghi report mới; guard riêng vẫn được giữ. Bằng chứng admission hai app/quota/pool/rollback/crash mã cuối tại BR-14 vẫn áp dụng vì BR-15 không sửa nghiệp vụ. Không có thay đổi DTO/consumer frontend trong BR-15; không chạy lại frontend và không nghiệm thu các thay đổi UI sẵn có của người dùng từ tác vụ backend này.

Đã xóa hai package-info placeholder auth/admin mô tả sai rằng chưa có chức năng. Chỉ xóa file tài liệu package, không xóa package/class; auth.AccountPrincipal bridge và auth.security.AccountPrincipal serialized được giữ nguyên. Các package-info còn lại mô tả trách nhiệm thực, không xóa chỉ vì số lượng. Chỉnh liên kết UI thiếu đích trong testing.md thành ghi chú tài liệu cũ chưa có trong checkout; không tạo bằng chứng UI giả. Cây mã nguồn và API lỗi/config/test đã đồng bộ với mã cuối; không có schema/API ngoài danh mục BR-02–14 được tự thêm.

Mọi BR-00–14 được đóng kèm báo cáo lịch sử/bằng chứng riêng; báo cáo này chốt BR-15 cho phạm vi refactor, không nâng trạng thái các điều kiện vận hành/provider ngoài chưa đo. Vòng import helper static nêu trên được giữ và công khai, không có constructor injection cycle mới; full contexts khởi tạo thành công. Không commit/push/triển khai.
