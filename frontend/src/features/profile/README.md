# Profile

PROFILE-01 đã triển khai: api/profile-api.ts kiểm tra response/get/save, components/ProfileForm.tsx chỉnh hồ sơ owner-only. Form dùng cùng Session/CSRF client, không gửi userId để xác định owner. Xem docs/api/profile-catalog.md từ root.

## Giao diện

Áp dụng [quy chuẩn](../../../../docs/development/interface-design-standard.md), CSS riêng tại `profile.css`; không ghi đè selector profile trong global.css. Thông tin học tập chiếm vùng chính, chia nhóm thông tin cá nhân, mức luyện, mục tiêu và chủ đề. Ảnh đại diện nằm trong nhóm “Thông tin của bạn”, bên trái tên hiển thị; lịch luyện tập nằm bên dưới form hồ sơ. Lưu ảnh và lưu hồ sơ là hai thao tác riêng, không gộp request.

Cập nhật 27/11/2026: ProfileAvatar không tạo form lồng nhau, nút lưu/xóa ảnh có type button; chọn ảnh không bắt buộc khi lưu hồ sơ. Browser API giả xác nhận ảnh nằm trái tên, không tràn tại 320/360/768/1440px, tải/xóa ảnh chỉ gửi request avatar và giữ tên đang nhập. TypeScript, ESLint, check:ui và build đạt; build vẫn cảnh báo bundle chính trên 500 kB. Chưa xác minh lưu trữ backend thật trong lượt này.

A2/B1 là radio native có mô tả và focus; chủ đề và ngày luyện là checkbox có nền chọn cùng nhãn. Ngày hiển thị T2–CN nhưng tên truy cập giữ đầy đủ. Ảnh dùng placeholder khi chưa có; định dạng và giới hạn nằm cạnh vùng ảnh. Không hiển thị điểm đánh giá năng lực hay tiến độ giả.

## Thiết kế và kiểm chứng trước đây — 25/11/2026

Giữ teal, sáu màu nền tảng, Be Vietnam Pro và thang khoảng cách của quy chuẩn. So sánh form dài kèm aside giải thích với form chính và cột cài đặt: chọn phương án hai để tận dụng chiều ngang, đưa giải thích trình độ ngay vào nơi chọn. Điểm nhấn là cặp A2/B1; các khối còn lại dùng nền trắng, viền và tiêu đề đơn giản, không gradient/bóng trang trí. Mobile ưu tiên tên, trình độ, mục tiêu và nút lưu trước phần ảnh/lịch. Trang cài đặt nhiều nội dung vẫn cuộn tự nhiên.

```text
Desktop: [Thông tin học tập | Ảnh đại diện]
         [                 | Lịch luyện tập]
Mobile:  [Thông tin học tập]
         [Ảnh đại diện]
         [Lịch luyện tập]
```

TypeScript, ESLint và Vite build đã chạy thành công. Browser dùng API mock riêng: lưu hồ sơ, đổi A2/B1, lưu lịch; lỗi theo trường vẫn giữ dữ liệu; tải/xóa ảnh mẫu; lỗi tải lịch và thử lại. Khi tải lịch lỗi, không tiếp tục hiển thị “Đang tải lịch”. Câu chữ email theo yêu cầu hiện tại: phụ thuộc dịch vụ nhắc học, không yêu cầu xác minh email độc lập.

Không tràn ngang ở 320/360/768/1024/1366/1440px; kiểm tra phím mũi tên chuyển A2/B1 và focus nhìn thấy; tăng chữ gốc 200% trên mobile không tràn. Đã bật reduced motion, xem ảnh desktop/mobile tại `.playwright-mcp/profile-redesign-desktop.png` và `profile-redesign-mobile.png` ở gốc repo. Mock không chứng minh lưu backend/storage hoặc SMTP thật; chưa nghiệm thu screen reader, bàn phím ảo/thiết bị thật và mọi cặp tương phản. Không thêm dependency, cấu hình hoặc migration.

## Nâng cấp bố cục — 26/11/2026

Áp dụng skill frontend-design. Giữ Be Vietnam Pro local và sáu màu `#F3F7F8`, `#FFFFFF`, `#193747`, `#516875`, `#17687A`, `#E5F1F4`. So sánh bố cục hai cột dài hiện có với form chính rộng và nhóm thiết lập bên dưới: chọn phương án sau để radio trình độ, mục tiêu và chủ đề không bị chật. Tự rà soát giữ cặp A2/B1 làm điểm nhấn, không bổ sung thống kê hoặc thẻ tiến độ giả.

```text
Thông tin học tập
  Giải thích nhóm | Tên hiển thị
  Mức muốn luyện  | A2 / B1
  Mục tiêu        | Nội dung / số phút
  Quan tâm        | Chủ đề
                                    Lưu hồ sơ
Ảnh đại diện      | Lịch luyện tập
```

Giải thích nhóm đặt bên trái trên desktop, chuyển lên trên ở mobile; các đoạn căn trái. Phần lịch có bảy ngày cùng hàng khi đủ chỗ, giờ và múi giờ cạnh nhau; mobile xếp lại để không ép nhỏ control. API, validation, Session/CSRF, thông báo cập nhật header và ba luồng lưu độc lập được giữ nguyên.

TypeScript, ESLint, Vite build và diff check đạt. Browser fixture đã thử lưu hồ sơ, đổi A2/B1, lưu ngày/giờ lịch với payload cũ; lỗi theo trường giữ nội dung đang nhập. Dùng phím mũi tên đổi radio, tăng chữ gốc 200% trên mobile không tràn. Không tràn ngang ở 320/360/768/1199/1200/1440px. Đã xem ảnh desktop và phần đầu mobile tại `.playwright-mcp/profile-upgrade-desktop.png`, `profile-upgrade-mobile-top.png`; ảnh toàn trang mobile lưu ở `profile-upgrade-mobile.png`.

Chưa kiểm thử backend/storage/SMTP thật trong lượt chỉnh này; luồng tải/xóa ảnh không đổi logic và chưa được thử lại trong lượt này. Không thêm dependency, migration hoặc gọi nhà cung cấp AI.
