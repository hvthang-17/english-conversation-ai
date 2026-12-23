# Gemini và âm thanh

Backend dùng Gemini cho hội thoại, chép lời, gợi ý, giải thích, góp ý từng câu và nhận xét cuối buổi. Azure Speech chấm phát âm khi được bật. Các ca kiểm tra thật trên Chrome dùng `gemini-3.5-flash-lite`. [ADR 0027](../decisions/0027-gemini-only.md) · [Kết quả kiểm thử thật](../development/acceptance/g6-live-chrome.md).

## Các tác vụ

COACH lưu kết quả tại V34. Từ V35, COACH dùng hạn mức theo phút và đồng thời riêng với hội thoại. Giao diện gọi COACH sau khi backend tiếp nhận câu nói hoặc khi học viên yêu cầu góp ý. Chấm đọc lại dùng hạn mức phát âm riêng, có chống gọi trùng. Dịch vụ chấm local xử lý âm vị theo câu mẫu. [ADR 0024](../decisions/0024-practice-coach-safety.md) · [ADR 0025](../decisions/0025-separate-coach-admission.md)
1. Hội thoại: tình huống, vai trò, trình độ, mục tiêu, lịch sử giới hạn và câu mới → câu AI.
2. Chép lời: audio phù hợp → văn bản để người học xem/sửa; không tự chuyển thành lượt hội thoại.
3. Phản hồi cuối buổi: hội thoại → summary, strengths, corrections, vocabulary, nextPractice.
4. Gợi ý HINT dùng bối cảnh hiện tại để giúp người học tự trả lời. Kết quả được lưu theo câu AI trong `assistant_hints` và khôi phục qua API đọc. Kết quả nằm ngoài transcript và số lượt. Tác vụ vẫn tính usage và quota AI. [ADR 0017](../decisions/0017-persist-conversation-hints.md).
5. EXPLAIN chuyển câu AI gần nhất thành câu tiếng Anh đơn giản và nghĩa tiếng Việt theo trình độ. Backend dùng JSON Schema, xác thực đầu ra và lưu theo câu trong `assistant_explanations`. EXPLAIN có quota riêng từ V36. Phần giải thích nằm ngoài transcript và lịch sử gửi provider khi hội thoại tiếp. [Hợp đồng](../api/practice.md#giải-thích-câu-ai) · [ADR 0026](../decisions/0026-separate-explanation-admission.md)

Prompt `practice-text-v2` yêu cầu đổi sang tiếng Anh đơn giản hoặc đưa hai lựa chọn khi người học gặp khó, và kết thúc tự nhiên khi đạt mục tiêu. Mục tiêu hồ sơ và các lỗi thường gặp đi vào ngữ cảnh người học khi còn ngân sách độ dài, ngoài chỉ dẫn hệ thống.

Prompt `turn-coach-v4` đánh giá riêng ngữ pháp và độ phù hợp ngữ cảnh, chấp nhận câu hỏi làm rõ và cách dùng Anh–Anh hoặc Anh–Mỹ. Câu đúng, phù hợp được giữ nguyên. Gợi ý diễn đạt nằm ở trường riêng. Schema và bộ kiểm tra dùng cùng sáu mã từ A1 đến C2 cho `vocabularyLevel`. COACH có tối đa 1.536 token đầu ra. Lỗi 5xx lưu mã HTTP của Gemini ở lần gọi, giữ trạng thái chưa rõ kết quả và chỉ cho [thử lại có giới hạn](../api/practice.md#thử-lại-góp-ý) khi người học chủ động yêu cầu.

Corrections cần câu gốc, câu đề xuất, loại lỗi/đề xuất diễn đạt và giải thích. Đối chiếu ID tin của học viên thuộc chính buổi và kiểm tra đoạn trích có trong tin nguồn. Cho phép danh sách lỗi rỗng. Không suy ra điểm phát âm/CEFR từ bản chép lời. Prompt `practice-feedback-v3` yêu cầu `partOfSpeech` theo nghĩa trong câu ví dụ. Backend chỉ chấp nhận mã trong danh sách, có `UNKNOWN` khi không chắc chắn. [Gemini Structured Outputs](https://ai.google.dev/gemini-api/docs/structured-output).

## Đầu vào và đầu ra

Backend gọi Gemini bằng `GEMINI_API_KEY` và `GEMINI_CHAT_MODEL` cho cả hội thoại và chép lời.
Riêng COACH có thể chọn `GEMINI_COACH_MODEL` cho lần đầu và lần thử lại. Khi để trống, COACH dùng model chung. Backend chọn model từ cấu hình trước khi ghi `ai_attempts` và dùng cùng lựa chọn để gọi API. Khi Gemini cung cấp `modelVersion`, backend lưu phiên bản thực tế. Nếu phiên bản khác model chung, hệ thống để trống chi phí ước tính để tránh áp sai đơn giá. Không tự gọi model thứ hai khi gặp 503.
System instruction thuộc server; nội dung người dùng là dữ liệu. Không cho hội thoại thay đổi quyền truy cập, đọc secrets, gọi công cụ hoặc sửa database. Validate cấu trúc, giới hạn và kiểu dữ liệu đầu ra; không thực thi mã hoặc render HTML thô từ AI.

Giới hạn tối đa 20 lượt LEARNER/buổi đã chốt tại ADR 0005; opening, HINT và retry không tính thêm. Giới hạn ký tự/token/context/usage phải cấu hình. Giới hạn bản ghi và chấm phát âm trong hội thoại VOICE là 30 giây theo ADR 0016. Không tự cắt ngữ cảnh làm sai vai trò; chính sách rút gọn phải có kiểm thử.

## Lỗi và chi phí
Timeout và retry có giới hạn; không retry lỗi đầu vào/xác thực. Xử lý 429 theo hướng dẫn dịch vụ, tránh vòng lặp gọi mất phí. RequestId/idempotency do ứng dụng quản lý; không giả định nhà cung cấp chống trùng. Không ghi thành công khi chưa có kết quả hợp lệ.

Ghi model, tác vụ, thời gian, trạng thái và usage nếu API cung cấp. Chi phí chỉ là ước tính theo bảng giá và thời điểm, không coi số token là hóa đơn.

Thiết kế lưu trữ thống nhất tại [database](database.md) và [workflow](database.md#6-luồng-dữ-liệu): ai_requests là tác vụ logic, ai_attempts là từng lần gọi provider; không dùng bảng ai_request_logs cũ. conversation_turns/audio_submissions/session_feedback giữ FK tới tác vụ phù hợp. Không lưu prompt/response thô vào log. Timeout chưa rõ kết quả dùng UNKNOWN và xử lý có giới hạn; không tự coi là chưa phát sinh chi phí. Ước tính thiết kế dùng USD, chưa biết để NULL.

Phiên bản prompt chỉ lưu mã version trong log; bối cảnh phục vụ buổi được snapshot theo thiết kế session. Nguồn message của feedback phải kiểm tra cùng session, LEARNER và câu trích hợp lệ. Hoàn tất kết quả phải kiểm tra đối tượng chưa bị xóa; không tái tạo dữ liệu vì provider trả muộn.

## Âm thanh
Kiểm tra MIME/container/codec được trình duyệt tạo và model chấp nhận; kiểm tra kích thước và thời lượng ở server. Định dạng khai báo từ client không đủ bằng chứng. HTTPS phục vụ micro khi triển khai.

Thông báo dữ liệu gửi ngoài trước thao tác. Dọn tài nguyên local sau thành công/lỗi và định kỳ dọn tệp sót hết hạn. Nếu dùng upload phía nhà cung cấp, kiểm tra retention và thao tác xóa riêng; không hứa rằng xóa local đồng nghĩa xóa mọi bản sao bên ngoài.

G6 gửi WAV đã xác minh bằng inlineData trong generateContent. Tác vụ TRANSCRIPTION dùng cùng admission/quota với hội thoại, có prompt version riêng và lưu usage khi provider cung cấp; chi phí âm thanh để NULL khi chưa có đơn giá phù hợp. audio_submissions giữ transcript chờ được gửi vào hội thoại. Xóa buổi chuyển audio sang DELETION_PENDING, xóa transcript và gỡ session. Worker giữ storage_key đến khi file local đã dọn.

## Tài liệu chính thức cần kiểm tra khi triển khai
- [Gemini API](https://ai.google.dev/gemini-api/docs)
- [Audio understanding](https://ai.google.dev/gemini-api/docs/audio)
- [Structured output](https://ai.google.dev/gemini-api/docs/structured-output)
- [Pricing](https://ai.google.dev/gemini-api/docs/pricing)

Tra tài liệu nhà cung cấp để kiểm tra khả năng của model và đơn giá trước khi đổi cấu hình.

G6 áp dụng hai TTL độc lập cho audio và bản chép nháp, thông báo xử lý ngoài hệ thống và kiểm tra giới hạn 30 giây cho bản ghi VOICE mới. Matrix thiết bị, purge log và backup được theo dõi trong [chính sách dữ liệu và trình duyệt](../product/data-and-browser-proposal.md). Không lấy TTL local làm cam kết retention Google. Phase 0 dùng fixture offline. Kết quả gọi thật về sau được ghi trong [hồ sơ nghiệm thu G6](../development/acceptance/g6-live-chrome.md).

## G6 chép lời và chấm phát âm

Trong G6, giao diện gửi bản ghi để chép lời khi mic dừng. Khi chép lời thành công, giao diện tự gửi bản chép hợp lệ qua API audio. Backend tiếp nhận bản chép để lưu tin người học và gọi CHAT. Khi chấm phát âm được bật, ứng dụng mặc định yêu cầu Azure UNSCRIPTED en-US chấm audio gốc tối đa 30 giây và còn hạn sau xác nhận. Giọng câu AI dùng TTS tiếng Anh cục bộ. Chấm dùng hạn mức Azure riêng với Gemini. Lỗi chấm hoặc audio hết hạn không chặn CHAT. [ADR 0016](../decisions/0016-g6-direct-voice-submission.md)
