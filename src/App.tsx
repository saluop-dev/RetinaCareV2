import { useCallback, useEffect, useState } from 'react';
import { ApiAuditConsole } from './components/ApiAuditConsole';
import { DatabaseSchemaView } from './components/DatabaseSchemaView';
import { DeliverablesExplorer } from './components/DeliverablesExplorer';
import { MobileSimulator } from './components/MobileSimulator';
import { SecurityCompanionPanel } from './components/SecurityCompanionPanel';
import { apiClient, getAuthTokens, onSessionExpired, setAuthTokens } from './services/apiClient';
import type { AuditLogItem, MobileScreenId, OtpInboxItem, SessionItem, UserProfile } from './types/retinacare';

type WorkspaceTab = 'workspace' | 'api' | 'codebase' | 'database';

const INACTIVITY_WINDOW_SEC = 900;

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('workspace');
  const [mobileScreen, setMobileScreen] = useState<MobileScreenId>('splash');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [otpInbox, setOtpInbox] = useState<OtpInboxItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [inactivityRemainingSec, setInactivityRemainingSec] = useState(INACTIVITY_WINDOW_SEC);

  const refreshTelemetry = useCallback(async () => {
    try {
      const otpRes = await apiClient.getOtpDispatchLog();
      setOtpInbox(otpRes.otp_inbox);

      if (getAuthTokens().accessToken) {
        const [auditRes, sessRes] = await Promise.all([
          apiClient.getAuditLogs(),
          apiClient.listSessions(),
        ]);
        setAuditLogs(auditRes.audit_logs);
        setSessions(sessRes.sessions);
      } else {
        setAuditLogs([]);
        setSessions([]);
      }
    } catch {
      // handled cleanly by auth interceptor when expired
    }
  }, []);

  const resetInactivity = useCallback(() => {
    setInactivityRemainingSec(INACTIVITY_WINDOW_SEC);
  }, []);

  useEffect(() => {
    refreshTelemetry();
    onSessionExpired(() => {
      setUser(null);
      setMobileScreen('session-expired');
      refreshTelemetry();
    });
  }, [refreshTelemetry]);

  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      setInactivityRemainingSec((prev) => {
        if (prev <= 1) {
          setAuthTokens(null, null);
          setUser(null);
          setMobileScreen('session-expired');
          return INACTIVITY_WINDOW_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [user]);

  const handleTriggerInactivityExpiry = async () => {
    if (!getAuthTokens().accessToken) return;
    try {
      await apiClient.expireInactiveSession();
    } finally {
      setAuthTokens(null, null);
      setUser(null);
      setMobileScreen('session-expired');
      refreshTelemetry();
    }
  };

  const handleDownloadFypBundle = () => {
    window.location.assign('/api/v1/deliverables/bundle.tar.gz');
  };

  const navLinks: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'workspace', label: 'Clinical App' },
    { id: 'api', label: 'Sessions & Audit' },
    { id: 'codebase', label: 'FYP Codebase' },
    { id: 'database', label: 'PostgreSQL Schema' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('workspace')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            RetinaCare
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium text-slate-600">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => setActiveTab(link.id)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                  activeTab === link.id
                    ? 'border-b-2 border-[#0D6E6E] font-semibold text-slate-900'
                    : 'hover:text-slate-900'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleDownloadFypBundle}
            className="rounded-lg bg-[#0D6E6E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A5757] whitespace-nowrap shrink-0"
          >
            Download FYP (.tar.gz)
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance sm:text-3xl">
              Diabetic Retinopathy Screening Access & Patient Management
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Complete working implementation for stories CC-01, CC-02, CC-03, CC-04, CC-05, CC-51, CC-52, and CC-55 across Flutter MVVM, Flask REST API, and PostgreSQL RDS.
            </p>
          </div>
          <div className="text-xs text-slate-500">
            <span>Flutter MVVM</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Python Flask JWT</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>PostgreSQL RDS</span>
          </div>
        </div>

        {activeTab === 'workspace' && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <MobileSimulator
                screen={mobileScreen}
                onNavigate={setMobileScreen}
                user={user}
                onUserChange={setUser}
                onTelemetryRefresh={refreshTelemetry}
                onResetInactivity={resetInactivity}
              />
            </div>
            <div className="lg:col-span-7">
              <SecurityCompanionPanel
                currentScreen={mobileScreen}
                onSelectScreen={setMobileScreen}
                user={user}
                otpInbox={otpInbox}
                sessions={sessions}
                auditLogs={auditLogs}
                inactivityRemainingSec={inactivityRemainingSec}
                onTriggerInactivityExpiry={handleTriggerInactivityExpiry}
              />
            </div>
          </div>
        )}

        {activeTab === 'api' && <ApiAuditConsole auditLogs={auditLogs} sessions={sessions} />}
        {activeTab === 'codebase' && <DeliverablesExplorer />}
        {activeTab === 'database' && <DatabaseSchemaView />}
      </main>
    </div>
  );
}
