package vn.englishconversation.ai.provider;

import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.Flow;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.databind.*;
import vn.englishconversation.ai.config.ChatSettings;
import vn.englishconversation.config.features.FeatureEnabled;

/** OpenAI-compatible Groq provider for chat completions and Whisper audio transcription. */
@Component
@FeatureEnabled(FeatureEnabled.Feature.CORE)
@ConditionalOnProperty(name = "app.ai.provider", havingValue = "groq")
public class GroqTextProvider implements TextProvider {
  private static final Logger log = LoggerFactory.getLogger(GroqTextProvider.class);
  private static final URI DEFAULT_CHAT_ENDPOINT =
      URI.create("https://api.groq.com/openai/v1/chat/completions");
  private static final URI DEFAULT_AUDIO_ENDPOINT =
      URI.create("https://api.groq.com/openai/v1/audio/transcriptions");

  private final ChatSettings settings;
  private final HttpClient client;
  private final URI chatEndpoint;
  private final URI audioEndpoint;
  private final ObjectMapper json = new ObjectMapper();

  @Autowired
  public GroqTextProvider(ChatSettings settings) {
    this(
        settings,
        HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build(),
        DEFAULT_CHAT_ENDPOINT,
        DEFAULT_AUDIO_ENDPOINT);
  }

  public GroqTextProvider(
      ChatSettings settings, HttpClient client, URI chatEndpoint, URI audioEndpoint) {
    this.settings = settings;
    this.client = client;
    this.chatEndpoint = chatEndpoint;
    this.audioEndpoint = audioEndpoint;
  }

  @Override
  public boolean ready() {
    return settings.enabled && !settings.apiKey.isBlank() && !settings.model.isBlank();
  }

  @Override
  public String model() {
    return settings.model.isBlank() ? "NOT_CONFIGURED" : settings.model;
  }

  public String chatPayload(Prompt prompt) {
    List<Map<String, Object>> messages = new ArrayList<>();
    String instruction = prompt.instruction() == null ? "" : prompt.instruction();
    if (!prompt.schema().isEmpty()) {
      if (!instruction.toLowerCase(Locale.ROOT).contains("json")) {
        instruction = instruction + "\nRespond with valid JSON only.";
      }
      if (!prompt.schemaInInstruction()) {
        instruction = instruction + "\nJSON Schema:\n" + json.writeValueAsString(prompt.schema());
      }
    }
    if (!instruction.isBlank()) {
      messages.add(Map.of("role", "system", "content", instruction));
    }
    for (var item : prompt.history()) {
      String role = "model".equalsIgnoreCase(item.role()) ? "assistant" : item.role();
      messages.add(Map.of("role", role, "content", item.content()));
    }
    Map<String, Object> body = new HashMap<>();
    body.put("model", model());
    body.put("messages", messages);
    body.put("max_tokens", prompt.maxOutputTokens());
    body.put("temperature", 0.6);
    if (model().startsWith("openai/gpt-oss")) {
      body.put("reasoning_effort", "low");
    }
    if (!prompt.schema().isEmpty()) {
      body.put("response_format", Map.of("type", "json_object"));
    }
    return json.writeValueAsString(body);
  }

  @Override
  public Outcome generate(Prompt prompt) {
    if (!ready()) return Outcome.failure("AI_NOT_CONFIGURED", false, false, 0);
    if (prompt.waveAudio() != null) {
      return transcribeAudio(prompt.waveAudio());
    }
    return executeChat(prompt);
  }

  private Outcome executeChat(Prompt prompt) {
    try {
      var request =
          HttpRequest.newBuilder(chatEndpoint)
              .timeout(Duration.ofSeconds(settings.timeoutSeconds))
              .header("Content-Type", "application/json")
              .header("Authorization", "Bearer " + settings.apiKey)
              .POST(HttpRequest.BodyPublishers.ofString(chatPayload(prompt)))
              .build();
      var response = send(request);
      if (response.failure != null) return response.failure;
      int limit = prompt.schema().isEmpty() ? settings.outputLimit : 16000;
      return parseChat(response.body, limit);
    } catch (Exception e) {
      return Outcome.failure("PROVIDER_INVALID_RESPONSE", false, false, 0);
    }
  }

