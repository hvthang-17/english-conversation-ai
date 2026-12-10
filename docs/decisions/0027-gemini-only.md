# ADR 0027 · Một nhà cung cấp cho hội thoại và chép lời

Trạng thái: Chấp nhận.

Gemini xử lý hội thoại, chép lời, gợi ý, giải thích và góp ý. Backend nhận khóa và model từ `GEMINI_API_KEY` và `GEMINI_CHAT_MODEL`. Hạn mức AI của ứng dụng đếm các lượt gọi Gemini. Dữ liệu các lượt gọi trước đây giữ nhãn gốc để tra cứu lịch sử.

Azure Speech chấm phát âm trong hội thoại. Dịch vụ chấm phát âm local xử lý bài có câu mẫu bằng model âm vị tại chỗ. Nháp chép lời cần người học xác nhận. Khi Gemini gặp lỗi, người học có thể tiếp tục bằng văn bản.

Quyết định này cập nhật phần ASR ngoài của [ADR 0024](0024-practice-coach-safety.md) và phạm vi đếm lượt AI của [ADR 0026](0026-separate-explanation-admission.md).
