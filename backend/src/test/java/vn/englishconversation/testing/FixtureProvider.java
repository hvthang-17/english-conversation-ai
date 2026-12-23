package vn.englishconversation.testing;

import static org.junit.jupiter.api.Assertions.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.englishconversation.ai.provider.TextProvider;

/** Offline provider shared by integration tests; rejects calls inside transactions. */
public class FixtureProvider implements TextProvider {
    public void reset() {
      coachFailure = null;
      turnCoachOutput = VALID_TURN_COACH;
      calls.set(0);
      timeout = false;
      transcriptionUnavailable = false;
      unknownOutcome = false;
      transcriptionOutput = "A bowl of soup.";
      feedbackOutput = null;
      explanationOutput = VALID_EXPLANATION;
      lastPrompt = null;
      entered = null;
      release = null;
      pauseCoachOnly = false;
      pauseExplanationOnly = false;
      delayMillis = 0;
    }
    public final AtomicInteger calls = new AtomicInteger();
    public volatile boolean timeout;
    public volatile boolean transcriptionUnavailable;
    public volatile boolean unknownOutcome;
    public volatile String transcriptionOutput = "A bowl of soup.";
    public volatile String feedbackOutput;
    public volatile String explanationOutput = VALID_EXPLANATION;
    public volatile Prompt lastPrompt;
    public volatile String turnCoachOutput = VALID_TURN_COACH;
    public volatile Outcome coachFailure;
    public volatile CountDownLatch entered;
    public volatile CountDownLatch release;
    public volatile boolean pauseCoachOnly;
    public volatile boolean pauseExplanationOnly;
    public volatile long delayMillis;

    public boolean ready() {
      return true;
    }

    public String model() {
      return "fixture-only";
    }

    public String providerName() { return "GEMINI"; }

    public Outcome generate(Prompt prompt) {
      if (TransactionSynchronizationManager.isActualTransactionActive())
        throw new AssertionError("Provider called inside a transaction");
      calls.incrementAndGet();
      if (delayMillis > 0) {
        try { Thread.sleep(delayMillis); }
        catch (InterruptedException failure) {
          Thread.currentThread().interrupt();
          return Outcome.failure("PROVIDER_INTERRUPTED", true, false, 0);
        }
      }
      lastPrompt = prompt;
      boolean coachPrompt = prompt.schema().get("required") instanceof java.util.List<?> fields
          && fields.contains("answeredQuestion");
      boolean explanationPrompt = prompt.schema().get("required") instanceof java.util.List<?> fields
          && fields.contains("simpleEnglish");
      if (entered != null && (!pauseCoachOnly || coachPrompt) && (!pauseExplanationOnly || explanationPrompt)) {
        entered.countDown();
        try {
          if (!release.await(8, TimeUnit.SECONDS))
            throw new AssertionError("Test did not release provider");
        } catch (InterruptedException failure) {
          throw new AssertionError(failure);
        }
      }
      if (unknownOutcome) return Outcome.failure("PROVIDER_TIMEOUT", true, true, 0);
      if (timeout) {
        timeout = false;
        return Outcome.failure("PROVIDER_TIMEOUT", true, false, 0);
      }
      if (prompt.waveAudio() != null && transcriptionUnavailable)
        return Outcome.failure("PROVIDER_UNAVAILABLE", true, false, 0);
      if (prompt.waveAudio() != null)
        return new Outcome(transcriptionOutput, "fixture-only", "wave-fixture",
            40L, 6L, false, null, false, false, 0);
      if (coachPrompt && coachFailure != null) return coachFailure;
      if (coachPrompt)
        return new Outcome(turnCoachOutput, model(), "coach-fixture", 21L, 8L,
            false, null, false, false, 0);
      if (explanationPrompt)
        return new Outcome(explanationOutput, model(), "explanation-fixture", 21L, 8L,
            false, null, false, false, 0);
      if (!prompt.schema().isEmpty()) {
        assertTrue(prompt.instruction().contains("Never grade pronunciation"));
        return new Outcome(
            coachingFixture(feedbackOutput, prompt),
            "fixture-only",
            "feedback-fixture",
            31L,
            18L,
            false,
            null,
            false,
            false,
            0);
      }
      assertTrue(prompt.instruction().contains("A2") || prompt.instruction().contains("B1"));
      String reply = prompt.instruction().contains("Open naturally in the partner role")
          && prompt.instruction().contains("Play a customer")
          ? "Hi, I'd like to exchange this shirt." : "Hello! What would you like to order?";
      return new Outcome(
          reply,
          "fixture-only",
          "fixture-response",
          21L,
          8L,
          false,
          null,
          false,
          false,
          0);
    }

  public static final String VALID_EXPLANATION = """
      {"simpleEnglish":"What do you want to order?","meaningVi":"Bạn muốn gọi món gì?"}
      """;

  public static final String VALID_TURN_COACH = """
      {"answeredQuestion":true,"relevanceFeedbackVi":"Đúng trọng tâm.","grammarOk":true,
       "grammarFeedbackVi":"Ngữ pháp phù hợp.","correctedSentence":"I would like tea.",
       "correctedSentenceIpa":"/aɪ wʊd laɪk tiː/","vocabularyLevel":"A2",
       "levelMatchVi":"Phù hợp A2.","vocabularyTipVi":"Dùng would like để gọi món.",
       "naturalExpression":"I'd like some tea.","naturalNuanceVi":"Thân mật hơn.",
       "similarExample":"I'd like some water."}
      """;

  public static String coachingFixture(String output, TextProvider.Prompt prompt) {
    if (output == null) return null;
    try {
      var json = new tools.jackson.databind.ObjectMapper();
      var root = (tools.jackson.databind.node.ObjectNode) json.readTree(output);
      if (root.has("turns")) return output;
      var links = (tools.jackson.databind.node.ObjectNode) json.readTree(prompt.history().getFirst().content()).get("turnLinks");
      var turns = root.putArray("turns");
      var ids = root.putArray("goals").addObject().put("labelVi","Gọi món").put("status","PARTIAL")
          .putArray("learnerMessageIds");
      for (var entry : links.properties()) {
        ids.add(entry.getKey());
        turns.addObject().put("learnerMessageId",entry.getKey()).set("assistantMessageId",entry.getValue());
        var turn = (tools.jackson.databind.node.ObjectNode) turns.get(turns.size() - 1);
        turn.put("status","COMPLETE").put("questionQuality",entry.getValue().isNull() ? "NO_QUESTION" : "CLEAR")
            .put("explanationVi","Đã nêu ý chính.").put("adviceKind","NONE").putNull("suggestionEn");
      }
      root.putNull("replay");
      for (var item : root.path("suggestions")) {
        var suggestion = (tools.jackson.databind.node.ObjectNode) item;
        suggestion.put("sourceKind","TOPIC_EXTENSION").putNull("sourceMessageId")
            .putNull("sourceExcerpt").putNull("observedForm").put("useVi","Dùng để gọi thêm đồ uống.");
      }
      return json.writeValueAsString(root);
    } catch (RuntimeException malformed) {
      return output;
    }
  }

}
