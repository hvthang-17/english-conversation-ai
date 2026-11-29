# BR-04 — Persistence hội thoại

Ngày 28/11/2026. Phạm vi: tách persistence khỏi PracticeService; không đổi hợp đồng API, snapshot JSON, schema, admission hoặc chính sách retry/quota.

## Thay đổi

64 vị trí gọi JdbcStore còn lại được đưa khỏi PracticeService. Các câu truy vấn trùng về cooldown và release UNKNOWN được dùng chung phương thức repository. Tên method mô tả thao tác; SQL, alias DTO ngày giờ, thứ tự tham số và thứ tự gọi trong transaction được giữ. Service không nhận JdbcStore.Row hoặc Map đại diện hàng DB; Map còn dùng cho prompt schema và điểm phát âm theo message.

| Repository | Dữ liệu / projection |
| --- | --- |
| conversation/PracticeRepository | Session/snapshot, prior create/turn, message có audio, turns, trạng thái buổi/lượt; PriorSession, PriorTurn, Turn, AcceptedAudio và các projection ID |
| scenario/PracticeScenarioRepository | Tình huống và vai dùng chụp snapshot; ScenarioSource (title chỉ có ở tình huống, null ở variant) |
| voice/VoiceDraftRepository | Audio prior/recovery/draft/confirm/expiry; AudioPrior, AudioState, AudioLink |
| conversation/AssistantHelpRepository | Hint/explanation, liên kết request/message và trạng thái; HintLink.messageId nullable vì LEFT JOIN |
| ai/AiWorkRepository | Request/attempt, quota counts, claim/completion/lease; RequestState, SelectedOperation, ExpiredRequest |
| feedback/FeedbackStore | Lookup request của feedback qua FeedbackOperation, cùng persistence feedback đã có |

Mapper nằm trong repository. RequestState không giả tạo retryIso khi query request không chọn alias ngày giờ; SelectedOperation chứa alias đó cho response. Mã lỗi, validation và chuyển trạng thái nghiệp vụ tiếp tục ở service.

## Hợp đồng transaction và khóa

Repository không mở transaction độc lập hoặc gọi provider. Các điều kiện dưới đây thuộc caller, được ghi thêm tại JavaDoc repository:

| Nhóm phương thức | Điều kiện sử dụng |
| --- | --- |
| lockActiveAccount → priorSession / ownedSession(lock=true) | Trong transaction hiện có; khóa user ACTIVE/security_version trước session. priorSession giữ FOR UPDATE theo owner/client key. Không đảo thứ tự khóa. |
| availableScenario / roleVariant | Đọc FOR SHARE trong transaction reservation, sau khóa tài khoản. Điều kiện public topic/status/level giữ nguyên. |
| createSession, addTurn/addLearnerMessage, switch/finish/start/complete/expire/skip turn | Caller giữ khóa owner/session tương ứng; các write tham gia cùng transaction, giữ version increment và predicate cũ. |
| AI quota counts, createRequest, claimRequest/startAttempt | Qua AiAdmissionService.reserve, advisory lock giữ đến commit; isolation READ_COMMITTED. Không đưa lời gọi provider vào transaction. |
| request, priorTurn, help/draft lookup rồi mutation | Caller đã kiểm tra/khóa session của owner; repository không được dùng ID trần để thay bước phân quyền. |
| completeAttempt/completeRequest và expireAttempt/expireRequest | Caller kiểm tra trạng thái/attempt hiện tại sau khi khóa session. Kết quả trả muộn không bỏ qua các kiểm tra này. |
| Hint/explanation/draft writes và lookup feedback | Cùng transaction của session; storage và provider vẫn do service điều phối ở điểm cũ. |
| session/read-only projection/messages | Có thể đọc ngoài transaction khi xây prompt/validate kết quả theo luồng hiện tại; dữ liệu đọc không tự cấp quyền ghi. API view vẫn kiểm tra owner. |

TransactionTemplate, isolation, reserve → provider → completion, hash idempotency và cấu trúc Snapshot không đổi. Provider về sau khi xóa buổi phải thất bại ở bước khóa/lookup; repository không dùng upsert tạo lại dữ liệu đã xóa.

## Kiểm chứng

Tại gốc: đặt `MAVEN_ARGS='-o clean'` trong process thử rồi chạy `scripts/phase2/test-mysql.ps1`. Schema mới riêng cho hội thoại/catalog/upgrade, fake provider; không gọi Gemini/Azure thật. Log cuối `.runtime/br04/final-mysql.log`; lượt trước khi chốt source `.runtime/br04/mysql.log` không dùng nghiệm thu vì kiểu class bị thay trong lúc test chạy.

| Yêu cầu | Ca hồi quy hiện có |
| --- | --- |
| create/send/get/finish, snapshot/owner, cùng key khác dữ liệu | createsSnapshotReplaysAndEnforcesOwnershipHintAndTurnLimit; httpFlowEnforcesSessionAndCsrf |
| retry giữ đúng turn/message | timeoutKeepsLearnerTextAndRetryReusesTurn |
| Hai lượt cạnh tranh, global quota | concurrentCallsSerializeSessionAndEnforceGlobalQuotaBeforeDispatch |
| Xóa khi provider đang chạy | deletingWhileProviderRunsDiscardsLateResultAndDetachesMetadata |
| Voice/draft sau xóa | deletingPracticeDuringTranscriptionKeepsCleanupReferenceAndBlocksLateDraft |
| Hint khôi phục/chống trùng và kết quả muộn | hintRestoresAfterLostResponseAndDeduplicatesAcrossTabs; deletingSessionWhileHintRunsPreventsLatePersistence |
| Nullable/UTC/BIGINT của Session | PracticeProjectionMysqlTest |

Kiểm tra tĩnh thêm: PracticeService không còn import JdbcStore/Row, accessor number/flag hoặc chuỗi SQL SELECT/INSERT/UPDATE/DELETE; tất cả repository mới trả kiểu scalar/record/List/Optional. Build thành công một mình không thay bằng chứng MySQL. Chỉ đóng BR-04 sau khi lượt cuối đạt; BR-05–BR-06 tiếp tục mở.

## Kết quả nghiệm thu

**BR-04 hoàn tất.** Lượt cuối clean verify + phase2 MySQL: **BUILD SUCCESS**, 148 test, 0 failure/error, 52 skipped do các bộ ngoài phase2/provider tùy chọn. PracticeMysqlTest: 47 ca, 0 failure/error, 7 skipped theo điều kiện Azure/Mailpit; ProfileCatalogMysqlTest: 8/8 đạt (gồm upgrade); PracticeProjectionMysqlTest: 1/1 đạt, không skip. Các ca chống trùng/cạnh tranh/owner/xóa trong ma trận trên chạy trong bộ hội thoại. Liên kết và diff whitespace đã kiểm tra.

Không thay đổi migration/dependency hoặc gọi Gemini/Azure thật. MySQL portable do tác vụ khởi động được dừng sau kiểm thử; schema test giữ lại theo script. Không commit/push. BR-05–BR-06 (coordinator và service theo tác vụ) vẫn mở; BR-13 vẫn cần bổ sung phép đo tải trước khi thay khóa.
