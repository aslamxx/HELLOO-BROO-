import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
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
} from '../services/accountAuth';
import { PRIVATE_OWNER_EMAIL } from '../services/privateVault';

export type AuthPageMode = 'vault' | 'login' | 'signup';

export type AuthGateStage =
  | 'hydrating'
  | 'unauthenticated'
  | 'unverified'
  | 'unauthorized_owner'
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
  hasExistingLocalVault: boolean;
  onSwitchMode: (next: AuthPageMode) => void;
  onUnlockLocalVault: (passphrase: string, airGapped: boolean) => Promise<void>;
  onGoogleAuthenticate: () => Promise<EonAccountUser | null>;
  onEmailAuthenticated: (user: EonAccountUser, isNewAccount: boolean) => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onRetrySessionInit: () => void;
  onSignOut: () => Promise<void>;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  gateStage,
  mode,
  redirectTarget,
  accountUser,
  googleBusy,
  verificationBusy,
  verificationNote,
  initProgress,
  hasExistingLocalVault,
  onSwitchMode,
  onUnlockLocalVault,
  onGoogleAuthenticate,
  onEmailAuthenticated,
  onResendVerification,
  onRefreshVerification,
  onRetrySessionInit,
  onSignOut,
}) => {
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [startAirGapped, setStartAirGapped] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [mode, gateStage]);

  const effectiveMode: 'vault' | 'login' = mode === 'login' ? 'login' : 'vault';

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (vaultPassphrase.trim().length < 4) {
      setError('Enter a vault passphrase or PIN with at least 4 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await onUnlockLocalVault(vaultPassphrase.trim(), startAirGapped);
      setVaultPassphrase('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock private vault.');
    } finally {
      setSubmitting(false);
    }
  };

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
    if (trimmedEmail.toLowerCase() !== PRIVATE_OWNER_EMAIL.toLowerCase()) {
      setError('Private JARVIS Mode is locked to the authorized owner account only.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await loginWithEmail({
        email: trimmedEmail,
        password,
      });
      onEmailAuthenticated(user, false);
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
      aria-label="AEON Private Vault Access"
      className="fixed inset-0 z-50 overflow-y-auto custom-scroll flex items-center justify-center p-4 sm:p-6 bg-[#05040A]/78 uai-page-enter"
    >
      {/* Subtle Obsidian Atmospheric Vignette */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-28 left-1/2 -translate-x-1/2 w-[580px] h-[340px] rounded-full opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(34,211,238,0.18) 0%, rgba(168,85,247,0.14) 48%, rgba(6,6,9,0) 76%)',
          }}
        />
        <div
          className="absolute -bottom-24 right-0 w-[440px] h-[320px] rounded-full opacity-38"
          style={{
            background:
              'radial-gradient(circle, rgba(217,70,239,0.2) 0%, rgba(112,26,117,0.08) 52%, rgba(6,6,9,0) 78%)',
          }}
        />
      </div>

      {/* Centered Private Vault Modal */}
      <div className="relative z-10 w-full max-w-[448px] my-auto rounded-2xl bg-[#0B0A14] border border-[rgba(34,211,238,0.26)] shadow-[0_28px_80px_rgba(3,2,8,0.9),0_0_40px_rgba(34,211,238,0.1)] overflow-hidden">
        {/* Specular Top Hairline */}
        <div
          aria-hidden="true"
          className="h-[1.5px] w-full bg-gradient-to-r from-[#22D3EE]/75 via-[#A855F7]/75 to-[#F472B6]/80"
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
                  Checking private vault
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  Verifying owner credentials before unlocking AEON.
                </p>
              </div>
            )}

            {gateStage === 'unauthenticated' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#FFF5FC] text-balance">
                  {effectiveMode === 'vault'
                    ? hasExistingLocalVault
                      ? 'Unlock Private AEON Vault'
                      : 'Create Private JARVIS Vault'
                    : 'Private Owner Sign-In'}
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  {effectiveMode === 'vault'
                    ? `Encrypted locally on this device with AES-256-GCM. Zero cloud sync or external sharing, opening ${destinationLabel}.`
                    : 'Single-owner access only. Other accounts and public sign-ups are blocked.'}
                </p>
              </div>
            )}

            {gateStage === 'unauthorized_owner' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-semibold text-[#FFF5FC] text-balance">
                  Private Assistant Locked
                </h1>
                <p className="text-xs sm:text-sm text-[#FECDD3] leading-relaxed">
                  This AEON instance is locked strictly to its private owner. Unauthorized accounts cannot access or sync data here.
                </p>
              </div>
            )}

            {gateStage === 'unverified' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-semibold text-[#FFF5FC] text-balance">
                  Verify your email to enter
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  All studios and Live Voice remain locked until your owner email address is verified.
                </p>
              </div>
            )}

            {gateStage === 'initializing' && (
              <div className="space-y-1">
                <h1 className="font-display text-xl font-semibold text-[#FFF5FC] text-balance">
                  {initProgress.error
                    ? 'Cloud initialization paused'
                    : `Welcome back, ${accountUser?.displayName || 'Owner'}`}
                </h1>
                <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
                  {initProgress.error
                    ? 'We could not finish initializing your owner cloud session.'
                    : 'Securing your private owner workspace...'}
                </p>
              </div>
            )}
          </div>

          {gateStage === 'unauthorized_owner' && (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#1A0B12] border border-[#F43F5E]/40 p-4 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#FDA4AF]">Signed in as</p>
                <p className="text-sm font-semibold text-[#FFF5FC] break-all">
                  {accountUser?.email || 'Unauthorized account'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="uai-btn-primary w-full min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 touch-manipulation"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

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
                  unlock EON and initialize your Firestore session.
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

          {/* STAGE 4: Private Local Vault (Zero Cloud) or Owner Account Sign-In */}
          {gateStage === 'unauthenticated' && (
            <>
              {/* Segmented Mode Switcher: Private Local Vault vs Owner Sign-In */}
              <div
                role="tablist"
                aria-label="Private access mode"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090910] border border-white/10"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'vault'}
                  onClick={() => onSwitchMode('vault')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap inline-flex items-center justify-center gap-1.5 touch-manipulation ${
                    effectiveMode === 'vault'
                      ? 'bg-[#101C2B] text-[#E0F2FE] border border-[#22D3EE]/50'
                      : 'text-[#B8B0CE] hover:text-white border border-transparent'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Local Vault</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveMode === 'login'}
                  onClick={() => onSwitchMode('login')}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap inline-flex items-center justify-center gap-1.5 touch-manipulation ${
                    effectiveMode === 'login'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#B8B0CE] hover:text-white border border-transparent'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#F472B6]" />
                  <span>Owner Login</span>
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

              {effectiveMode === 'vault' ? (
                <form onSubmit={handleVaultSubmit} className="space-y-3.5" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="vault-passphrase-input"
                      className="block text-xs font-medium text-[#DECBE9]"
                    >
                      {hasExistingLocalVault
                        ? 'Vault Passphrase / PIN'
                        : 'Set Private Vault Passphrase / PIN'}
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#22D3EE]" />
                      <input
                        id="vault-passphrase-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={hasExistingLocalVault ? 'current-password' : 'new-password'}
                        maxLength={128}
                        value={vaultPassphrase}
                        onChange={(e) => setVaultPassphrase(e.target.value)}
                        placeholder={
                          hasExistingLocalVault
                            ? 'Enter your vault passphrase'
                            : 'Choose at least 4 characters (stays on device)'
                        }
                        disabled={busy}
                        className="w-full min-h-[44px] pl-10 pr-11 rounded-xl bg-[#090910] border border-white/12 text-sm text-[#F5F3FF] placeholder:text-[#78728F] focus:border-[#22D3EE] focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide passphrase' : 'Show passphrase'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-[#9B95B3] hover:text-[#F5F3FF] transition-colors touch-manipulation"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl bg-[#090C14] border border-white/8 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={startAirGapped}
                      onChange={(e) => setStartAirGapped(e.target.checked)}
                      className="mt-0.5 accent-[#22D3EE]"
                    />
                    <span className="text-[11.5px] text-[#C7D2E4] leading-relaxed">
                      <strong className="text-[#E0F2FE] font-semibold">Start in 100% Air-Gapped Local Mode</strong>
                      {' '}— zero cloud AI calls; uses offline JARVIS commands &amp; optional local Ollama.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#0891B2] via-[#7C3AED] to-[#C026D3] hover:brightness-110 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap transition-all touch-manipulation"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Decrypting Vault...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {hasExistingLocalVault
                            ? 'Unlock Private Vault'
                            : 'Initialize Encrypted Vault'}
                        </span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-center text-[#9B95B3] leading-relaxed">
                    Zero cloud login · AES-256-GCM encryption · No multi-user rooms, GPS, or telemetry
                  </p>
                </form>
              ) : (
                <>
                  {/* Owner Google Sign-In */}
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
                    <span>{googleBusy ? 'Verifying Owner...' : 'Sign in as Owner with Google'}</span>
                  </button>

                  <div className="flex items-center gap-3 text-[11px] text-[#9B95B3]">
                    <div className="flex-1 h-px bg-white/10" />
                    <span>or owner email login</span>
                    <div className="flex-1 h-px bg-white/10" />
                  </div>

                  {/* Owner Email & Password Form */}
                  <form onSubmit={handleFormSubmit} className="space-y-3.5" noValidate>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-email"
                        className="block text-xs font-medium text-[#DECBE9]"
                      >
                        Owner Email Address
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
                          placeholder="Authorized owner email"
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
                          autoComplete="current-password"
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter owner password"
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
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="uai-btn-primary w-full min-h-[46px] mt-1 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap touch-manipulation"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying Owner...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Unlock Owner Session</span>
                        </>
                      )}
                    </button>
                  </form>

                  <p className="text-[11px] text-center text-[#9B95B3] leading-relaxed pt-1 border-t border-white/8">
                    Single-owner lockdown active · Public sign-ups &amp; third-party access disabled
                  </p>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
