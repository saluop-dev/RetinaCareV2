from abc import ABC, abstractmethod
import hashlib
import os
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from flask import current_app
from app.extensions import db
from app.models import OtpVerification, User


class OtpProvider(ABC):
    @abstractmethod
    def send(self, channel: str, destination: str, code: str, purpose: str) -> None:
        raise NotImplementedError


class MockOtpProvider(OtpProvider):
    """Logs OTP deliveries locally when SMTP/Twilio credentials are not configured."""

    def send(self, channel: str, destination: str, code: str, purpose: str) -> None:
        current_app.logger.info(
            "[OTP-%s] destination=%s purpose=%s code=%s",
            channel.upper(),
            destination,
            purpose,
            code,
        )


class SmtpEmailOtpProvider(OtpProvider):
    """Production SMTP email provider (Amazon SES / Gmail / Clinic SMTP)."""

    def send(self, channel: str, destination: str, code: str, purpose: str) -> None:
        if channel != "email":
            MockOtpProvider().send(channel, destination, code, purpose)
            return
        host = os.environ.get("SMTP_HOST")
        port = int(os.environ.get("SMTP_PORT", "587"))
        username = os.environ.get("SMTP_USER")
        password = os.environ.get("SMTP_PASSWORD")
        sender = os.environ.get("SMTP_FROM", "no-reply@retinacare.org")

        if not host or not username or not password:
            MockOtpProvider().send(channel, destination, code, purpose)
            return

        msg = EmailMessage()
        msg["Subject"] = "RetinaCare Verification Code"
        msg["From"] = sender
        msg["To"] = destination
        msg.set_content(
            f"Your RetinaCare {purpose.replace('_', ' ')} verification code is: {code}\n"
            f"This code expires in {current_app.config['OTP_EXPIRY_MINUTES']} minutes."
        )
        with smtplib.SMTP(host, port, timeout=10) as server:
            server.starttls()
            server.login(username, password)
            server.send_message(msg)


class OtpService:
    """Mockable Email & SMS OTP dispatcher for CC-52 and CC-51."""

    @staticmethod
    def _hash_code(code: str) -> str:
        return hashlib.sha256(code.encode("utf-8")).hexdigest()

    @staticmethod
    def _get_provider() -> OtpProvider:
        mode = os.environ.get("OTP_PROVIDER", "mock").strip().lower()
        if mode == "smtp":
            return SmtpEmailOtpProvider()
        return MockOtpProvider()

    @classmethod
    def dispatch_otp(cls, user: User, channel: str, purpose: str) -> dict:
        if channel not in ("email", "sms"):
            raise ValueError("Channel must be 'email' or 'sms'.")
        if channel == "sms" and not user.phone_number:
            raise ValueError("Phone number is required for SMS OTP delivery.")

        destination = user.email if channel == "email" else user.phone_number
        code = f"{secrets.randbelow(900000) + 100000}"
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=current_app.config["OTP_EXPIRY_MINUTES"]
        )

        OtpVerification.query.filter_by(
            user_id=user.id, purpose=purpose, consumed_at=None
        ).update({"consumed_at": datetime.now(timezone.utc)})

        record = OtpVerification(
            user_id=user.id,
            channel=channel,
            destination=destination,
            purpose=purpose,
            code_hash=cls._hash_code(code),
            expires_at=expires_at,
        )
        db.session.add(record)
        db.session.commit()

        cls._get_provider().send(channel, destination, code, purpose)

        return {
            "channel": channel,
            "destination": destination,
            "expires_at": expires_at.isoformat(),
            "provider": os.environ.get("OTP_PROVIDER", "mock"),
            "preview_code": code if os.environ.get("OTP_PROVIDER", "mock") == "mock" else None,
        }

    @classmethod
    def verify_otp(cls, user: User, code: str, purpose: str) -> tuple[bool, str | None]:
        record = (
            OtpVerification.query.filter_by(user_id=user.id, purpose=purpose, consumed_at=None)
            .order_by(OtpVerification.created_at.desc())
            .first()
        )
        if not record:
            return False, "No active verification code found. Request a new OTP."

        now = datetime.now(timezone.utc)
        if now > record.expires_at:
            return False, "Verification code has expired. Request a new OTP."

        if record.attempts >= record.max_attempts:
            return False, "Maximum verification attempts exceeded. Request a new OTP."

        record.attempts += 1
        if not secrets.compare_digest(record.code_hash, cls._hash_code(code.strip())):
            db.session.commit()
            return False, "Invalid verification code."

        record.consumed_at = now
        db.session.commit()
        return True, None
