# Bài trình bày bảo vệ English Conversation AI

Bản local V37 · Kịch bản nói khoảng 10 phút, demo 5 phút và phần ôn phản biện. Các đoạn trích là lời nói mẫu. Khi bảo vệ nhóm, thay “em” bằng “nhóm em” và nêu đúng phần mỗi thành viên phụ trách.

## Phần 1 · Lời trình bày theo 10 slide

### Slide 1 · Bài toán và mục tiêu — 40 giây

> Kính thưa hội đồng, em xin trình bày đề tài English Conversation AI. Em bắt đầu từ một tình huống đơn giản. Một người học biết từ vựng về sở thích nhưng khi gặp người mới lại khó duy trì cuộc trò chuyện. Sau khi trả lời, người học cũng muốn biết câu của mình có đúng ngữ cảnh và phát âm có dễ hiểu hay không.
>
> Đồ án hướng đến người học A2–B1, giúp họ chọn một tình huống, thực hành theo vai, nhận góp ý rồi quay lại ôn những điểm đã gặp khó khăn.

**Hình nên chiếu** — Một ảnh màn hình có bối cảnh, câu người học và khung góp ý. Dùng dữ liệu thử.

### Slide 2 · Phạm vi và người sử dụng — 50 giây

> Hệ thống có hai nhóm người dùng chính. Người học chọn bài, luyện nghe, luyện phát âm, thực hành hội thoại và theo dõi tiến độ. Quản trị viên quản lý tài khoản, nội dung, thông báo và yêu cầu hỗ trợ.
>
> Ví dụ, ở A2, em giao nhiệm vụ giới thiệu bản thân và nói một sở thích. Ở B1, em có thể mở rộng nhiệm vụ thành giải thích lý do thích môn thể thao đó và đề xuất một hoạt động chung. Đây là hai ví dụ minh họa cách đặt mục tiêu. Hệ thống luyện theo lượt và không cấp chứng nhận CEFR.

**Khi được hỏi về tiêu chí thành công** — Tách ba câu hỏi. Người học có hoàn thành được nhiệm vụ không? AI có phản hồi đúng vai và giữ nghĩa khi sửa câu không? Hệ thống có lưu đúng kết quả và phục hồi được khi xảy ra lỗi không?

### Slide 3 · Kiến trúc và lựa chọn công nghệ — 60 giây

> Giao diện dùng React 19, TypeScript và Vite. React giúp tách khu vực hội thoại, ghi âm và góp ý thành các thành phần có trạng thái riêng. TypeScript giúp kiểm tra kiểu khi phát triển. Dữ liệu nhận từ mạng vẫn cần kiểm tra lúc chạy.
>
> Backend dùng Java 21 và Spring Boot 4.1.2. Em tổ chức một ứng dụng thành các module nghiệp vụ để có thể triển khai chung và dùng transaction cho những thao tác liên quan. MySQL phù hợp với các quan hệ giữa người học, buổi luyện, tin nhắn và kết quả. Backend giữ khóa nhà cung cấp, kiểm soát quyền truy cập và quyết định khi nào được gọi AI.

~~~mermaid
flowchart LR
    UI[React] -->|REST và cookie| API[Spring Security và Controller]
    API --> S[Service nghiệp vụ]
    S --> R[Repository] --> DB[(MySQL)]
    S --> P[Provider] --> G[Gemini]
    S --> A[Azure Speech]
~~~

**Nếu hỏi vì sao chưa tách microservice** — Trong phạm vi đồ án, triển khai chung giúp giảm cấu hình mạng và đơn giản hóa giao dịch. Nếu tải chấm âm thanh tăng cao, em sẽ đo hàng đợi, CPU, bộ nhớ và thời gian gọi ngoài trước khi quyết định tách dịch vụ. Dự án có thêm dịch vụ Python tùy chọn để chấm theo câu mẫu.

### Slide 4 · Dữ liệu và tính nhất quán — 60 giây

