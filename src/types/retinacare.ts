export type MobileScreenId =
  | 'splash'
  | 'onboarding'
  | 'login'
  | 'register'
  | 'otp-verification'
  | 'forgot-password'
  | 'reset-password'
  | 'security-setup'
  | 'pin-lock'
  | 'home-patients'
  | 'add-patient'
  | 'patient-profile'
  | 'settings'
  | 'change-password'
  | 'session-expired';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  medical_license_id: string;
  clinic_name: string;
  role: 'clinician' | 'ophthalmologist' | 'admin';
  permissions: string[];
  is_verified: boolean;
  has_pin: boolean;
  biometric_enabled: boolean;
  last_login_at: string | null;
}

export interface PatientRecord {
  id: string;
  patient_code: string;
  full_name: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  phone_number: string | null;
  diabetes_type: 'Type 1' | 'Type 2' | 'Gestational' | 'Prediabetes';
  diabetes_duration_years: number;
  hba1c_percentage: number | null;
  treatment_regimen: string | null;
  clinical_notes: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionItem {
  id: string;
  device_name: string;
  device_os: string;
  ip_address: string;
  is_revoked: boolean;
  revoked_reason: string | null;
  is_current?: boolean;
  last_activity_at: string;
  expires_at?: string;
  created_at?: string;
}

export interface AuditLogItem {
  id: string;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: 'SUCCESS' | 'FAILURE';
  ip_address: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface OtpInboxItem {
  id: string;
  channel: 'email' | 'sms';
  destination: string;
  purpose: 'account_activation' | 'password_reset';
  code: string;
  consumed: boolean;
  expires_at: string;
  created_at: string;
}

export interface DeliverableTreeItem {
  path: string;
  size: number;
  group: string;
}
