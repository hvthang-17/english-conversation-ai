# Kiểm thử và xác minh

[Hồi quy Phase 4](acceptance/phase4-regression.md) ghi cách chạy Chrome, kiểm thử backend theo module, đối chiếu từng test bị bỏ qua và kiểm tra 12 luồng G1–G10 trên schema riêng.

Các ca hồi quy COACH, quota, kiểm tra đầu ra, micro và Python offline nằm trong [biên bản hồi quy](acceptance/coach-safety-regression.md). Xem [biên bản Chrome chạy thật](acceptance/g6-live-chrome.md) để tra kết quả gửi lượt đồng thời ở A2/B1 và luồng ghi âm đến điểm Azure.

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

Script `scripts/phase2/test-mysql.ps1` tạo schema riêng cho hội thoại, catalog và upgrade. `ProfileCatalogMysqlTest` nhận `PROFILE_CATALOG_DB_URL` do script cấp để tránh dữ liệu quản trị từ bộ hội thoại làm thay đổi seed đang kiểm tra. Upgrade kiểm tra V16 → V33 → V34 → V35 → V36 → V37 với tài khoản, hồ sơ và transcript có sẵn. Các helper chung ở `src/test/java/vn/englishconversation/testing`. Test admission hai JVM đo reservation theo workload riêng. [Tiến độ refactor](backend-refactoring/evidence/implementation-progress.md)

`scripts/phase2/test-listening.ps1` kiểm tra G4 HTTP, mapping nullable/UTC, publication fencing và nâng cấp V10 → V12. `scripts/phase2/test-pronunciation.ps1` kiểm tra G5 claim/retry/cleanup/idempotency/quota và nâng cấp V12 → V37. Cả hai dùng MySQL portable 3307, tạo schema và user riêng, giữ schema sau chạy và khôi phục environment. Azure được mock, mail tắt. Fixture G5 cố định quota 6 để độc lập với `.env` local. Chạy `scripts/phase2/test-account-lifecycle.ps1` cho token một lần, thu hồi phiên, mail lease/version và deletion retry. Các bộ tùy chọn có kết quả riêng.

BR-12 chia 51 ca cũ của PracticeMysqlTest thành 18 lớp theo module. Khi MySQL portable 3307 đang chạy, dùng `scripts/phase2/test-module-mysql.ps1 -Each` để chạy riêng 14 nhóm, `-Group conversation` để chọn nhóm hoặc bỏ Group/Each để chạy gộp. Từ PowerShell có thể chọn nhiều nhóm bằng `-Group @('voice','feedback')`; `-Seed 20261129` đặt thứ tự ngẫu nhiên class/method có thể tái hiện. Selector nằm trong `scripts/phase2/mysql-test-groups.json`, không dùng riêng PracticeMysqlTest để đại diện toàn bộ nghiệp vụ. Script đối chiếu từng method/class và điều kiện skip với [manifest BR-12](backend-refactoring/evidence/br12-regression-manifest.json), xuất log/JSON trong `.runtime/br12`; [báo cáo BR-12](backend-refactoring/evidence/br12-module-tests.md) ghi kết quả và điều kiện môi trường. `test-mysql.ps1` vẫn là tập verify đầy đủ, gồm cả các ca ngoài 51 ca được chuyển.

Đo độ trễ riêng cho hội thoại, chép lời và phản hồi; báo median/P95 cùng sample size và điều kiện. Chất lượng AI cần đánh giá bằng bộ hội thoại và người đánh giá, không chỉ kiểm tra JSON hợp lệ.

### Đo độ trễ AI với fixture T18

Trên MySQL portable đã sẵn sàng, chạy ở gốc repository. Mỗi lần so sánh dùng schema mới và giữ cùng phiên bản fixture. Script ghi các dòng `AI_LATENCY` có thời gian HTTP, admission, provider, xác thực đầu ra và hoàn tất, cùng số lần gọi. Thời gian HTTP gồm lấy CSRF qua loopback. Thời gian hoàn tất gồm transaction và đọc phản hồi. Theo dõi riêng số đo Gemini lịch sử.

