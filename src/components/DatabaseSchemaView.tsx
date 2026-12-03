import React, { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';

const SCHEMA_TABLES = [
  {
    name: 'roles',
    purpose: 'RBAC definitions (clinician, ophthalmologist, admin)',
    columns: ['id SERIAL PK', 'name VARCHAR(40) UNIQUE', 'description TEXT', 'permissions JSONB'],
  },
  {
    name: 'users',
    purpose: 'Clinician accounts, credentials, PIN hash, biometric flag',
    columns: [
      'id UUID PK',
      'full_name VARCHAR(120)',
      'email VARCHAR(255) UNIQUE',
      'medical_license_id VARCHAR(64) UNIQUE',
      'password_hash VARCHAR(255)',
      'role_id INTEGER FK -> roles.id',
      'is_verified BOOLEAN',
      'pin_hash VARCHAR(255)',
      'biometric_enabled BOOLEAN',
    ],
  },
  {
    name: 'otp_verifications',
    purpose: 'Email & SMS OTP verification hashes with expiry and attempt cap',
    columns: [
      'id UUID PK',
      'user_id UUID FK -> users.id',
      'channel (email | sms)',
      'purpose (account_activation | password_reset)',
      'code_hash VARCHAR(128)',
      'expires_at TIMESTAMPTZ',
    ],
  },
  {
    name: 'patients',
    purpose: 'Diabetic patient demographics and clinical diabetes history (CC-04, CC-05)',
    columns: [
      'id UUID PK',
      'patient_code VARCHAR(32) UNIQUE',
      'full_name VARCHAR(140)',
      'age INTEGER',
      'sex (Male | Female | Other)',
      'diabetes_type VARCHAR(32)',
      'diabetes_duration_years NUMERIC(4,1)',
      'hba1c_percentage NUMERIC(4,1)',
      'created_by UUID FK -> users.id',
    ],
  },
  {
    name: 'user_sessions',
    purpose: 'Device session tracking for inactivity expiry & remote logout (CC-55)',
    columns: [
      'id UUID PK',
      'user_id UUID FK -> users.id',
      'access_jti VARCHAR(64) UNIQUE',
      'refresh_jti VARCHAR(64) UNIQUE',
      'is_revoked BOOLEAN',
      'last_activity_at TIMESTAMPTZ',
    ],
  },
  {
    name: 'token_blacklist',
    purpose: 'Revoked JWT JTI registry for immediate access & refresh rejection',
    columns: ['id UUID PK', 'jti VARCHAR(64) UNIQUE', 'token_type (access | refresh)', 'reason VARCHAR(64)'],
  },
  {
    name: 'audit_logs',
    purpose: 'Immutable trail of authentication & patient profile actions',
    columns: ['id UUID PK', 'user_id UUID FK -> users.id', 'action VARCHAR(64)', 'resource_type VARCHAR(40)', 'status (SUCCESS | FAILURE)'],
  },
];

export const DatabaseSchemaView: React.FC = () => {
  const [sql, setSql] = useState('');

  useEffect(() => {
    apiClient.getDeliverableFile('database/schema.sql').then((res) => setSql(res.content));
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">PostgreSQL (Amazon RDS) Relational Schema</h2>
            <p className="mt-1 text-sm text-slate-500">
              7 normalized tables covering RBAC, OTP verification, patient profiles, session revocation, and audit logging.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">database/schema.sql</span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SCHEMA_TABLES.map((t) => (
            <div key={t.name} className="rounded-xl border border-slate-200 p-4">
              <div className="font-mono text-sm font-bold text-[#0D6E6E]">{t.name}</div>
              <p className="mt-1 text-xs text-slate-500">{t.purpose}</p>
              <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-700">
                {t.columns.map((col) => (
                  <li key={col}>{col}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
        <div className="border-b border-slate-800 px-5 py-3 font-mono text-xs text-slate-300">
          database/schema.sql
        </div>
        <pre className="max-h-[460px] overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-100">
          {sql || 'Loading PostgreSQL DDL...'}
        </pre>
      </section>
    </div>
  );
};
