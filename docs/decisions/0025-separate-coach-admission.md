# ADR 0025 — Điều phối góp ý từng câu độc lập với hội thoại

Ngày: 09/12/2026. Trạng thái: chấp nhận. Quyết định này thay phần điều phối COACH trong [ADR 0024](0024-practice-coach-safety.md).

Khi quyết định này được áp dụng, COACH chỉ bắt đầu từ yêu cầu chủ động. Giao diện hiện tự yêu cầu góp ý sau khi người học xác nhận câu nói. Với câu gõ hoặc câu cũ, người học có thể bấm **Phân tích câu này**. Một tác vụ coach đang chạy không chặn gửi chữ, chép lời hoặc kết thúc buổi.

Flyway V35 loại `COACH` khỏi cột sinh `busy_session_id`. Khóa duy nhất theo buổi vẫn bảo vệ các tác vụ hội thoại chính. Coach vẫn kiểm tra chủ sở hữu và giữ khóa tài khoản/buổi trong transaction ngắn để chống gọi trùng. Khi nhận kết quả, backend kiểm tra lại buổi, số lần gọi và lease của đúng tác vụ coach. Kết quả đến muộn sau khi lease hết hạn hoặc buổi bị xóa không được lưu. Kết thúc buổi vẫn cho xem kết quả của yêu cầu góp ý đã gửi.

COACH có hạn mức theo phút và giới hạn tác vụ đang chạy riêng. Các mức mặc định là 2 lượt/phút mỗi người, 4 lượt/phút toàn ứng dụng và 1 lượt đồng thời. Tác vụ hội thoại tiếp tục dùng các ngưỡng `CHAT_USER_RPM`, `CHAT_GLOBAL_RPM` và `CHAT_GLOBAL_CONCURRENT`. `CHAT_TOTAL_ATTEMPT_LIMIT` vẫn là trần chung nếu được bật. Hai nhóm vẫn gọi cùng provider, nên quota do provider áp dụng có thể ảnh hưởng cả hai. Giữ chung khóa admission để kiểm tra và ghi nhận hạn mức nguyên tử.

Áp V35 khi khởi động backend `g6`. Migration giữ các bản góp ý và nhật ký cũ. Các mức coach có thể đặt bằng `CHAT_COACH_USER_RPM`, `CHAT_COACH_GLOBAL_RPM` và `CHAT_COACH_GLOBAL_CONCURRENT`.
