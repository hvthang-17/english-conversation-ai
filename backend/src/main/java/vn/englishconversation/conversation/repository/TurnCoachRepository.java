package vn.englishconversation.conversation.repository;

import java.util.Optional;
import org.springframework.stereotype.Repository;
import vn.englishconversation.common.repository.JdbcStore;
import vn.englishconversation.config.features.FeatureEnabled;

/** Các thao tác được gọi khi đang giữ khóa tài khoản/buổi luyện. */
@Repository
@FeatureEnabled(FeatureEnabled.Feature.CONVERSATION)
public class TurnCoachRepository {
  private final JdbcStore db;

  public TurnCoachRepository(JdbcStore db) { this.db = db; }

  public record Existing(long request, String fingerprint, String result) {}

  public Optional<Existing> find(long session, String task, String key) {
    return db.find("""
        SELECT r.id,r.request_fingerprint,c.result_json
        FROM ai_requests r JOIN practice_coach_results c ON c.ai_request_id=r.id
        WHERE r.session_id=? AND r.task_type=? AND r.operation_key=?
        """, session, task, key).map(row -> new Existing(row.number("id"),
            row.text("request_fingerprint"), row.text("result_json")));
  }

  public void create(long operation, long session, Long message) {
    db.update("INSERT INTO practice_coach_results(ai_request_id,session_id,message_id) VALUES (?,?,?)",
        operation, session, message);
  }

  public void save(long operation, String result) {
    db.update("UPDATE practice_coach_results SET result_json=? WHERE ai_request_id=?", result, operation);
  }

  public Optional<String> result(long operation) {
    return db.find("SELECT result_json FROM practice_coach_results WHERE ai_request_id=? AND result_json IS NOT NULL",
        operation).map(row -> row.text("result_json"));
  }
}
