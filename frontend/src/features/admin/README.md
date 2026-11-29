# Quản trị hệ thống

ADMIN-01. Workspace dành cho tài khoản ADMIN; backend quyết định quyền trên mọi API. Giữ Session cookie, CSRF, xử lý hết phiên và kiểm tra quyền/owner hiện hành. [Hợp đồng API](../../../../docs/api/admin.md).

## Cấu trúc theo chức năng

```text
admin/
├── components/
│   ├── AdminWorkspace.tsx          # Ghép chức năng, header và menu responsive
│   └── AdminNavigation.tsx         # Điều hướng theo nhóm công việc
├── model/navigation.ts            # Nhãn, icon, nhóm điều hướng và mục dự kiến có kiểu
├── styles/admin.css               # Khung, panel, danh sách và bảng chung trong admin
├── overview/
│   ├── components/AdminOverview.tsx
│   └── styles/overview.css
├── accounts/
│   ├── api/accounts-api.ts
│   ├── components/AdminAccounts.tsx
│   ├── styles/accounts.css
│   └── types.ts
├── materials/
│   ├── components/MaterialAdmin.tsx
│   ├── components/MaterialEditor.tsx
│   ├── model/material-definitions.ts
│   └── styles/materials.css
├── scenarios/
│   ├── components/CatalogAdmin.tsx
│   ├── components/ScenarioEditor.tsx
│   ├── components/ScenarioPreview.tsx
│   ├── model/scenario-fields.ts
│   └── styles/scenarios.css
├── topics/
│   ├── components/TopicList.tsx
│   ├── components/TopicEditor.tsx
│   └── styles/topics.css
└── activity/
    ├── components/AdminActivity.tsx
    ├── model/activity.ts
    └── styles/activity.css
```

`overview` đọc số liệu và dẫn tới công việc. `accounts` tìm email, phân trang, xác nhận khóa/mở hoặc đổi quyền; tài khoản hiện tại không có thao tác tự thay quyền/khóa. `materials` quản lý chủ đề, bài học, từ/mẫu câu, hội thoại, đề nghe và bài phát âm. `scenarios` quản lý tình huống, trình độ và biến thể vai theo chủ đề. `activity` đọc nhật ký quản trị và metadata tác vụ AI; không thêm quyền đọc hội thoại riêng.

Mỗi module sở hữu UI, định nghĩa trường và CSS của chức năng. Chỉ tạo thư mục khi có file thực; dùng import trực tiếp, không file chuyển tiếp hoặc barrel export. Khung dùng lại Brand, Icon, PageHeading; nghiệp vụ dùng API client, useApiQuery, useSpeech và Pagination trong shared. Không import app từ feature. Cấu hình editor học liệu nằm ở model để các loại nội dung dùng chung luồng biên tập, không nhân bản sáu editor giống nhau.

## Hành vi được giữ

- Khung vào qua `AdminWorkspace` và hash `/admin`; lựa chọn chức năng nằm trong bộ nhớ như trước. Không bổ sung router hoặc lưu phiên ở client.
- Thay quyền/trạng thái có xác nhận đối tượng; mỗi mutation lấy CSRF mới, không tự replay. API vẫn kiểm tra quyền, thu hồi phiên và audit.
- Học liệu tạo/sửa nháp, sao chép nội dung công khai thành nháp, công bố/ẩn và xóa nháp; đề nghe giữ endpoint công bố riêng. Nghe thử dùng giọng cục bộ, công bố đề nghe có thể gọi Azure theo cấu hình backend và vẫn có xác nhận.
- Tình huống giữ điều kiện chủ đề mở, A2/B1 và rà chỉ dẫn AI trước khi lưu công khai; giữ tối đa 12 biến thể và tải vai hiện có trước khi biên tập.
- Yêu cầu hỗ trợ và các mục thông báo vẫn ghi rõ chưa triển khai.

## Giao diện và kiểm chứng

Nội dung quản trị cuộn theo toàn trang, không khóa `html`/`body` hoặc giới hạn chiều cao vùng nội dung. Header vẫn sticky; trên desktop từ 1024px, sidebar bám dưới header, cao bằng phần màn hình còn lại và cuộn riêng khi menu dài. Nội dung chính có chiều cao tự nhiên để chụp full-page bao gồm phần cuối trang. Điều hướng tiếp tục đưa trang về đầu khi chuyển mục; mobile giữ menu mở trong luồng trang.

Kiểm chứng sửa cuộn ngày 29/11/2026: trên trình duyệt local với dữ liệu mẫu, chiều cao document ở viewport 1440×900 tăng từ 900px lên 2159px và ảnh full-page có phần công việc cuối trang. Không tràn ngang ở 320/360/768/1023/1024/1440/1920px; chuyển mục đưa trang về đầu, thu gọn sidebar, menu mobile/Escape và focus bàn phím hoạt động. `npm run check:ui` và `npm run build` đạt. Không gọi dịch vụ AI hoặc gửi email trong lần kiểm tra này.

