import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarPlus,
  Camera,
  Check,
  Clipboard,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  GripHorizontal,
  ImagePlus,
  Loader2,
  MessageCircle,
  Monitor,
  PictureInPicture2,
  Pin,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import type {
  ContextExtractionResult,
  ContextWebhookConfig,
  SavedContextCapture,
} from '../types/eon';
import {
  analyzeScreenContext,
  buildN8nPayloadJson,
  buildSafeWhatsAppUrl,
  captureActiveScreenFrame,
  compressImageBlobToDataUrl,
  detectUserPlatform,
  dispatchContextWebhook,
  isRunningInDesktopShell,
  isSafeHttpUrl,
  supportsDisplayMediaCapture,
  supportsDocumentPip,
} from '../services/contextEngine';

export interface IncomingSharedContext {
  title?: string;
  text?: string;
  url?: string;
}

interface FloatingContextWidgetProps {
  open: boolean;
  webhookConfig: ContextWebhookConfig;
  incomingShare?: IncomingSharedContext | null;
  onClearIncomingShare?: () => void;
  onCaptureSaved: (capture: SavedContextCapture) => void;
  onUpdateCapture: (id: string, patch: Partial<SavedContextCapture>) => void;
  onSaveToSheets: (capture: SavedContextCapture) => void;
  onCreateCalendarReminder: (capture: SavedContextCapture) => void;
  onOpenSettingsPanel: () => void;
  onNotify: (message: string) => void;
  onClose: () => void;
}

const QUICK_COMMANDS = [
  'Save this job and remind me tomorrow',
  'Extract details and log to Sheets',
  'Schedule a follow-up reminder',
];

function createSmallThumbnail(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 320 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.65));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

function copyDocumentStylesToPip(pipWindow: Window): void {
  const head = pipWindow.document.head;
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      const cssRules = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      const style = pipWindow.document.createElement('style');
      style.textContent = cssRules;
      head.appendChild(style);
    } catch {
      if (sheet.href) {
        const link = pipWindow.document.createElement('link');
        link.rel = 'stylesheet';
        link.href = sheet.href;
        head.appendChild(link);
      }
    }
  });
  pipWindow.document.documentElement.className = document.documentElement.className;
  pipWindow.document.body.style.margin = '0';
  pipWindow.document.body.style.backgroundColor = '#08080A';
  pipWindow.document.body.style.color = '#F4F4F6';
  pipWindow.document.body.style.overflowX = 'hidden';
}

