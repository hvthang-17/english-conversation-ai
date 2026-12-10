# Baseline T01 sau rà soát hệ thống

Ghi ngày 09/12/2026 trên working tree tại `566a292` cùng các thay đổi local đến Flyway V35. Biên bản lưu số đo của đợt rà soát và lần chạy lại bằng script trong repo. Các số liệu bên dưới dùng dữ liệu tổng hợp. Ba ca Chrome giữ API, micro và giọng đọc giả. Admission chạy trên schema MySQL kiểm thử riêng với provider giả. Số đo Gemini thật nằm ở mục lịch sử.

## Ca hồi quy Chrome

| Ca | Cách tạo tình huống | Quan sát trước sửa ngày 09/12/2026 |
| --- | --- | --- |
| `explanation-503` | POST giải thích trả `RUNNING`. GET đầu sau đó trả `503`, GET sau có thể trả `SUCCEEDED`. | Trong 5 giây chỉ có một GET sau POST. Hai nút ghi âm và kết thúc vẫn bị khóa. Tải lại trạng thái thủ công khôi phục kết quả và mở nút. |
| `polling-order` | Giữ một GET cũ khi có điểm phát âm `PENDING`, để GET tiếp theo trả câu AI mới rồi thả GET cũ. | Hai GET đồng thời. Câu AI hiển thị sau phản hồi mới rồi biến mất khi phản hồi cũ về. |
| `microphone-ownership` | Mở thẻ góp ý, bấm ghi câu VOICE rồi bấm đọc lại khi bộ ghi đầu đang chạy. | Hai lần mở mic, đỉnh hai track đang hoạt động, không có track nào dừng và cả hai nút dừng cùng xuất hiện. |

