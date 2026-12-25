from datetime import timedelta

from vmtm import config


def test_health(client):
    r = client.get("/health")
    assert r.json()["status"] == "ok" and r.json()["version"] == config.APP_VERSION


def test_signup_closed_after_first_account(client, auth):
    """Staff-only: the first account (the administrator) is the only one created by sign-up."""
    assert client.get("/auth/setup").json()["needs_admin"] is False
    r = client.post("/auth/signup", json={"full_name": "X", "email": "x@7frames.co.in",
                                          "password": "Strong123"})
    assert r.status_code == 403 and "administrator" in r.json()["detail"]
    me = client.get("/auth/me", headers=auth).json()
    assert me["is_admin"] is True and me["full_name"] == "A. Sharma"


def test_login_lockout(client, auth):
    email = "a.sharma@7frames.co.in"
    for i in range(config.LOGIN_MAX_ATTEMPTS - 1):
        assert client.post("/auth/login", json={"email": email, "password": "Wrong1234"}).status_code == 401
    # a correct password before the limit clears the count
    assert client.post("/auth/login", json={"email": email, "password": "Strong123"}).status_code == 200
    for i in range(config.LOGIN_MAX_ATTEMPTS):
        r = client.post("/auth/login", json={"email": email, "password": "Wrong1234"})
    assert r.status_code == 429 and "locked" in r.json()["detail"]
    r = client.post("/auth/login", json={"email": email, "password": "Strong123"})
    assert r.status_code == 429 and "Try again" in r.json()["detail"]      # right password still refused
    # the lock ends after LOGIN_LOCK_MINUTES
    from vmtm.db import SessionLocal
    from vmtm.models import User
    with SessionLocal() as db:
        u = db.query(User).filter_by(email=email).one()
        u.locked_until = u.locked_until - timedelta(minutes=config.LOGIN_LOCK_MINUTES + 1)
        db.commit()
    assert client.post("/auth/login", json={"email": email, "password": "Strong123"}).status_code == 200


def test_login_and_me(client, auth):
    assert client.post("/auth/login", json={"email": "a.sharma@7frames.co.in",
                                            "password": "wrong123"}).status_code == 401
    r = client.post("/auth/login", json={"email": "A.Sharma@7frames.co.in", "password": "Strong123"})
    assert r.status_code == 200
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {r.json()['token']}"})
    assert me.json()["full_name"] == "A. Sharma"
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401
    assert client.get("/catalog").status_code == 401


def _expire_cooldown():
    from vmtm.db import SessionLocal
    from vmtm.models import PasswordReset
    with SessionLocal() as db:
        for pr in db.query(PasswordReset).all():
            pr.created_at = pr.created_at - timedelta(seconds=120)
        db.commit()


def test_forgot_and_reset(client, outbox, auth, monkeypatch):
    monkeypatch.setattr(config, "SMTP_HOST", "smtp.test")
    r = client.post("/admin/users", json={"full_name": "R. Rao", "email": "r.rao@7frames.co.in"},
                    headers=auth)
    assert r.status_code == 200 and "code" not in r.json()            # sent by e-mail, not shown
    to, invite, kind = outbox[-1]
    assert (to, kind) == ("r.rao@7frames.co.in", "invite")
    assert client.post("/auth/login", json={"email": to, "password": "First1234"}).status_code == 401
    assert client.post("/auth/reset", json={"email": to, "otp": invite,
                                            "new_password": "First1234"}).status_code == 200
    outbox.clear()
    _expire_cooldown()
    unknown = client.post("/auth/forgot", json={"email": "nobody@7frames.co.in"})
    known = client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"})
    assert unknown.status_code == known.status_code == 200
    assert unknown.json() == known.json()                       # does not reveal accounts
    assert len(outbox) == 1 and outbox[-1][0] == "r.rao@7frames.co.in" and outbox[-1][2] == "reset"
    code = outbox[-1][1]
    assert len(code) == 6 and code.isdigit()
    assert client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"}).status_code == 429

    wrong = "000000" if code != "000000" else "111111"
    r = client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": wrong,
                                         "new_password": "Second123"})
    assert r.status_code == 400 and "4 attempt" in r.json()["detail"]
    weak = client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": code,
                                            "new_password": "weak"})
    assert weak.status_code == 422
    ok = client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": code,
                                          "new_password": "Second123"})
    assert ok.status_code == 200
    again = client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": code,
                                             "new_password": "Third1234"})
    assert again.status_code == 400                             # code used once only
    assert client.post("/auth/login", json={"email": "r.rao@7frames.co.in",
                                            "password": "Second123"}).status_code == 200
    assert client.post("/auth/login", json={"email": "r.rao@7frames.co.in",
                                            "password": "First1234"}).status_code == 401


def test_otp_locks_after_max_attempts(client, outbox):
    _expire_cooldown()
    client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"})
    code = outbox[-1][1]
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(config.OTP_MAX_ATTEMPTS):
        client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": wrong,
                                         "new_password": "Fourth123"})
    r = client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": code,
                                         "new_password": "Fourth123"})
    assert r.status_code == 400                                 # right code no longer accepted


def test_new_code_replaces_old(client, outbox):
    _expire_cooldown()
    client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"})
    first = outbox[-1][1]
    _expire_cooldown()
    client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"})
    second = outbox[-1][1]
    if first != second:
        assert client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": first,
                                                "new_password": "Fifth1234"}).status_code == 400
    assert client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": second,
                                            "new_password": "Fifth1234"}).status_code == 200


def test_expired_code(client, outbox):
    _expire_cooldown()
    client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"})
    code = outbox[-1][1]
    from vmtm.db import SessionLocal
    from vmtm.models import PasswordReset
    with SessionLocal() as db:
        for pr in db.query(PasswordReset).all():
            pr.expires_at = pr.expires_at - timedelta(minutes=config.OTP_MINUTES + 1)
        db.commit()
    assert client.post("/auth/reset", json={"email": "r.rao@7frames.co.in", "otp": code,
                                            "new_password": "Sixth1234"}).status_code == 400
