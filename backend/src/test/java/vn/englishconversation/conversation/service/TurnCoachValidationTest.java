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
        FixtureProvider.VALID_TURN_COACH.replace("\"grammarOk\":true", "\"grammarOk\":\"true\""),
        FixtureProvider.VALID_TURN_COACH.replace("\"vocabularyLevel\":\"A2\"", "\"vocabularyLevel\":\"expert\""),
        FixtureProvider.VALID_TURN_COACH.replace("I would like tea.", "x".repeat(1001)) }) {
      assertThrows(IllegalArgumentException.class, () -> coach.validate(1, output));
    }
    assertEquals("1", coach.validate(1, FixtureProvider.VALID_TURN_COACH).messageId());
  }
}