```powershell
New-Item -ItemType Directory -Force .runtime/system-audit-round3 | Out-Null
$env:ROUND3_AI_LATENCY = 'true'
$env:MAVEN_ARGS = '-o -Dtest=AiLatencyMysqlTest'
try {
  & scripts/phase2/test-mysql.ps1 *> .runtime/system-audit-round3/latency.log
  node scripts/phase3/summarize-ai-latency.mjs .runtime/system-audit-round3/latency.log
} finally {
  Remove-Item Env:ROUND3_AI_LATENCY,Env:MAVEN_ARGS
}
```

BR-13 có `.\scripts\phase2\test-admission.ps1` tại gốc repository, dùng MySQL portable 3307 đang chạy. Script bật riêng `BR13_ADMISSION_TEST` cho harness hai Spring Boot process/pool cùng schema, đo JFR với provider giả lập, kiểm quota/timeout/rollback/pool pressure và chủ động kill một child giữa claim. Chỉ chạy trên schema phase2 mới; driver từ chối URL khác, dừng child trong finally và khôi phục environment. Test mặc định skip harness này nếu không bật cả PHASE1_MYSQL_TEST/BR13_ADMISSION_TEST; `AdmissionProcessesMysqlTest` cũ vẫn là probe hai JVM nhỏ trong suite thường. Log/JFR/JSON ghi đè cùng tên trong `.runtime/br13`, vì vậy giữ bản sao trước chạy lại và không chạy hai harness đồng thời. [Workload/ngưỡng](backend-refactoring/evidence/br13-workload.md), [kết quả/giới hạn](backend-refactoring/evidence/br13-admission-measurements.md), [ADR](../decisions/0022-admission-lock-evaluation.md).

Từ BR-14, dùng `test-admission.ps1 -EvidenceDirectory '.runtime/br14/recheck'` để lưu riêng từng lượt; script chỉ nhận evidence dưới `.runtime` workspace. Harness hiện assert named lock dùng cùng connection nghiệp vụ: giữ chín trong pool mười vẫn SUCCESS/pending=0; giữ đủ mười trả ADMISSION_UNAVAILABLE rồi phục hồi. Đây là kỳ vọng mới, BR-13 giữ số liệu cũ hai connection để so sánh. AiAdmissionServiceTest kiểm lifecycle transaction/commit/release/abort bằng DataSourceTransactionManager thực với JDBC mock; PracticeReservationPreparationTest kiểm replay create khi không cấu hình fingerprint và HMAC text được chuẩn bị trước reserve. [Báo cáo BR-14](backend-refactoring/evidence/br14-admission.md) ghi số ca, workload và giới hạn.

Khi hoàn thành, ghi lệnh đã chạy và kết quả; nêu lỗi do môi trường hoặc phần chưa chạy. Không viết test chỉ để khớp đúng câu chữ tài liệu hay lặp lại implementation.

## Hồi quy hạn mức và so sánh điểm phát âm

Sau khi build frontend, chạy `node scripts/phase2/browser/pronunciation-regression.mjs` từ gốc dự án. Chrome dùng API giả trên loopback để kiểm tra so sánh qua hai trang lịch sử, điểm 0, trường hợp thiếu điểm trước và khả năng tiếp tục VOICE khi hết lượt chấm.

Trong `scripts/phase2/test-mysql.ps1`, hai lớp `PronunciationQuotaMysqlTest` và `PronunciationComparisonMysqlTest` dùng schema riêng và dịch vụ giả. Lớp đầu chạy đồng thời hai worker, kiểm tra thử lại, từ chối trước khi gọi và thống kê quản trị. Lớp sau kiểm tra chủ sở hữu, cấu hình chấm và thứ tự lượt qua nhiều trang. Dùng thêm `scripts/phase2/test-pronunciation.ps1` để kiểm tra profile G5.