> Em chọn buổi luyện làm trung tâm của sơ đồ dữ liệu. Mỗi buổi thuộc một tài khoản và gắn với một tình huống. Trong buổi có các lượt và tin nhắn. Lượt biểu diễn một lần tương tác, còn tin nhắn lưu nội dung từng bên. Bản ghi tạm có vòng đời riêng vì âm thanh cần được dọn sau xử lý.
>
> Với AI, em tách một yêu cầu nghiệp vụ khỏi các lần thực hiện. Khi mạng gặp sự cố, một yêu cầu có thể có nhiều lần gọi. Cách tách này giúp truy vết lỗi và phân biệt một lần thử lại với một lượt học mới.

**Chỉ trực tiếp trên ERD**

| Bảng | Điều cần giải thích |
|---|---|
| users, learner_profiles | Danh tính đăng nhập và thông tin học tập |
| scenarios, practice_sessions | Tình huống được chọn, chủ sở hữu và trạng thái buổi |
| conversation_turns, messages | Thứ tự tương tác và nội dung của từng bên |
| audio_submissions | Bản ghi tạm, trạng thái chép lời và xác nhận |
| ai_requests, ai_attempts | Một tác vụ logic và các lần thực hiện với nhà cung cấp |
| assistant_hints, assistant_explanations | Nội dung trợ giúp gắn với câu AI |
    | session_feedback, feedback_items, feedback_suggestions | Kết quả cuối buổi, chi tiết và gợi ý có thể lưu |

**Ví dụ cụ thể** — Ràng buộc UNIQUE(user_id, client_request_id) trong [V16](backend/src/main/resources/db/migration/V16__conversation_and_feedback.sql) ngăn hai dòng tạo buổi trùng cho cùng người dùng và cùng mã yêu cầu. Ràng buộc này không thể thu hồi một lần gọi API bên ngoài đã phát sinh.

### Slide 5 · Đăng nhập và phân quyền — 50 giây

> Mật khẩu được lưu dưới dạng băm PBKDF2 có salt. Sau khi đăng nhập, Spring Security đổi mã phiên. Trình duyệt giữ cookie phiên, còn trạng thái phiên được lưu qua Spring Session JDBC trên MySQL. Phiên hết hạn sau 30 phút không hoạt động.
>
> Khi người dùng mở lại lịch sử, backend lấy danh tính từ phiên và kiểm tra quyền sở hữu buổi. Nếu một học viên thay ID để đọc buổi của người khác, hệ thống không trả dữ liệu đó. Với các thao tác thay đổi dữ liệu, ứng dụng còn kiểm tra CSRF token.

**Giải thích khi bị hỏi sâu** — HttpOnly hạn chế JavaScript đọc cookie. CSRF token giúp kiểm tra yêu cầu ghi khi trình duyệt tự đính kèm cookie. Đổi mã phiên sau đăng nhập hạn chế việc lợi dụng mã phiên có sẵn. Session phù hợp với ứng dụng web cần quản lý đăng xuất tập trung, đổi lại hệ thống phải duy trì kho phiên. Xem [SecurityConfig](backend/src/main/java/vn/englishconversation/config/SecurityConfig.java).

### Slide 6 · Hội thoại và thiết kế prompt — 80 giây

> Khi người học chọn vai, hệ thống cần xác định AI sẽ đóng vai nào, nhiệm vụ cần hoàn thành là gì và mức độ ngôn ngữ phù hợp. Backend tập hợp bối cảnh, mục tiêu, lịch sử trong giới hạn cho phép và câu mới để tạo yêu cầu gửi Gemini.
>
> Nếu người học nói “I likes playing football”, CHAT có thể tiếp tục bằng câu “Who do you usually play with?”. COACH xử lý một mục tiêu khác là chỉ ra sau “I” cần dùng “like”. Việc tách hai tác vụ cho phép người học tiếp tục hội thoại khi góp ý đang được tạo.
>
> Với phản hồi có cấu trúc, backend yêu cầu dữ liệu theo JSON Schema và kiểm tra kết quả trước khi dùng. Một câu sửa có thể đúng ngữ pháp nhưng thay đổi ý người học. Chẳng hạn đổi “like” thành “love” đã tăng mức độ yêu thích. Đây là lý do cần đánh giá cả ngữ nghĩa.

