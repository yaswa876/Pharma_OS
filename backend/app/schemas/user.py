from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


ALLOWED_ROLES = {
    "Researcher",
    "Clinical Researcher",
    "Pharmaceutical Analyst",
    "Biotechnology Professional",
}


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: Optional[str] = None
    role: str = Field(default="Researcher", max_length=100)
    device_name: Optional[str] = Field(default="Unknown Device", max_length=200)
    platform: Optional[str] = Field(default="web", max_length=50)
    device_info: Optional[str] = Field(default=None, max_length=400)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    device_name: Optional[str] = Field(default="Unknown Device", max_length=200)
    platform: Optional[str] = Field(default="web", max_length=50)
    device_info: Optional[str] = Field(default=None, max_length=400)
    force_login: bool = False
    terminate_other_sessions: bool = False


class SessionInfo(BaseModel):
    id: int
    device_name: str
    platform: str
    device_info: Optional[str] = None
    ip_address: Optional[str] = None
    is_active: bool
    is_current: bool = False
    created_at: datetime
    last_active_at: datetime
    expires_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    session_id: Optional[int] = None
    user_id: Optional[int] = None
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    is_verified: bool = True
    requires_verification: bool = False
    active_session_conflict: bool = False
    active_sessions: List[SessionInfo] = Field(default_factory=list)
    message: Optional[str] = None


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=10)


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    code: str = Field(..., min_length=4, max_length=12)
    device_name: Optional[str] = Field(default="Unknown Device", max_length=200)
    platform: Optional[str] = Field(default="web", max_length=50)


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(..., min_length=4, max_length=12)
    new_password: str = Field(..., min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserProfile(BaseModel):
    id: int
    name: str
    email: str
    role: str
    is_verified: bool = True
    preferences: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    role: Optional[str] = Field(default=None, max_length=100)
    preferences: Optional[Dict[str, Any]] = None