## Baseline rà soát hệ thống T01

Các script Chrome dùng Node 24.19+ trong nhánh 24 và Chrome cài trên máy, với build production và API base `/api/v1`. Đặt `CHROME_PATH` trỏ đến tệp thực thi nếu Chrome ở ngoài Program Files trên Windows hoặc ngoài `PATH` trên các hệ điều hành khác. Script mở Chrome headless với profile riêng, phục vụ `frontend/dist` trên loopback và dùng API/micro giả. Chạy ở gốc repository sau khi cài dependencies frontend.

```powershell
Push-Location frontend
npm run build
Pop-Location
node scripts/phase2/browser/practice-regression.mjs --baseline
node scripts/phase2/browser/measure-login.mjs
```

`--baseline` xác nhận các triệu chứng trước sửa. Khi sửa xong, chạy chế độ mặc định để kiểm tra hành vi đúng. Có thể chọn một ca bằng `--case explanation-503`, `--case polling-order` hoặc `--case microphone-ownership`. Mỗi lần chạy ghi file JSON vào một thư mục mới dưới `.runtime/system-audit-t01/`. Đo login khi bộ đo tải khác đã dừng để giảm nhiễu. Với admission, dùng script hiện có và chỉ định thư mục riêng cho lần mới qua `-EvidenceDirectory`. [Biên bản số đo và điều kiện](acceptance/system-audit-baseline.md)

Kiểm tra riêng góp ý bằng `node scripts/phase2/browser/practice-regression.mjs --case coach-retry`. API giả trả 503 kèm thời gian chờ. Chrome kiểm tra nút bị khóa, không tự gửi lại, chỉ thêm `retry=true` khi bấm và ẩn nút sau lần thất bại cuối cùng. Xem thêm [kết quả với Gemini thật](acceptance/g6-live-chrome.md#kiểm-tra-lại-coach-ngày-17122026).

## Nghiệm thu cải tiến giao diện

Dùng checklist và quy trình bằng chứng trong [Quy chuẩn cải tiến giao diện](interface-design-standard.md#8-quy-trình-áp-dụng-bắt-buộc) cho mỗi đợt UI. Build thành công không thay thế kiểm tra thị giác, trạng thái, bàn phím, responsive và tương phản. Chỉnh quy chuẩn thuần tài liệu chỉ cần kiểm tra liên kết và tính nhất quán; không cần chạy ứng dụng.

## Kết quả và cách chạy của bản dựng sạch

Xem [bằng chứng P0](phase0/README.md). Chạy `.\scripts\phase0\test-clean-db.ps1` để kiểm tra Flyway, health và ràng buộc MySQL trên schema phát triển mới. Các script kiểm thử dòng migration cũ thuộc đợt trước. Kết quả của từng nhóm G1–G10 được ghi khi chạy các ca trong [kế hoạch hiện tại](full-system-implementation-plan.md).

G1 có bộ test riêng cho dòng migration mới, chạy HTTP/Session JDBC, reset qua outbox, hồ sơ và dọn tài khoản. [Lệnh chạy và bằng chứng nghiệm thu](acceptance/g1-account-acceptance.md).


BR-11 bổ sung scripts/phase2/test-feature-contexts.ps1 (không cần DB) và test-catalog-stage.ps1/test-materials.ps1 (schema G2/G3 riêng, MySQL portable 3307). Script stage đặt APP_FEATURES_STAGE tương ứng và khôi phục cả trạng thái biến không tồn tại bằng Remove-Item; không dùng null setter để vô tình giữ biến rỗng. Fixture dùng stage rõ khi một JVM chạy nhiều context. Các script G1/G4/G5 và phase2 tiếp tục được giữ. [Bằng chứng BR-11 và lệnh chưa smoke](backend-refactoring/evidence/br11-feature-configuration.md).
