package vn.englishconversation.pronunciation.job;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Optional;
import java.util.function.BooleanSupplier;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;
import vn.englishconversation.pronunciation.repository.PronunciationRepository;
import vn.englishconversation.pronunciation.service.PronunciationAudio;
import vn.englishconversation.pronunciation.service.PronunciationProvider;
import vn.englishconversation.pronunciation.service.PronunciationService;

class PronunciationWorkerBatchTest {
  @TempDir Path directory;

  @Test void processesABoundedBatchWithoutSkippingQuotaOrClaimChecks() throws Exception {
    assertEquals(2, exerciseQueue(8, false).polls());
  }

  @Test
  @EnabledIfEnvironmentVariable(named = "ROUND2_QUEUE_BENCHMARK", matches = "true")
  void measuresEightJobsWithOneOrFourClaimsPerPoll() throws Exception {
    var baseline = exerciseQueue(1, true);
    var batched = exerciseQueue(8, true);
    assertEquals(8, baseline.polls());
    assertEquals(2, batched.polls());
    assertTrue(batched.lastJobWaitMs() < baseline.lastJobWaitMs());
    System.out.printf("queue fixture: baseline=%s batched=%s%n", baseline, batched);
  }

  private record Sample(int polls, long lastJobWaitMs, long totalMs) {}

  private Sample exerciseQueue(int candidatesPerPoll, boolean timed) throws Exception {
    var store = mock(PronunciationRepository.class);
    var audio = mock(PronunciationAudio.class);
    var provider = mock(PronunciationProvider.class);
    var service = mock(PronunciationService.class);
    var manager = mock(PlatformTransactionManager.class);
    when(manager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
    when(service.scoringAvailable()).thenReturn(true);
    when(service.reserveProviderCall()).thenReturn(true);
    when(store.lockActiveUser(anyLong())).thenReturn(true);
    when(store.ownsClaim(any())).thenReturn(true);
    when(audio.path("fixture")).thenReturn(Files.createTempFile(directory, "fake-", ".wav"));
    var pending = new ArrayList<>(LongStream.rangeClosed(1, 8).boxed().toList());
    when(store.candidates()).thenAnswer(call -> pending.stream()
        .limit(candidatesPerPoll).map(id -> new PronunciationRepository.Candidate(id, id)).toList());
    var providerStarts = new ArrayList<Long>();
    when(provider.assess(any(), anyString(), anyString())).thenAnswer(call -> {
      providerStarts.add(System.nanoTime());
      if (timed) Thread.sleep(100);
      return null;
    });
    when(store.claim(anyLong(), anyLong(), any(), any(), any(), anyBoolean(), any())).thenAnswer(call -> {
      long id = call.getArgument(0);
      assertTrue(call.<BooleanSupplier>getArgument(6).getAsBoolean());
      assertTrue(pending.remove(id));
      return Optional.of(new PronunciationRepository.Job(id, id, id, 1, "fixture", "tea", "en-US"));
    });
    var worker = new PronunciationWorker(store, audio, provider, service, new TransactionTemplate(manager), Optional.empty());
    long started = System.nanoTime();
    int polls = 0;
    while (!pending.isEmpty() && polls < 8) {
      worker.assessPending();
      polls++;
      if (timed && !pending.isEmpty()) Thread.sleep(2000);
    }
    long finished = System.nanoTime();
    assertTrue(pending.isEmpty());
    verify(service, times(8)).reserveProviderCall();
    verify(provider, times(8)).assess(any(), eq("tea"), eq("en-US"));
    verify(store, times(8)).complete(any(), isNull(), eq("INSUFFICIENT_EVIDENCE"), anyString(), eq(false), anyLong());
    return new Sample(polls, (providerStarts.getLast() - started) / 1_000_000, (finished - started) / 1_000_000);
  }
}
