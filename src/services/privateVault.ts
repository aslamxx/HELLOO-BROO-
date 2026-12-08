import type { LocalVaultPayload, PrivacyPosture, PrivacySettings } from '../types/eon';

export const PRIVATE_OWNER_EMAIL = 'mohammedaslams1998@gmail.com';

const PRIVACY_SETTINGS_KEY = 'aeon-privacy-settings-v1';
const ENCRYPTED_VAULT_KEY = 'aeon-private-vault-v1';
const PBKDF2_ITERATIONS = 150_000;

interface EncryptedVaultEnvelope {
  version: 1;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

// Volatile in-memory cryptographic session (never written to disk or storage)
let activeVaultKey: CryptoKey | null = null;
let activeVaultSalt: Uint8Array | null = null;

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  posture: 'strict_private',
  ownerLockEmail: PRIVATE_OWNER_EMAIL,
  allowCloudSync: false,
  allowWebSearchAndMaps: false,
  allowSmartBridgeWebhooks: false,
  allowGoogleWorkspace: false,
  allowLocationCapture: false,
  allowMultiUserRoom: false,
  autoLockMinutes: 30,
  localLlmEndpoint: 'http://127.0.0.1:11434/v1/chat/completions',
  localLlmModel: 'llama3.2',
};

export function isAuthorizedOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === PRIVATE_OWNER_EMAIL.toLowerCase();
}

export function applyPosturePreset(
  current: PrivacySettings,
  posture: PrivacyPosture
): PrivacySettings {
  if (posture === 'airgapped_local') {
    return {
      ...current,
      posture,
      allowCloudSync: false,
      allowWebSearchAndMaps: false,
      allowSmartBridgeWebhooks: false,
      allowGoogleWorkspace: false,
      allowLocationCapture: false,
      allowMultiUserRoom: false,
    };
  }
  if (posture === 'strict_private') {
    return {
      ...current,
      posture,
      allowCloudSync: false,
      allowWebSearchAndMaps: false,
      allowSmartBridgeWebhooks: false,
      allowGoogleWorkspace: false,
      allowLocationCapture: false,
      allowMultiUserRoom: false,
    };
  }
  // connected_private: keeps single-owner lock & local vault, unlocks optional web search/workspace
  return {
    ...current,
    posture,
    allowWebSearchAndMaps: true,
    allowGoogleWorkspace: true,
    allowMultiUserRoom: false,
  };
}

export function loadPrivacySettings(): PrivacySettings {
  try {
    const raw = window.localStorage.getItem(PRIVACY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_PRIVACY_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PrivacySettings>;
    const posture: PrivacyPosture =
      parsed.posture === 'airgapped_local' ||
      parsed.posture === 'connected_private' ||
      parsed.posture === 'strict_private'
        ? parsed.posture
        : 'strict_private';

    const merged: PrivacySettings = {
      ...DEFAULT_PRIVACY_SETTINGS,
      ...parsed,
      posture,
      ownerLockEmail: PRIVATE_OWNER_EMAIL,
      // Multi-user rooms remain hard-disabled in strict_private and airgapped_local
      allowMultiUserRoom: posture === 'connected_private' ? Boolean(parsed.allowMultiUserRoom) : false,
      autoLockMinutes:
        typeof parsed.autoLockMinutes === 'number' && Number.isFinite(parsed.autoLockMinutes)
          ? Math.max(0, Math.min(240, Math.round(parsed.autoLockMinutes)))
          : DEFAULT_PRIVACY_SETTINGS.autoLockMinutes,
    };
    if (posture === 'airgapped_local') {
      return applyPosturePreset(merged, 'airgapped_local');
    }
    return merged;
  } catch {
    return { ...DEFAULT_PRIVACY_SETTINGS };
  }
}

export function savePrivacySettings(settings: PrivacySettings): void {
  try {
    window.localStorage.setItem(PRIVACY_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function buildPrivacyRequestHeaders(settings: PrivacySettings): Record<string, string> {
  const isPrivate = settings.posture === 'strict_private' || settings.posture === 'airgapped_local' || !settings.allowCloudSync;
  return {
    'X-AEON-Private-Mode': isPrivate ? '1' : '0',
    'X-AEON-Posture': settings.posture,
    'X-AEON-Allow-Search': settings.allowWebSearchAndMaps && settings.posture !== 'airgapped_local' ? '1' : '0',
    'X-AEON-Allow-Webhooks': settings.allowSmartBridgeWebhooks && settings.posture !== 'airgapped_local' ? '1' : '0',
  };
}

// --- Web Crypto AES-256-GCM Helpers ---

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function ensureCryptoAvailable(): SubtleCrypto {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Browser Web Crypto API is required for AES-256-GCM local vault encryption.');
  }
  return window.crypto.subtle;
}

async function deriveVaultKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const subtle = ensureCryptoAvailable();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptPayloadWithKey(
  payload: LocalVaultPayload,
  key: CryptoKey,
  salt: Uint8Array
): Promise<EncryptedVaultEnvelope> {
  const subtle = ensureCryptoAvailable();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    version: 1,
    algorithm: 'AES-GCM-256',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    updatedAt: payload.updatedAt || new Date().toISOString(),
  };
}

async function decryptEnvelope(
  envelope: EncryptedVaultEnvelope,
  passphrase: string
): Promise<{ payload: LocalVaultPayload; key: CryptoKey; salt: Uint8Array }> {
  const subtle = ensureCryptoAvailable();
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const cipherBytes = base64ToBytes(envelope.ciphertext);
  const key = await deriveVaultKey(passphrase, salt);

  const ivCopy = new Uint8Array(iv.byteLength);
  ivCopy.set(iv);
  const cipherCopy = new Uint8Array(cipherBytes.byteLength);
  cipherCopy.set(cipherBytes);

  try {
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: ivCopy },
      key,
      cipherCopy
    );
    const decoded = new TextDecoder().decode(plainBuffer);
    const parsed = JSON.parse(decoded) as LocalVaultPayload;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.threads)) {
      throw new Error('Vault data format is invalid.');
    }
    return { payload: parsed, key, salt };
  } catch {
    throw new Error('Incorrect vault passphrase or corrupted encrypted vault.');
  }
}

