import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from 'lucide-react';
import type { BackendHealth, LanguageCode, SchoolSettings, UserProfile, UserRole } from '../types';
import { getCopy } from '../i18n/translations';
import { apiRequest, ApiError } from '../utils/api';
import { SchoolCrest } from './SchoolCrest';

interface AuthViewProps {
  role: UserRole;
  language: LanguageCode;
  schoolSettings?: SchoolSettings | null;
  health?: BackendHealth | null;
  onBack: () => void;
  onAuthenticated: (payload: {
    accessToken: string;
    refreshToken: string;
    profile: UserProfile;
  }) => void;
}

interface BootstrapStatus {
  configured: boolean;
  missingConfig: string[];
  adminBootstrapped: boolean;
  schemaReady: boolean;
  schemaError?: string;
}

export const AuthView: React.FC<AuthViewProps> = ({
  role,
  language,
  schoolSettings,
  health,
  onBack,
  onAuthenticated,
}) => {
  const t = getCopy(language);
  const roleCopy = t.roles[role];
  const schoolName = schoolSettings?.school_name || 'Lion of Judah International School';

  const [mode, setMode] = useState<'login' | 'bootstrap'>('login');
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(role === 'admin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Admin bootstrap fields
  const [fullName, setFullName] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (role !== 'admin') {
      setMode('login');
      setCheckingStatus(false);
      return;
    }

    let cancelled = false;
    setCheckingStatus(true);
    apiRequest<BootstrapStatus>('/api/auth/bootstrap-status')
      .then((status) => {
        if (cancelled) return;
        setBootstrapStatus(status);
        if (status.schemaReady && !status.adminBootstrapped) {
          setMode('bootstrap');
        } else {
          setMode('login');
        }
      })
      .catch(() => {
        if (!cancelled) setMode('login');
      })
      .finally(() => {
        if (!cancelled) setCheckingStatus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [role]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        profile: UserProfile;
      }>('/api/auth/login', {
        method: 'POST',
        body: { email, password, expectedRole: role },
      });
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Please choose a private password of at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        bootstrapped: boolean;
        requiresManualSignIn?: boolean;
        message?: string;
        accessToken?: string;
        refreshToken?: string;
        profile?: UserProfile;
      }>('/api/auth/admin-bootstrap', {
        method: 'POST',
        body: { fullName, email, password, setupCode },
      });

      if (res.accessToken && res.refreshToken && res.profile) {
        onAuthenticated({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          profile: res.profile,
        });
      } else {
        setSuccessMsg(
          res.message || 'Administrator account created. Please sign in with your credentials.'
        );
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete administrator setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const missingBackendConfig =
    (health && (!health.ok || !health.schemaReady)) ||
    (bootstrapStatus && (!bootstrapStatus.configured || !bootstrapStatus.schemaReady));

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#0B1F3A] flex flex-col">
      <header className="w-full border-b border-[#0B1F3A]/10 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Change Role</span>
          </button>
          <span className="text-xs font-semibold text-[#9A7222]">{roleCopy.title}</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-5">
          {missingBackendConfig && (
            <div className="rounded-2xl border border-[#B45309]/30 bg-[#FFFBEB] p-4 text-sm text-[#78350F]">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-[#B45309]" />
                <div>
                  <p className="font-semibold">Supabase Backend Configuration Needed</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {health?.missingConfig && health.missingConfig.length > 0
                      ? `Missing server environment keys: ${health.missingConfig.join(', ')}. `
                      : ''}
                    {health && !health.schemaReady
                      ? 'Apply supabase/migrations/001_lionheart_schema.sql in your Supabase SQL Editor to enable real database login and records.'
                      : 'Configure the missing Secrets on the server before signing in.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-[#0B1F3A]/12 p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3.5 pb-5 border-b border-[#0B1F3A]/10">
              <SchoolCrest crestUrl={schoolSettings?.crest_url} schoolName={schoolName} size="md" />
              <div>
                <p className="text-xs font-semibold text-[#9A7222]">{schoolName}</p>
                <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">{roleCopy.title}</h1>
              </div>
            </div>

            {role === 'admin' && !checkingStatus && bootstrapStatus && !bootstrapStatus.adminBootstrapped && (
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FAF8F3] border border-[#0B1F3A]/10">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('bootstrap');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'bootstrap'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-[#4B5970] hover:text-[#0B1F3A]'
                  }`}
                >
                  First-Time Admin Setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-[#4B5970] hover:text-[#0B1F3A]'
                  }`}
                >
                  Existing Admin Login
                </button>
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#B91C1C]/25 bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#15803D]/25 bg-[#F0FDF4] p-3.5 text-sm text-[#166534]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {checkingStatus ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#4B5970]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking administrator status...</span>
              </div>
            ) : mode === 'bootstrap' && role === 'admin' ? (
              <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
                <div className="rounded-xl bg-[#FAF8F3] border border-[#0B1F3A]/10 p-3.5 text-xs text-[#3E4C63] leading-relaxed">
                  Enter the single-use school administrator setup code to claim the primary
                  administrator account. Once used, the setup code is permanently disabled.
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Administrator Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kwame Mensah"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Administrator Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@lionofjudah.edu.gh"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Initial Setup Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#5A677D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={setupCode}
                      onChange={(e) => setSetupCode(e.target.value)}
                      placeholder="Enter school bootstrap code"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Create Private Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Confirm Private Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-2xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#143058] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Complete Administrator Setup</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <p className="text-sm text-[#4B5970]">
                  Sign in with your verified {roleCopy.title.toLowerCase()} account credentials.
                </p>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@lionofjudah.edu.gh"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5A677D] hover:text-[#0B1F3A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-2xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#143058] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Sign In to {roleCopy.title}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
