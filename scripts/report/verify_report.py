"""Read seeded records through local APIs; never invoke a provider or send email."""
import argparse
import http.cookiejar
import json
import sys
import urllib.error
import urllib.request
from seed_report import ACCOUNTS, Database, ROOT, env_file, literal


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8080/api/v1/")
    args = parser.parse_args()
    from urllib.parse import urlparse
    url = urlparse(args.base_url)
    if url.scheme != "http" or url.hostname not in ("127.0.0.1", "localhost"):
        raise ValueError("Only local HTTP verification is supported")
    config = json.loads((ROOT / ".runtime/report-seed/accounts.json").read_text(encoding="utf-8-sig"))
    base = args.base_url.rstrip("/") + "/"
    db = Database(env_file(), config["database"])
    checks = 0
    for email, role, status, _, _ in ACCOUNTS:
        if status != "ACTIVE":
            continue
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

        def request(path, body=None):
            nonlocal checks
            headers = {}
            if body is not None:
                csrf = request("auth/csrf")
                headers = {"Content-Type": "application/json", csrf["headerName"]: csrf["token"]}
            req = urllib.request.Request(base + path, data=None if body is None else json.dumps(body).encode(), headers=headers)
            with opener.open(req, timeout=15) as response:
                payload = response.read()
                checks += 1
                return json.loads(payload) if payload else None

        account = request("auth/login", dict(email=email, password=config["password"]))
        assert account["role"] == role
        if role == "LEARNER":
            for endpoint in ("profile/me", "learning/history", "learning/notebook", "learning/plans",
                             "learning/progress", "learning/progress/notifications", "listening/attempts",
                             "pronunciation/attempts", "support/tickets"):
                request(endpoint)
            owner = "user_id=(SELECT id FROM users WHERE email=" + literal(email) + ")"
            for session in db.rows("practice_sessions", ["id"], owner + " AND client_request_id LIKE 'report-v1-%'"):
                request("practice-sessions/" + str(session["id"]))
                if db.rows("session_feedback", ["id"], "session_id=" + str(session["id"])):
                    result = request("practice-sessions/" + str(session["id"]) + "/feedback")
                    assert result["status"] == "SUCCEEDED"
            for attempt in db.rows("listening_attempts", ["id", "max_score"], owner + " AND client_request_id LIKE 'report-v1-%'"):
                result = request("listening/attempts/" + str(attempt["id"]))
                assert len(result["result"]["details"]) == attempt["max_score"]
            for attempt in db.rows("pronunciation_attempts", ["id"], owner + " AND client_request_id LIKE 'report-v1-%'"):
                result = request("pronunciation/attempts/" + str(attempt["id"]))
                assert result["status"] == "SUCCEEDED" and result["words"]
            for ticket in db.rows("support_tickets", ["id"], owner):
                request("support/tickets/" + str(ticket["id"]))
                request("support/tickets/" + str(ticket["id"]) + "/messages")
            try:
                request("admin/users")
                raise AssertionError("Learner must not access admin API")
            except urllib.error.HTTPError as error:
                assert error.code == 403
        else:
            for endpoint in ("admin/overview", "admin/users", "admin/announcements", "admin/support/tickets",
                             "admin/audit?page=0", "admin/ai-attempts?page=0"):
                request(endpoint)
        request("auth/logout", {})
    assert db.run("SELECT COUNT(*) FROM ai_requests WHERE prompt_version='report-v1' AND status IN ('PENDING','RUNNING','UNKNOWN');") == "0"
    assert db.run("SELECT COUNT(*) FROM practice_schedules p JOIN users u ON u.id=p.user_id WHERE u.email LIKE 'report.%@example.invalid' AND p.email_reminder_enabled=1;") == "0"
    print(f"PASS: {checks} successful local API reads/auth operations, learner admin access rejected; no pending AI/email reminders.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        # Never dump request bodies, session cookies or credentials.
        print("Verification failed: " + type(error).__name__ +
              (" HTTP " + str(error.code) if isinstance(error, urllib.error.HTTPError) else ""), file=sys.stderr)
        sys.exit(1)
