# Nghiệm thu Đợt 1 sau rà soát hệ thống

Phạm vi T02–T09. Các phép thử dùng MySQL portable với schema riêng, Chrome headless, dữ liệu tổng hợp và provider hoặc thiết bị ghi âm giả. [Kế hoạch](../system-audit-remediation-plan.md) · [Baseline trước sửa](system-audit-baseline.md)

| Task | Kết quả xác minh |
| --- | --- |
| T02 · EXPLAIN | Chrome tự đọc lại sau GET `503` và giữ nút ghi âm, kết thúc khả dụng. MySQL kiểm tra TEXT, VOICE, HINT và kết thúc khi EXPLAIN còn chạy. Replay giữ một lần gọi. Hết lease trả `UNKNOWN`, gọi lại cần xác nhận. Kết quả tới sau khi kết thúc buổi không lưu nội dung giải thích. |
| T03 · Polling | Chrome chỉ thấy đỉnh một GET theo dõi buổi. Gửi câu, tải lại và đổi buổi đều hủy GET đang giữ. Câu AI mới vẫn còn khi trạng thái ổn định. |
| T04 · Micro | Chrome kiểm tra cả hai thứ tự, gồm lúc Coach chờ quyền. Đỉnh một track. Cả hai bộ ghi nhả track khi thoát lần ghi. Hồi quy VOICE vẫn giữ các bước ghi, nghe lại, gửi audio và xác nhận bản chép riêng. COACH thủ công vẫn chạy độc lập với lượt chat. |
| T05 · Khả năng phát âm | Local giữ chấm theo mẫu. Kiểm tra sức khỏe xác nhận chấm tự do chỉ khả dụng khi dịch vụ báo còn hỗ trợ. Với mock Local tắt ASR, VOICE xác nhận bản chép và tiếp tục CHAT mà không tạo tác vụ phát âm. Fixture Azure vẫn qua các ca chấm gốc sau xác nhận. |
| T06 · Lease và retention | Lượt Coach hết lease chuyển `UNKNOWN`. Kết quả đến muộn bị loại. Dùng lại mã cũ trả `PRONUNCIATION_OUTCOME_UNKNOWN` mà không gọi provider lại. Dọn metadata cũ hơn 30 ngày giữ replay kết quả phát âm đã lưu. |
| T07 · Nhãn provider | MySQL kiểm tra đổi Gemini → Groq giữ bộ đếm và ghi đúng nhãn attempt mới. Lượt đọc lại Local ghi `LOCAL`. G5 và G6 cập nhật nhãn/phiên bản khi worker claim để phản ánh bộ chấm thực tế. Các nhãn lịch sử chưa xác định được nguồn giữ nguyên. |
| T08 · Log provider | Fixture `400`, `429`, `503` và timeout kiểm tra ánh xạ. Log lỗi có status và mã nội bộ. Marker tổng hợp của response body không xuất hiện trong log. |
| T09 · CSS | `check:ui` qua 29 stylesheet. Chrome kiểm tra màu chip hội thoại và trang lịch sử/kết quả phát âm ở 1.366 px và 390 px. Cả hai màn vừa viewport. |

## Kết quả đã chạy

- `scripts/phase2/test-mysql.ps1` với `G6_AZURE_FIXTURE=true`, `CONVERSATION_PRONUNCIATION_ENABLED=true` và Maven offline. Phát hiện 193 ca, 145 ca qua, 48 ca skip theo điều kiện. Flyway áp mới V36 và nâng cấp V35 → V36 giữ dữ liệu hiện có. Log `.runtime/system-audit-round1/mysql-full.log`.
- `scripts/phase2/test-pronunciation.ps1` qua 5/5 ca. Profile G5 vẫn chạy với V15, ca nâng cấp riêng chạy V12 → V36. Log `.runtime/system-audit-round1/mysql-pronunciation.log`.
- Chạy lại `TurnCoachMysqlTest` trên bản cuối qua 10/10 ca. Log `.runtime/system-audit-round1/mysql-coach-final.log`. MySQL portable đã được dừng sau các phép thử.
- `scripts/phase2/test-admission.ps1 -EvidenceDirectory '.runtime/system-audit-round1/admission'` qua 11/11 ca. Với 48 tác vụ đo mỗi cấu hình và provider giả 100 ms, P95 đặt chỗ lần lượt là 28,77 ms, 55,43 ms, 59,45 ms và 107,81 ms cho `1×1`, `1×4`, `2×1`, `2×4`. Tất cả đạt ngưỡng 500 ms và ít nhất 1 tác vụ/giây. Log `.runtime/system-audit-round1/admission.log`.
- Frontend qua `lint`, `check:ui` và `build` (gồm `tsc -b`). Chrome `138.0.7204.96` qua `practice-regression.mjs`, với JSON trong `.runtime/system-audit-t01/practice-wOY8Df/`. Kiểm tra phối màu và viewport lưu `.runtime/system-audit-t01/pronunciation-layout-EAK9NY/layout.json`. Bằng chứng hồi quy VOICE và COACH lưu trong `.runtime/system-audit-round1/`.
- Python `python -B -X faulthandler -m unittest -v test_regressions` qua 6/6 ca. Bộ kiểm thử dùng model và ASR giả.

## Cấu hình khi chạy

`g6` áp Flyway V36. Các biến `CHAT_EXPLAIN_USER_RPM`, `CHAT_EXPLAIN_GLOBAL_RPM` và `CHAT_EXPLAIN_GLOBAL_CONCURRENT` có mặc định lần lượt 2, 4 và 1. Trần tổng AI vẫn dùng `CHAT_TOTAL_ATTEMPT_LIMIT`. Dịch vụ Python local cần bản có `unscriptedAvailable` trong `/health` để bật chấm VOICE. Các phép thử này chưa đo chất lượng chấm và độ trễ với provider thật hoặc thiết bị thật. [ADR 0026](../../decisions/0026-separate-explanation-admission.md) · [Local](../../../pronunciation-service/README.md)
