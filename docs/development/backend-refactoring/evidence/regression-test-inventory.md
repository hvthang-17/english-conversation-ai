# Danh mục hồi quy backend theo module — BR-01/BR-12

Ngày 28/11/2026. BR-12 đã cập nhật cột đích theo module; danh mục máy đọc có đủ 51 ca, gồm các ca thêm sau BR-01, ở [manifest BR-12](br12-regression-manifest.json). Các đoạn ghi đích PracticeMysqlTest bên dưới bảng là lịch sử trước khi tách. Provider fixture đã chuyển sang testing/FixtureProvider, giữ guard không gọi trong transaction và reset trước mỗi test. Account/scenario fixture ở testing/PracticeFixtures; HTTP JSON/CSRF ở testing/HttpTestRequests. Upgrade được đổi tên thành upgradingV16PreservesAccountsProfilesAndTranscriptWithoutReseedingEdits trong ProfileCatalogMysqlTest, phù hợp thời điểm schema hội thoại được tạo.

| Ca gốc | Đích hiện tại |
| --- | --- |
| `historyPaginationUsesTimestampThenIdAndBulkDeletionRequiresTransaction` | `conversation/ConversationHistoryMysqlTest` |
| `reviewAdaptersShareReplayRulesAndPreserveLegacyRowsAndSnapshots` | `review/ReviewIntegrationMysqlTest` |
| `allGeminiTaskKindsPersistUsageAndKeepProviderOutsideTransactions` | `ai/AiRequestCoordinatorMysqlTest` |
| `expiredLeaseFencesLateCompletionAndRetryLimitStillApplies` | `ai/AiRequestCoordinatorMysqlTest` |
| `concurrentRegistrationsPreserveEmailConflictContract` | `auth/RegistrationIntegrationMysqlTest` |
| `avatarUrlIsPersistedAndOnlyServesTheOwnersCurrentFile` | `profile/ProfileAvatarMysqlTest` |
| `supportReportsProtectSourcesAndPublishOnlyEligibleInboxItems` | `support/SupportIntegrationMysqlTest` |
| `adminPublishesOneSnapshotAndAggregatesLearningAndAiSeparately` | `admin/AdminIntegrationMysqlTest` |
| `spacedReviewsOwnTheQueueAndPersistOneSchedulePerRating` | `review/ReviewIntegrationMysqlTest` |
| `progressRecordsCompletionMergesIntervalsAndOwnsInbox` | `learning/ProgressIntegrationMysqlTest` |
| `reminderWorkersSendOnceThroughMailpit` | `mail/ReminderIntegrationMysqlTest` |
| `reminderRejectsStaleSchedulesAndDoesNotRetryAmbiguousDelivery` | `mail/ReminderIntegrationMysqlTest` |
| `learningPlanGuardsVersionsSourcesAndDeletion` | `learning/LearningPlanIntegrationMysqlTest` |
| `difficultyRequiresThreeComparableExercisesAndUsesExactThresholds` | `learning/RecommendationIntegrationMysqlTest` |
| `recommendationsUseOwnedEvidenceAndAvailableCatalogInStableOrder` | `learning/RecommendationIntegrationMysqlTest` |
| `adminManagesCatalogAndAccountsWithAuditAndPreservesPractice` | `admin/AdminIntegrationMysqlTest` |
| `materialAdminProtectsDraftsAndPreservesListeningHistory` | `admin/AdminIntegrationMysqlTest` |
| `clubIntroOffersBothRolesAndStartsInTheSelectedRole` | `conversation/PracticeMysqlTest` |
| `selectingRoleChangesPromptAndPreservesSnapshotAndRequestIdentity` | `conversation/PracticeMysqlTest` |
| `explainsLatestAssistantOnceAndKeepsItOutsideDialogue` | `conversation/AssistantHelpMysqlTest` |
| `explanationHandlesTimeoutValidationRetryAndQuota` | `conversation/AssistantHelpMysqlTest` |
| `aggregatesOnlyRepeatedErrorsAcrossDifferentMessages` | `feedback/FeedbackIntegrationMysqlTest` |
| `finishCountsOnlyPracticesWithSuccessfulExchanges` | `conversation/PracticeMysqlTest` |
| `queuesOriginalVoiceOnlyAfterConfirmation` | `voice/VoicePracticeMysqlTest` |
| `keepsChatAvailableForExpiredAudioAndReleasesFailedRecordingForRetry` | `voice/VoicePracticeMysqlTest` |
| `voiceAssessmentKeepsPreparationReasonsAfterAudioCleanup` | `voice/VoicePracticeMysqlTest` |
| `voiceAssessmentPreservesQuotaAndInsufficientSpeechReasons` | `voice/VoicePracticeMysqlTest` |
| `rejectsNoSpeechWithoutCreatingALearnerTurn` | `voice/VoicePracticeMysqlTest` |
| `voiceKeepsDraftSeparateAndClaimsOneEditedTurn` | `voice/VoicePracticeMysqlTest` |
| `voiceTimeoutRetryAndIndependentDraftExpiry` | `voice/VoicePracticeMysqlTest` |
| `deletingPracticeDuringTranscriptionKeepsCleanupReferenceAndBlocksLateDraft` | `voice/VoicePracticeMysqlTest` |
| `validatesActualPcmAndDuration` | `voice/VoicePracticeMysqlTest` |
| `deletionKeepsAzureFileReferenceUntilWorkerCleansIt` | `voice/VoicePracticeMysqlTest` |
| `learningCardsSurviveSourceDeletionAndWholeDeleteIsOwnerScoped` | `review/ReviewIntegrationMysqlTest` |
| `statisticsCountLearnerMessagesAcrossRetryAndVietnamDayBoundary` | `statistics/LearningStatisticsIntegrationMysqlTest` |
| `accountDeletionRejectsLateAiAndRemovesPracticeAudioAndRequests` | `auth/AccountDeletionIntegrationMysqlTest` |
| `deletingWhileProviderRunsDiscardsLateResultAndDetachesMetadata` | `conversation/ConversationHistoryMysqlTest` |
| `httpFlowEnforcesSessionAndCsrf` | `conversation/PracticeHttpMysqlTest` |
| `feedbackShowsSchoolAnswerFrameForNewAndSavedReviews` | `feedback/FeedbackIntegrationMysqlTest` |
| `rejectedFeedbackV3CanRetryOnceWithTheUpdatedPrompt` | `feedback/FeedbackIntegrationMysqlTest` |
| `feedbackV31CanRecoverFromValidationFailure` | `feedback/FeedbackIntegrationMysqlTest` |
| `feedbackV3PersistsCoachingAndVocabularyEvidence` | `feedback/FeedbackIntegrationMysqlTest` |
| `feedbackOmitsWrongVocabularyMeaningAndKeepsReviewedCardSaveable` | `feedback/FeedbackIntegrationMysqlTest` |
| `feedbackRejectsAssistantSourceAndRetriesOnlyFailedResult` | `feedback/FeedbackIntegrationMysqlTest` |
| `feedbackAllowsEmptyCorrectionsAndRejectsInvalidSourceCategoryAndShape` | `feedback/FeedbackIntegrationMysqlTest` |
| `createsSnapshotReplaysAndEnforcesOwnershipHintAndTurnLimit` | `conversation/PracticeMysqlTest` |
| `trimsOldContextAndKeepsLatestMessageAndStoredTranscript` | `conversation/PracticeMysqlTest` |
| `timeoutKeepsLearnerTextAndRetryReusesTurn` | `conversation/PracticeMysqlTest` |
| `hintRestoresAfterLostResponseAndDeduplicatesAcrossTabs` | `conversation/AssistantHelpMysqlTest` |
| `deletingSessionWhileHintRunsPreventsLatePersistence` | `conversation/AssistantHelpMysqlTest` |
| `concurrentCallsSerializeSessionAndEnforceGlobalQuotaBeforeDispatch` | `conversation/PracticeMysqlTest` |
| `allGeminiTaskKindsPersistUsageAndKeepProviderOutsideTransactions` (thêm BR-05) | `ai/AiRequestCoordinatorMysqlTest` |
| `expiredLeaseFencesLateCompletionAndRetryLimitStillApplies` (thêm BR-05) | `ai/AiRequestCoordinatorMysqlTest` |
| `reviewAdaptersShareReplayRulesAndPreserveLegacyRowsAndSnapshots` (thêm BR-08) | `review/ReviewIntegrationMysqlTest` |

