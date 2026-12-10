# Nghiệm thu Đợt 3

Phạm vi T18–T19. Các phép thử mới dùng WAV tổng hợp, schema MySQL riêng, HTTP loopback, provider giả và Chrome với micro giả. [Kế hoạch](../system-audit-remediation-plan.md)

## Độ trễ AI

Fixture chạy 4 lượt làm nóng và 24 lượt đo cho từng bước mở buổi, CHAT, TRANSCRIPTION, VOICE xác nhận và FEEDBACK. Provider giả chờ 100 ms cho mỗi lần gọi. Thời gian ứng dụng là thời gian HTTP trừ thời gian chạy provider giả. Thời gian HTTP gồm lấy CSRF, dữ liệu VOICE dài một giây và có bước xác nhận riêng. P95 lấy phần tử thứ `ceil(0,95 × n)` sau khi sắp tăng. Kịch bản và mã tổng hợp dùng được cho phép đo sau này. [Hướng dẫn chạy](../testing.md#đo-độ-trễ-ai-với-fixture-t18)

Thay đổi cần kiểm chứng rút gọn các lần khóa lại tài khoản trong cùng transaction. Claim vẫn chạy sau khi xác thực phiên, khóa chủ tài khoản và kiểm tra quyền sở hữu buổi. Các phép đo giữ nguyên payload, hạn mức, mô hình và bước kiểm tra đầu ra.

| Tác vụ | HTTP median / P95 trước → sau (ms) | Ứng dụng median / P95 trước → sau (ms) | Admission median trước → sau (ms) | Provider / kiểm tra đầu ra / hoàn tất median sau (ms) |
| --- | --- | --- | --- | --- |
| Mở buổi | 215,46 / 235,29 → 198,74 / 244,61 | 110,56 / 132,58 → 93,74 / 143,35 | 30,87 → 25,96 | 104,09 / 0,23 / 23,94 |
| CHAT | 220,87 / 264,99 → 201,28 / 265,11 | 117,68 / 162,23 → 96,22 / 150,23 | 41,23 → 30,20 | 104,59 / 0,21 / 25,25 |
| TRANSCRIPTION | 206,40 / 255,93 → 205,11 / 231,61 | 105,18 / 155,33 → 98,27 / 120,83 | 30,51 → 26,00 | 105,84 / 0,27 / 19,53 |
| VOICE xác nhận | 235,22 / 255,88 → 205,65 / 235,92 | 126,63 / 154,71 → 100,58 / 134,58 | 42,24 → 33,79 | 106,11 / 0,22 / 24,70 |
| FEEDBACK | 214,92 / 282,62 → 202,92 / 250,47 | 107,26 / 174,17 → 91,75 / 139,88 | 31,43 → 25,37 | 107,17 / 3,04 / 20,67 |

Mỗi ô đo từ 24 mẫu mỗi tác vụ mỗi lần chạy. Không lỗi và đúng 24 cuộc gọi provider giả trên mỗi nhóm đã đo. P95 HTTP mở buổi tăng gần 9 ms, CHAT gần như giữ nguyên. Median phần ứng dụng giảm ở cả năm bước. Các lần đo chia sẻ máy với tiến trình kiểm thử khác, nên dao động đầu đuôi cần được đọc theo điều kiện local. Số đo từng mẫu nằm trong `.runtime/system-audit-round3/baseline.log` và `after.log`.

Mẫu Gemini thật lịch sử ghi nhận CHAT HTTP 1.242 ms, TRANSCRIPTION 3.799 ms, VOICE xác nhận 9.284 ms và FEEDBACK 11.715 ms. Đây là các mẫu đơn, chưa đủ để tính P95 hoặc đánh giá chất lượng đầu ra A2/B1. [Số đo lịch sử](system-audit-baseline.md#gemini-thật-từ-các-lần-kiểm-tra-trước)

## Hồi quy

- Frontend qua `typecheck`, `lint`, `check:ui` và `build`. Chrome qua 3/3 ca EXPLAIN, polling và tranh micro. Kết quả lưu tại `.runtime/system-audit-t01/practice-bBMTXv/`.
- Python offline qua 7/7 ca.
- Sau thay đổi, bộ MySQL tập trung qua 22 ca, 6 ca VOICE opt-in bỏ qua. Bộ tài khoản qua 14/14, luyện nghe 5/5 và G5 5/5. Log nằm trong `.runtime/system-audit-round3/`.
- Bộ MySQL tổng trên bản cuối qua 142 ca, 0 lỗi và 56 ca skip theo điều kiện môi trường hoặc bộ kiểm thử chuyên biệt. Ca nâng cấp V35 → V36 → V37 và áp V37 trên schema rỗng đều qua. Lần chạy tổng đầu gặp Flyway thiếu migration Java trong lúc biên dịch đồng thời. Kết quả nghiệm thu dùng lần chạy lại trên schema mới, tại `.runtime/system-audit-round3/final-test-mysql.log`.
- Admission qua 11/11 ca. P95 theo cấu hình 1×1, 1×4, 2×1 và 2×4 lần lượt là 37,75 ms, 77,89 ms, 50,74 ms và 52,04 ms. Throughput tương ứng là 6,10, 22,98, 6,24 và 23,54 tác vụ/giây. Cả bốn đạt ngưỡng. Workload chuẩn chưa phân tầng theo độ dài lịch sử lỗi. Log tại `.runtime/system-audit-round3/test-admission.log`.
- Đối chiếu các phát hiện chức năng và hiệu năng theo [Đợt 1](system-audit-round-one.md) và [Đợt 2](system-audit-round-two.md). Các mục đang mở của Đợt 2 giữ trạng thái và giới hạn kiểm chứng đã ghi trong biên bản.
- Thiết bị Android thật, tải trên môi trường triển khai, SMTP thật, chất lượng và độ trễ Gemini hiện tại nằm ngoài các lần thử theo fixture.
