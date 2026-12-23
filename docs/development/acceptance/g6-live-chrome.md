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

## Kiểm tra lại COACH ngày 17/12/2026

Chrome 138 headless, dữ liệu tổng hợp, MySQL riêng trên 3307 và `gemini-3.5-flash-lite`. Các ca này dùng bàn phím để kiểm tra góp ý và gửi tiếp, không gọi Azure. Tổng cộng 11 lần gọi Gemini gồm 8 CHAT và 3 COACH.

| Ca | Góp ý | Lượt tiếp theo |
| --- | --- | --- |
| B1 · Hẹn làm bài nhóm | HTTP 200 sau 6,93 giây. Chrome hiển thị bản sửa `we meets → we meet`, giữ nguyên thư viện, thứ Năm lúc 6 giờ và lý do chọn nơi yên tĩnh. | CHAT thành công sau 4,95 giây, khi COACH vẫn đang chạy. |
| A2 · Câu lạc bộ, lần mở đầu tiên | Gemini trả 503 ở CHAT sau khi người học gửi câu đầu tiên. Ca này dừng trước bước COACH. | Chưa kiểm tra ở buổi này. |
| A2 · Câu lạc bộ, buổi mới | COACH trả `COACH_PROVIDER_503` sau 6,85 giây. Chưa có bản sửa để đánh giá cách dùng “at the weekend”. | CHAT thành công sau 1,37 giây trong lúc chờ COACH. |
| A2 · Thử lại câu lỗi | Khôi phục dữ liệu hội thoại và 4 lần gọi của buổi mới vào schema thử khác. Mở lại lỗi giữ nguyên 4 lần. Bấm **Thử phân tích lại** phát sinh đúng 1 lần, Gemini trả 503 sau 1,59 giây. Chrome báo hết lượt và ẩn nút. | Không gửi thêm CHAT. |

Thời gian trong bảng lấy từ `ai_attempts.latency_ms`. Không có bằng chứng quy lỗi 503 cho nội dung câu hoặc JSON Schema. Kịch bản thử lại thành công sau 503 đã qua với provider giả trong `TurnCoachMysqlTest`. Báo cáo local nằm ở `.runtime/coach-live-v4/`, `.runtime/coach-live-v4-a2/` và `.runtime/coach-v4-retry/` (mỗi thư mục có `report.json` và `attempts.tsv`).

## Đối chứng model qua API ngày 17/12/2026

Từ 23:06:02 đến 23:06:25 giờ Việt Nam, gọi trực tiếp Gemini với câu và lời chào của buổi A2 thứ hai trong bài thử Chrome. Dùng cùng khóa, một nội dung yêu cầu do backend tạo từ `turn-coach-v4`, cùng JSON Schema và giới hạn 1.536 token. Đảo thứ tự ở cặp thứ hai. Đây là phép thử riêng ngoài Chrome, không tính vào 11 lần ở trên.

| Model | Thứ tự gọi | HTTP | Thời gian từng lần |
| --- | --- | --- | --- |
| `gemini-3.5-flash-lite` | 1, 4 | 503, 503 | 1.588 ms, 2.391 ms |
| `gemini-3.1-flash-lite` | 2, 3 | 200, 200 | 6.611 ms, 3.426 ms |

Cả hai lỗi 503 đều có trạng thái `UNAVAILABLE` và dấu hiệu quá tải trong thông báo Google. Hai kết quả của 3.1 qua kiểm tra JSON, đánh giá câu phù hợp, đúng ngữ pháp và từ vựng A2. Trường `correctedSentence` khác nguyên văn trong cả hai lần. Phép đo chỉ lưu cờ so sánh nên chưa xác định được khác biệt về nghĩa. Hai mẫu mỗi model chỉ phản ánh thời điểm thử. Metadata nằm ở `.runtime/coach-model-comparison/results.jsonl`. Có thể [đổi riêng model COACH](../setup.md#gemini-azure-và-kiểm-thử-giọng-nói).

Xem [danh mục nghiệm thu](README.md), [biên bản tích hợp G6](g6-conversation-acceptance.md) và [hướng dẫn kiểm thử](../testing.md).
