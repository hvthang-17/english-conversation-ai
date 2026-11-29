# BR-03 — Quy ước repository và projection

Ngày: 28/11/2026. Phạm vi: chốt quy ước và danh mục chuyển tiếp; không đóng BR-04/BR-07.

## Bàn giao

- [Danh mục SQL/Row](../persistence-inventory.md): kiểm kê 22 consumer trong service/job, chỉ rõ file/dòng, module sở hữu, đích chuyển và những điều kiện transaction/ownership/cleanup cần giữ. Bao gồm conversation, auth lifecycle, account deletion, learning cleanup và mail.
- [Quy ước](../../coding-conventions.md#projection-persistence-có-kiểu-br-03): record persistence ở repository; DTO HTTP ở dto; quy tắc NULL, BIGINT, DECIMAL, thời gian UTC và transaction. Giữ JdbcStore nội bộ; không đổi toàn bộ sang JPA hoặc tạo interface không cần thiết.
- Ví dụ thực `PracticeRepository.Session`: mapper ResultSet nằm trong repository, `version` là long, `startedAt`/`endedAt` là Instant (endedAt nullable). Calendar UTC được tạo cục bộ tại lần mapping. PracticeService tiếp tục dựng DTO theo hợp đồng hiện có; không thay API hoặc schema.

## Phép kiểm tra

`PracticeProjectionMysqlTest` tạo dữ liệu hư cấu trong transaction rollback trên schema phase2 riêng, áp Flyway hiện tại trước khi kiểm tra:

| Trường hợp | Mong đợi |
| --- | --- |
| version=3000000000 | Giữ đủ BIGINT, không tràn int |
| started_at=2026-11-28 01:02:03.123456 | Instant 2026-11-28T01:02:03.123456Z, giữ microsecond |
| ended_at=NULL | endedAt=null |
| ended_at=2026-11-28 02:03:04.654321 | Instant 2026-11-28T02:03:04.654321Z |
| owner không khớp | ownedSession trả Optional.empty |

Lệnh tại gốc repository: đặt `MAVEN_ARGS='-o clean'` trong process thử rồi chạy `scripts/phase2/test-mysql.ps1`. Log `.runtime/phase2/br03-mysql.log`. Chỉ ghi hoàn tất sau khi tiến trình test kết thúc thành công. Không gọi provider thật, không thay migration, không commit/push.

## Kết quả

**BR-03 hoàn tất.** Clean verify và script phase2 kết thúc BUILD SUCCESS, 148 test, 0 failure/error, 52 skipped theo điều kiện các bộ ngoài phase2/provider tùy chọn. PracticeProjectionMysqlTest chạy thật trên MySQL: 1/1 đạt, không skip. Hội thoại và profile/upgrade trong suite đều đạt. Liên kết tài liệu và diff whitespace đã kiểm tra. MySQL portable được khởi động phục vụ kiểm thử và dừng sạch sau khi hoàn tất; schema test được giữ theo script.

Các consumer trong danh mục vẫn là đầu vào chuyển đổi của BR-04/BR-07; BR-03 không xác nhận chúng đã hết SQL/Row. Không đóng BR-04, BR-05–BR-06 hoặc BR-13 trong tác vụ này.
