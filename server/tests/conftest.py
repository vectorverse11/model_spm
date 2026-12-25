import os
import sys
import tempfile
from pathlib import Path

_DB = Path(tempfile.mkdtemp()) / "test.db"
# VMTM_TEST_DATABASE_URL runs the same tests against PostgreSQL (empty database)
os.environ["DATABASE_URL"] = os.environ.get("VMTM_TEST_DATABASE_URL") or f"sqlite:///{_DB}"
os.environ["JWT_SECRET"] = "test-secret-" + "x" * 40
os.environ["OTP_RESEND_SECONDS"] = "60"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))       # server/
sys.path.append(str(Path(__file__).resolve().parents[2]))           # repository root (engines)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


@pytest.fixture(scope="session")
def client():
    from vmtm.main import app
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def outbox():
    """Captures the code e-mails (to, code, kind) instead of sending them."""
    from vmtm import mailer
    box = []
    mailer.sender = lambda to, code, kind="reset": box.append((to, code, kind))
    return box


@pytest.fixture(scope="session")
def auth(client):
    r = client.post("/auth/signup", json={"full_name": "A. Sharma", "email": "a.sharma@7frames.co.in",
                                          "password": "Strong123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}
