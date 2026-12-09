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
  User,
  X,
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
  onClose?: () => void;
}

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
  onClose,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [mode, gateStage]);

  useEffect(() => {
    if (!onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
    if (mode === 'signup' && displayName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || (mode === 'signup' && password.length < 6)) {
      setError(
        mode === 'signup'
          ? 'Please choose a password with at least 6 characters.'
          : 'Please enter your password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const user = await signUpWithEmail({
          displayName: displayName.trim(),
          email: trimmedEmail,
          password,
          preferredVoice: defaultVoice,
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
      aria-label="AEON Account Access"
      className="fixed inset-0 z-50 overflow-y-auto custom-scroll flex items-center justify-center p-4 sm:p-6 bg-[#08080A]/86 backdrop-blur-md uai-page-enter"
    >
      {/* Subtle Obsidian Atmospheric Vignette */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[540px] h-[300px] rounded-full opacity-40"
          style={{
            background:
              'radial-gradient(circle, rgba(168,85,247,0.16) 0%, rgba(8,8,10,0) 74%)',
          }}
        />
      </div>

      {/* Centered Account Modal */}
      <div className="relative z-10 w-full max-w-[440px] my-auto rounded-2xl eon-smoked-surface overflow-hidden">
        {/* Hairline Top Rim */}
        <div
          aria-hidden="true"
          className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#A855F7]/65 to-transparent"
        />

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute top-3.5 right-3.5 z-20 h-8 w-8 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center justify-center transition-colors touch-manipulation"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="p-6 sm:p-7 space-y-5">
          {/* Brand Lockup */}
          <div className="flex flex-col items-center text-center space-y-3">
            <HelloEonLogo
              variant="modal"
              pulse={gateStage === 'hydrating' || gateStage === 'initializing'}
            />

            {gateStage === 'hydrating' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-light tracking-[-0.02em] text-[#F4F4F6] text-balance">
                  Checking session
                </h1>
                <p className="text-xs sm:text-sm text-[#71717A] leading-relaxed">
                  Restoring your AEON session before entering.
                </p>
              </div>
            )}

            {gateStage === 'unauthenticated' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-light tracking-[-0.02em] text-[#F4F4F6] text-balance">
                  {mode === 'signup' ? 'Create your AEON account' : 'Sign in to AEON'}
                </h1>
                <p className="text-xs sm:text-sm text-[#71717A] leading-relaxed">
                  {mode === 'signup'
                    ? `Sync your voice profile, living memory, and connectors in ${destinationLabel}.`
                    : `Continue to ${destinationLabel} with your saved preferences and memory.`}
                </p>
              </div>
            )}

            {gateStage === 'unverified' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-light tracking-[-0.02em] text-[#F4F4F6] text-balance">
                  Verify your email to enter
                </h1>
                <p className="text-xs sm:text-sm text-[#71717A] leading-relaxed">
                  Live Voice and Services remain locked until your email address is verified.
                </p>
              </div>
            )}

            {gateStage === 'initializing' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-light tracking-[-0.02em] text-[#F4F4F6] text-balance">
                  {initProgress.error
                    ? 'Session setup paused'
                    : `Welcome back, ${accountUser?.displayName || 'Explorer'}`}
                </h1>
                <p className="text-xs sm:text-sm text-[#71717A] leading-relaxed">
                  {initProgress.error
                    ? 'We could not finish initializing your AEON cloud session.'
                    : 'Syncing your AEON profile and living memory...'}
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
                  unlock AEON and initialize your session.
                </p>
              </div>

              {verificationNote && (
                <div
                  role="status"
                  className="rounded-xl bg-[#A855F7]/14 border border-[#A855F7]/35 px-3.5 py-2.5 text-xs text-[#F4F4F6] leading-relaxed"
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
                    {verificationBusy ? 'Checking Verification...' : "I've Verified — Unlock AEON"}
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

          {/* STAGE 4: Login or Sign Up */}
          {gateStage === 'unauthenticated' && (
            <>
              {/* Segmented Mode Switcher: Sign In vs Create Account */}
              <div
                role="tablist"
                aria-label="Account access mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-white/[0.08]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => onSwitchMode('login')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap touch-manipulation ${
                    mode === 'login'
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => onSwitchMode('signup')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap touch-manipulation ${
                    mode === 'signup'
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
                  }`}
                >
                  Create Account
                </button>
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

              {/* Google Sign-In */}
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
                <span>{googleBusy ? 'Connecting Google...' : 'Continue with Google'}</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[#9B95B3]">
                <div className="flex-1 h-px bg-white/10" />
                <span>or with email</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              {/* Email & Password Form */}
              <form onSubmit={handleFormSubmit} className="space-y-3.5" noValidate>
                {mode === 'signup' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-name"
                      className="block text-xs font-medium text-[#DECBE9]"
                    >
                      Your Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9B95B3]" />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="How should AEON address you?"
                        disabled={busy}
                        className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder:text-[#71717A] focus:border-[#A855F7]/60 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717A]" />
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
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder:text-[#71717A] focus:border-[#A855F7]/60 focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#71717A]" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signup' ? 'At least 6 characters' : 'Enter your password'
                      }
                      disabled={busy}
                      className="w-full min-h-[44px] pl-10 pr-11 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder:text-[#71717A] focus:border-[#A855F7]/60 focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#71717A] hover:text-[#F4F4F6] transition-colors touch-manipulation"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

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
                      <span>{mode === 'signup' ? 'Create AEON Account' : 'Unlock AEON'}</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
