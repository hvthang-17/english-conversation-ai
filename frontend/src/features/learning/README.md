# Learning

## Review 28/11/2026

Xem [đánh giá chi tiết và kiểm chứng](../../../../docs/development/ui/learning-review-upgrade.md). Đồng bộ tab chọn, ngày dễ đọc, trạng thái kế hoạch và nhãn nguồn; thu gọn nút thêm gợi ý. Xóa thẻ dùng dialog để không làm giãn các thẻ cùng hàng, giữ sổ tay chỉ lưu/tra cứu. Trang dữ liệu làm rõ nhóm nội dung và phạm vi giữ lại; xác nhận có focus Hủy. Không sửa API, version, phân trang, heartbeat hay chính sách dữ liệu.

## Rà soát giao diện 27/11/2026

Điểm nhấn màu cho Hôm nay: mục tiêu teal đậm/chữ trắng, mục PLANNED nền warning-soft, COMPLETED nền success-soft, SKIPPED nền surface-muted; vẫn có nhãn chữ và đường nhấn trạng thái. Link mở mục chưa làm dùng primary; gợi ý có icon warning. Thanh tiến độ chỉ xanh success khi tất cả mục hiển thị COMPLETED. Tất cả giới hạn dưới is-today; Lộ trình giữ màu cũ. Browser API giả kiểm tra ba trạng thái, màu computed, không tràn 320/360/768/1440px, chuyển Lộ trình trở lại nền primary-soft; đã rà ảnh desktop. TypeScript, ESLint, check:ui và build đạt, cảnh báo bundle cũ vẫn còn.

Phạm vi đọc gồm Hôm nay/Lộ trình, chọn nguồn học, sổ tay/chi tiết một thẻ, quản lý dữ liệu và StudyHeartbeat/API liên quan. Các điểm cần cải thiện: kế hoạch chưa thể hiện rõ tiến độ, nhiều nút ngang đồng mức; sổ tay có thẻ cao và tiện ích lẫn tác vụ học; dữ liệu chỉ là danh sách liên kết. Giữ palette teal, Be Vietnam Pro, chiều rộng 1160px và token chung; không đổi nghiệp vụ/heartbeat/API/Session/CSRF.

- Hôm nay/Lộ trình: tiêu đề có điểm nhấn, tiến độ tính từ các mục đang hiển thị và chỉ tính COMPLETED vào tử số. SKIPPED vẫn nằm mẫu số để không coi bỏ qua là hoàn thành. Không tự tạo dữ liệu. Múi giờ chỉ dùng tính ngày, không hiển thị tên kỹ thuật. Tác vụ quản lý kế hoạch có phân cấp; thao tác hoàn thành/bỏ qua/sửa từng mục dùng icon có tên truy cập. Form dùng hết chiều rộng, trạng thái nguồn học trải cả hàng.
- Sổ tay: bộ lọc inline, tải lại, thẻ gọn hơn, audio từ cạnh từ/cụm từ. Xem chi tiết khác với lật flashcard trong review; có lối sang Thẻ ghi nhớ. Lịch sử ôn/xóa dùng icon, xác nhận xóa và kiểm tra quiz giữ nguyên. CSS phần chi tiết/audio được giới hạn dưới notebook để vẫn rõ khi dùng thành phần từ review.
- Dữ liệu: tiêu đề nhóm có icon, các liên kết thành ô có mô tả và vùng bấm rõ, xóa dữ liệu tách riêng. Không thay phạm vi xóa, không tự gửi lệnh xóa.

Kiểm chứng: TypeScript, ESLint, check:ui và build đạt; build còn cảnh báo bundle chính trên 500 kB. API giả kiểm tra 12 ca reflow cho today/notebook/data tại 320/360/768/1440px, đánh dấu hoàn thành cập nhật 1/2 thành 2/2 đúng payload, mở form thêm mục/chọn nguồn/hủy, xem chi tiết từ, nộp quiz đúng option và request ID, mở/hủy xác nhận xóa không gửi DELETE. Thử thêm sổ tay lỗi 503/tải lại, sổ tay trống, kế hoạch chưa có và form tạo ở 320px. Đã rà ảnh desktop của ba trang và ảnh mobile Hôm nay/Sổ tay. Chưa kiểm chứng backend/provider thật, toàn bộ screen reader hoặc mọi tổ hợp quyền/cờ tính năng.

Feature này sở hữu Hôm nay/Lộ trình (`LearningPlanScreen`, `PlanSourcePicker`, `StudyHeartbeat`, `api/plan-api.ts`), sổ tay (`components/NotebookPanel.tsx`), quản lý dữ liệu (`components/LearningDataPanel.tsx`) và API sổ tay (`api/notebook-api.ts`). Flashcard từ phản hồi, lịch sử hội thoại và thống kê nằm tại `features/review`, `features/history`, `features/statistics`. `useApiQuery`, `reportError`, kiểu phân trang và `Pagination` nằm trong shared. Dùng client Session/CSRF hiện có. Tuân thủ [quy chuẩn UI](../../../../docs/development/interface-design-standard.md) và [API học liệu/sổ tay](../../../../docs/api/lesson-materials.md).

