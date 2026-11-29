# statistics

## Review và nâng cấp bố cục

Xem [nhận xét chi tiết và kiểm chứng](../../../../docs/development/ui/statistics-review-upgrade.md). Mục tiêu hôm nay nhấn teal; thời lượng có tổng/ngày cao nhất; tiến độ tách khỏi hàng điểm nghe/phát âm. Nhóm điểm đóng mặc định, kết quả mới nhất trước và vùng cuộn tối đa 280px. Giữ API và cách tính thống kê.

## Thông báo — 27/11/2026

ProgressInbox dùng notifications.css riêng, không phụ thuộc kiểu plan-items. Tiêu đề trang, thanh tổng quan, nhãn chưa đọc/đã đọc, nội dung giữ xuống dòng và footer thời gian/thao tác có phân cấp rõ. Thông báo chưa đọc có đường nhấn teal; số lượng chưa đọc chỉ là trong trang hiện tại. Không tự đánh dấu khi mở, không thêm bộ lọc gây hiểu nhầm phạm vi toàn bộ dữ liệu. Lời nhắc REMINDER giữ liên kết Hôm nay; loại khác hiển thị nhãn Cập nhật.

Giữ request, CSRF và phân trang 20 mục. Browser API giả kiểm tra reflow 320/360/768/1440px, PUT đánh dấu đúng ID, chuyển trang trống và quay lại, lỗi 503/tải lại. Đã xem ảnh desktop/mobile. TypeScript, ESLint, check:ui (25 stylesheet) và build đạt; cảnh báo bundle trên 500 kB vẫn còn. Chưa thử backend thật hoặc screen reader.

STATS-01: thống kê hoạt động.

`components/LearningStats.tsx` hiển thị số liệu hoạt động, chủ đề và gợi ý từ backend. `types.ts` giữ hợp đồng thống kê; `styles/statistics.css` sở hữu metrics và bố cục nội dung. Tải dữ liệu và client Session/CSRF dùng shared; không suy diễn thành chứng nhận năng lực.

## Giao diện thống kê 27/11/2026

Review cho thấy các chỉ số và danh sách ngày xếp liên tục, khó phân biệt thời gian học với lượt hội thoại. Bố cục mới ưu tiên mục tiêu hôm nay và thời lượng, sau đó là tiến độ theo chủ đề, bài hoàn thành/huy hiệu, kết quả nghe/phát âm; hoạt động hội thoại có tiêu đề nhóm riêng.

ActivityCharts dùng SVG/CSS, không thêm dependency. Biểu đồ vòng biểu diễn số giây học hôm nay trên mục tiêu phút; vòng tối đa một lượt, nhãn vẫn hiển thị phần trăm vượt mục tiêu. Không có mục tiêu thì hiện dấu gạch và liên kết đặt mục tiêu, không coi đó là 0% thất bại. Phần trăm làm tròn xuống để không báo đạt trước khi đủ thời gian.

Cột ngày có gốc 0, chiều cao so với giá trị lớn nhất, số liệu và đơn vị hiển thị trực tiếp. Sắp ngày tăng dần mà không sửa mảng API, không tự thêm ngày thiếu thành 0. Chart có vùng cuộn bàn phím trên mobile và details liệt kê đầy đủ số liệu. Thanh tiến độ chủ đề dùng progress có nhãn/count; chủ đề không có bài không dựng tỷ lệ. Nhóm lỗi dùng thanh so sánh số câu thay cho hình tròn vì các nhóm không nhất thiết loại trừ nhau. Không đổi API, request tạo dữ liệu, điểm thưởng hoặc quy tắc đánh giá.

Kiểm chứng: TypeScript, ESLint, check:ui và build; browser API giả có dữ liệu, ngày 0, vượt mục tiêu 133%, không mục tiêu/dữ liệu trống, lỗi tiến độ 503 và tải lại, lọc A2/B1, Enter mở số liệu. Kiểm tra reflow 320/360/768/1024/1440px không tràn ngang. Đã rà ảnh desktop/mobile; chưa kiểm thử backend/provider thật hoặc screen reader. Dữ liệu giả chỉ nằm ở browser tooling.
