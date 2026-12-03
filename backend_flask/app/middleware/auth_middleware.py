from datetime import datetime, timedelta, timezone
from functools import wraps
from flask import current_app, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, verify_jwt_in_request
from app.extensions import db
from app.models import AuditLog, TokenBlacklist, User, UserSession


def log_audit_event(
    *,
    action: str,
    resource_type: str,
    status: str = "SUCCESS",
    user: User | None = None,
    actor_email: str | None = None,
    actor_role: str | None = None,
    resource_id: str | None = None,
    details: dict | None = None,
):
    entry = AuditLog(
        user_id=user.id if user else None,
        actor_email=actor_email or (user.email if user else None),
        actor_role=actor_role or (user.role.name if user and user.role else None),
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        status=status,
        ip_address=request.remote_addr,
        details=details or {},
    )
    db.session.add(entry)
    db.session.commit()


def is_token_revoked(jwt_payload: dict) -> bool:
    jti = jwt_payload.get("jti")
    if not jti:
        return True
    if TokenBlacklist.query.filter_by(jti=jti).first() is not None:
        return True
    session_id = jwt_payload.get("sid")
    if session_id:
        session = UserSession.query.filter_by(id=session_id).first()
        if not session or session.is_revoked:
            return True
    return False


def active_session_required(fn):
    """Validates JWT, checks inactivity window (CC-55), and refreshes last_activity_at."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        payload = get_jwt()
        session_id = payload.get("sid")
        user_id = get_jwt_identity()

        session = UserSession.query.filter_by(id=session_id, user_id=user_id).first()
        if not session or session.is_revoked:
            return jsonify({"error": "Session has been revoked.", "code": "SESSION_REVOKED"}), 401

        now = datetime.now(timezone.utc)
        inactivity_limit = timedelta(minutes=current_app.config["SESSION_INACTIVITY_MINUTES"])
        if now - session.last_activity_at > inactivity_limit or now > session.expires_at:
            session.is_revoked = True
            session.revoked_reason = "inactivity_timeout"
            db.session.add(
                TokenBlacklist(
                    jti=session.access_jti,
                    token_type="access",
                    user_id=session.user_id,
                    reason="inactivity_timeout",
                    expires_at=session.expires_at,
                )
            )
            db.session.add(
                TokenBlacklist(
                    jti=session.refresh_jti,
                    token_type="refresh",
                    user_id=session.user_id,
                    reason="inactivity_timeout",
                    expires_at=session.expires_at,
                )
            )
            db.session.commit()
            user = User.query.get(user_id)
            log_audit_event(
                action="SESSION_EXPIRED",
                resource_type="session",
                resource_id=str(session.id),
                user=user,
                details={"reason": "inactivity_timeout"},
            )
            return jsonify({"error": "Session expired due to inactivity.", "code": "SESSION_EXPIRED"}), 401

        session.last_activity_at = now
        db.session.commit()
        return fn(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles: str):
    def decorator(fn):
        @wraps(fn)
        @active_session_required
        def wrapper(*args, **kwargs):
            payload = get_jwt()
            user_role = payload.get("role")
            if user_role not in allowed_roles:
                return jsonify({"error": "Insufficient role permissions.", "code": "FORBIDDEN"}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