Bổ sung sidebar sticky: ở 1440×700, sidebar giữ vị trí dưới header khi cuộn document; wheel trong sidebar tăng `scrollTop` mà không đổi `window.scrollY`. Đã kiểm tra cuộn tới cuối nội dung, hai phía breakpoint 1023/1024px, thu gọn 80px, menu mobile/Escape và ảnh full-page sau thay đổi; `check:ui` và build đạt.

Giữ token, font local và hướng sáng/teal của ADR 0010. Desktop có menu nhóm và chế độ thu gọn 80px; dưới 1024px dùng menu mở trong luồng trang, đóng bằng Escape. Danh sách tài khoản và nhật ký chuyển sang hàng có nhãn khi thiếu chỗ. Nhóm chức năng dự kiến có thể thu gọn. Không có dependency hoặc API mới.

Thiết kế, kết quả kiểm tra tĩnh, browser fixture và giới hạn tại [biên bản cải tiến admin](../../../../docs/development/ui/admin-improvement.md). Browser mock không thay thế kiểm thử tích hợp MySQL/backend hoặc xác minh quyền phía server.

Quản lý chủ đề dùng `topics/components/TopicList.tsx` và `topics/styles/topics.css` để trình bày bảng/responsive riêng. Query, editor và thao tác vẫn dùng luồng materials hiện có, giữ hợp đồng API.

UI form chủ đề thuộc `topics/components/TopicEditor.tsx`, nhận state và hàm lưu từ MaterialEditor. Form sửa tình huống có ScenarioPreview cho vai mặc định; form thêm tình huống không hiển thị xem trước và dùng một cột nội dung. Các form tách khỏi bảng và trả focus về nút mở khi hủy. [Thiết kế và kiểm chứng scenarios/topics](../../../../docs/development/ui/scenarios-topics-design-upgrade.md).

Hai form thêm chủ đề/tình huống không có bản xem trước, rộng tối đa 960px. Chủ đề chia thông tin hiển thị và thiết lập quản lý; tình huống ghép các trường ngắn, phân biệt hai vai và xếp dọc trên mobile. Quy tắc lưu và công bố giữ nguyên.


Học liệu dùng `materials/model/material-sections.ts` để cấu hình sáu thẻ con. Từ vựng và Mẫu câu gọi chung WORDS với query expressionKind; editor khóa loại tương ứng. Điều hướng bị khóa trong lúc biên tập/xác nhận, mở lại khi hủy hoặc thành công. Cần backend hỗ trợ bộ lọc trước khi dùng frontend mới; không cần migration.


Danh sách các thẻ học liệu dùng `materials/components/MaterialTable.tsx`: cột riêng theo loại, trạng thái và icon thao tác dùng chung. Bảng có caption/header, mobile hàng có nhãn; icon copy phân biệt sao chép nháp với sửa trực tiếp. Dữ liệu cha chỉ có ID được giữ dạng #ID, không suy đoán tên. Quy tắc công bố/ẩn/xóa và bộ lọc không đổi.


Form học liệu dùng nhóm trường từ `materials/model/editor-groups.ts`. Khi tạo/sửa/sao chép, bảng tạm ẩn và MaterialEditor hiển thị độc lập. JSON có chèn mẫu/định dạng, vẫn kiểm tra mảng trước lưu. Tiêu đề form và trường title có ID riêng; ID nút tạo/sửa ổn định để trả focus khi hủy. Không thay đổi payload API.

Bàn biên tập có `materials/components/MaterialPreview.tsx`, hiển thị nội dung đang nhập theo loại; không tự phát audio, gọi AI hoặc lưu dữ liệu. Xem [thiết kế và kiểm chứng nâng cấp](../../../../docs/development/ui/materials-design-upgrade.md).

Accounts tách phần rà soát trước/sau sang `accounts/components/AccountAccessReview.tsx`; AdminAccounts tiếp tục sở hữu tìm kiếm và mutation. [Thiết kế/kiểm chứng accounts](../../../../docs/development/ui/accounts-design-upgrade.md).

Activity hiển thị nhãn tiếng Việt, thời gian UTC và phân trang phía server (12/24/50 mục). Tìm kiếm và lọc chạy trước khi phân trang; thay bộ lọc/kích thước về trang đầu. Cần backend hỗ trợ nhánh `page` của `/audit` và `/ai-attempts`. [Thiết kế/kiểm chứng activity](../../../../docs/development/ui/activity-design-upgrade.md). Điều hướng dùng cấu hình nhóm có kiểu và icon riêng: [thiết kế/kiểm chứng navigation](../../../../docs/development/ui/admin-navigation-design-upgrade.md).

