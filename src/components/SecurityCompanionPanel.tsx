import React, { useState } from 'react';
import { Check, Copy, Clock, Mail, ShieldAlert, Smartphone } from 'lucide-react';
import type { AuditLogItem, MobileScreenId, OtpInboxItem, SessionItem, UserProfile } from '../types/retinacare';

interface SecurityCompanionPanelProps {
  currentScreen: MobileScreenId;
  onSelectScreen: (s: MobileScreenId) => void;
  user: UserProfile | null;
  otpInbox: OtpInboxItem[];
  sessions: SessionItem[];
  auditLogs: AuditLogItem[];
  inactivityRemainingSec: number;
  onTriggerInactivityExpiry: () => void;
}

const SCREEN_INDEX: Array<{ id: MobileScreenId; label: string; story: string }> = [
  { id: 'splash', label: 'Splash', story: 'Boot' },
  { id: 'onboarding', label: 'Onboarding', story: 'Intro' },
  { id: 'login', label: 'Login', story: 'CC-02' },
  { id: 'register', label: 'Register', story: 'CC-01' },
  { id: 'otp-verification', label: 'OTP Verify', story: 'CC-52' },
  { id: 'forgot-password', label: 'Forgot PW', story: 'CC-51' },
  { id: 'reset-password', label: 'Reset PW', story: 'CC-51' },
  { id: 'security-setup', label: 'Security Setup', story: 'CC-03' },
  { id: 'pin-lock', label: 'PIN Lock', story: 'CC-03' },
  { id: 'home-patients', label: 'Patient List', story: 'CC-05' },
  { id: 'add-patient', label: 'Add Patient', story: 'CC-04' },
  { id: 'patient-profile', label: 'Patient Profile', story: 'CC-05' },
  { id: 'settings', label: 'Settings', story: 'CC-55' },
  { id: 'change-password', label: 'Change PW', story: 'CC-51' },
  { id: 'session-expired', label: 'Session Expired', story: 'CC-55' },
];

export const SecurityCompanionPanel: React.FC<SecurityCompanionPanelProps> = ({
  currentScreen,
  onSelectScreen,
  user,
  otpInbox,
  sessions,
  auditLogs,
  inactivityRemainingSec,
  onTriggerInactivityExpiry,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyOtp = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const mins = Math.floor(inactivityRemainingSec / 60);
  const secs = inactivityRemainingSec % 60;

  return (
    <div className="space-y-6">
      {/* Screen Navigation Matrix */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-sm font-bold text-slate-900">Clinical Screen Navigator</h3>
          <span className="text-xs text-slate-500">16 Screens (incl. Logout Dialog)</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {SCREEN_INDEX.map((item) => {
            const active = currentScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'border-[#0D6E6E] bg-teal-50/70 text-[#0D6E6E]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="truncate w-full text-xs font-semibold">{item.label}</span>
                <span className="font-mono text-[10px] text-slate-500">{item.story}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mockable Email / SMS OTP Dispatch Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#0D6E6E]" />
            <h3 className="text-sm font-bold text-slate-900">Email & SMS OTP Dispatch Log</h3>
          </div>
          <span className="text-xs text-slate-500">CC-52 · CC-51</span>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {otpInbox.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              Register a clinician account or submit a password reset request to inspect dispatched 6-digit OTPs.
            </p>
          ) : (
            otpInbox.slice(0, 4).map((otp) => (
              <div key={otp.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-900">
                    <span className="uppercase font-mono text-[11px] text-[#0D6E6E]">{otp.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{otp.destination}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {otp.purpose === 'account_activation' ? 'Account Activation' : 'Password Reset'}
                    <span aria-hidden="true"> · </span>
                    {otp.consumed ? 'Consumed' : 'Active'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-base font-bold tracking-widest text-slate-900 tabular-nums">
                    {otp.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyOtp(otp.id, otp.code)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                    title="Copy OTP"
                  >
                    {copiedId === otp.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Session Expiry & Active Devices */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#0D6E6E]" />
            <h3 className="text-sm font-bold text-slate-900">Session Inactivity & Revocation</h3>
          </div>
          {user && (
            <button
              type="button"
              onClick={onTriggerInactivityExpiry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Test Inactivity Expiry
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-b border-slate-100 pb-3 text-xs text-slate-600 tabular-nums">
          <span>
            State: <strong className="text-slate-900">{user ? 'Authenticated' : 'Signed Out'}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Role: <strong className="capitalize text-slate-900">{user?.role || 'None'}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Idle Window:{' '}
            <strong className="font-mono text-slate-900">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </strong>
          </span>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {sessions.length === 0 ? (
            <p className="py-3 text-xs text-slate-500">Sign in to inspect your tracked device sessions.</p>
          ) : (
            sessions.slice(0, 4).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Smartphone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-medium text-slate-800">{s.device_name}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500 truncate">{s.device_os}</span>
                </div>
                <span className={`shrink-0 font-medium ${s.is_revoked ? 'text-red-600' : 'text-emerald-700'}`}>
                  {s.is_revoked ? `Revoked (${s.revoked_reason || 'logout'})` : 'Active'}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Live Audit Log Stream */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="text-sm font-bold text-slate-900">Authenticated Audit Trail</h3>
          <span className="text-xs text-slate-500 tabular-nums">{auditLogs.length} events</span>
        </div>
        <div className="mt-3 divide-y divide-slate-100">
          {auditLogs.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              Sign in to view persisted authentication and patient audit events for your account.
            </p>
          ) : (
            auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                  <span className="mx-1.5 text-slate-300">/</span>
                  <span className="text-slate-600 truncate">{log.actor_email || 'anonymous'}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className={log.status === 'SUCCESS' ? 'font-medium text-emerald-700' : 'font-medium text-red-600'}>
                    {log.status}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
