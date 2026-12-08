// Native-like Web API Bridges: Screen Wake Lock, Web Notifications, Web Bluetooth, Smart Home Webhook Bridge, and Web Skills Portal

export interface BluetoothPeripheralInfo {
  id: string;
  name: string;
  connected: boolean;
  batteryLevel: number | null;
  connectedAt: string;
}

export interface SmartBridgeConfig {
  webhookUrl: string;
  authHeaderName: string;
  authToken: string;
  autoSyncToggles: boolean;
  routineNotifications: boolean;
}

export interface WebSkillItem {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  category: 'smart_home' | 'media' | 'workspace' | 'custom';
  isCustom?: boolean;
}

const SMART_BRIDGE_STORAGE_KEY = 'hello_eon_smart_bridge_v1';
const SKILLS_STORAGE_KEY = 'hello_eon_web_skills_v1';

export const DEFAULT_SMART_BRIDGE_CONFIG: SmartBridgeConfig = {
  webhookUrl: '',
  authHeaderName: 'Authorization',
  authToken: '',
  autoSyncToggles: false,
  routineNotifications: true,
};

export const DEFAULT_WEB_SKILLS: WebSkillItem[] = [
  {
    id: 'skill-ha',
    name: 'Home Assistant',
    subtitle: 'Local & Cloud Smart Home Dashboard',
    url: 'https://my.home-assistant.io/',
    category: 'smart_home',
  },
  {
    id: 'skill-keep',
    name: 'Google Keep',
    subtitle: 'Quick Notes & Voice Checklists',
    url: 'https://keep.google.com/',
    category: 'workspace',
  },
  {
    id: 'skill-ytmusic',
    name: 'YouTube Music',
    subtitle: 'Ambient & Focus Playlists',
    url: 'https://music.youtube.com/',
    category: 'media',
  },
  {
    id: 'skill-cal',
    name: 'Google Calendar',
    subtitle: 'Full Month & Team View',
    url: 'https://calendar.google.com/',
    category: 'workspace',
  },
];

// --- Safe HTTPS URL Validation ---
export function validateSafeHttpsUrl(raw: string): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a URL first.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid full URL starting with https://.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only secure https:// URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'Remove embedded credentials from the URL.' };
  }
  return { valid: true, normalized: parsed.toString() };
}

// --- Screen Wake Lock ---
let activeWakeLock: WakeLockSentinel | null = null;

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator && Boolean(navigator.wakeLock);
}

export async function acquireScreenWakeLock(): Promise<boolean> {
  if (!isWakeLockSupported()) return false;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
  try {
    if (activeWakeLock && !activeWakeLock.released) return true;
    const sentinel = await navigator.wakeLock.request('screen');
    if (sentinel) {
      activeWakeLock = sentinel;
      sentinel.addEventListener('release', () => {
        if (activeWakeLock === sentinel) activeWakeLock = null;
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  if (!activeWakeLock) return;
  try {
    await activeWakeLock.release();
  } catch {
    // ignore release errors
  } finally {
    activeWakeLock = null;
  }
}

// --- Web Notifications ---
export function isNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationsSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendEonNotification(title: string, body: string): boolean {
  if (!isNotificationsSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}

// --- Web Bluetooth (GATT Discovery) ---
interface BluetoothRemoteGATTCharacteristicLike {
  readValue: () => Promise<DataView>;
}

interface BluetoothRemoteGATTServiceLike {
  getCharacteristic: (uuid: string) => Promise<BluetoothRemoteGATTCharacteristicLike>;
}

interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect: () => Promise<BluetoothRemoteGATTServerLike>;
  getPrimaryService: (uuid: string) => Promise<BluetoothRemoteGATTServiceLike>;
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
}

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }) => Promise<BluetoothDeviceLike>;
  };
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export async function scanBluetoothPeripheral(): Promise<BluetoothPeripheralInfo> {
  const nav = navigator as NavigatorWithBluetooth;
  if (!nav.bluetooth) {
    throw new Error(
      'Web Bluetooth is unavailable in this browser. Use Chrome/Edge on Android or Desktop, or use Smart Bridge webhooks below.'
    );
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: ['battery_service', 'device_information'],
  });

  let connected = false;
  let batteryLevel: number | null = null;

  if (device.gatt) {
    try {
      const server = await device.gatt.connect();
      connected = Boolean(server.connected);
      try {
        const batteryService = await server.getPrimaryService('battery_service');
        const levelChar = await batteryService.getCharacteristic('battery_level');
        const value = await levelChar.readValue();
        batteryLevel = value.getUint8(0);
      } catch {
        // Not all BLE devices expose battery_service
      }
    } catch {
      // Device selected even if GATT connection declined
    }
  }

  return {
    id: device.id,
    name: device.name || 'Unnamed Bluetooth Device',
    connected,
    batteryLevel,
    connectedAt: new Date().toISOString(),
  };
}

