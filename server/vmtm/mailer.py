"""Sends the password-reset OTP e-mail through the company SMTP server."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from . import config

log = logging.getLogger("vmtm.mail")


class MailError(RuntimeError):
    pass


def _message(to: str, code: str) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = "VMTM password reset code"
    msg["From"] = config.SMTP_FROM
    msg["To"] = to
    msg.set_content(
        f"Your one-time code to reset your VMTM password is:\n\n    {code}\n\n"
        f"It expires in {config.OTP_MINUTES} minutes. If you did not ask to reset your "
        "password, ignore this e-mail.\n\n— 7 Frames Structural Consultants")
    return msg


def send_otp(to: str, code: str) -> None:
    """Send the OTP. Raises MailError if it could not be sent."""
    if not config.SMTP_HOST:
        if config.DEV_MAIL_ECHO:
            log.warning("DEV_MAIL_ECHO: OTP for %s is %s", to, code)
            return
        raise MailError("E-mail is not configured on the server (SMTP_HOST).")
    msg = _message(to, code)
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
        raise MailError("The reset e-mail could not be sent. Try again later.") from exc


def _login_send(s, msg):
    if config.SMTP_USER:
        s.login(config.SMTP_USER, config.SMTP_PASSWORD)
    s.send_message(msg)


# The function the API calls; tests replace it to capture the code.
sender = send_otp
