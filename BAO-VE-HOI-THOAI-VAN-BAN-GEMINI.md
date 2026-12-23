# Bảo vệ đồ án · Hội thoại văn bản với Gemini

Bấm tên hàm để mở mã nguồn. Mọi đường dẫn HTTP trong tài liệu đều bắt đầu bằng /api/v1. Dùng B = /practice-sessions/42 cho ví dụ. ID và lời thoại minh họa, không phải bản ghi người dùng.

| Thao tác | Đối tượng | Tác vụ | Kết quả chính trong MySQL |
|---|---|---|---|
| Mở buổi | Tình huống, vai, trình độ | CHAT | practice_sessions, conversation_turns số 0, messages |
| Gửi câu | Nội dung người học | CHAT | conversation_turns và messages |
| Xin gợi ý | Câu mới nhất của trợ lý | HINT | assistant_hints.hint_text |
| Giải thích | Câu của trợ lý | EXPLAIN | assistant_explanations.simple_english và meaning_vi |
| Góp ý, sửa lỗi | Câu người học đã chọn | COACH | practice_coach_results.result_json |
| Kết thúc | Cả buổi | Không gọi AI trong finish | practice_sessions.status |
| Nhận xét | Buổi COMPLETED | FEEDBACK | session_feedback, feedback_items, feedback_suggestions |

## 1. Tạo buổi và yêu cầu Gemini mở lời

