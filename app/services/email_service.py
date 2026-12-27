"""SMTP email helper for password reset codes."""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def send_password_reset_email(to_email: str, reset_code: str) -> bool:
    """Send a 6-digit password reset code via SMTP.

    Returns True when sent successfully, False if SMTP is not configured or fails.
    """
    settings = get_settings()
    if not settings.smtp_configured:
        return False

    sender = settings.smtp_from or settings.smtp_user or "no-reply@agentpulse.local"
    msg = EmailMessage()
    msg["Subject"] = "AgentPulse Password Reset Code"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        f"Hello,\n\n"
        f"Your AgentPulse password reset code is: {reset_code}\n"
        f"This code is valid for 15 minutes.\n\n"
        f"If you did not request this, you can safely ignore this email.\n\n"
        f"— AgentPulse Security"
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user and settings.smtp_password:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send password reset email: %s", exc)
        return False
