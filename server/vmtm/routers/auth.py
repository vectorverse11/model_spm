"""Log in, password reset by e-mailed code, and the one-time set-up of the administrator.

Accounts are staff-only: there is no open sign-up. On a new installation the first person creates
the administrator account (POST /auth/signup works only while there are no accounts); after that
the administrator adds staff on the Staff page (routers/admin.py) and each new member sets a
password with the code e-mailed to them."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import config, mailer
from ..db import get_db
from ..models import PasswordReset, User
from ..security import (current_user, hash_password, is_company_email, make_token, new_otp,
                        normalise_email, otp_hash, password_problem, verify_password)

router = APIRouter(prefix="/auth", tags=["auth"])

GENERIC_RESET_MSG = ("If an account exists for this e-mail, a 6-digit code has been sent to it. "
                     f"It is valid for {config.OTP_MINUTES} minutes.")


class SignupIn(BaseModel):
    full_name: str
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str


class ForgotIn(BaseModel):
    email: str


class ResetIn(BaseModel):
    email: str
    otp: str
    new_password: str


def _user_out(u: User) -> dict:
    return {"id": u.id, "email": u.email, "full_name": u.full_name, "is_admin": bool(u.is_admin)}


def _no_accounts(db: Session) -> bool:
    return (db.scalar(select(func.count()).select_from(User)) or 0) == 0


@router.get("/setup")
def setup(db: Session = Depends(get_db)):
    """needs_admin: true only on a new installation (no accounts yet)."""
    return {"needs_admin": _no_accounts(db), "email_domain": config.ALLOWED_EMAIL_DOMAIN}


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)      # SQLite drops tzinfo


@router.post("/signup")
def signup(body: SignupIn, db: Session = Depends(get_db)):
    """Only on a new installation: creates the first account, the administrator."""
    if not _no_accounts(db):
        raise HTTPException(403, "Sign-up is closed. Ask your VMTM administrator to add you; "
                                 "you will receive an e-mail with a code to set your password.")
    email = normalise_email(body.email)
    name = " ".join(body.full_name.split())
    if not name:
        raise HTTPException(422, "Enter your full name.")
    if not is_company_email(email):
        raise HTTPException(422, f"Use your company e-mail address ending in "
                                 f"@{config.ALLOWED_EMAIL_DOMAIN}.")
    problem = password_problem(body.password)
    if problem:
        raise HTTPException(422, problem)
    user = User(email=email, full_name=name, password_hash=hash_password(body.password),
                is_admin=True)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:                                # same e-mail signed up at the same moment
        db.rollback()
        raise HTTPException(409, "An account with this e-mail already exists. Log in instead.")
    return {"token": make_token(user), "user": _user_out(user)}


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    email = normalise_email(body.email)
    user = db.scalar(select(User).where(User.email == email))
    wrong = HTTPException(401, "E-mail or password is incorrect.")
    if user is None:
        raise wrong
    now = datetime.now(timezone.utc)
    if user.locked_until and _aware(user.locked_until) > now:
        mins = max(1, round((_aware(user.locked_until) - now).total_seconds() / 60))
        raise HTTPException(429, f"Too many wrong passwords. Try again in {mins} minute(s), "
                                 "or set a new password with \"Set or reset password\".")
    if not verify_password(body.password, user.password_hash):
        user.failed_logins = (user.failed_logins or 0) + 1
        if user.failed_logins >= config.LOGIN_MAX_ATTEMPTS:
            user.failed_logins = 0
            user.locked_until = now + timedelta(minutes=config.LOGIN_LOCK_MINUTES)
            db.commit()
            raise HTTPException(429, f"Too many wrong passwords. The account is locked for "
                                     f"{config.LOGIN_LOCK_MINUTES} minutes.")
        db.commit()
        raise wrong
    if not user.is_active:
        raise HTTPException(403, "This account is disabled. Ask your VMTM administrator.")
    user.failed_logins, user.locked_until = 0, None
    db.commit()
    return {"token": make_token(user), "user": _user_out(user)}


@router.get("/me")
def me(user: User = Depends(current_user)):
    return _user_out(user)


@router.post("/forgot")
def forgot(body: ForgotIn, db: Session = Depends(get_db)):
    email = normalise_email(body.email)
    if not is_company_email(email):
        raise HTTPException(422, f"Use your company e-mail address ending in "
                                 f"@{config.ALLOWED_EMAIL_DOMAIN}.")
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active:
        return {"message": GENERIC_RESET_MSG}            # do not reveal whether it exists
    now = datetime.now(timezone.utc)
    last = db.scalar(select(PasswordReset).where(PasswordReset.user_id == user.id)
                     .order_by(PasswordReset.created_at.desc()).limit(1))
    if last and (now - _aware(last.created_at)).total_seconds() < config.OTP_RESEND_SECONDS:
        raise HTTPException(429, f"A code was sent less than {config.OTP_RESEND_SECONDS} s ago. "
                                 "Check your inbox, or wait a moment and try again.")
    code = new_otp()
    try:
        mailer.sender(user.email, code)
    except mailer.MailError as exc:
        raise HTTPException(503, str(exc))
    db.execute(update(PasswordReset).where(PasswordReset.user_id == user.id,
                                           PasswordReset.used.is_(False)).values(used=True))
    db.add(PasswordReset(user_id=user.id, code_hash=otp_hash(user.id, code),
                         expires_at=now + timedelta(minutes=config.OTP_MINUTES)))
    db.commit()
    return {"message": GENERIC_RESET_MSG}


@router.post("/reset")
def reset(body: ResetIn, db: Session = Depends(get_db)):
    email = normalise_email(body.email)
    bad = HTTPException(400, "The code is wrong or has expired. Request a new code.")
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        raise bad
    pr = db.scalar(select(PasswordReset).where(PasswordReset.user_id == user.id,
                                               PasswordReset.used.is_(False))
                   .order_by(PasswordReset.created_at.desc()).limit(1))
    now = datetime.now(timezone.utc)
    if pr is None or _aware(pr.expires_at) < now or pr.attempts >= config.OTP_MAX_ATTEMPTS:
        raise bad
    pr.attempts += 1
    if otp_hash(user.id, body.otp.strip()) != pr.code_hash:
        if pr.attempts >= config.OTP_MAX_ATTEMPTS:
            pr.used = True
        db.commit()
        left = config.OTP_MAX_ATTEMPTS - pr.attempts
        raise HTTPException(400, "The code is wrong." + (f" {left} attempt(s) left." if left > 0
                                                         else " Request a new code."))
    problem = password_problem(body.new_password)
    if problem:
        pr.attempts -= 1                                  # a weak password is not a wrong code
        db.commit()
        raise HTTPException(422, problem)
    user.password_hash = hash_password(body.new_password)
    user.failed_logins, user.locked_until = 0, None
    pr.used = True
    db.commit()
    return {"message": "Password changed. You can now log in with the new password."}