BR-08 chuyển unit `NotebookServiceTest` sang `review/service/ReviewServiceTest` và `SpacedReviewScheduleTest` sang `review/service`, giữ các ca cũ. `httpFlowEnforcesSessionAndCsrf` được mở rộng kiểm tra suggestion snapshot/meaningVerified và xóa nguồn/thẻ. Bằng chứng MySQL và các bộ tùy chọn tại [BR-08](br08-review-ownership.md); BR-12 vẫn là nơi chia các ca MySQL lớn theo module.


BR-09 thêm `historyPaginationUsesTimestampThenIdAndBulkDeletionRequiresTransaction` trong PracticeMysqlTest: thứ tự timestamp/id, trang/owner và transaction cleanup. Giữ ca finishCountsOnlyPracticesWithSuccessfulExchanges và các ca timezone/late-result/xóa dữ liệu làm hồi quy; xem [bằng chứng BR-09](br09-history-statistics.md).


## Đối chiếu BR-12

51 ca chuyển sang 18 lớp, PracticeMysqlTest còn 7 ca vòng đời/role/turn/context/quota hội thoại. Cross-flow HTTP nằm riêng PracticeHttpMysqlTest; history/delete thuộc ConversationHistoryMysqlTest. Coordinator AI, đăng ký/xóa tài khoản và statistics về package mới sở hữu. Fixture FullSystemMysqlFixture không có @Test, dùng FixtureProvider/PracticeFixtures/HttpTestRequests của BR-01, clock cố định và reset provider/quota trước mỗi ca. Helper riêng chỉ nằm ở nhóm dùng nó.

Manifest ghi tên method, class đích, guard từng ca và SHA-256 nội dung method/annotation trước di chuyển (chuẩn hóa LF). Khi tách đã xác minh 51 block giữ nguyên. Script verify-module-reports đối chiếu từng method/class đúng một lần, báo cáo phải mới hơn thời điểm chạy và skip phải khớp guard môi trường; không dùng chỉ tổng số test làm bằng chứng.
