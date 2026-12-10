package vn.englishconversation.pronunciation.service;

import static vn.englishconversation.pronunciation.dto.PronunciationData.*;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.ConnectException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpConnectTimeoutException;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import vn.englishconversation.config.features.FeatureEnabled;

/** Calls the local Python Wav2Vec2 phoneme + prosody pronunciation service. */
@Component
@FeatureEnabled(FeatureEnabled.Feature.PRONUNCIATION)
@ConditionalOnProperty(name = "app.pronunciation.provider", havingValue = "local")
public class LocalPronunciationProvider implements PronunciationProvider {
  private final boolean enabled;
  private final URI endpoint;
  private final int timeoutSeconds;
  private final ObjectMapper json;
  private final HttpClient client;

  public LocalPronunciationProvider(
      @Value("${app.pronunciation.local.enabled:false}") boolean enabled,
      @Value("${app.pronunciation.local.url:http://127.0.0.1:8090/assess}") String url,
      @Value("${app.pronunciation.local.timeout-seconds:90}") int timeoutSeconds,
      ObjectMapper json) {
    this.enabled = enabled;
    this.endpoint = URI.create(url);
    this.timeoutSeconds = timeoutSeconds;
    this.json = json;
    this.client =
        HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
  }

  @Override
  public String providerName() { return "LOCAL"; }

  @Override
  public String assessmentVersion(boolean scripted) {
    return "local-en-us-phoneme-v1";
  }

  @Override
  public boolean available() {
    return enabled && !endpoint.toString().isBlank();
  }

  @Override
  public boolean supportsUnscripted() {
    return false;
  }

  @Override
  public Assessment assess(Path wav, String reference, String locale) {
    if (!available()) throw new Failure("AZURE_UNAVAILABLE", false, false);
    if (reference == null || reference.isBlank()) return null;
    try {
      byte[] audioBytes = Files.readAllBytes(wav);
      String boundary = "----LocalPronBoundary" + UUID.randomUUID().toString().replace("-", "");
      byte[] body = buildMultipart(boundary, audioBytes, reference, locale == null ? "en-US" : locale);
      var request =
          HttpRequest.newBuilder(endpoint)
              .timeout(Duration.ofSeconds(timeoutSeconds))
              .header("Content-Type", "multipart/form-data; boundary=" + boundary)
              .POST(HttpRequest.BodyPublishers.ofByteArray(body))
              .build();
      var response = client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
      int status = response.statusCode();
      if (status == 429) throw new Failure("AZURE_QUOTA", true, false);
      if (status >= 500) throw new Failure("AZURE_OUTCOME_UNKNOWN", false, true);
      if (status < 200 || status >= 300) throw new Failure("AZURE_REJECTED", false, false);
      return parse(response.body());
    } catch (Failure f) {
      throw f;
    } catch (ConnectException | HttpConnectTimeoutException e) {
      throw new Failure("AZURE_UNAVAILABLE", true, false);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new Failure("AZURE_OUTCOME_UNKNOWN", false, true);
    } catch (Exception e) {
      throw new Failure("AZURE_INVALID_RESULT", false, false);
    }
  }

  private Assessment parse(String body) {
    var root = json.readTree(body);
    var wordsNode = root.path("words");
    if (!wordsNode.isArray() || wordsNode.isEmpty()) return null;
    String recognizedText = root.path("recognizedText").asString("").strip();

    var words = new ArrayList<Word>();
    for (var w : wordsNode) {
      String wordText = w.path("word").asString("").strip();
      if (wordText.isBlank()) continue;
      String errType = w.path("errorType").asString("None");
      String errorCode = "None".equalsIgnoreCase(errType) ? null : errType.toUpperCase(java.util.Locale.ROOT);
      var phonemes = new ArrayList<Phoneme>();
      for (var p : w.path("phonemes")) {
        String ipa = p.path("expectedIpa").asString("").strip();
        if (ipa.isBlank()) continue;
        phonemes.add(
            new Phoneme(
                ipa,
                score(p.path("accuracy")),
                num(p.path("offsetMs")),
                num(p.path("endMs"))));
      }
      words.add(
          new Word(
              wordText,
              score(w.path("accuracyScore")),
              errorCode,
              num(w.path("offsetMs")),
              num(w.path("endMs")),
              List.copyOf(phonemes)));
    }
    if (words.isEmpty()) return null;
    return new Assessment(
        recognizedText,
        score(root.path("pronScore")),
        score(root.path("accuracyScore")),
        score(root.path("fluencyScore")),
        score(root.path("completenessScore")),
        List.copyOf(words));
  }

  private static BigDecimal score(JsonNode node) {
    if (node == null || node.isMissingNode() || node.isNull() || !node.isNumber()) return null;
    var val = node.decimalValue();
    if (val.signum() < 0) val = BigDecimal.ZERO;
    if (val.compareTo(BigDecimal.valueOf(100)) > 0) val = BigDecimal.valueOf(100);
    return val.setScale(2, RoundingMode.HALF_UP);
  }

  private static Long num(JsonNode node) {
    return node != null && node.isIntegralNumber() && node.canConvertToLong() ? node.asLong() : null;
  }

  private static byte[] buildMultipart(String boundary, byte[] wavBytes, String reference, String locale)
      throws IOException {
    var out = new ByteArrayOutputStream();
    writeField(out, boundary, "reference", reference);
    writeField(out, boundary, "locale", locale);
    out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
    out.write(
        "Content-Disposition: form-data; name=\"file\"; filename=\"recording.wav\"\r\n"
            .getBytes(StandardCharsets.UTF_8));
    out.write("Content-Type: audio/wav\r\n\r\n".getBytes(StandardCharsets.UTF_8));
    out.write(wavBytes);
    out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    out.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
    return out.toByteArray();
  }

  private static void writeField(ByteArrayOutputStream out, String boundary, String name, String value)
      throws IOException {
    out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
    out.write(
        ("Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n")
            .getBytes(StandardCharsets.UTF_8));
    out.write((value + "\r\n").getBytes(StandardCharsets.UTF_8));
  }
}
