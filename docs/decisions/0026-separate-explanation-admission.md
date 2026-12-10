# ADR 0026 — Điều phối giải thích câu AI độc lập với hội thoại

Trạng thái: Chấp nhận ngày 09/12/2026.

## Bối cảnh

EXPLAIN dùng chung khóa buổi và hạn mức với lượt học chính. Khi GET trạng thái lỗi tạm thời, giao diện giữ trạng thái đang giải thích và khóa thêm thao tác của học viên. [Bằng chứng T01](../development/acceptance/system-audit-baseline.md)

## Quyết định

- V36 loại EXPLAIN khỏi `busy_session_id` và bộ đếm theo phút/đồng thời của hội thoại. EXPLAIN có mặc định 2 lượt/phút mỗi người, 4 lượt/phút toàn ứng dụng và 1 lượt đang chạy. Backend trả `EXPLANATION_QUOTA` khi chạm hạn mức riêng. COACH giữ hạn mức riêng đã chốt trong ADR 0025.
- Các nhóm vẫn đặt chỗ dưới cùng khóa admission. `CHAT_TOTAL_ATTEMPT_LIMIT` áp dụng chung khi được bật. Phạm vi đếm lượt hiện hành được cập nhật tại [ADR 0027](0027-gemini-only.md).
- Kết quả giữ theo câu AI đã yêu cầu. Gửi trùng hoặc đọc lại trả trạng thái đã lưu. Câu cũ, buổi đã đóng và tài khoản khác vẫn chịu kiểm tra theo hợp đồng API. Buổi có thể kết thúc trong lúc EXPLAIN chạy. Kết quả đến sau khi kết thúc chỉ ghi tình trạng lần gọi và kết thúc tác vụ với `PRACTICE_ENDED`.
- Kiểm tra lease EXPLAIN trước đọc lại hoặc hoàn tất. Tác vụ đã hết lease trả `UNKNOWN` và cần người học xác nhận theo hợp đồng nếu muốn gọi lại. Giao diện khôi phục GET có giới hạn khi lỗi tạm thời và cung cấp nút tải lại khi cần.

## Hệ quả

Tổng số lần đồng thời có thể tăng theo cấu hình ba nhóm. Các log kỹ thuật lưu provider thực của lần gọi và status HTTP an toàn, nên việc theo dõi cấu hình và quota vẫn dùng được sau khi đổi provider. Dữ liệu cũ mang nhãn mặc định giữ nguyên khi không xác định được nguồn thực. [API](../api/practice.md#giải-thích-câu-ai) · [ADR 0025](0025-separate-coach-admission.md)
