import React, { useState } from 'react';
import {
  Apple,
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Laptop,
  Loader2,
  MessageCircle,
  Monitor,
  PictureInPicture2,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Webhook,
} from 'lucide-react';
import type { ContextWebhookConfig, SavedContextCapture } from '../types/eon';
import {
  buildN8nPayloadJson,
  buildSafeWhatsAppUrl,
  detectUserPlatform,
  dispatchContextWebhook,
  isRunningInDesktopShell,
  isSafeHttpUrl,
  supportsDocumentPip,
} from '../services/contextEngine';

interface ContextEnginePanelProps {
  webhookConfig: ContextWebhookConfig;
  captures: SavedContextCapture[];
  onUpdateWebhookConfig: (next: ContextWebhookConfig) => void;
  onUpdateCapture: (id: string, patch: Partial<SavedContextCapture>) => void;
  onDeleteCapture: (id: string) => void;
  onSaveToSheets: (capture: SavedContextCapture) => void;
  onCreateCalendarReminder: (capture: SavedContextCapture) => void;
  onLaunchFloatingWidget: () => void;
  onNotify: (msg: string) => void;
}

export const ContextEnginePanel: React.FC<ContextEnginePanelProps> = ({
  webhookConfig,
  captures,
  onUpdateWebhookConfig,
  onUpdateCapture,
  onDeleteCapture,
  onSaveToSheets,
  onCreateCalendarReminder,
  onLaunchFloatingWidget,
  onNotify,
}) => {
  const platform = detectUserPlatform();
  const canPip = supportsDocumentPip();
  const inDesktopShell = isRunningInDesktopShell();

  const [activeTab, setActiveTab] = useState<'captures' | 'automation' | 'platforms'>('captures');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWebhookConfig(webhookConfig);
    setSavedToast(true);
    onNotify('Saved Context Engine automation settings');
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  const handleResendWebhook = async (capture: SavedContextCapture) => {
    if (!webhookConfig.webhookUrl.trim()) {
      setActiveTab('automation');
      onNotify('Enter an n8n, Make, or custom HTTPS webhook URL first');
      return;
    }
    setSendingId(capture.id);
    try {
      const res = await dispatchContextWebhook(webhookConfig, capture);
      onUpdateCapture(capture.id, {
        webhookStatus: res.ok ? 'sent' : 'failed',
        webhookMessage: res.message,
      });
      onNotify(res.ok ? `Delivered to ${webhookConfig.providerLabel.toUpperCase()}` : res.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Webhook failed';
      onUpdateCapture(capture.id, { webhookStatus: 'failed', webhookMessage: msg });
      onNotify(msg);
    } finally {
      setSendingId(null);
    }
  };

  const handleCopyPayload = async (capture: SavedContextCapture) => {
    try {
      await navigator.clipboard.writeText(
        buildN8nPayloadJson(capture, webhookConfig.whatsappPhone)
      );
      setCopiedId(capture.id);
      onNotify('Copied structured JSON payload');
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onNotify('Clipboard copy unavailable');
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto px-4 sm:px-8 py-6 pb-16">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Hero Card */}
        <section className="obsidian-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <PictureInPicture2 className="w-4 h-4 text-[#A855F7]" />
              <h3 className="text-base font-medium text-[#F4F4F6]">
                Always-on-Top Floating Context Engine
              </h3>
            </div>
            <p className="text-xs text-[#A1A1AA] max-w-xl leading-relaxed">
              Snap any active app screen or screenshot, let Gemini Vision extract jobs, tasks,
              links, and reminders, and trigger n8n, Make, Google Sheets, Calendar, or WhatsApp in
              one tap across Windows, macOS, Android, and iOS.
            </p>
          </div>

          <button
            type="button"
            onClick={onLaunchFloatingWidget}
            className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Open Floating Widget</span>
          </button>
        </section>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 border-b border-white/[0.07] pb-2">
          {(
            [
              { id: 'captures', label: `Captures (${captures.length})` },
              { id: 'automation', label: 'n8n / Make & WhatsApp' },
              { id: 'platforms', label: 'Windows · macOS · Android · iOS' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-white/[0.1] text-[#F4F4F6] border border-white/[0.12]'
                  : 'text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Captured Context History */}
        {activeTab === 'captures' && (
          <div className="space-y-3">
            {captures.length === 0 ? (
              <div className="obsidian-card rounded-2xl p-8 text-center space-y-3">
                <Monitor className="w-7 h-7 text-[#A855F7] mx-auto opacity-80" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#F4F4F6]">No screen captures yet</p>
                  <p className="text-xs text-[#71717A] max-w-md mx-auto">
                    Press <span className="font-mono text-[#D4D4D8]">Alt + Space</span> on desktop
                    or tap Open Floating Widget to snap any job post, app window, or mobile
                    screenshot.
                  </p>
                </div>
              </div>
            ) : (
              captures.map((cap) => (
                <article
                  key={cap.id}
                  className="obsidian-card rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    {cap.thumbnailDataUrl && (
                      <img
                        src={cap.thumbnailDataUrl}
                        alt={cap.extracted.title}
                        className="w-20 h-14 rounded-lg object-cover border border-white/[0.08] shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C084FC]">
                          {cap.extracted.category}
                        </span>
                        {cap.extracted.organization && (
                          <span className="text-xs text-[#A1A1AA]">
                            · {cap.extracted.organization}
                          </span>
                        )}
                        {cap.extracted.reminderLabel && (
                          <span className="text-[10px] font-mono text-[#E9D5FF] bg-[#A855F7]/18 border border-[#A855F7]/30 rounded px-1.5 py-0.5">
                            {cap.extracted.reminderLabel}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-medium text-[#F4F4F6]">{cap.extracted.title}</h4>
                      <p className="text-xs text-[#A1A1AA] leading-relaxed">
                        {cap.extracted.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCapture(cap.id)}
                      aria-label="Delete capture"
                      className="p-1.5 rounded-lg text-[#71717A] hover:text-red-300 hover:bg-white/[0.05] transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {cap.extracted.keyDetails.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {cap.extracted.keyDetails.map((detail, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] text-[#D4D4D8] bg-white/[0.04] border border-white/[0.06] rounded-md px-2 py-0.5"
                        >
                          {detail}
                        </span>
                      ))}
                    </div>
                  )}

                  {isSafeHttpUrl(cap.extracted.url) && (
                    <a
                      href={cap.extracted.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#C084FC] hover:underline break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span>{cap.extracted.url}</span>
                    </a>
                  )}

                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSaveToSheets(cap)}
                      className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Google Sheets</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onCreateCalendarReminder(cap)}
                      className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-sky-400" />
                      <span>Calendar</span>
                    </button>

                    <button
                      type="button"
                      disabled={sendingId === cap.id}
                      onClick={() => void handleResendWebhook(cap)}
                      className="h-8 px-2.5 rounded-lg bg-[#A855F7]/18 hover:bg-[#A855F7]/28 border border-[#A855F7]/35 text-[11px] font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      {sendingId === cap.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Webhook className="w-3.5 h-3.5 text-[#C084FC]" />
                      )}
                      <span>
                        {cap.webhookStatus === 'sent'
                          ? `Sent (${webhookConfig.providerLabel})`
                          : `Send ${webhookConfig.providerLabel}`}
                      </span>
                    </button>

                    <a
                      href={buildSafeWhatsAppUrl(
                        webhookConfig.whatsappPhone,
                        cap.extracted.whatsappMessage
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopyPayload(cap)}
                      className="h-8 px-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.07] text-[11px] text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center gap-1.5 ml-auto transition-colors"
                    >
                      {copiedId === cap.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === cap.id ? 'Copied' : 'JSON'}</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {/* Tab 2: n8n / Make / WhatsApp Webhook Automation */}
        {activeTab === 'automation' && (
          <form onSubmit={handleSaveConfig} className="obsidian-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-[#F4F4F6]">
                Action Execution Webhook (n8n · Make · Notion · WhatsApp)
              </h4>
              <p className="text-xs text-[#71717A]">
                Every extracted capture sends structured JSON (job title, company, URL, ISO
                reminder time, and WhatsApp message) over HTTPS to your workflow endpoint.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-[#A1A1AA]">Workflow Engine</label>
                <select
                  value={webhookConfig.providerLabel}
                  onChange={(e) =>
                    onUpdateWebhookConfig({
                      ...webhookConfig,
                      providerLabel: e.target.value as ContextWebhookConfig['providerLabel'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#0D0D12] border border-white/[0.1] text-xs text-[#F4F4F6] focus:outline-none focus:border-[#A855F7]/60"
                >
                  <option value="n8n">n8n Webhook</option>
                  <option value="make">Make.com Scenario</option>
                  <option value="custom">Custom HTTPS Script</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] text-[#A1A1AA]">HTTPS Webhook URL</label>
                <input
                  type="url"
                  value={webhookConfig.webhookUrl}
                  onChange={(e) =>
                    onUpdateWebhookConfig({ ...webhookConfig, webhookUrl: e.target.value })
                  }
                  placeholder="https://your-n8n.example.com/webhook/aeon-capture"
                  className="w-full h-9 px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-[#F4F4F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#A855F7]/60"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-[#A1A1AA]">Auth Header (Optional)</label>
                <select
                  value={webhookConfig.authHeaderName}
                  onChange={(e) =>
                    onUpdateWebhookConfig({
                      ...webhookConfig,
                      authHeaderName: e.target.value as ContextWebhookConfig['authHeaderName'],
                    })
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#0D0D12] border border-white/[0.1] text-xs text-[#F4F4F6] focus:outline-none focus:border-[#A855F7]/60"
                >
                  <option value="authorization">Authorization</option>
                  <option value="x-api-key">X-API-Key</option>
                  <option value="x-webhook-secret">X-Webhook-Secret</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#A1A1AA]">Header Secret / Token</label>
                <input
                  type="password"
                  value={webhookConfig.authToken}
                  onChange={(e) =>
                    onUpdateWebhookConfig({ ...webhookConfig, authToken: e.target.value })
                  }
                  placeholder="Bearer ... or webhook secret"
                  className="w-full h-9 px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-[#F4F4F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#A855F7]/60"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-[#A1A1AA]">
                WhatsApp Number for Reminders (Optional, with country code)
              </label>
              <input
                type="tel"
                value={webhookConfig.whatsappPhone}
                onChange={(e) =>
                  onUpdateWebhookConfig({ ...webhookConfig, whatsappPhone: e.target.value })
                }
                placeholder="+15551234567"
                className="w-full h-9 px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-[#F4F4F6] placeholder:text-[#52525B] focus:outline-none focus:border-[#A855F7]/60"
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <div>
                <p className="text-xs font-medium text-[#F4F4F6]">
                  Auto-dispatch webhook after Vision extraction
                </p>
                <p className="text-[11px] text-[#71717A]">
                  Automatically fire your n8n or Make workflow as soon as details are extracted.
                </p>
              </div>
              <input
                type="checkbox"
                checked={webhookConfig.autoSendOnExtract}
                onChange={(e) =>
                  onUpdateWebhookConfig({
                    ...webhookConfig,
                    autoSendOnExtract: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-[#A855F7]"
              />
            </label>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                {savedToast ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                <span>{savedToast ? 'Saved' : 'Save Automation Settings'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: Cross-Platform Support (Windows, macOS, Android, iOS) */}
        {activeTab === 'platforms' && (
          <div className="grid sm:grid-cols-2 gap-4">
            {/* Windows */}
            <div className="obsidian-card rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#A855F7]" />
                  <h4 className="text-sm font-medium text-[#F4F4F6]">Windows</h4>
                </div>
                {platform === 'windows' && (
                  <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded px-1.5 py-0.5">
                    Current Device
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {inDesktopShell
                  ? 'Running in AEON Native Desktop Shell with Always-on-Top and silent Alt+Space screen capture.'
                  : canPip
                    ? 'Instant Always-on-Top supported right now via the Float button (Document PiP) + Alt+Space shortcut.'
                    : 'Use Alt+Space floating overlay and Snap Screen, or launch the included Electron / Tauri shell.'}
              </p>
              <p className="text-[11px] font-mono text-[#71717A] bg-black/40 border border-white/[0.06] rounded-lg px-2.5 py-1.5">
                desktop/electron · desktop/tauri (alwaysOnTop + Alt+Space)
              </p>
            </div>

            {/* macOS */}
            <div className="obsidian-card rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-[#A855F7]" />
                  <h4 className="text-sm font-medium text-[#F4F4F6]">macOS</h4>
                </div>
                {platform === 'macos' && (
                  <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded px-1.5 py-0.5">
                    Current Device
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Float over any macOS app using Document Picture-in-Picture or build the included
                frameless Electron / Tauri shell with Option+Space global summon and Screen
                Recording permission for silent captures.
              </p>
              <p className="text-[11px] font-mono text-[#71717A] bg-black/40 border border-white/[0.06] rounded-lg px-2.5 py-1.5">
                desktop/electron · desktop/tauri (Option+Space · macOS)
              </p>
            </div>

            {/* Android */}
            <div className="obsidian-card rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#A855F7]" />
                  <h4 className="text-sm font-medium text-[#F4F4F6]">Android</h4>
                </div>
                {platform === 'android' && (
                  <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded px-1.5 py-0.5">
                    Current Device
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Install AEON as an Android PWA to receive links and jobs straight from the system
                Share Sheet, upload any screenshot in one tap, or package natively with the
                included Capacitor config.
              </p>
              <p className="text-[11px] font-mono text-[#71717A] bg-black/40 border border-white/[0.06] rounded-lg px-2.5 py-1.5">
                PWA Web Share Target + mobile/capacitor.config.ts
              </p>
            </div>

            {/* iOS */}
            <div className="obsidian-card rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Apple className="w-4 h-4 text-[#A855F7]" />
                  <h4 className="text-sm font-medium text-[#F4F4F6]">iOS / iPadOS</h4>
                </div>
                {platform === 'ios' && (
                  <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded px-1.5 py-0.5">
                    Current Device
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                Add AEON to your iPhone Home Screen from Safari for full-screen app mode, tap
                Screenshot or Camera to capture any job/app screen, or wrap as an iOS app via
                Capacitor + iOS Shortcuts.
              </p>
              <p className="text-[11px] font-mono text-[#71717A] bg-black/40 border border-white/[0.06] rounded-lg px-2.5 py-1.5">
                Safari Home Screen PWA + mobile/capacitor.config.ts
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
