package vn.englishconversation.pronunciation.service;

import static org.junit.jupiter.api.Assertions.*;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.ObjectMapper;

class LocalPronunciationProviderTest {
  @TempDir Path directory;

  @Test void onlySupportsAssessmentWithAReference() {
    var provider = new LocalPronunciationProvider(true, "http://127.0.0.1:1/assess", 5, new ObjectMapper());
    assertTrue(provider.available());
    assertFalse(provider.supportsUnscripted());
    assertNull(provider.assess(directory.resolve("unused.wav"), null, "en-US"));
  }

  @Test void keepsWordScoresWithoutInventingATranscriptForScriptedAssessment() throws Exception {
    var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext("/assess", exchange -> {
      exchange.getRequestBody().readAllBytes();
      byte[] response = """
          {"recognizedText":"","pronScore":70,"accuracyScore":60,"fluencyScore":80,
           "completenessScore":100,"words":[{"word":"tea","accuracyScore":60,
           "errorType":"None","phonemes":[]}]}
          """.getBytes(java.nio.charset.StandardCharsets.UTF_8);
      exchange.sendResponseHeaders(200, response.length);
      try (var output = exchange.getResponseBody()) { output.write(response); }
    });
    server.start();
    try {
      var provider = new LocalPronunciationProvider(true,
          "http://127.0.0.1:" + server.getAddress().getPort() + "/assess", 5, new ObjectMapper());
      var wav = directory.resolve("synthetic.wav");
      Files.write(wav, new byte[] {1});
      var result = provider.assess(wav, "tea", "en-US");
      assertNotNull(result);
      assertEquals("", result.recognizedText());
      assertEquals(new BigDecimal("60.00"), result.words().getFirst().accuracy());
    } finally { server.stop(0); }
  }
}
