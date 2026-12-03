# RetinaCare — Authentication, Security & Patient Management Module

Production implementation of the 8 core access, security, and patient profile user stories from the **RetinaCare Final Year Project (Diabetic Retinopathy Detection and Classification)**.

## Scope (Exactly 8 User Stories)

| ID | User Story | Backend Endpoints | Mobile Screens |
| :--- | :--- | :--- | :--- |
| **CC-01** | Register Clinician Account & Role Assignment | `POST /api/v1/auth/register` | `RegisterScreen` |
| **CC-02** | Secure Login (JWT + RBAC) | `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh` | `LoginScreen` |
| **CC-03** | PIN / Biometric Fingerprint Lock | `POST /api/v1/auth/security-setup`, `POST /api/v1/auth/verify-pin` | `SecuritySetupScreen`, `PinLockScreen` |
| **CC-04** | Create Patient Profile | `POST /api/v1/patients` | `AddPatientScreen` |
| **CC-05** | View / Update Patient | `GET /api/v1/patients`, `GET /api/v1/patients/:id`, `PUT /api/v1/patients/:id` | `HomePatientListScreen`, `PatientProfileScreen` |
| **CC-51** | Logout / Change / Reset Password | `POST /api/v1/auth/logout`, `POST /api/v1/auth/change-password`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password` | `LogoutDialog`, `ChangePasswordScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen` |
| **CC-52** | OTP Verification (Email / SMS) | `POST /api/v1/auth/verify-otp`, `POST /api/v1/auth/resend-otp` | `OtpVerificationScreen` |
| **CC-55** | Session Expiry + Logout All Devices | `GET /api/v1/sessions`, `POST /api/v1/auth/logout-all` | `SettingsScreen`, `SessionExpiredScreen` |

## Project Folder Structure

```text
├── database/
│   └── schema.sql                       # PostgreSQL (Amazon RDS) DDL + RBAC seed roles
├── backend_flask/
│   ├── requirements.txt
│   ├── .env.example
│   ├── run.py
│   └── app/
│       ├── __init__.py                  # App factory, JWT hooks, error handlers
│       ├── config.py                    # Environment configuration
│       ├── extensions.py                # SQLAlchemy, JWTManager, Bcrypt
│       ├── models.py                    # Relational models matching schema.sql
│       ├── middleware/
│       │   └── auth_middleware.py       # JWT blacklist, inactivity expiry, RBAC, audit logger
│       ├── services/
│       │   ├── otp_service.py           # Mockable Email & SMS OTP delivery + SHA-256 verification
│       │   ├── auth_service.py          # Registration, login, password reset, remote logout
│       │   └── patient_service.py       # Patient profile create, list, view, update
│       └── routes/
│           ├── auth_routes.py
│           ├── patient_routes.py
│           └── session_routes.py
├── mobile_flutter/
│   ├── pubspec.yaml
│   └── lib/
│       ├── main.dart
│       ├── app/                         # Router & clinical theme
│       ├── core/                        # Dio JWT interceptor, SecureStorage, LocalAuth, InactivityMonitor
│       ├── data/                        # Models & Repositories
│       └── presentation/                # MVVM ViewModels + all 16 UI Screens
├── docs/
│   ├── RetinaCare.postman_collection.json
│   └── openapi.yaml
└── src/ & server.ts                     # Interactive Live Preview Web App + Express Mirror API
```

## Setup Instructions

### 1. PostgreSQL (Amazon RDS or Local)
```bash
psql -h <RDS_ENDPOINT> -U postgres -d retinacare -f database/schema.sql
```

### 2. Python Flask Backend
```bash
cd backend_flask
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your RDS DATABASE_URL and strong JWT_SECRET_KEY
python run.py
```

### 3. Flutter Mobile Application (MVVM / Clean Architecture)
```bash
cd mobile_flutter
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:5000/api/v1
```

### 4. Postman Collection
Import `docs/RetinaCare.postman_collection.json` into Postman. Executing `CC-02 Login` automatically populates `access_token` and `refresh_token` collection variables for protected endpoints.
