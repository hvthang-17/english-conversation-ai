# BR-13 — Workload và ngưỡng đặt trước phép đo

Ngày 28/11/2026. Đề xuất cho bản demo local 12 người học, một hoặc hai Spring Boot instance chung MySQL, Hikari maximumPoolSize=10/instance. Đây là phạm vi đánh giá kỹ thuật, chưa phải cam kết năng lực production hoặc quy mô người dùng đã được phê duyệt.

Giữ nguyên GET_LOCK theo database, timeout 2 giây, monitor theo instance và transaction READ_COMMITTED. Java 21 JFR opt-in ghi thời gian chờ monitor, connection, GET_LOCK, giữ khóa và tổng reservation; không ghi nội dung hoặc định danh. Sampling pool mỗi 10 ms là số đo quan sát, có thể bỏ lỡ đỉnh ngắn.

Baseline: 12 owner, 16 session, provider fake 100 ms, không transaction khi gọi provider. Một/hai process Spring Boot thực có web server và pool riêng, driver loopback chỉ có trong test gọi PracticeService thật. Không bao gồm chi phí xác thực/CSRF/trình duyệt trong benchmark này. Mỗi cấu hình warm-up 8 tác vụ, đo 48 tác vụ; tải tuần tự và 4 client đồng thời. Diagnostic quota 60 RPM/user và global, concurrency 4, total không giới hạn; quota mặc định 10 RPM toàn hệ thống/6 RPM mỗi user/concurrency 2 không bị thay đổi. Trước từng batch, chỉ age attempt của schema test ra ngoài cửa sổ RPM; không xóa lịch sử hoặc sửa dữ liệu sản phẩm.

Ngưỡng đề xuất trước chạy: P95 tổng reservation ≤ 500 ms; throughput ≥ 1 tác vụ/giây trong workload fake; không lỗi ngoài dự kiến, pool pending peak=0 trong baseline. Mục tiêu chỉ cho tải vừa mô tả; không suy ra provider thật đáp ứng độ trễ này. Dùng nearest-rank cho percentile; throughput là hoàn tất batch/thời gian thực, gồm provider.

Ca an toàn độc lập: quota global RPM=3, user RPM=2, concurrency=2 và total=baseline+3 với request cạnh tranh qua hai process; giữ request/session hợp lệ riêng để không nhầm lỗi busy-session với quota. Đối chiếu số attempt thực ghi và provider thực gọi. GET_LOCK bị giữ ngoài ≥2 giây phải trả ADMISSION_BUSY, sau release cả hai process nhận lại tác vụ. Rollback và kill process khi claim chưa commit phải không để lại attempt/request/marker và nhả khóa; process còn lại tiếp tục nhận tác vụ. Thử pool bị chiếm chỗ để quan sát nguy cơ hai connection, không biến ca lỗi chủ động này thành lỗi baseline.

Chỉ đóng BR-13 sau khi có số liệu, bằng chứng các ca và ADR quyết định cho BR-14. Không đổi thuật toán khóa, quota, API/schema/dependency; không gọi Gemini/Azure/SMTP thật.
