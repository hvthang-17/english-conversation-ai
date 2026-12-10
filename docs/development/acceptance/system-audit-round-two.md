# Nghiệm thu Đợt 2 sau rà soát hệ thống

Phạm vi T10–T17. Kiểm thử dùng dữ liệu tổng hợp, schema MySQL riêng và dịch vụ giả. Các số đo dưới đây là số đo local. [Kế hoạch](../system-audit-remediation-plan.md) · [Baseline T01](system-audit-baseline.md)

| Task | Thay đổi và bằng chứng |
| --- | --- |
| T10 · Thống kê quản trị | Cửa sổ trượt dùng cùng đồng hồ UTC của MySQL với timestamp trên các hàng. Fixture xác định rõ cận dưới bao gồm và cận trên loại trừ, giữ kiểm tra số lượt, retry, quota và quyền. Ca lỗi cũ chưa được tái hiện ổn định, nên nguồn chính xác của lần lỗi cũ còn chưa xác định. |
| T11 · Đăng nhập | Khi `auth/me` trả `401`, form hiện trước khi có tính năng. Sau đăng nhập, ứng viên chuyển hướng dùng danh sách tính năng đã tải. Workspace học, hội thoại, phát âm và thống kê có các gói tải riêng. Chrome build cuối giảm JS/CSS gzip từ 159.727 xuống 87.756 byte. Median mobile từ 1.799 xuống 1.383 ms, dải 1.053–1.403 ms với năm mẫu. Khi cố ý làm `system/features` chậm 2 giây, form loopback hiện sau median 59 ms (54–77 ms). |
| T12 · Hàng đợi phát âm | Python đưa ASR và suy luận vào worker thread, giữ một tác vụ chấm đồng thời mỗi tiến trình. Fixture xác nhận tác vụ asyncio khác tiếp tục chạy trong lúc ASR giả chờ 250 ms. Spring lấy tối đa bốn lượt mỗi vòng và giữ claim, quota theo lượt. Phép đo tám job với repository giả, provider 100 ms và delay 2 giây giảm thời gian chờ của job cuối từ 14.858 xuống 2.826 ms. |
| T13 · Heartbeat | Đối soát toàn bộ lịch sử một lần theo múi giờ hiện tại để giữ huy hiệu của dữ liệu cũ. Các heartbeat sau chỉ đọc bốn ngày địa phương gần nhất và phần khoảng học chồng biên. Fixture 1.000, 10.000 và 50.000 khoảng đọc 49 hàng ở đường xử lý mới. Tổng thời gian và lịch sử trên dashboard vẫn dùng dữ liệu toàn kỳ. |
| T14 · Chỉ mục cửa sổ thời gian | V37 thêm chỉ mục phủ cho `messages(sender, created_at)` và `review_attempts(reviewed_at)`. Mỗi bảng fixture có 100.000 hàng trên 365 ngày. EXPLAIN ANALYZE đọc 137/274 mục chỉ mục cho cửa sổ một ngày, thay vì 100.000 hàng/mục mỗi bảng. Với 7, 30 và 90 ngày, lần lượt đọc 959/1.918, 4.110/8.220 và 12.330/24.660. |
| T15 · Learner memory | Truy vấn mục tiêu và lỗi cũ chạy trước khi lấy khóa admission, theo ID chủ tài khoản từ phiên. Tạo buổi, gửi TEXT, xác nhận VOICE, HINT và retry dùng dữ liệu chuẩn bị trước. Kiểm tra phiên, chủ sở hữu, trạng thái và claim vẫn chạy trong vùng khóa. |
| T16 · Đăng nhập và khóa tài khoản | Kiểm tra giới hạn 120 yêu cầu/giờ theo địa chỉ kết nối trước khi băm. PBKDF2 chạy trước khi lấy khóa ghi. Sau khi khóa lại, so mật khẩu băm, phiên bản bảo mật và trạng thái trước khi cấp phiên. Test mô phỏng phiên bản đổi trong lúc băm và xác nhận phiên cũ bị từ chối. |
| T17 · Nhắc học | Đọc các ngày của mỗi lịch cùng truy vấn phân trang và giữ kiểm tra phiên bản khi xếp gửi. Fixture 10.000 lịch ở 50 trang giảm từ 20.050 xuống 50 truy vấn đọc, chưa tính lần đọc trang rỗng cuối ở cả hai phía. Phép đo MySQL loopback khoảng 2.407 ms → 30 ms. Phép đo chỉ đọc ngày và lịch, chưa gồm xử lý múi giờ, cập nhật hay gửi thông báo. |

## Phạm vi số đo

- So sánh Chrome dùng cùng viewport, CPU, mạng, cache và cách lấy mẫu như T01. Kết quả build cuối ở `.runtime/system-audit-t01/login-wEAAox/` và `.runtime/system-audit-t01/login-rpXS6T/`. Ba ca hồi quy hội thoại qua trên build cuối, tại `.runtime/system-audit-t01/practice-HmMPz7/`.
- Câu SQL và kết quả của T13, T14 và T17 nằm trong `.runtime/system-audit-round2/`, gồm `queries.sql`, `query-performance.tsv`, `reminder-queries.sql` và `reminder-performance.tsv`.
- Số liệu SQL đo thời gian thực hiện truy vấn. Thời gian giữ khóa tài khoản dưới tải đăng nhập hoặc heartbeat đồng thời và P95 admission theo kích thước learner memory riêng vẫn cần đo. Số đo hàng đợi dùng worker Spring thật với persistence và provider giả. Thời gian nạp model lạnh/nóng, hàng đợi triển khai và SMTP thật nằm ngoài các lần chạy này.

## Kết quả kiểm thử

- MySQL tổng chạy hai lần trên schema mới. Lần đầu có 139 ca qua và 54 ca skip. Lần sau có 140 ca qua và 54 ca skip, gồm kiểm thử thu hồi phiên bản xác thực trong lúc băm. Ca thống kê quản trị chạy riêng qua 3/3. Hai lần tổng và lần chạy riêng đều có 0 lỗi.
- Bộ tài khoản MySQL qua 14/14 và bộ G5 qua 5/5. Bộ G5 xác minh nâng từ V12 lên V37 và chạy chức năng trên profile cũ. Python offline qua 7/7. Frontend qua lint, `check:ui`, build và ba ca Chrome của Đợt 1.
- Admission qua 11/11. Trên bốn cấu hình chuẩn với 48 tác vụ mỗi cấu hình và provider giả 100 ms, P95 đặt chỗ lần lượt là 25,93 ms, 45,90 ms, 27,43 ms và 41,29 ms. Đây là workload hội thoại chuẩn, chưa tách riêng nhóm tài khoản có lịch sử lỗi dài. Log ở `.runtime/system-audit-round2/admission.log`.
- Bộ kiểm tra cuối qua 8 ca và skip 1 ca Mailpit theo điều kiện. Bộ này gồm benchmark worker với `ROUND2_QUEUE_BENCHMARK=true`, kiểm tra giới hạn đăng nhập, khóa sau khi băm, heartbeat đã đối soát và nhắc học trong ứng dụng. Log ở `.runtime/system-audit-round2/targeted-final.log`.

V37 thêm chỉ mục và cột theo dõi trên `learner_profiles`. Profile `g6` tự áp migration khi khởi động. Profile G5 giữ target V15. [Thiết lập môi trường](../setup.md)
