import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  ShieldCheck,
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

export type AuthGateStage =
  | 'hydrating'
  | 'unauthenticated'
  | 'unverified'
  | 'initializing';

export interface SessionInitProgress {
  profileReady: boolean;
  loginRecorded: boolean;
  locationInitialized: boolean;
  error: string | null;
}

interface AuthPageProps {
  gateStage: AuthGateStage;
  mode: AuthPageMode;
  redirectTarget: AuthRedirectTarget;
  defaultVoice: EonVoiceName;
  accountUser: EonAccountUser | null;
  googleBusy: boolean;
  verificationBusy: boolean;
  verificationNote: string | null;
  initProgress: SessionInitProgress;
  onSwitchMode: (next: AuthPageMode) => void;
  onGoogleAuthenticate: () => Promise<EonAccountUser | null>;
  onEmailAuthenticated: (user: EonAccountUser, isNewAccount: boolean) => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onRetrySessionInit: () => void;
  onSignOut: () => Promise<void>;
}

const VOICE_OPTIONS: Array<{ id: EonVoiceName; label: string; tone: string }> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & Calm' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright & Airy' },
  { id: 'Puck', label: 'Puck', tone: 'Crisp & Energetic' },
  { id: 'Charon', label: 'Charon', tone: 'Deep & Steady' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Bold & Resonant' },
];

