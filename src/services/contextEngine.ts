import type {
  ContextExtractionResult,
  ContextWebhookConfig,
  SavedContextCapture,
} from '../types/eon';

export type DetectedPlatform = 'windows' | 'macos' | 'android' | 'ios' | 'web';

const WEBHOOK_CONFIG_STORAGE_KEY = 'aeon_context_webhook_v1';
const CAPTURES_STORAGE_KEY = 'aeon_context_captures_v1';

export interface AeonDesktopBridge {
  platform?: string;
  captureActiveScreen?: () => Promise<{
    dataUrl: string;
    windowTitle?: string;
    activeUrl?: string;
  }>;
  setAlwaysOnTop?: (enabled: boolean) => Promise<void>;
  onGlobalShortcut?: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    aeonDesktop?: AeonDesktopBridge;
    documentPictureInPicture?: {
      requestWindow: (options?: {
        width?: number;
        height?: number;
      }) => Promise<Window>;
      window?: Window | null;
    };
  }
}

export function detectUserPlatform(): DetectedPlatform {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua) || (ua.includes('mac') && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/android/.test(ua)) return 'android';
  if (/mac os x|macintosh/.test(ua)) return 'macos';
  if (/windows|win32|win64/.test(ua)) return 'windows';
  return 'web';
}

export function supportsDisplayMediaCapture(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function')
  );
}

export function supportsDocumentPip(): boolean {
  return typeof window !== 'undefined' && Boolean(window.documentPictureInPicture?.requestWindow);
}

export function isRunningInDesktopShell(): boolean {
  return typeof window !== 'undefined' && Boolean(window.aeonDesktop?.captureActiveScreen);
}

export function loadContextWebhookConfig(): ContextWebhookConfig {
  const defaults: ContextWebhookConfig = {
    webhookUrl: '',
    providerLabel: 'n8n',
    authHeaderName: 'authorization',
    authToken: '',
    autoSendOnExtract: false,
    whatsappPhone: '',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(WEBHOOK_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ContextWebhookConfig>;
    return {
      webhookUrl: typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl : '',
      providerLabel:
        parsed.providerLabel === 'make' || parsed.providerLabel === 'custom'
          ? parsed.providerLabel
          : 'n8n',
      authHeaderName:
        parsed.authHeaderName === 'x-api-key' || parsed.authHeaderName === 'x-webhook-secret'
          ? parsed.authHeaderName
          : 'authorization',
      authToken: typeof parsed.authToken === 'string' ? parsed.authToken : '',
      autoSendOnExtract: Boolean(parsed.autoSendOnExtract),
      whatsappPhone: typeof parsed.whatsappPhone === 'string' ? parsed.whatsappPhone : '',
    };
  } catch {
    return defaults;
  }
}

export function saveContextWebhookConfig(config: ContextWebhookConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEBHOOK_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedContextCaptures(): SavedContextCapture[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CAPTURES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedContextCapture[];
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveContextCaptures(captures: SavedContextCapture[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAPTURES_STORAGE_KEY, JSON.stringify(captures.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

/**
 * Downscales and compresses any captured screenshot or uploaded image to a crisp JPEG data URL
 * (max 1440px edge) so Gemini Vision extracts small text accurately with fast upload latency.
 */
export async function compressImageBlobToDataUrl(
  blob: Blob,
  maxDimension = 1440,
  quality = 0.84
): Promise<{ dataUrl: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode screenshot image.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return { dataUrl, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Captures a single screenshot of the user's active screen/window:
 * - Uses silent native Electron desktopCapturer when running inside AEON Desktop Shell.
 * - Uses standard Web getDisplayMedia single-frame snap (and immediately stops the stream) on Windows/macOS browsers.
 */
export async function captureActiveScreenFrame(): Promise<{
  dataUrl: string;
  mimeType: string;
  windowTitle?: string;
  activeUrl?: string;
  source: 'electron' | 'screen';
}> {
  if (window.aeonDesktop?.captureActiveScreen) {
    const nativeShot = await window.aeonDesktop.captureActiveScreen();
    return {
      dataUrl: nativeShot.dataUrl,
      mimeType: nativeShot.dataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
      windowTitle: nativeShot.windowTitle,
      activeUrl: nativeShot.activeUrl,
      source: 'electron',
    };
  }

  if (!supportsDisplayMediaCapture()) {
    throw new Error(
      'Direct screen capture is not supported in this mobile browser. Tap Upload Screenshot or Paste Image instead.'
    );
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 1 },
    audio: false,
  });

  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();

    await new Promise<void>((resolve) => {
      if (video.readyState >= 2) {
        window.setTimeout(resolve, 120);
      } else {
        video.onloadeddata = () => window.setTimeout(resolve, 120);
      }
    });

    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    const scale = Math.min(1, 1440 / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not read video frame.');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const trackLabel = stream.getVideoTracks()[0]?.label || undefined;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    return {
      dataUrl,
      mimeType: 'image/jpeg',
      windowTitle: trackLabel,
      source: 'screen',
    };
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export async function analyzeScreenContext(input: {
  command: string;
  imageDataUrl?: string;
  mimeType?: string;
  windowTitle?: string;
  activeUrl?: string;
}): Promise<ContextExtractionResult> {
  const timezone =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';

  const resp = await fetch('/api/context-capture/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      command: input.command,
      imageBase64: input.imageDataUrl,
      mimeType: input.mimeType,
      windowTitle: input.windowTitle,
      activeUrl: input.activeUrl,
      currentIsoTime: new Date().toISOString(),
      timezone,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    extracted?: ContextExtractionResult;
    error?: string;
  };
  if (!resp.ok || !data.extracted) {
    throw new Error(data.error || `Context extraction failed (${resp.status}).`);
  }
  return data.extracted;
}

export async function dispatchContextWebhook(
  config: ContextWebhookConfig,
  capture: SavedContextCapture
): Promise<{ ok: boolean; statusCode?: number; message: string }> {
  const resp = await fetch('/api/context-capture/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      webhookUrl: config.webhookUrl.trim(),
      authHeaderName: config.authHeaderName,
      authToken: config.authToken.trim() || undefined,
      payload: {
        provider: config.providerLabel,
        captureId: capture.id,
        command: capture.command,
        platform: capture.platform,
        captureSource: capture.captureSource,
        windowTitle: capture.windowTitle || '',
        extracted: capture.extracted,
        whatsappPhone: config.whatsappPhone.replace(/[^\d+]/g, '').slice(0, 20),
        capturedAt: capture.createdAt,
      },
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    statusCode?: number;
    message?: string;
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || data.message || `Webhook delivery failed (${resp.status}).`);
  }
  return {
    ok: Boolean(data.ok),
    statusCode: data.statusCode,
    message: data.message || 'Delivered to webhook.',
  };
}

export function buildSafeWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '').slice(0, 16);
  const encodedText = encodeURIComponent(message.slice(0, 600));
  return digits
    ? `https://wa.me/${digits}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildN8nPayloadJson(capture: SavedContextCapture, whatsappPhone = ''): string {
  return JSON.stringify(
    {
      source: 'aeon-context-engine',
      captureId: capture.id,
      platform: capture.platform,
      command: capture.command,
      extracted: capture.extracted,
      whatsappPhone: whatsappPhone.replace(/[^\d+]/g, ''),
      capturedAt: capture.createdAt,
    },
    null,
    2
  );
}
