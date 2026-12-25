"""Sends the password-reset and invitation codes by e-mail through the company SMTP server."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from . import config

log = logging.getLogger("vmtm.mail")


class MailError(RuntimeError):
    pass


def _message(to: str, code: str, kind: str = "reset") -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = config.SMTP_FROM
    msg["To"] = to
    if kind == "invite":
        msg["Subject"] = "Your VMTM account"
        msg.set_content(
            "A VMTM account has been created for you by your administrator.\n\n"
            f"Your code to set your password is:\n\n    {code}\n\n"
            "Open VMTM, choose \"Set or reset password\", enter your e-mail address, this code "
            f"and a password of your choice. The code expires in {config.INVITE_HOURS} hours.\n\n"
            "— 7 Frames Structural Consultants")
    else:
        msg["Subject"] = "VMTM password reset code"
        msg.set_content(
            f"Your one-time code to reset your VMTM password is:\n\n    {code}\n\n"
            f"It expires in {config.OTP_MINUTES} minutes. If you did not ask to reset your "
            "password, ignore this e-mail.\n\n— 7 Frames Structural Consultants")
    return msg


def send_otp(to: str, code: str, kind: str = "reset") -> None:
    """Send the code (kind: reset | invite). Raises MailError if it could not be sent."""
    if not config.SMTP_HOST:
        if config.DEV_MAIL_ECHO:
            log.warning("DEV_MAIL_ECHO: %s code for %s is %s", kind, to, code)
            return
        raise MailError("E-mail is not set up on the VMTM server, so no code can be e-mailed. "
                        "Ask your VMTM administrator for a code (Staff page → Send password code).")
    msg = _message(to, code, kind)
    try:
        if config.SMTP_SECURITY == "ssl":
            with smtplib.SMTP_SSL(config.SMTP_HOST, config.SMTP_PORT, timeout=20,
                                  context=ssl.create_default_context()) as s:
                _login_send(s, msg)
        else:
            with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=20) as s:
                if config.SMTP_SECURITY == "starttls":
                    s.starttls(context=ssl.create_default_context())
                _login_send(s, msg)
    except (OSError, smtplib.SMTPException) as exc:
        log.error("OTP e-mail to %s failed: %s", to, exc)
        raise MailError("The e-mail could not be sent. Try again later.") from exc


def _login_send(s, msg):
    if config.SMTP_USER:
        s.login(config.SMTP_USER, config.SMTP_PASSWORD)
    s.send_message(msg)


# The function the API calls; tests replace it to capture the code.
sender = send_otp