export const FloatingContextWidget: React.FC<FloatingContextWidgetProps> = ({
  open,
  webhookConfig,
  incomingShare,
  onClearIncomingShare,
  onCaptureSaved,
  onUpdateCapture,
  onSaveToSheets,
  onCreateCalendarReminder,
  onOpenSettingsPanel,
  onNotify,
  onClose,
}) => {
  const platform = detectUserPlatform();
  const canScreenSnap = isRunningInDesktopShell() || supportsDisplayMediaCapture();
  const canDocumentPip = supportsDocumentPip();
  const isNativeShell = isRunningInDesktopShell();
  const isMobile = platform === 'android' || platform === 'ios';

  const [command, setCommand] = useState('Save this job and remind me tomorrow');
  const [activeUrl, setActiveUrl] = useState('');
  const [windowTitle, setWindowTitle] = useState('');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedMime, setCapturedMime] = useState<string>('image/jpeg');
  const [captureSource, setCaptureSource] = useState<SavedContextCapture['captureSource']>('text');
  const [snapping, setSnapping] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [dispatchingWebhook, setDispatchingWebhook] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestCapture, setLatestCapture] = useState<SavedContextCapture | null>(null);
  const [desktopPinned, setDesktopPinned] = useState(true);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);

  const pipWindowRef = useRef<Window | null>(null);
  const dragStartRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Hydrate incoming Android PWA Share Target payload
  useEffect(() => {
    if (!incomingShare) return;
    if (incomingShare.url) setActiveUrl(incomingShare.url);
    if (incomingShare.title) setWindowTitle(incomingShare.title);
    if (incomingShare.text) {
      setCommand(`Save this and remind me tomorrow: ${incomingShare.text.slice(0, 180)}`);
    }
    setCaptureSource('share');
    onClearIncomingShare?.();
  }, [incomingShare, onClearIncomingShare]);

  // Focus command box when opening
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Close PiP window when component unmounts
  useEffect(() => {
    return () => {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close();
      }
    };
  }, []);

  const loadBlobImage = useCallback(
    async (blob: Blob, source: SavedContextCapture['captureSource']) => {
      setError(null);
      try {
        const compressed = await compressImageBlobToDataUrl(blob);
        setCapturedImage(compressed.dataUrl);
        setCapturedMime(compressed.mimeType);
        setCaptureSource(source);
        setLatestCapture(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not read image.');
      }
    },
    []
  );

  // Listen for Ctrl/Cmd+V screenshot paste while widget is open (both main window & PiP window)
  useEffect(() => {
    if (!open && !pipContainer) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void loadBlobImage(blob, 'paste');
            onNotify('Screenshot pasted into Context Engine');
            break;
          }
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pipContainer) {
        onClose();
      }
    };

    window.addEventListener('paste', handlePaste);
    window.addEventListener('keydown', handleKeyDown);
    const pipWin = pipWindowRef.current;
    pipWin?.addEventListener('paste', handlePaste as EventListener);

    return () => {
      window.removeEventListener('paste', handlePaste);
      window.removeEventListener('keydown', handleKeyDown);
      pipWin?.removeEventListener('paste', handlePaste as EventListener);
    };
  }, [open, pipContainer, loadBlobImage, onNotify, onClose]);

  const handleTogglePip = useCallback(async () => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
      pipWindowRef.current = null;
      setPipContainer(null);
      return;
    }

    if (!window.documentPictureInPicture?.requestWindow) {
      onNotify('Floating PiP window requires Chrome/Edge on desktop, or the AEON Desktop app.');
      return;
    }

    try {
      const pipWin = await window.documentPictureInPicture.requestWindow({
        width: 430,
        height: 580,
      });
      copyDocumentStylesToPip(pipWin);
      const mount = pipWin.document.createElement('div');
      mount.id = 'aeon-pip-root';
      mount.style.minHeight = '100vh';
      pipWin.document.body.appendChild(mount);

      pipWin.addEventListener('pagehide', () => {
        pipWindowRef.current = null;
        setPipContainer(null);
      });

      pipWindowRef.current = pipWin;
      setPipContainer(mount);
      onNotify('Popped out into Always-on-Top floating window');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open floating window.');
    }
  }, [onNotify]);

  const handleToggleNativePin = useCallback(async () => {
    const next = !desktopPinned;
    setDesktopPinned(next);
    try {
      await window.aeonDesktop?.setAlwaysOnTop?.(next);
      onNotify(next ? 'Pinned Always-on-Top' : 'Unpinned from top');
    } catch {
      // ignore
    }
  }, [desktopPinned, onNotify]);

  const handleSnapScreen = useCallback(async (): Promise<{
    dataUrl: string;
    mimeType: string;
    windowTitle?: string;
    activeUrl?: string;
    source: 'electron' | 'screen';
  } | null> => {
    setSnapping(true);
    setError(null);
    try {
      const shot = await captureActiveScreenFrame();
      setCapturedImage(shot.dataUrl);
      setCapturedMime(shot.mimeType);
      setCaptureSource(shot.source);
      if (shot.windowTitle) setWindowTitle(shot.windowTitle);
      if (shot.activeUrl) setActiveUrl(shot.activeUrl);
      setLatestCapture(null);
      return shot;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Screen capture cancelled.';
      if (!/abort|cancel|notallowed/i.test(msg)) {
        setError(msg);
      }
      return null;
    } finally {
      setSnapping(false);
    }
  }, []);

  const handleSendWebhook = useCallback(
    async (capture: SavedContextCapture) => {
      if (!webhookConfig.webhookUrl.trim()) {
        setError('Add your n8n or Make webhook URL in Context Engine settings first.');
        return;
      }
      setDispatchingWebhook(true);
      setError(null);
      try {
        const res = await dispatchContextWebhook(webhookConfig, capture);
        const updated: SavedContextCapture = {
          ...capture,
          webhookStatus: res.ok ? 'sent' : 'failed',
          webhookMessage: res.message,
        };
        setLatestCapture(updated);
        onUpdateCapture(capture.id, {
          webhookStatus: updated.webhookStatus,
          webhookMessage: updated.webhookMessage,
        });
        onNotify(res.ok ? `Sent to ${webhookConfig.providerLabel.toUpperCase()} webhook` : res.message);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Webhook delivery failed.';
        setError(msg);
        onUpdateCapture(capture.id, { webhookStatus: 'failed', webhookMessage: msg });
      } finally {
        setDispatchingWebhook(false);
      }
    },
    [webhookConfig, onUpdateCapture, onNotify]
  );

  const handleRunExtraction = useCallback(
    async (autoSnapIfEmpty = false) => {
      const trimmedCommand = command.trim();
      if (!trimmedCommand && !capturedImage) {
        setError('Type a command or snap/upload a screenshot first.');
        return;
      }

      setAnalyzing(true);
      setError(null);

      try {
        let imgUrl = capturedImage;
        let mime = capturedMime;
        let src = captureSource;
        let winTitle = windowTitle;
        let urlCtx = activeUrl;

        // If user hit Snap & Run without an image yet on desktop, snap first
        if (autoSnapIfEmpty && !imgUrl && canScreenSnap) {
          const shot = await handleSnapScreen();
          if (shot) {
            imgUrl = shot.dataUrl;
            mime = shot.mimeType;
            src = shot.source;
            if (shot.windowTitle) winTitle = shot.windowTitle;
            if (shot.activeUrl) urlCtx = shot.activeUrl;
          }
        }

        const extracted: ContextExtractionResult = await analyzeScreenContext({
          command: trimmedCommand || 'Extract key details from this screen',
          imageDataUrl: imgUrl || undefined,
          mimeType: mime,
          windowTitle: winTitle.trim() || undefined,
          activeUrl: urlCtx.trim() || undefined,
        });

        const thumbnailDataUrl = imgUrl ? await createSmallThumbnail(imgUrl) : undefined;
        const saved: SavedContextCapture = {
          id: `ctx-${Date.now().toString(36)}`,
          command: trimmedCommand || 'Extract screen context',
          platform,
          captureSource: imgUrl ? src : src === 'share' ? 'share' : 'text',
          windowTitle: winTitle.trim() || undefined,
          thumbnailDataUrl: thumbnailDataUrl || undefined,
          extracted,
          webhookStatus: 'idle',
          createdAt: new Date().toISOString(),
        };

        setLatestCapture(saved);
        onCaptureSaved(saved);

        if (webhookConfig.autoSendOnExtract && webhookConfig.webhookUrl.trim()) {
          await handleSendWebhook(saved);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not analyze screen context.');
      } finally {
        setAnalyzing(false);
      }
    },
    [
      command,
      capturedImage,
      capturedMime,
      captureSource,
      windowTitle,
      activeUrl,
      canScreenSnap,
      handleSnapScreen,
      platform,
      onCaptureSaved,
      webhookConfig.autoSendOnExtract,
      webhookConfig.webhookUrl,
      handleSendWebhook,
    ]
  );

  const handleCopyJson = useCallback(async (capture: SavedContextCapture) => {
    try {
      const json = buildN8nPayloadJson(capture, webhookConfig.whatsappPhone);
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      onNotify('Copied automation JSON payload');
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      onNotify('Clipboard copy blocked in this view');
    }
  }, [webhookConfig.whatsappPhone, onNotify]);

  const handleDragStart = (e: React.PointerEvent) => {
    if (pipContainer || isMobile) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
    };
  };

  const handleDragMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;
    setDragOffset({
      x: Math.max(-360, Math.min(360, dragStartRef.current.origX + dx)),
      y: Math.max(-180, Math.min(260, dragStartRef.current.origY + dy)),
    });
  };

  const handleDragEnd = () => {
    dragStartRef.current = null;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void loadBlobImage(file, 'upload');
    }
  };

  if (!open && !pipContainer) return null;

  const widgetContent = (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={
        pipContainer
          ? 'min-h-screen w-full bg-[#08080A] text-[#F4F4F6] flex flex-col'
          : 'w-[min(94vw,440px)] max-h-[86dvh] rounded-2xl border border-white/[0.12] bg-[#0B0B10]/94 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.75)] text-[#F4F4F6] flex flex-col overflow-hidden'
      }
    >
      {/* Top Drag & Control Bar */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        className={`shrink-0 px-3.5 py-2.5 border-b border-white/[0.07] flex items-center justify-between gap-2 select-none ${
          !pipContainer && !isMobile ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {!pipContainer && !isMobile && (
            <GripHorizontal className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
          )}
          <span className="w-2 h-2 rounded-full bg-[#A855F7] shrink-0" />
          <span className="text-[11px] font-semibold tracking-[0.22em] text-[#F4F4F6] uppercase truncate">
            AEON Context
          </span>
          {!isMobile && (
            <span className="hidden sm:inline text-[10px] font-mono text-[#71717A] px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
              Alt+Space
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isNativeShell && (
            <button
              type="button"
              onClick={() => void handleToggleNativePin()}
              title={desktopPinned ? 'Pinned Always-on-Top' : 'Pin Always-on-Top'}
              className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors ${
                desktopPinned
                  ? 'bg-[#A855F7]/20 text-[#C084FC] border border-[#A855F7]/40'
                  : 'text-[#71717A] hover:text-[#F4F4F6] hover:bg-white/[0.06]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
          )}

          {canDocumentPip && !isNativeShell && (
            <button
              type="button"
              onClick={() => void handleTogglePip()}
              title={
                pipContainer
                  ? 'Dock back inside AEON'
                  : 'Pop out Always-on-Top over any app'
              }
              className={`h-7 px-2 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                pipContainer
                  ? 'bg-[#A855F7]/20 text-[#C084FC] border border-[#A855F7]/40'
                  : 'bg-white/[0.04] hover:bg-white/[0.09] text-[#D4D4D8] border border-white/[0.08]'
              }`}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span>{pipContainer ? 'Dock' : 'Float'}</span>
            </button>
          )}

          {!pipContainer && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettingsPanel();
              }}
              title="Webhook & Platform Setup"
              className="h-7 w-7 rounded-lg text-[#71717A] hover:text-[#F4F4F6] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (pipWindowRef.current && !pipWindowRef.current.closed) {
                pipWindowRef.current.close();
                pipWindowRef.current = null;
                setPipContainer(null);
              }
              onClose();
            }}
            aria-label="Close Floating Context Widget"
            className="h-7 w-7 rounded-lg text-[#71717A] hover:text-[#F4F4F6] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {/* Capture Source Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          {canScreenSnap && (
            <button
              type="button"
              disabled={snapping || analyzing}
              onClick={() => void handleSnapScreen()}
              className="h-8 px-3 rounded-lg bg-[#A855F7]/18 hover:bg-[#A855F7]/28 border border-[#A855F7]/40 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {snapping ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C084FC]" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-[#C084FC]" />
              )}
              <span>{isNativeShell ? 'Silent Snap' : 'Snap Screen'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={analyzing}
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#E4E4E7] inline-flex items-center gap-1.5 transition-colors"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#A855F7]" />
            <span>{isMobile ? 'Screenshot' : 'Upload Image'}</span>
          </button>

          {isMobile && (
            <button
              type="button"
              disabled={analyzing}
              onClick={() => cameraInputRef.current?.click()}
              className="h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#E4E4E7] inline-flex items-center gap-1.5 transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-[#A855F7]" />
              <span>Camera</span>
            </button>
          )}

          {!isMobile && (
            <span className="text-[11px] text-[#71717A] inline-flex items-center gap-1 ml-auto">
              <Clipboard className="w-3 h-3" />
              <span>Paste Ctrl+V</span>
            </span>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void loadBlobImage(file, 'upload');
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void loadBlobImage(file, 'upload');
              e.target.value = '';
            }}
          />
        </div>

        {/* Captured Screenshot Preview */}
        {capturedImage && (
          <div className="relative rounded-xl overflow-hidden border border-white/[0.1] bg-black/50">
            <img
              src={capturedImage}
              alt="Captured screen preview"
              className="w-full max-h-40 object-cover object-top"
            />
            <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/85 to-transparent flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium text-[#D4D4D8] truncate">
                {windowTitle || `Captured via ${captureSource}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCapturedImage(null);
                  setCaptureSource('text');
                }}
                aria-label="Remove screenshot"
                className="p-1 rounded bg-black/60 text-[#A1A1AA] hover:text-white transition-colors"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* Command Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunExtraction(false);
          }}
          className="space-y-2"
        >
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder='e.g. "Save this job and remind me tomorrow"'
              className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#A855F7]/60 focus:outline-none text-xs text-[#F4F4F6] placeholder:text-[#71717A]"
            />
            <button
              type="submit"
              disabled={analyzing || snapping}
              className="h-10 px-3.5 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
            >
              {analyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Extract</span>
            </button>
          </div>

          {/* Optional Active URL / Window context */}
          <input
            type="url"
            value={activeUrl}
            onChange={(e) => setActiveUrl(e.target.value)}
            placeholder="Optional link / job URL (https://...)"
            className="w-full h-8 px-3 rounded-lg bg-white/[0.02] border border-white/[0.07] focus:border-white/[0.18] focus:outline-none text-[11px] text-[#D4D4D8] placeholder:text-[#52525B]"
          />

          {/* Quick Command Presets */}
          {!latestCapture && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_COMMANDS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCommand(preset)}
                  className="text-[10px] text-[#A1A1AA] hover:text-[#F4F4F6] bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] rounded-md px-2 py-1 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
        </form>

        {/* One-Click Snap & Extract helper when no image attached yet on desktop */}
        {!capturedImage && canScreenSnap && !latestCapture && (
          <button
            type="button"
            disabled={snapping || analyzing}
            onClick={() => void handleRunExtraction(true)}
            className="w-full h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-xs font-medium text-[#E4E4E7] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Monitor className="w-3.5 h-3.5 text-[#A855F7]" />
            <span>Snap Active Screen &amp; Run Command</span>
          </button>
        )}

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3 py-2 text-[11px] text-red-200">
            {error}
          </div>
        )}

        {/* Structured Extraction Result & Action Execution */}
        {latestCapture && (
          <div className="rounded-xl border border-[#A855F7]/30 bg-white/[0.03] p-3 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#C084FC]">
                    {latestCapture.extracted.category}
                  </span>
                  {latestCapture.extracted.organization && (
                    <span className="text-[11px] text-[#A1A1AA] truncate">
                      · {latestCapture.extracted.organization}
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-medium text-[#F4F4F6] leading-snug mt-0.5">
                  {latestCapture.extracted.title}
                </h4>
              </div>
              {latestCapture.extracted.reminderLabel && (
                <span className="shrink-0 text-[10px] font-mono text-[#E9D5FF] bg-[#A855F7]/18 border border-[#A855F7]/35 rounded-md px-1.5 py-0.5">
                  {latestCapture.extracted.reminderLabel}
                </span>
              )}
            </div>

            {latestCapture.extracted.summary && (
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {latestCapture.extracted.summary}
              </p>
            )}

            {latestCapture.extracted.keyDetails.length > 0 && (
              <ul className="space-y-1 text-[11px] text-[#D4D4D8]">
                {latestCapture.extracted.keyDetails.map((detail, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#A855F7] mt-0.5">•</span>
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            )}

            {isSafeHttpUrl(latestCapture.extracted.url) && (
              <a
                href={latestCapture.extracted.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#C084FC] hover:underline break-all"
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                <span className="truncate max-w-[320px]">{latestCapture.extracted.url}</span>
              </a>
            )}

            {/* Action Execution Buttons */}
            <div className="pt-2 border-t border-white/[0.07] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSaveToSheets(latestCapture)}
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                <span>Save to Sheets</span>
              </button>

              <button
                type="button"
                onClick={() => onCreateCalendarReminder(latestCapture)}
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-sky-400" />
                <span>Calendar Alert</span>
              </button>

              <button
                type="button"
                disabled={dispatchingWebhook}
                onClick={() => void handleSendWebhook(latestCapture)}
                className="h-8 px-2.5 rounded-lg bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/40 text-[11px] font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {dispatchingWebhook ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : latestCapture.webhookStatus === 'sent' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Webhook className="w-3.5 h-3.5 text-[#C084FC]" />
                )}
                <span>
                  {latestCapture.webhookStatus === 'sent'
                    ? `Sent (${webhookConfig.providerLabel})`
                    : `Send to ${webhookConfig.providerLabel}`}
                </span>
              </button>

              <a
                href={buildSafeWhatsAppUrl(
                  webhookConfig.whatsappPhone,
                  latestCapture.extracted.whatsappMessage
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>WhatsApp</span>
              </a>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => void handleCopyJson(latestCapture)}
                className="text-[11px] text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center gap-1 transition-colors"
              >
                {copiedJson ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedJson ? 'Copied JSON' : 'Copy n8n / Local Script JSON'}</span>
              </button>

              {!webhookConfig.webhookUrl.trim() && !pipContainer && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettingsPanel();
                  }}
                  className="text-[11px] text-[#C084FC] hover:underline inline-flex items-center gap-1"
                >
                  <Send className="w-3 h-3" />
                  <span>Set Webhook</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // If popped into true OS-level Always-on-Top Document PiP window, portal directly into it
  if (pipContainer) {
    return createPortal(widgetContent, pipContainer);
  }

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none flex items-start sm:items-center justify-center p-3 pt-16 sm:pt-3"
      role="dialog"
      aria-label="AEON Always-on-Top Context Engine"
    >
      <div
        className="pointer-events-auto transition-transform duration-75"
        style={{ transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)` }}
      >
        {widgetContent}
      </div>
    </div>
  );
};
