# Phase 4 – Kiểm thử hồi quy trước demo

Phạm vi là mã nguồn trên `main` tại `42785e0` cùng các thay đổi kiểm thử Phase 4. Môi trường dùng Windows, Node 24.19.0, Chrome 138 headless, MySQL 8.4.13 portable trên `127.0.0.1:3307` và Maven offline. Mỗi lượt chạy tích hợp tạo schema thử riêng. Không đặt lại database phát triển.

## FIX-09 – Chrome

Frontend đã qua `npm run build`, `npm run typecheck`, `npm run lint` và `npm run check:ui`. Bộ kiểm tra giao diện đã duyệt 29 tệp CSS.

| Bộ | Đạt | Nội dung xác minh |
| --- | ---: | --- |
| `practice-regression.mjs` | 11/11 | Gửi lại TEXT sau khi mất phản hồi, tải lại trang, cấp quyền micro trễ, timeout, mất phản hồi upload, phạm vi xóa dữ liệu và trạng thái chưa xác định, Coach retry và từ vựng, 503 khi đọc giải thích, thứ tự polling, quyền dùng micro giữa VOICE và Coach. |
| `pronunciation-regression.mjs` | 5/5 | Qua trang lịch sử, điểm 0, thiếu điểm trước đó, hạn mức cá nhân và toàn hệ thống. |
| `learning-regression.mjs` | 4/4 | Lọc gợi ý theo loại và ID ở mọi ngày, tiến độ hôm nay và toàn lộ trình, nút từ 44 px ở chiều rộng 320/360/768/1440 px, cập nhật lại gợi ý sau khi hoàn thành. |

Các ca trên dùng API giả và giao diện đã build. `explanation-503` và `explanation-timeout` yêu cầu đúng một POST, sau đó tự đọc lại bằng GET. `microphone-ownership` kiểm tra cả hai chiều khi chờ cấp quyền, lúc ghi âm và khi dừng. Nút VOICE hiện là “Bắt đầu nói” và “Dừng nói”. Luồng Coach bắt đầu bằng “Bấm đọc lại” và dừng bằng “Dừng thu”.

Kế hoạch hiện có không liệt kê riêng mô tả từng mã FIX-01 đến FIX-08. Phạm vi hồi quy được đối chiếu theo thay đổi trong `7a74ef4` và `42785e0`, gồm vòng đời bản ghi, Coach, retry, quota, lịch sử điểm, gợi ý và thao tác lộ trình. Cần danh sách gốc để xác nhận ánh xạ từng mã.

## FIX-10 – Backend

Lần chạy `full` xuất **213 test, 156 đạt, 57 bỏ qua, 0 thất bại, 0 lỗi**. Mốc 202 test là số liệu trước các thay đổi. Việc phân loại bên dưới dựa trên XML Surefire mới. Không có XML của mốc 202 để kết luận hai danh sách bỏ qua hoàn toàn giống nhau.

Trong 57 test bỏ qua khi chạy chung, **56 đạt khi chạy riêng**. Tổng hợp theo cặp lớp và phương thức cho kết quả **212/213 test đã chạy đạt**. Không cộng trùng test khi chạy nhiều cấu hình. Bộ E2E được chọn riêng bằng `-Dtest=LearningJourneyMysqlIT`.