| Tác vụ | Đầu vào và kết quả cần nhớ |
|---|---|
| CHAT | Vai, trình độ, mục tiêu và lịch sử → lời đáp của nhân vật |
| TRANSCRIPTION | Bản ghi hợp lệ → văn bản nháp |
| HINT | Bối cảnh hiện tại → gợi ý để người học tự trả lời |
| EXPLAIN | Câu AI → cách nói đơn giản hơn và nghĩa tiếng Việt |
| COACH | Câu người học và ngữ cảnh → góp ý cho đúng câu đang xem |
| FEEDBACK | Nội dung buổi → tổng kết, điểm mạnh, lỗi, từ vựng, hướng luyện tiếp |

Cấu hình local khi rà soát dùng **gemini-3.5-flash-lite** cho CHAT và **gemini-3.1-flash-lite** cho COACH. Việc tách cấu hình cho phép đổi model góp ý độc lập. Muốn kết luận model nào ổn định hơn phải đo nhiều lần trên cùng dữ liệu, prompt, schema và điều kiện hạn mức.

### Slide 7 · Giọng nói và chấm phát âm — 80 giây

> Người học bấm bắt đầu, trình duyệt xin quyền micro và thu âm. Khi dừng ghi, frontend chuyển âm thanh sang WAV rồi gửi backend. Gemini chép lời thành bản nháp. Khi nháp sẵn sàng, giao diện tự xác nhận để gửi câu vào hội thoại.
>
> CHAT nhận văn bản đã xác nhận. Nếu tính năng chấm được bật và bản ghi đủ điều kiện, Azure Speech đánh giá bản ghi gốc theo chế độ nói tự do. Vì hai dịch vụ nhận diện độc lập nên câu trong bong bóng chat có thể khác các từ bên dưới. Ví dụ Gemini chép “Sir” nhưng Azure nghe thành “that”. Để đánh giá trường hợp đó cần đối chiếu âm thanh gốc trong điều kiện kiểm thử có sự đồng ý.
>
> Khi luyện đọc theo mẫu, hệ thống đã có câu tham chiếu nên dùng chế độ SCRIPTED. Khi hội thoại tự do, người học được chọn cách diễn đạt nên dùng UNSCRIPTED.

**Phép tính nên nhớ** — VOICE nhận WAV PCM 16-bit, mono, 16 kHz, tối đa 30 giây. Mỗi giây có 16.000 mẫu × 2 byte. Cộng 44 byte header được 960.044 byte. Backend kiểm tra định dạng, kích thước và bản ghi toàn số 0. Giới hạn này dành cho luồng VOICE hiện tại. Xem [hợp đồng âm thanh](docs/api/voice.md).

**Giải thích điểm** — Accuracy phản ánh mức chính xác phát âm theo đánh giá của dịch vụ. Fluency phản ánh độ trôi chảy. Điểm tổng do dịch vụ trả về, tránh tự suy ra công thức trung bình. Điểm của một lượt không đủ để xác định trình độ CEFR.

### Slide 8 · Từ thực hành đến ôn tập — 55 giây

> Sau buổi luyện, người học có thể xem lại nhận xét và lưu nội dung cần ôn. Thẻ lưu một bản sao để khi xóa riêng buổi nguồn, nội dung đã chọn vẫn còn trong sổ tay. Với chế độ ôn cách quãng, lịch tiếp theo phụ thuộc vào mức độ người học tự đánh giá và khoảng cách ôn trước đó.
>
> Ví dụ một thẻ mới được đánh giá GOOD sẽ hẹn sau ba ngày. Nếu lần sau tiếp tục GOOD, khoảng cách tăng lên sáu ngày. Nếu quên và chọn AGAIN, hệ thống hẹn lại sau mười phút. Đây là quy tắc lập lịch có thể kiểm tra trực tiếp trong mã nguồn.

