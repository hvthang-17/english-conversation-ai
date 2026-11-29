# Kiểm thử và xác minh

Scaffold đã có backend test JUnit/MockMvc trong profile bootstrap, frontend có typecheck/ESLint/build. P0 đã có kiểm thử HTTP, MySQL, frontend và fixture AI. Các ca nghiệp vụ theo nhóm nằm trong kế hoạch hiện tại.

Lệnh tại backend: `.\mvnw.cmd verify` (Unix: `./mvnw verify`). Tại frontend: `npm run typecheck`, `npm run lint`, `npm run build`.

Frontend có thêm `npm run check:ui` để kiểm tra token chữ phụ và phạm vi selector điểm phát âm trong app/features. Guard không có dependency mới; không thay thế kiểm tra trình duyệt, CSS lint tổng quát hoặc accessibility audit. Tài liệu kết quả chuẩn hóa UI cũ chưa có trong checkout; không dùng liên kết thiếu đích làm bằng chứng nghiệm thu.

HealthEndpointTest xác minh GET health công khai, đường dẫn nghiệp vụ bị chặn và POST health không được mở theo GET. Test này không xác minh MySQL hoặc Gemini. Chưa có framework unit/E2E frontend trong dependencies.

| Loại thay đổi | Xác minh phù hợp |
| --- | --- |
| Tài liệu/skill | Liên kết nội bộ, đường dẫn, frontmatter skill, tính nhất quán trạng thái |
| Nghiệp vụ backend | JUnit cho tình huống thành công, lỗi và biên có ý nghĩa |
| API/xác thực | Spring Boot Test/MockMvc; truy cập chéo user và role; validation |
| Schema/query | Flyway trên MySQL; ràng buộc, migration và dữ liệu hiện có |
| Gemini | Mock provider; schema sai/rỗng, timeout, 429, chống trùng và giới hạn |
| UI | Build/typecheck/lint nếu có; thử luồng ảnh hưởng, trạng thái lỗi/trống và màn hình nhỏ |
| Luồng đầu cuối | Playwright nếu được cài; dùng spec hiện có trước; không giả định browser MCP có sẵn |

Không gọi Gemini thật trong test mặc định. Live smoke test chỉ dùng credential môi trường được cấp, có giới hạn, không ghi âm cá nhân; kết quả mock không chứng minh chất lượng mô hình thật.

Script `scripts/phase2/test-mysql.ps1` tạo schema riêng cho hội thoại, catalog và upgrade. `ProfileCatalogMysqlTest` nhận `PROFILE_CATALOG_DB_URL` do script cấp để tránh dữ liệu quản trị từ bộ hội thoại làm thay đổi seed đang kiểm tra. Upgrade hiện kiểm tra V16 → V33 với tài khoản/hồ sơ/transcript có sẵn; không còn dùng mốc V2 cho schema hội thoại. Các helper chung ở `src/test/java/vn/englishconversation/testing`; danh mục ca và bằng chứng tại [tiến độ refactor](backend-refactoring/evidence/implementation-progress.md). Test admission hai JVM chỉ là baseline reservation, chưa thay thế kiểm thử tải hai ứng dụng đầy đủ.

Hai bộ tùy chọn có script cho MySQL portable 3307 đang chạy: `scripts/phase2/test-listening.ps1` (G4 HTTP, mapping nullable/UTC, publication fencing và nâng cấp V10 → V12) và `scripts/phase2/test-pronunciation.ps1` (G5 claim/retry/cleanup/idempotency/quota và nâng cấp V12 → V33). Mỗi script tạo schema/user riêng, giữ schema sau chạy và khôi phục environment của process; không reset database đang dùng. Azure được mock, mail tắt. Fixture G5 cố định quota 6 để không phụ thuộc `.env` local, dùng credential test thay giả định root không mật khẩu. Chạy bộ account riêng bằng `scripts/phase2/test-account-lifecycle.ps1` cho token một lần, thu hồi phiên, mail lease/version và deletion retry. Kết quả các bộ tùy chọn được ghi riêng; không suy ra chúng đã chạy từ clean verify mặc định.

BR-12 chia 51 ca cũ của PracticeMysqlTest thành 18 lớp theo module. Khi MySQL portable 3307 đang chạy, dùng `scripts/phase2/test-module-mysql.ps1 -Each` để chạy riêng 14 nhóm, `-Group conversation` để chọn nhóm hoặc bỏ Group/Each để chạy gộp. Từ PowerShell có thể chọn nhiều nhóm bằng `-Group @('voice','feedback')`; `-Seed 20261129` đặt thứ tự ngẫu nhiên class/method có thể tái hiện. Selector nằm trong `scripts/phase2/mysql-test-groups.json`, không dùng riêng PracticeMysqlTest để đại diện toàn bộ nghiệp vụ. Script đối chiếu từng method/class và điều kiện skip với [manifest BR-12](backend-refactoring/evidence/br12-regression-manifest.json), xuất log/JSON trong `.runtime/br12`; [báo cáo BR-12](backend-refactoring/evidence/br12-module-tests.md) ghi kết quả và điều kiện môi trường. `test-mysql.ps1` vẫn là tập verify đầy đủ, gồm cả các ca ngoài 51 ca được chuyển.

