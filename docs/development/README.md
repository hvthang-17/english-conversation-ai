# Tài liệu phát triển

## Bắt đầu

- [Thiết lập và chạy local](setup.md) — cấu hình môi trường, MySQL, Mailpit, backend và frontend.
- [Quy ước lập trình](coding-conventions.md) và [cấu trúc frontend](frontend-structure.md) — cách tổ chức mã nguồn.
- [Quy chuẩn giao diện](interface-design-standard.md) — yêu cầu khi thay đổi UI.
- [Kiểm thử](testing.md) — lệnh chạy và cách chọn ca theo phạm vi thay đổi.
- [Hướng dẫn công cụ AI](agents.md) — skill, nguồn và cách cập nhật.

## Tiến độ và nghiệm thu

[Kế hoạch triển khai G1–G10](full-system-implementation-plan.md) là nơi theo dõi task và tiêu chí đạt. Các biên bản dưới đây ghi môi trường, kết quả đã kiểm chứng và phần còn chờ.

| Mốc | Tài liệu |
| --- | --- |
| P0 · Nền tảng | [Báo cáo và bằng chứng](phase0/README.md) |
| G1 · Tài khoản và hồ sơ | [Biên bản nghiệm thu](acceptance/g1-account-acceptance.md) |
| G2 · Khám phá nội dung | [Biên bản nghiệm thu](acceptance/g2-catalog-acceptance.md) · [Phiếu rà nội dung](acceptance/g2-content-review.md) |
| G3 · Học liệu và ôn tập | [Biên bản nghiệm thu](acceptance/g3-learning-acceptance.md) |
| G4 · Luyện nghe | [Biên bản nghiệm thu](acceptance/g4-listening-acceptance.md) |
| G5 · Luyện phát âm | [Biên bản nghiệm thu](acceptance/g5-pronunciation-acceptance.md) |
| G6 · Hội thoại AI | [Biên bản tích hợp](acceptance/g6-conversation-acceptance.md) · [Kiểm thử thật trên Chrome](acceptance/g6-live-chrome.md) · [Bộ phiếu đánh giá nội dung](chat-acceptance/README.md) |
| G10.1 · Quản trị tài khoản | [Biên bản nghiệm thu](acceptance/g10-account-admin-acceptance.md) |

## Tài liệu theo chủ đề

- [Kế hoạch chỉnh cấu trúc backend](backend-refactoring/plan.md) — backlog BR-00–BR-15 xử lý bảy vấn đề review về mã nguồn, phân lớp, cấu hình, kiểm thử và quota AI.
- [Kế hoạch sửa lỗi sau rà soát hệ thống](system-audit-remediation-plan.md) — task, thứ tự và tiêu chí nghiệm thu cho các phát hiện về chức năng và hiệu năng.
- [Đặc tả ôn thẻ và học ngắt quãng](../../tasks/prd-spaced-flashcards.md) — yêu cầu, công thức, kế hoạch và tiêu chí nghiệm thu.
- [Thử Azure TTS cho G4](experiments/g4-azure-tts.md) — lệnh thử và kết quả tổng hợp giọng.
- [Thử nghiệm Kokoro](archive/g4-local-tts.md) — hồ sơ phương án TTS đã được Azure thay thế.

Quay lại [mục lục tài liệu dự án](../index.md) để xem yêu cầu, kiến trúc, API và ADR.

## Hồ sơ kỹ thuật

- [Refactor backend: mục lục và bàn giao](backend-refactoring/README.md).
- [Nghiệm thu chức năng: danh mục](acceptance/README.md).
- [Quy ước tổ chức tài liệu](../documentation-guide.md).
