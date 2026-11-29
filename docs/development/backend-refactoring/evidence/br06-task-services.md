# BR-06 — Service theo tác vụ

Ngày 28/11/2026. Chỉ đóng sau hồi quy MySQL cuối.

## Phân trách nhiệm

| Lớp | Trách nhiệm |
| --- | --- |
| VoiceDraftService | Upload, recover/get, confirm/discard, transcription callback, kiểm tra nháp và cleanup file trong finally |
| FeedbackService | Get/generate/retry feedback, dựng prompt từ snapshot, callback lưu feedback |
| FeedbackValidationService | FeedbackAnalysis và FeedbackVocabulary kiểm tra đầu ra ngoài transaction |
| HintService | Xin/đọc hint, chống trùng theo câu và client key, kiểm tra câu AI hiện tại |
| ExplanationService | Xin/đọc/retry explanation và validate nguồn/đầu ra, callback lưu explanation |
| PracticeSessionService | Tạo buổi, gửi lượt, retry/skip CHAT/HINT, kết thúc, view transcript; khóa owner/session, snapshot, giới hạn 20 lượt và helper session dùng chung |
| PracticeService | Facade tương thích caller Java hiện có; chuyển tiếp lifecycle sang PracticeSessionService và tác vụ sang service sở hữu; không giữ nghiệp vụ tác vụ |

Controller feedback inject FeedbackService. PracticeController gọi trực tiếp VoiceDraftService, HintService và ExplanationService cho endpoint tương ứng; route/DTO và HTTP status không đổi. Facade giữ cho các caller/test hiện có không phải đổi đồng thời.

## Chiều phụ thuộc

Controller/facade → service tác vụ → PracticeSessionService → repository/AiRequestCoordinator. PracticeSessionService không inject service tác vụ hoặc facade, không gọi ngược; các callback local truyền xuống coordinator, không biến thành dependency Spring ngược chiều. FeedbackValidationService không gọi PracticeService. Các đoạn prompt và validation được giữ theo bộ kiểm tra hiện hành.

Service tác vụ dùng TransactionTemplate READ_COMMITTED của session qua inTransaction để giữ ranh giới transaction hiện có; helper lock/claim/expire cần được gọi tại đúng điểm đã có. Coordinator vẫn giữ reservation/provider/completion; không thêm @Transactional quanh cả endpoint có lời gọi provider. Confirm audio dùng acceptLearner của session để giữ một nơi áp 20 lượt/idempotency; view hint và callback HINT phục vụ retry/view transcript vẫn thuộc lifecycle dùng chung.

## Hồi quy

Chạy clean verify bằng script phase2 trên schema mới, provider giả lập. PracticeMysqlTest đi qua facade và controller HTTP, vì vậy xác minh cả caller tương thích và route gọi service sở hữu.

- Upload/get/recover/confirm/discard, TTL, dọn audio khi lỗi/xóa và completion muộn: các ca voice hiện có.
- Hint chống trùng/khôi phục/không tăng lượt và 20 lượt: createsSnapshotReplaysAndEnforcesOwnershipHintAndTurnLimit, hintRestoresAfterLostResponseAndDeduplicatesAcrossTabs.
- Explanation đúng câu/latest/owner, retry và output sai: các ca explanation hiện có.
- Feedback validate ngoài transaction (guard FeedbackValidationService), lỗi không mất transcript, retry validator và vocabulary evidence: các ca feedback hiện có.
- HTTP session/CSRF và tất cả năm task usage: httpFlowEnforcesSessionAndCsrf; allGeminiTaskKindsPersistUsageAndKeepProviderOutsideTransactions.

Log cuối được ghi khi chạy xong. Không đổi migration/dependency, provider hoặc cơ chế admission. BR-13 vẫn mở.

## Kết quả

**BR-06 hoàn tất.** Mã cuối chạy clean verify + phase2 MySQL thành công, 154 test, 0 failure/error, 52 skipped theo điều kiện bộ ngoài phase2/provider tùy chọn. PracticeMysqlTest: 49 ca, 0 lỗi, 7 skipped; bao gồm HTTP/CSRF, voice TTL/cleanup, hint không tăng lượt, feedback lỗi/retry, explanation nguồn hợp lệ và usage năm tác vụ. Guard FeedbackValidationService không phát hiện phân tích trong transaction.

Log: `.runtime/br06/final-mysql.log`. Biên dịch sạch, kiểm tra chiều phụ thuộc, liên kết tài liệu và diff whitespace đã thực hiện. Không có chiều phụ thuộc ngược từ session service về facade/service tác vụ. Lượt trước `.runtime/br06/mysql.log` cũng đạt; lượt cuối kiểm chứng thêm việc chuyển prompt feedback về FeedbackService.

MySQL portable do tác vụ khởi động được dừng sạch sau hồi quy; schema test giữ lại theo script. Không gọi provider thật, không commit/push. BR-07 và BR-13 còn mở.
