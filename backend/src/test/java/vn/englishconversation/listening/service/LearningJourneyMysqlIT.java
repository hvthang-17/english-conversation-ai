package vn.englishconversation.listening.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.ObjectMapper;
import vn.englishconversation.pronunciation.dto.PronunciationData.Assessment;
import vn.englishconversation.testing.FullSystemMysqlFixture;

/** Opt in via scripts/phase4/test-backend.ps1 -Suite journeys on a fresh isolated schema. */
class LearningJourneyMysqlIT extends FullSystemMysqlFixture {
  @MockitoBean AzureListeningSpeech speech;

  @Test
  void learnerAndAdminCompleteBrowserJourneys() throws Exception {
    when(speech.synthesize(anyString())).thenReturn(ListeningRulesTest.fixtureFrames());
    provider.feedbackOutput = CLEAN_REVIEW;
    when(pronunciationProvider.available()).thenReturn(true);
    when(pronunciationProvider.assess(any(), nullable(String.class), eq("en-US"))).thenAnswer(call -> {
      assertFalse(TransactionSynchronizationManager.isActualTransactionActive());
      var score = BigDecimal.valueOf(83);
      String reference = call.getArgument(1);
      return new Assessment(reference == null ? provider.transcriptionOutput : reference,
          score, score, score, reference == null ? null : score, List.of());
    });

    String email = "admin-" + UUID.randomUUID() + "@example.test";
    String password = UUID.randomUUID().toString();
    var admin = accounts.register(email, password);
    accounts.changeAccess(Long.parseLong(admin.id()), "ADMIN", "ACTIVE");

    var runner = Path.of("../scripts/phase2/browser/journeys.mjs").toAbsolutePath().normalize();
    var builder = new ProcessBuilder(System.getenv("PHASE4_NODE"), runner.toString());
    builder.environment().keySet().removeIf(key -> !List.of("systemroot", "programfiles",
        "temp", "tmp", "localappdata", "userprofile", "chrome_path", "path", "windir")
        .contains(key.toLowerCase(java.util.Locale.ROOT)));
    var browser = builder.redirectErrorStream(true).start();
    try {
      var output = Thread.startVirtualThread(() -> {
        try (var stream = browser.getInputStream()) {
          stream.transferTo(System.out);
        } catch (java.io.IOException error) {
          throw new java.io.UncheckedIOException(error);
        }
      });
      try (var input = browser.getOutputStream()) {
        input.write(new ObjectMapper().writeValueAsBytes(Map.of("port", port, "scenarioId", draft().scenarioId(),
            "admin", Map.of("email", email, "password", password))));
      }
      assertTrue(browser.waitFor(150, TimeUnit.SECONDS), "Browser journeys timed out");
      output.join();
      assertEquals(0, browser.exitValue(), "Check the last E2E step in the journeys log");
    } finally {
      if (browser.isAlive()) {
        browser.descendants().forEach(ProcessHandle::destroyForcibly);
        browser.destroyForcibly();
      }
    }
    verify(pronunciationProvider, times(2)).assess(any(), nullable(String.class), eq("en-US"));
  }
}
