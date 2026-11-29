# Dữ liệu minh họa báo cáo

Bộ seed **chỉ dùng local** trên schema Flyway V33. Dùng học liệu có sẵn để bổ sung hoạt động cho tài khoản riêng, không sửa migration hoặc dữ liệu tài khoản khác. Đây là dữ liệu biên soạn để chụp giao diện, **không phải kết quả nghiệm thu AI hoặc nghiên cứu người dùng**.

## Tài khoản và dữ liệu

| Email thử nghiệm | Vai trò |
| --- | --- |
| `report.a2@example.invalid` | Học viên A2, tài khoản chính để chụp |
| `report.b1@example.invalid` | Học viên B1 |
| `report.admin@example.invalid` | Quản trị viên |
| `report.locked@example.invalid` | Học viên bị khóa để minh họa danh sách quản trị |

Mật khẩu được truyền bằng `REPORT_SEED_PASSWORD`, không có mật khẩu cố định trong mã. Lần chuẩn bị local cho báo cáo lưu thông tin đăng nhập ở `.runtime/report-seed/accounts.json` (đã gitignore). Không chụp hoặc đưa tệp này vào phụ lục công khai.

Bộ dữ liệu gồm:

- Hồ sơ và chủ đề quan tâm; 8 dấu yêu thích/học sau; 20 thẻ sổ tay với thẻ cần ôn và đã nhớ.
- Hai lịch luyện tập, email nhắc tắt; hai kế hoạch tuần; mốc hoàn thành bài và khoảng thời gian học bảy ngày.
- Sáu buổi hội thoại (năm hoàn thành, một bỏ dở), 30 tin nhắn và năm phản hồi có lỗi ngữ pháp, giải thích, đề xuất ôn tập.
- Bốn kết quả nghe với đáp án/lời giải và ba kết quả phát âm **giả lập** có điểm từng từ.
- Bốn phiếu hỗ trợ ở các trạng thái OPEN, IN_REVIEW, RESOLVED, CLOSED; lịch sử trao đổi và thông báo phản hồi.
- Ba thông báo nháp/công bố/lưu trữ; nhật ký minh họa phản hồi phiếu và công bố thông báo.
- Metadata yêu cầu AI dùng provider `MOCK_REPORT`, model `offline-report-fixture`; không dựng token, độ trễ hoặc chi phí giả làm số đo thật.

## Chạy

Yêu cầu: Python 3, JDK 21, MySQL local có V33 và học liệu gốc; mysql client cùng dependency Spring Security đã có trong `.runtime` theo môi trường phát triển của dự án. Không cài dependency mới. Helper Java dùng đúng PBKDF2 của `SecurityConfig`.

`.env` cần có `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`. URL phải trỏ `localhost` hoặc `127.0.0.1`, có cổng và khớp tên schema truyền vào. Biến môi trường của tiến trình ưu tiên hơn `.env`.

Từ thư mục gốc, kiểm tra trước khi ghi:

```powershell
python scripts/report/seed_report.py --database english_conversation
```

Lần đầu, nhập mật khẩu thử nghiệm qua biến môi trường mà không ghi vào script:

```powershell
$reportSecret = Read-Host 'Mật khẩu tài khoản mẫu (12–64 ký tự)' -AsSecureString
$env:REPORT_SEED_PASSWORD = [System.Net.NetworkCredential]::new('', $reportSecret).Password
try {
    python scripts/report/seed_report.py --database english_conversation --apply
    if ($LASTEXITCODE -ne 0) { throw 'Seed không thành công.' }
} finally {
    Remove-Item Env:REPORT_SEED_PASSWORD -ErrorAction SilentlyContinue
}
```

Khi chạy lại với dữ liệu đã có, bản ghi được giữ nguyên; không nhân đôi, không đặt lại mật khẩu hoặc khôi phục trạng thái đã được chỉnh qua UI. Nếu chủ động đổi quyền/trạng thái tài khoản mẫu, script từ chối chạy lại thay vì ghi đè. Việc ghi mới nằm trong một transaction; lỗi trước COMMIT làm rollback. Seed không chạy Flyway, không tắt khóa ngoại, không xóa dữ liệu, không gọi HTTP/AI/SMTP và không tạo tác vụ AI đang chờ.

Backend đang chạy có thể giữ nguyên cấu hình của môi trường người dùng; bộ seed không tự bật hoặc tắt provider. Khi chụp, chỉ mở kết quả đã lưu; không bấm tạo hội thoại, chép lời, chấm mới hay công bố audio nếu chưa có quyền gọi dịch vụ thật.

## Chọn nội dung chụp

| Màn hình | Dữ liệu nên chọn |
| --- | --- |
| Hồ sơ, sổ tay, ôn tập, kế hoạch, tiến độ | Đăng nhập `report.a2@example.invalid` |
| Bài học, từ/câu, hội thoại mẫu | Tám bài gốc A2/B1, không thay đổi học liệu đang dùng |
| Nghe và phát âm | Mở lịch sử/kết quả đã lưu của tài khoản A2 |
| Hội thoại và phản hồi | Mở các buổi có nhãn `[Mẫu báo cáo]` trong lịch sử |
| Phiếu hỗ trợ | Bốn phiếu có nhãn `[Mẫu báo cáo]`; admin mẫu đang phụ trách ba phiếu |
| Thông báo | Bản công bố có nhãn `[Mẫu báo cáo]`, hai tài khoản A2/B1 là người nhận |
| Quản trị tài khoản | Tìm `report.` để hiện cả A2, B1, ADMIN và LOCKED |
| Nhật ký và tác vụ AI | Actor là admin mẫu; provider `MOCK_REPORT` cho dữ liệu dựng sẵn |

Buổi VOICE lịch sử dùng thao tác gõ dự phòng hợp lệ; không có bản ghi gốc hoặc nháp chép lời giả. Màn hình thu âm/xác nhận bản chép cần thao tác micro và môi trường dịch vụ giả lập riêng nếu muốn chụp trạng thái đó. Seed không tạo audio mới hoặc thay file âm thanh học liệu đã có.

Ảnh điểm phát âm, phản hồi AI và thống kê từ dữ liệu này cần chú thích **“Dữ liệu minh họa/giả lập”**. Thống kê quản trị có thể gồm cả dữ liệu local sẵn có; không diễn giải thành số liệu người dùng thật hay chi phí đo được.

## Xác minh

Khi Backend local đã chạy và `.runtime/report-seed/accounts.json` chứa mật khẩu tương ứng:

```powershell
python scripts/report/verify_report.py
```

Công cụ đăng nhập, đọc chi tiết dữ liệu qua API, kiểm tra học viên bị từ chối API admin rồi đăng xuất. Chỉ thao tác xác thực và đọc kết quả đã lưu; không gọi các API tạo AI/email. Kết quả này xác nhận hợp đồng dữ liệu, không thay thế nghiệm thu trực quan trên trình duyệt.
