ALTER TABLE ai_requests
  DROP INDEX uk_ai_busy_session,
  MODIFY COLUMN busy_session_id BIGINT GENERATED ALWAYS AS (
    CASE WHEN task_type NOT IN ('PRONUNCIATION','COACH','EXPLAIN') AND status IN ('PENDING','RUNNING','UNKNOWN')
      THEN session_id ELSE NULL END
  ) VIRTUAL,
  ADD UNIQUE KEY uk_ai_busy_session (busy_session_id);
