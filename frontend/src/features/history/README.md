# history

## Review 28/11/2026

Xem [đánh giá và kiểm chứng](../../../../docs/development/ui/history-review-upgrade.md). Nhóm buổi theo ngày Việt Nam, nhấn buổi đang luyện, hiển thị phạm vi mục và trạng thái nhận xét đang tạo. Xác nhận xóa bằng dialog hỗ trợ bàn phím; phần xóa toàn bộ đóng mặc định. Phân trang giữ size=12, khi đổi trang focus về đầu danh sách. API và chính sách xóa giữ nguyên.

HISTORY-01: lịch sử luyện tập và xóa dữ liệu.

`components/PracticeHistory.tsx` hiển thị lịch sử hội thoại và thao tác xóa theo hợp đồng hiện có. `types.ts` giữ kiểu mục lịch sử; `styles/history.css` sở hữu bố cục danh sách. Quản lý dữ liệu tổng thể nằm tại `features/learning`. Tải dữ liệu, phân trang và client Session/CSRF dùng shared.

## Bố cục 27/11/2026

Tiêu đề Lịch sử luyện tập đồng bộ PageHeading và chiều rộng 1160px. Danh sách có thanh số buổi/trang và nút tải lại; mỗi hàng chia thông tin tình huống, trạng thái/nhận xét và icon xem lại/xóa có tên truy cập. Mobile xếp thông tin trước, trạng thái và thao tác sau; nội dung dài được xuống dòng. Xóa toàn bộ dữ liệu nằm ở panel riêng có đường nhấn danger. Không đổi API, phân trang, CSRF hay bước xác nhận xóa.

TypeScript, ESLint, check:ui và build đạt; còn cảnh báo bundle chính trên 500 kB. Browser với API giả kiểm tra ba trạng thái buổi, phân trang, hủy xóa không gửi request, xóa đúng mục cuối trang chuyển về trang trước, lỗi 503/tải lại; không tràn ngang tại 320/360/768/1440px. Đã rà ảnh desktop/mobile. Chưa kiểm thử backend thật hoặc xóa dữ liệu thật.
