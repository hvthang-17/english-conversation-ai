# BR-11 — Cấu hình tính năng tập trung

Ngày 28/11/2026. **BR-11 hoàn tất**. Các phần ghi đang kiểm chứng bên dưới là lịch sử; kết quả cuối và lệnh còn chờ nằm cuối báo cáo.

## Triển khai

FeatureProperties bind enum Stage; FeatureSet/FeatureCondition/FeatureConfiguration tập trung bridge profile giai đoạn, điều kiện bean, feature dependency theo preset và fail-fast. Annotation FeatureEnabled dùng các nhóm CORE/CATALOG/MATERIALS/LISTENING/PRONUNCIATION/CONVERSATION/FEEDBACK/PLANS/PROGRESS/SUPPORT/ADMIN/LEARNING/SPACED_REVIEW/IN_APP_REMINDERS; các feature FULL hiện đi cùng preset FULL, chưa hỗ trợ override từng boolean. Không còn expression stage trong service/repository. Chỉ PhaseZeroDatabaseConfig còn profile p0-db và guard bootstrap phục vụ công cụ riêng.

ReviewService và AccountMailWorker nhận FeatureSet; Foundation controller chuyển tiếp sang FoundationLearningCleanupService có transaction. DisabledFeatureRoutes chặn route chưa bật trước matcher SecurityConfig rộng; vẫn giữ role/owner/CSRF. Cấu hình provider enabled không phù hợp stage hoặc thiếu key/region/model/SMTP/outbox bị từ chối; disabled không cần key. Bootstrap tắt provider rõ, tránh kế thừa cờ Gemini trong .env của developer.

YAML stage là adapter schema còn được giữ: bootstrap→BOOTSTRAP; g1→ACCOUNT/V5; g2→CATALOG/V8; g3→MATERIALS/V10; g4→LISTENING/V12; g5→PRONUNCIATION/V15; g6→FULL/V33. Property app.features.stage phải khớp adapter. Profile lạ, production đơn lẻ, bootstrap+business, nhiều stage, property mâu thuẫn fail-fast; g6,production và bootstrap,p0-db được giữ theo hợp đồng. Không tự đổi spring.profiles.default=bootstrap hay Maven run g6.

## Optional còn lại

- Foundation cleanup: lesson/notebook/listening/pronunciation chỉ có ở các preset đủ mức; Optional biểu thị module ngoài stage, không phải bỏ qua lỗi bean của module đã bật.
- LearningService: listening/pronunciation/progress đã chuyển thành dependency bắt buộc trong FULL, không còn Optional để bỏ qua cleanup. VoiceDraftService/PracticeSessionService cũng bắt buộc ConversationPronunciation; provider tắt được biểu thị bằng available(), không bằng bean bị thiếu.
- FeedbackStore, listening service và pronunciation worker: progress chỉ FULL; G4/G5 không có progress. AccountDeletionWorker: learning cleanup và pronunciation theo preset, giữ thứ tự khóa/xóa.
- Clock ObjectProvider dành fixture kiểm thử, fallback systemUTC; không dùng để bật tính năng.

## Tương thích schema

ReviewRepository nhận FeatureSet để ghi snapshot không có part_of_speech trước V27 và map schedule_version/interval mặc định 0 khi stage cũ chưa có V26. Chỉ FULL được SPACED_REVIEW. Không backfill hay sửa migration. Fixture G3 cũ còn kỳ vọng QUICK_QUIZ đã bị bỏ từ trước; cập nhật theo hợp đồng hiện tại (không tạo quiz mới), vẫn kiểm tra snapshot/FLASHCARD/ownership/cascade/cleanup. Fixture HTTP profile test không rõ stage chuyển thành g2. G1 FakeMail khai báo mail.enabled với host/from loopback giả lập để đi qua validator mới, FakeMail vẫn Primary; không gửi SMTP thật.

## Kiểm chứng và lệnh

Log đang chốt: .runtime/br11/verified-mysql.log, materials.log, listening.log, pronunciation.log, lifecycle.log. Test cấu hình có context fixture g1–g6/bootstrap, fail-fast, provider disabled/no key, và HTTP security g1/g6/bootstrap. Full context fixture không thay thế mọi lệnh startup thực.

- Maven wrapper clean verify/phase2 và script G1/G3/G4/G5: ghi kết quả sau khi tiến trình kết thúc.
- test-feature-contexts.ps1: script không cần DB, gọi đúng các ca fixture/security; ghi kết quả khi chạy.
- JAR mặc định bootstrap: sẽ thử health/route bảo vệ bằng process riêng, không bật provider.
- Maven spring-boot:run g1–g6 và JAR từng stage/g6,production: **chờ smoke riêng từng lệnh**, chưa tuyên bố đã chạy từ kết quả SpringBootTest. Cú pháp/adapter được giữ; schema target không thay.
- bootstrap,p0-db: **chờ môi trường P0 đúng cổng/schema/marker**; không dùng portable 3307 để vượt guard.

