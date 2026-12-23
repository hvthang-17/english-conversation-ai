package vn.englishconversation.conversation;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.englishconversation.auth.security.AccountPrincipal;
import vn.englishconversation.ai.provider.TextProvider.Outcome;
import vn.englishconversation.common.exception.ApiException;
import vn.englishconversation.conversation.dto.SendTextRequest;
import vn.englishconversation.conversation.service.TurnCoachService;
import vn.englishconversation.pronunciation.dto.PronunciationData.Assessment;
import vn.englishconversation.pronunciation.dto.PronunciationData.Word;
import vn.englishconversation.testing.FullSystemMysqlFixture;
import vn.englishconversation.voice.service.WaveAudio;

@EnabledIfEnvironmentVariable(named = "PHASE1_MYSQL_TEST", matches = "true")
@org.springframework.test.context.TestPropertySource(properties = {
    "app.pronunciation.daily-request-limit=6", "app.pronunciation.provider-daily-limit=6",
    "app.chat.user-rpm=6", "app.chat.coach-user-rpm=2", "app.chat.coach-global-rpm=4",
    "app.chat.coach-global-concurrent=1"
})
class TurnCoachMysqlTest extends FullSystemMysqlFixture {
  @Autowired TurnCoachService coach;
  @Autowired vn.englishconversation.pronunciation.job.PronunciationWorker pronunciationWorker;

  record Target(AccountPrincipal owner, long session, long message) {}

  Target target() {
    return target(draft());
  }

  Target target(vn.englishconversation.conversation.dto.CreatePracticeRequest input) {
    var owner = owner();
    long session = Long.parseLong(service.create(owner, input).id());
    var response = service.send(owner, session, new SendTextRequest("I would like tea.", "coach-turn-000001"));
    long message = Long.parseLong(response.messages().stream().filter(m -> "LEARNER".equals(m.sender())).findFirst().orElseThrow().id());
    return new Target(owner, session, message);
  }

  @Test void persistsUsageAndReplaysWithoutAnotherProviderCall() {
    var t = target();
    int calls = provider.calls.get();
    var first = coach.coach(t.owner, t.session, t.message);
    assertTrue(provider.lastPrompt.instruction().contains("Accept clarification questions"));
    assertTrue(provider.lastPrompt.instruction().contains("Judge grammar separately from relevance"));
    assertTrue(provider.lastPrompt.instruction().contains("Keep an appropriate, grammatical reply as-is"));
    var schema = new tools.jackson.databind.ObjectMapper().valueToTree(provider.lastPrompt.schema());
    assertEquals(6, schema.path("properties").path("vocabularyLevel").path("enum").size());
    assertEquals("coach", provider.lastPrompt.task());
    assertEquals(first, coach.coach(t.owner, t.session, t.message));
    assertEquals(calls + 1, provider.calls.get());
    assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM ai_requests WHERE session_id=? AND task_type='COACH' AND status='SUCCEEDED'", Integer.class, t.session));
    assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM ai_attempts a JOIN ai_requests r ON r.id=a.ai_request_id WHERE r.session_id=? AND r.task_type='COACH' AND a.input_tokens=21", Integer.class, t.session));
    historyService.delete(t.owner, t.session);
    assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM practice_coach_results WHERE session_id=?", Integer.class, t.session));
  }

