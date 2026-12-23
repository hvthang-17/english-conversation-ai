# Ôn bảo vệ English Conversation AI

Bản ôn theo mã nguồn local ngày 17/12/2026, profile g6, Flyway V37. Các ô dưới đây là nội dung cần tự trình bày hoặc thao tác được. Số liệu lấy từ biên bản cũ, chưa đo lại trên bản demo.

## 1. Mở đầu trong 30 giây

“Đồ án giúp người học A2–B1 luyện hội thoại theo tình huống. Người học chọn vai, trả lời bằng chữ hoặc giọng nói, nhận góp ý theo từng câu rồi xem lại cả buổi. Gemini xử lý nội dung hội thoại và Azure Speech chấm phát âm khi được bật. Phần em cần chứng minh là cách hệ thống giữ đúng ngữ cảnh, xử lý từng lượt an toàn và biến kết quả AI thành nội dung có thể xem lại, luyện lại.”

Hãy thay phần cuối bằng đúng phạm vi cá nhân đã làm nếu đây là đồ án nhóm. Chuẩn bị một ví dụ A2 và một ví dụ B1 để minh họa khác biệt về nhiệm vụ, độ dài câu và cách hỗ trợ. A2/B1 là mục tiêu luyện tập, không phải kết luận trình độ.

## 2. Ưu tiên cao nhất — vẽ được ba sơ đồ từ trí nhớ

### Kiến trúc và trách nhiệm

- [ ] Trình duyệt React + TypeScript + Vite → REST /api/v1 → Spring Boot 4.1.2, Java 21 → MySQL. Backend gọi Gemini và Azure. Chỉ ra nơi giữ API key và lý do không đưa key vào bundle frontend.
- [ ] Frontend chia app, features, shared. Lần theo một lần bấm gửi từ PracticeChat hoặc VoiceTurn đến shared/api/client.ts. Giải thích trạng thái đang gửi, nhận phản hồi muộn, chuyển buổi, hủy polling và giải phóng micro.
- [ ] Backend là ứng dụng chia module nghiệp vụ. Controller nhận HTTP, service áp quy tắc và ranh giới transaction, repository dùng JPA hoặc SQL, provider giao tiếp dịch vụ ngoài. Giải thích lợi ích triển khai đơn giản và chi phí khi nhiều tác vụ dùng chung tài nguyên.
- [ ] Phân biệt cấu hình profile, cờ tính năng, biến môi trường và trạng thái dịch vụ bên ngoài. Health UP chỉ xác nhận endpoint ứng dụng phản hồi.

### Trình tự một lượt VOICE

1. Chọn tình huống, vai và mức độ. Backend kiểm tra tài khoản, quyền sở hữu và trạng thái buổi.
2. Người học chủ động bật micro. Khi dừng, frontend chuyển âm thanh sang WAV và gửi chép lời. Gemini tạo bản chép tạm. Khi thành công, giao diện tự gọi confirm để gửi câu. Có bước xác nhận nội bộ dù người dùng không cần bấm thêm.
3. CHAT dùng văn bản đã xác nhận để trả lời. Nếu được bật và đủ điều kiện, Azure UNSCRIPTED đánh giá bản ghi gốc. COACH góp ý nội dung câu. Biết giải thích cách từng kết quả gắn với đúng lượt.
4. Ví dụ Gemini chép “Sir, this is the first time.” nhưng Azure nghe từ đầu là “that”. Hai bộ nhận diện xử lý cùng âm thanh độc lập. Không thể kết luận người học chắc chắn phát âm sai chỉ từ một từ màu đỏ. Nêu ảnh hưởng của tiếng ồn, giọng nói và ngữ cảnh.
5. Phân biệt lỗi chép lời, CHAT, COACH và chấm điểm. COACH lỗi vẫn có thể có câu trả lời và điểm. Nếu micro gặp sự cố, chuyển sang nhập chữ. Nếu Gemini mất dịch vụ, nhập chữ vẫn phụ thuộc CHAT.

Đọc [VoiceTurn.tsx](frontend/src/features/conversation/components/VoiceTurn.tsx), [VoiceDraftService.java](backend/src/main/java/vn/englishconversation/voice/service/VoiceDraftService.java) và [PracticeSessionService.java](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java). Biên bản Chrome cũ có bước nghe lại và gửi thủ công. Demo theo giao diện hiện tại.

### ERD rút gọn

- [ ] Vẽ người dùng → nhiều practice_sessions → nhiều conversation_turns. Mở migration để chỉ đúng khóa nối messages và audio_submissions. Giải thích vì sao tin nhắn, lượt và file tạm có vòng đời khác nhau.
- [ ] Một ai_requests biểu diễn yêu cầu nghiệp vụ, ai_attempts ghi từng lần thực hiện. Phân biệt gửi trùng do mạng với người dùng chủ động thử lại. Giải thích tại sao chống lưu trùng chưa bảo đảm nhà cung cấp chỉ tính phí một lần.
- [ ] Đặt assistant_hints, assistant_explanations, session_feedback và feedback_items vào sơ đồ. Phân biệt dữ liệu bổ trợ với lịch sử hội thoại gửi cho AI.
- [ ] Mở [các migration](backend/src/main/resources/db/migration) V13, V16, V17, V34–V37. Chọn một khóa ngoại, một ràng buộc duy nhất và một index. Giải thích lỗi mỗi ràng buộc ngăn được, truy vấn hưởng lợi, chi phí ghi và cách kiểm chứng bằng EXPLAIN.

