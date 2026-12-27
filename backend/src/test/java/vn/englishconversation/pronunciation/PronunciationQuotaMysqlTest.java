package vn.englishconversation.pronunciation;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;
import vn.englishconversation.auth.security.AccountPrincipal;
import vn.englishconversation.common.exception.ApiException;
import vn.englishconversation.conversation.service.TurnCoachService;
import vn.englishconversation.pronunciation.job.PronunciationWorker;
import vn.englishconversation.pronunciation.service.PronunciationProvider;
import vn.englishconversation.testing.FullSystemMysqlFixture;
import vn.englishconversation.voice.service.WaveAudio;

@EnabledIfEnvironmentVariable(named = "PHASE1_MYSQL_TEST", matches = "true")
@TestPropertySource(properties = {
    "app.pronunciation.conversation-enabled=true",
    "app.pronunciation.fingerprint-key=isolated-test-only-pronunciation-quota-key",
    "app.pronunciation.daily-request-limit=1",
    "app.pronunciation.provider-daily-limit=3",
    "app.pronunciation.poll-ms=3600000"
})
class PronunciationQuotaMysqlTest extends FullSystemMysqlFixture {
  @Autowired PronunciationWorker worker;
  @Autowired TurnCoachService coach;

  @Test
  void voiceRetryAndCoachShareTheProviderBudgetAcrossUsers() throws Exception {
    when(pronunciationProvider.available()).thenReturn(true);
    when(pronunciationProvider.providerName()).thenReturn("QUOTA_FIXTURE");
    when(pronunciationProvider.assess(any(), isNull(), eq("en-US")))
        .thenThrow(new PronunciationProvider.Failure("AZURE_QUOTA", true, false))
        .thenReturn(null);
    var owner = owner();
    long session = Long.parseLong(service.create(owner, voicePractice()).id());
    long first = confirm(owner, session, "quota-first");
    assertEquals(1, service.confirmVoice(owner, session, first, "Tea please.", true).learnerTurns());
    long second = confirm(owner, session, "quota-second");
    race(conversationPronunciation::preparePending);
    var chat = service.get(owner, session);
    assertEquals(2, chat.learnerTurns());
    assertEquals("ASSISTANT", chat.messages().getLast().sender());
    var skipped = chat.messages().get(3).pronunciation();
    assertEquals("SKIPPED", skipped.status());
    assertEquals("PRONUNCIATION_QUOTA", skipped.errorCode());
    assertNull(skipped.overall());
    assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM pronunciation_attempts WHERE audio_submission_id=?",
        Integer.class, second));

    race(worker::assessPending);
    assertEquals(1, jdbc.update("""
        UPDATE ai_requests r JOIN pronunciation_attempts p ON r.id=p.ai_request_id
        SET retry_not_before=UTC_TIMESTAMP(6) WHERE p.audio_submission_id=? AND r.retryable=TRUE
        """, first));
    race(worker::assessPending);
    assertEquals("INSUFFICIENT_EVIDENCE", service.get(owner, session).messages().get(1).pronunciation().status());
    assertEquals("PRONUNCIATION_QUOTA", assertThrows(ApiException.class, () ->
        pronunciation.submit(owner.id(), 1, "quota-drill-0001", wave(16000, 300, 1))).code);
    assertEquals("PRONUNCIATION_QUOTA", assertThrows(ApiException.class, () ->
        coach.practicePronunciation(owner, session, "quota-coach-0001", "Tea please.",
            WaveAudio.read(wave(16000, 300, 1)))).code);

    // The third provider slot belongs to another learner. Replaying its error must not dispatch again.
    verifyCoachQuotaReplay();
    var other = owner();
    long otherSession = Long.parseLong(service.create(other, voicePractice()).id());
    confirm(other, otherSession, "quota-global");
    conversationPronunciation.preparePending();
    worker.assessPending();
    var otherChat = service.get(other, otherSession);
    assertEquals(1, otherChat.learnerTurns());
    assertEquals("PRONUNCIATION_PROVIDER_QUOTA", otherChat.messages().get(1).pronunciation().errorCode());
    verify(pronunciationProvider, times(3)).assess(any(), any(), any());
    var now = adminMetrics.utcNow();
    var metrics = adminMetrics.ai(now.minusHours(1), now.plusSeconds(1)).stream()
        .filter(row -> "QUOTA_FIXTURE".equals(row.provider())).findFirst().orElseThrow();
    assertEquals(3, metrics.attempts());
    assertEquals(1, metrics.retries());
    assertEquals(2, metrics.quotaErrors());
    worker.cleanup();
    voiceStorage.sweep();
    assertNull(jdbc.queryForObject("SELECT storage_key FROM audio_submissions WHERE id=?", String.class, second));
  }

  private void verifyCoachQuotaReplay() {
    var learner = owner();
    long session = Long.parseLong(service.create(learner, voicePractice()).id());
    var audio = WaveAudio.read(wave(16000, 300, 1));
    when(pronunciationProvider.assess(any(), anyString(), eq("en-US")))
        .thenThrow(new PronunciationProvider.Failure("AZURE_QUOTA", true, false));
    for (int i = 0; i < 2; i++) {
      var failure = assertThrows(ApiException.class, () -> coach.practicePronunciation(
          learner, session, "quota-reading-0001", "Tea please.", audio));
      assertEquals(429, failure.status);
      assertEquals("AZURE_QUOTA", failure.code);
    }
    verify(pronunciationProvider, times(1)).assess(any(), eq("Tea please."), eq("en-US"));
  }

  private long confirm(AccountPrincipal owner, long session, String key) {
    var draft = service.uploadVoice(owner, session, key, WaveAudio.read(wave(16000, 300, 1)), false);
    long id = Long.parseLong(draft.id());
    service.confirmVoice(owner, session, id, "Tea please.", true);
    return id;
  }

  private static void race(Runnable task) throws Exception {
    var start = new CountDownLatch(1);
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      java.util.concurrent.Callable<Void> run = () -> {
        start.await();
        task.run();
        return null;
      };
      var first = pool.submit(run);
      var second = pool.submit(run);
      start.countDown();
      first.get(10, TimeUnit.SECONDS);
      second.get(10, TimeUnit.SECONDS);
    }
  }
}
