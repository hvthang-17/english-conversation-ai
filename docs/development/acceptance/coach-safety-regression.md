# Kiểm chứng sửa lỗi coach và phát âm local

Ngày kiểm chứng: 09/12/2026. Mốc mã kéo về: `566a292`; các sửa lỗi sau đó chưa commit/push.

## Phạm vi

Áp dụng [ADR 0024](../../decisions/0024-practice-coach-safety.md): admission/quota và replay cho COACH, quota ngày và mã chống trùng cho đọc lại phát âm, kiểm tra output, dọn micro, khôi phục polling, ánh xạ DTO điểm và tách cờ cho ASR Groq. `recognizedText` không dùng câu mẫu làm lời nhận dạng.

## Kết quả đã chạy

| Kiểm tra | Lệnh/phương pháp | Kết quả |
| --- | --- | --- |
| Backend đầy đủ và MySQL riêng | `$env:MAVEN_ARGS='-o'; .\scripts\phase2\test-mysql.ps1` | BUILD SUCCESS; 182 ca, 129 chạy thành công, 53 bỏ qua theo điều kiện môi trường; không failure/error |
| Migration | Trong bộ MySQL trên | Database rỗng lên V34; V16 → V33 → V34 giữ tài khoản/hồ sơ/transcript/catalog đã chỉnh; migrate lại không tạo thay đổi |
| Phát âm G5 | `.\scripts\phase2\test-pronunciation.ps1` | 5 ca qua; V12 → V34; Azure giả lập |
| Frontend | `npm run lint`, `npm run typecheck`, `npm run build` | Qua với Node 24.19.0 |
| Python offline | `python -m unittest -v test_regressions` tại `pronunciation-service` | 5 ca qua; không tải model, HTTP giả lập |
| Chrome headless | Fixture API, MediaRecorder/getUserMedia/decoder giả lập | Dừng mic khi unmount/quyền trả muộn; tự dừng 30 giây; điểm `accuracy=60` phân loại đúng; gửi mã chống trùng; phục hồi polling sau lỗi mạng; không tràn ngang tại 390px |
| Tài liệu | Kiểm tra liên kết local trong ADR/API/kiến trúc/README dịch vụ; `git diff --check` | Qua |

Các ca COACH mới kiểm tra: gọi trùng không tăng provider call, usage được ghi, owner/quota bị chặn trước dispatch, output sai không thành nhận xét tích cực, UNKNOWN không tự gọi lại, completion sau xóa buổi bị chặn, quota phát âm được dùng chung, audio được dọn khi provider lỗi. Provider trong test từ chối chạy trong DB transaction.

Log local: `.runtime/coach-full-verify.log`, `.runtime/coach-g5-regression.log`. Browser fixture một lần tại `.runtime/coach-browser.mjs`; dữ liệu đều tổng hợp.

## Triển khai và giới hạn

Profile g6 áp Flyway V34 khi khởi động. Cập nhật frontend/backend cùng nhau vì `coach-practice` yêu cầu `clientRequestId`. ASR Groq trong Python mặc định tắt; không thay khóa hoặc bật dịch vụ thật trong lượt sửa này.

Chưa xác minh model phoneme thực, chất lượng nhận xét/điểm, thiết bị micro thật, trình duyệt khác hoặc retention provider. Không gọi Gemini/Groq/Azure thật. Các test tùy chọn bị bỏ qua không được coi là đã nghiệm thu.

## Kiểm chứng điều phối COACH tại V35

[ADR 0025](../../decisions/0025-separate-coach-admission.md) cập nhật phần điều phối ở trên. Kiểm thử MySQL giữ tác vụ COACH đang chờ provider giả và xác nhận cùng buổi vẫn gửi chữ, chép lời và kết thúc được. Kiểm thử hạn mức xác nhận lượt góp ý không tính vào hạn mức theo phút của chat. Hết hạn góp ý trả `COACH_QUOTA`, trong khi trần tổng AI vẫn áp dụng. Nâng cấp từ V34 giữ hàng `practice_coach_results` và giải phóng khóa bận của tác vụ coach cũ.

Chrome với API giả xác nhận mở buổi, chọn câu và nhận lượt mới không gửi yêu cầu góp ý. Bấm **Phân tích câu này** tạo đúng một yêu cầu và có thể gửi câu tiếp theo trước khi nhận kết quả. Kiểm tra lại luồng VOICE thủ công cũng qua.
