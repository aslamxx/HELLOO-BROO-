import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Download,
  Globe,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  Radio,
  Server,
  Shield,
  ShieldCheck,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type { PrivacyPosture, PrivacySettings } from '../types/eon';
import { testLocalLlmConnection } from '../services/localJarvisEngine';

interface PrivacyShieldDrawerProps {
  open: boolean;
  privacy: PrivacySettings;
  vaultHasPassphrase: boolean;
  vaultUnlocked: boolean;
  vaultStats: {
    threads: number;
    messages: number;
    tasks: number;
    traits: number;
  };
  onClose: () => void;
  onSelectPosture: (posture: PrivacyPosture) => void;
  onUpdatePrivacy: (patch: Partial<PrivacySettings>) => void;
  onSetVaultPassphrase: (passphrase: string) => Promise<void>;
  onLockVault: () => void;
  onExportEncryptedVault: () => void;
  onImportEncryptedVault: (rawJson: string, passphrase: string) => Promise<void>;
  onPanicWipe: () => Promise<void>;
}

const POSTURE_OPTIONS: Array<{
  id: PrivacyPosture;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'strict_private',
    title: 'Strict Private',
    subtitle: 'Encrypted local vault only. Cloud sync, GPS, rooms, search & webhooks blocked. Ephemeral AI.',
    badge: 'Recommended',
  },
  {
    id: 'airgapped_local',
    title: 'Air-Gapped Local',
    subtitle: 'Zero cloud bytes. Offline JARVIS commands + optional self-hosted Ollama on localhost.',
    badge: '0 Cloud',
  },
  {
    id: 'connected_private',
    title: 'Private + Tools',
    subtitle: 'Single-owner vault lockdown with selectable Web Search, Maps, or Google Workspace.',
    badge: 'Custom',
  },
];

