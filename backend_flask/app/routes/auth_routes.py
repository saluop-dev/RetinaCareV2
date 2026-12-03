from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    decode_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from app.extensions import bcrypt, db
from app.middleware.auth_middleware import active_session_required, log_audit_event
from app.models import TokenBlacklist, User, UserSession
from app.services.auth_service import AuthService
from app.services.otp_service import OtpService

auth_bp = Blueprint("auth", __name__, url_prefix="/api/v1/auth")


@auth_bp.post("/register")
def register():
    body, status = AuthService.register_clinician(request.get_json(silent=True) or {})
    return jsonify(body), status


@auth_bp.post("/verify-otp")
def verify_otp():
    body, status = AuthService.verify_account_otp(request.get_json(silent=True) or {})
    return jsonify(body), status


@auth_bp.post("/resend-otp")
def resend_otp():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    channel = str(data.get("channel", "email")).strip().lower()
    purpose = str(data.get("purpose", "account_activation")).strip()

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "Account not found."}), 404

    try:
        otp_meta = OtpService.dispatch_otp(user, channel=channel, purpose=purpose)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    log_audit_event(
        action="AUTH_OTP_RESEND",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
        details={"channel": channel, "purpose": purpose},
    )
    return jsonify({"message": "Verification code dispatched.", "otp": otp_meta}), 200


@auth_bp.post("/login")
def login():
    body, status = AuthService.login(request.get_json(silent=True) or {})
    return jsonify(body), status


@auth_bp.post("/refresh")
@jwt_required(refresh=True)
def refresh():
    payload = get_jwt()
    user_id = get_jwt_identity()
    session_id = payload.get("sid")
    session = UserSession.query.filter_by(id=session_id, user_id=user_id, is_revoked=False).first()
    if not session:
        return jsonify({"error": "Session is no longer active."}), 401

    user = User.query.get(user_id)
    if not user or not user.is_active:
        return jsonify({"error": "Account disabled."}), 403

    new_access = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role.name, "sid": str(session.id)},
    )
    session.access_jti = decode_token(new_access)["jti"]
    session.last_activity_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify({"access_token": new_access, "user": user.to_dict()}), 200


@auth_bp.post("/security-setup")
@active_session_required
def security_setup():
    data = request.get_json(silent=True) or {}
    user = User.query.get(get_jwt_identity())
    pin = str(data.get("pin", "")).strip()
    biometric_enabled = bool(data.get("biometric_enabled", False))

    if pin:
        if not pin.isdigit() or len(pin) != 4:
            return jsonify({"error": "Security PIN must be exactly 4 digits."}), 400
        user.pin_hash = bcrypt.generate_password_hash(pin).decode("utf-8")

    user.biometric_enabled = biometric_enabled
    db.session.commit()
    log_audit_event(
        action="AUTH_SECURITY_SETUP",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
        details={"biometric_enabled": biometric_enabled, "pin_updated": bool(pin)},
    )
    return jsonify({"message": "Security preferences updated.", "user": user.to_dict()}), 200


@auth_bp.post("/verify-pin")
@active_session_required
def verify_pin():
    data = request.get_json(silent=True) or {}
    pin = str(data.get("pin", "")).strip()
    user = User.query.get(get_jwt_identity())
    if not user.pin_hash:
        return jsonify({"error": "PIN lock is not configured for this account."}), 400
    if not bcrypt.check_password_hash(user.pin_hash, pin):
        log_audit_event(
            action="AUTH_PIN_UNLOCK",
            resource_type="user",
            resource_id=str(user.id),
            status="FAILURE",
            user=user,
        )
        return jsonify({"error": "Incorrect 4-digit PIN."}), 401
    log_audit_event(
        action="AUTH_PIN_UNLOCK",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
    )
    return jsonify({"verified": True}), 200


@auth_bp.post("/change-password")
@active_session_required
def change_password():
    data = request.get_json(silent=True) or {}
    current_pw = str(data.get("current_password", ""))
    new_pw = str(data.get("new_password", ""))
    user = User.query.get(get_jwt_identity())

    if not bcrypt.check_password_hash(user.password_hash, current_pw):
        return jsonify({"error": "Current password is incorrect."}), 400
    if len(new_pw) < 8:
        return jsonify({"error": "New password must be at least 8 characters long."}), 400
    if current_pw == new_pw:
        return jsonify({"error": "New password must differ from current password."}), 400

    user.password_hash = bcrypt.generate_password_hash(new_pw).decode("utf-8")
    user.password_changed_at = datetime.now(timezone.utc)
    db.session.commit()
    log_audit_event(
        action="AUTH_PASSWORD_CHANGE",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
    )
    return jsonify({"message": "Password changed successfully."}), 200


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    channel = str(data.get("channel", "email")).strip().lower()
    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "No clinician account found for that email."}), 404

    otp_meta = OtpService.dispatch_otp(user, channel=channel, purpose="password_reset")
    log_audit_event(
        action="AUTH_FORGOT_PASSWORD",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
        details={"channel": channel},
    )
    return jsonify({"message": "Password reset code sent.", "otp": otp_meta}), 200


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    code = str(data.get("code", "")).strip()
    new_pw = str(data.get("new_password", ""))

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({"error": "Account not found."}), 404
    if len(new_pw) < 8:
        return jsonify({"error": "Password must be at least 8 characters long."}), 400

    ok, err = OtpService.verify_otp(user, code, purpose="password_reset")
    if not ok:
        return jsonify({"error": err}), 400

    user.password_hash = bcrypt.generate_password_hash(new_pw).decode("utf-8")
    user.password_changed_at = datetime.now(timezone.utc)
    db.session.commit()
    AuthService.revoke_all_sessions(user, reason="password_reset")
    log_audit_event(
        action="AUTH_PASSWORD_RESET",
        resource_type="user",
        resource_id=str(user.id),
        user=user,
    )
    return jsonify({"message": "Password reset complete. Sign in with your new password."}), 200


@auth_bp.post("/logout")
@jwt_required()
def logout():
    payload = get_jwt()
    user = User.query.get(get_jwt_identity())
    session = UserSession.query.filter_by(id=payload.get("sid")).first()
    if session and not session.is_revoked:
        session.is_revoked = True
        session.revoked_reason = "user_logout"
        for jti, ttype in ((session.access_jti, "access"), (session.refresh_jti, "refresh")):
            if not TokenBlacklist.query.filter_by(jti=jti).first():
                db.session.add(
                    TokenBlacklist(
                        jti=jti,
                        token_type=ttype,
                        user_id=session.user_id,
                        reason="user_logout",
                        expires_at=session.expires_at,
                    )
                )
        db.session.commit()
    log_audit_event(
        action="AUTH_LOGOUT",
        resource_type="session",
        resource_id=str(session.id) if session else None,
        user=user,
    )
    return jsonify({"message": "Logged out cleanly."}), 200


@auth_bp.post("/logout-all")
@active_session_required
def logout_all():
    user = User.query.get(get_jwt_identity())
    revoked_count = AuthService.revoke_all_sessions(user, reason="remote_logout_all")
    return jsonify({
        "message": "Logged out from all devices.",
        "revoked_sessions": revoked_count,
    }), 200