  @Test void rejectsInvalidJsonWithoutPositiveFallbackOrRetry() {
    var t = target();
    provider.turnCoachOutput = "{}";
    int calls = provider.calls.get();
    var invalid = assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    assertEquals("COACH_INVALID_OUTPUT", invalid.code);
    assertNull(invalid.retryAfterSeconds);
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message, true));
    assertEquals(calls + 1, provider.calls.get());
    assertEquals("COACH_INVALID_OUTPUT", jdbc.queryForObject("SELECT error_code FROM ai_requests WHERE session_id=? AND task_type='COACH'", String.class, t.session));
    assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM practice_coach_results WHERE session_id=? AND result_json IS NOT NULL", Integer.class, t.session));
  }

  @Test void ownershipAndQuotaRejectBeforeDispatch() {
    var t = target();
    int calls = provider.calls.get();
    assertThrows(ApiException.class, () -> coach.coach(owner(), t.session, t.message));
    assertEquals(calls, provider.calls.get());
    coach.coach(t.owner, t.session, t.message);
    var next = service.send(t.owner, t.session, new SendTextRequest("With milk, please.", "coach-turn-000002"));
    long second = Long.parseLong(next.messages().stream().filter(m -> "LEARNER".equals(m.sender())).toList().getLast().id());
    coach.coach(t.owner, t.session, second);
    var third = service.send(t.owner, t.session, new SendTextRequest("Thank you.", "coach-turn-000003"));
    long last = Long.parseLong(third.messages().stream().filter(m -> "LEARNER".equals(m.sender())).toList().getLast().id());
    assertEquals(3, third.learnerTurns());
    assertEquals("COACH_QUOTA", assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, last)).code);
    service.send(t.owner, t.session, new SendTextRequest("Is this seat free?", "coach-turn-000004"));
    assertEquals(5, service.send(t.owner, t.session, new SendTextRequest("Here is my card.", "coach-turn-000005")).learnerTurns());
    assertEquals("AI_QUOTA", assertThrows(ApiException.class, () -> service.send(t.owner, t.session,
        new SendTextRequest("Goodbye.", "coach-turn-000006"))).code);
    assertEquals(calls + 6, provider.calls.get());
    assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM ai_requests WHERE session_id=? AND task_type='COACH'", Integer.class, t.session));
  }

  @Test void chatTranscriptionAndFinishCanProceedWhileCoachIsRunning() throws Exception {
    var t = target(voicePractice());
    provider.pauseCoachOnly = true;
    provider.entered = new CountDownLatch(1);
    provider.release = new CountDownLatch(1);
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      var pending = pool.submit(() -> coach.coach(t.owner, t.session, t.message));
      try {
        assertTrue(provider.entered.await(5, TimeUnit.SECONDS));
        var text = service.send(t.owner, t.session, new SendTextRequest("With milk, please.", "coach-during-chat"));
        assertEquals(2, text.learnerTurns());
        var audio = WaveAudio.read(wave(16000, 900, 1), 30);
        assertEquals("READY", service.uploadVoice(t.owner, t.session, "coach-during-voice", audio, false).status());
        assertEquals("COMPLETED", service.finish(t.owner, t.session).status());
        assertFalse(pending.isDone());
      } finally {
        provider.release.countDown();
      }
      assertEquals(Long.toString(t.message), pending.get(5, TimeUnit.SECONDS).messageId());
    }
  }

  @Test void expiredCoachDoesNotAutoRetryOrStoreLateResult() throws Exception {
    var t = target();
    provider.pauseCoachOnly = true;
    provider.entered = new CountDownLatch(1);
    provider.release = new CountDownLatch(1);
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      var pending = pool.submit(() -> coach.coach(t.owner, t.session, t.message));
      try {
        assertTrue(provider.entered.await(5, TimeUnit.SECONDS));
        jdbc.update("UPDATE ai_requests SET processing_expires_at=UTC_TIMESTAMP(6)-INTERVAL 1 SECOND WHERE session_id=? AND task_type='COACH'", t.session);
        assertEquals("COACH_OUTCOME_UNKNOWN", assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message)).code);
        assertEquals("COACH_OUTCOME_UNKNOWN", jdbc.queryForObject("SELECT error_code FROM ai_requests WHERE session_id=? AND task_type='COACH'", String.class, t.session));
      } finally {
        provider.release.countDown();
      }
      assertThrows(ExecutionException.class, () -> pending.get(5, TimeUnit.SECONDS));
      assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM practice_coach_results WHERE session_id=? AND result_json IS NOT NULL", Integer.class, t.session));
    }
  }

  @Test void concurrentDuplicateDoesNotDispatchTwiceAndDeletionFencesCompletion() throws Exception {
    var t = target();
    provider.entered = new CountDownLatch(1);
    provider.release = new CountDownLatch(1);
    var pool = Executors.newSingleThreadExecutor();
    try {
      var pending = pool.submit(() -> coach.coach(t.owner, t.session, t.message));
      assertTrue(provider.entered.await(5, TimeUnit.SECONDS));
      assertEquals("COACH_BUSY", assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message)).code);
      historyService.delete(t.owner, t.session);
      provider.release.countDown();
      assertThrows(ExecutionException.class, () -> pending.get(5, TimeUnit.SECONDS));
      assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM practice_coach_results WHERE session_id=?", Integer.class, t.session));
    } finally {
      provider.release.countDown();
      pool.shutdownNow();
    }
  }

  @Test void pronunciationSharesDailyQuotaAndReplaysBeforeConsumingAnotherSlot() {
    var t = target();
    var result = new Assessment("I would like tea.", BigDecimal.valueOf(70), BigDecimal.valueOf(60),
        BigDecimal.valueOf(80), BigDecimal.valueOf(100),
        List.of(new Word("tea", BigDecimal.valueOf(60), null, 0L, 100L, List.of())));
    when(pronunciationProvider.available()).thenReturn(true);
    when(pronunciationProvider.providerName()).thenReturn("LOCAL");
    when(pronunciationProvider.assess(any(), anyString(), anyString())).thenAnswer(call -> {
      assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
      return result;
    });
    jdbc.update("DELETE FROM account_rate_limits");
    var audio = WaveAudio.read(wave(16000, 900, 1), 30);
    assertEquals(result, coach.practicePronunciation(t.owner, t.session, "coach-practice-0001", "I would like tea.", audio));
    assertEquals(result, coach.practicePronunciation(t.owner, t.session, "coach-practice-0001", "I would like tea.", audio));
    String attempts = "FROM ai_attempts a JOIN ai_requests r ON r.id=a.ai_request_id WHERE r.session_id=? AND r.task_type='PRONUNCIATION'";
    assertEquals("LOCAL", jdbc.queryForObject("SELECT a.provider " + attempts, String.class, t.session));
    jdbc.update("UPDATE ai_attempts a JOIN ai_requests r ON r.id=a.ai_request_id SET a.finished_at=UTC_TIMESTAMP(6)-INTERVAL 31 DAY WHERE r.session_id=? AND r.task_type='PRONUNCIATION'", t.session);
    pronunciationWorker.cleanup();
    assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) " + attempts, Integer.class, t.session));
    assertEquals(result, coach.practicePronunciation(t.owner, t.session, "coach-practice-0001", "I would like tea.", audio));
    verify(pronunciationProvider, times(1)).assess(any(), anyString(), anyString());
    assertEquals("PRONUNCIATION_REQUEST_CONFLICT", assertThrows(ApiException.class, () ->
        coach.practicePronunciation(t.owner, t.session, "coach-practice-0001", "Different sentence.", audio)).code);
    jdbc.update("UPDATE account_rate_limits SET request_count=100");
    assertEquals("PRONUNCIATION_QUOTA", assertThrows(ApiException.class, () ->
        coach.practicePronunciation(t.owner, t.session, "coach-practice-0002", "I would like tea.", audio)).code);
    verify(pronunciationProvider, times(1)).assess(any(), anyString(), anyString());
  }

  @Test void expiredReadingDiscardsLateResultAndDoesNotReplayProvider() throws Exception {
    var t = target();
    jdbc.update("DELETE FROM account_rate_limits");
    when(pronunciationProvider.available()).thenReturn(true);
    when(pronunciationProvider.providerName()).thenReturn("LOCAL");
    var entered = new CountDownLatch(1);
    var release = new CountDownLatch(1);
    when(pronunciationProvider.assess(any(), anyString(), anyString())).thenAnswer(call -> {
      entered.countDown();
      assertTrue(release.await(8, TimeUnit.SECONDS));
      return new Assessment("tea", BigDecimal.TEN, null, null, null, List.of());
    });
    var audio = WaveAudio.read(wave(16000, 900, 1), 30);
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var active = executor.submit(() -> coach.practicePronunciation(t.owner, t.session, "coach-expired-0001", "Tea please.", audio));
      try {
        assertTrue(entered.await(5, TimeUnit.SECONDS));
        jdbc.update("UPDATE ai_requests SET processing_expires_at=UTC_TIMESTAMP(6)-INTERVAL 1 SECOND WHERE session_id=? AND task_type='PRONUNCIATION'", t.session);
        pronunciationWorker.cleanup();
        assertEquals("PRONUNCIATION_OUTCOME_UNKNOWN", assertThrows(ApiException.class, () ->
            coach.practicePronunciation(t.owner, t.session, "coach-expired-0001", "Tea please.", audio)).code);
      } finally { release.countDown(); }
      assertInstanceOf(ApiException.class, assertThrows(ExecutionException.class,
          () -> active.get(5, TimeUnit.SECONDS)).getCause());
    }
    verify(pronunciationProvider, times(1)).assess(any(), anyString(), anyString());
    assertEquals("UNKNOWN", jdbc.queryForObject("SELECT status FROM ai_requests WHERE session_id=? AND task_type='PRONUNCIATION'", String.class, t.session));
    assertNull(jdbc.queryForObject("SELECT result_json FROM practice_coach_results WHERE session_id=?", String.class, t.session));
  }

  @Test void uncertainTextOutcomeIsRecordedAndNeverAutomaticallyDispatchedAgain() {
    var t = target();
    provider.unknownOutcome = true;
    int calls = provider.calls.get();
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    assertEquals(calls + 1, provider.calls.get());
    assertEquals("UNKNOWN", jdbc.queryForObject("SELECT a.status FROM ai_attempts a JOIN ai_requests r ON r.id=a.ai_request_id WHERE r.session_id=? AND r.task_type='COACH'", String.class, t.session));
    assertEquals("PROVIDER_TIMEOUT", jdbc.queryForObject("SELECT error_code FROM ai_requests WHERE session_id=? AND task_type='COACH'", String.class, t.session));
    assertNull(service.get(t.owner, t.session).operation());
  }

  @Test void explicitRetryRespectsCooldownAndStopsAfterSecondFailure() {
    var t = target();
    int calls = provider.calls.get();
    provider.coachFailure = Outcome.failure("PROVIDER_HTTP_503", true, false, 0);
    var first = assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    assertEquals(503, first.status);
    assertEquals("COACH_PROVIDER_503", first.code);
    assertTrue(first.retryAfterSeconds > 0);
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message, true));
    jdbc.update("UPDATE ai_requests SET retry_not_before=NULL WHERE session_id=? AND task_type='COACH'", t.session);
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    assertEquals(calls + 1, provider.calls.get());
    provider.coachFailure = Outcome.failure("PROVIDER_HTTP_500", true, false, 0);
    var last = assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message, true));
    assertEquals("COACH_PROVIDER_500", last.code);
    assertNull(last.retryAfterSeconds);
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message, true));
    assertEquals(calls + 2, provider.calls.get());
  }

  @Test void httpRetryRequiresCsrfAndReturnsStoredResultAfterRecovery() throws Exception {
    var t = target();
    var browser = java.net.http.HttpClient.newBuilder()
        .cookieHandler(new java.net.CookieManager(null, java.net.CookiePolicy.ACCEPT_ALL)).build();
    var json = new tools.jackson.databind.ObjectMapper();
    String base = "http://127.0.0.1:" + port + "/api/v1/";
    String email = jdbc.queryForObject("SELECT email FROM users WHERE id=?", String.class, t.owner.id());
    assertEquals(200, post(browser, json, base, "auth/login",
        java.util.Map.of("email", email, "password", "Fixture account secret only"), true).statusCode());
    String path = "practice-sessions/" + t.session + "/messages/" + t.message + "/coach";
    int calls = provider.calls.get();
    provider.coachFailure = Outcome.failure("PROVIDER_HTTP_503", true, false, 0);
    var failed = post(browser, json, base, path, null, true);
    assertEquals(503, failed.statusCode());
    assertEquals("COACH_PROVIDER_503", json.readTree(failed.body()).path("code").asString());
    assertTrue(Integer.parseInt(failed.headers().firstValue("Retry-After").orElseThrow()) > 0);
    jdbc.update("UPDATE ai_requests SET retry_not_before=NULL WHERE session_id=? AND task_type='COACH'", t.session);
    provider.coachFailure = null;
    assertEquals(403, post(browser, json, base, path + "?retry=true", null, false).statusCode());
    assertEquals(503, post(browser, json, base, path, null, true).statusCode());
    assertEquals(calls + 1, provider.calls.get());
    var recovered = post(browser, json, base, path + "?retry=true", null, true);
    assertEquals(200, recovered.statusCode());
    assertEquals(recovered.body(), post(browser, json, base, path, null, true).body());
    assertEquals(calls + 2, provider.calls.get());
  }

  @Test void rateLimitAndLegacyUnknownRequireExplicitRetryAndReplaySuccess() {
    var t = target();
    int calls = provider.calls.get();
    provider.coachFailure = Outcome.failure("PROVIDER_RATE_LIMIT", false, true, 20);
    var limited = assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    assertEquals(429, limited.status);
    assertEquals("COACH_RATE_LIMIT", limited.code);
    assertTrue(limited.retryAfterSeconds > 0 && limited.retryAfterSeconds <= 20);
    jdbc.update("UPDATE ai_requests SET retry_not_before=NULL, retryable=false, error_code='COACH_OUTCOME_UNKNOWN' WHERE session_id=? AND task_type='COACH'", t.session);
    provider.coachFailure = null;
    assertThrows(ApiException.class, () -> coach.coach(t.owner, t.session, t.message));
    var recovered = coach.coach(t.owner, t.session, t.message, true);
    assertEquals(recovered, coach.coach(t.owner, t.session, t.message, true));
    assertEquals(calls + 2, provider.calls.get());
  }

  @Test void pronunciationFailureCleansAudioAndSameRequestDoesNotCallAgain() {
    var t = target();
    jdbc.update("DELETE FROM account_rate_limits");
    when(pronunciationProvider.available()).thenReturn(true);
    when(pronunciationProvider.providerName()).thenReturn("LOCAL");
    var saved = new java.util.concurrent.atomic.AtomicReference<java.nio.file.Path>();
    when(pronunciationProvider.assess(any(), anyString(), anyString())).thenAnswer(call -> {
      saved.set(call.getArgument(0));
      assertTrue(java.nio.file.Files.isRegularFile(saved.get()));
      throw new vn.englishconversation.pronunciation.service.PronunciationProvider.Failure("synthetic", false, true);
    });
    var audio = WaveAudio.read(wave(16000, 900, 1), 30);
    assertThrows(ApiException.class, () -> coach.practicePronunciation(t.owner, t.session,
        "coach-failed-0001", "I would like tea.", audio));
    assertFalse(java.nio.file.Files.exists(saved.get()));
    assertThrows(ApiException.class, () -> coach.practicePronunciation(t.owner, t.session,
        "coach-failed-0001", "I would like tea.", audio));
    verify(pronunciationProvider, times(1)).assess(any(), anyString(), anyString());
    assertEquals("UNKNOWN", jdbc.queryForObject("SELECT status FROM ai_requests WHERE session_id=? AND task_type='PRONUNCIATION'", String.class, t.session));
  }
}
