import json
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    create_session_tokens,
    decode_token_payload,
    generate_numeric_code,
    get_current_auth,
    get_password_hash,
    hash_token_value,
    needs_password_rehash,
    new_jti,
    verify_password,
)
from app.database.connection import get_db
from app.models.session import UserSession
from app.models.user import User
from app.schemas.user import (
    ALLOWED_ROLES,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    RefreshTokenRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    SessionInfo,
    TokenResponse,
    UserLogin,
    UserProfile,
    UserRegister,
    UserUpdate,
    VerifyEmailRequest,
)
from app.services.email_service import email_service
from app.services.sync_manager import sync_manager

router = APIRouter(prefix="/auth", tags=["Authentication & Multi-Device Sessions"])


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _is_expired(dt: Optional[datetime]) -> bool:
    if dt is None:
        return True
    now = _now_utc()
    if dt.tzinfo is None:
        now = now.replace(tzinfo=None)
    return dt < now


def _active_sessions_for_user(db: Session, user_id: int) -> List[UserSession]:
    sessions = (
        db.query(UserSession)
        .filter(
            UserSession.user_id == user_id,
            UserSession.is_active.is_(True),
            UserSession.revoked_at.is_(None),
        )
        .order_by(UserSession.last_active_at.desc())
        .all()
    )
    active: List[UserSession] = []
    dirty = False
    for s in sessions:
        if _is_expired(s.expires_at):
            s.is_active = False
            s.revoked_at = _now_utc().replace(tzinfo=None)
            dirty = True
        else:
            active.append(s)
    if dirty:
        db.commit()
    return active


def _serialize_session(s: UserSession, current_session_id: Optional[int] = None) -> SessionInfo:
    return SessionInfo(
        id=s.id,
        device_name=s.device_name,
        platform=s.platform,
        device_info=s.device_info,
        ip_address=s.ip_address,
        is_active=s.is_active,
        is_current=(current_session_id is not None and s.id == current_session_id),
        created_at=s.created_at,
        last_active_at=s.last_active_at,
        expires_at=s.expires_at,
    )