`--baseline` trả mã `0` khi tái hiện đúng cả ba lỗi. Chế độ mặc định trả mã `1` trên build hiện tại vì các hành vi mong đợi chưa đạt. Lỗi thiết lập fixture cũng làm lệnh thất bại và được ghi riêng trong trường `fixtureError`. Mỗi lần chạy sinh thư mục riêng chứa ba JSON và tóm tắt. Bản tái hiện lưu trong `.runtime/system-audit-t01/practice-V7ImFS/`. [Script kiểm thử](../../../scripts/phase2/browser/practice-regression.mjs) · [Cách chạy](../testing.md#baseline-rà-soát-hệ-thống-t01)

## Đăng nhập trên build production

Mỗi nhóm bỏ lượt đầu và đo năm lượt theo thứ tự trong bảng. Đồng hồ tính từ đầu navigation tới khi ô mật khẩu có trong DOM. API loopback trả ngay `401` cho `auth/me` và `200` cho `system/features`. Viewport 390×844, DPR 1, mobile emulation, cache tắt và máy chủ gửi `Cache-Control: no-store`. Nhóm loopback dùng CPU 1× và không giới hạn băng thông. Nhóm mobile dùng CPU chậm 4×, trễ 150 ms, tải lên/xuống 200.000 byte/giây (1,6 Mb/s). Dung lượng là tổng `encodedBodySize` của tài nguyên JS/CSS nén gzip.

Lần T01 dùng Windows x64 `10.0.26300`, Chrome headless `138.0.7204.96`, Node `24.19.0`, zlib `1.3.2.1-motley-3246f1b` và Vite `8.3.8`. Build dùng API base `/api/v1` và sinh hai gói chính `index-Be1vj7dP.js`, `index-B4j3aN2D.css`. Script T01 cũng bỏ qua service worker và xác nhận navigation hiện tại trước khi đọc mẫu. Tính P95 bằng nearest-rank, lấy phần tử thứ `ceil(0,95 × n)` trong dãy đã sắp tăng. Với năm mẫu, P95 bằng mẫu cao nhất và chỉ mô tả lần đo.

| Lần đo | Môi trường | Mẫu theo thứ tự (ms) | Median (ms) | P95 (ms) | JS/CSS gzip (byte) |
| --- | --- | --- | ---: | ---: | ---: |
| Rà soát gốc | Loopback | 46, 39, 40, 44, 43 | 43 | 46 | 159.727 |
| Rà soát gốc | Mobile mô phỏng | 1.824, 1.828, 1.735, **1.799**, 1.772 | **1.799** | 1.828 | **159.727** |
| Chạy lại T01 | Loopback | 47, 43, 41, 41, 42 | 42 | 47 | 159.727 |
| Chạy lại T01 | Mobile mô phỏng | 1.460, 1.660, 1.683, 1.665, 1.497 | 1.660 | 1.683 | 159.727 |

T01 chỉ thêm công cụ kiểm thử. Cả hai lần đo là baseline trước sửa. Khi đo T11, dùng cùng script, build production, cấu hình trình duyệt và workload, đồng thời ghi rõ phiên bản nếu môi trường thay đổi. JSON gốc ở `.runtime/system-audit-current/login.json`. JSON T01 ở `.runtime/system-audit-t01/login-EYcupj/login.json`. [Script đo đăng nhập](../../../scripts/phase2/browser/measure-login.mjs)

## Admission trên MySQL với provider giả

Lần T01 chạy Java `21.0.11`, Spring Boot `4.1.2`, MySQL `8.4.13`, Hikari tối đa 10 kết nối mỗi tiến trình. Workload có 12 chủ sở hữu, 16 buổi, provider giả chờ 100 ms, quota kiểm thử 60 RPM mỗi người dùng và toàn hệ thống, giới hạn 4 tác vụ đồng thời. Mỗi cấu hình chạy warm-up 8 rồi đo 48 tác vụ. P95 nearest-rank đo khâu đặt chỗ. Throughput tính số tác vụ hoàn tất chia thời gian chạy cả batch, gồm thời gian provider giả. [Định nghĩa workload và ngưỡng](../backend-refactoring/evidence/br13-workload.md)

| Tiến trình × client | P95 rà soát gốc (ms) | Tác vụ/giây gốc | P95 T01 (ms) | Tác vụ/giây T01 | Pool pending đỉnh T01 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 × 1 | 89,70 | 5,19 | 49,17 | 5,56 | 0 |
| 1 × 4 | 77,72 | 23,03 | 93,68 | 22,19 | 0 |
| 2 × 1 | 63,57 | 5,37 | 67,09 | 5,23 | 0 |
| 2 × 4 | 77,90 | 21,39 | 89,19 | 20,39 | 0 |

T01 đạt P95 ≤500 ms và throughput ≥1 tác vụ/giây ở cả bốn cấu hình. Bộ kiểm thử admission qua 11/11 ca. Có các schema mới dành cho test, MySQL portable được dừng sau khi chạy. Log nằm ở `.runtime/system-audit-t01/admission.log` và các file `summary-{instances}-{clients}.json` nằm trong `.runtime/system-audit-t01/admission/`. Khi đo sau sửa, dùng lại script admission với một thư mục bằng chứng mới để giữ kết quả cũ. [Script admission](../../../scripts/phase2/test-admission.ps1)

## Gemini thật từ các lần kiểm tra trước

Số liệu dùng model `gemini-3.5-flash-lite` và câu/audio tổng hợp. T01 lưu lại phép đo lịch sử từ `.runtime/gemini-g6-live/` và `.runtime/gemini-coach-investigation/`. Mỗi hàng HTTP là một mẫu riêng. Các số đo này quá ít để xác lập P95 hoặc so trực tiếp với tải đồng thời của admission.

| Bước | HTTP | Thời gian HTTP (ms) | Thời gian provider (ms) |
| --- | ---: | ---: | ---: |
| Gửi một câu TEXT | 200 | 1.242 | 1.157 |
| VOICE tải bản ghi đến bản chép | 200 | 3.799 | 3.717 |
| VOICE xác nhận bản chép đến câu AI | 200 | 9.284 | 9.208 |
| FEEDBACK cuối buổi | 200 | 11.715 | 11.605 |
| COACH khi Gemini gặp `5xx` | 502 | 589 | 524 |
| COACH chạy lại qua backend | 200 | 1.365 | 1.262 |
| Đọc lại kết quả COACH đã lưu | 200 | 56 | 0 lượt gọi |

Tổng chờ VOICE của mẫu lịch sử là 13.083 ms, chưa tính thời gian người học chỉnh bản chép. Sáu attempt CHAT qua hai lần kiểm tra có thời gian provider 1.011, 1.157, 2.193, 9.208, 995 và 675 ms. Metadata trước đây ghi `PROVIDER_UNCERTAIN` cho COACH `5xx`. Hai phép thử trực tiếp cùng schema sau đó trả `200` sau 1.719 và 1.703 ms. Lần thực hiện T01 phát sinh 0 lượt gọi provider thật.