export function hasEncryptedLocalVault(): boolean {
  try {
    const raw = window.localStorage.getItem(ENCRYPTED_VAULT_KEY);
    return Boolean(raw && raw.length > 20);
  } catch {
    return false;
  }
}

export function isLocalVaultUnlocked(): boolean {
  return Boolean(activeVaultKey && activeVaultSalt);
}

export function lockLocalVault(): void {
  activeVaultKey = null;
  activeVaultSalt = null;
}

export async function createEncryptedLocalVault(
  passphrase: string,
  initialPayload: LocalVaultPayload
): Promise<LocalVaultPayload> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 4) {
    throw new Error('Please choose a vault passphrase or PIN with at least 4 characters.');
  }
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveVaultKey(trimmed, salt);
  const stamped: LocalVaultPayload = {
    ...initialPayload,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  const envelope = await encryptPayloadWithKey(stamped, key, salt);
  window.localStorage.setItem(ENCRYPTED_VAULT_KEY, JSON.stringify(envelope));
  activeVaultKey = key;
  activeVaultSalt = salt;
  return stamped;
}

export async function unlockEncryptedLocalVault(passphrase: string): Promise<LocalVaultPayload> {
  const raw = window.localStorage.getItem(ENCRYPTED_VAULT_KEY);
  if (!raw) {
    throw new Error('No local encrypted vault exists yet on this device.');
  }
  let envelope: EncryptedVaultEnvelope;
  try {
    envelope = JSON.parse(raw) as EncryptedVaultEnvelope;
  } catch {
    throw new Error('Stored vault envelope is unreadable.');
  }
  const { payload, key, salt } = await decryptEnvelope(envelope, passphrase.trim());
  activeVaultKey = key;
  activeVaultSalt = salt;
  return payload;
}

export async function saveToEncryptedLocalVault(payload: LocalVaultPayload): Promise<boolean> {
  if (!activeVaultKey || !activeVaultSalt) return false;
  try {
    const stamped: LocalVaultPayload = {
      ...payload,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    const envelope = await encryptPayloadWithKey(stamped, activeVaultKey, activeVaultSalt);
    window.localStorage.setItem(ENCRYPTED_VAULT_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function exportEncryptedVaultRaw(): string | null {
  try {
    return window.localStorage.getItem(ENCRYPTED_VAULT_KEY);
  } catch {
    return null;
  }
}

export async function importEncryptedVaultBackup(
  rawJson: string,
  passphrase: string
): Promise<LocalVaultPayload> {
  let envelope: EncryptedVaultEnvelope;
  try {
    envelope = JSON.parse(rawJson) as EncryptedVaultEnvelope;
  } catch {
    throw new Error('Selected file is not a valid .aeonvault encrypted backup.');
  }
  if (!envelope || envelope.version !== 1 || !envelope.ciphertext || !envelope.iv || !envelope.salt) {
    throw new Error('Backup file is missing required AES-256-GCM vault fields.');
  }
  const { payload, key, salt } = await decryptEnvelope(envelope, passphrase.trim());
  window.localStorage.setItem(ENCRYPTED_VAULT_KEY, JSON.stringify(envelope));
  activeVaultKey = key;
  activeVaultSalt = salt;
  return payload;
}

export function panicWipeAllLocalVaultData(): void {
  lockLocalVault();
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k.startsWith('aeon-') ||
          k.startsWith('hello-eon') ||
          k.startsWith('hello_eon') ||
          k.includes('vault') ||
          k.includes('smart_bridge'))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // ignore sessionStorage errors
  }
}
