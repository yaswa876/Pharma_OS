"""
Configurable SMTP email service for email verification and password reset codes.
Uses environment variables (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM).
Never hardcodes credentials.
"""

import logging
import smtplib
from email.message import EmailMessage
from typing import Tuple

from app.core.config import settings

logger = logging.getLogger("pharmaos.email")


class EmailService:
    def send_email(self, to_email: str, subject: str, body_text: str) -> Tuple[bool, str]:
        if not settings.smtp_configured:
            logger.info("SMTP not configured; skipping outbound email to %s (%s).", to_email, subject)
            return False, "SMTP service is not configured in environment variables."

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM or settings.SMTP_USER
        msg["To"] = to_email
        msg.set_content(body_text)

        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                if settings.SMTP_USE_TLS:
                    server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)
            return True, "Email sent successfully."
        except Exception as exc:
            logger.warning("SMTP send failed for %s: %s", to_email, exc)
            return False, f"Failed to send email via SMTP: {exc}"

    def send_verification_code(self, to_email: str, user_name: str, code: str) -> Tuple[bool, str]:
        subject = "PharmaOS — Verify Your Email Address"
        body = (
            f"Hello {user_name},\n\n"
            f"Thank you for registering with PharmaOS.\n"
            f"Your email verification code is: {code}\n\n"
            f"This code expires in 30 minutes.\n"
            f"If you did not create this account, you can safely ignore this email.\n\n"
            f"— PharmaOS Research Platform"
        )
        return self.send_email(to_email, subject, body)

    def send_password_reset_code(self, to_email: str, user_name: str, code: str) -> Tuple[bool, str]:
        subject = "PharmaOS — Password Reset Verification Code"
        body = (
            f"Hello {user_name},\n\n"
            f"A password reset was requested for your PharmaOS account.\n"
            f"Your password reset code is: {code}\n\n"
            f"This code expires in 15 minutes.\n"
            f"If you did not request a password reset, please secure your account.\n\n"
            f"— PharmaOS Research Platform"
        )
        return self.send_email(to_email, subject, body)


email_service = EmailService()

