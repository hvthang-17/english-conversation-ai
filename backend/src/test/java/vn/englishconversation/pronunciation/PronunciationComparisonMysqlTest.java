package vn.englishconversation.pronunciation;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;
import vn.englishconversation.common.exception.ApiException;
import vn.englishconversation.pronunciation.dto.PronunciationData.Drill;
import vn.englishconversation.pronunciation.repository.PronunciationRepository;
import vn.englishconversation.testing.FullSystemMysqlFixture;

@EnabledIfEnvironmentVariable(named = "PHASE1_MYSQL_TEST", matches = "true")
class PronunciationComparisonMysqlTest extends FullSystemMysqlFixture {
  @Autowired PronunciationRepository attempts;

  @Test
  @Transactional
  void findsNearestCompatibleScoreAcrossPagesAndPreservesZero() {
    long user = owner().id();
    long other = owner().id();
    long first = score(user, 71);
    long previous = score(user, 0);
    for (int i = 0; i < 15; i++) score(user, null);
    long failed = score(user, 90);
    jdbc.update("UPDATE pronunciation_attempts SET status='FAILED' WHERE id=?", failed);
    jdbc.update("UPDATE pronunciation_attempts SET drill_id=2 WHERE id=?", score(user, 91));
    jdbc.update("UPDATE pronunciation_attempts SET drill_mode='SHADOWING' WHERE id=?", score(user, 92));
    jdbc.update("UPDATE pronunciation_attempts SET reference_text_snapshot='hello.' WHERE id=?", score(user, 93));
    jdbc.update("UPDATE pronunciation_attempts SET locale='en-GB' WHERE id=?", score(user, 94));
    jdbc.update("UPDATE pronunciation_attempts SET provider='LOCAL' WHERE id=?", score(user, 95));
    jdbc.update("UPDATE pronunciation_attempts SET assessment_version='v2' WHERE id=?", score(user, 96));
    score(other, 97);
    long current = score(user, 84);
    long missing = score(user, null);
    long latest = score(user, 99);

    assertNull(pronunciation.get(user, first).previousOverall());
    assertEquals(new BigDecimal("71.00"), pronunciation.get(user, previous).previousOverall());
    assertNull(pronunciation.get(user, failed).previousOverall());
    assertNull(pronunciation.get(user, missing).previousOverall());
    assertTrue(pronunciation.history(user, 0).attempts().stream().noneMatch(a -> a.id() == previous));
    assertEquals(new BigDecimal("0.00"), pronunciation.get(user, current).previousOverall());
    assertTrue(pronunciation.history(user, 1).attempts().stream().anyMatch(a -> a.id() == previous));
    assertEquals(new BigDecimal("0.00"), pronunciation.get(user, current).previousOverall());
    assertEquals(new BigDecimal("84.00"), pronunciation.get(user, latest).previousOverall());
    assertEquals(404, assertThrows(ApiException.class, () -> pronunciation.get(other, current)).status);
  }

  private long score(long user, Integer overall) {
    var drill = new Drill(1, 101, "Example", "A2", "Hello.", "en-US", "READ_ALOUD");
    long id = attempts.stage(user, drill, UUID.randomUUID().toString(), "a".repeat(64), null, "AZURE_SPEECH", "v1");
    jdbc.update("UPDATE pronunciation_attempts SET status='SUCCEEDED',overall_score=? WHERE id=?", overall, id);
    return id;
  }
}
