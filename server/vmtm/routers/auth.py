"""Sign up, log in and password reset by e-mailed OTP (company e-mail addresses only)."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, update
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
    return {"id": u.id, "email": u.email, "full_name": u.full_name}


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)      # SQLite drops tzinfo


@router.post("/signup")
def signup(body: SignupIn, db: Session = Depends(get_db)):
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
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this e-mail already exists. Log in instead.")
    user = User(email=email, full_name=name, password_hash=hash_password(body.password))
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
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "E-mail or password is incorrect.")
    if not user.is_active:
        raise HTTPException(403, "This account is disabled.")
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
    pr.used = True
    db.commit()
    return {"message": "Password changed. You can now log in with the new password."}
