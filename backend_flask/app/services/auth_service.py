import uuid
from datetime import datetime, timedelta, timezone
from flask import current_app, request
from flask_jwt_extended import create_access_token, create_refresh_token, decode_token
from app.extensions import bcrypt, db
from app.middleware.auth_middleware import log_audit_event
from app.models import Role, TokenBlacklist, User, UserSession
from app.services.otp_service import OtpService


class AuthService:
    @staticmethod
    def register_clinician(payload: dict) -> tuple[dict, int]:
        required = ["full_name", "email", "medical_license_id", "password"]
        for field in required:
            if not str(payload.get(field, "")).strip():
                return {"error": f"{field} is required."}, 400

        email = payload["email"].strip().lower()
        if User.query.filter_by(email=email).first():
            return {"error": "An account with this email already exists."}, 409

        license_id = payload["medical_license_id"].strip().upper()
        if User.query.filter_by(medical_license_id=license_id).first():
            return {"error": "This medical license ID is already registered."}, 409

        phone = payload.get("phone_number")
        if phone:
            phone = phone.strip()
            if User.query.filter_by(phone_number=phone).first():
                return {"error": "This phone number is already registered."}, 409

        password = payload["password"]
        if len(password) < 8:
            return {"error": "Password must be at least 8 characters long."}, 400

        requested_role = payload.get("role", "clinician").strip().lower()
        if requested_role not in ("clinician", "ophthalmologist"):
            requested_role = "clinician"

        role = Role.query.filter_by(name=requested_role).first()
        if not role:
            return {"error": "Requested role is not configured."}, 400

        user = User(
            full_name=payload["full_name"].strip(),
            email=email,
            phone_number=phone,
            medical_license_id=license_id,
            clinic_name=payload.get("clinic_name", "RetinaCare Screening Clinic").strip(),
            password_hash=bcrypt.generate_password_hash(password).decode("utf-8"),
            role_id=role.id,
            is_verified=False,
        )
        db.session.add(user)
        db.session.commit()

        channel = payload.get("otp_channel", "email").lower()
        if channel == "sms" and not phone:
            channel = "email"

        otp_meta = OtpService.dispatch_otp(user, channel=channel, purpose="account_activation")
        log_audit_event(
            action="AUTH_REGISTER",
            resource_type="user",
            resource_id=str(user.id),
            user=user,
            details={"role": role.name, "otp_channel": channel},
        )
        return {
            "message": "Registration successful. Verify your OTP to activate your account.",
            "user": user.to_dict(),
            "otp": otp_meta,
        }, 201

    @staticmethod
    def verify_account_otp(payload: dict) -> tuple[dict, int]:
        email = str(payload.get("email", "")).strip().lower()
        code = str(payload.get("code", "")).strip()
        if not email or not code:
            return {"error": "Email and 6-digit code are required."}, 400

        user = User.query.filter_by(email=email).first()
        if not user:
            return {"error": "Account not found."}, 404

        ok, err = OtpService.verify_otp(user, code, purpose="account_activation")
        if not ok:
            log_audit_event(
                action="AUTH_OTP_VERIFY",
                resource_type="user",
                resource_id=str(user.id),
                status="FAILURE",
                user=user,
                details={"reason": err},
            )
            return {"error": err}, 400

        user.is_verified = True
        db.session.commit()
        log_audit_event(
            action="AUTH_OTP_VERIFY",
            resource_type="user",
            resource_id=str(user.id),
            user=user,
            details={"purpose": "account_activation"},
        )
        return {"message": "Account activated successfully. You may now sign in.", "user": user.to_dict()}, 200

    @staticmethod
    def login(payload: dict) -> tuple[dict, int]:
        email = str(payload.get("email", "")).strip().lower()
        password = str(payload.get("password", ""))
        if not email or not password:
            return {"error": "Email and password are required."}, 400

        user = User.query.filter_by(email=email).first()
        if not user or not bcrypt.check_password_hash(user.password_hash, password):
            log_audit_event(
                action="AUTH_LOGIN",
                resource_type="user",
                status="FAILURE",
                actor_email=email,
                details={"reason": "invalid_credentials"},
            )
            return {"error": "Invalid email or password."}, 401

        if not user.is_verified:
            return {
                "error": "Account is not verified. Complete OTP verification first.",
                "code": "ACCOUNT_UNVERIFIED",
                "email": user.email,
            }, 403

        session_id = uuid.uuid4()
        additional_claims = {"role": user.role.name, "sid": str(session_id)}
        access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=str(user.id), additional_claims=additional_claims)

        access_jti = decode_token(access_token)["jti"]
        refresh_jti = decode_token(refresh_token)["jti"]
        expires_at = datetime.now(timezone.utc) + current_app.config["JWT_REFRESH_TOKEN_EXPIRES"]

        session = UserSession(
            id=session_id,
            user_id=user.id,
            access_jti=access_jti,
            refresh_jti=refresh_jti,
            device_name=payload.get("device_name", "RetinaCare Mobile"),
            device_os=payload.get("device_os", "Flutter"),
            ip_address=request.remote_addr,
            expires_at=expires_at,
        )
        user.last_login_at = datetime.now(timezone.utc)
        user.failed_login_attempts = 0
        db.session.add(session)
        db.session.commit()

        log_audit_event(
            action="AUTH_LOGIN",
            resource_type="session",
            resource_id=str(session.id),
            user=user,
            details={"device": session.device_name},
        )
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "session_id": str(session.id),
            "inactivity_timeout_minutes": current_app.config["SESSION_INACTIVITY_MINUTES"],
            "user": user.to_dict(),
        }, 200

    @staticmethod
    def revoke_all_sessions(user: User, reason: str = "remote_logout_all") -> int:
        active_sessions = UserSession.query.filter_by(user_id=user.id, is_revoked=False).all()
        count = len(active_sessions)
        for sess in active_sessions:
            sess.is_revoked = True
            sess.revoked_reason = reason
            for jti, ttype in ((sess.access_jti, "access"), (sess.refresh_jti, "refresh")):
                if not TokenBlacklist.query.filter_by(jti=jti).first():
                    db.session.add(
                        TokenBlacklist(
                            jti=jti,
                            token_type=ttype,
                            user_id=user.id,
                            reason=reason,
                            expires_at=sess.expires_at,
                        )
                    )
        db.session.commit()
        log_audit_event(
            action="AUTH_LOGOUT_ALL",
            resource_type="session",
            user=user,
            details={"revoked_sessions": count, "reason": reason},
        )
        return count
