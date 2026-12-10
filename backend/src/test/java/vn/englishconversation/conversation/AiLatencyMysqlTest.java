package vn.englishconversation.conversation;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.doAnswer;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.http.HttpClient;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.mockito.invocation.InvocationOnMock;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.ObjectMapper;
import vn.englishconversation.ai.service.AiRequestCoordinator;
import vn.englishconversation.conversation.dto.SendTextRequest;
import vn.englishconversation.feedback.service.FeedbackValidationService;
import vn.englishconversation.testing.FullSystemMysqlFixture;
import vn.englishconversation.testing.FixtureProvider;

/** Diagnostic fixture. All requests stay on loopback, with synthetic data and a fixed provider delay. */
@EnabledIfEnvironmentVariable(named = "PHASE1_MYSQL_TEST", matches = "true")
@EnabledIfEnvironmentVariable(named = "ROUND3_AI_LATENCY", matches = "true")
class AiLatencyMysqlTest extends FullSystemMysqlFixture {
  private static final int WARMUPS = 4;
  private static final int SAMPLES = 24;
  @MockitoSpyBean AiRequestCoordinator coordinator;
  @MockitoSpyBean FixtureProvider timedProvider;
  @MockitoSpyBean FeedbackValidationService validation;
  private final Map<String, Double> phases = new ConcurrentHashMap<>();
  private final Map<String, List<Sample>> results = new LinkedHashMap<>();
  private record Sample(double httpMs, double admissionMs, double providerMs, double validationMs, double completionMs, int calls) {}

  @Test void measuresLoopbackConversationWithFixedProviderDelay() throws Exception {
    provider.delayMillis = 100;
    provider.feedbackOutput = CLEAN_REVIEW;
    doAnswer(call -> timed("admission", call)).when(coordinator).reserve(any());
    doAnswer(call -> timed("invoke", call)).when(coordinator).invoke(any(), anyInt());
    doAnswer(call -> timed("provider", call)).when(timedProvider).generate(any());
    doAnswer(call -> timed("validation", call)).when(validation).validate(anyString(), anyList(), any());
    doAnswer(call -> timed("completion", call)).when(coordinator).complete(any(), any(), any(), any());
    var browser = HttpClient.newBuilder().cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();
    var json = new ObjectMapper();
    String base = "http://127.0.0.1:" + port + "/api/v1/";
    var login = Map.of("email", "ai-latency-" + UUID.randomUUID() + "@example.test", "password", "Synthetic latency fixture password");
    assertEquals(201, post(browser, json, base, "auth/register", login, true).statusCode());
    assertEquals(200, post(browser, json, base, "auth/login", login, true).statusCode());
    for (int run = 0; run < WARMUPS + SAMPLES; run++) {
      // The fixture database is isolated by FullSystemMysqlFixture. Keep volume constant across batches.
      if (run % 6 == 0) jdbc.update("UPDATE ai_attempts SET started_at=started_at-INTERVAL 61 SECOND WHERE started_at>=UTC_TIMESTAMP(6)-INTERVAL 60 SECOND");
      boolean record = run >= WARMUPS;
      var opened = measure("OPEN", record, () -> post(browser, json, base, "practice-sessions", voicePractice(), true));
      var path = "practice-sessions/" + json.readTree(opened.body()).path("id").asString();
      measure("CHAT", record, () -> post(browser, json, base, path + "/turns",
          new SendTextRequest("Soup, please.", "latency-text-" + UUID.randomUUID()), true));
      var uploaded = measure("TRANSCRIPTION", record, () -> multipart(browser, json, base, path, true, 16000));
      var draft = json.readTree(uploaded.body());
      assertEquals("READY", draft.path("status").asString());
      assertEquals("A bowl of soup.", draft.path("transcript").asString());
      measure("VOICE_CONFIRM", record, () -> post(browser, json, base, path + "/audio/" + draft.path("id").asString() + "/confirm",
          Map.of("content", "A bowl of soup, please.", "assessPronunciation", false), true));
      assertEquals(200, post(browser, json, base, path + "/finish", Map.of(), true).statusCode());
      var feedback = measure("FEEDBACK", record, () -> post(browser, json, base, path + "/feedback", Map.of(), true));
      assertEquals("SUCCEEDED", json.readTree(feedback.body()).path("status").asString());
    }
    results.forEach((task, samples) -> {
      assertEquals(SAMPLES, samples.size());
      for (Sample sample : samples) assertEquals(1, sample.calls());
      var data = Map.of("task", task, "samples", samples, "errors", 0, "fixedProviderDelayMs", 100, "warmups", WARMUPS);
      System.out.println("AI_LATENCY " + json.writeValueAsString(data));
    });
  }

  private Object timed(String phase, InvocationOnMock call) throws Throwable {
    long started = System.nanoTime();
    try { return call.callRealMethod(); }
    finally { phases.put(phase, elapsed(started)); }
  }

  @FunctionalInterface private interface Request { HttpResponse<String> send() throws Exception; }

  private HttpResponse<String> measure(String task, boolean record, Request request) throws Exception {
    phases.clear();
    int initialCalls = provider.calls.get();
    long started = System.nanoTime();
    var response = request.send();
    double http = elapsed(started);
    assertEquals(200, response.statusCode(), task);
    if (record) {
      double providerMs = phases.get("provider");
      double validationMs = Math.max(0, phases.get("invoke") - providerMs) + phases.getOrDefault("validation", 0.0);
      results.computeIfAbsent(task, ignored -> new ArrayList<>()).add(new Sample(http, phases.get("admission"),
          providerMs, validationMs, phases.get("completion"), provider.calls.get() - initialCalls));
    }
    return response;
  }

  private static double elapsed(long started) { return (System.nanoTime() - started) / 1_000_000.0; }
}
