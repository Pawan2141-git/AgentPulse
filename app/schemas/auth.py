"""Pydantic schemas for authentication and user management."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class UserRegisterRequest(BaseModel):
    """Payload for registering a new user account."""

    full_name: str = Field(..., min_length=2, max_length=128)
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    """Payload for signing in an existing user."""

    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    """Payload for requesting a password reset code."""

    email: str = Field(..., min_length=5, max_length=255)


class ResetPasswordRequest(BaseModel):
    """Payload for resetting a password with a valid reset code."""

    email: str = Field(..., min_length=5, max_length=255)
    reset_code: str = Field(..., min_length=4, max_length=64)
    new_password: str = Field(..., min_length=6, max_length=128)


class UserResponse(BaseModel):
    """Public user profile returned to the frontend."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    api_key: str
    is_active: bool
    created_at: datetime


class AuthTokenResponse(BaseModel):
    """Access token and user profile returned on login/register."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class ForgotPasswordResponse(BaseModel):
    """Response for password reset initiation."""

    ok: bool
    message: str
    dev_reset_code: str | None = None


class MessageResponse(BaseModel):
    """Generic status message response."""

    ok: bool
    message: str
