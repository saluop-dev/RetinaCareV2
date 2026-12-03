import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Delete,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  LogOut,
  Mail,
  Plus,
  Search,
  Settings,
  Smartphone,
  TimerOff,
  UserPlus,
} from 'lucide-react';
import { apiClient, getAuthTokens, setAuthTokens } from '../services/apiClient';
import type { MobileScreenId, PatientRecord, SessionItem, UserProfile } from '../types/retinacare';

interface MobileSimulatorProps {
  screen: MobileScreenId;
  onNavigate: (next: MobileScreenId) => void;
  user: UserProfile | null;
  onUserChange: (u: UserProfile | null) => void;
  onTelemetryRefresh: () => void;
  onResetInactivity: () => void;
}

export const MobileSimulator: React.FC<MobileSimulatorProps> = ({
  screen,
  onNavigate,
  user,
  onUserChange,
  onTelemetryRefresh,
  onResetInactivity,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Onboarding
  const [slideIdx, setSlideIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Auth forms
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regLicense, setRegLicense] = useState('');
  const [regClinic, setRegClinic] = useState('Bayview Eye Clinic');
  const [regRole, setRegRole] = useState<'clinician' | 'ophthalmologist'>('clinician');
  const [regChannel, setRegChannel] = useState<'email' | 'sms'>('email');
  const [regPassword, setRegPassword] = useState('');

  // OTP & Password Reset
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpChannel, setOtpChannel] = useState<'email' | 'sms'>('email');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetNewPw, setResetNewPw] = useState('');
  const [resetConfirmPw, setResetConfirmPw] = useState('');

  // Security Setup & PIN Lock
  const [pinSetup, setPinSetup] = useState('');
  const [pinSetupConfirm, setPinSetupConfirm] = useState('');
  const [biometricPref, setBiometricPref] = useState(true);
  const [pinEntry, setPinEntry] = useState('');

  // Change password
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  // Patients
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [diabetesFilter, setDiabetesFilter] = useState('All');
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);
  const [isEditingPatient, setIsEditingPatient] = useState(false);

  // Add Patient form
  const [pCode, setPCode] = useState('RC-2026-0418');
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('');
  const [pSex, setPSex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [pType, setPType] = useState<'Type 1' | 'Type 2' | 'Gestational' | 'Prediabetes'>('Type 2');
  const [pDuration, setPDuration] = useState('');
  const [pHba1c, setPHba1c] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pRegimen, setPRegimen] = useState('');
  const [pNotes, setPNotes] = useState('');

  // Edit Patient form
  const [eName, setEName] = useState('');
  const [eAge, setEAge] = useState('');
  const [eSex, setESex] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [eType, setEType] = useState<'Type 1' | 'Type 2' | 'Gestational' | 'Prediabetes'>('Type 2');
  const [eDuration, setEDuration] = useState('');
  const [eHba1c, setEHba1c] = useState('');
  const [eRegimen, setERegimen] = useState('');
  const [eNotes, setENotes] = useState('');

  // Sessions & Logout Dialog
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  const clearBanners = () => {
    setError(null);
    setNotice(null);
  };

  useEffect(() => {
    clearBanners();
    if (screen === 'splash') {
      const t = window.setTimeout(() => {
        const { accessToken } = getAuthTokens();
        if (accessToken && user) {
          onNavigate(user.has_pin ? 'pin-lock' : 'home-patients');
        } else {
          onNavigate('onboarding');
        }
      }, 1100);
      return () => window.clearTimeout(t);
    }
    if (screen === 'home-patients' && getAuthTokens().accessToken) {
      loadPatients(searchQuery, diabetesFilter);
    }
    if (screen === 'settings' && getAuthTokens().accessToken) {
      loadSessions();
    }
  }, [screen]);

  const loadPatients = async (q = searchQuery, dtype = diabetesFilter) => {
    setLoading(true);
    try {
      const res = await apiClient.listPatients(q, dtype);
      setPatients(res.patients);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  };

  const loadSessions = async () => {
    try {
      const res = await apiClient.listSessions();
      setSessions(res.sessions);
    } catch {
      // handled by session expiry callback if expired
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    setLoading(true);
    try {
      const res = await apiClient.login(loginEmail, loginPassword);
      setAuthTokens(res.access_token, res.refresh_token);
      onUserChange(res.user);
      onResetInactivity();
      onTelemetryRefresh();
      onNavigate(res.user.has_pin ? 'home-patients' : 'security-setup');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      setError(msg);
      if (msg.toLowerCase().includes('not verified')) {
        setPendingEmail(loginEmail.trim());
      }
      onTelemetryRefresh();
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.register({
        full_name: regName,
        email: regEmail,
        phone_number: regPhone,
        medical_license_id: regLicense,
        clinic_name: regClinic,
        role: regRole,
        otp_channel: regChannel,
        password: regPassword,
      });
      setPendingEmail(regEmail.trim().toLowerCase());
      setOtpChannel(regChannel);
      setNotice(`6-digit code dispatched via ${regChannel.toUpperCase()}.`);
      onTelemetryRefresh();
      setOtpCode('');
      onNavigate('otp-verification');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    setLoading(true);
    try {
      await apiClient.verifyOtp(pendingEmail, otpCode);
      setLoginEmail(pendingEmail);
      setNotice('Account activated. Sign in with your credentials.');
      onTelemetryRefresh();
      onNavigate('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
      onTelemetryRefresh();
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    clearBanners();
    setLoading(true);
    try {
      await apiClient.resendOtp(pendingEmail, otpChannel, 'account_activation');
      setNotice(`New OTP sent via ${otpChannel.toUpperCase()}.`);
      onTelemetryRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    setLoading(true);
    try {
      await apiClient.forgotPassword(forgotEmail, otpChannel);
      setPendingEmail(forgotEmail.trim().toLowerCase());
      setNotice(`Recovery OTP sent via ${otpChannel.toUpperCase()}.`);
      onTelemetryRefresh();
      onNavigate('reset-password');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (resetNewPw !== resetConfirmPw) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.resetPassword(pendingEmail, otpCode, resetNewPw);
      setOtpCode('');
      setResetNewPw('');
      setResetConfirmPw('');
      setNotice('Password reset complete. Please sign in.');
      onTelemetryRefresh();
      onNavigate('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSecuritySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (!/^\d{4}$/.test(pinSetup)) {
      setError('Security PIN must be exactly 4 digits.');
      return;
    }
    if (pinSetup !== pinSetupConfirm) {
      setError('PIN confirmation does not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.securitySetup(pinSetup, biometricPref);
      onUserChange(res.user);
      setPinSetup('');
      setPinSetupConfirm('');
      onTelemetryRefresh();
      onNavigate('home-patients');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save security setup.');
    } finally {
      setLoading(false);
    }
  };

  const handlePinDigit = async (digit: string) => {
    if (pinEntry.length >= 4 || loading) return;
    const next = pinEntry + digit;
    setPinEntry(next);
    setError(null);
    if (next.length === 4) {
      setLoading(true);
      try {
        await apiClient.verifyPin(next);
        setPinEntry('');
        onResetInactivity();
        onTelemetryRefresh();
        onNavigate('home-patients');
      } catch (err) {
        setPinEntry('');
        setError(err instanceof Error ? err.message : 'Incorrect 4-digit PIN.');
        onTelemetryRefresh();
      } finally {
        setLoading(false);
      }
    }
  };

  const handleBiometricUnlock = async () => {
    clearBanners();
    setLoading(true);
    try {
      await apiClient.verifyBiometric();
      onResetInactivity();
      onTelemetryRefresh();
      onNavigate('home-patients');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric unlock unavailable.');
    } finally {
      setLoading(false);
    }
  };

  const openPatientProfile = async (patientId: string) => {
    clearBanners();
    setLoading(true);
    try {
      const res = await apiClient.getPatient(patientId);
      const p = res.patient;
      setSelectedPatient(p);
      setEName(p.full_name);
      setEAge(String(p.age));
      setESex(p.sex);
      setEType(p.diabetes_type);
      setEDuration(String(p.diabetes_duration_years));
      setEHba1c(p.hba1c_percentage !== null ? String(p.hba1c_percentage) : '');
      setERegimen(p.treatment_regimen || '');
      setENotes(p.clinical_notes || '');
      setIsEditingPatient(false);
      onTelemetryRefresh();
      onNavigate('patient-profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open patient record.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    setLoading(true);
    try {
      await apiClient.createPatient({
        patient_code: pCode,
        full_name: pName,
        age: Number(pAge),
        sex: pSex,
        phone_number: pPhone || null,
        diabetes_type: pType,
        diabetes_duration_years: Number(pDuration),
        hba1c_percentage: pHba1c ? Number(pHba1c) : null,
        treatment_regimen: pRegimen || null,
        clinical_notes: pNotes || null,
      });
      setPName('');
      setPAge('');
      setPDuration('');
      setPHba1c('');
      setPPhone('');
      setPRegimen('');
      setPNotes('');
      setPCode(`RC-2026-${Math.floor(420 + Math.random() * 500)}`);
      onTelemetryRefresh();
      onNavigate('home-patients');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save patient.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    clearBanners();
    setLoading(true);
    try {
      const res = await apiClient.updatePatient(selectedPatient.id, {
        full_name: eName,
        age: Number(eAge),
        sex: eSex,
        diabetes_type: eType,
        diabetes_duration_years: Number(eDuration),
        hba1c_percentage: eHba1c ? Number(eHba1c) : null,
        treatment_regimen: eRegimen || null,
        clinical_notes: eNotes || null,
      });
      setSelectedPatient(res.patient);
      setIsEditingPatient(false);
      setNotice('Patient profile updated.');
      onTelemetryRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update patient.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (newPw !== confirmPw) {
      setError('New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setNotice('Password changed successfully.');
      onTelemetryRefresh();
      onNavigate('settings');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogoutCurrent = async () => {
    setShowLogoutDialog(false);
    try {
      await apiClient.logout();
    } catch {
      // ignore if already expired
    }
    setAuthTokens(null, null);
    onUserChange(null);
    onTelemetryRefresh();
    onNavigate('login');
  };

  const handleLogoutAllDevices = async () => {
    clearBanners();
    setLoading(true);
    try {
      await apiClient.logoutAll();
      setAuthTokens(null, null);
      onUserChange(null);
      onTelemetryRefresh();
      setNotice('All active sessions terminated remotely.');
      onNavigate('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remote logout failed.');
    } finally {
      setLoading(false);
    }
  };

  const renderBanner = () => (
    <>
      {error && (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-3 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-800">
          {notice}
        </div>
      )}
    </>
  );

  const onboardingSlides = [
    {
      title: 'Verified Clinical Onboarding',
      body: 'Role-gated clinician access protected with Email or SMS one-time verification before activation.',
      image: '/src/assets/images/onboarding_retinal_scan_1796335958603.jpg',
    },
    {
      title: 'Protected Patient & Session Defense',
      body: 'Hardware-backed PIN & fingerprint lock, diabetic history management, and instant remote sign-out.',
      image: '/src/assets/images/onboarding_patient_care_1796335959564.jpg',
    },
  ];

  return (
    <div
      onClick={onResetInactivity}
      className="relative mx-auto flex h-[760px] w-full max-w-[390px] flex-col overflow-hidden rounded-[36px] border border-slate-300 bg-slate-50 shadow-xl"
    >
      {/* Subtle top device speaker notch */}
      <div className="flex shrink-0 items-center justify-between bg-white px-6 pt-3 pb-2 text-[11px] font-medium text-slate-500 border-b border-slate-100">
        <span className="tabular-nums">9:41</span>
        <span className="h-1.5 w-16 rounded-full bg-slate-200" />
        <span className="font-mono text-[10px] text-slate-500">TLS 1.3</span>
      </div>

      {/* Screen Content */}
      <div className="relative flex-1 overflow-y-auto">
        {screen === 'splash' && (
          <div className="flex h-full flex-col items-center justify-center bg-[#0D6E6E] px-8 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15">
              <Eye className="h-8 w-8 text-white" />
            </div>
            <h2 className="mt-5 text-2xl font-bold tracking-tight">RetinaCare</h2>
            <p className="mt-1.5 text-xs text-teal-100">Diabetic Retinopathy Screening</p>
            <div className="mt-8 h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          </div>
        )}

        {screen === 'onboarding' && (
          <div className="flex h-full flex-col justify-between bg-white p-6">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[40px] px-2 text-xs font-semibold text-slate-500 hover:text-slate-900 whitespace-nowrap"
              >
                Skip
              </button>
            </div>
            <div className="my-auto">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 aspect-[4/3]">
                {failedImages[onboardingSlides[slideIdx].image] ? (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-50 to-slate-100 p-6 text-center">
                    <Eye className="h-10 w-10 text-[#0D6E6E]" />
                    <span className="mt-2 text-xs font-semibold text-slate-700">{onboardingSlides[slideIdx].title}</span>
                  </div>
                ) : (
                  <img
                    src={onboardingSlides[slideIdx].image}
                    alt={onboardingSlides[slideIdx].title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [onboardingSlides[slideIdx].image]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <h2 className="mt-6 text-xl font-bold text-slate-900 text-balance">
                {onboardingSlides[slideIdx].title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {onboardingSlides[slideIdx].body}
              </p>
            </div>
            <div>
              <div className="mb-5 flex justify-center gap-2">
                {onboardingSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2 rounded-full transition-all ${
                      slideIdx === idx ? 'w-6 bg-[#0D6E6E]' : 'w-2 bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (slideIdx < onboardingSlides.length - 1) setSlideIdx(slideIdx + 1);
                  else onNavigate('login');
                }}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white transition-colors hover:bg-[#0A5757]"
              >
                {slideIdx < onboardingSlides.length - 1 ? 'Continue' : 'Get Started'}
              </button>
            </div>
          </div>
        )}

        {screen === 'login' && (
          <div className="flex min-h-full flex-col justify-between bg-white p-6">
            <div>
              <p className="text-xs font-semibold text-[#0D6E6E]">RetinaCare Clinical Portal</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">Clinician Sign In</h2>
              <p className="mt-1 text-xs text-slate-500">
                Sign in with your verified clinician credentials to access patient profiles.
              </p>

              <div className="mt-5">{renderBanner()}</div>

              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Work Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="clinician@retinacare.org"
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <div className="relative mt-1">
                    <input
                      type={showLoginPw ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="h-11 w-full rounded-xl border border-slate-200 pr-10 pl-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw(!showLoginPw)}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                    >
                      {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  {pendingEmail ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('otp-verification')}
                      className="text-xs font-semibold text-[#0D6E6E] hover:underline"
                    >
                      Verify OTP
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('forgot-password')}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Forgot Password?
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white transition-colors hover:bg-[#0A5757] disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            </div>

            <div className="pt-4 text-center text-xs text-slate-600">
              New clinician?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-semibold text-[#0D6E6E] hover:underline"
              >
                Register Account
              </button>
            </div>
          </div>
        )}

        {screen === 'register' && (
          <div className="bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h2 className="text-base font-bold text-slate-900">Register Clinician</h2>
                <p className="text-[11px] text-slate-500">Account creation with role & OTP check</p>
              </div>
            </div>

            {renderBanner()}

            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Dr. Maya Lin"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Work Email</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="maya.lin@retinacare.org"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">License ID</label>
                  <input
                    required
                    value={regLicense}
                    onChange={(e) => setRegLicense(e.target.value)}
                    placeholder="MD-OPHTH-4410"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-mono outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Phone (SMS)</label>
                  <input
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+14155550199"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0D6E6E]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Clinic Name</label>
                <input
                  value={regClinic}
                  onChange={(e) => setRegClinic(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Role</label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as 'clinician' | 'ophthalmologist')}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#0D6E6E]"
                  >
                    <option value="clinician">Clinician</option>
                    <option value="ophthalmologist">Ophthalmologist</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">OTP Channel</label>
                  <select
                    value={regChannel}
                    onChange={(e) => setRegChannel(e.target.value as 'email' | 'sms')}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#0D6E6E]"
                  >
                    <option value="email">Email OTP</option>
                    <option value="sms">SMS OTP</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create strong password"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757] disabled:opacity-60"
              >
                {loading ? 'Creating Account...' : 'Register & Send OTP'}
              </button>
            </form>
          </div>
        )}

        {screen === 'otp-verification' && (
          <div className="bg-white p-6 min-h-full flex flex-col">
            <div className="mb-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-bold text-slate-900">OTP Verification</h2>
            </div>

            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0D6E6E]">
              <Mail className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-xl font-bold text-slate-900">Enter 6-Digit Code</h3>
            <p className="mt-1 text-xs text-slate-500">
              Enter the verification code sent to <span className="font-medium text-slate-800">{pendingEmail || 'your email'}</span> (check the simulated OTP Inbox panel).
            </p>

            <div className="mt-4">{renderBanner()}</div>

            <form onSubmit={handleVerifyOtp} className="mt-2 space-y-4">
              <input
                type="text"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="h-14 w-full rounded-xl border border-slate-200 text-center font-mono text-2xl font-bold tracking-[0.45em] text-slate-900 outline-none focus:border-[#0D6E6E]"
              />
              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757] disabled:opacity-60"
              >
                {loading ? 'Verifying...' : 'Verify & Activate Account'}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-center gap-2 text-xs">
              <select
                value={otpChannel}
                onChange={(e) => setOtpChannel(e.target.value as 'email' | 'sms')}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="email">Email</option>
                <option value="sms">SMS</option>
              </select>
              <button
                type="button"
                disabled={loading || !pendingEmail}
                onClick={handleResendOtp}
                className="h-9 px-3 font-semibold text-[#0D6E6E] hover:underline disabled:opacity-50"
              >
                Resend Code
              </button>
            </div>
          </div>
        )}

        {screen === 'forgot-password' && (
          <div className="bg-white p-6 min-h-full">
            <div className="mb-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-bold text-slate-900">Forgot Password</h2>
            </div>

            <p className="text-xs text-slate-500">
              Enter your registered clinician email to receive a 6-digit password reset code.
            </p>
            <div className="mt-4">{renderBanner()}</div>

            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Registered Email</label>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="dr.jensen@retinacare.org"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Delivery Channel</label>
                <select
                  value={otpChannel}
                  onChange={(e) => setOtpChannel(e.target.value as 'email' | 'sms')}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#0D6E6E]"
                >
                  <option value="email">Email OTP</option>
                  <option value="sms">SMS OTP</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
              >
                {loading ? 'Dispatching Code...' : 'Send Reset Code'}
              </button>
            </form>
          </div>
        )}

        {screen === 'reset-password' && (
          <div className="bg-white p-6 min-h-full">
            <div className="mb-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('forgot-password')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-bold text-slate-900">Reset Password</h2>
            </div>

            <div className="mt-2">{renderBanner()}</div>

            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">6-Digit Reset OTP</label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 font-mono text-base tracking-widest outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetNewPw}
                  onChange={(e) => setResetNewPw(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetConfirmPw}
                  onChange={(e) => setResetConfirmPw(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
              >
                {loading ? 'Updating Password...' : 'Reset Password'}
              </button>
            </form>
          </div>
        )}

        {screen === 'security-setup' && (
          <div className="bg-white p-6 min-h-full">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Security Setup</h2>
              {user?.has_pin && (
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="text-xs font-semibold text-slate-500"
                >
                  Back
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Protect patient records with a 4-digit PIN and optional biometric fingerprint lock.
            </p>
            <div className="mt-4">{renderBanner()}</div>

            <form onSubmit={handleSecuritySetup} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Create 4-Digit PIN</label>
                <input
                  type="password"
                  maxLength={4}
                  inputMode="numeric"
                  required
                  value={pinSetup}
                  onChange={(e) => setPinSetup(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 font-mono text-lg tracking-[0.5em] outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Confirm 4-Digit PIN</label>
                <input
                  type="password"
                  maxLength={4}
                  inputMode="numeric"
                  required
                  value={pinSetupConfirm}
                  onChange={(e) => setPinSetupConfirm(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 font-mono text-lg tracking-[0.5em] outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5">
                <div className="pr-3">
                  <div className="text-sm font-semibold text-slate-900">Fingerprint Unlock</div>
                  <div className="text-xs text-slate-500">Allow device biometrics to unlock app</div>
                </div>
                <input
                  type="checkbox"
                  checked={biometricPref}
                  onChange={(e) => setBiometricPref(e.target.checked)}
                  className="h-5 w-5 accent-[#0D6E6E]"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
              >
                {loading ? 'Saving...' : 'Save Security Lock'}
              </button>
            </form>
          </div>
        )}

        {screen === 'pin-lock' && (
          <div className="flex min-h-full flex-col items-center justify-between bg-white p-6">
            <div className="mt-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0D6E6E]">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-slate-900">Enter RetinaCare PIN</h2>
              <p className="mt-1 text-xs text-slate-500">
                {user ? `Locked for ${user.full_name}` : 'Unlock clinical session'}
              </p>

              <div className="mt-6 flex justify-center gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`h-3.5 w-3.5 rounded-full transition-colors ${
                      i < pinEntry.length ? 'bg-[#0D6E6E]' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}
            </div>

            <div className="grid grid-cols-3 gap-3.5 py-4">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handlePinDigit(d)}
                  className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 text-xl font-semibold text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-200"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={!user?.biometric_enabled || loading}
                onClick={handleBiometricUnlock}
                title="Unlock with Fingerprint"
                className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 text-[#0D6E6E] hover:bg-teal-50 disabled:opacity-35"
              >
                <Fingerprint className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => handlePinDigit('0')}
                className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 text-xl font-semibold text-slate-900 transition-colors hover:bg-slate-100"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPinEntry((prev) => prev.slice(0, -1))}
                className="flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Sign In With Password
            </button>
          </div>
        )}

        {screen === 'home-patients' && (
          <div className="flex min-h-full flex-col bg-slate-50">
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 pt-3 pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {failedImages.avatar ? (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-teal-50 text-xs font-bold text-[#0D6E6E]">
                      {(user?.full_name || 'RC').slice(0, 2).toUpperCase()}
                    </div>
                  ) : (
                    <img
                      src="/src/assets/images/clinician_avatar_1796335961529.jpg"
                      alt={user?.full_name || 'Clinician'}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, avatar: true }))}
                      className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200"
                    />
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900">
                      {user?.full_name || 'Patients'}
                    </h2>
                    <p className="truncate text-[11px] text-slate-500 capitalize">
                      {user?.role || 'clinician'} · {user?.clinic_name || 'RetinaCare'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  aria-label="Settings"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>

              <div className="relative mt-3">
                <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    loadPatients(e.target.value, diabetesFilter);
                  }}
                  placeholder="Search patient name or ID..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs outline-none focus:border-[#0D6E6E] focus:bg-white"
                />
              </div>

              <div className="mt-2.5 flex gap-1 rounded-lg bg-slate-100 p-1">
                {['All', 'Type 1', 'Type 2', 'Gestational'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setDiabetesFilter(tab);
                      loadPatients(searchQuery, tab);
                    }}
                    className={`flex-1 rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      diabetesFilter === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2.5 p-4 pb-20">
              {renderBanner()}
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-500">Loading patient records...</div>
              ) : patients.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                  <p className="text-sm font-semibold text-slate-900">No matching patients</p>
                  <p className="mt-1 text-xs text-slate-500">Create a patient profile to begin intake.</p>
                </div>
              ) : (
                patients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openPatientProfile(p.id)}
                    className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-slate-300"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-sm font-semibold text-slate-900">{p.full_name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                        <span className="font-mono text-[11px] text-slate-700">{p.patient_code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{p.age} yrs</span>
                        <span aria-hidden="true">·</span>
                        <span>{p.sex}</span>
                        <span aria-hidden="true">·</span>
                        <span>{p.diabetes_type} ({p.diabetes_duration_years} yrs)</span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                ))
              )}
            </div>

            <div className="sticky bottom-0 border-t border-slate-200 bg-white/95 p-3 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => onNavigate('add-patient')}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0D6E6E] text-xs font-semibold text-white hover:bg-[#0A5757]"
              >
                <UserPlus className="h-4 w-4" />
                Add Patient Profile
              </button>
            </div>
          </div>
        )}

        {screen === 'add-patient' && (
          <div className="bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('home-patients')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div>
                <h2 className="text-base font-bold text-slate-900">Add Patient Profile</h2>
                <p className="text-[11px] text-slate-500">ID, demographics & diabetes history</p>
              </div>
            </div>

            {renderBanner()}

            <form onSubmit={handleCreatePatient} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Patient ID</label>
                <input
                  required
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Arthur Pendelton"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Age (yrs)</label>
                  <input
                    type="number"
                    min={1}
                    max={125}
                    required
                    value={pAge}
                    onChange={(e) => setPAge(e.target.value)}
                    placeholder="62"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Sex</label>
                  <select
                    value={pSex}
                    onChange={(e) => setPSex(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-[#0D6E6E]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Diabetes Type</label>
                  <select
                    value={pType}
                    onChange={(e) => setPType(e.target.value as 'Type 1' | 'Type 2' | 'Gestational' | 'Prediabetes')}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#0D6E6E]"
                  >
                    <option value="Type 1">Type 1</option>
                    <option value="Type 2">Type 2</option>
                    <option value="Gestational">Gestational</option>
                    <option value="Prediabetes">Prediabetes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Duration (yrs)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    required
                    value={pDuration}
                    onChange={(e) => setPDuration(e.target.value)}
                    placeholder="12"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700">HbA1c %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pHba1c}
                    onChange={(e) => setPHba1c(e.target.value)}
                    placeholder="7.8"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Phone</label>
                  <input
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    placeholder="+14155550132"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0D6E6E]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Treatment Regimen</label>
                <input
                  value={pRegimen}
                  onChange={(e) => setPRegimen(e.target.value)}
                  placeholder="Metformin 1000mg + Basal Insulin"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Clinical Notes</label>
                <textarea
                  rows={2}
                  value={pNotes}
                  onChange={(e) => setPNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
              >
                <Plus className="h-4 w-4" />
                {loading ? 'Saving...' : 'Save Patient Profile'}
              </button>
            </form>
          </div>
        )}

        {screen === 'patient-profile' && (
          <div className="bg-white p-5 min-h-full">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('home-patients')}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h2 className="font-mono text-sm font-bold text-slate-900">
                  {selectedPatient?.patient_code || 'Patient Profile'}
                </h2>
              </div>
              {selectedPatient && (
                <button
                  type="button"
                  onClick={() => setIsEditingPatient(!isEditingPatient)}
                  className="min-h-[40px] px-3 text-xs font-semibold text-[#0D6E6E] hover:underline"
                >
                  {isEditingPatient ? 'Cancel' : 'Edit Profile'}
                </button>
              )}
            </div>

            {renderBanner()}

            {!selectedPatient ? (
              <p className="py-12 text-center text-xs text-slate-500">Select a patient from the list.</p>
            ) : isEditingPatient ? (
              <form onSubmit={handleUpdatePatient} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    required
                    value={eName}
                    onChange={(e) => setEName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Age</label>
                    <input
                      type="number"
                      required
                      value={eAge}
                      onChange={(e) => setEAge(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Sex</label>
                    <select
                      value={eSex}
                      onChange={(e) => setESex(e.target.value as 'Male' | 'Female' | 'Other')}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-[#0D6E6E]"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Diabetes Type</label>
                    <select
                      value={eType}
                      onChange={(e) => setEType(e.target.value as 'Type 1' | 'Type 2' | 'Gestational' | 'Prediabetes')}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-[#0D6E6E]"
                    >
                      <option value="Type 1">Type 1</option>
                      <option value="Type 2">Type 2</option>
                      <option value="Gestational">Gestational</option>
                      <option value="Prediabetes">Prediabetes</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Duration (yrs)</label>
                    <input
                      type="number"
                      step="0.5"
                      required
                      value={eDuration}
                      onChange={(e) => setEDuration(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">HbA1c %</label>
                  <input
                    type="number"
                    step="0.1"
                    value={eHba1c}
                    onChange={(e) => setEHba1c(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Treatment Regimen</label>
                  <input
                    value={eRegimen}
                    onChange={(e) => setERegimen(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Clinical Notes</label>
                  <textarea
                    rows={3}
                    value={eNotes}
                    onChange={(e) => setENotes(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-[#0D6E6E]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
                >
                  {loading ? 'Updating...' : 'Save Changes'}
                </button>
              </form>
            ) : (
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selectedPatient.full_name}</h3>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {selectedPatient.age} yrs · {selectedPatient.sex} · {selectedPatient.phone_number || 'No phone on file'}
                </p>

                <div className="mt-5 divide-y divide-slate-100 border-y border-slate-200">
                  <div className="flex justify-between py-3 text-xs">
                    <span className="text-slate-500">Diabetes Classification</span>
                    <span className="font-semibold text-slate-900">{selectedPatient.diabetes_type}</span>
                  </div>
                  <div className="flex justify-between py-3 text-xs">
                    <span className="text-slate-500">Diabetes Duration</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {selectedPatient.diabetes_duration_years} years
                    </span>
                  </div>
                  <div className="flex justify-between py-3 text-xs">
                    <span className="text-slate-500">Latest HbA1c</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {selectedPatient.hba1c_percentage !== null
                        ? `${selectedPatient.hba1c_percentage}%`
                        : 'Not recorded'}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Treatment Regimen</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-slate-800">
                      {selectedPatient.treatment_regimen || 'Not specified'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Clinical Notes</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-slate-800">
                      {selectedPatient.clinical_notes || 'No clinical notes recorded.'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {screen === 'settings' && (
          <div className="bg-white p-5 min-h-full">
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('home-patients')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-bold text-slate-900">Settings & Security</h2>
            </div>

            {renderBanner()}

            {user && (
              <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-sm font-bold text-slate-900">{user.full_name}</div>
                <div className="text-xs text-slate-500">
                  {user.email} · <span className="capitalize">{user.role}</span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-500">{user.medical_license_id}</div>
              </div>
            )}

            <div className="divide-y divide-slate-100 border-y border-slate-200">
              <button
                type="button"
                onClick={() => onNavigate('change-password')}
                className="flex w-full items-center justify-between py-3.5 text-left text-sm font-medium text-slate-800 hover:text-[#0D6E6E]"
              >
                <span>Change Password</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('security-setup')}
                className="flex w-full items-center justify-between py-3.5 text-left text-sm font-medium text-slate-800 hover:text-[#0D6E6E]"
              >
                <span>PIN & Biometric Setup</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pin-lock')}
                className="flex w-full items-center justify-between py-3.5 text-left text-sm font-medium text-slate-800 hover:text-[#0D6E6E]"
              >
                <span>Lock Application Now</span>
                <Lock className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-bold text-slate-900">Active Sessions</h3>
              <div className="mt-2 space-y-2">
                {sessions.filter((s) => !s.is_revoked).length === 0 ? (
                  <p className="text-xs text-slate-500">No active sessions listed.</p>
                ) : (
                  sessions
                    .filter((s) => !s.is_revoked)
                    .map((s) => (
                      <div key={s.id} className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5">
                        <Smartphone className="h-4 w-4 shrink-0 text-[#0D6E6E]" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-slate-900">
                            {s.device_name} {s.is_current ? '(This device)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-500">{s.device_os}</div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={handleLogoutAllDevices}
                className="flex h-11 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Log Out From All Devices
              </button>
              <button
                type="button"
                onClick={() => setShowLogoutDialog(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        )}

        {screen === 'change-password' && (
          <div className="bg-white p-5 min-h-full">
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-bold text-slate-900">Change Password</h2>
            </div>

            {renderBanner()}

            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">New Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#0D6E6E]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
              >
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}

        {screen === 'session-expired' && (
          <div className="flex min-h-full flex-col items-center justify-center bg-white p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <TimerOff className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-xl font-bold text-slate-900">Session Expired</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Your clinical session timed out due to inactivity or was revoked remotely. Please sign in again to continue.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="mt-6 flex h-11 w-full items-center justify-center rounded-xl bg-[#0D6E6E] text-sm font-semibold text-white hover:bg-[#0A5757]"
            >
              Return to Sign In
            </button>
          </div>
        )}
      </div>

      {/* Logout Dialog Overlay (Required Screen 15) */}
      {showLogoutDialog && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/50 p-6 backdrop-blur-xs">
          <div className="w-full rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-center gap-2 text-slate-900">
              <CheckCircle2 className="h-5 w-5 text-[#0D6E6E]" />
              <h3 className="text-base font-bold">Sign Out of RetinaCare?</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Your active session token on this device will be blacklisted immediately.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowLogoutDialog(false)}
                className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogoutCurrent}
                className="flex-1 h-10 rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
