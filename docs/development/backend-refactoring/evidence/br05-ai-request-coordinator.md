# BR-05 — Điều phối tác vụ Gemini

Ngày: 28/11/2026. Quyết định: [ADR 0019](../../../decisions/0019-gemini-request-coordinator.md). Trạng thái nghiệm thu được chốt sau lượt MySQL cuối.

## Phân trách nhiệm

- AiAdmissionService giữ nguyên khóa MySQL, timeout, connection và commit/release; BR-13 còn mở.
- AiRequestCoordinator quản lý Work/replay, reserve, quota trước prompt/claim, tạo attempt, invoke ngoài transaction, completion transaction với fencing, expiry request/attempt, usage/cost và các transition request chung.
- Callback applyChatOutcome, applyHintOutcome, applyExplanationOutcome, applyFeedbackOutcome và applyTranscriptionOutcome giữ validation và dữ liệu riêng. Các service theo tác vụ sẽ tách ở BR-06.
- Coordinator không import auth/conversation/feedback/voice/pronunciation hoặc DTO HTTP. Callback lock/check thuộc nghiệp vụ, bảo toàn thứ tự khóa owner → session và expiry trước kiểm tra attempt.
- Không thêm dependency, migration, đổi snapshot/API hoặc gọi dịch vụ ngoài thật. Không chuyển Azure vào coordinator.

## Hợp đồng thực thi

1. reserve callback giữ khóa admission qua commit, kiểm tra owner/idempotency/retry trước claim. Replay không dispatch provider.
2. claim kiểm tra quota rồi mới dựng prompt, cập nhật request và attempt; callback task cập nhật turn/feedback/touch cùng transaction.
3. invoke từ chối transaction đang hoạt động; lỗi RuntimeException và text sai vẫn được phân loại như trước.
4. complete mở transaction READ_COMMITTED, gọi callback khóa/check trước, đọc request rồi chỉ cho callback ghi chạy nếu eligible + RUNNING + đúng attempt. View đọc cùng transaction. Xóa session làm khóa thất bại; không ghi lại kết quả muộn.
5. expiry ghi UNKNOWN cho attempt; request auxiliary chuyển FAILED/retryable, còn CHAT/FEEDBACK giữ UNKNOWN. Callback chỉ dọn draft/turn/feedback và touch. Retry đặc thù/validator recovery giữ trong nghiệp vụ.

## Kiểm thử

| Hành vi | Bằng chứng |
| --- | --- |
| Đủ năm task ghi request/attempt SUCCEEDED, token và latency | allGeminiTaskKindsPersistUsageAndKeepProviderOutsideTransactions |
| Lease hết hạn, provider trả muộn bị fence, retry đạt trần | expiredLeaseFencesLateCompletionAndRetryLimitStillApplies |
| Provider không chạy trong transaction | Guard ở FixtureProvider cho mọi lời gọi tích hợp; AiRequestCoordinatorTest kiểm tra invoke từ chối transaction/replay |
| Quota trước prompt/attempt | Unit quotaRejectsBeforePromptAndAttemptCreation và ca cạnh tranh MySQL hiện có |
| Stale attempt hoặc buổi đóng không gọi callback ghi | Unit completionFencesAttemptAndRunsViewWithoutCallingTaskForStaleWork và ca xóa khi provider chạy |
| Timeout, retry cùng turn, hai request cùng key | timeoutKeepsLearnerTextAndRetryReusesTurn; concurrentCallsSerializeSessionAndEnforceGlobalQuotaBeforeDispatch; hintRestoresAfterLostResponseAndDeduplicatesAcrossTabs |
| Validation output và hồi phục feedback theo phiên bản | Các ca feedback/explanation/transcription trong PracticeMysqlTest |

Lệnh: đặt MAVEN_ARGS='-o clean' rồi chạy scripts/phase2/test-mysql.ps1 trên MySQL portable. Provider giả lập, dữ liệu hư cấu, schema riêng. Chỉ đóng task khi test cuối đạt. Các test Azure/Mailpit không bật được báo skipped, không coi là đã chạy.

## Kết quả nghiệm thu

**BR-05 hoàn tất.** Lượt cuối `.runtime/br05/final-mysql.log`: clean verify + phase2 MySQL **BUILD SUCCESS**, 154 test, 0 failure/error, 52 skipped. PracticeMysqlTest: 49 ca, 0 lỗi, 7 skipped theo điều kiện provider tùy chọn. AiRequestCoordinatorTest: 4/4 đạt. Lượt đầu `.runtime/br05/mysql.log` chỉ lỗi stubbing trong một unit test (stubbing lần hai kích hoạt exception của lần đầu); đã đổi sang doReturn và chạy lại toàn bộ.

Đã kiểm tra liên kết tài liệu, diff whitespace và dependency: coordinator không import module nghiệp vụ; PracticeService không gọi provider trực tiếp. AiAdmissionService không đổi thuật toán khóa. Không thay schema/dependency/API/snapshot và không gọi provider thật. MySQL portable được dừng sau kiểm thử; schema test giữ lại theo script. BR-06 và BR-13 vẫn mở.
