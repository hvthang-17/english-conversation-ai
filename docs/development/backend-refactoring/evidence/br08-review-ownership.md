# BR-08 — Thống nhất quyền sở hữu thẻ và lượt ôn

Ngày 28/11/2026. **BR-08 hoàn tất** sau hồi quy MySQL và rà quyền sở hữu persistence. Phụ thuộc BR-07 đã hoàn tất.

## Thay đổi

- ReviewRepository thay NotebookRepository và toàn bộ persistence thẻ/lượt ôn trước đây của LearningStore. Snapshot có trường cụ thể, giữ hai source ID, IPA và partOfSpeech. Nguồn suggestion nằm ở FeedbackStore, giữ owner/SUCCEEDED/meaningVerified; nguồn học liệu giữ điều kiện công khai và khóa tại LessonMaterialsRepository.
- ReviewService sở hữu lưu, phân trang, kiểm tra owner, replay, FLASHCARD, hàng đợi/giới hạn và SPACED_REVIEW. SpacedReviewSchedule và kiểm thử chuyển sang review. ReviewData là dữ liệu miền; DTO learning/cards và learning/notebook không đổi. Hai adapter dùng ReviewViews, không ghi SQL.
- Cleanup học tập/tài khoản dùng ReviewRepository.clear trong transaction và thứ tự khóa tài khoản hiện có; không còn LearningStore.deleteCards.
- Cả hai API dùng một fingerprint FLASHCARD. Hàng legacy thiếu fingerprint chỉ replay khi mode FLASHCARD/result trùng. Chặn dùng key QUICK_QUIZ/SPACED_REVIEW qua cards dù result giống nhau. Không tự viết lại fingerprint cũ hoặc áp lịch mới khi tự đánh dấu.

Quyết định và phạm vi tại [ADR 0020](../../../decisions/0020-review-data-ownership.md). Không thêm schema/dependency; không đổi Session/principal bridge hoặc admission.

## Kiểm chứng

Clean verify + MySQL theo script phase2, log `.runtime/br08/mysql.log`: **BUILD SUCCESS, 155 test, 0 failure/error, 52 skipped** theo điều kiện các bộ tùy chọn. PracticeMysqlTest báo 50 ca, không lỗi, 7 skipped cho provider tùy chọn. Test HTTP mới `reviewAdaptersShareReplayRulesAndPreserveLegacyRowsAndSnapshots` thực sự chạy, kiểm tra key qua hai API theo cả hai chiều, legacy FLASHCARD không fingerprint, QUICK_QUIZ giữ nguyên, va chạm mode, quyền owner, lịch đủ/chưa đến hạn, bảo toàn IPA/bản sao sau xóa nguồn và cascade xóa attempts.

Ca `httpFlowEnforcesSessionAndCsrf` được bổ sung lưu suggestion lặp, chặn meaningVerified=false, giữ thẻ/lượt ôn khi xóa buổi và xóa thẻ qua notebook; đã chạy đạt. Ca spaced hiện có tiếp tục kiểm tra hai tab cạnh tranh, hạn mức thẻ mới/ngày địa phương, version và replay. ReviewServiceTest đạt 4/4, SpacedReviewScheduleTest đạt 2/2 cho quy tắc AGAIN/HARD/GOOD/EASY và giới hạn interval.

| Kiểm tra trên mã cuối | Bằng chứng | Kết quả |
| --- | --- | --- |
| G4/profile nghe và xóa dữ liệu học | `.runtime/br08/listening.log` | 5 test, 0 lỗi, 0 skipped |
| G5/profile phát âm, idempotency/quota, cleanup/retry/late result | `.runtime/br08/pronunciation.log` | 5 test, 0 lỗi, 0 skipped |
| Lifecycle, token/session, FakeMail và xóa tài khoản lỗi rồi chạy lại | `.runtime/br08/lifecycle.log` | 14 test, 0 lỗi, 0 skipped |
| Rà biên persistence 54 file service/job và public signature repository | `.runtime/br08/boundary-audit.log` | Không Row/Map DB hoặc SQL nghiệp vụ; giữ ngoại lệ advisory lock BR-13 |
| Rà mọi tham chiếu review_items/review_attempts trong mã ứng dụng | `.runtime/br08/ownership-audit.log` | Tất cả DML insert/update/delete thuộc ReviewRepository; ngoài module chỉ còn query đọc/tham chiếu |

G4/G5/lifecycle chạy riêng trên schema/user mới, không suy ra đã chạy từ các ca skipped của clean suite. Azure/Gemini/SMTP đều dùng giả lập hoặc tắt, không kiểm chứng chất lượng provider thật. Không thêm migration/dependency, không backfill dữ liệu cũ, không đổi principal bridge/Session payload hoặc cơ chế khóa admission. Các bảng test được giữ; không reset database sản phẩm, commit hoặc push.

**Đóng BR-08; BR-09–BR-15 giữ mở.** Không coi việc thống nhất thẻ là đã tách lịch sử/thống kê hoặc chốt ma trận profile.
