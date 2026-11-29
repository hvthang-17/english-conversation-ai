# Quy ước tổ chức tài liệu

## Kết quả rà soát

Trước khi tổ chức lại, báo cáo refactor backend trộn trong nghiệm thu chức năng; kế hoạch/ma trận nằm rải ở development; mục lục ADR thiếu các quyết định mới; một số đường dẫn UI trỏ tới file chưa có. Tên backend-refactoring lặp trong cùng một hồ sơ khiến đường dẫn dài nhưng khó phân biệt vai trò.

## Nơi đặt tài liệu

| Thư mục | Nội dung |
| --- | --- |
| product/ | Phạm vi, yêu cầu, luồng người dùng |
| architecture/ | Thiết kế hệ thống và quyền sở hữu dữ liệu |
| api/ | Hợp đồng HTTP/DTO/lỗi theo nghiệp vụ |
| decisions/ | ADR có số thứ tự ổn định; không đổi số hoặc xóa lịch sử quyết định |
| development/ | Hướng dẫn chạy, quy ước, kiểm thử và kế hoạch hệ thống |
| development/acceptance/ | Nghiệm thu chức năng G1–G10 |
| development/backend-refactoring/ | Kế hoạch, ma trận và hồ sơ BR-00–15; evidence/ chứa báo cáo/artifact |
| development/phase0/ | Hồ sơ P0 và bằng chứng tái lập |
| development/chat-acceptance/ | Hồ sơ đánh giá hội thoại chuyên biệt/lịch sử |
| development/experiments/, archive/ | Thử nghiệm và phương án đã thay thế |
| research/ | Khảo sát, usability và đánh giá |

## Tên và liên kết

- Dùng tên tiếng Anh kebab-case, nội dung tiếng Việt. README.md là mục lục thư mục; index.md là điểm vào chung.
- Trong hồ sơ backend-refactoring dùng plan.md, profile-matrix.md, persistence-inventory.md; báo cáo giữ mã brNN để tra task và kết quả.
- JSON máy đọc giữ cạnh báo cáo sở hữu, không đưa log/credential/raw artifact runtime vào docs.
- Link Markdown tương đối theo vị trí file. Khi chuyển file phải cập nhật cả link vào/ra và đường dẫn literal trong script; không chỉ đổi cây thư mục.
- Tách trạng thái cuối khỏi bằng chứng lịch sử: không sửa số test hoặc biến một đề xuất cũ thành chức năng đã nghiệm thu. Bàn giao cuối trỏ tới từng báo cáo.
- Di chuyển tài liệu không thay đổi API/schema hoặc hành vi sản phẩm. Không chạy ứng dụng chỉ để xác minh chỉnh tài liệu; kiểm link và đường dẫn tiêu thụ bằng công cụ phù hợp.

Không tạo file rỗng để che liên kết thiếu. Những tài liệu chưa có trong checkout phải được ghi rõ; không suy ra đã nghiệm thu từ tên file.

## Tên hồ sơ đã chuẩn hóa

Trong backend-refactoring/evidence, dùng admission-process-baseline.md cho probe hai JVM lịch sử, implementation-progress.md cho tiến độ theo đợt và regression-test-inventory.md cho danh mục ca hồi quy. Tránh tên chung như admission.md vì dễ nhầm với báo cáo BR-13/BR-14. Các tên có mã ADR/BR/G và artifact JSON được giữ ổn định để tra cứu lịch sử và dùng trong công cụ. Đây là quy ước của dự án, không có một chuẩn tên file bắt buộc chung cho mọi kho tài liệu.
