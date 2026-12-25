"""
Settings, read from environment variables (see deploy/.env.example).

Every secret (database password, JWT secret, SMTP password) comes from the
environment, never from the code.
"""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]            # repository root (engines live here)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def _bool(name: str, default: bool) -> bool:
    v = os.environ.get(name)
    return default if v is None else v.strip().lower() in ("1", "true", "yes", "on")


def _version() -> str:
    env = os.environ.get("APP_VERSION")
    if env:
        return env.strip()
    f = ROOT / "VERSION"
    return f.read_text().strip() if f.exists() else "0.0.0"


APP_VERSION = _version()
APP_NAME = "VMTM — Virtual Material Testing Machine"

DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{ROOT / 'vmtm_dev.db'}")

JWT_SECRET = os.environ.get("JWT_SECRET", "")
JWT_HOURS = float(os.environ.get("JWT_HOURS", "12"))

ALLOWED_EMAIL_DOMAIN = os.environ.get("ALLOWED_EMAIL_DOMAIN", "7frames.co.in").lower()

# OTP for password reset
OTP_MINUTES = int(os.environ.get("OTP_MINUTES", "10"))
OTP_MAX_ATTEMPTS = int(os.environ.get("OTP_MAX_ATTEMPTS", "5"))
OTP_RESEND_SECONDS = int(os.environ.get("OTP_RESEND_SECONDS", "60"))
# Invitation code e-mailed when the administrator adds a staff member (sets the first password)
INVITE_HOURS = int(os.environ.get("INVITE_HOURS", "72"))
# Lock an account for LOGIN_LOCK_MINUTES after LOGIN_MAX_ATTEMPTS wrong passwords in a row
LOGIN_MAX_ATTEMPTS = int(os.environ.get("LOGIN_MAX_ATTEMPTS", "5"))
LOGIN_LOCK_MINUTES = int(os.environ.get("LOGIN_LOCK_MINUTES", "15"))

# SMTP (company mailbox that sends the OTP e-mails)
SMTP_HOST = os.environ.get("SMTP_HOST", "")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
SMTP_FROM = os.environ.get("SMTP_FROM", SMTP_USER)
SMTP_SECURITY = os.environ.get("SMTP_SECURITY", "starttls").lower()   # starttls | ssl | none
# Development only: print the OTP in the server log when SMTP is not configured.
DEV_MAIL_ECHO = _bool("DEV_MAIL_ECHO", False)

TIMEZONE = os.environ.get("APP_TIMEZONE", "Asia/Kolkata")
CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]


def check_production_settings() -> list:
    """Problems that must be fixed before real use (shown in the log at start-up)."""
    problems = []
    if len(JWT_SECRET) < 32:
        problems.append("JWT_SECRET is missing or shorter than 32 characters.")
    if not SMTP_HOST and not DEV_MAIL_ECHO:
        problems.append("SMTP_HOST is not set — no e-mails are sent; the administrator gives staff "
                        "their codes from the Staff page.")
    return problems
