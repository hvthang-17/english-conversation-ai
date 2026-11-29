# BR-10 — Ma trận profile và phương án cấu hình typed

Ngày 28/11/2026. **BR-10 hoàn tất** trong phạm vi kiểm kê/đề xuất; BR-11 chưa triển khai.

[Ma trận](../profile-matrix.md) kiểm kê controller/route theo HTTP mapping, toàn bộ annotation Profile của bean, field Optional/ObjectProvider, Flyway target, provider guard và đường chạy Maven/JAR. [ADR 0021](../../../decisions/0021-feature-configuration-plan.md) chốt phương án typed, preset/dependency, mặc định tắt provider, tổ hợp cấm dự kiến và bridge lệnh cũ; giữ ngoại lệ công cụ bootstrap,p0-db có guard riêng.

## Bằng chứng

Lệnh: backend/mvnw.cmd -o -f backend/pom.xml -Dtest=ProfileControllerMatrixTest,AdminActivityApiTest,HealthEndpointTest test, dùng cache .runtime/m2. Log `.runtime/br10/final-contexts.log`: **BUILD SUCCESS, 7 test, 0 failure/error, 0 skipped**.

- ProfileControllerMatrixTest dựng tám AnnotationConfigApplicationContext cho bootstrap, g1–g6 và production. Dùng class controller và điều kiện Profile thật, collaborator là Mockito fixture; dependency của controller không bật không được đăng ký. Kiểm tra FoundationLearningDataController thay LearningController, notebook/listening/pronunciation/material admin và khác biệt production. G1 không tự tạo NotebookService khi Optional thiếu.
- AdminActivityApiTest dùng SecurityConfig thật trong MVC slice g6: giữ admin role/pagination contract, kiểm tra admin đã xác thực vẫn bị denyAll với route lạ, learner bị từ chối GET quiz không có matcher cho phép.
- HealthEndpointTest dùng context bootstrap thật: GET health public, business path và POST health không được mở theo GET.

Các context ma trận chỉ kiểm chứng điều kiện controller/injection fixture, không chứng minh toàn bộ bean/provider/schema của tám profile khởi động/CRUD thành công. Không tạo database, không chạy JAR production, không gọi SMTP/Azure/Gemini, không suy ra chất lượng provider hoặc quyền gọi thật. Lần chạy hạn chế tiến trình bị kẹt ở khởi tạo Mockito; đã dừng đúng fork Surefire và chạy lại thành công với quyền tiến trình phù hợp, không sửa assertion để làm test qua.

## Kết luận và giới hạn cần giữ

Maven run mặc định g6 là thuộc tính plugin; JAR không override dùng spring.profiles.default=bootstrap. Production chỉ đổi cookie, profile lạ/production đơn lẻ có thể bật bean theo biểu thức phủ định nhưng thiếu bean g6/schema. Route biết trước được security cho phép không đồng nghĩa controller đã tồn tại (có thể 404 sau xác thực); route ngoài matcher mới bị denyAll. Không sửa runtime để che khác biệt này trong task kiểm kê.

BR-11 phải đồng bộ feature conditions/security/worker/cleanup và kiểm thử tương thích schema stage cũ (review schedule dùng cột V26 là ví dụ cần giải quyết). Validator/preset/provider dependency trong ADR là đề xuất đã chọn cho bước sau, không phải chức năng hiện tại. Không thay pom/YAML/default profile, không thêm dependency/migration, không mở endpoint/provider mới, không commit/push. BR-11 trở đi giữ mở.
