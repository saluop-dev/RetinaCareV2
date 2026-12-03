import React from 'react';
import type { AuditLogItem, SessionItem } from '../types/retinacare';

interface ApiAuditConsoleProps {
  auditLogs: AuditLogItem[];
  sessions: SessionItem[];
}

const STORY_ENDPOINTS = [
  { story: 'CC-01', name: 'Register Clinician', method: 'POST', path: '/api/v1/auth/register', detail: 'Validates fields, hashes password (bcrypt/scrypt), assigns role, dispatches OTP.' },
  { story: 'CC-52', name: 'Verify OTP', method: 'POST', path: '/api/v1/auth/verify-otp', detail: 'Verifies 6-digit Email or SMS code and activates clinician account.' },
  { story: 'CC-02', name: 'Secure Login', method: 'POST', path: '/api/v1/auth/login', detail: 'Issues JWT access + refresh tokens with RBAC claims and device session tracking.' },
  { story: 'CC-03', name: 'PIN & Biometrics', method: 'POST', path: '/api/v1/auth/security-setup', detail: 'Configures hashed 4-digit PIN and local biometric unlock preference.' },
  { story: 'CC-04', name: 'Create Patient', method: 'POST', path: '/api/v1/patients', detail: 'Stores patient ID, age, sex, diabetes type & duration with clinician audit.' },
  { story: 'CC-05', name: 'View / Update Patient', method: 'PUT', path: '/api/v1/patients/:id', detail: 'Retrieves and updates patient records for authorized clinicians.' },
  { story: 'CC-51', name: 'Password & Logout', method: 'POST', path: '/api/v1/auth/reset-password', detail: 'Clean logout, authenticated password change, and OTP-verified reset.' },
  { story: 'CC-55', name: 'Remote Logout All', method: 'POST', path: '/api/v1/auth/logout-all', detail: 'Blacklists all active access & refresh JTIs across all devices.' },
];

export const ApiAuditConsole: React.FC<ApiAuditConsoleProps> = ({ auditLogs, sessions }) => {
  return (
    <div className="space-y-8">
      {/* 8 User Stories Endpoint Matrix */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">REST API & User Story Traceability</h2>
            <p className="mt-1 text-sm text-slate-500">
              Identical contract implemented in Flask Blueprints and live Express mirror server.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500">Base: /api/v1</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Story</th>
                <th className="py-2.5 pr-4 font-semibold">Capability</th>
                <th className="py-2.5 pr-4 font-semibold">Endpoint</th>
                <th className="py-2.5 font-semibold">Security & Behavior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {STORY_ENDPOINTS.map((row) => (
                <tr key={row.story} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#0D6E6E] whitespace-nowrap">
                    {row.story}
                  </td>
                  <td className="py-3 pr-4 font-medium text-slate-900 whitespace-nowrap">{row.name}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    <span className="font-semibold text-slate-900">{row.method}</span> {row.path}
                  </td>
                  <td className="py-3 text-xs text-slate-600">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active & Revoked Sessions Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">Tracked Device Sessions</h2>
        <p className="mt-1 text-sm text-slate-500">
          Each sign-in issues distinct access and refresh JTIs tracked for inactivity expiry and remote revocation.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Session ID</th>
                <th className="py-2.5 pr-4 font-semibold">Device</th>
                <th className="py-2.5 pr-4 font-semibold">OS</th>
                <th className="py-2.5 pr-4 font-semibold">State</th>
                <th className="py-2.5 font-semibold text-right">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No active or historical sessions in current demo run. Sign in via the App Simulator.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-mono text-slate-700">{s.id.slice(0, 8)}...</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{s.device_name}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{s.device_os}</td>
                    <td className="py-2.5 pr-4">
                      <span className={s.is_revoked ? 'font-semibold text-red-600' : 'font-semibold text-emerald-700'}>
                        {s.is_revoked ? `Revoked (${s.revoked_reason || 'logout'})` : 'Active'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono text-slate-500">
                      {new Date(s.last_activity_at).toLocaleTimeString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Audit Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">Authentication & Patient Audit Log</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Timestamp</th>
                <th className="py-2.5 pr-4 font-semibold">Action</th>
                <th className="py-2.5 pr-4 font-semibold">Actor</th>
                <th className="py-2.5 pr-4 font-semibold">Resource</th>
                <th className="py-2.5 font-semibold">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 whitespace-nowrap">{log.action}</td>
                  <td className="py-2.5 pr-4 text-slate-700">
                    {log.actor_email || 'anonymous'} {log.actor_role ? `(${log.actor_role})` : ''}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600">{log.resource_type}</td>
                  <td className="py-2.5 font-semibold">
                    <span className={log.status === 'SUCCESS' ? 'text-emerald-700' : 'text-red-600'}>
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
