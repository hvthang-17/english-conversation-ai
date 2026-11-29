# review

## Rà soát và đồng bộ giao diện hiện tại

Các điểm đã chỉnh sau review: thanh chế độ và lọc trước đây rời nhau, bộ lọc dùng panel chung khá cao, viền thẻ đậm và thông báo lưu đẩy danh sách xuống. Nay thanh chế độ có liên kết sổ tay, bộ lọc inline đi cùng số thẻ/trạng thái lưu và nút tải lại. Thẻ giữ chiều cao hiện tại, ba cột desktop/hai cột tablet/một cột mobile; nhãn từ vựng/mẫu câu và trạng thái nằm ở toolbar. Audio từ ở góc mặt trước, nghĩa được nhấn trọng lượng chữ ở mặt sau. Ôn theo lịch căn giữa cùng nhịp khoảng cách; dialog đầy đủ có tiêu đề từ và nút đóng rõ ràng. Giữ mọi quyết định về lật, audio, icon, kích thước và request đã chốt.

Kiểm chứng lượt này: TypeScript, ESLint, check:ui và build đạt (bundle chính vẫn cảnh báo trên 500 kB). Fixture sáu thẻ, ba trạng thái lọc, gửi FLASHCARD REMEMBERED và SPACED_REVIEW GOOD đúng payload, chuyển sang thẻ kế tiếp, lỗi tải/thử lại/trống. Reflow 320/360/768/1024/1440px không tràn ngang; thẻ trước/sau đều cao 311px. Đã rà ảnh danh sách và lịch ôn desktop, phiên ôn mobile. Không gọi provider, không kiểm chứng lưu backend thật hoặc toàn bộ screen reader.

REVIEW-01: lưu và ôn từ vựng, mẫu câu.

`components/ReviewCards.tsx` hiển thị thẻ từ phản hồi, lật nghĩa và cập nhật trạng thái nhớ. `types.ts` giữ kiểu thẻ và trạng thái ôn; `styles/review.css` sở hữu kiểu flashcard. Tải dữ liệu, phân trang và client Session/CSRF dùng shared. Backend vẫn quyết định quyền và chủ sở hữu.

## Thẻ hai mặt — 27/11/2026

Thiết kế hiện tại sau phản hồi: desktop có ba thẻ mỗi hàng, bấm trực tiếp để lật, không có icon trang trí. Hai mặt cùng khung nội dung 260px; mặt sau không lặp từ tiếng Anh. Audio từ nằm ở mặt trước, audio ví dụ là nút 28px cạnh nhãn Ví dụ. Nghĩa/ví dụ chiếm toàn hàng, từ loại/IPA cạnh nhau. Không cuộn bên trong thẻ; khi nội dung dài vượt khung, nút cộng mở dialog đầy đủ để không mất thông tin. Nút nghe không lật thẻ và playback được dọn khi đổi mặt. Cơ chế tự giãn của bản trung gian đã được thay thế.

Kiểm tra cập nhật: TypeScript, ESLint, check:ui và build đạt (vẫn cảnh báo bundle trên 500 kB). Browser API giả dùng câu “Alright, let's go” với nghĩa, từ loại, IPA và ví dụ; cả hai mặt cao khoảng 311px gồm toolbar/footer tại 320/360/768/1440px, nội dung mẫu vừa khung, không tràn ngang. Đã kiểm tra audio không đổi mặt, mở/đóng dialog cho nội dung dài và rà ảnh mặt sau. Chưa xác minh giọng đọc thật/backend.

Áp dụng frontend-design, giữ Be Vietnam Pro và palette teal. FlipCardFrame dùng chung cho lật thẻ và ôn theo lịch: mặt trước tập trung từ/cụm từ; mặt sau có từ, nghĩa, IPA và ví dụ nếu dữ liệu có. Khung nội dung cao 380px; phần chi tiết cuộn độc lập, không đẩy nghĩa xuống ngoài thẻ. Hai mặt xoay 180 độ; mặt bị che có inert/aria-hidden, nút lật luôn ở toolbar để giữ focus và có aria-pressed. Reduced motion tắt transition.

Nút lật, nghe từ/nghe ví dụ/dừng và đánh giá là icon với title/aria-label. Cần ôn dùng icon history, đã nhớ dùng check. Ôn theo lịch giữ bốn rating AGAIN/HARD/GOOD/EASY, retry cùng request ID và khóa rating khác sau lần gửi lỗi; không đổi thuật toán, hợp đồng hoặc lịch ôn. FlashcardAnswer chỉ mount khi lật sang sau, unmount khi đóng để useSpeech dọn playback như trước.

TypeScript, ESLint, check:ui và build đạt. Browser dùng API giả đo chiều cao trước/sau lật cùng 451px, không tràn ngang tại 320/360/768/1440px, nghĩa dài cuộn trong mặt sau; Enter lật thẻ, gửi FLASHCARD REMEMBERED và SPACED_REVIEW GOOD đúng payload. Chưa kiểm thử backend/provider thật hoặc screen reader đầy đủ.

Đã kiểm tra thêm: retry sau lỗi 503 giữ cùng request ID/rating và khóa rating khác; thẻ thiếu ví dụ có thông báo phù hợp; reduced motion cho transition 0s; chữ gốc 200% ở mobile không tràn ngang. Đã rà ảnh mặt trước/mặt sau desktop và mặt sau mobile. Fixture và ảnh kiểm tra nằm ngoài mã sản phẩm.
