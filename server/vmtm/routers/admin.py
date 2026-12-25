"""Staff accounts, managed by an administrator (VMTM is for staff only; there is no open sign-up).

    GET    /admin/users                 list of staff
    POST   /admin/users                 add a staff member and e-mail them a code to set a password
    POST   /admin/users/{id}/invite     send a new code (also used when someone forgot it)
    PATCH  /admin/users/{id}            disable / enable, make or remove administrator, rename
    POST   /admin/users/{id}/unlock     clear a lock-out after too many wrong passwords

Accounts are never deleted, so saved tests and reports keep their author.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .. import config, mailer
from ..db import get_db
from ..models import PasswordReset, User
from ..security import current_user, is_company_email, new_otp, normalise_email, otp_hash

router = APIRouter(prefix="/admin", tags=["admin"])

NO_PASSWORD = "!"          # not a bcrypt hash: nobody can log in until a password is set


def require_admin(user: User = Depends(current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(403, "Only a VMTM administrator can manage staff accounts.")
    return user


class NewUserIn(BaseModel):
    full_name: str
    email: str
    is_admin: bool = False


class UserPatch(BaseModel):
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    is_admin: Optional[bool] = None


def _aware(dt):
    return dt if dt is None or dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def user_row(u: User) -> dict:
    now = datetime.now(timezone.utc)
    locked = bool(u.locked_until and _aware(u.locked_until) > now)
    return {"id": u.id, "email": u.email, "full_name": u.full_name, "is_admin": bool(u.is_admin),
            "is_active": bool(u.is_active), "password_set": u.password_hash != NO_PASSWORD,
            "locked": locked, "created_at": u.created_at.isoformat() if u.created_at else None}


def _invite(db: Session, user: User) -> dict:
    """E-mail a code to set the password (valid INVITE_HOURS). When e-mail is not set up on the
    server yet, the code is returned so the administrator can pass it on in person."""
    code = new_otp()
    sent, note = True, None
    if not config.SMTP_HOST and not config.DEV_MAIL_ECHO:
        sent = False
    else:
        try:
            mailer.sender(user.email, code, "invite")
        except mailer.MailError as exc:
            raise HTTPException(503, str(exc))
    db.execute(update(PasswordReset).where(PasswordReset.user_id == user.id,
                                           PasswordReset.used.is_(False)).values(used=True))
    db.add(PasswordReset(user_id=user.id, code_hash=otp_hash(user.id, code),
                         expires_at=datetime.now(timezone.utc) + timedelta(hours=config.INVITE_HOURS)))
    db.commit()
    if sent:
        note = (f"An e-mail with a code to set the password was sent to {user.email}. "
                f"The code is valid for {config.INVITE_HOURS} hours.")
        return {"user": user_row(user), "message": note}
    note = (f"E-mail is not set up on the server, so no e-mail was sent. Give this code to "
            f"{user.full_name} in person: {code}. In VMTM they choose \"Set or reset password\", "
            f"enter {user.email}, the code and a password. Valid for {config.INVITE_HOURS} hours.")
    return {"user": user_row(user), "message": note, "code": code}


def _get(db: Session, user_id: int) -> User:
    u = db.get(User, user_id)
    if u is None:
        raise HTTPException(404, "Staff member not found.")
    return u


def _active_admins(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(User)
                     .where(User.is_admin.is_(True), User.is_active.is_(True))) or 0


@router.get("/users")
def list_users(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    users = db.scalars(select(User).order_by(User.full_name, User.email)).all()
    return {"users": [user_row(u) for u in users]}


@router.post("/users")
def add_user(body: NewUserIn, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    email = normalise_email(body.email)
    name = " ".join(body.full_name.split())
    if not name:
        raise HTTPException(422, "Enter the full name.")
    if not is_company_email(email):
        raise HTTPException(422, f"Use a company e-mail address ending in @{config.ALLOWED_EMAIL_DOMAIN}.")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "A staff member with this e-mail already exists.")
    user = User(email=email, full_name=name, password_hash=NO_PASSWORD, is_admin=body.is_admin)
    db.add(user)
    db.commit()
    return _invite(db, user)


@router.post("/users/{user_id}/invite")
def resend_invite(user_id: int, db: Session = Depends(get_db),
                  _admin: User = Depends(require_admin)):
    user = _get(db, user_id)
    if not user.is_active:
        raise HTTPException(409, "Enable the account first.")
    return _invite(db, user)


@router.patch("/users/{user_id}")
def change_user(user_id: int, body: UserPatch, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    user = _get(db, user_id)
    if body.full_name is not None:
        name = " ".join(body.full_name.split())
        if not name:
            raise HTTPException(422, "Enter the full name.")
        user.full_name = name
    removing_admin = (body.is_active is False and user.is_admin) or \
                     (body.is_admin is False and user.is_admin)
    if user.id == admin.id and (body.is_active is False or body.is_admin is False):
        raise HTTPException(409, "You cannot disable your own account or remove your own "
                                 "administrator rights. Ask another administrator.")
    if removing_admin and _active_admins(db) <= 1:
        raise HTTPException(409, "VMTM needs at least one active administrator.")
    if body.is_active is not None:
        user.is_active = body.is_active
    if body.is_admin is not None:
        user.is_admin = body.is_admin
    db.commit()
    return {"user": user_row(user)}


@router.post("/users/{user_id}/unlock")
def unlock_user(user_id: int, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    user = _get(db, user_id)
    user.failed_logins, user.locked_until = 0, None
    db.commit()
    return {"user": user_row(user)}
