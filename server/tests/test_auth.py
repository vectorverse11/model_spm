from datetime import timedelta

from vmtm import config


def test_health(client):
    r = client.get("/health")
    assert r.json()["status"] == "ok" and r.json()["version"] == config.APP_VERSION


def test_signup_rules(client, auth):
    bad = client.post("/auth/signup", json={"full_name": "X", "email": "x@gmail.com",
                                            "password": "Strong123"})
    assert bad.status_code == 422 and "@7frames.co.in" in bad.json()["detail"]
    look_alike = client.post("/auth/signup", json={"full_name": "X",
                                                   "email": "x@7frames.co.in.evil.com",
                                                   "password": "Strong123"})
    assert look_alike.status_code == 422
    weak = client.post("/auth/signup", json={"full_name": "X", "email": "x@7frames.co.in",
                                             "password": "short"})
    assert weak.status_code == 422
    no_digit = client.post("/auth/signup", json={"full_name": "X", "email": "x@7frames.co.in",
                                                 "password": "lettersonly"})
    assert no_digit.status_code == 422
    dup = client.post("/auth/signup", json={"full_name": "A", "email": " A.Sharma@7FRAMES.co.in ",
                                            "password": "Strong123"})
    assert dup.status_code == 409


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


def test_forgot_and_reset(client, outbox):
    client.post("/auth/signup", json={"full_name": "R. Rao", "email": "r.rao@7frames.co.in",
                                      "password": "First1234"})
    unknown = client.post("/auth/forgot", json={"email": "nobody@7frames.co.in"})
    known = client.post("/auth/forgot", json={"email": "r.rao@7frames.co.in"})
    assert unknown.status_code == known.status_code == 200
    assert unknown.json() == known.json()                       # does not reveal accounts
    assert len(outbox) == 1 and outbox[-1][0] == "r.rao@7frames.co.in"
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