**Yêu cầu hỗ trợ** cho admin nhận, phân công lại và xử lý phiếu. **Soạn thông báo** có lưu nháp, xem trước nhóm nhận, công bố và ẩn. **Hộp thư** dùng chung trạng thái đọc theo chủ phiên. **Tổng quan**, **Nhật ký quản trị** và **Tác vụ AI** dùng chung kỳ thống kê. [API phiếu](../../../../docs/api/support.md#hàng-đợi-quản-trị-g104) · [API thông báo và số liệu](../../../../docs/api/admin.md#thông-báo-g105).


## Rà soát accounts và tinh chỉnh bố cục

Điểm cần sửa: thanh tìm kiếm thiếu điểm nhấn, email/ID rời nhau, bảng nhiều khoảng đệm và breakpoint 1279px chuyển quá sớm sang card. Giữ palette teal và Be Vietnam Pro: vùng tìm kiếm primary-soft, icon trong ô; cụm tài khoản có ký tự đại diện lấy từ email, ID và nhãn Bạn. Vai trò admin có icon shield/màu primary; trạng thái có chữ và màu; nút tải lại/khóa/đổi quyền chỉ icon có tên truy cập. Bảng compact, trên mobile chuyển dòng có label. Xác nhận có vùng trước/sau, tác động thu hồi phiên và nút xác nhận riêng. Không đổi API, phân trang, kiểm tra tài khoản hiện tại hay logic mutation.

Kiểm chứng: TypeScript, ESLint accounts và check:ui đạt; browser fixture kiểm tra mở/hủy xác nhận, focus vùng xác nhận, đổi quyền gửi {role:ADMIN}, khóa gửi {status:LOCKED}, tìm kiếm trống và xóa tìm kiếm. Không tràn 320/360/768/1024/1200/1440px. Đã rà ảnh desktop, xác nhận và mobile. Chỉ dùng API giả, không thay tài khoản thật. Build được chạy riêng; chưa nghiệm thu backend hoặc screen reader toàn diện.

## Nâng cấp announcements

Danh sách thông báo chuyển sang bảng có trích đoạn, nhóm nhận, trạng thái và thời gian; nút mở/sửa chỉ icon. Form chia nội dung và thiết lập, có bộ đếm ký tự; chi tiết và xem trước có vùng nội dung riêng, bước xác nhận công bố rõ ràng. CSS sở hữu trong announcements/styles, giữ mutation/version/request ID và phân trang. Xem [review và kiểm chứng](../../../../docs/development/ui/announcements-design-upgrade.md).

## Nâng cấp Tổng quan

Tách số liệu tài khoản/luyện tập, bổ sung meter hoàn thành và nội dung phổ biến, thu gọn kỹ thuật AI, đưa lối tắt xuống cuối. Giữ API và cách tính. Xem [review chi tiết](../../../../docs/development/ui/overview-design-upgrade.md).

## Nâng cấp support

Hàng đợi dạng bảng, bộ lọc có điểm nhấn, badge trạng thái và icon mở yêu cầu. Chi tiết tách khu vực xử lý và cuộc trao đổi dạng tin nhắn, giữ canWrite/request ID/phân trang. CSS module tại support/styles. Xem [review và kiểm chứng](../../../../docs/development/ui/support-design-upgrade.md).

## Review Chủ đề

Bảng compact và header có điểm nhấn, mô tả tối đa ba dòng ở danh sách. Thêm/sửa đồng nhất không preview, có trạng thái và đếm ký tự; giữ khóa mã sau công bố. Xem [review chi tiết](../../../../docs/development/ui/topics-design-review.md).

## Review activity bổ sung

Thanh lọc có điểm nhấn teal, bảng compact cuộn riêng và sticky header; mã action chuyển sang title, giữ thời gian UTC/reference. Xem [review chi tiết](../../../../docs/development/ui/activity-review-upgrade.md).

## Review materials bổ sung

Tab active đậm và vùng nhận diện loại học liệu, bảng compact, form nhóm trường rõ hơn và công cụ JSON có điểm nhấn. Giữ nguồn WORD/PHRASE và nghiệp vụ. Xem [review và kiểm chứng](../../../../docs/development/ui/materials-review-upgrade.md).

## Review scenarios bổ sung

Vùng chọn chủ đề có điểm nhấn, bảng compact, hai vai phân biệt bằng nền, form làm rõ nhóm vai và trạng thái công khai. Giữ quy trình. Xem [review chi tiết](../../../../docs/development/ui/scenarios-review-upgrade.md).