1. Người học chọn trình độ, chế độ TEXT và vai trong [ScenarioDetail.start](frontend/src/features/scenarios/components/ScenarioDetail.tsx#L34). React tạo clientRequestId rồi gọi [client.mutateJson](frontend/src/shared/api/client.ts#L27). POST /practice-sessions gửi scenarioId, level, mode, roleCode và clientRequestId. Hàm dùng csrfHeaders và request để chuyển JSON. [SecurityConfig.SecurityFilterChain](backend/src/main/java/vn/englishconversation/config/SecurityConfig.java#L45) cấu hình các quy tắc HTTP. Controller lấy owner từ phiên đã xác thực.
2. [PracticeController.create](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L39) → [PracticeService.create](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java#L31) → [PracticeSessionService.create](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L82). Service chuyển mã tình huống, tạo dấu vân tay từ tình huống, trình độ, chế độ và vai. [PracticeSessionService.prepareMemory](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L349) có thể lấy tóm tắt học tập qua [PracticeRepository.learnerMemorySummary](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L229).
3. reserve → lockAccount → [PracticeRepository.priorSession](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L131). Cùng mã và dữ liệu đã tạo thì replay buổi cũ. Dùng mã đó cho lựa chọn khác dẫn tới REQUEST_ID_REUSED. Mã mới đi qua requireProvider → [PracticeScenarioRepository.availableScenario](backend/src/main/java/vn/englishconversation/scenario/repository/PracticeScenarioRepository.java#L26) → roleVariant nếu vai khác DEFAULT.
4. Snapshot giữ tên tình huống, hai vai, mục tiêu, bối cảnh và chỉ dẫn AI tại thời điểm tạo. [PracticeRepository.createSession](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L136) thêm practice_sessions. addRequest tạo CHAT có khóa opening. [PracticeRepository.addTurn](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L100) thêm lượt OPENING số 0. [PracticeSessionService.claimConversation](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L353) → claim → buildPrompt → execute theo mục 2.
5. Khi thành công, backend ghi lời mở đầu của ASSISTANT. React chuyển sang trang buổi luyện. [PracticeChat.PracticeChat](frontend/src/features/conversation/components/PracticeChat.tsx#L488) đọc GET B → [PracticeController.get](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L46) → [PracticeService.get](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java#L48) → [PracticeSessionService.get](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L306) → view. Buổi ví dụ 42 mở bằng tin nhắn 301 “How long will you be staying?” Lượt mở đầu không tính vào 20 lượt người học.

## 2. Cách xây dựng phần gọi Gemini dùng chung

### 2.1. Chuẩn bị prompt CHAT và HINT

[PracticeSessionService.buildPrompt](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L424) đọc session và snapshot, xét taskType và mã opening. levelGuidance tạo hướng dẫn theo trình độ. Prompt yêu cầu đóng đúng vai, nói 1–3 câu ngắn, hỏi tối đa một câu tiếp nối, coi hội thoại là dữ liệu. Có ba nhánh:

- OPENING yêu cầu bắt đầu tình huống theo vai.
- CHAT tiếp tục theo câu mới nhất của người học, để phần sửa ngữ pháp cho Coach.
- HINT yêu cầu từ khóa, phần đầu câu và một câu trả lời mẫu.

Khi không phải mở đầu, messages(id) cung cấp lịch sử. LEARNER được ánh xạ thành user, ASSISTANT thành model. Vòng lặp đi ngược từ câu mới nhất để chọn phần lịch sử còn vừa contextLimit, sau đó ghép lại đúng thứ tự. Tóm tắt người học chỉ được thêm nếu còn chỗ. HINT và OPENING thêm lời yêu cầu kỹ thuật vào prompt, không chèn lời đó vào lịch sử người học.

### 2.2. Ba giai đoạn để không giữ giao dịch khi chờ mạng

1. **Đặt chỗ.** [PracticeSessionService.reserve](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L345) → [AiRequestCoordinator.reserve](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java#L43) → [AiAdmissionService.reserve](backend/src/main/java/vn/englishconversation/ai/service/AiAdmissionService.java#L33). Trong bước này từng nghiệp vụ kiểm tra chủ buổi, dữ liệu và tác vụ cũ. Khi nhận việc, [AiWorkRepository.claimRequest](backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java#L113) đánh dấu yêu cầu đang chạy và [AiWorkRepository.startAttempt](backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java#L121) ghi lần gọi. COACH và EXPLAIN dùng claimCoach và claimExplanation với kiểm soát riêng.
2. **Gọi dịch vụ.** [PracticeSessionService.execute](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L372) dành cho CHAT và HINT. [PracticeSessionService.callProvider](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L390) → [AiRequestCoordinator.invoke](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java#L93) → [GeminiTextProvider.generate](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java#L108) khi dùng Gemini. [GeminiTextProvider.payload](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java#L63) đóng gói chỉ dẫn, nội dung và cấu hình sinh. generate gửi HTTP rồi [GeminiTextProvider.parse](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java#L183) đọc phản hồi. [GeminiTextProvider.model(Prompt)](backend/src/main/java/vn/englishconversation/ai/provider/GeminiTextProvider.java#L59) có nhánh chọn model Coach. FEEDBACK và EXPLAIN tự xây prompt và xử lý kết quả riêng. COACH gọi invoke trực tiếp.
3. **Hoàn tất.** [AiRequestCoordinator.complete](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java#L107) mở giao dịch, kiểm tra quyền, trạng thái RUNNING và số lần chạy hiện tại trước khi áp dụng kết quả. [AiRequestCoordinator.recordOutcome](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java#L166) → [AiWorkRepository.completeAttempt](backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java#L135) và [AiWorkRepository.completeRequest](backend/src/main/java/vn/englishconversation/ai/repository/AiWorkRepository.java#L155) ghi thông tin lần chạy và trạng thái yêu cầu. Từng Service lưu nội dung nghiệp vụ theo các mục dưới đây.

Một dòng ai_requests đại diện cho một công việc. ai_attempts ghi các lần thực thi công việc đó. Tách hai bảng giúp thử lại mà vẫn giữ lịch sử lỗi. Việc nhả giao dịch trước cuộc gọi HTTP giúp giảm thời gian chiếm kết nối và khóa MySQL.

## 3. Gửi một câu văn bản

Ví dụ câu người học cố tình có lỗi “I want stay for two nights.” Câu của AI có thể là “Would you prefer a single or a double room?”

1. [PracticeChat.send](frontend/src/features/conversation/components/PracticeChat.tsx#L611) ngăn form tải lại trang, trim nội dung, kiểm tra canSend, voiceBusy, capturing và sending.current. Khi văn bản thay đổi, draftKey nhận UUID mới. Nếu gửi lại cùng bản nháp thì giữ khóa. [PracticeChat.action](frontend/src/features/conversation/components/PracticeChat.tsx#L596) gọi mutateJson. POST B/turns có body ví dụ:

~~~json
{"content":"I want stay for two nights.","clientRequestId":"065bd8ba-cd18-44ca-a409-375addf3e377"}
~~~

2. [PracticeController.send](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L60) → [PracticeService.send](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java#L33) → [PracticeSessionService.send](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L139). strip và validText kiểm tra trống, độ dài và ký tự điều khiển. prepareFingerprint dùng HMAC-SHA256 qua hash. reserve → lock → expire → [PracticeRepository.priorTurn](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L158). Nếu trùng mã và đúng nội dung cùng loại LEARNER_TEXT thì trả công việc cũ. Khác nội dung trả 409 REQUEST_ID_REUSED.
3. [PracticeSessionService.acceptLearner](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L168) → [PracticeSessionService.eligible](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L591) kiểm tra ACTIVE, không bận, dưới 20 lượt và mở đầu thành công. Nếu lượt trước lỗi cần xử lý thì trả TURN_NEEDS_ACTION. requireProvider xác nhận dịch vụ khả dụng.
4. addRequest tạo CHAT → addTurn ghi conversation_turns số 1 loại LEARNER_TEXT → [PracticeRepository.addLearnerMessage](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L169) ghi messages của LEARNER với kiểu TEXT và audioId null. Giả sử messageId là 302. Câu người học được lưu trước khi chờ Gemini.
5. claimConversation → execute → invoke → complete → [PracticeSessionService.applyChatOutcome](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L409). recordOutcome ghi trạng thái → [PracticeRepository.completeTurn](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L206) cập nhật lượt. Nếu thành công, turnId tìm lượt → message → [PracticeRepository.addMessage](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L107) thêm ASSISTANT kiểu GENERATED, ví dụ messageId 303. Hai tin nhắn 302 và 303 dùng chung turn_id. touch cập nhật thời điểm hoạt động.
6. action nhận PracticeResponse và cập nhật trạng thái React. send chỉ xóa nháp khi turns có clientRequestId vừa gửi. messages dùng để vẽ các câu, turns giúp theo dõi trạng thái xử lý. Nếu CHAT lỗi, có thể đã có câu LEARNER nhưng chưa có câu ASSISTANT.

## 4. Xin gợi ý trả lời · HINT

Ví dụ trước khi gửi câu 302, người học chưa biết trả lời câu 301. Kết quả minh họa gồm “two nights”, “I’d like to stay…” và “I’d like to stay for two nights.”

1. Nút Xin gợi ý → [PracticeChat.getHint](frontend/src/features/conversation/components/PracticeChat.tsx#L624). hintKey giữ messageId của ASSISTANT mới nhất và clientRequestId. POST B/hints → [PracticeController.hint](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L108) → [HintService.hint](backend/src/main/java/vn/englishconversation/conversation/service/HintService.java#L27). Controller gọi thẳng HintService ở đường này.
2. Chuẩn bị fingerprint và memory → reserve → lock → [PracticeSessionService.assistantSource](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L332) xác minh câu thuộc trợ lý → expire → [AssistantHelpRepository.priorHint](backend/src/main/java/vn/englishconversation/conversation/repository/AssistantHelpRepository.java#L42) kiểm tra mã cũ → hintOperation kiểm tra gợi ý đã tồn tại theo câu. Nếu có thì dùng lại, kể cả khi mã gửi mới.
3. Với yêu cầu mới, [PracticeSessionService.requireLatestAssistant](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L337) → eligible → requireProvider → addRequest loại HINT → [AssistantHelpRepository.createHint](backend/src/main/java/vn/englishconversation/conversation/repository/AssistantHelpRepository.java#L53) thêm liên kết trong assistant_hints → claimConversation → buildPrompt nhánh HINT.
4. execute chỉ chạy khi có lần gọi mới. [PracticeSessionService.applyHintOutcome](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L400) ghi trạng thái và gọi [AssistantHelpRepository.saveHint](backend/src/main/java/vn/englishconversation/conversation/repository/AssistantHelpRepository.java#L102) khi thành công. [HintService.getHint](backend/src/main/java/vn/englishconversation/conversation/service/HintService.java#L54) → hintView → hintState trả kết quả. API GET B/messages/301/hint cũng có thể đọc gợi ý. POST đã trả dữ liệu nên không cần giả định giao diện luôn gọi GET riêng.
5. React chỉ gắn kết quả khi messageId vẫn khớp câu AI mới nhất. Gợi ý xuất hiện trong khung riêng. Không gọi addTurn hay addLearnerMessage, nên gợi ý không tăng số lượt. Nếu muốn dùng câu mẫu, người học vẫn phải gửi câu qua mục 3.

## 5. Giải thích câu AI · EXPLAIN

Ví dụ với câu 301, simpleEnglish có thể là “How many nights do you want to stay?” và meaningVi là “Bạn muốn ở lại bao nhiêu đêm?”

1. PracticeChat gắn [MessageExplanation.MessageExplanation](frontend/src/features/conversation/components/MessageExplanation.tsx#L11) vào câu trợ lý mới nhất khi buổi đang hoạt động. load gọi GET B/messages/301/explanation → [PracticeController.explanation](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L122) → [ExplanationService.getExplanation](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationService.java#L32) → lock → assistantSource → explanationOperation → explanationView. Nếu chưa có, nhận NOT_STARTED. Đây là bước đọc.
2. Khi yêu cầu giải thích, [MessageExplanation.generate](frontend/src/features/conversation/components/MessageExplanation.tsx#L66) POST cùng đường dẫn với clientRequestId, retry và acknowledgeUnknown. [PracticeController.explain](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L128) → [ExplanationService.explain](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationService.java#L41). Backend kiểm tra chủ buổi, câu nguồn, mã yêu cầu xung đột và kết quả có sẵn. Việc tạo mới hoặc thử lại yêu cầu câu trợ lý mới nhất.
3. addRequest loại EXPLAIN → [AssistantHelpRepository.createExplanation](backend/src/main/java/vn/englishconversation/conversation/repository/AssistantHelpRepository.java#L83) → [AiRequestCoordinator.claimExplanation](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java#L66). [ExplanationAnalysis.prompt](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationAnalysis.java#L22) truyền trình độ và selectedLine, yêu cầu diễn giải câu tiếng Anh đơn giản và nghĩa tiếng Việt. Đây là tác vụ JSON riêng, không dùng nhánh CHAT.
4. callProvider → complete → [ExplanationService.applyExplanationOutcome](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationService.java#L83) kiểm tra lại buổi. Nếu đã kết thúc, yêu cầu bị đánh dấu PRACTICE_ENDED. [ExplanationAnalysis.validate](backend/src/main/java/vn/englishconversation/conversation/service/ExplanationAnalysis.java#L34) đòi đúng hai trường, giới hạn simpleEnglish 400 và meaningVi 600 ký tự. Bản diễn giải trùng nguyên câu nguồn khi bỏ qua hoa thường bị từ chối.
5. [AssistantHelpRepository.saveExplanation](backend/src/main/java/vn/englishconversation/conversation/repository/AssistantHelpRepository.java#L87) cập nhật simple_english và meaning_vi. explanationView trả kết quả. Khi GET cho thấy RUNNING hoặc PENDING, frontend hẹn đọc lại sau 1,5 giây trong khoảng theo dõi có giới hạn. Không tạo tin nhắn hội thoại mới.

## 6. Sửa lỗi từng câu · COACH

1. [PracticeChat.PersonalizedCoachPanel](frontend/src/features/conversation/components/PracticeChat.tsx#L296) nhận activeCoachLine là câu LEARNER được chọn, mặc định là câu mới nhất. Nút Xem góp ý đưa người học đến khu vực phân tích. Khi chưa có kết quả, nút phân tích trong panel gọi onAnalyze → [PracticeChat.analyzeTurn](frontend/src/features/conversation/components/PracticeChat.tsx#L646). Với văn bản, send chỉ gửi CHAT. Không nên nói rằng cứ gõ một câu là backend tự gọi Coach.
2. coachMap lưu kết quả theo messageId trong giao diện. queuedCoachIds tránh xếp cùng một câu hai lần, coachQueue tuần tự hóa yêu cầu. POST B/messages/302/coach gửi {}. Khi thử lại có ?retry=true.
3. [PracticeController.coachTurn](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L134) → [TurnCoachService.coach](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java#L110) → sessions.reserve → lock → [TurnCoachRepository.find](backend/src/main/java/vn/englishconversation/conversation/repository/TurnCoachRepository.java#L18) theo khóa 42:coach:302. Đã có kết quả thì đọc lại bằng result. Thử lại phải thỏa canRetry và thời gian chờ.
4. [TurnCoachService.prompt](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java#L212) đọc practices.session và practices.messages. Tìm đúng LEARNER số 302, rồi tìm ASSISTANT gần nhất có ID nhỏ hơn 302, tức 301. Không lấy câu 303 trả lời sau đó. Ví dụ “I want stay for two nights.” trả lời đúng thời lượng nhưng thiếu “to” sau “want”. Vì vậy answeredQuestion và grammarOk có thể khác nhau.
5. addRequest loại COACH → [TurnCoachRepository.create](backend/src/main/java/vn/englishconversation/conversation/repository/TurnCoachRepository.java#L27) → [AiRequestCoordinator.claimCoach](backend/src/main/java/vn/englishconversation/ai/service/AiRequestCoordinator.java#L59) → invoke → complete. [TurnCoachService.validate](backend/src/main/java/vn/englishconversation/conversation/service/TurnCoachService.java#L273) kiểm tra đầu ra tối đa 12.000 ký tự, cấu trúc JSON, hai cờ boolean, các trường chuỗi bắt buộc và vocabularyLevel. [TurnCoachRepository.save](backend/src/main/java/vn/englishconversation/conversation/repository/TurnCoachRepository.java#L32) lưu JSON đã kiểm tra theo ai_request_id. Nếu validation thất bại, không dùng phần trả lời thô làm lời sửa.
6. React cập nhật coachMap và hiển thị theo [TurnCoachResponse](backend/src/main/java/vn/englishconversation/conversation/dto/TurnCoachResponse.java#L5). Ví dụ correctedSentence là “I want to stay for two nights.”, naturalExpression là “I’d like to stay for two nights.”, grammarFeedbackVi giải thích cấu trúc want + to + động từ. messages.content của 302 vẫn giữ nguyên. Câu sửa có thể làm câu mẫu cho tính năng đọc lại trong [tài liệu luyện nói](BAO-VE-GHI-AM-VA-LUYEN-NOI.md).

## 7. Kết thúc và tạo nhận xét cả buổi · FEEDBACK

### 7.1. Chốt trạng thái

1. [PracticeChat.action('finish')](frontend/src/features/conversation/components/PracticeChat.tsx#L820) dừng giọng đọc rồi gửi POST B/finish. [PracticeController.finish](backend/src/main/java/vn/englishconversation/conversation/controller/PracticeController.java#L169) → [PracticeService.finish](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java#L47) → [PracticeSessionService.finish](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L288). Trong giao dịch, lock kiểm tra chủ buổi. Nếu ACTIVE thì expire và kiểm tra pendingSessionRequests. Còn tác vụ gây bận thì trả PRACTICE_BUSY.
2. [PracticeRepository.hasSuccessfulExchange](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L69) tìm lượt số lớn hơn 0 có trạng thái SUCCEEDED và có cả tin LEARNER lẫn ASSISTANT cùng turn_id. Ví dụ 302 + 303 thỏa điều kiện. Nếu chỉ có lời chào 301, buổi thành ABANDONED. Nếu đã có ít nhất một cặp thành công, buổi thành COMPLETED. Không cần dùng hết 20 lượt.
3. [PracticeRepository.finishSession](backend/src/main/java/vn/englishconversation/conversation/repository/PracticeRepository.java#L192) cập nhật practice_sessions, expireSessionDrafts xử lý nháp, view trả trạng thái. React chỉ gắn [SessionFeedback.SessionFeedback](frontend/src/features/feedback/components/SessionFeedback.tsx#L47) ở màn hình chat khi buổi COMPLETED.

### 7.2. Đọc trước, chỉ tạo khi cần

1. [SessionFeedback.load](frontend/src/features/feedback/components/SessionFeedback.tsx#L65) GET B/feedback → [FeedbackController.get](backend/src/main/java/vn/englishconversation/feedback/controller/FeedbackController.java#L22) → [PracticeService.getFeedback](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java#L49) → [FeedbackService.getFeedback](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackService.java#L42) → [FeedbackStore.view](backend/src/main/java/vn/englishconversation/feedback/repository/FeedbackStore.java#L122). Với kết quả có sẵn, service có thể bổ sung khung trả lời qua [FeedbackAnswerGuide.withFrames](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackAnswerGuide.java#L39). GET không tạo yêu cầu Gemini mới.
2. Nếu NOT_STARTED, effect dùng autoStarted để gọi [SessionFeedback.generate](frontend/src/features/feedback/components/SessionFeedback.tsx#L81) với false một lần. POST B/feedback → [FeedbackController.generate](backend/src/main/java/vn/englishconversation/feedback/controller/FeedbackController.java#L28) → [PracticeService.generateFeedback](backend/src/main/java/vn/englishconversation/conversation/service/PracticeService.java#L50) → [FeedbackService.generateFeedback](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackService.java#L55). Backend kiểm tra lại COMPLETED, nếu không đủ trả 409 PRACTICE_NOT_COMPLETED.
3. feedbackOperation tìm yêu cầu cũ. Khi tạo mới, service kiểm tra khả năng gọi, xử lý yêu cầu chat chưa rõ theo quy tắc, kiểm tra idle, thêm ai_requests loại FEEDBACK với khóa review và [FeedbackStore.create](backend/src/main/java/vn/englishconversation/feedback/repository/FeedbackStore.java#L32) tạo session_feedback.
4. [FeedbackService.prompt](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackService.java#L145) lấy snapshot, trình độ, hai vai, mục tiêu và messages → [FeedbackAnalysis.prompt](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackAnalysis.java#L54). Khác với việc lấy đoạn lịch sử gần nhất trong CHAT, khi nội dung vượt giới hạn phân tích, nhánh này có thể trả 422 CONTEXT_LIMIT. claim → callProvider lấy JSON. Đây là phân tích hội thoại, không phải cộng các điểm Coach.
5. [FeedbackValidationService.validate](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackValidationService.java#L24) chạy ngoài giao dịch → [FeedbackAnalysis.validate](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackAnalysis.java#L222) đối chiếu sourceMessageId, câu gốc, nội dung đề xuất và cấu trúc kết quả. Các kiểm tra preservesFacts giúp hạn chế thay đổi dữ kiện như số lượng. [FeedbackVocabulary.verify](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackVocabulary.java#L24) dùng vocabularyReferences để đối chiếu từ vựng với học liệu. Đầu ra không hợp lệ được chuyển thành lỗi FEEDBACK_INVALID.
6. complete → [FeedbackService.applyFeedbackOutcome](backend/src/main/java/vn/englishconversation/feedback/service/FeedbackService.java#L138) → recordOutcome. Hợp lệ thì [FeedbackStore.save](backend/src/main/java/vn/englishconversation/feedback/repository/FeedbackStore.java#L67) lưu các dòng dưới đây. Nếu không hợp lệ, setStatus ghi trạng thái lỗi. Khi có thành phần tiến độ, save còn tạo thông báo về kết quả.

| Bảng | Dữ liệu phục vụ giao diện |
|---|---|
| session_feedback | Trạng thái, tóm tắt, điểm mạnh, đánh giá mục tiêu, hướng luyện tiếp, coaching_json |
| feedback_items | Từng lỗi hoặc đề xuất cải thiện, source_message_id, câu gốc, câu sửa, giải thích |
| feedback_suggestions | Từ hoặc cụm từ, nghĩa tiếng Việt, ví dụ, từ loại và dữ liệu nguồn |

7. view trả kết quả. React gọi setReview để hiển thị mục tiêu, sửa lỗi và từ vựng. Nếu GET còn RUNNING hoặc PENDING, load hẹn kiểm tra sau 1,8 giây. Chỉ khi cần thử lại mới dùng POST B/feedback/retry với acknowledgeUnknown. Đọc lại kết quả đã có không yêu cầu người học kết thúc buổi lần nữa.

### 7.3. Lưu từ từ nhận xét vào sổ tay

[SessionFeedback · lưu thẻ](frontend/src/features/feedback/components/SessionFeedback.tsx#L195) → POST /learning/cards/from-suggestion/{id} → [LearningController.save](backend/src/main/java/vn/englishconversation/learning/controller/LearningController.java#L33) → [LearningService.save](backend/src/main/java/vn/englishconversation/learning/service/LearningService.java#L54) → [ReviewService.saveSuggestion](backend/src/main/java/vn/englishconversation/review/service/ReviewService.java#L66). lockOwner → [FeedbackStore.suggestion](backend/src/main/java/vn/englishconversation/feedback/repository/FeedbackStore.java#L210) kiểm tra quyền, từ chối khi meaningVerified là false → savedSuggestion tìm thẻ cũ → [ReviewRepository.save](backend/src/main/java/vn/englishconversation/review/repository/ReviewRepository.java#L130) thêm review_items nếu chưa có. Đây là thao tác do người học chọn. HINT trong hội thoại và feedback_suggestions cuối buổi có mục đích riêng.

## 8. Khi gặp lỗi trong buổi demo

| Hiện tượng | Vị trí kiểm tra |
|---|---|
| Gửi hai lần cùng mã | priorTurn so khớp loại và fingerprint. Cùng dữ liệu thì replay, khác dữ liệu trả 409. |
| Có tin người học nhưng chưa có câu AI | Xem conversation_turns.status, ai_requests và ai_attempts. Không suy ra mất tin chỉ vì HTTP bị ngắt. |
| HINT hoặc CHAT lỗi | POST B/operations/{operation}/retry → [PracticeSessionService.retry](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L220). Nếu UNKNOWN, cần xác nhận vì lần trước có thể đã được nhà cung cấp xử lý. |
| Muốn bỏ qua lỗi | POST B/operations/{operation}/skip → [PracticeSessionService.skip](backend/src/main/java/vn/englishconversation/conversation/service/PracticeSessionService.java#L267). Chỉ áp dụng CHAT/HINT ở FAILED hoặc UNKNOWN, trừ lượt mở đầu. |
| Mở buổi cũ không thấy nút giải thích | Kiểm tra ACTIVE và câu ASSISTANT mới nhất. |
| Bấm kết thúc mà không có nhận xét | Xem COMPLETED hay ABANDONED, sau đó kiểm tra GET và POST feedback riêng. |

## 9. Kịch bản demo ngắn

1. Mở DevTools → Network, lọc practice-sessions. Dùng tài khoản thử nghiệm và dữ liệu giả. Che cookie, CSRF và thông tin cá nhân.
2. Chỉ ra POST tạo buổi và lượt 0. Trên cùng câu AI, phân biệt GET explanation, POST explanation và POST hints bằng cột Method. Hai chức năng trợ giúp không tạo lượt học mới.
3. Gửi câu có lỗi. Chỉ ra POST turns, hai tin nhắn cùng lượt, rồi mở Coach trên tin LEARNER. So sánh câu gốc và correctedSentence.
4. Kết thúc sau ít nhất một cặp trao đổi thành công. Chỉ ra POST finish, GET feedback và POST feedback khi chưa có kết quả. Khi mở lại, giải thích lý do chỉ cần đọc bản đã lưu.
5. Khi trình bày ngoại tuyến, dùng mã nguồn và ví dụ trên. Chỉ demo với nhà cung cấp thật khi đã có quyền sử dụng và hạn mức.

Tài liệu mô tả mã nguồn tại thời điểm khảo sát. Chưa gọi Gemini, chưa chạy truy vấn trên MySQL và chưa xác minh giao diện trực tiếp.


## 10. Truy vết MySQL trên dữ liệu thử nghiệm

Truy vấn minh họa chỉ đọc ID và trạng thái. Thay 42 và 5 bằng mã buổi và chủ buổi thử nghiệm được phép xem. Đây là truy vấn học tập, chưa chạy trên MySQL.

~~~sql
SELECT t.turn_no, t.kind, t.status, t.ai_request_id,
       m.id AS message_id, m.sender, m.turn_id
FROM practice_sessions s
JOIN conversation_turns t ON t.session_id = s.id
LEFT JOIN messages m ON m.turn_id = t.id AND m.session_id = s.id
WHERE s.id = 42 AND s.user_id = 5
ORDER BY t.turn_no, m.id;
~~~

Một lượt thành công có thể hiện thành hai dòng vì mỗi dòng đại diện cho một tin nhắn. Muốn đếm lượt người học trong kết quả này, đếm các t.id khác nhau có turn_no > 0. Muốn xác nhận buổi đủ điều kiện hoàn thành, xem thêm trạng thái thành công và đủ cả hai người gửi như hasSuccessfulExchange. Các khóa duy nhất trên (session_id, turn_no) và (session_id, client_request_id) trong V16 bảo vệ thứ tự và chống trùng ở mức database.

### Các migration nên mở khi thuyết trình

- [V13__ai_work_tracking.sql](backend/src/main/resources/db/migration/V13__ai_work_tracking.sql)
- [V16__conversation_and_feedback.sql](backend/src/main/resources/db/migration/V16__conversation_and_feedback.sql)
- [V30__persist_assistant_hints.sql](backend/src/main/resources/db/migration/V30__persist_assistant_hints.sql)
- [V32__conversation_feedback_coaching.sql](backend/src/main/resources/db/migration/V32__conversation_feedback_coaching.sql)
- [V34__persist_practice_coach_results.sql](backend/src/main/resources/db/migration/V34__persist_practice_coach_results.sql)
- [V35__separate_coach_admission.sql](backend/src/main/resources/db/migration/V35__separate_coach_admission.sql)
- [V36__separate_explanation_admission.sql](backend/src/main/resources/db/migration/V36__separate_explanation_admission.sql)
