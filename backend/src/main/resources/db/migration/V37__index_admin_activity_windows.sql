CREATE INDEX ix_messages_sender_created_at ON messages(sender, created_at);
CREATE INDEX ix_review_attempts_reviewed_at ON review_attempts(reviewed_at);

ALTER TABLE learner_profiles ADD COLUMN streak_checked_zone VARCHAR(64) NULL;
