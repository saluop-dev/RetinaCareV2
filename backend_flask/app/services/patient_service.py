from app.extensions import db
from app.middleware.auth_middleware import log_audit_event
from app.models import Patient, User


class PatientService:
    VALID_SEX = {"Male", "Female", "Other"}
    VALID_DIABETES_TYPES = {"Type 1", "Type 2", "Gestational", "Prediabetes"}

    @classmethod
    def create_patient(cls, payload: dict, actor: User) -> tuple[dict, int]:
        required = ["patient_code", "full_name", "age", "sex", "diabetes_type", "diabetes_duration_years"]
        for field in required:
            if payload.get(field) is None or str(payload.get(field)).strip() == "":
                return {"error": f"{field} is required."}, 400

        code = str(payload["patient_code"]).strip().upper()
        if Patient.query.filter_by(patient_code=code).first():
            return {"error": "A patient with this Patient ID already exists."}, 409

        try:
            age = int(payload["age"])
            duration = float(payload["diabetes_duration_years"])
        except (TypeError, ValueError):
            return {"error": "Age and diabetes duration must be valid numbers."}, 400

        if age < 1 or age > 125:
            return {"error": "Age must be between 1 and 125."}, 400
        if duration < 0 or duration > 100:
            return {"error": "Diabetes duration must be between 0 and 100 years."}, 400

        sex = str(payload["sex"]).strip()
        if sex not in cls.VALID_SEX:
            return {"error": "Sex must be Male, Female, or Other."}, 400

        diabetes_type = str(payload["diabetes_type"]).strip()
        if diabetes_type not in cls.VALID_DIABETES_TYPES:
            return {"error": "Invalid diabetes type."}, 400

        hba1c = payload.get("hba1c_percentage")
        if hba1c is not None and str(hba1c).strip() != "":
            hba1c = float(hba1c)
        else:
            hba1c = None

        patient = Patient(
            patient_code=code,
            full_name=str(payload["full_name"]).strip(),
            age=age,
            sex=sex,
            phone_number=str(payload.get("phone_number", "")).strip() or None,
            diabetes_type=diabetes_type,
            diabetes_duration_years=duration,
            hba1c_percentage=hba1c,
            treatment_regimen=str(payload.get("treatment_regimen", "")).strip() or None,
            clinical_notes=str(payload.get("clinical_notes", "")).strip() or None,
            created_by=actor.id,
            updated_by=actor.id,
        )
        db.session.add(patient)
        db.session.commit()

        log_audit_event(
            action="PATIENT_CREATE",
            resource_type="patient",
            resource_id=str(patient.id),
            user=actor,
            details={"patient_code": patient.patient_code},
        )
        return {"patient": patient.to_dict()}, 201

    @classmethod
    def update_patient(cls, patient_id: str, payload: dict, actor: User) -> tuple[dict, int]:
        patient = Patient.query.get(patient_id)
        if not patient:
            return {"error": "Patient record not found."}, 404

        if "full_name" in payload and str(payload["full_name"]).strip():
            patient.full_name = str(payload["full_name"]).strip()
        if "age" in payload:
            age = int(payload["age"])
            if age < 1 or age > 125:
                return {"error": "Age must be between 1 and 125."}, 400
            patient.age = age
        if "sex" in payload:
            sex = str(payload["sex"]).strip()
            if sex not in cls.VALID_SEX:
                return {"error": "Invalid sex value."}, 400
            patient.sex = sex
        if "diabetes_type" in payload:
            dtype = str(payload["diabetes_type"]).strip()
            if dtype not in cls.VALID_DIABETES_TYPES:
                return {"error": "Invalid diabetes type."}, 400
            patient.diabetes_type = dtype
        if "diabetes_duration_years" in payload:
            patient.diabetes_duration_years = float(payload["diabetes_duration_years"])
        if "hba1c_percentage" in payload:
            val = payload["hba1c_percentage"]
            patient.hba1c_percentage = float(val) if val is not None and str(val).strip() != "" else None
        if "phone_number" in payload:
            patient.phone_number = str(payload["phone_number"]).strip() or None
        if "treatment_regimen" in payload:
            patient.treatment_regimen = str(payload["treatment_regimen"]).strip() or None
        if "clinical_notes" in payload:
            patient.clinical_notes = str(payload["clinical_notes"]).strip() or None

        patient.updated_by = actor.id
        db.session.commit()

        log_audit_event(
            action="PATIENT_UPDATE",
            resource_type="patient",
            resource_id=str(patient.id),
            user=actor,
            details={"patient_code": patient.patient_code},
        )
        return {"patient": patient.to_dict()}, 200
