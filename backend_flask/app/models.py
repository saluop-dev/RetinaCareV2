import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import JSONB, UUID
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(40), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=False)
    permissions = db.Column(JSONB, nullable=False, default=list)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    phone_number = db.Column(db.String(32), unique=True, nullable=True)
    medical_license_id = db.Column(db.String(64), unique=True, nullable=False)
    clinic_name = db.Column(db.String(160), nullable=False, default="RetinaCare Screening Clinic")
    password_hash = db.Column(db.String(255), nullable=False)
    role_id = db.Column(db.Integer, db.ForeignKey("roles.id"), nullable=False)
    is_verified = db.Column(db.Boolean, nullable=False, default=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    pin_hash = db.Column(db.String(255), nullable=True)
    biometric_enabled = db.Column(db.Boolean, nullable=False, default=False)
    failed_login_attempts = db.Column(db.Integer, nullable=False, default=0)
    locked_until = db.Column(db.DateTime(timezone=True), nullable=True)
    password_changed_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    last_login_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    role = db.relationship("Role", lazy="joined")

    def to_dict(self):
        return {
            "id": str(self.id),
            "full_name": self.full_name,
            "email": self.email,
            "phone_number": self.phone_number,
            "medical_license_id": self.medical_license_id,
            "clinic_name": self.clinic_name,
            "role": self.role.name if self.role else "clinician",
            "permissions": self.role.permissions if self.role else [],
            "is_verified": self.is_verified,
            "has_pin": bool(self.pin_hash),
            "biometric_enabled": self.biometric_enabled,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
        }


class OtpVerification(db.Model):
    __tablename__ = "otp_verifications"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    channel = db.Column(db.String(16), nullable=False)
    destination = db.Column(db.String(255), nullable=False)
    purpose = db.Column(db.String(32), nullable=False)
    code_hash = db.Column(db.String(128), nullable=False)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    max_attempts = db.Column(db.Integer, nullable=False, default=5)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    consumed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)


class Patient(db.Model):
    __tablename__ = "patients"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(140), nullable=False)
    age = db.Column(db.Integer, nullable=False)
    sex = db.Column(db.String(16), nullable=False)
    phone_number = db.Column(db.String(32), nullable=True)
    diabetes_type = db.Column(db.String(32), nullable=False)
    diabetes_duration_years = db.Column(db.Numeric(4, 1), nullable=False)
    hba1c_percentage = db.Column(db.Numeric(4, 1), nullable=True)
    treatment_regimen = db.Column(db.String(160), nullable=True)
    clinical_notes = db.Column(db.Text, nullable=True)
    created_by = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id"), nullable=False)
    updated_by = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": str(self.id),
            "patient_code": self.patient_code,
            "full_name": self.full_name,
            "age": self.age,
            "sex": self.sex,
            "phone_number": self.phone_number,
            "diabetes_type": self.diabetes_type,
            "diabetes_duration_years": float(self.diabetes_duration_years),
            "hba1c_percentage": float(self.hba1c_percentage) if self.hba1c_percentage is not None else None,
            "treatment_regimen": self.treatment_regimen,
            "clinical_notes": self.clinical_notes,
            "created_by": str(self.created_by),
            "updated_by": str(self.updated_by) if self.updated_by else None,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class UserSession(db.Model):
    __tablename__ = "user_sessions"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    access_jti = db.Column(db.String(64), unique=True, nullable=False, index=True)
    refresh_jti = db.Column(db.String(64), unique=True, nullable=False, index=True)
    device_name = db.Column(db.String(120), nullable=False, default="Mobile Device")
    device_os = db.Column(db.String(64), nullable=False, default="Flutter")
    ip_address = db.Column(db.String(64), nullable=True)
    is_revoked = db.Column(db.Boolean, nullable=False, default=False)
    revoked_reason = db.Column(db.String(64), nullable=True)
    last_activity_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self, current_jti=None):
        return {
            "id": str(self.id),
            "device_name": self.device_name,
            "device_os": self.device_os,
            "ip_address": self.ip_address,
            "is_revoked": self.is_revoked,
            "revoked_reason": self.revoked_reason,
            "is_current": current_jti == self.access_jti,
            "last_activity_at": self.last_activity_at.isoformat(),
            "expires_at": self.expires_at.isoformat(),
            "created_at": self.created_at.isoformat(),
        }


class TokenBlacklist(db.Model):
    __tablename__ = "token_blacklist"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    jti = db.Column(db.String(64), unique=True, nullable=False, index=True)
    token_type = db.Column(db.String(16), nullable=False)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    reason = db.Column(db.String(64), nullable=False, default="revoked")
    revoked_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_email = db.Column(db.String(255), nullable=True)
    actor_role = db.Column(db.String(40), nullable=True)
    action = db.Column(db.String(64), nullable=False)
    resource_type = db.Column(db.String(40), nullable=False)
    resource_id = db.Column(db.String(64), nullable=True)
    status = db.Column(db.String(16), nullable=False)
    ip_address = db.Column(db.String(64), nullable=True)
    details = db.Column(JSONB, nullable=False, default=dict)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": str(self.id),
            "actor_email": self.actor_email,
            "actor_role": self.actor_role,
            "action": self.action,
            "resource_type": self.resource_type,
            "resource_id": self.resource_id,
            "status": self.status,
            "ip_address": self.ip_address,
            "details": self.details,
            "created_at": self.created_at.isoformat(),
        }
