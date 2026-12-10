# ADR 0024 — Hạn mức và lưu kết quả góp ý từng câu

Ngày: 09/12/2026. Trạng thái: chấp nhận.

Phần điều phối và hạn mức COACH được cập nhật bởi [ADR 0025](0025-separate-coach-admission.md). Các quyết định còn lại về lưu trữ, đọc lại và bảo vệ audio tiếp tục áp dụng.

## Bối cảnh

Các luồng coach mới gọi trực tiếp provider, chưa dùng admission/quota và chưa lưu kết quả để chống gọi trùng. Provider local tự lấy khóa Groq và gửi bản ghi ra ngoài chỉ vì khóa có sẵn.

## Quyết định

Phần ASR ngoài bên dưới mô tả cấu hình tại thời điểm ban hành. [ADR 0027](0027-gemini-only.md) cập nhật quyết định này.

- COACH dùng `AiRequestCoordinator` và hạn mức AI chung, ghi attempt/usage. Một câu người học có một tác vụ; kết quả hợp lệ lưu tại `practice_coach_results` (V34), gọi lại trả kết quả đã lưu. Retry thất bại xác định được chỉ trong giới hạn số lần/cooldown hiện có. UNKNOWN hoặc lease hết hạn không tự gọi lại.
- Đọc lại để chấm phát âm cần `clientRequestId`. Đặt chỗ hạn mức ngày người dùng và provider chung với G5 trước khi gọi. Khóa tài khoản/buổi trong transaction ngắn, gọi provider ngoài transaction. Cùng mã/nội dung phát lại kết quả; khác nội dung trả 409. Lần thất bại không tự gọi lại; bản thu mới dùng mã mới và quota mới.
- Chỉ lưu output coach sau khi kiểm tra object, trường bắt buộc, kiểu, độ dài và mã trình độ. Không suy ra nhận xét tích cực từ dữ liệu thiếu.
- Bảng kết quả gắn với buổi, tin nguồn và request. Xóa buổi/xóa dữ liệu học xóa cả kết quả. Completion kiểm tra lại owner/attempt; không tái tạo dữ liệu đã xóa.
- Audio đọc lại dùng kho tạm phát âm hiện có, dọn sau xử lý; sweep orphan thử lại khi dọn lỗi. Micro dừng khi rời màn hình, khi lỗi hoặc đủ 30 giây.
- ASR Groq trong dịch vụ local mặc định tắt. Chỉ `PRONUNCIATION_GROQ_ASR_ENABLED=true` cùng `GROQ_API_KEY` trong môi trường mới cho phép gửi audio. Không tự đọc `.env`. Không có transcript thì để trống, không thay bằng câu mẫu. Giao diện thông báo khả năng xử lý bên ngoài trước thao tác.

## Hệ quả

Frontend/backend cần cập nhật cùng nhau do trường bắt buộc mới khi chấm đọc lại. Profile g6 chuyển Flyway target V34; không sửa migration đã áp dụng. Mock không xác minh chất lượng model hoặc retention của Groq; bật live vẫn cần phạm vi được cấp riêng.
