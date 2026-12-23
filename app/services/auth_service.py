"""Authentication service: password hashing, JWT-like tokens, and password reset."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.trace import utc_now
from app.models.user import User

PBKDF2_ITERATIONS = 210_000


class AuthError(Exception):
    """Base authentication error."""

    pass


class EmailAlreadyRegisteredError(AuthError):
    """Raised when registering with an email that already exists."""

    pass


class InvalidCredentialsError(AuthError):
    """Raised when email/password or token verification fails."""

    pass


class InvalidResetCodeError(AuthError):
    """Raised when a password reset code is invalid or expired."""

    pass


def normalize_email(email: str) -> str:
    """Normalize email address and validate basic format."""
    cleaned = email.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@", 1)[1]:
        raise InvalidCredentialsError("Please enter a valid email address")
    return cleaned


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random salt."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify plaintext password against stored PBKDF2-SHA256 hash."""
    try:
        scheme, iter_str, salt, digest_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        dk = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations
        )
        return hmac.compare_digest(dk.hex(), digest_hex)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(s: str) -> bytes:
    padding = "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s + padding)


def create_access_token(user: User) -> str:
    """Create an HMAC-SHA256 signed JWT-style bearer token."""
    settings = get_settings()
    now_ts = int(time.time())
    exp_ts = now_ts + settings.token_expire_minutes * 60
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {"sub": str(user.id), "email": user.email, "iat": now_ts, "exp": exp_ts},
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(settings.secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict:
    """Verify signature and expiration of an access token."""
    settings = get_settings()
    try:
        header_b64, payload_b64, sig_b64 = token.split(".", 2)
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            settings.secret_key.encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise InvalidCredentialsError("Invalid authentication token")
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise InvalidCredentialsError("Session expired. Please sign in again.")
        return payload
    except InvalidCredentialsError:
        raise
    except Exception as exc:
        raise InvalidCredentialsError("Invalid authentication token") from exc


def generate_client_api_key() -> str:
    """Generate a prefixed client API key."""
    return f"ap_{secrets.token_hex(24)}"


def register_user(db: Session, full_name: str, email: str, password: str) -> User:
    """Register a new user account."""
    norm_email = normalize_email(email)
    existing = db.execute(select(User).where(User.email == norm_email)).scalar_one_or_none()
    if existing is not None:
        raise EmailAlreadyRegisteredError("An account with this email already exists")

    user = User(
        full_name=full_name.strip(),
        email=norm_email,
        password_hash=hash_password(password),
        api_key=generate_client_api_key(),
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise EmailAlreadyRegisteredError("An account with this email already exists") from exc
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    """Validate email + password and return the user."""
    norm_email = normalize_email(email)
    user = db.execute(select(User).where(User.email == norm_email)).scalar_one_or_none()
    if user is None or not user.is_active or not verify_password(password, user.password_hash):
        raise InvalidCredentialsError("Invalid email or password")
    return user


def get_user_from_token(db: Session, token: str) -> User:
    """Resolve an active User from a bearer token."""
    payload = decode_access_token(token)
    sub = payload.get("sub")
    if not sub:
        raise InvalidCredentialsError("Invalid token subject")
    try:
        user_id = int(sub)
    except (TypeError, ValueError) as exc:
        raise InvalidCredentialsError("Invalid token subject") from exc
    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if user is None or not user.is_active:
        raise InvalidCredentialsError("User account not found or disabled")
    return user


def request_password_reset(db: Session, email: str) -> str | None:
    """Generate and store a 15-minute password reset code; returns plaintext code if user exists."""
    norm_email = normalize_email(email)
    user = db.execute(select(User).where(User.email == norm_email)).scalar_one_or_none()
    if user is None:
        return None

    code = f"{secrets.randbelow(900000) + 100000}"  # 6-digit numeric reset code
    user.reset_token_hash = hashlib.sha256(code.encode("utf-8")).hexdigest()
    user.reset_token_expires_at = utc_now() + timedelta(minutes=15)
    db.commit()
    return code


def reset_password_with_code(db: Session, email: str, reset_code: str, new_password: str) -> None:
    """Verify reset code + expiry and update the user's password hash."""
    norm_email = normalize_email(email)
    user = db.execute(select(User).where(User.email == norm_email)).scalar_one_or_none()
    if user is None or not user.reset_token_hash or not user.reset_token_expires_at:
        raise InvalidResetCodeError("Invalid or expired reset code")

    expires_at = user.reset_token_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at < utc_now():
        raise InvalidResetCodeError("Reset code has expired. Please request a new one.")

    submitted_hash = hashlib.sha256(reset_code.strip().encode("utf-8")).hexdigest()
    if not hmac.compare_digest(submitted_hash, user.reset_token_hash):
        raise InvalidResetCodeError("Invalid reset code")

    user.password_hash = hash_password(new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.commit()


def rotate_user_api_key(db: Session, user: User) -> User:
    """Generate a fresh client API key for the authenticated user."""
    user.api_key = generate_client_api_key()
    db.commit()
    db.refresh(user)
    return user
