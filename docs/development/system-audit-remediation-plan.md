# Kế hoạch sửa lỗi và cải thiện hiệu năng sau rà soát hệ thống

Lập ngày 09/12/2026. Backlog dựa trên lần rà soát working tree tại `566a292` cùng các thay đổi local, gồm lỗi đã tái hiện, ca kiểm thử chập chờn và các nút thắt đã đo hoặc đối chiếu mã. T01–T09 đã hoàn tất. T10–T17 đã triển khai, với các phép xác minh bổ sung ghi ở Đợt 2. T18–T19 đã chạy đo và hồi quy theo biên bản Đợt 3. Báo cáo gốc và log nằm tại `.runtime/system-audit-current/` trên máy đã chạy kiểm thử.

## Thứ tự thực hiện

| Đợt | Task | Kết quả bàn giao |
| --- | --- | --- |
| 0 · Chuẩn bị | T01 | Bằng chứng tái lập và số đo để so sánh trước/sau. |
| 1 · Luồng hội thoại và dữ liệu | T02–T09 | TEXT/VOICE tiếp tục được khi tác vụ phụ gặp lỗi, micro chỉ có một chủ sở hữu, vòng đời chấm phát âm và metadata provider chính xác. |
| 2 · Độ tin cậy và hiệu năng nội bộ | T10–T17 | Thống kê quản trị ổn định, giảm thời gian chờ đăng nhập và giảm tải trong các vùng giữ khóa, hàng đợi, truy vấn định kỳ. |
| 3 · Độ trễ AI và nghiệm thu | T18–T19 | Tách thời gian provider khỏi thời gian ứng dụng, đo lại workload và ghi phần còn thiếu bằng chứng. |

T01 dùng chung cho các đợt. Trong đợt 1 có thể làm song song các task độc lập. T06 và T07 cùng chạm vòng đời attempt, nên thống nhất cách đánh dấu và dọn metadata trước khi ghép thay đổi. T14 làm sau khi T10 có fixture thống kê ổn định. T18 nhận số đo từ T05, T07, T12 và T15 để phân biệt lỗi cấu hình, ghi nhãn sai và nút thắt thực tế. T19 tổng hợp kết quả mọi task.

## Đợt 0 · Chuẩn bị bằng chứng