  private Outcome transcribeAudio(byte[] waveAudio) {
    try {
      String boundary = "----GroqAudioBoundary" + UUID.randomUUID().toString().replace("-", "");
      byte[] multipart = buildAudioMultipart(boundary, waveAudio);
      var request =
          HttpRequest.newBuilder(audioEndpoint)
              .timeout(Duration.ofSeconds(settings.timeoutSeconds))
              .header("Content-Type", "multipart/form-data; boundary=" + boundary)
              .header("Authorization", "Bearer " + settings.apiKey)
              .POST(HttpRequest.BodyPublishers.ofByteArray(multipart))
              .build();
      var response = send(request);
      if (response.failure != null) return response.failure;
      return parseAudio(response.body, settings.inputLimit);
    } catch (Exception e) {
      return Outcome.failure("PROVIDER_INVALID_RESPONSE", false, false, 0);
    }
  }

  private byte[] buildAudioMultipart(String boundary, byte[] waveAudio) throws IOException {
    String audioModel = settings.audioModel.isBlank() ? "whisper-large-v3-turbo" : settings.audioModel;
    var out = new ByteArrayOutputStream();
    writePart(out, boundary, "model", audioModel);
    writePart(out, boundary, "language", "en");
    writePart(out, boundary, "response_format", "json");
    out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
    out.write(
        "Content-Disposition: form-data; name=\"file\"; filename=\"recording.wav\"\r\n"
            .getBytes(StandardCharsets.UTF_8));
    out.write("Content-Type: audio/wav\r\n\r\n".getBytes(StandardCharsets.UTF_8));
    out.write(waveAudio);
    out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    out.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
    return out.toByteArray();
  }

  private static void writePart(ByteArrayOutputStream out, String boundary, String name, String value)
      throws IOException {
    out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
    out.write(
        ("Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n")
            .getBytes(StandardCharsets.UTF_8));
    out.write((value + "\r\n").getBytes(StandardCharsets.UTF_8));
  }

  private SendResult send(HttpRequest request) {
    CompletableFuture<HttpResponse<byte[]>> future = null;
    try {
      future = client.sendAsync(request, info -> new LimitedBody(65536));
      var response = future.get(settings.timeoutSeconds, TimeUnit.SECONDS);
      int status = response.statusCode();
      if (status == 429) {
        int retry = 5;
        try {
          retry =
              Math.max(
                  1,
                  Math.min(
                      60,
                      Integer.parseInt(response.headers().firstValue("retry-after").orElse("5"))));
        } catch (NumberFormatException ignored) {
        }
        return new SendResult(null, Outcome.failure("PROVIDER_RATE_LIMIT", false, true, retry));
      }
      if (status >= 500) {
        return new SendResult(null, Outcome.failure("PROVIDER_UNCERTAIN", true, false, 0));
      }
      if (status < 200 || status >= 300) {
        String errorBody = new String(response.body(), StandardCharsets.UTF_8);
        log.warn("Groq API returned HTTP {}: {}", status, errorBody);
        return new SendResult(
            null,
            Outcome.failure(
                status == 401 || status == 403
                    ? "PROVIDER_AUTH"
                    : status == 400 ? "PROVIDER_INVALID_ARGUMENT" : "PROVIDER_REQUEST_REJECTED",
                false,
                false,
                0));
      }
      return new SendResult(response.body(), null);
    } catch (TimeoutException e) {
      if (future != null) future.cancel(true);
      return new SendResult(null, Outcome.failure("PROVIDER_TIMEOUT", true, false, 0));
    } catch (InterruptedException e) {
      if (future != null) future.cancel(true);
      Thread.currentThread().interrupt();
      return new SendResult(null, Outcome.failure("PROVIDER_INTERRUPTED", true, false, 0));
    } catch (ExecutionException e) {
      Throwable cause = e.getCause();
      boolean notSent =
          cause instanceof ConnectException || cause instanceof HttpConnectTimeoutException;
      return new SendResult(
          null,
          Outcome.failure(
              notSent ? "PROVIDER_CONNECT_FAILED" : "PROVIDER_TRANSPORT_UNKNOWN",
              !notSent,
              notSent,
              5));
    }
  }

