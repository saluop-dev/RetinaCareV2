from flask import Blueprint, jsonify
from flask_jwt_extended import get_jwt, get_jwt_identity
from app.middleware.auth_middleware import active_session_required
from app.models import AuditLog, UserSession

session_bp = Blueprint("sessions", __name__, url_prefix="/api/v1")


@session_bp.get("/sessions")
@active_session_required
def list_sessions():
    user_id = get_jwt_identity()
    current_jti = get_jwt().get("jti")
    sessions = (
        UserSession.query.filter_by(user_id=user_id)
        .order_by(UserSession.created_at.desc())
        .limit(20)
        .all()
    )
    return jsonify({"sessions": [s.to_dict(current_jti=current_jti) for s in sessions]}), 200


@session_bp.get("/audit-logs")
@active_session_required
def list_audit_logs():
    user_id = get_jwt_identity()
    payload = get_jwt()
    query = AuditLog.query
    if payload.get("role") != "admin":
        query = query.filter_by(user_id=user_id)
    logs = query.order_by(AuditLog.created_at.desc()).limit(50).all()
    return jsonify({"audit_logs": [entry.to_dict() for entry in logs]}), 200
