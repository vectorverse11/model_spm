"""Passwords (bcrypt), login tokens (JWT) and one-time codes for password reset."""
import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from . import config
from .db import get_db
from .models import User

_DEV_SECRET = secrets.token_urlsafe(48)          # used only when JWT_SECRET is not set


def _secret() -> str:
    return config.JWT_SECRET or _DEV_SECRET


def normalise_email(email: str) -> str:
    return (email or "").strip().lower()


def is_company_email(email: str) -> bool:
    dom = re.escape(config.ALLOWED_EMAIL_DOMAIN)
    return re.fullmatch(rf"[a-z0-9._%+\-]+@{dom}", normalise_email(email)) is not None


def password_problem(pw: str):
    """None if the password is acceptable, otherwise the reason."""
    if len(pw or "") < 8:
        return "Password must be at least 8 characters."
    if len(pw.encode("utf-8")) > 72:
        return "Password must be at most 72 bytes."
    if not re.search(r"[A-Za-z]", pw) or not re.search(r"\d", pw):
        return "Password must contain at least one letter and one number."
    return None


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode("utf-8"), hashed.encode())
    except ValueError:
        return False


def make_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user.id), "iat": now, "exp": now + timedelta(hours=config.JWT_HOURS)}
    return jwt.encode(payload, _secret(), algorithm="HS256")


def new_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def otp_hash(user_id: int, code: str) -> str:
    return hmac.new(_secret().encode(), f"{user_id}:{code}".encode(), hashlib.sha256).hexdigest()


_bearer = HTTPBearer(auto_error=False)


def current_user(cred: HTTPAuthorizationCredentials = Depends(_bearer),
                 db: Session = Depends(get_db)) -> User:
    if cred is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please log in.")
    try:
        data = jwt.decode(cred.credentials, _secret(), algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired — please log in again.")
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please log in.")
    user = db.get(User, int(data["sub"]))
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account not found or disabled.")
    return user
