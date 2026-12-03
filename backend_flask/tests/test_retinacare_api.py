import os
import tempfile
import unittest
from app import create_app
from app.config import Config
from app.extensions import db
from app.models import Role


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_SECRET_KEY = "test-only-ephemeral-signing-key-32-bytes"
    SESSION_INACTIVITY_MINUTES = 15


class RetinaCareApiTestCase(unittest.TestCase):
    def setUp(self):
        os.environ["OTP_PROVIDER"] = "mock"
        self.app = create_app(TestConfig)
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()
            db.session.add(
                Role(
                    name="clinician",
                    description="Primary clinician",
                    permissions=["patient:create", "patient:read", "patient:update"],
                )
            )
            db.session.add(
                Role(
                    name="ophthalmologist",
                    description="Ophthalmologist",
                    permissions=["patient:create", "patient:read", "patient:update"],
                )
            )
            db.session.commit()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def test_full_8_stories_end_to_end(self):
        # CC-01: Register clinician
        reg_res = self.client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Dr. Maya Lin",
                "email": "maya.lin@retinacare.org",
                "phone_number": "+14155550199",
                "medical_license_id": "MD-OPHTH-4410",
                "role": "clinician",
                "otp_channel": "email",
                "password": "StrongPassword!2026",
            },
        )
        self.assertEqual(reg_res.status_code, 201)
        otp_code = reg_res.get_json()["otp"]["preview_code"]
        self.assertEqual(len(otp_code), 6)

        # CC-52: Verify OTP
        verify_res = self.client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "maya.lin@retinacare.org", "code": otp_code},
        )
        self.assertEqual(verify_res.status_code, 200)

        # CC-02: Login
        login_res = self.client.post(
            "/api/v1/auth/login",
            json={"email": "maya.lin@retinacare.org", "password": "StrongPassword!2026"},
        )
        self.assertEqual(login_res.status_code, 200)
        access_token = login_res.get_json()["access_token"]
        headers = {"Authorization": f"Bearer {access_token}"}

        # CC-03: PIN & Biometric setup + verification
        sec_res = self.client.post(
            "/api/v1/auth/security-setup",
            headers=headers,
            json={"pin": "4829", "biometric_enabled": True},
        )
        self.assertEqual(sec_res.status_code, 200)
        pin_res = self.client.post("/api/v1/auth/verify-pin", headers=headers, json={"pin": "4829"})
        self.assertEqual(pin_res.status_code, 200)

        # CC-04: Create patient
        create_patient_res = self.client.post(
            "/api/v1/patients",
            headers=headers,
            json={
                "patient_code": "RC-2026-0001",
                "full_name": "Arthur Pendelton",
                "age": 62,
                "sex": "Male",
                "diabetes_type": "Type 2",
                "diabetes_duration_years": 14,
                "hba1c_percentage": 7.8,
            },
        )
        self.assertEqual(create_patient_res.status_code, 201)
        patient_id = create_patient_res.get_json()["patient"]["id"]

        # CC-05: View & Update patient
        update_res = self.client.put(
            f"/api/v1/patients/{patient_id}",
            headers=headers,
            json={"hba1c_percentage": 7.2},
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(update_res.get_json()["patient"]["hba1c_percentage"], 7.2)

        # CC-51: Change password
        chg_res = self.client.post(
            "/api/v1/auth/change-password",
            headers=headers,
            json={"current_password": "StrongPassword!2026", "new_password": "NewPassword!2027"},
        )
        self.assertEqual(chg_res.status_code, 200)

        # CC-55: Logout from all devices revokes token
        logout_all_res = self.client.post("/api/v1/auth/logout-all", headers=headers)
        self.assertEqual(logout_all_res.status_code, 200)
        after_revoke = self.client.get("/api/v1/patients", headers=headers)
        self.assertEqual(after_revoke.status_code, 401)


if __name__ == "__main__":
    unittest.main()
