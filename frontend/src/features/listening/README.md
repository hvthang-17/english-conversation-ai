# Listening

`ListeningScreens.tsx` cung cấp đề nghe trong bài học, danh sách đề/lịch sử, màn hình làm bài, kết quả và vùng công khai đề dành cho admin. `listening-api.ts` giữ hợp đồng request; `listening.css` sở hữu giao diện, dùng token và component chung. Tuân thủ [quy chuẩn UI](../../../../docs/development/interface-design-standard.md) và [API luyện nghe](../../../../docs/api/listening.md).

## Thiết kế 25/11/2026

Giữ teal, sáu màu nền tảng và Be Vietnam Pro theo quy chuẩn. So sánh toàn bộ nội dung trong một danh sách thẻ dọc với phân cấp theo tác vụ: chọn lưới cho đề ngang cấp, hàng cho lịch sử và bố cục trình phát cạnh câu hỏi khi làm bài. Một vùng nhấn ở mỗi bước: hành động bắt đầu trong catalog, câu hỏi khi làm, tổng điểm khi xem kết quả. Không waveform giả, huy hiệu năng lực hay hình trang trí.

```text
Danh sách: [Đề nghe      | Đề nghe]
           [Lịch sử theo hàng     ]
Làm bài:   [Trình phát  | Câu hỏi]
           [            | Nháp / Nộp / Bỏ dở]
Kết quả:   [Trình phát  | Điểm / Lời thoại / Giải thích]
Mobile: trình phát trước nội dung trả lời hoặc kết quả.
```

Desktop từ 1200px dùng hai cột khi làm bài; dưới mốc này xếp một cột. Catalog một cột dưới 768px. Trình phát không tự chạy hoặc ghim đè lên focus. Radio có viền/nền chọn và focus rõ; câu hỏi dùng fieldset/legend. Nút lưu nháp, nộp bài và bỏ dở giữ nghiệp vụ hiện có. Vùng xác nhận bỏ dở thêm “Tiếp tục làm bài” để đóng xác nhận rõ ràng.

Sau nộp, tổng điểm tách khỏi giải thích từng câu; đúng/chưa đúng có nhãn bằng chữ. Lời thoại, đáp án và giải thích chỉ render khi API có result. Bản dịch trong kết quả mở theo yêu cầu bằng details native. Lịch sử tách tên bài, ngày, trình độ, trạng thái và điểm thay vì chuỗi metadata nối dấu chấm.

## Kiểm chứng

TypeScript, ESLint và Vite production build chạy thành công. Playwright dùng API mock và WAV thử sinh trong bộ nhớ; không gọi Azure/Gemini hoặc công khai đề thật:

- Mở đề từ catalog, đổi playbackRate sang 0,75; radio, điền từ, sắp xếp/bỏ mục cuối và ô nghe–viết hiện đúng.
- Lưu nháp, nộp bài, khóa form sau nộp; lời thoại không hiện trước nộp, bản dịch sau nộp mặc định đóng.
- Mở/hủy xác nhận bỏ dở; xung đột 409 khóa nộp và tải lại bản đã lưu mở lại thao tác.
- Audio lỗi có nút thử tải lại, phần trả lời vẫn thao tác được.
- Không tràn ngang màn hình làm bài ở 320/360/768/1024/1366/1440px; phím mũi tên chọn radio và focus rõ. Bật reduced motion, tăng chữ gốc 200% trên mobile không tràn.
- Đã xem ảnh catalog desktop, làm bài desktop và kết quả mobile. Ảnh cục bộ ở `.playwright-mcp/listening-catalog-desktop.png`, `listening-attempt-desktop.png`, `listening-result-desktop.png`, `listening-result-mobile.png` tại gốc repo.

Chưa xác minh backend/storage, chất lượng audio thật, SMTP, screen reader hoặc thiết bị thật; chưa chạy công khai đề admin/provider. Mock không chứng minh tính đúng đắn chấm điểm hoặc tích hợp đầu cuối. Không thêm dependency, cấu hình hoặc migration.


## Nâng cấp card bài nghe 27/11/2026

Dùng frontend-design, giữ Be Vietnam Pro và token teal của dự án. Phần đầu card gồm tai nghe, sóng âm trang trí tĩnh (ẩn với screen reader) và trình độ; A2 dùng primary-soft, B1 dùng warning-soft. Tên bài, hướng dẫn và nút bắt đầu xếp thành các hàng subgrid để thẳng nhau khi nội dung dài ngắn khác nhau. Dùng cùng ListeningExerciseCard cho danh sách Luyện nghe và bài nghe trong chi tiết bài học. Không bổ sung thông tin thời lượng/số câu không có từ API; không đổi logic bắt đầu/tiếp tục, request ID hoặc phân trang.

Kiểm chứng: TypeScript, ESLint, check:ui và build đạt (còn cảnh báo bundle trên 500 kB). Browser API giả: hai card A2/B1 cùng chiều cao, tiêu đề và footer cùng tọa độ; không tràn trang/card ở 320/360/768/1440px; lỗi mở bài hiển thị và nút cho thử lại. Đã rà ảnh desktop. Không gọi API/provider thật.


## Lịch sử gọn và phân trang

Lịch sử dùng danh sách hàng thay card rời: tên bài và thời gian bên trái, trình độ/trạng thái/điểm bên phải. Toàn hàng mở đúng lượt luyện; điểm 0 vẫn hiển thị, mục chưa có điểm dùng nhãn chữ. Thanh meter bổ trợ điểm số, trạng thái có icon và chữ. Mặc định 5 lượt/trang, chọn 5/10/20 gửi size đến API phân trang sẵn có và về trang đầu. Khung danh sách cao tối đa 400px desktop, 420px mobile, cuộn riêng có hỗ trợ focus bàn phím; pagination nằm ngoài khung. Đổi trang hoặc size tạo lại vùng cuộn để về đầu.

Kiểm chứng browser bằng API giả 23 lượt, ba trạng thái, điểm 0/3 và 3/3: đổi 5→10 và sang trang 2 hiển thị 11–20; 10 hàng cao 800px được cuộn trong vùng 398px; không tràn 320/360/768/1440px. Đã rà ảnh desktop. TypeScript, ESLint, check:ui đạt. Không đổi backend/schema, không gọi provider thật.

## Màn hình làm bài nghe
Bố cục hai cột: player có điểm nhấn tai nghe và nền primary-soft; câu hỏi có nhãn dạng bài, tiến độ số câu đã điền (không phải điểm đúng). Mobile một cột, player không sticky. Nhóm lưu nháp/nộp/bỏ dở trong thanh riêng. Giữ logic request, draftVersion, xác nhận bỏ dở và chấm điểm. TypeScript, ESLint, check:ui và production build đạt; cảnh báo bundle trên 500 kB còn tồn tại. Chưa hoàn tất kiểm chứng browser do phiên và fixture không tải được màn hình làm bài.

## Rà soát ngày 28/11/2026
Đã bỏ sóng âm trang trí, chỉnh sticky player, phân cấp kết quả và đáp án, đóng lời thoại mặc định, xử lý câu bỏ trống và khóa thao tác đang gửi. Đã kiểm chứng browser bằng API giả và chạy TypeScript/ESLint/UI/build. Xem [báo cáo chi tiết](../../../../../docs/development/ui/listening-review-upgrade.md).