| Điều kiện của test | Bỏ qua | Lý do và cấu hình chạy riêng | Đạt |
| --- | ---: | --- | ---: |
| `G1_MYSQL_TEST` | 27 | Vòng đời tài khoản ở `account-lifecycle` (13), phiên và cookie ở `portable-extras` (14) | 27 |
| `G2_MYSQL_TEST` | 3 | Kiểm tra danh mục theo giai đoạn ở `catalog-stage` | 3 |
| `G2_SEED_MYSQL_TEST` | 2 | Seed từ rỗng và nâng cấp, cần hai schema ở `portable-extras` | 2 |
| `G3_MYSQL_TEST` | 2 | Học liệu ở `materials` | 2 |
| `G3_UPGRADE_MYSQL_TEST` | 1 | Nâng cấp học liệu V8 → V10 ở `portable-extras` | 1 |
| `G4_MYSQL_TEST`, `G4_UPGRADE_MYSQL_TEST` | 2 | Bài nghe, nộp đồng thời và nâng cấp ở `listening` | 2 |
| `G5_MYSQL_TEST` | 5 | Chấm phát âm và nâng cấp V12 → V37 ở `pronunciation` | 5 |
| `G6_AZURE_FIXTURE` | 7 | Chấm VOICE mô phỏng ở `voice` | 7 |
| `G62_CONTEXT_FIXTURE` | 1 | Giới hạn ngữ cảnh 2400 ở `context` | 1 |
| `G8_MAILPIT_TEST` | 1 | Hai worker, đúng một thư trong Mailpit cục bộ ở `reminder` | 1 |
| `ACTIVITY_DB_URL` | 1 | Hoạt động quản trị trên schema riêng ở `portable-extras` | 1 |
| `BR13_ADMISSION_TEST` | 1 | Hai tiến trình backend tranh chấp khóa ở `admission` | 1 |
| `ROUND2_QUEUE_BENCHMARK`, `ROUND3_AI_LATENCY` | 2 | Tải hàng đợi, độ trễ AI mô phỏng ở `benchmarks` | 2 |
| `P0_RUN_MYSQL_TEST` | 2 | `p0-config` kiểm tra lỗi thiếu cấu hình không lộ giá trị. Ca khởi động lại P0 cần database phát triển cố định. | 1 |

Ca chưa chạy là `PhaseZeroMysqlTest.appliesV1AndRestartsOnTheSameDevelopmentSchema`. Profile P0 kiểm tra đúng `127.0.0.1:3306/english_conversation`, đích V1. Ca này nằm ngoài phạm vi schema thử của Phase 4. Lượt chạy V1 → V37 trên schema mới không xác minh thao tác khởi động lại profile P0.

- **Flyway** đã áp dụng 37 migration trên schema rỗng. Nâng cấp từ V12 thực thi thêm 25 migration, kiểm tra `validate()`, dữ liệu bài nghe, bài học, mẫu phát âm và lần migrate tiếp theo không phát sinh thay đổi. Bộ profile cũng kiểm tra nâng cấp từng bước đến V37 với dữ liệu cũ.
- **Quyền và giao dịch** đã kiểm tra tài khoản khác đọc dữ liệu, CSRF, rollback khi xóa dữ liệu, nộp bài đồng thời, chống gửi trùng, giới hạn yêu cầu dùng chung và thu hồi quyền xử lý khi tiến trình dừng.
- **Coach** chạy riêng 22 test thuộc `TurnCoachMysqlTest`, `AssistantHelpMysqlTest`, `PronunciationQuotaMysqlTest` và `PronunciationComparisonMysqlTest`. Đã kiểm tra retry có thời gian chờ, 429, 503, trạng thái không xác định, kết quả đến muộn và trả lại kết quả đã lưu.
- **Sai lệch môi trường** có một tệp V38 còn trong `backend/target/classes` từ bản build cũ. Cây nguồn và profile đầy đủ dừng ở V37. Đã sửa kiểm thử nâng cấp theo V37 và dùng `clean` cho lần chạy đầy đủ. Không thêm migration hay đổi cấu hình triển khai.

## FIX-11 – Luồng tích hợp

`LearningJourneyMysqlIT` khởi động Spring Boot trên cổng ngẫu nhiên và truyền cấu hình thử qua stdin cho `journeys.mjs`. Chrome dùng build React, cookie phiên, CSRF, API và MySQL thật trên máy. Bộ kiểm thử kết hợp thao tác giao diện với gọi HTTP trong trình duyệt. Các bước chia sẻ dữ liệu nên khi có lỗi, chuỗi dừng ở bước đầu tiên không đạt. Mỗi lần chạy lại bắt đầu trên schema mới.