## Thiết kế 25/11/2026

Giữ teal, sáu màu nền tảng, Be Vietnam Pro và token chung. So sánh dãy nút ngang đồng mức với nhóm tác vụ có phân cấp: chọn nội dung tiếng Anh làm trọng tâm, lật thẻ/quiz là hành động học, lịch sử/xóa là tiện ích tách phía dưới. Giảm độ nổi của nút xóa lặp trên từng thẻ; xác nhận nguy hiểm vẫn có kiểu riêng. Không thêm streak, điểm năng lực hoặc dữ liệu thống kê giả.

```text
Sổ tay: [Lọc trạng thái                       Tổng thẻ]
        [Từ/câu + Lật/Quiz | Từ/câu + Lật/Quiz]
        [Lịch sử / Xóa    | Lịch sử / Xóa]
Thống kê: số liệu hoạt động → ngày luyện / nhận xét / chủ đề / gợi ý.
Dữ liệu: lối vào từng nhóm → vùng xóa và phạm vi rõ ràng.
```

Sổ tay hai cột từ 1200px, một cột khi hẹp; flashcard một cột trên mobile. Lịch sử là hàng dễ quét, không biến thành lưới thẻ. Thống kê có meter kèm số lượt đọc được bằng chữ, giữ diễn giải hoạt động chứ không đánh giá CEFR. Trên mobile, meter xuống dòng để ngày và số không bị ép hẹp.

`styles/learning.css` sở hữu sổ tay và quản lý dữ liệu; biến thể sổ tay được giới hạn trong `.notebook`. CSS chung của danh sách, bộ lọc và control học liệu nằm tại `shared/styles/learning-content.css`; từng feature import trực tiếp phần cần dùng. Không đổi API hoặc vòng đời request. Nghĩa/đáp án vẫn ẩn trước lật, không lộ mặt sau khi làm quiz. Tự phản biện: không dùng bo góc/màu để làm mọi vùng nổi ngang nhau; giữ chữ lớn cho nội dung cần nhớ và hạ thao tác phụ xuống hàng riêng.

Quản lý dữ liệu tách khỏi kiểu panel đăng nhập, dùng PageHeading chung. Link chỉ hiện theo feature đã có. Xóa một buổi giữ thẻ; xóa dữ liệu học tập dọn các nhóm theo hợp đồng nhưng giữ tài khoản, hồ sơ, ảnh và lịch. Không gửi yêu cầu xóa khi mới mở xác nhận.

## Kiểm chứng

TypeScript, ESLint và Vite production build chạy thành công. Browser dùng API mock tách runtime:

- Sổ tay: lật thẻ/ghi đã nhớ, quiz chọn nghĩa/nhận kết quả, không lộ mặt sau trong quiz, xem lịch sử, lọc, mở/hủy xóa thẻ.
- Flashcard: đáp án ban đầu ẩn, Enter để mở, đánh dấu đã nhớ cập nhật danh sách lọc.
- Lịch sử: mở/hủy xác nhận xóa một buổi và toàn bộ dữ liệu; kiểm tra câu chữ phạm vi giữ thẻ/tài khoản. Trang dữ liệu mở/hủy xác nhận; không xóa dữ liệu thật.
- Lỗi tải sổ tay, thử lại về danh sách trống.
- Sổ tay không tràn ở 320/360/768/1024/1440px; review/history/stats/data ở 320/768/1440px. Sổ tay tăng chữ gốc 200% trên mobile không tràn, bật reduced motion, thao tác lật và checkbox bằng bàn phím.
- Đã chụp ảnh các trang tại `.playwright-mcp/learning-*-desktop.png`; ảnh mobile sổ tay và quản lý dữ liệu cùng thư mục ở gốc repo. Đã xem trực quan sổ tay, thống kê và quản lý dữ liệu desktop.

Mock không chứng minh persistence, tính đúng đắn thống kê backend hoặc quyền dữ liệu thật. Chưa nghiệm thu toàn diện screen reader, thiết bị thật và tất cả biến thể phân trang/quiz hết hạn. Không gọi Gemini/Azure, không thêm dependency, cấu hình hoặc migration.

## Nâng cấp ngày 26/11/2026

Áp dụng frontend-design, giữ Be Vietnam Pro local và sáu màu nền tảng `#F3F7F8`, `#FFFFFF`, `#193747`, `#516875`, `#17687A`, `#E5F1F4`. Căn trái nội dung, token khoảng cách và icon chung. So sánh lưới thẻ đồng mức với bố cục theo tác vụ: chọn mục tiêu hiện tại → danh sách việc học → gợi ý, vì kế hoạch có thứ tự ưu tiên và trạng thái thật. Sổ tay giữ lưới từ/câu, còn dữ liệu dùng danh sách liên kết và khu vực xóa riêng.

