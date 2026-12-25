"""Staff accounts managed by the administrator (no open sign-up)."""
from vmtm import config


def _login(client, email, pw):
    return client.post("/auth/login", json={"email": email, "password": pw})


def _set_password(client, email, code, pw):
    return client.post("/auth/reset", json={"email": email, "otp": code, "new_password": pw})


def test_add_staff_without_email_setup(client, auth, monkeypatch):
    monkeypatch.setattr(config, "SMTP_HOST", "")
    monkeypatch.setattr(config, "DEV_MAIL_ECHO", False)
    r = client.post("/admin/users", json={"full_name": " P.  Patil ", "email": "P.Patil@7frames.co.in"},
                    headers=auth)
    assert r.status_code == 200, r.text
    j = r.json()
    # no e-mail set up: the administrator gets the code to pass on in person
    assert len(j["code"]) == 6 and "in person" in j["message"]
    u = j["user"]
    assert (u["full_name"], u["email"], u["is_admin"], u["is_active"], u["password_set"]) == \
        ("P. Patil", "p.patil@7frames.co.in", False, True, False)
    assert _login(client, "p.patil@7frames.co.in", "anything1").status_code == 401
    assert _set_password(client, "p.patil@7frames.co.in", j["code"], "Patil1234").status_code == 200
    s = _login(client, "p.patil@7frames.co.in", "Patil1234")
    assert s.status_code == 200 and s.json()["user"]["is_admin"] is False
    rows = {x["email"]: x for x in client.get("/admin/users", headers=auth).json()["users"]}
    assert rows["p.patil@7frames.co.in"]["password_set"] is True

    assert client.post("/admin/users", json={"full_name": "Dup", "email": "p.patil@7frames.co.in"},
                       headers=auth).status_code == 409
    assert client.post("/admin/users", json={"full_name": "Out", "email": "x@gmail.com"},
                       headers=auth).status_code == 422
    assert client.post("/admin/users", json={"full_name": " ", "email": "y@7frames.co.in"},
                       headers=auth).status_code == 422


def test_staff_cannot_manage_staff(client, auth):
    tok = _login(client, "p.patil@7frames.co.in", "Patil1234").json()["token"]
    h = {"Authorization": f"Bearer {tok}"}
    assert client.get("/admin/users", headers=h).status_code == 403
    assert client.post("/admin/users", json={"full_name": "Z", "email": "z@7frames.co.in"},
                       headers=h).status_code == 403
    assert client.get("/admin/users").status_code == 401


def test_disable_and_enable(client, auth):
    tok = _login(client, "p.patil@7frames.co.in", "Patil1234").json()["token"]
    h = {"Authorization": f"Bearer {tok}"}
    uid = next(x["id"] for x in client.get("/admin/users", headers=auth).json()["users"]
               if x["email"] == "p.patil@7frames.co.in")
    r = client.patch(f"/admin/users/{uid}", json={"is_active": False}, headers=auth)
    assert r.status_code == 200 and r.json()["user"]["is_active"] is False
    assert client.get("/auth/me", headers=h).status_code == 401           # open session ends
    assert _login(client, "p.patil@7frames.co.in", "Patil1234").status_code == 403
    assert client.post(f"/admin/users/{uid}/invite", headers=auth).status_code == 409
    assert client.patch(f"/admin/users/{uid}", json={"is_active": True}, headers=auth).status_code == 200
    assert _login(client, "p.patil@7frames.co.in", "Patil1234").status_code == 200


def test_admin_rules(client, auth):
    rows = client.get("/admin/users", headers=auth).json()["users"]
    me = next(x for x in rows if x["email"] == "a.sharma@7frames.co.in")
    other = next(x for x in rows if x["email"] == "p.patil@7frames.co.in")
    # cannot lock yourself out, and there must always be an active administrator
    assert client.patch(f"/admin/users/{me['id']}", json={"is_active": False},
                        headers=auth).status_code == 409
    assert client.patch(f"/admin/users/{me['id']}", json={"is_admin": False},
                        headers=auth).status_code == 409
    # a second administrator
    r = client.patch(f"/admin/users/{other['id']}", json={"is_admin": True, "full_name": "Priya Patil"},
                     headers=auth)
    assert r.status_code == 200 and r.json()["user"]["is_admin"] is True
    assert r.json()["user"]["full_name"] == "Priya Patil"
    tok = _login(client, "p.patil@7frames.co.in", "Patil1234").json()["token"]
    assert client.get("/admin/users", headers={"Authorization": f"Bearer {tok}"}).status_code == 200
    assert client.patch(f"/admin/users/{other['id']}", json={"is_admin": False},
                        headers=auth).status_code == 200
    assert client.patch("/admin/users/99999", json={"is_active": False}, headers=auth).status_code == 404


def test_unlock_and_resend(client, auth, outbox, monkeypatch):
    for _ in range(config.LOGIN_MAX_ATTEMPTS):
        _login(client, "p.patil@7frames.co.in", "Wrong1234")
    rows = {x["email"]: x for x in client.get("/admin/users", headers=auth).json()["users"]}
    uid = rows["p.patil@7frames.co.in"]["id"]
    assert rows["p.patil@7frames.co.in"]["locked"] is True
    assert _login(client, "p.patil@7frames.co.in", "Patil1234").status_code == 429
    assert client.post(f"/admin/users/{uid}/unlock", headers=auth).json()["user"]["locked"] is False
    assert _login(client, "p.patil@7frames.co.in", "Patil1234").status_code == 200
    # a new code by e-mail (e-mail set up)
    monkeypatch.setattr(config, "SMTP_HOST", "smtp.test")
    r = client.post(f"/admin/users/{uid}/invite", headers=auth)
    assert r.status_code == 200 and "code" not in r.json() and outbox[-1][2] == "invite"
    assert _set_password(client, "p.patil@7frames.co.in", outbox[-1][1], "Newer1234").status_code == 200
    assert _login(client, "p.patil@7frames.co.in", "Newer1234").status_code == 200


def test_web_app_headers(client):
    r = client.get("/health")
    assert r.headers["x-frame-options"] == "DENY" and r.headers["x-content-type-options"] == "nosniff"
    assert client.get("/auth/setup").headers["cache-control"] == "no-store"
