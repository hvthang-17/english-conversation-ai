package vn.englishconversation.conversation.service;

import static org.junit.jupiter.api.Assertions.*;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;
import vn.englishconversation.testing.FixtureProvider;

class TurnCoachValidationTest {
  final TurnCoachService coach = new TurnCoachService(null, Optional.empty(), Optional.empty(),
      Optional.empty(), new ObjectMapper(), null, null, null, null, null);

  @Test void rejectsMissingFieldsWrongTypesUnknownLevelsAndOversizedStrings() {
    for (String output : new String[] { "{}", "[]", "null", "invalid",
        FixtureProvider.VALID_TURN_COACH + "{}",
        FixtureProvider.VALID_TURN_COACH.replace("\"grammarOk\":true", "\"grammarOk\":\"true\""),
        FixtureProvider.VALID_TURN_COACH.replace("\"vocabularyLevel\":\"A2\"", "\"vocabularyLevel\":\"expert\""),
        FixtureProvider.VALID_TURN_COACH.replace("I would like tea.", "x".repeat(1001)) }) {
      assertThrows(IllegalArgumentException.class, () -> coach.validate(1, output));
    }
    assertEquals("1", coach.validate(1, FixtureProvider.VALID_TURN_COACH).messageId());
  }

  @Test void acceptsBoundedVocabularyAndIpaWhilePreservingOlderFeedback() {
    var json = new ObjectMapper();
    var response = (tools.jackson.databind.node.ObjectNode) json.readTree(FixtureProvider.VALID_TURN_COACH);
    assertTrue(coach.validate(1, response.toString()).vocabularySuggestions().isEmpty());
    response.put("naturalExpressionIpa", "/aɪd laɪk tiː/");
    var vocabulary = response.putArray("vocabularySuggestions");
    vocabulary.addObject().put("expression", "some tea").put("meaningVi", "một ít trà").put("ipa", "/səm tiː/");
    var validated = coach.validate(1, response.toString());
    assertEquals("some tea", validated.vocabularySuggestions().getFirst().expression());
    assertEquals("/aɪd laɪk tiː/", validated.naturalExpressionIpa());
    vocabulary.addObject().put("expression", "incorrect item");
    assertThrows(IllegalArgumentException.class, () -> coach.validate(1, response.toString()));
  }
}
