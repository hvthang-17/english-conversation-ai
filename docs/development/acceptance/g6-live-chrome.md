# G6 · Kiểm thử Chrome với Gemini và Azure thật

Kết quả ngày 10/12/2026 trên Chrome 138 headless và MySQL riêng. Tài khoản thử, câu nhập và WAV đều là dữ liệu tổng hợp. Backend dùng `gemini-3.5-flash-lite` sau khi gỡ Groq.

## Ghi âm, chép lời và chấm phát âm

| Bước | Kết quả quan sát |
| --- | --- |
| Ghi âm và dừng | Hiện bản nghe lại. Chrome chưa gửi âm thanh trước khi người học bấm gửi. |
| Gửi chép lời | HTTP 200, nháp `READY` và có thể chỉnh sửa. Gemini xử lý trong 3,36 giây. |
| Xác nhận | HTTP 200. Câu đã xác nhận xuất hiện trong hội thoại và Gemini trả lời lượt tiếp theo. |
| Kết thúc và xem điểm | Azure Speech trả `SUCCEEDED` sau 2,09 giây. Chrome hiển thị tổng 80,2/100, chính xác 94/100 và trôi chảy 71/100. |

Ba lượt Gemini và một lượt Azure thành công. Trong lần này không gặp `503`. Yêu cầu nhận xét cuối buổi trả `429` vì trần Gemini của ca thử là ba lượt. Điểm Azure vẫn hiển thị.

## Góp ý từng câu và gửi lượt kế tiếp

| Ca | Câu sửa Gemini hiển thị | Đánh giá theo tình huống | Thời điểm gửi lượt mới |
| --- | --- | --- | --- |
| A2 · Gặp bạn mới ở câu lạc bộ | “Yes, this is my first time. My name is Alex, and I like playing football.” | Sửa `are → is` và `likes → like`, giữ ý lần đầu tham gia, tên và sở thích. IPA vẫn ghi `/laɪks/` cho `like`. Gợi ý diễn đạt tự nhiên đổi `like` thành `love`, làm ý mạnh hơn. | Gửi trước khi góp ý trả về 1,63 giây. |
| B1 · Hẹn làm bài nhóm | “I suggest we meet at the library on Thursday at six because it is quieter there.” | Sửa `meets → meet`, giữ địa điểm, giờ và lý do chọn thư viện. | Gửi trước khi góp ý trả về 1,85 giây. |

Ở cả hai ca, Chrome hiện trạng thái đang phân tích và nút gửi vẫn hoạt động. Nhật ký backend xác nhận lần gọi CHAT kế tiếp bắt đầu trước khi COACH hoàn tất. Góp ý và lượt mới đều trả HTTP 200. Cả hai mẫu đạt về bản sửa và việc gửi đồng thời. Chất lượng IPA và độ giữ nghĩa của gợi ý diễn đạt vẫn cần rà riêng.

## Bằng chứng và phạm vi

- Báo cáo và metadata lần chạy VOICE nằm tại `.runtime/chrome-voice-live-1412/report.json` và `attempts.tsv` cùng thư mục.
- Báo cáo và metadata hai ca COACH nằm tại `.runtime/chrome-coach-live-1420/report.json` và `attempts.tsv` cùng thư mục.
- Đây là kiểm tra luồng trên Chrome với mic giả và dịch vụ thật. Các mẫu đơn chưa đủ để tính P95, kết luận chất lượng chung ở A2/B1 hoặc xác nhận thiết bị mic vật lý.

Xem [danh mục nghiệm thu](README.md), [biên bản tích hợp G6](g6-conversation-acceptance.md) và [hướng dẫn kiểm thử](../testing.md).