export const PrivacyShieldDrawer: React.FC<PrivacyShieldDrawerProps> = ({
  open,
  privacy,
  vaultHasPassphrase,
  vaultUnlocked,
  vaultStats,
  onClose,
  onSelectPosture,
  onUpdatePrivacy,
  onSetVaultPassphrase,
  onLockVault,
  onExportEncryptedVault,
  onImportEncryptedVault,
  onPanicWipe,
}) => {
  const [passphraseInput, setPassphraseInput] = useState('');
  const [passphraseBusy, setPassphraseBusy] = useState(false);
  const [passphraseMsg, setPassphraseMsg] = useState<string | null>(null);
  const [passphraseError, setPassphraseError] = useState<string | null>(null);

  const [importPendingRaw, setImportPendingRaw] = useState<string | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [testingLocalLlm, setTestingLocalLlm] = useState(false);
  const [localLlmTestMsg, setLocalLlmTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [confirmWipeStep, setConfirmWipeStep] = useState(false);
  const [wiping, setWiping] = useState(false);

  const isAirGapped = privacy.posture === 'airgapped_local';

  const handleSavePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassphraseError(null);
    setPassphraseMsg(null);
    if (passphraseInput.trim().length < 4) {
      setPassphraseError('Enter at least 4 characters for your AES-256-GCM vault passphrase.');
      return;
    }
    setPassphraseBusy(true);
    try {
      await onSetVaultPassphrase(passphraseInput.trim());
      setPassphraseInput('');
      setPassphraseMsg('Vault encrypted with AES-256-GCM on this device.');
    } catch (err) {
      setPassphraseError(err instanceof Error ? err.message : 'Could not update vault passphrase.');
    } finally {
      setPassphraseBusy(false);
    }
  };

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setImportPendingRaw(text);
      setImportError(null);
    } catch {
      setImportError('Unable to read the selected backup file.');
    }
  };

  const handleCompleteImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importPendingRaw) return;
    setImportBusy(true);
    setImportError(null);
    try {
      await onImportEncryptedVault(importPendingRaw, importPassphrase);
      setImportPendingRaw(null);
      setImportPassphrase('');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not decrypt backup file.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleTestLocalLlm = async () => {
    setTestingLocalLlm(true);
    setLocalLlmTestMsg(null);
    try {
      const res = await testLocalLlmConnection(privacy.localLlmEndpoint, privacy.localLlmModel);
      setLocalLlmTestMsg({ ok: res.ok, text: res.message });
    } finally {
      setTestingLocalLlm(false);
    }
  };

  const handleConfirmPanicWipe = async () => {
    setWiping(true);
    try {
      await onPanicWipe();
    } finally {
      setWiping(false);
      setConfirmWipeStep(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="AEON Privacy Shield Controls"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-[#05040A]/78 flex justify-end"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] h-full bg-[#0A0912] border-l border-[rgba(34,211,238,0.22)] shadow-[0_0_60px_rgba(3,2,10,0.92)] flex flex-col overflow-hidden"
          >
            {/* Top Cyan-Orchid Specular Hairline */}
            <div
              aria-hidden="true"
              className="h-[1.5px] w-full bg-gradient-to-r from-[#22D3EE]/80 via-[#A855F7]/75 to-[#F472B6]/80 shrink-0"
            />

            {/* Header */}
            <div className="shrink-0 px-5 py-4 flex items-center justify-between gap-3 border-b border-white/8 bg-[#0E0C18]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#22D3EE]/12 border border-[#22D3EE]/35 flex items-center justify-center text-[#22D3EE] shrink-0">
                  {isAirGapped ? <WifiOff className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-[#FFF5FC] truncate">
                    Private JARVIS Shield
                  </h2>
                  <p className="text-[11.5px] text-[#A8B2C8] truncate">
                    Single-owner isolation · AES-256-GCM local vault
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Privacy Shield"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-[#C7C3D8] hover:text-white flex items-center justify-center transition-colors touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-5">
              {/* Privacy Posture Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#9FB4CC]">
                    Privacy Posture
                  </h3>
                  <span className="text-[11px] font-medium text-[#22D3EE]">
                    {isAirGapped
                      ? 'Zero Cloud Traffic'
                      : privacy.posture === 'strict_private'
                        ? 'Zero External Sharing'
                        : 'Owner Controlled'}
                  </span>
                </div>

                <div className="space-y-2">
                  {POSTURE_OPTIONS.map((opt) => {
                    const active = privacy.posture === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectPosture(opt.id)}
                        className={`w-full p-3 rounded-xl border text-left transition-all touch-manipulation ${
                          active
                            ? 'bg-[#12192A] border-[#22D3EE]/60 shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                            : 'bg-[#0E0D17] border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-[#FFF5FC]">
                            {opt.title}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                              active
                                ? 'bg-[#22D3EE]/18 text-[#67E8F9]'
                                : 'bg-white/6 text-[#9B95B3]'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#B5AFC9] mt-1 leading-relaxed">
                          {opt.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Air-Gapped Local LLM Configuration */}
              {isAirGapped && (
                <div className="rounded-xl bg-[#0F1422] border border-[#22D3EE]/30 p-3.5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#67E8F9]">
                    <Server className="w-3.5 h-3.5" />
                    <span>Self-Hosted Local AI (Ollama / LM Studio)</span>
                  </div>
                  <p className="text-[11px] text-[#B2C2D8] leading-relaxed">
                    AEON runs built-in offline commands automatically. To add full local LLM chat with zero cloud calls, point to your own localhost server:
                  </p>
                  <div className="space-y-2">
                    <input
                      type="url"
                      value={privacy.localLlmEndpoint}
                      onChange={(e) => onUpdatePrivacy({ localLlmEndpoint: e.target.value })}
                      placeholder="http://127.0.0.1:11434/v1/chat/completions"
                      aria-label="Local AI Endpoint URL"
                      className="w-full min-h-[38px] px-3 rounded-lg bg-[#080910] border border-white/12 text-xs text-[#F5F3FF] font-mono focus:border-[#22D3EE] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={privacy.localLlmModel}
                        onChange={(e) => onUpdatePrivacy({ localLlmModel: e.target.value })}
                        placeholder="llama3.2"
                        aria-label="Local AI Model Name"
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#080910] border border-white/12 text-xs text-[#F5F3FF] font-mono focus:border-[#22D3EE] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={testingLocalLlm}
                        onClick={() => void handleTestLocalLlm()}
                        className="min-h-[38px] px-3 rounded-lg bg-[#22D3EE]/16 hover:bg-[#22D3EE]/24 border border-[#22D3EE]/40 text-xs font-semibold text-[#CFFAFE] inline-flex items-center gap-1.5 whitespace-nowrap touch-manipulation"
                      >
                        {testingLocalLlm ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Radio className="w-3.5 h-3.5" />
                        )}
                        <span>Test</span>
                      </button>
                    </div>
                  </div>
                  {localLlmTestMsg && (
                    <p
                      className={`text-[11px] leading-relaxed ${
                        localLlmTestMsg.ok ? 'text-[#86EFAC]' : 'text-[#FDE68A]'
                      }`}
                    >
                      {localLlmTestMsg.text}
                    </p>
                  )}
                </div>
              )}

              {/* Data Boundary Switches */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#9FB4CC]">
                  Outbound Data Boundaries
                </h3>

                <div className="rounded-xl bg-[#0E0D17] border border-white/10 divide-y divide-white/8">
                  <BoundaryToggleRow
                    icon={<Globe className="w-3.5 h-3.5 text-[#22D3EE]" />}
                    label="Web Search & Maps Grounding"
                    description="Allow Explore tab to query live web & places"
                    checked={privacy.allowWebSearchAndMaps}
                    disabled={isAirGapped}
                    onChange={(v) =>
                      onUpdatePrivacy({
                        allowWebSearchAndMaps: v,
                        posture: v && privacy.posture === 'strict_private' ? 'connected_private' : privacy.posture,
                      })
                    }
                  />

                  <BoundaryToggleRow
                    icon={<Radio className="w-3.5 h-3.5 text-[#F472B6]" />}
                    label="Smart-Home Webhooks"
                    description="Allow outbound HTTPS device bridge calls"
                    checked={privacy.allowSmartBridgeWebhooks}
                    disabled={isAirGapped}
                    onChange={(v) =>
                      onUpdatePrivacy({
                        allowSmartBridgeWebhooks: v,
                        posture: v && privacy.posture === 'strict_private' ? 'connected_private' : privacy.posture,
                      })
                    }
                  />

                  <BoundaryToggleRow
                    icon={<Shield className="w-3.5 h-3.5 text-[#A855F7]" />}
                    label="Google Workspace Bridge"
                    description="Allow linking Gmail, Calendar, Tasks & Sheets"
                    checked={privacy.allowGoogleWorkspace}
                    disabled={isAirGapped}
                    onChange={(v) =>
                      onUpdatePrivacy({
                        allowGoogleWorkspace: v,
                        posture: v && privacy.posture === 'strict_private' ? 'connected_private' : privacy.posture,
                      })
                    }
                  />

                  <BoundaryToggleRow
                    icon={<CloudOff className="w-3.5 h-3.5 text-[#67E8F9]" />}
                    label="Owner-Only Cloud Sync"
                    description="Off = chats & memories stay strictly on this device"
                    checked={privacy.allowCloudSync}
                    disabled={isAirGapped}
                    onChange={(v) =>
                      onUpdatePrivacy({
                        allowCloudSync: v,
                        posture: v && privacy.posture === 'strict_private' ? 'connected_private' : privacy.posture,
                      })
                    }
                  />

                  <BoundaryToggleRow
                    icon={<MapPin className="w-3.5 h-3.5 text-[#F472B6]" />}
                    label="GPS Location Capture"
                    description="Off = zero location logging or coordinates sent"
                    checked={privacy.allowLocationCapture}
                    disabled={isAirGapped}
                    onChange={(v) => onUpdatePrivacy({ allowLocationCapture: v })}
                  />

                  <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#E5E0F5]">Multi-User Room Broadcast</p>
                      <p className="text-[11px] text-[#8E88A6]">
                        Permanently blocked in Private JARVIS Mode
                      </p>
                    </div>
                    <span className="text-[10.5px] font-semibold text-[#67E8F9] bg-[#22D3EE]/12 border border-[#22D3EE]/30 px-2 py-0.5 rounded-md shrink-0">
                      Blocked
                    </span>
                  </div>
                </div>
              </div>

              {/* Encrypted Local Vault Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#9FB4CC]">
                    Encrypted Local Vault
                  </h3>
                  <span className="text-[11px] text-[#86EFAC] inline-flex items-center gap-1">
                    <HardDrive className="w-3 h-3" />
                    {vaultUnlocked
                      ? 'AES-256-GCM Active'
                      : vaultHasPassphrase
                        ? 'Encrypted on Device'
                        : 'Set Passphrase'}
                  </span>
                </div>

                <div className="rounded-xl bg-[#0E0D17] border border-white/10 p-3.5 space-y-3">
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg bg-[#090910] border border-white/6 py-2">
                      <p className="text-xs font-mono font-semibold text-[#FFF5FC]">{vaultStats.threads}</p>
                      <p className="text-[10px] text-[#8E88A6]">Threads</p>
                    </div>
                    <div className="rounded-lg bg-[#090910] border border-white/6 py-2">
                      <p className="text-xs font-mono font-semibold text-[#FFF5FC]">{vaultStats.messages}</p>
                      <p className="text-[10px] text-[#8E88A6]">Messages</p>
                    </div>
                    <div className="rounded-lg bg-[#090910] border border-white/6 py-2">
                      <p className="text-xs font-mono font-semibold text-[#FFF5FC]">{vaultStats.tasks}</p>
                      <p className="text-[10px] text-[#8E88A6]">Tasks</p>
                    </div>
                    <div className="rounded-lg bg-[#090910] border border-white/6 py-2">
                      <p className="text-xs font-mono font-semibold text-[#FFF5FC]">{vaultStats.traits}</p>
                      <p className="text-[10px] text-[#8E88A6]">Traits</p>
                    </div>
                  </div>

                  {/* Passphrase setup / rotation */}
                  <form onSubmit={handleSavePassphrase} className="space-y-2">
                    <label
                      htmlFor="vault-passphrase-set"
                      className="text-[11px] font-medium text-[#DECBE9] flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>
                        {vaultHasPassphrase ? 'Change Vault Passphrase' : 'Protect Local Vault with Passphrase'}
                      </span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="vault-passphrase-set"
                        type="password"
                        value={passphraseInput}
                        onChange={(e) => setPassphraseInput(e.target.value)}
                        placeholder="Min 4 chars (PBKDF2 + AES-GCM)"
                        className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#080910] border border-white/12 text-xs text-[#F5F3FF] focus:border-[#22D3EE] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={passphraseBusy}
                        className="min-h-[38px] px-3 rounded-lg bg-[#22D3EE]/16 hover:bg-[#22D3EE]/24 border border-[#22D3EE]/40 text-xs font-semibold text-[#CFFAFE] whitespace-nowrap touch-manipulation"
                      >
                        {passphraseBusy ? 'Encrypting...' : 'Encrypt'}
                      </button>
                    </div>
                    {passphraseMsg && (
                      <p className="text-[11px] text-[#86EFAC] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{passphraseMsg}</span>
                      </p>
                    )}
                    {passphraseError && (
                      <p className="text-[11px] text-[#FDA4AF]">{passphraseError}</p>
                    )}
                  </form>

                  {/* Auto-Lock Timer */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                    <span className="text-xs text-[#DECBE9]">Auto-Lock Inactivity</span>
                    <div className="flex items-center gap-1">
                      {[15, 30, 60, 0].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => onUpdatePrivacy({ autoLockMinutes: mins })}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors touch-manipulation ${
                            privacy.autoLockMinutes === mins
                              ? 'bg-[#22D3EE]/20 text-[#67E8F9] border border-[#22D3EE]/45'
                              : 'bg-white/5 text-[#A59EC0] border border-transparent hover:text-white'
                          }`}
                        >
                          {mins === 0 ? 'Off' : `${mins}m`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Export / Import / Lock Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onExportEncryptedVault}
                      className="min-h-[38px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] inline-flex items-center justify-center gap-1.5 whitespace-nowrap touch-manipulation"
                    >
                      <Download className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>Export Backup</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[38px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] inline-flex items-center justify-center gap-1.5 whitespace-nowrap touch-manipulation"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#F472B6]" />
                      <span>Import Backup</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".aeonvault,.json,application/json"
                      onChange={(e) => void handleFileChosen(e)}
                      className="hidden"
                    />
                  </div>

                  {importPendingRaw && (
                    <form
                      onSubmit={handleCompleteImport}
                      className="rounded-lg bg-[#090910] border border-[#F472B6]/35 p-3 space-y-2"
                    >
                      <p className="text-[11px] text-[#FCE7F3] font-medium">
                        Enter passphrase to decrypt &amp; restore backup:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={importPassphrase}
                          onChange={(e) => setImportPassphrase(e.target.value)}
                          placeholder="Backup passphrase"
                          className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-[#0D0C16] border border-white/12 text-xs text-white focus:border-[#F472B6] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={importBusy}
                          className="min-h-[36px] px-3 rounded-lg bg-[#D946EF]/25 border border-[#F472B6]/45 text-xs font-semibold text-white whitespace-nowrap"
                        >
                          {importBusy ? 'Restoring...' : 'Restore'}
                        </button>
                      </div>
                      {importError && <p className="text-[11px] text-[#FDA4AF]">{importError}</p>}
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={onLockVault}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#22D3EE]/12 hover:bg-[#22D3EE]/20 border border-[#22D3EE]/35 text-xs font-semibold text-[#CFFAFE] inline-flex items-center justify-center gap-2 transition-colors touch-manipulation"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Private Vault Now</span>
                  </button>
                </div>
              </div>

              {/* Emergency Panic Wipe */}
              <div className="rounded-xl bg-[#1A0B12] border border-[#F43F5E]/35 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#FDA4AF]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Emergency Panic Wipe</span>
                </div>
                <p className="text-[11px] text-[#E6B8C4] leading-relaxed">
                  Instantly destroys local encryption keys, encrypted vault records, transcripts, and active session caches on this device.
                </p>
                {!confirmWipeStep ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWipeStep(true)}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#F43F5E]/15 hover:bg-[#F43F5E]/25 border border-[#F43F5E]/40 text-xs font-semibold text-[#FECDD3] inline-flex items-center justify-center gap-1.5 transition-colors touch-manipulation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Panic Wipe Device Data</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={wiping}
                      onClick={() => void handleConfirmPanicWipe()}
                      className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 touch-manipulation"
                    >
                      {wiping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Confirm Permanent Wipe</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipeStep(false)}
                      className="min-h-[38px] px-3 rounded-lg bg-white/8 text-xs font-medium text-[#E5E0F5] touch-manipulation"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface BoundaryToggleRowProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

const BoundaryToggleRow: React.FC<BoundaryToggleRowProps> = ({
  icon,
  label,
  description,
  checked,
  disabled,
  onChange,
}) => (
  <label
    className={`px-3.5 py-3 flex items-center justify-between gap-3 ${
      disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
    }`}
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#F5F3FF]">{label}</p>
        <p className="text-[11px] text-[#9B95B3] leading-snug">{description}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={`relative w-10 h-5.5 rounded-full transition-colors shrink-0 touch-manipulation ${
        checked ? 'bg-[#22D3EE]/80' : 'bg-white/14'
      }`}
    >
      <span
        className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  </label>
);