## 3. AI và thuật toán cần bảo vệ

| Tác vụ | Câu hỏi phải trả lời được |
| --- | --- |
| CHAT | Prompt đưa vai, mục tiêu, mức độ và lịch sử vào thế nào? Khi ngân sách ngữ cảnh hữu hạn thì ưu tiên gì? |
| TRANSCRIPTION | Bản chép rỗng, quá dài hoặc không rõ kết quả được xử lý ra sao? Khi nào WAV bị xóa? |
| HINT / EXPLAIN | Gợi ý giúp người học trả lời, giải thích giúp hiểu câu AI. Vì sao không tính hai tác vụ này thành lượt nói? |
| COACH | Câu sửa có giữ ý, thì, chủ ngữ và mức độ không? JSON đúng cấu trúc vẫn có thể sai nghĩa hoặc sai IPA. |
| FEEDBACK | Nhận xét cả buổi khác góp ý từng câu ở dữ liệu đầu vào, thời điểm và cách lưu thế nào? |
| Azure | G4 dùng TTS tạo MP3, G5 SCRIPTED có câu mẫu, G6 UNSCRIPTED nói tự do. Phân biệt điểm chính xác, trôi chảy và tổng điểm. |

Cấu hình local lúc rà soát dùng gemini-3.5-flash-lite cho CHAT và gemini-3.1-flash-lite cho COACH. Giải thích mục đích cấu hình độc lập và cách so sánh hai model bằng cùng câu, ngữ cảnh, schema, nhiều lần đo. Một lần 503 chưa đủ quy nguyên nhân cho model. Dịch vụ [Python local](pronunciation-service/README.md) là tùy chọn chấm theo mẫu. Chỉ trình bày là đang dùng nếu đã xác minh cấu hình.

Mở [TurnCoachService](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java) và [GeminiTextProvider](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java). Chỉ ra chỉ dẫn hệ thống, dữ liệu người dùng, JSON Schema và bước kiểm tra nghiệp vụ trước khi lưu. Ví dụ “I like football” đổi thành “I love football” đúng ngữ pháp nhưng tăng mức độ yêu thích. Đây là ví dụ phản biện chất lượng tốt hơn chỉ nói API trả 200.

## 4. Bảo mật, đồng thời và lỗi

- [ ] Mở [SecurityConfig](backend/src/main/java/vn/englishconversation/config/SecurityConfig.java). Giải thích PBKDF2, session cookie HttpOnly, Spring Session JDBC, đổi session ID sau đăng nhập, timeout không hoạt động 30 phút và CSRF khi ghi dữ liệu. Trình bày lý do chọn session cho web cần thu hồi đăng nhập.
- [ ] Phân biệt xác thực, quyền LEARNER/ADMIN và quyền sở hữu từng buổi. Nếu đổi ID trên URL, backend phải kiểm tra lại. AI không quyết định phân quyền.
- [ ] Vẽ ba giai đoạn đặt chỗ trong transaction → gọi provider ngoài transaction → khóa lại và kiểm tra trạng thái trước khi lưu. Nếu người dùng đã xóa buổi, kết quả về muộn không được khôi phục dữ liệu.
- [ ] Đọc [AiRequestCoordinator](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java) và [AiAdmissionService](backend/src/main/java/vn/englishconversation/ai/service/AiAdmissionService.java). Phân biệt giới hạn theo phút, số tác vụ đồng thời và quota bên ngoài. COACH và EXPLAIN có hạn mức nội bộ riêng, vẫn có thể dùng chung quota nhà cung cấp.
- [ ] Phân biệt 401, 403, 429, 502, 503 và timeout. Đối chiếu tác vụ, mã lỗi ứng dụng và lần gọi provider. Khi chưa rõ yêu cầu đã xử lý hay chưa, thử lại có thể tốn thêm quota. Không đưa khóa, cookie hoặc âm thanh riêng tư lên slide.

## 5. Các phân hệ ngoài hội thoại

| Nhóm | Chuẩn bị một thao tác và một quy tắc nghiệp vụ |
| --- | --- |
| G1 | Đăng ký, đăng nhập, quên mật khẩu, hồ sơ và vòng đời tài khoản |
| G2–G3 | Chọn chủ đề, bài học, vai, lưu từ, sổ tay, flashcard và thời điểm ôn lại |
| G4 | Nghe đề đã công khai, tiếp tục bài, nộp, xem lời giải và cách tính điểm |
| G5 | Đọc theo mẫu, nói đuổi, so sánh kết quả và giới hạn số lần chấm |
| G7–G8 | Lộ trình, gợi ý học, tiến độ, thống kê, nhắc học, cách tính ngày và tránh đếm trùng |
| G9–G10 | Hỗ trợ, thông báo, quản lý tài khoản và nội dung, quyền quản trị và nhật ký thao tác |