  public Outcome parseChat(byte[] bytes, int outputLimit) {
    try {
      var root = json.readTree(bytes);
      var choice = root.path("choices").path(0);
      String finishReason = choice.path("finish_reason").asString("");
      if (!"stop".equalsIgnoreCase(finishReason)) {
        return Outcome.failure("PROVIDER_INCOMPLETE_OR_BLOCKED", false, false, 0);
      }
      var contentNode = choice.path("message").path("content");
      if (!contentNode.isString()) {
        return Outcome.failure("PROVIDER_NON_TEXT", false, false, 0);
      }
      String value = contentNode.asString().strip();
      if (invalidText(value, outputLimit)) {
        return Outcome.failure("PROVIDER_INVALID_TEXT", false, false, 0);
      }
      var usage = root.path("usage");
      Long input = token(usage, "prompt_tokens");
      Long output = token(usage, "completion_tokens");
      String actual = safe(root.path("model").asString(""), 150);
      if (actual == null) actual = model();
      return new Outcome(
          value,
          actual,
          safe(root.path("id").asString(""), 255),
          input,
          output,
          false,
          null,
          false,
          false,
          0);
    } catch (Exception e) {
      return Outcome.failure("PROVIDER_INVALID_RESPONSE", false, false, 0);
    }
  }

  private Outcome parseAudio(byte[] bytes, int inputLimit) {
    try {
      var root = json.readTree(bytes);
      String value = root.path("text").asString("").strip();
      if (value.isBlank()) {
        value = "NO_SPEECH";
      }
      if (invalidText(value, inputLimit)) {
        return Outcome.failure("PROVIDER_INVALID_TEXT", false, false, 0);
      }
      String audioModel = settings.audioModel.isBlank() ? "whisper-large-v3-turbo" : settings.audioModel;
      return new Outcome(value, audioModel, null, null, null, false, null, false, false, 0);
    } catch (Exception e) {
      return Outcome.failure("PROVIDER_INVALID_RESPONSE", false, false, 0);
    }
  }

  private static boolean invalidText(String value, int limit) {
    return value.isBlank()
        || value.length() > limit
        || value.codePoints().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\t');
  }

  private Long token(JsonNode node, String name) {
    var v = node.get(name);
    return v != null && v.isIntegralNumber() && v.canConvertToLong() && v.asLong() >= 0
        ? v.asLong()
        : null;
  }

  private String safe(String value, int limit) {
    return value.length() > 0 && value.length() <= limit && value.matches("[a-zA-Z0-9._:/=-]+")
        ? value
        : null;
  }

  private record SendResult(byte[] body, Outcome failure) {}

  private static final class LimitedBody implements HttpResponse.BodySubscriber<byte[]> {
    private final int limit;
    private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    private final CompletableFuture<byte[]> body = new CompletableFuture<>();
    private Flow.Subscription subscription;

    LimitedBody(int limit) {
      this.limit = limit;
    }

    public CompletionStage<byte[]> getBody() {
      return body;
    }

    public void onSubscribe(Flow.Subscription s) {
      subscription = s;
      s.request(1);
    }

    public void onNext(List<ByteBuffer> buffers) {
      for (var buffer : buffers) {
        if ((long) bytes.size() + buffer.remaining() > limit) {
          subscription.cancel();
          body.completeExceptionally(new IOException("RESPONSE_LIMIT"));
          return;
        }
        byte[] chunk = new byte[buffer.remaining()];
        buffer.get(chunk);
        bytes.writeBytes(chunk);
      }
      subscription.request(1);
    }

    public void onError(Throwable t) {
      body.completeExceptionally(t);
    }

    public void onComplete() {
      body.complete(bytes.toByteArray());
    }
  }
}
