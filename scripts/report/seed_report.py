"""Opt-in, additive local screenshot fixture. No HTTP, SMTP or AI requests."""
import argparse
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[2]
PREFIX = "report-v1"
MARKER = "[Mẫu báo cáo]"
ACCOUNTS = (
    ("report.a2@example.invalid", "LEARNER", "ACTIVE", "Minh Anh", "A2"),
    ("report.b1@example.invalid", "LEARNER", "ACTIVE", "Tuấn Minh", "B1"),
    ("report.admin@example.invalid", "ADMIN", "ACTIVE", None, None),
    ("report.locked@example.invalid", "LEARNER", "LOCKED", "Tài khoản bị khóa", "A2"),
)


class Expr(str):
    """SQL expression written by this script, never user input."""


def literal(value):
    if isinstance(value, Expr):
        return str(value)
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (dict, list)):
        value = json.dumps(value, ensure_ascii=False)
    # Hex literals avoid SQL escaping, SQL modes and Windows pipe encodings.
    return "CONVERT(X'" + str(value).encode("utf-8").hex() + "' USING utf8mb4)"


def env_file():
    result = {}
    path = ROOT / ".env"
    if path.exists():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            match = re.match(r"^\s*([A-Z][A-Z0-9_]*)\s*=(.*)$", line)
            if match:
                result[match[1]] = match[2].strip().strip("\"'")
    return result | dict(os.environ)


class Database:
    def __init__(self, config, name):
        url = config.get("SPRING_DATASOURCE_URL", "")
        match = re.fullmatch(r"jdbc:mysql://(127\.0\.0\.1|localhost):(\d+)/([A-Za-z0-9_]+)(?:\?.*)?", url)
        if not match or match[3] != name:
            raise ValueError("Expected an explicit local JDBC URL matching --database")
        client = ROOT / ".runtime/phase0/tools/mysql-8.4.13-winx64/bin/mysql.exe"
        if not client.exists():
            raise ValueError("Local mysql client missing; see docs/development/setup.md")
        self.args = [str(client), "--host=" + match[1], "--port=" + match[2],
                     "--user=" + config["SPRING_DATASOURCE_USERNAME"], "--database=" + name,
                     "--default-character-set=utf8mb4", "--batch", "--raw", "--skip-column-names",
                     "--connect-timeout=5"]
        self.env = dict(os.environ, MYSQL_PWD=config["SPRING_DATASOURCE_PASSWORD"])

    def run(self, sql):
        result = subprocess.run(self.args, input=sql, encoding="utf-8", capture_output=True, env=self.env)
        if result.returncode:
            # Do not echo SQL/password hashes or raw server messages containing rows.
            error = re.search(r"ERROR\s+(\d+).*?at line (\d+)", result.stderr)
            raise RuntimeError("MySQL failed" + (f" (code {error[1]}, line {error[2]})" if error else ""))
        return result.stdout.strip()

    def rows(self, table, columns, where="1=1"):
        fields = ",".join(literal(c) + ",`" + c + "`" for c in columns)
        output = self.run(f"SELECT JSON_OBJECT({fields}) FROM `{table}` WHERE {where};")
        return [json.loads(line) for line in output.splitlines() if line]


class Seed:
    def __init__(self):
        self.sql = ["SET NAMES utf8mb4; SET time_zone='+00:00'; START TRANSACTION;"]
        self.count = 0
        self.now = datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)
        self.today = (self.now + timedelta(hours=7)).date()

    def at(self, days=0, minutes=0):
        return (self.now - timedelta(days=days, minutes=minutes)).isoformat(" ")

    def add(self, table, data, key=None, variable=None):
        key = key or data
        where = " AND ".join(f"`{k}` <=> {literal(v)}" for k, v in key.items())
        self.sql.append(f"INSERT INTO `{table}` ({','.join('`'+k+'`' for k in data)}) "
                        f"SELECT {','.join(literal(v) for v in data.values())} "
                        f"WHERE NOT EXISTS (SELECT 1 FROM `{table}` WHERE {where});")
        if variable:
            self.sql.append(f"SET @{variable}=(SELECT id FROM `{table}` WHERE {where});")
            return Expr("@" + variable)
        self.count += 1

    def request(self, user, session, task, key, at, provider="MOCK_REPORT", failed=False):
        state = "FAILED" if failed else "SUCCEEDED"
        request = self.add("ai_requests", dict(user_id=user, session_id=session, task_type=task,
            operation_key=key, request_fingerprint="a" * 64, status=state,
            prompt_version=PREFIX, attempt_count=1, retryable=False,
            error_code="REPORT_SYNTHETIC_TIMEOUT" if failed else None, created_at=at, finished_at=at),
            dict(user_id=user, task_type=task, operation_key=key), "request")
        self.add("ai_attempts", dict(ai_request_id=request, attempt_no=1, provider=provider,
            model_name="offline-report-fixture", status=state, latency_ms=None,
            input_tokens=None, output_tokens=None, estimated_cost=None,
            error_code="REPORT_SYNTHETIC_TIMEOUT" if failed else None, started_at=at, finished_at=at),
            dict(ai_request_id=request, attempt_no=1))
        return request