export const AuthPage: React.FC<AuthPageProps> = ({
  gateStage,
  mode,
  redirectTarget,
  defaultVoice,
  accountUser,
  googleBusy,
  verificationBusy,
  verificationNote,
  initProgress,
  onSwitchMode,
  onGoogleAuthenticate,
  onEmailAuthenticated,
  onResendVerification,
  onRefreshVerification,
  onRetrySessionInit,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredVoice, setPreferredVoice] = useState<EonVoiceName>(defaultVoice);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [mode, gateStage]);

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
      await onGoogleAuthenticate();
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
      } else {
        const user = await loginWithEmail({
          email: trimmedEmail,
          password,
        });
        onEmailAuthenticated(user, false);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="HELLO EON Authentication Gate"
      className="fixed inset-0 z-50 overflow-y-auto custom-scroll flex items-center justify-center p-4 sm:p-6 bg-[#05040A]/58 backdrop-blur-xl uai-page-enter"
    >
      {/* Subtle Obsidian Atmospheric Vignette over Blurred Live 3D Stage */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[580px] h-[340px] rounded-full opacity-50"
          style={{
            background:
              'radial-gradient(circle, rgba(236,72,153,0.24) 0%, rgba(168,85,247,0.12) 48%, rgba(6,6,9,0) 76%)',
          }}
        />
        <div
          className="absolute -bottom-24 right-0 w-[440px] h-[320px] rounded-full opacity-40"
          style={{
            background:
              'radial-gradient(circle, rgba(217,70,239,0.2) 0%, rgba(112,26,117,0.08) 52%, rgba(6,6,9,0) 78%)',
          }}
        />
      </div>

      {/* Centered Obsidian Glass Auth Modal */}
      <div className="relative z-10 w-full max-w-[448px] my-auto rounded-2xl uai-panel-strong border border-[rgba(244,114,182,0.28)] shadow-[0_28px_80px_rgba(3,2,8,0.82),0_0_40px_rgba(217,70,239,0.14)] overflow-hidden">
        {/* Specular Top Hairline */}
        <div
          aria-hidden="true"
          className="h-[1.5px] w-full bg-gradient-to-r from-transparent via-[#F472B6]/80 to-transparent"
        />

        <div className="p-6 sm:p-7 space-y-5">
          {/* Brand Lockup */}
          <div className="flex flex-col items-center text-center space-y-2.5">
            <HelloEonLogo
              variant="modal"
              pulse={gateStage === 'hydrating' || gateStage === 'initializing'}
            />

            {gateStage === 'hydrating' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-semibold text-[#FFF5FC] text-balance">
                  Checking your session
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  Verifying your credentials before unlocking the 3D stage and studios.
                </p>
              </div>
            )}

            {gateStage === 'unauthenticated' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#FFF5FC] text-balance">
                  {mode === 'signup' ? 'Create your HELLO EON account' : 'Sign in to HELLO EON'}
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  {mode === 'signup'
                    ? `Verify your identity to unlock Live Voice and all 8 studios, starting at ${destinationLabel}.`
                    : `Sign in with a verified account to unlock Live Voice and all 8 studios.`}
                </p>
              </div>
            )}

            {gateStage === 'unverified' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-semibold text-[#FFF5FC] text-balance">
                  Verify your email to enter
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  All 8 studios and Live Voice remain locked until your email address is verified.
                </p>
              </div>
            )}

            {gateStage === 'initializing' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-semibold text-[#FFF5FC] text-balance">
                  {initProgress.error
                    ? 'Cloud initialization paused'
                    : `Welcome, ${accountUser?.displayName || 'Explorer'}`}
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  {initProgress.error
                    ? 'We could not finish initializing your Firestore login record.'
                    : 'Initializing your Firestore profile, login audit log, and location record...'}
                </p>
              </div>
            )}
          </div>

          {/* STAGE 1: Hydrating Auth Session */}
          {gateStage === 'hydrating' && (
            <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#D946EF]/15 border border-[#F472B6]/40 flex items-center justify-center text-[#F472B6]">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <p className="text-xs text-[#B8B0CE]">Connecting to Firebase Authentication...</p>
            </div>
          )}

          {/* STAGE 2: Unverified Email Lock Screen */}
          {gateStage === 'unverified' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#090910]/90 border border-white/10 p-4 space-y-2 text-center">
                <div className="mx-auto w-11 h-11 rounded-xl bg-[#EC4899]/16 border border-[#F472B6]/40 flex items-center justify-center text-[#F9A8D4]">
                  <Mail className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-[#FFF5FC] break-all">
                  {accountUser?.email || 'Pending email address'}
                </p>
                <p className="text-xs text-[#B8B0CE] leading-relaxed">
                  Open the verification link we sent to your inbox, then tap the button below to
                  unlock HELLO EON and initialize your Firestore session.
                </p>
              </div>

              {verificationNote && (
                <div
                  role="status"
                  className="rounded-xl bg-[#D946EF]/14 border border-[#E879F9]/35 px-3.5 py-2.5 text-xs text-[#FCE7F3] leading-relaxed"
                >
                  {verificationNote}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#F43F5E]/14 border border-[#F43F5E]/40 px-3.5 py-2.5 text-xs text-[#FECDD3] leading-relaxed"
                >
                  {error}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={verificationBusy || googleBusy}
                  onClick={() => void onRefreshVerification()}
                  className="uai-btn-primary w-full min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap touch-manipulation"
                >
                  {verificationBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>
                    {verificationBusy ? 'Checking Verification...' : "I've Verified — Unlock EON"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={verificationBusy || googleBusy}
                  onClick={() => void onResendVerification()}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-medium text-[#E9DCF2] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap touch-manipulation"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#F472B6]" />
                  <span>Resend Verification Email</span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] text-[#9B95B3]">
                <div className="flex-1 h-px bg-white/10" />
                <span>or unlock instantly</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              <button
                type="button"
                disabled={busy || verificationBusy}
                onClick={() => void handleGoogleClick()}
                className="gsi-material-button w-full !h-11 !rounded-xl !text-xs sm:!text-sm !font-semibold disabled:opacity-60 touch-manipulation"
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
                <span>Sign in with Google instead</span>
              </button>

              <div className="pt-2 border-t border-white/8 flex justify-center">
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="min-h-[38px] px-3 text-xs font-medium text-[#FDA4AF] hover:text-white inline-flex items-center gap-1.5 transition-colors touch-manipulation"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out and use another account</span>
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: Verified — Initializing Firestore Profile, Login & Location Record */}
          {gateStage === 'initializing' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#090910]/90 border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E4DFF2]">Verified account identity</span>
                  <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E4DFF2]">Firestore profile &amp; login record</span>
                  {initProgress.loginRecorded ? (
                    <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
                  ) : initProgress.error ? (
                    <span className="text-[#FDA4AF] font-medium">Retry needed</span>
                  ) : (
                    <Loader2 className="w-4 h-4 animate-spin text-[#F472B6] shrink-0" />
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#E4DFF2] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#F472B6]" />
                    <span>Location record &amp; consent</span>
                  </span>
                  {initProgress.locationInitialized ? (
                    <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" />
                  ) : initProgress.error ? (
                    <span className="text-[#9B95B3]">Pending</span>
                  ) : (
                    <Loader2 className="w-4 h-4 animate-spin text-[#E879F9] shrink-0" />
                  )}
                </div>
              </div>

              {initProgress.error && (
                <>
                  <div
                    role="alert"
                    className="rounded-xl bg-[#F43F5E]/14 border border-[#F43F5E]/40 px-3.5 py-2.5 text-xs text-[#FECDD3] leading-relaxed"
                  >
                    {initProgress.error}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onRetrySessionInit}
                      className="uai-btn-primary flex-1 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Retry Initialization</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onSignOut()}
                      className="min-h-[44px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 text-xs sm:text-sm font-medium text-[#FDA4AF] inline-flex items-center justify-center gap-1.5 whitespace-nowrap touch-manipulation"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STAGE 4: Unauthenticated Sign In / Sign Up Gate */}
          {gateStage === 'unauthenticated' && (
            <>
              {/* Segmented Mode Switcher: Log In vs Sign Up */}
              <div
                role="tablist"
                aria-label="Account mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090910] border border-white/10"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => onSwitchMode('login')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap touch-manipulation ${
                    mode === 'login'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#B8B0CE] hover:text-white border border-transparent'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => onSwitchMode('signup')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap touch-manipulation ${
                    mode === 'signup'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#B8B0CE] hover:text-white border border-transparent'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              {/* Primary Option: Continue with Google (Verified Firebase Auth + Workspace Sync) */}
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
                Instant verified entry · Connects Gmail, Calendar, Tasks &amp; Sheets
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
                  className="uai-btn-primary w-full min-h-[46px] mt-1 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap touch-manipulation"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{mode === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>{mode === 'signup' ? 'Create Account & Verify' : 'Log In to HELLO EON'}</span>
                    </>
                  )}
                </button>
              </form>

              {/* Footer Mode Switch + Clean Protected Access Notice (Zero Guest Bypass) */}
              <div className="pt-3 border-t border-white/8 space-y-2 text-center">
                <button
                  type="button"
                  onClick={() => onSwitchMode(mode === 'signup' ? 'login' : 'signup')}
                  className="text-xs font-medium text-[#F9A8D4] hover:text-white transition-colors touch-manipulation"
                >
                  {mode === 'signup'
                    ? 'Already have an account? Log in'
                    : 'New to HELLO EON? Create an account'}
                </button>
                <p className="text-[11px] text-[#9B95B3] leading-relaxed">
                  Verified sign-in required · Login &amp; location history save privately in Firestore
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