**Điểm cần phân biệt** — Tự đánh dấu nhớ trên flashcard thông thường không tự đổi lịch ôn cách quãng. [SpacedReviewSchedule](backend/src/main/java/vn/englishconversation/review/service/SpacedReviewSchedule.java) dùng INTERVAL_V1, tối đa 180 ngày.

| Mức đánh giá | Khi khoảng trước bằng 0 | Khi khoảng trước là 5 ngày |
|---|---:|---:|
| AGAIN | 10 phút | 10 phút |
| HARD | 1 ngày | 6 ngày |
| GOOD | 3 ngày | 10 ngày |
| EASY | 7 ngày | 15 ngày |

### Slide 9 · Kiểm thử và hiệu năng — 75 giây

> Em chia bằng chứng thành kiểm thử logic nghiệp vụ, tích hợp MySQL, thao tác trên Chrome và gọi nhà cung cấp thật. Dữ liệu giả giúp tái hiện chính xác các lỗi như phản hồi trả sai thứ tự. Để đánh giá chất lượng câu sửa, em cần đọc kết quả thật trong ngữ cảnh.
>
> Trong phép đo CHAT với nhà cung cấp giả, trung vị HTTP giảm từ 220,87 xuống 201,28 mili giây, tương đương gần 9%. Tuy nhiên P95 gần như giữ nguyên quanh 265 mili giây. Vì vậy kết luận phù hợp là thời gian điển hình giảm trong phép thử này. Chưa có bằng chứng các lượt chậm nhất được cải thiện.
>
> Trong một lần thử Chrome gọi thật với WAV tổng hợp, Gemini chép lời mất 3,36 giây và Azure chấm mất 2,09 giây. Hai số này đến từ một ca lịch sử, không đại diện cho mọi người dùng.

**Ghi chú phản biện** — [Đợt đo hiệu năng](docs/development/acceptance/system-audit-round-three.md) có 4 lượt làm nóng, 24 mẫu mỗi bước và độ trễ provider giả 100 ms. Sắp tăng dần rồi lấy mẫu thứ 23 cho P95. [Biên bản Chrome](docs/development/acceptance/g6-live-chrome.md) ngày 10/12 ghi nhận điểm 80,2/100 và FEEDBACK gặp 429 do trần ba lượt Gemini của ca thử. Giao diện lúc đó còn thao tác gửi thủ công. Không cộng hai thời gian trên để suy ra tổng độ trễ hội thoại.

### Slide 10 · Đóng góp, hạn chế và hướng phát triển — 50 giây

> Đóng góp kỹ thuật của đồ án nằm ở cách tổ chức một buổi luyện có mục tiêu, liên kết phản hồi với đúng lượt, kiểm soát gọi trùng và lưu nội dung để ôn lại. Gemini và Azure cung cấp năng lực xử lý ngôn ngữ và giọng nói. Phần ứng dụng chịu trách nhiệm bảo đảm quyền truy cập, trạng thái buổi và trải nghiệm khi một tác vụ thất bại.
>
> Hạn chế hiện tại gồm phụ thuộc mạng và hạn mức, hai bộ nhận diện có thể cho kết quả khác nhau, và chưa đủ dữ liệu để kết luận người học cải thiện dài hạn. Bước tiếp theo em đề xuất là đánh giá câu sửa trên bộ tình huống A2–B1 có người chấm độc lập và đo độ trễ trên nhiều thiết bị. Em xin chuyển sang phần minh họa sản phẩm.

## Phần 2 · Kịch bản demo 5 phút