def build(db, password_hash):
    s = Seed()
    owners = []
    for index, (email, role, status, name, level) in enumerate(ACCOUNTS):
        user = s.add("users", dict(email=email, password_hash=password_hash, role=role, status=status,
            created_at=s.at(14), updated_at=s.at(1)), dict(email=email), f"user{index}")
        owners.append(user)
        if name:
            s.add("learner_profiles", dict(user_id=user, display_name=f"{name} {MARKER}",
                selected_level=level, learning_goal="Tự tin giao tiếp trong các tình huống hằng ngày.",
                daily_goal_minutes=20, created_at=s.at(14), updated_at=s.at(1)), dict(user_id=user))
    learner, b1, admin, _ = owners
    lessons = db.rows("lessons", ["id", "title", "level", "scenario_id", "topic_id"], "status='ACTIVE'")
    scenarios = {row["id"]: row for row in db.rows("scenarios", ["id", "title", "learner_role", "ai_role",
        "communication_goal", "context_description", "ai_instruction"])}
    materials = db.rows("language_items", ["id", "kind", "expression", "meaning_vi", "example_en", "ipa", "part_of_speech"], "status='ACTIVE'")
    if len(lessons) < 4 or len(materials) < 8:
        raise ValueError("Expected migrated starter lessons and materials")
    for owner, level in ((learner, "A2"), (b1, "B1")):
        selected = [row for row in lessons if row["level"] == level]
        for number, lesson in enumerate(selected[:4]):
            s.add("lesson_bookmarks", dict(user_id=owner, lesson_id=lesson["id"],
                kind="FAVORITE" if number % 2 == 0 else "SAVE_FOR_LATER", created_at=s.at(number)),
                dict(user_id=owner, lesson_id=lesson["id"], kind="FAVORITE" if number % 2 == 0 else "SAVE_FOR_LATER"))
            s.add("user_topic_interests", dict(user_id=owner, topic_id=lesson["topic_id"], created_at=s.at(10)),
                dict(user_id=owner, topic_id=lesson["topic_id"]))
            if number < 2:
                s.add("lesson_completions", dict(user_id=owner, lesson_id=lesson["id"],
                    completed_at=s.at(number + 1), rule_version="report-fixture-v1"),
                    dict(user_id=owner, lesson_id=lesson["id"]))
        for n, material in enumerate(materials[:10]):
            card = s.add("review_items", dict(user_id=owner, source_language_item_id=material["id"],
                item_type="VOCABULARY" if material["kind"] == "WORD" else "PHRASE",
                **{k: material[k] for k in ("expression", "meaning_vi", "example_en", "ipa", "part_of_speech")},
                status="REMEMBERED" if n % 3 == 0 else "NEEDS_REVIEW", next_review_at=s.at(1) if n % 3 else s.at(-2),
                last_reviewed_at=s.at(2) if n % 3 == 0 else None, created_at=s.at(10), updated_at=s.at(2)),
                dict(user_id=owner, source_language_item_id=material["id"]), "card")
            if n % 3 == 0:
                s.add("review_attempts", dict(review_item_id=card, review_mode="FLASHCARD", result="REMEMBERED",
                    client_request_id=f"{PREFIX}-review-{n}", reviewed_at=s.at(2)),
                    dict(review_item_id=card, client_request_id=f"{PREFIX}-review-{n}"))
        schedule = s.add("practice_schedules", dict(user_id=owner, local_time="20:00:00",
            time_zone="Asia/Ho_Chi_Minh", enabled=True, email_reminder_enabled=False,
            created_at=s.at(10), updated_at=s.at(1)), dict(user_id=owner), "schedule")
        for day in (1, 3, 5, 7):
            s.add("practice_schedule_days", dict(schedule_id=schedule, day_of_week=day))
        plan = s.add("learning_plans", dict(user_id=owner, goal=f"Luyện giao tiếp mỗi ngày {MARKER}",
            focus_skill="CONVERSATION", start_date=s.today.isoformat(),
            end_date=(s.today + timedelta(days=6)).isoformat(), time_zone="Asia/Ho_Chi_Minh",
            status="ACTIVE", created_at=s.at(), updated_at=s.at()), dict(user_id=owner, goal=f"Luyện giao tiếp mỗi ngày {MARKER}"), "plan")
        for n, lesson in enumerate(selected[:3]):
            s.add("learning_plan_items", dict(plan_id=plan, due_date=(s.today + timedelta(days=n)).isoformat(),
                position=n+1, lesson_id=lesson["id"], source_title_snapshot=lesson["title"],
                reason_code="REPORT_FIXTURE", status="PLANNED"), dict(plan_id=plan, position=n+1))
        # Each heartbeat interval is at most 30 seconds, as required by the schema.
        for day in range(7):
            for n in range(24 + day * 2):
                event = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{PREFIX}/{owner}/{day}/{n}"))
                s.add("study_intervals", dict(user_id=owner, client_event_id=event, stream_id=str(uuid.uuid5(uuid.NAMESPACE_URL, f"{PREFIX}/{owner}/{day}")),
                    started_at=s.at(day, n+1), ended_at=(s.now-timedelta(days=day, minutes=n+1)+timedelta(seconds=25)).isoformat(" "),
                    activity_kind="LESSON"), dict(user_id=owner, client_event_id=event))
        s.add("user_badges", dict(user_id=owner, badge_code="FIRST_LESSON", earned_at=s.at(2)), dict(user_id=owner, badge_code="FIRST_LESSON"))

    conversations = [
        ("Hi! What is your name?", "My name is Minh Anh. I like learn English.",
         "Nice to meet you, Minh Anh. What do you enjoy doing after class?",
         "I enjoy reading books. What about you?", "I enjoy photography. Would you like to join our club?"),
        ("Good morning! How can I help you?", "I would like to ask about this lesson.",
         "Of course. What would you like to know?", "Could you explain the first example, please?",
         "Certainly. Let us look at the example together."),
    ]
    for n in range(6):
        owner = learner if n < 4 else b1
        lesson = [x for x in lessons if x["level"] == ("A2" if n < 4 else "B1")][n % 4]
        scenario = scenarios[lesson["scenario_id"]]
        at = s.at(n+1, 10)
        voice = n == 3
        snapshot = dict(title=scenario["title"] + " " + MARKER, learnerRole=scenario["learner_role"],
            aiRole=scenario["ai_role"], goal=scenario["communication_goal"], context=scenario["context_description"],
            instruction=scenario["ai_instruction"])
        session = s.add("practice_sessions", dict(user_id=owner, scenario_id=scenario["id"],
            client_request_id=f"{PREFIX}-session-{n}", request_fingerprint="b"*64, selected_level=lesson["level"],
            scenario_snapshot=snapshot, mode="VOICE" if voice else "TEXT", initial_mode="VOICE" if voice else "TEXT",
            status="ABANDONED" if n == 5 else "COMPLETED", started_at=at, ended_at=s.at(n+1), last_activity_at=s.at(n+1)),
            dict(user_id=owner, client_request_id=f"{PREFIX}-session-{n}"), "session")
        dialogs = {
            1: ("What do you usually do after class?", "I like learn English.", "That sounds useful. When do you study?", "I study in the evening.", "Do you study with a friend?"),
            2: ("When can we meet to work on our project?", "I can meet on Saturday. I like learn English.", "Saturday works for me. Shall we meet at the library?", "Yes. How about nine in the morning?", "Great. Let us bring our notes."),
            3: conversations[0],
            4: ("Hello. How can I help you today?", "I would like to exchange this shirt. I like learn English.", "Certainly. Do you have the receipt?", "Yes, here it is. Do you have a larger size?", "Yes, we have a large in blue."),
            5: ("Hello. Do you need directions?", "Where is the station? I like learn English.", "Go straight and turn left at the bank.", "Is it far from here?", "No, it is about a five-minute walk."),
            6: ("Good evening. How can I help you?", "I would like a room for two nights. I like learn English.", "Certainly. Would you like breakfast included?", "Yes, please. What time is check-out?", "Check-out is at eleven in the morning."),
            7: ("Welcome to the team. What do you enjoy doing?", "I like learn English.", "That is useful here. Would you like to see the office?", "Yes, please. Where is the meeting room?", "It is next to the kitchen."),
            8: ("Could you tell me about your interests?", "I like learn English and building websites.", "What project have you worked on?", "I built a small learning website with my team.", "What was your main responsibility?"),
        }
        lines = dialogs.get(scenario["id"], conversations[1])
        for turn_no in range(3):
            request = s.request(owner, session, "CHAT", f"{PREFIX}-chat-{n}-{turn_no}", at)
            turn = s.add("conversation_turns", dict(session_id=session, turn_no=turn_no,
                client_request_id=f"{PREFIX}-turn-{n}-{turn_no}", request_fingerprint="c"*64,
                kind="OPENING" if turn_no == 0 else "LEARNER_TEXT", status="SUCCEEDED", ai_request_id=request,
                created_at=at, completed_at=at), dict(session_id=session, turn_no=turn_no), "turn")
            if turn_no:
                s.add("messages", dict(session_id=session, turn_id=turn, sender="LEARNER", content=lines[turn_no*2-1], input_type="TEXT", created_at=at),
                    dict(turn_id=turn, sender="LEARNER"), "source_message" if turn_no == 1 else None)
            s.add("messages", dict(session_id=session, turn_id=turn, sender="ASSISTANT", content=lines[turn_no*2], input_type="GENERATED", created_at=at),
                dict(turn_id=turn, sender="ASSISTANT"))
        if n != 5:
            request = s.request(owner, session, "FEEDBACK", f"{PREFIX}-feedback-{n}", at)
            feedback = s.add("session_feedback", dict(session_id=session, ai_request_id=request, status="SUCCEEDED",
                summary=f"Bạn đã duy trì trao đổi và sử dụng cách hỏi lịch sự. {MARKER} Phản hồi do bộ seed biên soạn, không phải kết quả AI thật.",
                strengths=["Chủ động đặt câu hỏi", "Sử dụng please phù hợp"], goal_assessment="Đã thực hành trao đổi thông tin cơ bản.",
                next_practice="Ôn cấu trúc like + V-ing và thử diễn đạt câu trả lời dài hơn.",
                created_at=at, updated_at=at, generated_at=at), dict(session_id=session), "feedback")
            s.add("feedback_items", dict(feedback_id=feedback, session_id=session, source_message_id=Expr("@source_message"),
                item_type="ERROR", category="GRAMMAR", rule_code="LIKE_GERUND", original_text="I like learn English.",
                suggested_text="I like learning English.", explanation_vi="Sau like có thể dùng động từ thêm -ing để nói về sở thích.", sort_order=1),
                dict(feedback_id=feedback, sort_order=1))
            s.add("feedback_suggestions", dict(feedback_id=feedback, item_type="PHRASE", expression="Could you help me?",
                meaning_vi="Bạn có thể giúp tôi không?", example_en="Could you help me find the station?", sort_order=1),
                dict(feedback_id=feedback, sort_order=1))

    for n, drill in enumerate(db.rows("pronunciation_drills", ["id", "reference_text", "mode"], "status='ACTIVE'")[:3]):
        at = s.at(n+1)
        request = s.request(learner, None, "PRONUNCIATION", f"{PREFIX}-pronunciation-{n}", at)
        words = [dict(word=w, accuracy=85, errorCode="None", startMs=i*350, endMs=(i+1)*350, phonemes=[])
                 for i, w in enumerate(drill["reference_text"].split())]
        s.add("pronunciation_attempts", dict(user_id=learner, drill_id=drill["id"], ai_request_id=request,
            client_request_id=f"{PREFIX}-pronunciation-{n}", mode="SCRIPTED", drill_mode=drill["mode"], status="SUCCEEDED",
            reference_text_snapshot=drill["reference_text"], recognized_text=drill["reference_text"],
            overall_score=82+n*3, accuracy=85+n*2, fluency=78+n*3, completeness=90,
            detail_json=words, provider="MOCK_REPORT", locale="en-US", assessment_version=PREFIX,
            audio_deleted_at=at, created_at=at, scored_at=at), dict(user_id=learner, client_request_id=f"{PREFIX}-pronunciation-{n}"))

    for n, exercise in enumerate(db.rows("listening_exercises", ["id", "questions_json"], "status='ACTIVE'")[:4]):
        questions = exercise["questions_json"]
        if isinstance(questions, str):
            questions = json.loads(questions)
        grades = [dict(questionCode=q["code"], answerValue=q["accepted"] if q["type"] == "REORDER" else q["accepted"][0],
                       pointsAwarded=1, accepted=q["accepted"], explanationVi=q["explanationVi"]) for q in questions]
        s.add("listening_attempts", dict(user_id=learner, exercise_id=exercise["id"], client_request_id=f"{PREFIX}-listening-{n}",
            status="SUBMITTED", score=len(questions), max_score=len(questions), answers_json=grades,
            started_at=s.at(n+1, 5), submitted_at=s.at(n+1), grading_version=2),
            dict(user_id=learner, client_request_id=f"{PREFIX}-listening-{n}"))

    for n, (title, kind, status) in enumerate((
        ("Không nghe được câu mẫu trên điện thoại", "TECHNICAL", "OPEN"),
        ("Đề xuất bổ sung chủ đề du lịch", "FEEDBACK", "IN_REVIEW"),
        ("Góp ý cách giải thích bài học", "CONTENT_REPORT", "RESOLVED"),
        ("Đã khắc phục quyền sử dụng micro", "TECHNICAL", "CLOSED"))):
        key = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{PREFIX}/ticket/{n}"))
        ticket = s.add("support_tickets", dict(user_id=learner, kind=kind, title=f"{title} {MARKER}", status=status,
            assigned_admin_id=None if n == 0 else admin, lesson_id=lessons[0]["id"] if n == 2 else None,
            reason_code="OTHER" if n == 2 else None, redacted_excerpt="Nội dung học liệu minh họa cần làm rõ." if n == 2 else None,
            created_at=s.at(4), updated_at=s.at(n), closed_at=s.at(n) if n == 3 else None,
            client_request_id=key, request_fingerprint="d"*64), dict(user_id=learner, client_request_id=key), "ticket")
        for role, author, body in (("LEARNER", learner, "Em muốn được hướng dẫn thêm về nội dung này."),
                                   ("ADMIN", admin, "Cảm ơn bạn đã phản hồi. Bộ phận hỗ trợ đã tiếp nhận và hướng dẫn kiểm tra.")):
            if role == "ADMIN" and n == 0:
                continue
            message_key = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{PREFIX}/ticket/{n}/{role}"))
            s.add("support_ticket_messages", dict(ticket_id=ticket, author_id=author, author_role=role,
                body=f"{body} {MARKER}", client_request_id=message_key, created_at=s.at(3)),
                dict(ticket_id=ticket, author_id=author, client_request_id=message_key))
        if n:
            s.add("notifications", dict(user_id=learner, support_ticket_id=ticket, kind="SUPPORT", dedupe_key=f"{PREFIX}-support-{n}",
                title=f"Phiếu hỗ trợ có phản hồi {MARKER}", body=title, created_at=s.at(n), read_at=s.at(n) if n == 3 else None),
                dict(user_id=learner, dedupe_key=f"{PREFIX}-support-{n}"))
            s.add("admin_audit_logs", dict(actor_user_id=admin, action="SUPPORT_REPLIED", target_type="SUPPORT_TICKET",
                target_id=ticket, safe_metadata=dict(fixture=PREFIX), created_at=s.at(n)),
                dict(actor_user_id=admin, action="SUPPORT_REPLIED", target_type="SUPPORT_TICKET", target_id=ticket))
    for n, status in enumerate(("PUBLISHED", "DRAFT", "ARCHIVED")):
        key = str(uuid.uuid5(uuid.NAMESPACE_URL, f"{PREFIX}/announcement/{n}"))
        announcement = s.add("announcements", dict(created_by=admin, title=f"Kế hoạch luyện tập tuần mới {MARKER} ({status})",
            body="Dành 15–20 phút mỗi ngày để học bài, ôn thẻ và thực hành một tình huống giao tiếp. Nội dung minh họa báo cáo.",
            status=status, audience_role="LEARNER", audience_level=None, created_at=s.at(2),
            published_at=s.at(1) if status != "DRAFT" else None, client_request_id=key, request_fingerprint="e"*64),
            dict(created_by=admin, client_request_id=key), "announcement")
        if status == "PUBLISHED":
            for owner in (learner, b1):
                s.add("notifications", dict(user_id=owner, announcement_id=announcement, kind="ANNOUNCEMENT",
                    dedupe_key=f"{PREFIX}-announcement-{n}", title=f"Kế hoạch luyện tập tuần mới {MARKER}",
                    body="Hãy chọn một bài phù hợp và bắt đầu luyện tập hôm nay.", created_at=s.at(1)),
                    dict(user_id=owner, dedupe_key=f"{PREFIX}-announcement-{n}"))
            s.add("admin_audit_logs", dict(actor_user_id=admin, action="ANNOUNCEMENT_PUBLISHED", target_type="ANNOUNCEMENT",
                target_id=announcement, safe_metadata=dict(fixture=PREFIX), created_at=s.at(1)),
                dict(actor_user_id=admin, action="ANNOUNCEMENT_PUBLISHED", target_type="ANNOUNCEMENT", target_id=announcement))
    s.sql.append("COMMIT;")
    return s


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, help="Must match the local JDBC URL")
    parser.add_argument("--apply", action="store_true", help="Insert additive report fixtures")
    args = parser.parse_args()
    config = env_file()
    db = Database(config, args.database)
    version = db.run("SELECT version FROM flyway_schema_history WHERE success=1 ORDER BY installed_rank DESC LIMIT 1;")
    if version != "33":
        raise ValueError("This fixture targets schema V33; inspect newer migrations before adapting")
    if db.run("SELECT COUNT(*) FROM users WHERE email LIKE 'report.%@example.invalid';") != "0":
        # Never claim an arbitrary account in the reserved namespace or change its access.
        for email, role, status, name, _ in ACCOUNTS:
            existing = db.rows("users", ["role", "status"], "email=" + literal(email))
            if existing and (existing[0]["role"] != role or existing[0]["status"] != status):
                raise ValueError("Report account changed after seeding; refusing to overwrite")
            if existing and name and not db.rows("learner_profiles", ["user_id"],
                    "user_id=(SELECT id FROM users WHERE email=" + literal(email) + ") AND display_name LIKE " + literal("%" + MARKER)):
                raise ValueError("Reserved report account exists without the fixture marker")
    password_hash = "not-used-in-preview"
    if args.apply:
        password = os.environ.get("REPORT_SEED_PASSWORD", "")
        if not 12 <= len(password) <= 64 or "\n" in password or "\r" in password:
            raise ValueError("Set REPORT_SEED_PASSWORD to 12–64 characters; it is never printed or stored in Git")
        crypto = sorted((ROOT / ".runtime/m2/org/springframework/security/spring-security-crypto").glob("*/*.jar"))
        logging = sorted((ROOT / ".runtime/m2/commons-logging/commons-logging").glob("*/*.jar"))
        if not crypto or not logging:
            raise ValueError("Build backend first to make the existing Spring Security dependency available")
        result = subprocess.run(["java", "--class-path", os.pathsep.join(map(str, (crypto[-1], logging[-1]))),
            str(Path(__file__).with_name("ReportPassword.java"))], input=password+"\n", capture_output=True, encoding="utf-8")
        if result.returncode or not re.fullmatch(r"[0-9a-f]{96}", result.stdout.strip()):
            raise RuntimeError("Could not generate the PBKDF2 hash used by SecurityConfig")
        password_hash = result.stdout.strip()
    seed = build(db, password_hash)
    if args.apply:
        db.run("\n".join(seed.sql))
        print("PASS: additive report fixture committed; no provider calls, SMTP or schema changes.")
    else:
        print("PREVIEW: local schema V33 verified; no data written. Use --apply with REPORT_SEED_PASSWORD.")
    print("Accounts: " + ", ".join(a[0] for a in ACCOUNTS))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, KeyError, OSError) as error:
        # Suppress traceback locals and credentials. Errors never dump generated SQL.
        print("Report seed failed. Check local DB configuration, schema V33 and seed prerequisites.", file=sys.stderr)
        if isinstance(error, (ValueError, RuntimeError)):
            print(str(error), file=sys.stderr)
        sys.exit(1)
