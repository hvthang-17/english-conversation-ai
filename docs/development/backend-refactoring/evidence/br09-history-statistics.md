# BR-09 — Lịch sử, thống kê và điều phối xóa

Ngày 28/11/2026. **BR-09 hoàn tất**. Các ghi chú còn mở bên dưới là lịch sử trước nghiệm thu cuối.

ConversationHistoryRepository/ConversationHistoryService sở hữu lịch sử, khóa/xóa buổi và xóa các buổi khi caller giữ khóa owner. LearningStatisticsRepository/LearningStatisticsService chỉ đọc tổng hợp, không ghi dữ liệu hội thoại. LearningService giữ adapter history/stats với DTO cũ và điều phối xóa toàn bộ; LearningAccountCleanup gọi conversation khi đã khóa tài khoản. LearningStore thu hẹp còn khóa owner và xóa lộ trình.

Mapping: practice_sessions/messages/conversation_turns và xóa dữ liệu phụ thuộc buổi → conversation; review_items/review_attempts → review; truy vấn tổng hợp → statistics; lộ trình/điều phối xóa toàn bộ → learning. Thứ tự SQL, predicate owner, xử lý late provider, timezone Asia/Ho_Chi_Minh và response cũ giữ nguyên.

Hồi quy clean phase2 MySQL: `.runtime/br09/mysql.log`. Chưa coi compile hoặc test skipped là bằng chứng đủ. Cần đối chiếu phân trang/thứ tự lịch sử, điều kiện buổi hoàn thành, timezone, giữ thẻ sau xóa buổi, xóa toàn bộ và late result trước khi đóng checklist.

Kết quả hồi quy: clean verify + phase2 MySQL BUILD SUCCESS, 155 test, 0 failure/error, 52 skipped. Log .runtime/br09/mysql.log. MySQL portable đã dừng sạch. BR-09 vẫn mở: chưa bổ sung/đối chiếu đủ bằng chứng riêng cho phân trang/thứ tự và điều kiện trao đổi thành công của buổi hoàn thành; chưa cập nhật đầy đủ tài liệu kiến trúc/API và rà ranh giới transaction của clearLocked. Không thêm migration/dependency hoặc thay Session/principal bridge.

## BR-09 — Đối chiếu điều kiện nghiệm thu

- historyPaginationUsesTimestampThenIdAndBulkDeletionRequiresTransaction: phân trang, timestamp/id tie-break, trang rỗng, owner, validation; clearLocked ngoài transaction bị từ chối trước khi xóa; deleteAll trong transaction vẫn hoạt động.
- finishCountsOnlyPracticesWithSuccessfulExchanges: opening-only/failed-only là ABANDONED; trao đổi thành công là COMPLETED dù lượt cuối lỗi; statistics/history phản ánh trạng thái đó.
- statisticsCountLearnerMessagesAcrossRetryAndVietnamDayBoundary: timezone Việt Nam, đếm tin nhắn qua retry và ranh giới ngày.
- learningCardsSurviveSourceDeletionAndWholeDeleteIsOwnerScoped; learningPlanGuardsVersionsSourcesAndDeletion; progressRecordsCompletionMergesIntervalsAndOwnsInbox: giữ thẻ khi xóa buổi, dọn toàn bộ và giới hạn owner.
- deletingWhileProviderRunsDiscardsLateResultAndDetachesMetadata; deletingPracticeDuringTranscriptionKeepsCleanupReferenceAndBlocksLateDraft; accountDeletionRejectsLateAiAndRemovesPracticeAudioAndRequests: completion muộn và cleanup file/request.

Rà transaction: LearningService.deleteAll mở transaction, khóa account trước clearLocked. AccountDeletionWorker gọi LearningAccountCleanup.remove trong TransactionTemplate sau khóa user; clearLocked nay MANDATORY, không mở transaction con. Mọi bước tiếp tục tham gia transaction caller, giữ thứ tự khóa/xóa và rollback cũ. Statistics chỉ có query đọc; không gọi service/repository ghi conversation. Hợp đồng DTO LearningData không đổi. Mapping module được cập nhật trong kiến trúc backend và API learning.

Lượt kiểm chứng cuối đang ghi tại .runtime/br09/final-mysql.log và .runtime/br09/lifecycle.log; chưa đóng task trước khi hoàn tất.


## Nghiệm thu cuối

Clean verify + phase2 MySQL `.runtime/br09/final-mysql.log`: **156 test, 0 failure/error, 52 skipped**, BUILD SUCCESS. Lifecycle/FakeMail `.runtime/br09/lifecycle.log`: **14 test, 0 lỗi, 0 skipped**, BUILD SUCCESS. Ca mới và các ca đối chiếu nêu trên chạy đạt; không suy ra provider thật hoặc các ca skipped đã được kiểm chứng. Không thay đổi hợp đồng hoàn thành để làm test qua: chính sách có trao đổi thành công đã có tại PracticeSessionService và được giữ nguyên.

Mapping dữ liệu và tài liệu API/kiến trúc đã cập nhật. LearningStore thu hẹp đúng trách nhiệm, statistics chỉ đọc; transaction MANDATORY được kiểm thử cả từ chối ngoài transaction và thành công qua deleteAll. Thứ tự khóa owner/session và SQL xóa giữ nguyên. MySQL portable do tác vụ khởi động được dừng sạch sau kiểm thử; schema test giữ lại. Không migration/dependency mới, không thay Session/principal bridge, không gọi provider thật, commit/push. **Đóng BR-09, BR-10 trở đi giữ mở.**
