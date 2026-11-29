# Baseline admission qua hai JVM

Ngày 28/11/2026. Đây là probe lịch sử trước đợt BR-13. Phép đo hai Spring Boot app/pool, quota và lỗi đã được bổ sung tại [báo cáo BR-13](br13-admission-measurements.md), kèm [ADR 0022](../../../decisions/0022-admission-lock-evaluation.md). Không thay đổi cơ chế khóa admission; trạng thái nghiệm thu mới theo báo cáo này.

## Phép đo hiện có

`AdmissionProcessesMysqlTest` chạy hai JVM riêng, mỗi JVM tạo AiAdmissionService và datasource riêng, cùng schema MySQL 8.4. Hai process chờ tín hiệu bắt đầu chung, mỗi process thực hiện 12 reservation. Callback đọc/ghi một bộ đếm không dùng row lock, chờ 15 ms để tạo cạnh tranh. Tổng cuối phải đúng 24; đây là phép kiểm tra serialization của advisory lock qua process, không phải benchmark HTTP của hai Spring Boot server.

| Lượt đo | JVM | Số mẫu | P50 tổng reservation | P95 tổng reservation |
| --- | --- | ---: | ---: | ---: |
| next-final | one | 12 | 113 ms | 1.431 ms |
| next-final | two | 12 | 112 ms | 1.246 ms |
| isolated | one | 12 | 86 ms | 1.054 ms |
| isolated | two | 12 | 88 ms | 901 ms |
| clean suite | one | 12 | 90 ms | 743 ms |
| clean suite | two | 12 | 89 ms | 882 ms |

Log tại `.runtime/phase2/backend-refactor-next-final.log` và `.runtime/phase2/backend-refactor-isolated.log`. Các lượt này xác minh test admission, không đại diện cho thành công của toàn bộ suite cùng lượt.

Sử dụng DriverManagerDataSource, tạo connection mới, không warm-up; tổng thời gian gồm mở connection, chờ khóa và commit. P95 với 12 mẫu là mẫu lớn nhất; không suy ra năng lực production. Test không gọi provider và dọn bảng probe sau khi kết thúc, giới hạn URL vào schema phase2 local. Process lỗi được dừng trước khi dọn bảng.

## Bằng chứng còn thiếu ở thời điểm probe cũ

Các mục sau là danh mục đầu vào của đợt BR-13, không phải kết luận còn thiếu của báo cáo mới. Giới hạn nhiều host/provider thật/soak được ghi rõ tại báo cáo mới.

- Baseline một instance và tải mục tiêu được thống nhất theo cấu hình triển khai.
- Hai ứng dụng Spring Boot độc lập, pool giống môi trường mục tiêu; workload owner/session và task thực với provider giả lập.
- Đo riêng thời gian chờ/giữ khóa, pool utilization, throughput, admission errors và P50/P95 sau warm-up với cỡ mẫu phù hợp.
- Xác minh quota RPM/concurrent/total-attempt-limit qua hai ứng dụng, rollback, crash, timeout và khả năng phục hồi.
- ADR đánh giá chi phí giữ hai connection và phương án thu hẹp khóa. Chỉ thực hiện thay khóa sau bước đánh giá này.

## Chạy lại

Khởi động MySQL portable bằng script dự án, sau đó tại gốc repo đặt `MAVEN_ARGS=-o -Dtest=AdmissionProcessesMysqlTest` trong process thử và chạy `scripts/phase2/test-mysql.ps1`. Script tạo schema riêng; không dùng schema sản phẩm. Bộ đầy đủ phase2 cũng chạy test này khi PHASE1_MYSQL_TEST được bật.