- [x] **T01 · Lưu baseline và dựng các ca hồi quy có thể chạy lại.** Đã tái hiện bằng Chrome với dữ liệu tổng hợp cho EXPLAIN `503`, polling trả sai thứ tự và hai bộ ghi cùng mở mic. Lưu bản gốc và bản đo lại đăng nhập cùng bốn cấu hình admission trên schema riêng với provider giả. Gemini thật có mục số đo lịch sử riêng. Ghi phiên bản, cache, throttling, số mẫu và cách tính P95 để dùng cùng workload khi đo lại. [Biên bản baseline](acceptance/system-audit-baseline.md) · [Hướng dẫn chạy](testing.md#baseline-rà-soát-hệ-thống-t01) · [Workload admission](backend-refactoring/evidence/br13-workload.md)

## Đợt 1 · Khôi phục luồng chính và độ tin cậy của provider

[Biên bản nghiệm thu T02–T09](acceptance/system-audit-round-one.md).

- [x] **T02 · Giữ luồng học thông suốt khi giải thích câu AI.** Là học viên, tôi muốn tiếp tục lượt TEXT/VOICE khi lời giải thích đang chạy hoặc lỗi mạng để giữ mạch hội thoại. Thêm polling tuần tự có giới hạn, backoff, hủy khi rời màn và nút tải lại trạng thái khi cần. Tách EXPLAIN khỏi trạng thái bận và hạn mức dành cho CHAT/TRANSCRIPTION/HINT, giữ quota hữu hạn cho tác vụ phụ. Xử lý kết thúc buổi và kết quả EXPLAIN về muộn bằng kiểm tra trạng thái và chủ sở hữu. Mở ADR nếu thay đổi chính sách admission và đồng bộ API/UI.
  - **Đạt khi** POST EXPLAIN trả `RUNNING`, GET lần đầu trả `503`, GET sau trả `SUCCEEDED`, và học viên vẫn gửi TEXT, ghi/gửi VOICE, xin gợi ý và kết thúc theo trạng thái hợp lệ của luồng chính. Kiểm thử MySQL với hai thao tác đồng thời, gọi trùng, lease hết hạn và trần gọi chung. Polling chỉ đọc trạng thái của yêu cầu hiện có. [Frontend](../../frontend/src/features/conversation/components/MessageExplanation.tsx) · [Backend](../../backend/src/main/java/vn/englishconversation/conversation/service/ExplanationService.java) · [ADR COACH](../decisions/0025-separate-coach-admission.md)

- [x] **T03 · Áp dụng trạng thái hội thoại theo thứ tự.** Chỉ duy trì một GET polling đang chờ trên mỗi buổi. Hủy hoặc bỏ snapshot đã bắt đầu trước thao tác làm đổi dữ liệu và trước thao tác đổi buổi. Kết thúc polling khi các tác vụ cần theo dõi đã xong.
  - **Đạt khi** phản hồi GET cũ bị trì hoãn, sau đó lượt gửi hoặc xác nhận hiển thị câu AI mới. Khi phản hồi cũ về, câu mới vẫn còn và trạng thái mới vẫn được giữ. Fixture Chrome kiểm tra tối đa một GET polling đồng thời, đổi buổi, tải lại, và trường hợp phát âm còn `PENDING`. [PracticeChat](../../frontend/src/features/conversation/components/PracticeChat.tsx)

- [x] **T04 · Dùng chung quyền giữ micro cho VOICE và Coach.** Giành quyền trước khi xin mic, kể cả lúc hộp thoại trình duyệt còn mở. Nhả mic khi hết giờ, lưu bản thu tạm, hủy, lỗi hoặc rời buổi. Hiển thị trạng thái để học viên biết bộ ghi nào đang dùng mic.
  - **Đạt khi** thử bấm hai nút ghi theo cả hai thứ tự và bấm nhanh lúc xin quyền, chỉ có một lượt `getUserMedia` đang hoạt động. Khi dừng hoặc hủy, track cũ đóng và bộ ghi còn lại dùng được. Dừng TTS, dừng thu và nghe lại vẫn giữ các bước gửi audio và xác nhận transcript riêng. [Hai bộ ghi](../../frontend/src/features/conversation/components/PracticeChat.tsx) · [Chính sách audio](../product/data-and-browser-proposal.md)

- [x] **T05 · Công bố đúng khả năng chấm phát âm theo chế độ.** Phân biệt chấm theo câu mẫu với chấm lời nói tự do trên Local/Azure. Dùng tín hiệu khả dụng rõ ràng từ cấu hình hoặc dịch vụ, và xử lý trạng thái không xác định trước khi đặt chỗ. Đồng bộ thông báo gửi audio nếu người dùng chọn phương án có ASR ngoài.
  - **Đạt khi** Local với ASR ngoài tắt vẫn chấm được bài có câu mẫu, phiên VOICE vẫn chép lời và hội thoại bình thường, và backend bỏ qua chấm tự do trước khi dùng quota. Kiểm thử Local có ASR theo cấu hình, Azure, tình huống provider thiếu cấu hình và kết quả không đủ bằng chứng. Việc gửi audio ngoài giữ cơ chế bật riêng. [Khả năng chấm VOICE](../../backend/src/main/java/vn/englishconversation/pronunciation/service/ConversationPronunciation.java) · [Chính sách audio](../product/data-and-browser-proposal.md)

- [x] **T06 · Dọn lease và metadata của lượt đọc lại trong Coach.** Đưa lượt chấm đồng bộ vào đường dọn lease phù hợp với dữ liệu mới và tác vụ tồn đọng. Phân biệt kết quả chưa rõ và thất bại đã biết, chặn finalize muộn sau khi lease mất hiệu lực. Mở rộng việc dọn metadata 30 ngày theo loại tác vụ thay vì một nhãn model cố định.
  - **Đạt khi** tiến trình dừng sau khi claim, lease hết hạn và mã cũ trả trạng thái cuối nhất quán mà không gọi provider lần hai. Replay thành công vẫn trả kết quả lưu, nội dung khác cùng mã vẫn `409`, kết quả đến muộn không ghi đè. Kiểm thử retention với Local/Azure và dữ liệu trước khi nâng cấp. [TurnCoachService](../../backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java) · [Chính sách dữ liệu](../product/data-and-browser-proposal.md)

- [x] **T07 · Ghi provider thực và kiểm tra bộ đếm quota.** Truyền danh tính provider từ bộ điều phối và worker vào attempt AI/phát âm. Đối chiếu các truy vấn quota theo nhóm, giới hạn toàn ứng dụng và cách dashboard tính số lượt, lỗi và độ trễ. Chuyển đổi các hàng cũ chỉ khi có căn cứ xác định provider, ghi rõ giới hạn của thống kê lịch sử.
  - **Đạt khi** fixture Gemini và Local/Azure cho đúng nhóm từ attempt đến API quản trị. Kiểm thử cạnh tranh và chuyển cấu hình để bảo đảm việc đổi nhãn không tạo đường vượt trần chung hoặc đặt chỗ hai lần. Thay đổi schema nếu cần đi qua Flyway trên schema mới và bản nâng cấp từ V35. [AI attempt](../../backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java) · [Attempt phát âm](../../backend/src/main/java/vn/englishconversation/pronunciation/repository/PronunciationRepository.java)

- [x] **T08 · Lọc log lỗi provider.** Bỏ ghi body lỗi nhà cung cấp. Giữ status, loại tác vụ, mã lỗi nội bộ và request ID đã kiểm tra nếu có. Rà đường log liên quan sau khi thay đổi để tránh log khóa, prompt, transcript hoặc audio. Giữ chẩn đoán HTTP `5xx` đủ để phân biệt status chính xác với nhóm `PROVIDER_UNCERTAIN`.
  - **Đạt khi** provider giả trả lỗi có marker nhận diện dữ liệu thô, log chứa metadata cần thiết và không chứa marker. Kiểm thử ánh xạ `429`, `5xx` và timeout theo chính sách retry hiện có bằng fixture. [Ánh xạ Gemini](../../backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java)

- [x] **T09 · Giới hạn phạm vi CSS điểm phát âm.** Đưa 15 selector bị báo lỗi vào phạm vi màn hội thoại phù hợp và kiểm tra style dùng chung với màn phát âm.
  - **Đạt khi** `npm run check:ui` qua. Build, lint và typecheck qua. Kiểm tra hai màn trên Chrome ở desktop và viewport nhỏ để bắt tràn ngang hoặc style áp sai màn. [CSS](../../frontend/src/features/conversation/styles/practice-chat.css) · [Quy chuẩn UI](interface-design-standard.md)

## Đợt 2 · Ổn định thống kê và giảm thời gian xử lý nội bộ

[Biên bản Đợt 2](acceptance/system-audit-round-two.md) ghi kết quả test, số đo trước/sau và các tiêu chí còn thiếu bằng chứng.

- [ ] **T10 · Tái hiện và sửa ca thống kê quản trị chập chờn.** Từ lỗi thiếu `METRICS_FIXTURE` trong lần chạy tổng, ghi các cận thời gian, trạng thái commit, fixture và kết quả aggregate đã lọc. Dùng mốc thời gian xác định để kiểm tra biên UTC, hai đầu cửa sổ, retry và số liệu người học. Sửa ở fixture hoặc truy vấn/dịch vụ theo nguyên nhân đã xác minh.
  - **Đạt khi** có ca tái hiện nguyên nhân và ca hồi quy cho hành vi mong đợi. Chạy riêng và chạy bộ MySQL tổng nhiều lần trên schema mới, công bố số lần chạy và số ca skip. Giữ assertion về nhóm AI, retry, quota và quyền admin. [AdminIntegrationMysqlTest](../../backend/src/test/java/vn/englishconversation/admin/AdminIntegrationMysqlTest.java)

- [x] **T11 · Giảm đường tải ban đầu của trang đăng nhập.** Khi `auth/me` cho biết chưa đăng nhập, hiển thị form công khai ngay. Tải code và CSS màn học theo route để giảm dữ liệu cần trên trang công khai. Giữ chuyển hướng sau đăng nhập, quyền admin và điều hướng tới URL được bảo vệ.
  - **Đạt khi** fixture delay `system/features` 2 giây cho thấy form xuất hiện trước khi request đó hoàn tất. Trên cùng workload Chrome, median hiện form mobile và dung lượng JS/CSS gzip giảm so với 1.799 ms và 159.727 byte. Ghi median, dải mẫu và số lần chạy. [App](../../frontend/src/app/App.tsx) · [LearningWorkspace](../../frontend/src/app/workspace/LearningWorkspace.tsx)

- [ ] **T12 · Bỏ chặn event loop Python và đo hàng đợi phát âm.** Đưa phần ASR/inference đồng bộ ra khỏi event loop với mức đồng thời phù hợp tài nguyên model. Đo tải Spring khi hàng đợi có nhiều job. Điều chỉnh số job xử lý và độ nghỉ theo số đo, giữ đặt chỗ nguyên tử và giới hạn provider. Đo riêng khởi động nguội và nóng.
  - **Đạt khi** probe ASR giả 250 ms cho thấy coroutine khác tiếp tục chạy trong lúc chờ. Tải test nhiều job cho số đo thời gian chờ hàng đợi và công suất trước/sau, với cùng timeout và quota. Ca timeout, retry, dừng giữa chừng, dọn file và nhận đúng một kết quả đều qua. [Endpoint Python](../../pronunciation-service/app.py) · [Worker Java](../../backend/src/main/java/vn/englishconversation/pronunciation/job/PronunciationWorker.java)

- [ ] **T13 · Giảm phạm vi tính tiến độ trong heartbeat.** Giới hạn dữ liệu cần đọc để tính cửa sổ hiển thị và điều kiện huy hiệu hoặc dùng tổng hợp phù hợp. Ghi số hàng đọc và thời gian giữ khóa tài khoản, kiểm chứng tài khoản có lịch sử dài và heartbeat đồng thời.
  - **Đạt khi** việc đọc heartbeat giảm theo workload cố định với 1.000, 10.000 và 50.000 khoảng học. Lịch sử nhiều năm, khoảng chồng nhau và qua nửa đêm giữ kết quả đúng theo múi giờ. Dashboard và huy hiệu khớp fixture trước/sau. [ProgressService](../../backend/src/main/java/vn/englishconversation/learning/service/ProgressService.java) · [ProgressRepository](../../backend/src/main/java/vn/englishconversation/learning/repository/ProgressRepository.java)

- [x] **T14 · Giảm chi phí truy vấn thống kê quản trị theo cửa sổ thời gian.** Dùng fixture có lịch sử đủ dài cho `messages` và `review_attempts`. Đo `EXPLAIN ANALYZE` trước và sau cho cửa sổ 1, 7, 30 và 90 ngày. Chọn truy vấn/chỉ mục theo số hàng và độ chọn lọc, cân nhắc thêm chi phí ghi. Nếu cần chỉ mục, tạo migration Flyway mới.
  - **Đạt khi** với cửa sổ ngắn, kế hoạch và số hàng thực đọc cải thiện so với quét lịch sử, các cửa sổ rộng có số đo so sánh. Kết quả tổng hợp và ranh giới UTC giữ đúng theo fixture T10. [AdminMetricsStore](../../backend/src/main/java/vn/englishconversation/admin/repository/AdminMetricsStore.java)

- [ ] **T15 · Đưa tổng hợp learner memory ra khỏi phần giữ khóa admission.** Chuẩn bị dữ liệu đầu vào an toàn trước khi claim hoặc giới hạn truy vấn trong vùng khóa theo số đo. Xác minh lại chủ sở hữu và trạng thái buổi ngay khi đặt chỗ. Giữ giới hạn ngữ cảnh và đo người học có ít/nhiều lịch sử lỗi.
  - **Đạt khi** log đo cho thấy thời gian giữ khóa giảm với fixture lịch sử dài. Test từ chối claim khi tài khoản/buổi đã đổi trạng thái, giữ thứ tự, quota và chống trùng khi nhiều tiến trình chạy đồng thời. [PracticeRepository](../../backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java) · [AiRequestCoordinator](../../backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java)

- [ ] **T16 · Rút ngắn khóa tài khoản khi đăng nhập.** Kiểm tra limiter đang dùng và giới hạn phù hợp trước PBKDF2. Đo thời gian giữ hàng khi thử đăng nhập đồng thời và đưa bước băm ra phần phù hợp. Xác minh lại phiên bản bảo mật và trạng thái tài khoản trước khi phát hành phiên.
  - **Đạt khi** test MySQL chứng minh thời gian giữ khóa giảm và giới hạn đăng nhập hoạt động. Tài khoản vừa khóa, đổi mật khẩu hoặc chờ xóa không nhận phiên mới từ kết quả xác thực cũ. Giữ Session JDBC, CSRF, đổi ID phiên và hành vi từ chối nhất quán. [AccountService](../../backend/src/main/java/vn/englishconversation/auth/service/AccountService.java) · [ADR xác thực](../decisions/0004-session-authentication.md)

- [x] **T17 · Giảm truy vấn mỗi vòng gửi nhắc học.** Chọn lịch ứng viên đến hạn hoặc gom truy vấn theo lô để số lần truy vấn không tăng theo hai truy vấn riêng cho mỗi lịch bật. Chỉ tính thêm schema khi có số đo và phương án cập nhật lịch hiện có.
  - **Đạt khi** workload dữ liệu tổng hợp ghi số truy vấn và thời gian xử lý trước/sau, số truy vấn giảm với tập lịch lớn. Test gửi đúng một lần, đổi ngày/giờ/múi giờ sát giờ gửi, opt-out và tài khoản chờ xóa qua với SMTP giả. [AccountMailWorker](../../backend/src/main/java/vn/englishconversation/mail/job/AccountMailWorker.java)

## Đợt 3 · Đo độ trễ AI và nghiệm thu

[Biên bản Đợt 3](acceptance/system-audit-round-three.md) ghi phương pháp đo và kết quả kiểm thử thực tế.

- [x] **T18 · Đo và giảm thời gian chờ ở CHAT, VOICE và FEEDBACK.** Fixture provider giả đo trước/sau với 24 mẫu mỗi bước và tách từng giai đoạn xử lý. Đã bỏ truy vấn khóa tài khoản lặp trong cùng transaction. Số đo Gemini lịch sử và giới hạn xác minh chất lượng A2/B1 nằm trong biên bản Đợt 3.
  - **Đạt khi** có bảng trước/sau theo từng task, ghi cỡ mẫu, median, P95, tỷ lệ lỗi và số lần gọi. Phần ứng dụng chứng minh được bằng fixture. Phần Gemini thật ghi trạng thái đã đo hoặc giới hạn xác minh, cùng mục tiêu sản phẩm được xác định theo dữ liệu. Không lấy mẫu chậm đơn lẻ làm SLA. [Cách đo và đánh giá](testing.md) · [Rubric A2/B1](chat-acceptance/evaluation.md)

- [x] **T19 · Chạy hồi quy và bàn giao theo từng nhóm.** Đã chạy frontend, Chrome, Python, MySQL tổng, tài khoản, luyện nghe, phát âm và admission trên workload chuẩn. Có kết quả Flyway từ schema mới và nâng cấp qua V35. Các phép đo bổ sung còn mở được ghi trong biên bản từng đợt.
  - **Đạt khi** mỗi mục báo cáo có task, kết quả kiểm chứng và liên kết bằng chứng. Ghi số ca qua/lỗi/skip cùng lý do. Thiết bị Android thật, tải triển khai, SMTP thật và chất lượng model thật còn cần cấu hình hoặc phạm vi kiểm thử tương ứng. Kế hoạch này dùng provider giả mặc định và chỉ bàn giao cấu hình, migration, tài liệu cùng kết quả. [Kiểm thử](testing.md) · [Hồi quy COACH](acceptance/coach-safety-regression.md) · [Ngưỡng admission](backend-refactoring/evidence/br13-workload.md)