Chưa đóng BR-11 trước khi kết quả cuối được ghi. Không thêm dependency hoặc migration, không đổi payload Session/principal bridge hoặc cơ chế admission; không commit/push/gọi provider thật.


## Nghiệm thu cuối

| Kiểm tra thực sự đã chạy | Log dưới .runtime/br11 | Kết quả |
| --- | --- | --- |
| Clean verify + phase2 MySQL FULL/g6, fresh/upgrade/catalog | accepted-final-mysql.log | 163 test, 0 failure/error, 52 skipped |
| Script context/security sau sửa environment restore | verified-features.log | 12/12 đạt, không skip; environment stage của caller được khôi phục đúng cả trạng thái không tồn tại |
| G1, schema V5, lifecycle/FakeMail | accepted-lifecycle.log | 14/14 đạt |
| G2, schema V8, catalog/paging/bookmark/ownership | catalog-stage.log | 3/3 đạt |
| G3, schema V10, materials/notebook/FLASHCARD/cleanup | target-materials.log | 2/2 đạt |
| G4 runtime V12 và upgrade nghe | target-listening.log | 5/5 đạt |
| G5 runtime V15 và upgrade V12 → V33 | target-pronunciation.log | 5/5 đạt |
| JAR không chỉ định profile, cwd/environment cô lập | final-jar.log; jar-smoke/stdout.log | fallback bootstrap, health UP, capabilities đều false, business route 401; process riêng đã dừng |
| Rà profile/Environment trong mã ứng dụng | profile-audit.log | Chỉ bridge FeatureSet trong config và guard công cụ p0-db; không ở service/repository/controller/job |
| Rà SQL/Row tại biên nghiệp vụ | persistence-audit.log | 57 service/job, không phát sinh vi phạm; advisory lock BR-13 giữ nguyên |

JAR smoke dùng guard URL MySQL loopback cổng 1 và provider tắt/Flyway tắt để không chạm DB/dịch vụ thật nếu lựa chọn profile sai; không truyền active/default profile hoặc stage. Log xác nhận đúng một default profile bootstrap. Đây là smoke lựa chọn mặc định, không phải smoke triển khai production hay chứng minh mọi tùy chọn cấu hình của JAR.

G3 làm lộ matcher POST quiz và GET lịch sử attempt từng thẻ đã bỏ; đã bỏ các matcher này để denyAll (403) thay vì cho qua MVC rồi lỗi 500. Mode QUICK_QUIZ gửi vào endpoint attempt hiện hành vẫn 400 theo hợp đồng, dữ liệu cũ không bị thay. G1 fixture đã tự đăng ký route hội thoại giả, nên assertion 204 được thay bằng 403 và bỏ fixture: profile vẫn dùng được, conversation không được mở ở ACCOUNT.

Các lượt lỗi ban đầu không dùng để nghiệm thu: bootstrap kế thừa cờ Gemini .env; fixture test dùng profile không rõ stage; stage FULL của script xung đột với context ACCOUNT/BOOTSTRAP; assertion adapter Gemini sai vì adapter trả Outcome AI_NOT_CONFIGURED thay vì ném exception; matcher GET retired bị sót. Đã sửa theo nguyên nhân và chạy lại. Smoke JAR đầu bị helper đặt biến bằng null thành biến rỗng, vô tình chặn config loading; đã tái hiện null setter giữ entry, đổi sang Remove-Item và sửa finally của script liên quan, không đổi mặc định của ứng dụng để che lỗi.

## Các lệnh còn chờ smoke riêng

| Lệnh/cách khởi chạy | Trạng thái |
| --- | --- |
| Maven spring-boot:run mặc định g6 | Chờ process smoke trực tiếp; pom/bridge giữ nguyên, context FULL đã hồi quy |
| Maven spring-boot:run -Dspring-boot.run.profiles=bootstrap hoặc g1–g6 | Chờ smoke từng lệnh; endpoint/context/schema tương ứng đã kiểm chứng bằng các bộ trên |
| scripts/phase0/run-backend.ps1 và -Verify | Chờ chạy đúng wrapper; các lệnh Maven bên trong đã đối chiếu, clean verify được chạy qua phase2 |
| java -jar không profile | Đã smoke default selection với guard và cwd/environment cô lập như mô tả; không coi là mọi cấu hình ambient đều đã thử |
| java -jar --spring.profiles.active=g1…g6 hoặc g6,production | Chờ smoke từng process/điều kiện triển khai; bridge và validator có fixture, production cookie vẫn Secure |
| bootstrap,p0-db | Chờ môi trường P0 đúng port/schema/marker; không vượt guard bằng portable 3307 |

Các lệnh chưa chạy được ghi chờ đúng điều kiện BR-11, không được gộp vào kết quả đã xác minh. Không thêm dependency/migration, không thay Session serialized/principal bridge hoặc khóa admission. SMTP/Azure/Gemini dùng fake/mock hoặc tắt; không gửi thư/gọi provider thật, không commit/push. **Đóng BR-11; BR-12–BR-15 vẫn mở.**