def _serialize_profile(user: User) -> UserProfile:
    prefs = {}
    if user.preferences_json:
        try:
            prefs = json.loads(user.preferences_json)
        except Exception:
            prefs = {}
    return UserProfile(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=bool(user.is_verified),
        preferences=prefs,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


def _create_user_session(
    db: Session,
    user: User,
    device_name: Optional[str],
    platform: Optional[str],
    device_info: Optional[str],
    ip_address: str,
) -> Tuple[UserSession, str, str]:
    jti = new_jti()
    now = _now_utc()
    refresh_exp = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    session = UserSession(
        user_id=user.id,
        jti=jti,
        refresh_token_hash="pending",
        device_name=(device_name or "Unknown Device").strip()[:200],
        platform=(platform or "web").strip().lower()[:50],
        device_info=(device_info or "")[:400] or None,
        ip_address=ip_address,
        is_active=True,
        created_at=now,
        last_active_at=now,
        expires_at=refresh_exp,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    access_token, refresh_token, _ = create_session_tokens(user.id, session.id, jti)
    session.refresh_token_hash = hash_token_value(refresh_token)
    db.commit()
    db.refresh(session)
    return session, access_token, refresh_token


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    clean_email = user_in.email.lower().strip()
    clean_name = user_in.name.strip()

    if user_in.confirm_password is not None and user_in.password != user_in.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match.",
        )

    existing = db.query(User).filter(User.email == clean_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists. Please sign in instead.",
        )

    selected_role = user_in.role.strip() if user_in.role and user_in.role.strip() in ALLOWED_ROLES else "Researcher"
    require_verification = settings.EMAIL_VERIFICATION_ENABLED

    ver_code_hash = None
    ver_expires = None
    plain_code = None
    if require_verification:
        plain_code = generate_numeric_code(6)
        ver_code_hash = hash_token_value(plain_code)
        ver_expires = _now_utc() + timedelta(minutes=30)

    user = User(
        name=clean_name,
        email=clean_email,
        password_hash=get_password_hash(user_in.password),
        role=selected_role,
        is_verified=(not require_verification),
        verification_code_hash=ver_code_hash,
        verification_expires_at=ver_expires,
        preferences_json=json.dumps({"notifications_enabled": True}),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    if require_verification and plain_code:
        sent, msg = email_service.send_verification_code(user.email, user.name, plain_code)
        return TokenResponse(
            user_id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_verified=False,
            requires_verification=True,
            message=(
                "Account created. Please check your email for the 6-digit verification code."
                if sent
                else f"Account created, but email delivery is not configured ({msg}). Configure SMTP in backend/.env."
            ),
        )

    session, access_token, refresh_token = _create_user_session(
        db=db,
        user=user,
        device_name=user_in.device_name,
        platform=user_in.platform,
        device_info=user_in.device_info,
        ip_address=_get_client_ip(request),
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        session_id=session.id,
        user_id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=True,
        requires_verification=False,
        message="Account created and signed in successfully.",
    )


@router.post("/verify-email", response_model=TokenResponse)
def verify_email(req: VerifyEmailRequest, request: Request, db: Session = Depends(get_db)):
    clean_email = req.email.lower().strip()
    user = db.query(User).filter(User.email == clean_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")
    if user.is_verified:
        session, access_token, refresh_token = _create_user_session(
            db, user, req.device_name, req.platform, None, _get_client_ip(request)
        )
        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            session_id=session.id,
            user_id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_verified=True,
            message="Email is already verified.",
        )

    if not user.verification_code_hash or _is_expired(user.verification_expires_at):
        raise HTTPException(status_code=400, detail="Verification code has expired. Please request a new code.")

    if hash_token_value(req.code.strip()) != user.verification_code_hash:
        raise HTTPException(status_code=400, detail="Invalid verification code.")

    user.is_verified = True
    user.verification_code_hash = None
    user.verification_expires_at = None
    db.commit()

    session, access_token, refresh_token = _create_user_session(
        db, user, req.device_name, req.platform, None, _get_client_ip(request)
    )
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        session_id=session.id,
        user_id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=True,
        message="Email verified successfully.",
    )


@router.post("/resend-verification")
def resend_verification(req: ResendVerificationRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower().strip()).first()
    if not user or user.is_verified:
        return {"status": "success", "message": "If an unverified account exists for this email, a new code has been sent."}

    code = generate_numeric_code(6)
    user.verification_code_hash = hash_token_value(code)
    user.verification_expires_at = _now_utc() + timedelta(minutes=30)
    db.commit()
    sent, msg = email_service.send_verification_code(user.email, user.name, code)
    if not sent:
        raise HTTPException(status_code=503, detail=f"Email service unavailable: {msg}")
    return {"status": "success", "message": "A new verification code has been sent to your email."}


@router.post("/login", response_model=TokenResponse)
def login(user_in: UserLogin, request: Request, db: Session = Depends(get_db)):
    clean_email = user_in.email.lower().strip()
    user = db.query(User).filter(User.email == clean_email).first()

    if not user or not verify_password(user_in.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    # Transparently upgrade any legacy pre-migration hash to PBKDF2-HMAC-SHA256
    if needs_password_rehash(user.password_hash):
        user.password_hash = get_password_hash(user_in.password)
        db.commit()

    if settings.EMAIL_VERIFICATION_ENABLED and not user.is_verified:
        return TokenResponse(
            user_id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_verified=False,
            requires_verification=True,
            message="Please verify your email address before signing in.",
        )

    existing_active = _active_sessions_for_user(db, user.id)

    # Multi-device active session detection:
    # If another session is already active and the user hasn't explicitly confirmed force_login,
    # inform the client so they can choose to continue on this device or return to the previous device.
    if existing_active and not user_in.force_login:
        return TokenResponse(
            user_id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            is_verified=bool(user.is_verified),
            active_session_conflict=True,
            active_sessions=[_serialize_session(s) for s in existing_active],
            message="Your account is currently active on another device.",
        )

    if user_in.terminate_other_sessions and existing_active:
        now = _now_utc()
        for s in existing_active:
            s.is_active = False
            s.revoked_at = now
            sync_manager.notify_user_sync(
                user.id,
                "session_revoked",
                {"session_id": s.id, "reason": "Signed in on another device"},
                target_session_id=s.id,
            )
        db.commit()

    session, access_token, refresh_token = _create_user_session(
        db=db,
        user=user,
        device_name=user_in.device_name,
        platform=user_in.platform,
        device_info=user_in.device_info,
        ip_address=_get_client_ip(request),
    )

    sync_manager.notify_user_sync(user.id, "sessions_updated", {"new_session_id": session.id})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        session_id=session.id,
        user_id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=bool(user.is_verified),
        active_session_conflict=False,
        message="Signed in successfully.",
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_access_token(req: RefreshTokenRequest, db: Session = Depends(get_db)):
    payload = decode_token_payload(req.refresh_token, expected_type="refresh")
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token.")

    try:
        user_id = int(payload["sub"])
        session_id = int(payload["sid"])
        jti = payload["jti"]
    except (ValueError, TypeError, KeyError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed refresh token.")

    session = (
        db.query(UserSession)
        .filter(
            UserSession.id == session_id,
            UserSession.user_id == user_id,
            UserSession.jti == jti,
            UserSession.is_active.is_(True),
            UserSession.revoked_at.is_(None),
        )
        .first()
    )
    if not session or _is_expired(session.expires_at):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session has expired or been revoked.")

    if session.refresh_token_hash != hash_token_value(req.refresh_token):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token mismatch.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    new_access, new_refresh, new_exp = create_session_tokens(user.id, session.id, session.jti)
    session.refresh_token_hash = hash_token_value(new_refresh)
    session.last_active_at = _now_utc()
    session.expires_at = new_exp
    db.commit()

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_refresh,
        token_type="bearer",
        session_id=session.id,
        user_id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=bool(user.is_verified),
    )


@router.get("/me", response_model=UserProfile)
def get_current_user_profile(auth: Tuple[User, UserSession] = Depends(get_current_auth)):
    user, _ = auth
    return _serialize_profile(user)


@router.put("/me", response_model=UserProfile)
def update_current_user_profile(
    update_in: UserUpdate,
    auth: Tuple[User, UserSession] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    user, _ = auth
    if update_in.name is not None:
        user.name = update_in.name.strip()
    if update_in.role is not None:
        clean_role = update_in.role.strip()
        if clean_role not in ALLOWED_ROLES:
            raise HTTPException(status_code=400, detail="Unsupported professional role.")
        user.role = clean_role
    if update_in.preferences is not None:
        current_prefs = {}
        if user.preferences_json:
            try:
                current_prefs = json.loads(user.preferences_json)
            except Exception:
                current_prefs = {}
        current_prefs.update(update_in.preferences)
        user.preferences_json = json.dumps(current_prefs)

    user.updated_at = _now_utc()
    db.commit()
    db.refresh(user)
    sync_manager.notify_user_sync(user.id, "profile_updated", {"user_id": user.id})
    return _serialize_profile(user)


@router.post("/change-password")
def change_password(
    req: ChangePasswordRequest,
    auth: Tuple[User, UserSession] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    user, current_session = auth
    if not verify_password(req.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    user.password_hash = get_password_hash(req.new_password)
    user.updated_at = _now_utc()

    # Revoke other sessions on password change
    other_sessions = (
        db.query(UserSession)
        .filter(
            UserSession.user_id == user.id,
            UserSession.id != current_session.id,
            UserSession.is_active.is_(True),
        )
        .all()
    )
    now = _now_utc()
    for s in other_sessions:
        s.is_active = False
        s.revoked_at = now
        sync_manager.notify_user_sync(user.id, "session_revoked", {"session_id": s.id}, target_session_id=s.id)

    db.commit()
    return {"status": "success", "message": "Password updated successfully. Other active sessions were signed out."}


@router.get("/sessions", response_model=List[SessionInfo])
def list_active_sessions(
    auth: Tuple[User, UserSession] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    user, current_session = auth
    sessions = _active_sessions_for_user(db, user.id)
    return [_serialize_session(s, current_session.id) for s in sessions]


@router.delete("/sessions/{session_id}")
def terminate_session(
    session_id: int,
    auth: Tuple[User, UserSession] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    user, _ = auth
    target = (
        db.query(UserSession)
        .filter(UserSession.id == session_id, UserSession.user_id == user.id)
        .first()
    )
    if not target:
        raise HTTPException(status_code=404, detail="Session not found.")

    target.is_active = False
    target.revoked_at = _now_utc()
    db.commit()

    sync_manager.notify_user_sync(user.id, "session_revoked", {"session_id": target.id}, target_session_id=target.id)
    sync_manager.notify_user_sync(user.id, "sessions_updated", {"revoked_session_id": target.id})
    return {"status": "success", "message": f"Session on '{target.device_name}' has been terminated."}


@router.delete("/sessions")
def terminate_other_sessions(
    auth: Tuple[User, UserSession] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    user, current_session = auth
    others = (
        db.query(UserSession)
        .filter(
            UserSession.user_id == user.id,
            UserSession.id != current_session.id,
            UserSession.is_active.is_(True),
        )
        .all()
    )
    now = _now_utc()
    for s in others:
        s.is_active = False
        s.revoked_at = now
        sync_manager.notify_user_sync(user.id, "session_revoked", {"session_id": s.id}, target_session_id=s.id)
    db.commit()
    sync_manager.notify_user_sync(user.id, "sessions_updated", {"terminated_count": len(others)})
    return {"status": "success", "terminated_count": len(others), "message": f"Terminated {len(others)} other active session(s)."}


@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    clean_email = req.email.lower().strip()
    user = db.query(User).filter(User.email == clean_email).first()
    email_sent = False
    smtp_notice = None

    if user:
        code = generate_numeric_code(6)
        user.reset_code_hash = hash_token_value(code)
        user.reset_expires_at = _now_utc() + timedelta(minutes=15)
        db.commit()
        email_sent, smtp_notice = email_service.send_password_reset_code(user.email, user.name, code)

    return {
        "status": "success",
        "email_sent": email_sent,
        "smtp_configured": settings.smtp_configured,
        "message": (
            f"If an account exists for {clean_email}, a 6-digit password reset code has been sent."
            if settings.smtp_configured
            else "Password reset code generated, but SMTP is not yet configured in backend/.env to deliver emails."
        ),
    }


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    clean_email = req.email.lower().strip()
    user = db.query(User).filter(User.email == clean_email).first()
    if not user or not user.reset_code_hash or _is_expired(user.reset_expires_at):
        raise HTTPException(status_code=400, detail="Invalid or expired password reset code.")

    if hash_token_value(req.code.strip()) != user.reset_code_hash:
        raise HTTPException(status_code=400, detail="Invalid password reset code.")

    user.password_hash = get_password_hash(req.new_password)
    user.reset_code_hash = None
    user.reset_expires_at = None
    user.updated_at = _now_utc()

    # Revoke all existing sessions after password reset
    now = _now_utc()
    sessions = db.query(UserSession).filter(UserSession.user_id == user.id, UserSession.is_active.is_(True)).all()
    for s in sessions:
        s.is_active = False
        s.revoked_at = now
        sync_manager.notify_user_sync(user.id, "session_revoked", {"session_id": s.id}, target_session_id=s.id)

    db.commit()
    return {"status": "success", "message": "Password has been reset successfully. Please sign in with your new password."}


@router.post("/logout")
def logout(
    auth: Tuple[User, UserSession] = Depends(get_current_auth),
    db: Session = Depends(get_db),
):
    user, current_session = auth
    current_session.is_active = False
    current_session.revoked_at = _now_utc()
    db.commit()
    sync_manager.notify_user_sync(user.id, "sessions_updated", {"logged_out_session_id": current_session.id})
    return {
        "status": "success",
        "message": "Session terminated successfully.",
    }