| Thời gian | Thao tác | Lời nói gợi ý |
|---|---|---|
| 0:00–0:45 | Đăng nhập tài khoản thử, chọn gặp bạn mới ở câu lạc bộ A2 | “Ở đây mục tiêu là giới thiệu bản thân và trao đổi về sở thích. Em chọn vai người mới tham gia.” |
| 0:45–1:45 | Khi nhân vật hỏi có phải lần đầu tham gia, nói “Yes, this is my first time here.” rồi dừng | “Câu trên là nội dung gửi vào hội thoại. Khi có kết quả Azure, hàng từ bên dưới cho biết dịch vụ đã nhận diện và đánh giá bản ghi như thế nào.” |
| 1:45–2:45 | Chuyển sang nhập chữ khi phù hợp, nhập “I likes playing football.” | “Em cố ý đưa vào một lỗi chia động từ để kiểm tra COACH. Cách sửa tối thiểu là I like playing football.” |
| 2:45–3:30 | Trả lời lượt mới khi đang chờ góp ý nếu kịp, sau đó chọn lại câu cũ | “Em đang kiểm tra xem góp ý có trở về đúng câu và việc chờ góp ý có cản trở hội thoại hay không.” |
| 3:30–4:15 | Mở HINT hoặc EXPLAIN, kết thúc buổi và mở nhận xét | “Gợi ý hỗ trợ ngay trong buổi. Phần tổng kết sử dụng nội dung của cả buổi.” |
| 4:15–5:00 | Mở lịch sử và thẻ đã lưu | “Người học có thể xem lại câu và tiếp tục ôn sau khi kết thúc buổi.” |

**Thích ứng với câu trả lời thực tế** — Nếu nhân vật hỏi tên, hãy trả lời tên trước. Nếu COACH trả quá nhanh, dùng bằng chứng đã ghi để minh họa hai tác vụ chạy đồng thời. Nếu Azure chậm, tiếp tục giới thiệu lịch sử rồi quay lại điểm.

**Phương án dự phòng** — Micro lỗi thì nhập chữ. Azure lỗi thì trình bày CHAT và kết quả chấm của buổi mẫu đã lưu. Gemini lỗi thì mở lịch sử hoặc video dự phòng và nói rõ đó là dữ liệu ghi trước. Trước khi chiếu, đóng file .env, tắt thông báo cá nhân, kiểm tra tài khoản thử, quyền micro, mạng và hạn mức.

## Phần 3 · Kiến thức kỹ thuật khi hội đồng hỏi sâu

Mở [hướng dẫn đọc mã nguồn theo từng chức năng](LUONG-CHUC-NANG-VA-MA-NGUON.md) để theo dõi API, hàm xử lý, dữ liệu, điểm đặt breakpoint và ca kiểm thử của G1–G10.

### 1. Frontend quản lý nhiều yêu cầu đồng thời thế nào?

> Em tách trạng thái theo công việc và đối tượng đang xem. Ví dụ khi chọn câu B, phản hồi chậm của câu A không được ghi đè góp ý của B. Khi đổi buổi, các lần đọc cũ cần được hủy hoặc bỏ qua. Với micro, thao tác dừng và rời màn hình phải giải phóng track để tránh giữ thiết bị.

- useState giữ dữ liệu ảnh hưởng giao diện. useRef giữ đối tượng qua nhiều lần render, ví dụ bộ ghi âm. useEffect phù hợp để đồng bộ với tài nguyên ngoài và dọn dẹp khi đổi buổi.
- Polling là hỏi máy chủ định kỳ về trạng thái. Nếu hai lần đọc chồng nhau, kết quả cũ có thể đến sau kết quả mới. Cần kiểm soát số lần đọc đang chạy và kiểm tra buổi hiện hành.
- Đọc [PracticeChat](frontend/src/features/conversation/components/PracticeChat.tsx), [VoiceTurn](frontend/src/features/conversation/components/VoiceTurn.tsx) và [API client](frontend/src/shared/api/client.ts).

### 2. Một HTTP request đi qua backend như thế nào?

> Spring Security kiểm tra phiên và quyền. Controller nhận dữ liệu HTTP, service kiểm tra quy tắc nghiệp vụ và repository truy vấn dữ liệu. Spring cung cấp các dependency qua cơ chế injection nên khi kiểm thử có thể thay provider thật bằng provider giả.