Đối chiếu [kế hoạch](docs/development/full-system-implementation-plan.md) với [biên bản nghiệm thu](docs/development/acceptance/README.md) và tính năng thực sự bật. Có controller chưa đủ chứng minh toàn bộ nhóm đã nghiệm thu.

## 6. Số liệu nên mang vào phòng bảo vệ

- [ ] [Đo hiệu năng có kiểm soát](docs/development/acceptance/system-audit-round-three.md) dùng 4 lượt làm nóng, 24 mẫu mỗi bước, provider giả chờ 100 ms. P95 là mẫu thứ 23 sau sắp tăng. CHAT có median HTTP 220,87 → 201,28 ms nhưng P95 264,99 → 265,11 ms. Có thể nói trung vị giảm, chưa có bằng chứng đuôi độ trễ HTTP cải thiện.
- [ ] [Chrome gọi thật ngày 10/12](docs/development/acceptance/g6-live-chrome.md) ghi nhận chép lời 3,36 giây, Azure 2,09 giây, điểm 80,2/100 trên WAV tổng hợp. FEEDBACK gặp 429 do trần của ca thử. Đây là một lượt lịch sử, không phải trung bình, độ chính xác hệ thống hay cam kết tốc độ.
- [ ] Chuẩn bị một ca thành công, một ca lỗi và một ca hồi quy. Nêu dữ liệu, kỳ vọng, quan sát và giới hạn. Tách kiểm thử logic bằng mock, tích hợp MySQL, hành vi Chrome và chất lượng AI thật. Xem [hướng dẫn kiểm thử](docs/development/testing.md).
- [ ] Nếu được hỏi hiệu quả sư phạm, trình bày cách đánh giá dự kiến bằng mẫu A2/B1, người chấm độc lập, tiêu chí giữ nghĩa, đúng ngữ pháp, hợp vai, dễ hiểu và tỷ lệ lỗi. Chỉ báo cáo kết quả khảo sát đã có dữ liệu.

## 7. Kịch bản demo 5 phút

| Thời gian | Thao tác |
| --- | --- |
| 0–1 phút | Đăng nhập bằng tài khoản thử, chọn A2, tình huống gặp bạn mới và vai. Nêu mục tiêu giao tiếp. |
| 1–2 phút | Nói “Yes, this is my first time here.” Dừng ghi, chỉ câu chép, phản hồi và điểm phát âm nếu có. |
| 2–3 phút | Nhập “I likes playing football.” Mở góp ý, giải thích vì sao “I like” đúng. Gửi lượt tiếp theo khi COACH đang xử lý nếu kịp. |
| 3–4 phút | Mở gợi ý hoặc giải thích, lưu từ, kết thúc và xem nhận xét. |
| 4–5 phút | Mở lại lịch sử, chỉ dữ liệu đã lưu, nêu một hạn chế và một cải tiến có cách đo. |

Trước giờ bảo vệ, kiểm tra MySQL, cổng 8080, cấu hình model, hạn mức, quyền micro, âm lượng và kết nối mạng. Chuẩn bị video demo, ảnh kết quả đã ẩn dữ liệu và một buổi lịch sử có sẵn. Nói rõ khi chuyển sang bằng chứng ghi trước. Không mở .env khi chia sẻ màn hình.

## 8. Tự vấn đáp không nhìn tài liệu

1. Nếu thay Gemini bằng model khác, phần nào phải sửa và phần nào giữ nguyên?
2. Nếu hai tab gửi cùng lúc, cơ chế nào chống trùng và cơ chế nào giữ đúng thứ tự?
3. Nếu COACH trả về sau khi đã chuyển sang câu mới, vì sao góp ý vẫn gắn đúng câu?
4. Nếu Azure và Gemini nghe khác nhau, đâu là câu dùng để CHAT và đâu là dữ liệu chấm?
5. Nếu JSON đúng schema nhưng sửa sai ý, hệ thống phát hiện được đến đâu?
6. Nếu người học xóa buổi khi AI đang chạy, dữ liệu tạm và kết quả muộn được xử lý thế nào?
7. Tại sao không giữ transaction suốt thời gian gọi Gemini?
8. Tại sao ứng dụng báo UP nhưng hội thoại vẫn lỗi? Phân biệt hết quota với provider tạm thời không khả dụng.
9. Khi số người dùng tăng gấp mười, cần đo gì trước khi tăng pool kết nối hoặc hạn mức?
10. Phần nào do nhóm tự xây dựng, phần nào do API cung cấp? Bằng chứng nào chứng minh giá trị của phần tự xây dựng?
