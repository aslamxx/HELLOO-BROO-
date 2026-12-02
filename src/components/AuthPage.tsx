import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import type {
  AuthRedirectTarget,
  EonAccountUser,
  EonVoiceName,
} from '../types/eon';
import { HelloEonLogo } from './HelloEonLogo';
import {
  getRedirectLabel,
  loginWithEmail,
  signUpWithEmail,
} from '../services/accountAuth';

export type AuthPageMode = 'login' | 'signup';

interface AuthPageProps {
  mode: AuthPageMode;
  redirectTarget: AuthRedirectTarget;
  defaultVoice: EonVoiceName;
  googleBusy: boolean;
  onSwitchMode: (next: AuthPageMode) => void;
  onGoogleAuthenticate: () => Promise<EonAccountUser | null>;
  onEmailAuthenticated: (user: EonAccountUser, isNewAccount: boolean) => void;
  onCompleteRedirect: (target: AuthRedirectTarget) => void;
  onBackGuest: () => void;
}

const VOICE_OPTIONS: Array<{ id: EonVoiceName; label: string; tone: string }> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & Calm' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright & Airy' },
  { id: 'Puck', label: 'Puck', tone: 'Crisp & Energetic' },
  { id: 'Charon', label: 'Charon', tone: 'Deep & Steady' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Bold & Resonant' },
];

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  redirectTarget,
  defaultVoice,
  googleBusy,
  onSwitchMode,
  onGoogleAuthenticate,
  onEmailAuthenticated,
  onCompleteRedirect,
  onBackGuest,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredVoice, setPreferredVoice] = useState<EonVoiceName>(defaultVoice);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authenticatedUser, setAuthenticatedUser] = useState<{
    user: EonAccountUser;
    isNewAccount: boolean;
  } | null>(null);

  useEffect(() => {
    setError(null);
  }, [mode]);

  // Smooth auto-redirect once authentication succeeds
  useEffect(() => {
    if (!authenticatedUser) return;
    const timer = window.setTimeout(() => {
      onCompleteRedirect(redirectTarget);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [authenticatedUser, onCompleteRedirect, redirectTarget]);

  const passwordStrength =
    password.length === 0
      ? null
      : password.length < 8
        ? { label: 'Needs at least 8 characters', color: 'text-[#FDA4AF]' }
        : password.length >= 12 && /[A-Z]/.test(password) && /\d/.test(password)
          ? { label: 'Strong password', color: 'text-[#86EFAC]' }
          : { label: 'Good password', color: 'text-[#F9A8D4]' };

  const handleGoogleClick = async () => {
    setError(null);
    try {
      const user = await onGoogleAuthenticate();
      if (user) {
        setAuthenticatedUser({ user, isNewAccount: mode === 'signup' });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please try again.'
      );
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      const trimmedName = displayName.trim();
      if (!trimmedName) {
        setError('Please enter your name to start your account.');
        return;
      }
      if (password.length < 8) {
        setError('Please choose a password with at least 8 characters.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const user = await signUpWithEmail({
          displayName: displayName.trim(),
          email: trimmedEmail,
          password,
          preferredVoice,
        });
        onEmailAuthenticated(user, true);
        setAuthenticatedUser({ user, isNewAccount: true });
      } else {
        const user = await loginWithEmail({
          email: trimmedEmail,
          password,
        });
        onEmailAuthenticated(user, false);
        setAuthenticatedUser({ user, isNewAccount: false });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || googleBusy;
  const destinationLabel = getRedirectLabel(redirectTarget);

  return (
    <section
      aria-label={mode === 'signup' ? 'Create HELLO EON Account' : 'Log In to HELLO EON'}
      className="absolute inset-0 z-30 bg-[#060609] overflow-y-auto custom-scroll flex flex-col uai-page-enter"
    >
      {/* Animated Ambient Pink-Orchid Backdrop */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[340px] rounded-full opacity-55"
          style={{
            background:
              'radial-gradient(circle, rgba(236,72,153,0.28) 0%, rgba(168,85,247,0.12) 48%, rgba(6,6,9,0) 76%)',
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-[440px] h-[320px] rounded-full opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(217,70,239,0.22) 0%, rgba(112,26,117,0.08) 52%, rgba(6,6,9,0) 78%)',
          }}
        />
        <div className="absolute inset-0 uai-grid-overlay opacity-60" />
      </div>

      {/* Top Navigation Row inside Auth Page */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <button
          type="button"
          onClick={onBackGuest}
          className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-[#D6C2E4] hover:text-white hover:bg-white/5 inline-flex items-center gap-1.5 transition-colors touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4 text-[#F472B6]" />
          <span>Back to HELLO EON</span>
        </button>

        <span className="text-xs text-[#B8B0CE] hidden sm:inline">
          Redirect destination: <strong className="text-[#F9A8D4] font-medium">{destinationLabel}</strong>
        </span>
      </div>

      {/* Main Centered Auth Card */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-[440px] rounded-2xl uai-panel-strong p-5 sm:p-7 space-y-5">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-2.5">
            <HelloEonLogo variant="header" />
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#FFF5FC]">
                {authenticatedUser
                  ? authenticatedUser.isNewAccount
                    ? `Welcome, ${authenticatedUser.user.displayName}`
                    : `Welcome back, ${authenticatedUser.user.displayName}`
                  : mode === 'signup'
                    ? 'Start your HELLO EON account'
                    : 'Sign in to HELLO EON'}
              </h1>
              <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                {authenticatedUser
                  ? `Account authenticated. Redirecting you to ${destinationLabel}...`
                  : mode === 'signup'
                    ? `Create an account to personalize EON and continue to ${destinationLabel}.`
                    : `Authenticate to access your profile and return to ${destinationLabel}.`}
              </p>
            </div>
          </div>

          {authenticatedUser ? (
            /* Authenticated Redirecting Confirmation State */
            <div className="py-4 space-y-5 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-[#EC4899]/18 border border-[#F472B6]/60 flex items-center justify-center text-[#F9A8D4] shadow-[0_0_28px_rgba(236,72,153,0.35)]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#F5F3FF]">
                  {authenticatedUser.user.email}
                </p>
                <p className="text-xs text-[#B8B0CE]">
                  {authenticatedUser.user.provider === 'google'
                    ? 'Signed in with Google · Firebase session persisted'
                    : authenticatedUser.user.emailVerified
                      ? 'Firebase account active · Cloud sync enabled'
                      : 'Firebase account active · Check your inbox to verify email for cloud sync'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCompleteRedirect(redirectTarget)}
                className="uai-btn-primary w-full min-h-[46px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 touch-manipulation"
              >
                <span>Continue to {destinationLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Mode Switcher: Sign Up vs Log In */}
              <div
                role="tablist"
                aria-label="Account mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090910] border border-white/8"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => onSwitchMode('signup')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-all touch-manipulation ${
                    mode === 'signup'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#B8B0CE] hover:text-white border border-transparent'
                  }`}
                >
                  Start Account
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => onSwitchMode('login')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-all touch-manipulation ${
                    mode === 'login'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#B8B0CE] hover:text-white border border-transparent'
                  }`}
                >
                  Log In
                </button>
              </div>

              {/* Primary Option: Continue with Google (Firebase Auth + Workspace Sync) */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleClick()}
                className="gsi-material-button w-full !h-12 !rounded-xl !text-sm !font-semibold disabled:opacity-60 touch-manipulation"
              >
                {googleBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#F472B6]" />
                ) : (
                  <span className="gsi-material-button-icon" aria-hidden="true">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="block w-[18px] h-[18px]"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  </span>
                )}
                <span>
                  {googleBusy
                    ? 'Connecting with Google...'
                    : mode === 'signup'
                      ? 'Sign up with Google'
                      : 'Sign in with Google'}
                </span>
              </button>

              <p className="text-[11.5px] text-center text-[#9B95B3] -mt-2">
                Instant account setup + connects Gmail, Calendar, Tasks & Sheets
              </p>

              {/* Hairline Divider */}
              <div className="flex items-center gap-3 text-[11px] text-[#9B95B3]">
                <div className="flex-1 h-px bg-white/10" />
                <span>or continue with email</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              {/* Error Feedback */}
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#F43F5E]/14 border border-[#F43F5E]/40 px-3.5 py-2.5 text-xs text-[#FECDD3] leading-relaxed"
                >
                  {error}
                </div>
              )}

              {/* Email & Password Auth Form */}
              <form onSubmit={handleFormSubmit} className="space-y-3.5" noValidate>
                {mode === 'signup' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-display-name"
                      className="block text-xs font-medium text-[#DECBE9]"
                    >
                      Your Name
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9B95B3]" />
                      <input
                        id="auth-display-name"
                        type="text"
                        autoComplete="name"
                        maxLength={64}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Alex Morgan"
                        disabled={busy}
                        className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#090910] border border-white/12 text-sm text-[#F5F3FF] placeholder:text-[#78728F] focus:border-[#E879F9] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#DECBE9]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9B95B3]" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={busy}
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#090910] border border-white/12 text-sm text-[#F5F3FF] placeholder:text-[#78728F] focus:border-[#E879F9] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#DECBE9]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9B95B3]" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                      disabled={busy}
                      className="w-full min-h-[44px] pl-10 pr-11 rounded-xl bg-[#090910] border border-white/12 text-sm text-[#F5F3FF] placeholder:text-[#78728F] focus:border-[#E879F9] focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#9B95B3] hover:text-[#F5F3FF] transition-colors touch-manipulation"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {mode === 'signup' && passwordStrength && (
                    <p className={`text-[11.5px] ${passwordStrength.color}`}>
                      {passwordStrength.label}
                    </p>
                  )}
                </div>

                {mode === 'signup' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-voice"
                      className="block text-xs font-medium text-[#DECBE9]"
                    >
                      Preferred EON Voice
                    </label>
                    <select
                      id="auth-voice"
                      value={preferredVoice}
                      onChange={(e) => setPreferredVoice(e.target.value as EonVoiceName)}
                      disabled={busy}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090910] border border-white/12 text-sm text-[#F5F3FF] focus:border-[#E879F9] focus:outline-none transition-colors"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id} className="bg-[#111118] text-[#F5F3FF]">
                          {v.label} · {v.tone}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="uai-btn-primary w-full min-h-[46px] mt-1 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 touch-manipulation"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{mode === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{mode === 'signup' ? 'Create Account & Enter' : 'Log In & Continue'}</span>
                    </>
                  )}
                </button>
              </form>

              {/* Footer Mode Switch & Guest Option */}
              <div className="pt-2 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#B8B0CE]">
                <button
                  type="button"
                  onClick={() => onSwitchMode(mode === 'signup' ? 'login' : 'signup')}
                  className="text-[#F9A8D4] hover:text-white transition-colors touch-manipulation"
                >
                  {mode === 'signup'
                    ? 'Already have an account? Log in'
                    : 'New to HELLO EON? Start an account'}
                </button>
                <button
                  type="button"
                  onClick={onBackGuest}
                  className="text-[#9B95B3] hover:text-[#F5F3FF] transition-colors touch-manipulation"
                >
                  Continue as guest
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
