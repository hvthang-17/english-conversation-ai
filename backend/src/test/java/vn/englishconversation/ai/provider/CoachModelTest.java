package vn.englishconversation.ai.provider;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.env.MockEnvironment;
import vn.englishconversation.ai.config.ChatSettings;
import vn.englishconversation.ai.provider.TextProvider.Prompt;

class CoachModelTest {
  private final MockEnvironment env = new MockEnvironment()
      .withProperty("app.gemini.enabled", "true")
      .withProperty("GEMINI_API_KEY", "fixture")
      .withProperty("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite");
  private final Prompt coach = new Prompt("A2", List.of(), 1536, Map.of("type", "object"), null, false, "coach");

  @Test void missingOrBlankOverrideKeepsTheChatModelAndRejectsPaths() {
    assertEquals("gemini-3.5-flash-lite", new ChatSettings(env).coachModel);
    for (String value : List.of("", "  ", "gemini-3.5-flash-lite")) {
      var settings = new ChatSettings(env.withProperty("GEMINI_COACH_MODEL", value));
      assertEquals(settings.model, settings.coachModel);
    }
    assertThrows(IllegalStateException.class,
        () -> new ChatSettings(env.withProperty("GEMINI_COACH_MODEL", "../model?key=invalid")));
  }

  @Test @SuppressWarnings("unchecked")
  void onlyCoachUsesTheOverrideEvenWhenTheResponseOmitsModelVersion() {
    var settings = new ChatSettings(env.withProperty("GEMINI_COACH_MODEL", "gemini-3.1-flash-lite"));
    var client = mock(HttpClient.class);
    var gemini = new GeminiTextProvider(settings, client, null);
    HttpResponse<byte[]> response = mock(HttpResponse.class);
    when(response.statusCode()).thenReturn(200);
    when(response.body()).thenReturn("""
        {"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"ok"}]}}]}
        """.getBytes(StandardCharsets.UTF_8));
    doReturn(CompletableFuture.completedFuture(response)).when(client).sendAsync(any(), any());
    assertEquals(settings.coachModel, gemini.generate(coach).model());
    var chat = new Prompt("chat", List.of(), 512);
    var audio = new Prompt("audio", List.of(), 512, Map.of(), new byte[] {1});
    var structured = new Prompt("explain", List.of(), 512, Map.of("type", "object"));
    for (var other : List.of(chat, audio, structured)) {
      assertEquals(settings.model, gemini.generate(other).model());
    }
    var requests = ArgumentCaptor.forClass(HttpRequest.class);
    verify(client, times(4)).sendAsync(requests.capture(), any());
    var uris = requests.getAllValues().stream().map(req -> req.uri().toString()).toList();
    String base = "https://generativelanguage.googleapis.com/v1beta/models/";
    assertEquals(base + "gemini-3.1-flash-lite:generateContent", uris.getFirst());
    for (String uri : uris.subList(1, 4))
      assertEquals(base + "gemini-3.5-flash-lite:generateContent", uri);
  }
}