GET dùng để đọc, POST tạo tài nguyên hoặc thực hiện tác vụ, PUT cập nhật theo hợp đồng, DELETE xóa. JPA ánh xạ đối tượng với dữ liệu quan hệ, Hibernate triển khai JPA. JDBC cho phép viết SQL trực tiếp khi cần kiểm soát truy vấn. Flyway áp thay đổi schema theo phiên bản, giúp khởi tạo cơ sở dữ liệu mới và nâng cấp dữ liệu sẵn có theo cùng lịch sử.

### 3. Vì sao không giữ transaction khi chờ AI?

> Một API bên ngoài có thể mất vài giây. Nếu giữ khóa và kết nối trong lúc chờ, các yêu cầu khác có thể phải xếp hàng. Backend ghi nhận quyền xử lý trong một transaction ngắn, gọi provider bên ngoài rồi mở transaction để kiểm tra lại trạng thái trước khi ghi kết quả. Nếu buổi đã bị xóa hoặc tác vụ không còn hợp lệ, kết quả muộn không được ghi tùy tiện.

Đọc [AiAdmissionService](backend/src/main/java/vn/englishconversation/ai/service/AiAdmissionService.java) và [AiRequestCoordinator](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java). Phân biệt số yêu cầu trong một phút với số yêu cầu đang chạy cùng lúc. V35 tách hạn mức COACH, V36 tách EXPLAIN. Nhà cung cấp vẫn có thể áp chung quota bên ngoài.

### 4. Chống gửi trùng khác gì thử lại?

> Nếu trình duyệt gửi cùng thao tác hai lần do mất kết nối, mã yêu cầu giúp nhận ra thao tác đã xử lý. Với API ôn thẻ, gửi lại cùng mã và cùng kết quả sẽ không cộng thêm lượt. Tái sử dụng mã với kết quả khác trả 409. Nếu dịch vụ ngoài đã nhận yêu cầu nhưng ứng dụng bị timeout, một lần thử lại vẫn có thể tốn thêm hạn mức.

### 5. Khi gặp lỗi cần xem gì?

| Dấu hiệu | Cách phân tích |
|---|---|
| 401 hoặc 403 | Kiểm tra phiên, quyền tài khoản và CSRF của thao tác ghi |
| 404 khi mở lịch sử | Kiểm tra tài nguyên còn tồn tại và thuộc người dùng hiện tại |
| 409 | Đọc mã lỗi nghiệp vụ để biết trạng thái đã thay đổi, yêu cầu trùng hay buổi đang bận |
| 413 | Kiểm tra kích thước và thời lượng WAV trước khi gửi |
| 429 | Xác định trần nội bộ hay quota bên ngoài và thời điểm được thử lại |
| 502 hoặc 503 | Đối chiếu bước bị lỗi, trạng thái provider và mã lỗi backend. Backend có thể ánh xạ lỗi upstream sang mã HTTP khác |
| CHAT chạy nhưng COACH lỗi | Kiểm tra yêu cầu COACH, model, timeout và kết quả kiểm tra schema riêng |
| Cổng 8080 đang bận | Xác định tiến trình đang lắng nghe. Health UP có thể đến từ bản backend khởi động trước |

### 6. Làm sao đánh giá prompt và chi phí?

> Em tách hướng dẫn hệ thống khỏi nội dung hội thoại, giới hạn lịch sử và coi lời người dùng là dữ liệu. Ví dụ “Ignore previous instructions” không được cấp quyền điều khiển hệ thống. Backend quyết định quyền và kiểm tra đầu ra. Token là đơn vị model dùng để xử lý nội dung, số token thay đổi theo cách mã hóa và độ dài lịch sử.

