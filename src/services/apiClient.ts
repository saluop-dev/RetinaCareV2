import type {
  AuditLogItem,
  DeliverableTreeItem,
  OtpInboxItem,
  PatientRecord,
  SessionItem,
  UserProfile,
} from '../types/retinacare';

// Tokens are retained strictly in JS memory (never localStorage/sessionStorage).
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setAuthTokens(access: string | null, refresh: string | null) {
  memoryAccessToken = access;
  memoryRefreshToken = refresh;
}

export function getAuthTokens() {
  return { accessToken: memoryAccessToken, refreshToken: memoryRefreshToken };
}

export function onSessionExpired(handler: () => void) {
  sessionExpiredHandler = handler;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  retryRefresh = true,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryAccessToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    if (data?.code === 'SESSION_REVOKED' || data?.code === 'SESSION_EXPIRED') {
      if (retryRefresh && memoryRefreshToken && data?.code !== 'SESSION_REVOKED') {
        const refreshed = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          headers: { Authorization: `Bearer ${memoryRefreshToken}` },
        });
        if (refreshed.ok) {
          const refData = await refreshed.json();
          memoryAccessToken = refData.access_token;
          return requestJson<T>(url, options, false);
        }
      }
      setAuthTokens(null, null);
      if (sessionExpiredHandler) sessionExpiredHandler();
    }
    throw new Error(data?.error || 'Authentication failed.');
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }

  return data as T;
}

export const apiClient = {
  register: (payload: Record<string, unknown>) =>
    requestJson<{
      message: string;
      user: UserProfile;
      otp: { channel: string; destination: string; preview_code: string | null };
    }>('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  verifyOtp: (email: string, code: string) =>
    requestJson<{ message: string; user: UserProfile }>('/api/v1/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),

  resendOtp: (email: string, channel: 'email' | 'sms', purpose: 'account_activation' | 'password_reset') =>
    requestJson<{ message: string; otp: { preview_code: string | null } }>('/api/v1/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email, channel, purpose }),
    }),

  login: (email: string, password: string) =>
    requestJson<{
      access_token: string;
      refresh_token: string;
      session_id: string;
      inactivity_timeout_seconds: number;
      user: UserProfile;
    }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, device_name: 'RetinaCare Clinical Client', device_os: 'Web / Mobile' }),
    }),

  securitySetup: (pin: string, biometricEnabled: boolean) =>
    requestJson<{ message: string; user: UserProfile }>('/api/v1/auth/security-setup', {
      method: 'POST',
      body: JSON.stringify({ pin, biometric_enabled: biometricEnabled }),
    }),

  verifyPin: (pin: string) =>
    requestJson<{ verified: boolean }>('/api/v1/auth/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  verifyBiometric: () =>
    requestJson<{ verified: boolean }>('/api/v1/auth/verify-biometric', { method: 'POST' }),

  changePassword: (currentPassword: string, newPassword: string) =>
    requestJson<{ message: string }>('/api/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    }),

  forgotPassword: (email: string, channel: 'email' | 'sms') =>
    requestJson<{ message: string; otp: { preview_code: string | null } }>('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email, channel }),
    }),

  resetPassword: (email: string, code: string, newPassword: string) =>
    requestJson<{ message: string }>('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, new_password: newPassword }),
    }),

  logout: () => requestJson<{ message: string }>('/api/v1/auth/logout', { method: 'POST' }),

  logoutAll: () =>
    requestJson<{ message: string; revoked_sessions: number }>('/api/v1/auth/logout-all', { method: 'POST' }),

  listSessions: () =>
    requestJson<{ sessions: SessionItem[]; inactivity_timeout_seconds: number }>('/api/v1/sessions'),

  expireInactiveSession: () =>
    requestJson<{ message: string; code: string }>('/api/v1/sessions/expire-inactive', { method: 'POST' }),

  listPatients: (query = '', diabetesType = 'All') => {
    const params = new URLSearchParams({ q: query, diabetes_type: diabetesType });
    return requestJson<{ patients: PatientRecord[] }>(`/api/v1/patients?${params.toString()}`);
  },

  getPatient: (id: string) =>
    requestJson<{ patient: PatientRecord }>(`/api/v1/patients/${encodeURIComponent(id)}`),

  createPatient: (payload: Record<string, unknown>) =>
    requestJson<{ patient: PatientRecord }>('/api/v1/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePatient: (id: string, payload: Record<string, unknown>) =>
    requestJson<{ patient: PatientRecord }>(`/api/v1/patients/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAuditLogs: () => requestJson<{ audit_logs: AuditLogItem[] }>('/api/v1/audit-logs'),

  getOtpDispatchLog: () => requestJson<{ otp_inbox: OtpInboxItem[] }>('/api/v1/otp-dispatch-log'),

  getDeliverableTree: () =>
    requestJson<{ files: DeliverableTreeItem[] }>('/api/v1/deliverables/tree'),

  getDeliverableFile: (filePath: string) =>
    requestJson<{ path: string; content: string }>(
      `/api/v1/deliverables/file?path=${encodeURIComponent(filePath)}`,
    ),
};