// --- Smart Bridge Persistence & Server Relay ---
export function loadSmartBridgeConfig(): SmartBridgeConfig {
  try {
    const raw = localStorage.getItem(SMART_BRIDGE_STORAGE_KEY);
    if (!raw) return DEFAULT_SMART_BRIDGE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SmartBridgeConfig>;
    return {
      webhookUrl: typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl : '',
      authHeaderName:
        typeof parsed.authHeaderName === 'string' && parsed.authHeaderName.trim()
          ? parsed.authHeaderName
          : 'Authorization',
      authToken: typeof parsed.authToken === 'string' ? parsed.authToken : '',
      autoSyncToggles: Boolean(parsed.autoSyncToggles),
      routineNotifications:
        typeof parsed.routineNotifications === 'boolean' ? parsed.routineNotifications : true,
    };
  } catch {
    return DEFAULT_SMART_BRIDGE_CONFIG;
  }
}

export function saveSmartBridgeConfig(config: SmartBridgeConfig): void {
  try {
    localStorage.setItem(SMART_BRIDGE_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

export async function triggerSmartBridgeWebhook(
  config: SmartBridgeConfig,
  payload: Record<string, unknown>,
  extraHeaders?: Record<string, string>
): Promise<{ ok: boolean; statusCode: number; message: string }> {
  if (extraHeaders?.['X-AEON-Allow-Webhooks'] === '0') {
    throw new Error(
      'Blocked by AEON Privacy Shield: Enable Smart-Home Webhooks in Privacy Shield to dispatch outbound triggers.'
    );
  }
  const check = validateSafeHttpsUrl(config.webhookUrl);
  if (!check.valid || !check.normalized) {
    throw new Error(check.error || 'Enter a valid HTTPS webhook URL.');
  }

  const resp = await fetch('/api/smart-bridge/trigger', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(extraHeaders || {}),
    },
    body: JSON.stringify({
      webhookUrl: check.normalized,
      authHeaderName: config.authHeaderName.trim() || undefined,
      authToken: config.authToken.trim() || undefined,
      payload,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    statusCode?: number;
    message?: string;
    error?: string;
  };

  if (!resp.ok) {
    throw new Error(data.error || data.message || `Bridge request failed (${resp.status}).`);
  }

  return {
    ok: Boolean(data.ok),
    statusCode: data.statusCode ?? resp.status,
    message: data.message || 'Smart Bridge command delivered.',
  };
}

// --- Web Skills Portal Persistence ---
export function loadWebSkills(): WebSkillItem[] {
  try {
    const raw = localStorage.getItem(SKILLS_STORAGE_KEY);
    if (!raw) return DEFAULT_WEB_SKILLS;
    const parsed = JSON.parse(raw) as WebSkillItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_WEB_SKILLS;
    return parsed.filter((item) => item && typeof item.url === 'string' && validateSafeHttpsUrl(item.url).valid);
  } catch {
    return DEFAULT_WEB_SKILLS;
  }
}

export function saveWebSkills(skills: WebSkillItem[]): void {
  try {
    localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(skills));
  } catch {
    // ignore storage quota errors
  }
}
