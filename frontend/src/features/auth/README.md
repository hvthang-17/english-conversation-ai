# Auth

## Review giao diện xác thực

Quên mật khẩu giữ bố cục public hai cột như đăng nhập: phần giới thiệu bên trái và panel khôi phục bên phải (mobile: form trước). Chỉ trang đặt lại mật khẩu qua liên kết email dùng bố cục compact.

Xem [đánh giá chi tiết và kiểm chứng](../../../../docs/development/ui/auth-review-upgrade.md). Form có tab teal, nút hiện/ẩn trong ô mật khẩu, liên kết khôi phục cạnh nhãn, thông báo thành công/lỗi rõ và focus trường lỗi. Khôi phục có trạng thái hoàn tất riêng; vùng xóa tài khoản điều phối focus khi mở/hủy. Không đổi API hay Session/CSRF.

`components/AuthPanel.tsx` hiển thị đăng nhập, đăng ký và đổi mật khẩu; `RecoveryPanel` quản lý khôi phục; `AccountLifecycleActions` quản lý xác nhận xóa tài khoản. `model/user.ts` giữ kiểu và kiểm tra phản hồi tài khoản. App điều phối phiên và trang tại `src/app/App.tsx`; feature không import app. API client và CSRF dùng chung tại shared/api/client.ts.

Giao diện áp dụng [quy chuẩn](../../../../docs/development/interface-design-standard.md). AuthField dùng chung label, trợ giúp, lỗi và hiện/ẩn mật khẩu; styles/auth.css sở hữu biểu mẫu auth. Bố cục public và hội thoại mẫu tĩnh có nhãn thuộc app/layouts/PublicLayout và app/styles/public-layout.css; khôi phục dùng chế độ compact.

Xem [thiết kế và kiểm chứng](../../../../docs/development/ui/auth-interface-improvement.md). Browser dùng API mock, chưa chứng minh tích hợp backend hoặc gửi email thật.

## Trang tài khoản 27/11/2026

Trang sau đăng nhập có PageHeading riêng, chiều rộng 1160px như hồ sơ, thanh thông tin email/vai trò/trạng thái trên nền teal nhạt, form đổi mật khẩu chia phần hướng dẫn và trường nhập, vùng xóa tài khoản tách bằng đường nhấn danger. Hai mật khẩu mới đặt cạnh nhau trên desktop, xếp dọc dưới 768px. Đăng nhập/đăng ký vẫn dùng auth-panel công khai. Không đổi Session/CSRF, submit hay xác nhận xóa.

TypeScript, ESLint, check:ui và build đạt; bundle chính vẫn có cảnh báo trên 500 kB. Browser dùng API giả kiểm tra reflow 320/360/768/1024/1440px, hiện mật khẩu, mở/hủy xác nhận xóa và không có form lồng nhau. Đã rà ảnh desktop; chưa gửi đổi mật khẩu/xóa tài khoản tới backend thật.