Đo độ trễ riêng cho hội thoại, chép lời và phản hồi; báo median/P95 cùng sample size và điều kiện. Chất lượng AI cần đánh giá bằng bộ hội thoại và người đánh giá, không chỉ kiểm tra JSON hợp lệ.

BR-13 có `.\scripts\phase2\test-admission.ps1` tại gốc repository, dùng MySQL portable 3307 đang chạy. Script bật riêng `BR13_ADMISSION_TEST` cho harness hai Spring Boot process/pool cùng schema, đo JFR với provider giả lập, kiểm quota/timeout/rollback/pool pressure và chủ động kill một child giữa claim. Chỉ chạy trên schema phase2 mới; driver từ chối URL khác, dừng child trong finally và khôi phục environment. Test mặc định skip harness này nếu không bật cả PHASE1_MYSQL_TEST/BR13_ADMISSION_TEST; `AdmissionProcessesMysqlTest` cũ vẫn là probe hai JVM nhỏ trong suite thường. Log/JFR/JSON ghi đè cùng tên trong `.runtime/br13`, vì vậy giữ bản sao trước chạy lại và không chạy hai harness đồng thời. [Workload/ngưỡng](backend-refactoring/evidence/br13-workload.md), [kết quả/giới hạn](backend-refactoring/evidence/br13-admission-measurements.md), [ADR](../decisions/0022-admission-lock-evaluation.md).

Từ BR-14, dùng `test-admission.ps1 -EvidenceDirectory '.runtime/br14/recheck'` để lưu riêng từng lượt; script chỉ nhận evidence dưới `.runtime` workspace. Harness hiện assert named lock dùng cùng connection nghiệp vụ: giữ chín trong pool mười vẫn SUCCESS/pending=0; giữ đủ mười trả ADMISSION_UNAVAILABLE rồi phục hồi. Đây là kỳ vọng mới, BR-13 giữ số liệu cũ hai connection để so sánh. AiAdmissionServiceTest kiểm lifecycle transaction/commit/release/abort bằng DataSourceTransactionManager thực với JDBC mock; PracticeReservationPreparationTest kiểm replay create khi không cấu hình fingerprint và HMAC text được chuẩn bị trước reserve. [Báo cáo BR-14](backend-refactoring/evidence/br14-admission.md) ghi số ca, workload và giới hạn.

Khi hoàn thành, ghi lệnh đã chạy và kết quả; nêu lỗi do môi trường hoặc phần chưa chạy. Không viết test chỉ để khớp đúng câu chữ tài liệu hay lặp lại implementation.

## Nghiệm thu cải tiến giao diện

Dùng checklist và quy trình bằng chứng trong [Quy chuẩn cải tiến giao diện](interface-design-standard.md#8-quy-trình-áp-dụng-bắt-buộc) cho mỗi đợt UI. Build thành công không thay thế kiểm tra thị giác, trạng thái, bàn phím, responsive và tương phản. Chỉnh quy chuẩn thuần tài liệu chỉ cần kiểm tra liên kết và tính nhất quán; không cần chạy ứng dụng.

## Kết quả và cách chạy của bản dựng sạch

Xem [bằng chứng P0](phase0/README.md). Chạy `.\scripts\phase0\test-clean-db.ps1` để kiểm tra Flyway, health và ràng buộc MySQL trên schema phát triển mới. Các script kiểm thử dòng migration cũ thuộc đợt trước. Kết quả của từng nhóm G1–G10 được ghi khi chạy các ca trong [kế hoạch hiện tại](full-system-implementation-plan.md).

G1 có bộ test riêng cho dòng migration mới, chạy HTTP/Session JDBC, reset qua outbox, hồ sơ và dọn tài khoản. [Lệnh chạy và bằng chứng nghiệm thu](acceptance/g1-account-acceptance.md).


BR-11 bổ sung scripts/phase2/test-feature-contexts.ps1 (không cần DB) và test-catalog-stage.ps1/test-materials.ps1 (schema G2/G3 riêng, MySQL portable 3307). Script stage đặt APP_FEATURES_STAGE tương ứng và khôi phục cả trạng thái biến không tồn tại bằng Remove-Item; không dùng null setter để vô tình giữ biến rỗng. Fixture dùng stage rõ khi một JVM chạy nhiều context. Các script G1/G4/G5 và phase2 tiếp tục được giữ. [Bằng chứng BR-11 và lệnh chưa smoke](backend-refactoring/evidence/br11-feature-configuration.md).