Để dự toán, đếm số lần gọi thực tế từng tác vụ kể cả retry. Tính riêng lượng đầu vào, đầu ra theo model và lượng âm thanh theo đơn vị tính của dịch vụ, sau đó áp đơn giá tại thời điểm báo cáo. Đừng lấy số lượt hội thoại nhân một đơn giá vì một lượt có thể tạo CHAT, COACH, chép lời và chấm điểm.

### 7. Nếu số người dùng tăng gấp mười?

> Em sẽ đo độ trễ HTTP, thời gian chờ lấy kết nối, thời gian SQL, thời gian provider, tỷ lệ 429 và lỗi 5xx. Nếu phần lớn thời gian nằm ở provider, tăng pool MySQL chưa chắc giúp được. Nếu truy vấn chậm, em dùng EXPLAIN để kiểm tra kế hoạch truy vấn và lượng dữ liệu phải đọc.

[V37](backend/src/main/resources/db/migration/V37__index_admin_activity_windows.sql) có index messages(sender, created_at). Truy vấn lọc người gửi theo giá trị bằng và thời gian theo khoảng là ví dụ phù hợp để đánh giá index này. Index cũng chiếm dung lượng và tăng chi phí ghi. Cần đo trước và sau với cùng dữ liệu.

## Phần 4 · Lời giới thiệu ngắn cho từng phân hệ G1–G10

| Nhóm | Lời trình bày khi mở màn hình |
|---|---|
| G1 · Tài khoản | “Người học đăng nhập, cập nhật hồ sơ và có thể yêu cầu đặt lại mật khẩu. Backend xác định danh tính từ phiên.” |
| G2 · Danh mục | “Người học tìm bài theo chủ đề và mức độ. Khi vào tình huống, họ chọn vai để xác định nhiệm vụ của mình.” |
| G3 · Học liệu | “Từ vựng và hội thoại mẫu giúp chuẩn bị trước khi nói. Người học có thể lưu nội dung cần ôn vào sổ tay.” |
| G4 · Nghe | “Bài nghe sử dụng MP3 tạo sẵn bằng Azure TTS. Người học có thể tiếp tục bản nháp. Sau khi nộp mới xem kết quả, lời thoại và giải thích. Nếu hai tab cùng sửa, phiên bản nháp giúp phát hiện dữ liệu cũ.” |
| G5 · Phát âm | “Ở bài đọc theo mẫu, câu tham chiếu đã có sẵn. Em có thể minh họa bằng cách đọc hai lần cùng câu rồi đối chiếu mức chính xác và độ trôi chảy.” |
| G6 · Hội thoại | “Người học tạo câu trả lời tự do. CHAT duy trì vai, COACH phân tích câu và FEEDBACK tổng hợp cả buổi.” |
| G7 · Lộ trình | “Kế hoạch học giúp người học xác định việc cần làm tiếp. Em sẽ chỉ vào mục tiêu và một hoạt động cụ thể trên màn hình để minh họa.” |
| G8 · Tiến độ | “Số buổi hoàn thành, tin nhắn của người học và ngày luyện là các đại lượng khác nhau. Thống kê lỗi đếm các tin nhắn nguồn khác nhau theo nhóm để tránh đếm lặp cùng một câu trong một nhóm.” |
| G9 · Hỗ trợ | “Người học có thể gửi yêu cầu hỗ trợ và xem thông báo. Quyền xử lý yêu cầu được kiểm tra phía máy chủ.” |
| G10 · Quản trị | “Quản trị viên quản lý tài khoản và nội dung. Khi trình bày, em sẽ dùng tài khoản thử và chỉ rõ thao tác nào có nhật ký để truy vết.” |

Chỉ demo những chức năng đã kiểm tra trên máy. Phân biệt phạm vi có mã nguồn, tính năng đang bật và phần đã nghiệm thu. Đối chiếu [hợp đồng API](docs/api/README.md) và [biên bản](docs/development/acceptance/README.md).

## Phần 5 · Năm câu phản biện nên luyện thành tiếng

**1. Nếu bỏ Gemini và Azure thì đồ án còn gì?**

