package vn.englishconversation.ai.provider;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpHeaders;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.env.MockEnvironment;
import vn.englishconversation.ai.config.ChatSettings;

@ExtendWith(OutputCaptureExtension.class)
class ProviderFailureLoggingTest {
  private static final URI FIXTURE = URI.create("http://127.0.0.1/fixture");
  private static final String MARKER = "synthetic-private-response-marker";

  @Test void statusMappingKeepsDiagnosticMetadataAndOmitsProviderBody(CapturedOutput captured) {
    var client = mock(HttpClient.class);
    var settings = new ChatSettings(new MockEnvironment().withProperty("app.gemini.enabled", "true")
        .withProperty("app.chat.timeout-seconds", "1").withProperty("GEMINI_API_KEY", "synthetic")
        .withProperty("GEMINI_CHAT_MODEL", "fixture"));
    var gemini = new GeminiTextProvider(settings, client, FIXTURE);
    var prompt = new TextProvider.Prompt("Synthetic instruction", List.of(), 64);

    doReturn(response(503)).when(client).sendAsync(any(), any());
    var outcome = gemini.generate(prompt);
    assertEquals("PROVIDER_UNCERTAIN", outcome.errorCode());
    assertTrue(outcome.unknown());
    assertFalse(outcome.retryable());
    var coach = new TextProvider.Prompt("Coach", List.of(), 1536, Map.of(), null, false, "coach");
    assertEquals("PROVIDER_HTTP_503", gemini.generate(coach).errorCode());
    doReturn(response(500)).when(client).sendAsync(any(), any());
    assertEquals("PROVIDER_HTTP_500", gemini.generate(coach).errorCode());
    doReturn(CompletableFuture.failedFuture(new java.net.http.HttpTimeoutException("timeout")))
        .when(client).sendAsync(any(), any());
    assertEquals("PROVIDER_TIMEOUT", gemini.generate(coach).errorCode());
    doReturn(response(503)).when(client).sendAsync(any(), any());
    var audioPrompt = new TextProvider.Prompt("Transcribe", List.of(), 512, Map.of(), new byte[] {1});
    var unavailable = gemini.generate(audioPrompt);
    assertEquals("PROVIDER_UNAVAILABLE", unavailable.errorCode());
    assertTrue(unavailable.unknown());
    assertFalse(unavailable.retryable());
    assertTrue(captured.getAll().contains("task=transcription status=503 code=PROVIDER_UNAVAILABLE"));
    doReturn(response(429)).when(client).sendAsync(any(), any());
    assertEquals("PROVIDER_RATE_LIMIT", gemini.generate(prompt).errorCode());
    assertTrue(captured.getAll().contains("Gemini API task=text status=503 code=PROVIDER_UNCERTAIN"));
    assertFalse(captured.getAll().contains(MARKER));
  }

  @SuppressWarnings("unchecked")
  private CompletableFuture<HttpResponse<byte[]>> response(int status) {
    HttpResponse<byte[]> response = mock(HttpResponse.class);
    when(response.statusCode()).thenReturn(status);
    when(response.headers()).thenReturn(HttpHeaders.of(Map.of("Retry-After", List.of("3")), (name, value) -> true));
    when(response.body()).thenReturn(MARKER.getBytes(StandardCharsets.UTF_8));
    return CompletableFuture.completedFuture(response);
  }
}