```text
Hôm nay / Lộ trình
Mục tiêu + ngày + múi giờ + trọng tâm
Việc đã xếp lịch   | Mở / Hoàn thành / Bỏ qua / Sửa
Gợi ý luyện lại    | Mở / Thêm vào kế hoạch

Sổ tay: Lọc trạng thái                 Tổng thẻ
        Nội dung từ/câu | Nội dung từ/câu
        Lật / Quiz     | Lật / Quiz
        Lịch sử / Xóa  | Lịch sử / Xóa
```

Tự rà soát: giữ mục tiêu và trạng thái làm điểm nhấn, bỏ kiểu viền thẻ lồng nhau cho từng việc học. Form kế hoạch có nhóm trường hai cột khi đủ chỗ; mobile một cột. Thanh lọc sổ tay có label riêng; hàng tiện ích nền trung tính phân biệt với hành động học. Selector `.notebook .notebook-entry` bảo vệ padding trước CSS dùng chung nạp từ feature khác. Vùng xóa dữ liệu có viền nhận diện riêng; không đổi xác nhận hoặc tự gửi DELETE.

Kiểm chứng: TypeScript, ESLint, Vite build và diff check đạt. Browser fixture kiểm tra mặt sau ẩn trước khi lật, hiển thị khi lật và ẩn khi mở quiz; chọn/nộp quiz và xem kết quả, lịch sử rỗng, lọc trạng thái. Mở/hủy form sửa kế hoạch; mở/hủy xác nhận xóa dữ liệu không phát sinh DELETE. Sổ tay không tràn ở 320/360/768/1200/1440px; Hôm nay và dữ liệu được thử reflow 360px. Đã xác minh hàng tiện ích nằm trong khung thẻ sau khi sửa cascade.

Ảnh: `.playwright-mcp/learning-upgrade-today-desktop.png`, `learning-upgrade-today-mobile.png`, `learning-upgrade-notebook-desktop.png`, `learning-upgrade-notebook-mobile.png`, `learning-upgrade-data-desktop.png`. Đã xem ảnh Hôm nay desktop và sổ tay desktop/mobile. Dữ liệu fixture không đi vào sản phẩm. Chưa thử đầu-cuối với backend thật hoặc mọi trường hợp kế hoạch hết hạn/xung đột phiên bản; không đổi logic request, idempotency, thời gian địa phương hoặc heartbeat, không gọi provider.


## Sổ tay: bố cục nội dung và thao tác 27/11/2026

Rà soát: ba hàng thao tác rời nhau khiến thẻ dài và khó phân biệt nội dung học với tiện ích. Bố cục mới giữ từ/cụm từ và nút nghe ở đầu, trạng thái và loại thẻ cùng một hàng. Nghĩa, từ loại, phiên âm và ví dụ nằm trong một vùng nền nhẹ; ghi mức nhớ ngay dưới nội dung. Xem/ẩn nghĩa, câu hỏi chọn nghĩa, lịch sử và xóa được gom vào thanh thao tác. Nút câu hỏi, lịch sử, xóa dùng icon có tooltip và tên truy cập. Giữ nghĩa ẩn ban đầu và khi mở câu hỏi; không đổi API, idempotency, lọc/phân trang hay xác nhận xóa. Lưới hai cột trên desktop, một cột khi hẹp.

Kiểm chứng bằng API giả trong trình duyệt: mở nghĩa, nghĩa ẩn khi làm câu hỏi, chọn/nộp đáp án, ghi đã nhớ, mở lịch sử và mở/hủy xác nhận xóa; không tràn trang/thẻ ở 320/360/768/1440px. Đã rà ảnh desktop/mobile. TypeScript, ESLint, check:ui và build đạt; build còn cảnh báo bundle chính trên 500 kB. Không gọi backend/provider thật.

## Điều chỉnh vai trò Sổ tay theo yêu cầu người dùng

Sổ tay chỉ lưu và tra cứu từ/mẫu câu. Hiển thị sẵn FlashcardAnswer, giữ nghe và xóa có xác nhận ở đầu thẻ. Bỏ nút mở nghĩa, chọn nghĩa, ghi mức nhớ và lịch sử trong NotebookEntry, bỏ request ôn/quiz khỏi component. Khu vực review tiếp tục đảm nhiệm ôn tập; dữ liệu và API backend giữ nguyên. Mô tả này thay thế thiết kế tương tác ôn trong sổ tay ở các mục trước.

Backend đã đồng bộ: bỏ GET lịch sử từng mục và POST tạo quiz, dọn DTO/Session quiz, truy vấn phương án và hàm client không dùng. POST attempts và GET spaced vẫn phục vụ review. QUICK_QUIZ chỉ giữ như mã dữ liệu lịch sử, không nhận lượt mới. Không migration hoặc xóa dữ liệu cũ. Biên dịch sạch backend đạt; 6 kiểm thử NotebookService/SpacedReviewSchedule đạt (flashcard, chống trùng, owner, từ chối quiz cũ, lịch ôn); TypeScript và ESLint client đạt. Chưa chạy kiểm thử MySQL thật trong lần dọn này.