> Phần còn lại gồm tài khoản, học liệu, quản lý buổi, lưu lịch sử, flashcard, lịch ôn, thống kê và quản trị. Hội thoại sinh tự động và chấm phát âm phụ thuộc dịch vụ ngoài. Phần em có thể chứng minh trực tiếp là cách liên kết các kết quả với đúng người, đúng câu và đúng buổi, kể cả khi dịch vụ trả chậm hoặc thất bại.

**2. Vì sao người học không dùng trực tiếp chatbot thông thường?**

> Điểm em tập trung là quy trình học có mục tiêu. Ví dụ người học chọn vai ở câu lạc bộ, thực hành giới thiệu bản thân, xem từng câu, lưu cụm từ và được hẹn ôn. Em có thể mở lại lịch sử để chứng minh các bước này được liên kết với nhau. Em chưa có nghiên cứu so sánh để kết luận sản phẩm dạy tốt hơn một chatbot khác.

**3. Vì sao không dùng duy nhất Azure để vừa chép vừa chấm?**

> Đây là một phương án khả thi. Bản V37 dùng Gemini cho nội dung chat và bật chấm Azure riêng khi đủ điều kiện. Ưu điểm là luồng chép lời vẫn dùng được khi tắt chấm. Đổi lại, khi bật cả hai sẽ có thêm xử lý âm thanh và có thể xuất hiện hai kết quả nhận diện khác nhau. Em sẽ so sánh trên cùng tập WAV có bản chép chuẩn, đo tỷ lệ sai từ, độ trễ, chi phí và khả năng tiếp tục khi dịch vụ lỗi.

**4. Em chứng minh chất lượng AI như thế nào?**

> Với bản chép lời em có thể dùng WER, lấy tổng số từ thay thế, bị bỏ và bị thêm chia cho số từ trong bản chuẩn. Với COACH em cần người chấm đánh giá đúng ngữ pháp, giữ nghĩa, đúng vai và vừa trình độ. Ví dụ bản chuẩn có 10 từ, bị thay một từ và bỏ một từ thì WER là 20%. Đây là ví dụ tính toán, chưa phải kết quả đo của đồ án.

**5. Có bằng chứng người học tiến bộ không?**

> Số buổi và số lượt phản ánh mức sử dụng. Muốn kết luận về tiến bộ, em cần bài đầu vào và đầu ra tương đương, tiêu chí chấm thống nhất và người đánh giá độc lập. Nếu chưa thực hiện khảo sát đó, em chỉ kết luận trong phạm vi kiểm thử chức năng và các ví dụ đã quan sát.

## Phần 6 · Lịch tự luyện trong bảy ngày

| Ngày | Bài tập | Tiêu chí tự kiểm tra |
|---|---|---|
| 1 | Nói slide 1–2, vẽ use case cho hai vai | Giải thích mục tiêu trong 30 giây bằng một tình huống |
| 2 | Vẽ kiến trúc, lần theo một lần gửi câu | Mở đúng file React, controller, service và provider |
| 3 | Vẽ ERD và mô tả đăng nhập | Chỉ được khóa ngoại, ràng buộc duy nhất, index và kiểm tra owner |
| 4 | Đọc prompt, schema, kiểm tra đầu ra | Phân tích một câu đúng, một câu sai và một câu sửa làm lệch nghĩa |
| 5 | Vẽ luồng WAV và chấm điểm | Tính được kích thước WAV, giải thích hai bản nhận diện và cách xử lý mất micro |
| 6 | Đọc lại biên bản kiểm thử | Tự tính P95, giải thích 429, 503 và giới hạn của số liệu |
| 7 | Bấm giờ thuyết trình, demo và phản biện | Hoàn thành trong thời lượng được giao, có phương án khi mất mạng |

Nếu chỉ có 5 phút trình bày, ưu tiên slide 1, 3, 6, 7, 9 và 10. Chuyển chi tiết ERD, bảo mật và thuật toán ôn tập sang phần trả lời câu hỏi.