| Mã | Kiểm tra | Kết quả |
| --- | --- | --- |
| E2E-01 | Đăng ký và đăng nhập qua form, cập nhật rồi đọc lại hồ sơ | Đạt |
| E2E-02 | Tìm theo tên, đánh dấu yêu thích, mở từ vựng trên màn hình bài học | Đạt |
| E2E-03 | Lưu từ, ôn flashcard, đánh giá GOOD, đối chiếu giờ ôn kế tiếp và hàng đợi | Đạt |
| E2E-04 | Admin xuất bản bài, học viên tải audio, lưu đáp án nháp, nộp và thấy điểm 2/3 | Đạt |
| E2E-05 | Ghi âm qua Chrome, gửi chấm, đối chiếu điểm 83 trên giao diện và lịch sử | Đạt |
| E2E-06 | TEXT, gợi ý, giải thích, gửi câu, kiểm tra Coach và nhận xét cuối buổi | Đạt |
| E2E-07 | VOICE, chép lời, kiểm tra nội dung, điểm và tổng kết | Đạt |
| E2E-08 | Tạo lộ trình trước bài nghe, hoàn thành mục trên màn hình Hôm nay, kiểm tra 1 nhiệm vụ, 1 bài và 10 điểm | Đạt |
| E2E-09 | Gửi yêu cầu, admin nhận xử lý, trả lời và học viên đọc phản hồi | Đạt |
| E2E-10 | Khóa và mở tài khoản thử, tạo chủ đề, phát thông báo, kiểm tra hộp thư và quyền học viên | Đạt |
| E2E-11 | Xóa riêng một buổi, xác nhận xóa dữ liệu học trên giao diện, kiểm tra lịch sử, sổ tay, lộ trình, tiến độ và giữ hồ sơ | Đạt |
| E2E-12 | Hết quota sau hai lượt, chuyển Chrome sang offline, tải lại khi có mạng, xóa cookie phiên và đăng nhập để quay về bài | Đạt |

**Giới hạn.** Micro dùng thiết bị giả của Chrome. Gemini, tổng hợp giọng nói, chép lời và chấm điểm dùng dữ liệu mô phỏng. Bài nghe kiểm tra tải audio và chấm đáp án. Chất lượng âm thanh, độ chính xác của mô hình thật và tình huống chờ hết 30 phút trên trình duyệt chưa được xác minh trong lượt này.

## Chạy lại

Dùng PowerShell 7 tại thư mục gốc, môi trường Java của dự án, cache Maven đã có dependency, Node 24.19+, Chrome và dependencies frontend. Kiểm tra `node --version` trước khi chạy nếu máy có nhiều bản Node. MySQL portable của dự án phải sẵn sàng tại cổng 3307. Bộ `reminder` cần `.runtime/g1-mailpit/mailpit.exe` và hai cổng trống 11025, 18025. Script tự chạy rồi dừng Mailpit trên loopback.

```powershell
Push-Location frontend
npm run typecheck
npm run lint
npm run check:ui
npm run build
Pop-Location
node scripts/phase2/browser/practice-regression.mjs
node scripts/phase2/browser/pronunciation-regression.mjs
node scripts/phase2/browser/learning-regression.mjs

& ./scripts/phase0/start-mysql.ps1
& ./scripts/phase4/test-backend.ps1
& ./scripts/phase4/test-backend.ps1 -Suite reminder,journeys
```

Lệnh backend đầu tiên chạy `full` và các module mặc định. Có thể chọn lại từng nhóm, ví dụ `-Suite coach,voice,context`. Chạy lần lượt vì các bộ dùng chung thư mục Surefire. Nếu đã tự khởi động MySQL cho lượt kiểm thử này, dùng `& ./scripts/phase0/stop-mysql.ps1` sau khi hoàn tất.

Mỗi lần chạy backend in ra đường dẫn `Evidence`. Đối chiếu các lượt trên cùng mã nguồn bằng cách thay tên thư mục bên dưới theo đường dẫn đó.

```powershell
$mainRun = '.runtime/phase4/regression-<lượt mặc định>'
$extraRun = '.runtime/phase4/regression-<lượt reminder và journeys>'
& ./scripts/phase4/compare-skips.ps1 -FullRun $mainRun -ModuleRuns $mainRun,$extraRun
```

File `skips.csv` trong `$mainRun` ghi từng lớp, phương thức, biến điều kiện, bộ chạy riêng và kết quả. Script trả lỗi khi còn ca chưa được kiểm tra ngoài ngoại lệ P0 nêu trên. Các JSON Chrome nằm trong `.runtime/system-audit-t01/`. Schema thử được giữ lại theo quy ước script MySQL của dự án. Không đưa log, XML Surefire, tệp kết nối hoặc thư mục runtime vào Git.
