from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from app.extensions import db
from app.middleware.auth_middleware import log_audit_event, role_required
from app.models import Patient, User
from app.services.patient_service import PatientService

patient_bp = Blueprint("patients", __name__, url_prefix="/api/v1/patients")


@patient_bp.get("")
@role_required("clinician", "ophthalmologist", "admin")
def list_patients():
    query = str(request.args.get("q", "")).strip().lower()
    diabetes_type = str(request.args.get("diabetes_type", "")).strip()

    q = Patient.query
    if diabetes_type and diabetes_type != "All":
        q = q.filter(Patient.diabetes_type == diabetes_type)
    if query:
        like_term = f"%{query}%"
        q = q.filter(
            db.or_(
                Patient.full_name.ilike(like_term),
                Patient.patient_code.ilike(like_term),
            )
        )

    patients = q.order_by(Patient.updated_at.desc()).all()
    return jsonify({"patients": [p.to_dict() for p in patients]}), 200


@patient_bp.post("")
@role_required("clinician", "ophthalmologist", "admin")
def create_patient():
    actor = User.query.get(get_jwt_identity())
    body, status = PatientService.create_patient(request.get_json(silent=True) or {}, actor)
    return jsonify(body), status


@patient_bp.get("/<patient_id>")
@role_required("clinician", "ophthalmologist", "admin")
def get_patient(patient_id: str):
    patient = Patient.query.get(patient_id)
    if not patient:
        return jsonify({"error": "Patient record not found."}), 404
    actor = User.query.get(get_jwt_identity())
    log_audit_event(
        action="PATIENT_VIEW",
        resource_type="patient",
        resource_id=str(patient.id),
        user=actor,
        details={"patient_code": patient.patient_code},
    )
    return jsonify({"patient": patient.to_dict()}), 200


@patient_bp.put("/<patient_id>")
@role_required("clinician", "ophthalmologist", "admin")
def update_patient(patient_id: str):
    actor = User.query.get(get_jwt_identity())
    body, status = PatientService.update_patient(patient_id, request.get_json(silent=True) or {}, actor)
    return jsonify(body), status
