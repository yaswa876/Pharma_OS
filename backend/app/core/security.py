from datetime import datetime, timedelta, timezone
from typing import Optional, Any, Union, Tuple
import hashlib
import hmac
import os
import secrets
import uuid

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.connection import get_db
from app.models.user import User
from app.models.session import UserSession

PBKDF2_ITERATIONS = 260_000
PBKDF2_PREFIX = "pbkdf2_sha256"

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_PREFIX}/auth/login", auto_error=False)


def get_password_hash(password: str) -> str:
    """Hash passwords using PBKDF2-HMAC-SHA256 with a unique 16-byte cryptographic salt."""
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"{PBKDF2_PREFIX}${PBKDF2_ITERATIONS}${salt.hex()}${dk.hex()}"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify PBKDF2-HMAC-SHA256 hashes (with legacy SHA-256 fallback for pre-migration rows)."""
    if not hashed_password:
        return False
    if hashed_password.startswith(f"{PBKDF2_PREFIX}$"):
        try:
            _, iter_str, salt_hex, hash_hex = hashed_password.split("$", 3)
            iterations = int(iter_str)
            salt = bytes.fromhex(salt_hex)
            expected = bytes.fromhex(hash_hex)
            computed = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt, iterations)
            return hmac.compare_digest(computed, expected)
        except Exception:
            return False
    # Legacy pre-migration SHA-256 check (re-hashed to PBKDF2 upon successful login)
    if len(hashed_password) == 64:
        legacy = hashlib.sha256(plain_password.encode("utf-8")).hexdigest()
        return hmac.compare_digest(legacy, hashed_password)
    return False


def needs_password_rehash(hashed_password: str) -> bool:
    return not (hashed_password or "").startswith(f"{PBKDF2_PREFIX}$")


def hash_token_value(raw_value: str) -> str:
    """One-way SHA-256 hash for opaque verification codes and refresh tokens."""
    return hashlib.sha256(raw_value.encode("utf-8")).hexdigest()


def generate_numeric_code(length: int = 6) -> str:
    return "".join(str(secrets.randbelow(10)) for _ in range(length))


def create_session_tokens(user_id: int, session_id: int, jti: str) -> Tuple[str, str, datetime]:
    """Create signed JWT access token and refresh token bound to a server-side session."""
    now = datetime.now(timezone.utc)
    access_exp = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_exp = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    access_payload = {
        "sub": str(user_id),
        "sid": session_id,
        "jti": jti,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": access_exp,
    }
    refresh_payload = {
        "sub": str(user_id),
        "sid": session_id,
        "jti": jti,
        "type": "refresh",
        "iat": int(now.timestamp()),
        "exp": refresh_exp,
    }

    access_token = jwt.encode(access_payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    refresh_token = jwt.encode(refresh_payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    if isinstance(access_token, bytes):
        access_token = access_token.decode("utf-8")
    if isinstance(refresh_token, bytes):
        refresh_token = refresh_token.decode("utf-8")
    return access_token, refresh_token, refresh_exp


def decode_token_payload(token: str, expected_type: str = "access") -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        tok_type = payload.get("type", "access")
        if tok_type != expected_type:
            return None
        if not payload.get("sub"):
            return None
        return payload
    except Exception:
        return None


def _utcnow_naive_or_aware(dt: datetime) -> datetime:
    now = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return now.replace(tzinfo=None)
    return now


def validate_active_session(token: str, db: Session) -> Optional[Tuple[User, UserSession]]:
    payload = decode_token_payload(token, expected_type="access")
    if not payload:
        return None
    try:
        user_id = int(payload["sub"])
        session_id = payload.get("sid")
        jti = payload.get("jti")
    except (ValueError, TypeError, KeyError):
        return None

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return None

    if session_id is None or not jti:
        return None

    session = (
        db.query(UserSession)
        .filter(
            UserSession.id == int(session_id),
            UserSession.user_id == user.id,
            UserSession.jti == jti,
            UserSession.is_active.is_(True),
            UserSession.revoked_at.is_(None),
        )
        .first()
    )
    if not session:
        return None

    now = _utcnow_naive_or_aware(session.expires_at)
    if session.expires_at < now:
        session.is_active = False
        session.revoked_at = now
        db.commit()
        return None

    session.last_active_at = now
    db.commit()
    return user, session


def get_current_auth(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Tuple[User, UserSession]:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Session expired or invalid credentials. Please sign in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception
    validated = validate_active_session(token, db)
    if not validated:
        raise credentials_exception
    return validated


def get_current_user(auth: Tuple[User, UserSession] = Depends(get_current_auth)) -> User:
    return auth[0]


def get_optional_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """Return authenticated user if a valid Bearer token is provided, else None."""
    if not token:
        return None
    validated = validate_active_session(token, db)
    if not validated:
        return None
    return validated[0]


def new_jti() -> str:
    return uuid.uuid4().hex
