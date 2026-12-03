-- ============================================================================
-- RetinaCare — Diabetic Retinopathy Screening System
-- PostgreSQL 15+ Schema (Amazon RDS Ready)
-- Covers User Stories: CC-01, CC-02, CC-03, CC-04, CC-05, CC-51, CC-52, CC-55
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ROLES (RBAC: CC-01, CC-02)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(40) NOT NULL UNIQUE,
    description     TEXT NOT NULL,
    permissions     JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO roles (name, description, permissions) VALUES
    ('clinician', 'Primary screening clinician managing patient demographics and intake', '["patient:create", "patient:read", "patient:update", "session:manage"]'::jsonb),
    ('ophthalmologist', 'Specialist clinician with full patient record view and edit privileges', '["patient:create", "patient:read", "patient:update", "session:manage"]'::jsonb),
    ('admin', 'System administrator for role oversight and audit log review', '["patient:create", "patient:read", "patient:update", "session:manage", "audit:read", "user:manage"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. USERS (CC-01, CC-02, CC-03, CC-51, CC-52)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name               VARCHAR(120) NOT NULL,
    email                   VARCHAR(255) NOT NULL UNIQUE,
    phone_number            VARCHAR(32) UNIQUE,
    medical_license_id      VARCHAR(64) NOT NULL UNIQUE,
    clinic_name             VARCHAR(160) NOT NULL DEFAULT 'RetinaCare Screening Clinic',
    password_hash           VARCHAR(255) NOT NULL,
    role_id                 INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    is_verified             BOOLEAN NOT NULL DEFAULT FALSE,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    pin_hash                VARCHAR(255),
    biometric_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
    failed_login_attempts   INTEGER NOT NULL DEFAULT 0,
    locked_until            TIMESTAMPTZ,
    password_changed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at           TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users (role_id);

-- ----------------------------------------------------------------------------
-- 3. OTP VERIFICATIONS (CC-52 Account Activation & CC-51 Password Reset)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS otp_verifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel         VARCHAR(16) NOT NULL CHECK (channel IN ('email', 'sms')),
    destination     VARCHAR(255) NOT NULL,
    purpose         VARCHAR(32) NOT NULL CHECK (purpose IN ('account_activation', 'password_reset')),
    code_hash       VARCHAR(128) NOT NULL,
    attempts        INTEGER NOT NULL DEFAULT 0,
    max_attempts    INTEGER NOT NULL DEFAULT 5,
    expires_at      TIMESTAMPTZ NOT NULL,
    consumed_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_user_purpose ON otp_verifications (user_id, purpose, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. PATIENTS (CC-04 Create Patient, CC-05 View / Update Patient)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_code            VARCHAR(32) NOT NULL UNIQUE,
    full_name               VARCHAR(140) NOT NULL,
    age                     INTEGER NOT NULL CHECK (age >= 1 AND age <= 125),
    sex                     VARCHAR(16) NOT NULL CHECK (sex IN ('Male', 'Female', 'Other')),
    phone_number            VARCHAR(32),
    diabetes_type           VARCHAR(32) NOT NULL CHECK (diabetes_type IN ('Type 1', 'Type 2', 'Gestational', 'Prediabetes')),
    diabetes_duration_years NUMERIC(4,1) NOT NULL CHECK (diabetes_duration_years >= 0 AND diabetes_duration_years <= 100),
    hba1c_percentage        NUMERIC(4,1) CHECK (hba1c_percentage >= 3.0 AND hba1c_percentage <= 25.0),
    treatment_regimen       VARCHAR(160),
    clinical_notes          TEXT,
    created_by              UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    updated_by              UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_code ON patients (patient_code);
CREATE INDEX IF NOT EXISTS idx_patients_created_by ON patients (created_by);
CREATE INDEX IF NOT EXISTS idx_patients_name ON patients (LOWER(full_name));

-- ----------------------------------------------------------------------------
-- 5. USER SESSIONS & TOKEN BLACKLIST (CC-02, CC-51, CC-55)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_sessions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_jti          VARCHAR(64) NOT NULL UNIQUE,
    refresh_jti         VARCHAR(64) NOT NULL UNIQUE,
    device_name         VARCHAR(120) NOT NULL DEFAULT 'Mobile Device',
    device_os           VARCHAR(64) NOT NULL DEFAULT 'Flutter',
    ip_address          INET,
    is_revoked          BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_reason      VARCHAR(64),
    last_activity_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at          TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_active ON user_sessions (user_id, is_revoked, expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_access_jti ON user_sessions (access_jti);
CREATE INDEX IF NOT EXISTS idx_sessions_refresh_jti ON user_sessions (refresh_jti);

CREATE TABLE IF NOT EXISTS token_blacklist (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    jti             VARCHAR(64) NOT NULL UNIQUE,
    token_type      VARCHAR(16) NOT NULL CHECK (token_type IN ('access', 'refresh')),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason          VARCHAR(64) NOT NULL DEFAULT 'revoked',
    revoked_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_token_blacklist_jti ON token_blacklist (jti);

-- ----------------------------------------------------------------------------
-- 6. AUDIT LOGS (Auth & Patient Actions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email     VARCHAR(255),
    actor_role      VARCHAR(40),
    action          VARCHAR(64) NOT NULL,
    resource_type   VARCHAR(40) NOT NULL,
    resource_id     VARCHAR(64),
    status          VARCHAR(16) NOT NULL CHECK (status IN ('SUCCESS', 'FAILURE')),
    ip_address      INET,
    details         JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_user_created ON audit_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action_created ON audit_logs (action, created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. AUTOMATIC updated_at TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_patients_updated_at ON patients;
CREATE TRIGGER trg_patients_updated_at
    BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
