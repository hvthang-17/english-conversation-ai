CREATE TABLE practice_coach_results (
    ai_request_id BIGINT NOT NULL PRIMARY KEY,
    session_id BIGINT NOT NULL,
    message_id BIGINT NULL,
    result_json JSON NULL,
    CONSTRAINT fk_coach_request FOREIGN KEY (ai_request_id) REFERENCES ai_requests(id) ON DELETE CASCADE,
    CONSTRAINT fk_coach_session FOREIGN KEY (session_id) REFERENCES practice_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_coach_message FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
