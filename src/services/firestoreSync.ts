import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AmbientTrackId,
  BackdropSceneId,
  CameraPreset,
  ChatMessage,
  ChatMode,
  ChatThread,
  EonSettings,
  EonVoiceName,
  ExecutedActionLog,
  GraphicsTier,
  HologramFormation,
  HologramPreset,
} from '../types/eon';

const VALID_VOICES: readonly EonVoiceName[] = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'];
const VALID_BACKDROPS: readonly BackdropSceneId[] = [
  'cosmos_nebula',
  'aurora_obsidian',
  'volumetric_void',
];
const VALID_TIERS: readonly GraphicsTier[] = ['auto', 'high', 'balanced', 'low'];
const VALID_TRACKS: readonly AmbientTrackId[] = [
  'neural_cosmos',
  'cybernetic_intelligence',
  'celestial_realm',
  'intelligence_core',
  'spatial_architecture',
];
const VALID_FORMATIONS: readonly HologramFormation[] = [
  'eon_constellation',
  'nebula',
  'torus',
  'helix',
  'matrix',
  'vortex',
];
const VALID_CAMERAS: readonly CameraPreset[] = ['overview', 'hero', 'closeup', 'top', 'orbit'];
const VALID_CATEGORIES = ['Work', 'Personal', 'General', 'Daily'] as const;
const VALID_PRIORITIES = ['Low', 'Medium', 'High'] as const;

export interface CloudDailyNote {
  id: string;
  ownerId: string;
  title: string;
  category: (typeof VALID_CATEGORIES)[number];
  priority: (typeof VALID_PRIORITIES)[number];
  status: 'open' | 'completed';
  notes: string;
  createdAt: string;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function sanitizeHexColor(hex?: string): string {
  if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) {
    return hex;
  }
  return '#22D3EE';
}

function toIsoTimestamp(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value) {
    try {
      return (value as Timestamp).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

function isVerifiedFirebaseUser(user: User | null): user is User {
  return Boolean(user && user.uid && user.email && user.emailVerified);
}

function extractCloudPreferences(data: Record<string, unknown>): Partial<EonSettings> {
  const patch: Partial<EonSettings> = {};
  if (typeof data.voiceName === 'string' && VALID_VOICES.includes(data.voiceName as EonVoiceName)) {
    patch.voiceName = data.voiceName as EonVoiceName;
  }
  if (
    typeof data.backdropScene === 'string' &&
    VALID_BACKDROPS.includes(data.backdropScene as BackdropSceneId)
  ) {
    patch.backdropScene = data.backdropScene as BackdropSceneId;
  }
  if (
    typeof data.graphicsTier === 'string' &&
    VALID_TIERS.includes(data.graphicsTier as GraphicsTier)
  ) {
    patch.graphicsTier = data.graphicsTier as GraphicsTier;
  }
  if (
    typeof data.ambientTrack === 'string' &&
    VALID_TRACKS.includes(data.ambientTrack as AmbientTrackId)
  ) {
    patch.ambientTrack = data.ambientTrack as AmbientTrackId;
  }
  if (typeof data.userHandle === 'string' && data.userHandle.trim().length > 0) {
    patch.userHandle = data.userHandle.trim().slice(0, 40);
  }
  if (typeof data.musicEnabled === 'boolean') {
    patch.musicEnabled = data.musicEnabled;
  }
  if (typeof data.musicVolume === 'number' && Number.isFinite(data.musicVolume)) {
    patch.musicVolume = clamp(data.musicVolume, 0, 1);
  }
  if (typeof data.voiceVolume === 'number' && Number.isFinite(data.voiceVolume)) {
    patch.voiceVolume = clamp(data.voiceVolume, 0, 1);
  }
  return patch;
}

/**
 * Ensures the signed-in, email-verified user has an owner-scoped profile document at /users/{uid}.
 * Returns any cloud-persisted EON settings if the profile already existed.
 */
export async function upsertUserProfile(
  user: User,
  localSettings: EonSettings
): Promise<Partial<EonSettings> | null> {
  if (!isVerifiedFirebaseUser(user)) return null;

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const safeDisplayName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    'Explorer'
  )
    .trim()
    .slice(0, 80);
  const safeEmail = user.email!.trim().slice(0, 254);
  const safeHandle = (localSettings.userHandle || safeDisplayName).trim().slice(0, 40) || 'Explorer';
  const safePhoto = user.photoURL ? user.photoURL.slice(0, 1024) : undefined;

  if (!snap.exists()) {
    const newProfile: Record<string, unknown> = {
      uid: user.uid,
      displayName: safeDisplayName,
      email: safeEmail,
      voiceName: VALID_VOICES.includes(localSettings.voiceName) ? localSettings.voiceName : 'Kore',
      backdropScene: VALID_BACKDROPS.includes(localSettings.backdropScene)
        ? localSettings.backdropScene
        : 'cosmos_nebula',
      graphicsTier: VALID_TIERS.includes(localSettings.graphicsTier)
        ? localSettings.graphicsTier
        : 'auto',
      ambientTrack: VALID_TRACKS.includes(localSettings.ambientTrack)
        ? localSettings.ambientTrack
        : 'neural_cosmos',
      userHandle: safeHandle,
      musicEnabled: Boolean(localSettings.musicEnabled),
      musicVolume: clamp(localSettings.musicVolume, 0, 1),
      voiceVolume: clamp(localSettings.voiceVolume, 0, 1),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) {
      newProfile.photoURL = safePhoto;
    }

    try {
      await setDoc(ref, newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return null;
  }

  const existingData = snap.data() as Record<string, unknown>;
  const identityChanged =
    existingData.displayName !== safeDisplayName ||
    existingData.email !== safeEmail ||
    (safePhoto !== undefined && existingData.photoURL !== safePhoto);

  if (identityChanged) {
    const identityPatch: Record<string, unknown> = {
      displayName: safeDisplayName,
      email: safeEmail,
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) {
      identityPatch.photoURL = safePhoto;
    }
    try {
      await updateDoc(ref, identityPatch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return extractCloudPreferences(existingData);
}

/**
 * Persists user voice, backdrop, graphics, and soundscape preferences to /users/{uid}.
 */
export async function saveUserPreferencesToCloud(
  user: User,
  settings: EonSettings
): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const patch = {
    voiceName: VALID_VOICES.includes(settings.voiceName) ? settings.voiceName : 'Kore',
    backdropScene: VALID_BACKDROPS.includes(settings.backdropScene)
      ? settings.backdropScene
      : 'cosmos_nebula',
    graphicsTier: VALID_TIERS.includes(settings.graphicsTier) ? settings.graphicsTier : 'auto',
    ambientTrack: VALID_TRACKS.includes(settings.ambientTrack)
      ? settings.ambientTrack
      : 'neural_cosmos',
    userHandle: (settings.userHandle || 'Explorer').trim().slice(0, 40) || 'Explorer',
    musicEnabled: Boolean(settings.musicEnabled),
    musicVolume: clamp(settings.musicVolume, 0, 1),
    voiceVolume: clamp(settings.voiceVolume, 0, 1),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Subscribes to live preference changes on /users/{uid}.
 */
export function subscribeUserProfile(
  user: User,
  onPreferences: (patch: Partial<EonSettings>) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      onPreferences(extractCloudPreferences(snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

/**
 * Saves a 3D hologram scene preset to /users/{uid}/presets/{presetId}.
 */
export async function saveHologramPresetToCloud(
  user: User,
  preset: HologramPreset
): Promise<string | null> {
  if (!isVerifiedFirebaseUser(user)) return null;

  const presetId = sanitizeId(preset.id || preset.name, 'preset');
  const path = `users/${user.uid}/presets/${presetId}`;
  const ref = doc(db, 'users', user.uid, 'presets', presetId);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const normalizedFields = {
    name: (preset.name || 'Saved Cosmos').trim().slice(0, 60) || 'Saved Cosmos',
    formation: VALID_FORMATIONS.includes(preset.formation)
      ? preset.formation
      : 'eon_constellation',
    ultravioletWeight: clamp(preset.ultravioletWeight, 0, 1.5),
    magentaWeight: clamp(preset.magentaWeight, 0, 1.5),
    limeWeight: clamp(preset.limeWeight, 0, 1.5),
    turbulence: clamp(preset.turbulence, 0, 1.5),
    audioGain: clamp(preset.audioGain, 0, 3.0),
    speed: clamp(preset.speed, 0, 3.0),
    cameraPreset: VALID_CAMERAS.includes(preset.cameraPreset) ? preset.cameraPreset : 'hero',
    bulbColorHex: sanitizeHexColor(preset.bulbColorHex),
    updatedAt: serverTimestamp(),
  };

  if (existingSnap.exists()) {
    try {
      await updateDoc(ref, normalizedFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        ownerId: user.uid,
        ...normalizedFields,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return presetId;
}

/**
 * Subscribes to the user's cloud-saved 3D hologram presets with secure ownerId query filter.
 */
export function subscribeUserPresets(
  user: User,
  onPresets: (presets: HologramPreset[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${user.uid}/presets`;
  const q = query(
    collection(db, 'users', user.uid, 'presets'),
    where('ownerId', '==', user.uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: HologramPreset[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          name: typeof d.name === 'string' ? d.name : 'Saved Cosmos',
          creator: user.displayName || 'You (Cloud)',
          formation: VALID_FORMATIONS.includes(d.formation as HologramFormation)
            ? (d.formation as HologramFormation)
            : 'eon_constellation',
          ultravioletWeight:
            typeof d.ultravioletWeight === 'number' ? d.ultravioletWeight : 0.85,
          magentaWeight: typeof d.magentaWeight === 'number' ? d.magentaWeight : 0.55,
          limeWeight: typeof d.limeWeight === 'number' ? d.limeWeight : 0.2,
          turbulence: typeof d.turbulence === 'number' ? d.turbulence : 0.42,
          audioGain: typeof d.audioGain === 'number' ? d.audioGain : 1.35,
          speed: typeof d.speed === 'number' ? d.speed : 1.0,
          cameraPreset: VALID_CAMERAS.includes(d.cameraPreset as CameraPreset)
            ? (d.cameraPreset as CameraPreset)
            : 'hero',
          bulbColorHex: typeof d.bulbColorHex === 'string' ? d.bulbColorHex : '#22D3EE',
          createdAt: toIsoTimestamp(d.createdAt),
        };
      });
      onPresets(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function deleteHologramPresetFromCloud(
  user: User,
  presetId: string
): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const safeId = sanitizeId(presetId, 'preset');
  const path = `users/${user.uid}/presets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'presets', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createDailyNoteInCloud(
  user: User,
  input: {
    title: string;
    category?: string;
    priority?: string;
    notes?: string;
  }
): Promise<string | null> {
  if (!isVerifiedFirebaseUser(user)) return null;
  const noteId = sanitizeId(`note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, 'note');
  const path = `users/${user.uid}/notes/${noteId}`;
  const ref = doc(db, 'users', user.uid, 'notes', noteId);

  const category = VALID_CATEGORIES.includes(input.category as (typeof VALID_CATEGORIES)[number])
    ? (input.category as (typeof VALID_CATEGORIES)[number])
    : 'General';
  const priority = VALID_PRIORITIES.includes(input.priority as (typeof VALID_PRIORITIES)[number])
    ? (input.priority as (typeof VALID_PRIORITIES)[number])
    : 'Medium';

  try {
    await setDoc(ref, {
      ownerId: user.uid,
      title: input.title.trim().slice(0, 160) || 'Untitled Note',
      category,
      priority,
      status: 'open',
      notes: (input.notes || '').trim().slice(0, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return noteId;
}

export async function completeDailyNoteInCloud(user: User, noteId: string): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const safeId = sanitizeId(noteId, 'note');
  const path = `users/${user.uid}/notes/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', user.uid, 'notes', safeId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserNotes(
  user: User,
  onNotes: (notes: CloudDailyNote[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${user.uid}/notes`;
  const q = query(
    collection(db, 'users', user.uid, 'notes'),
    where('ownerId', '==', user.uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CloudDailyNote[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : user.uid,
          title: typeof d.title === 'string' ? d.title : 'Untitled Note',
          category: VALID_CATEGORIES.includes(d.category as (typeof VALID_CATEGORIES)[number])
            ? (d.category as (typeof VALID_CATEGORIES)[number])
            : 'General',
          priority: VALID_PRIORITIES.includes(d.priority as (typeof VALID_PRIORITIES)[number])
            ? (d.priority as (typeof VALID_PRIORITIES)[number])
            : 'Medium',
          status: d.status === 'completed' ? 'completed' : 'open',
          notes: typeof d.notes === 'string' ? d.notes : '',
          createdAt: toIsoTimestamp(d.createdAt),
        };
      });
      onNotes(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// --- Cloud-Synced AI Chat Threads & Messages (/users/{uid}/chatThreads/{threadId}) ---

const VALID_CHAT_MODES: readonly ChatMode[] = ['companion', 'fast', 'think', 'pulse_format'];
const MAX_THREAD_TITLE_LEN = 120;
const MAX_THREAD_PREVIEW_LEN = 240;
const MAX_MESSAGE_TEXT_LEN = 16000;
const MAX_ACTION_SUMMARIES = 10;
const MAX_ACTION_SUMMARY_LEN = 240;
const MAX_LATENCY_MS = 300000;
const MAX_MESSAGE_COUNT = 5000;
const MAX_SEQUENCE = 10000000000000;

export function createChatThreadId(): string {
  return sanitizeId(
    `thread-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    'thread'
  );
}

export function buildChatThreadTitle(rawText: string): string {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return 'New Conversation';
  if (normalized.length <= 72) return normalized.slice(0, MAX_THREAD_TITLE_LEN);
  return `${normalized.slice(0, 69).trimEnd()}...`.slice(0, MAX_THREAD_TITLE_LEN);
}

function sanitizeChatMode(mode: unknown): ChatMode {
  return typeof mode === 'string' && VALID_CHAT_MODES.includes(mode as ChatMode)
    ? (mode as ChatMode)
    : 'companion';
}

function toEpochMs(iso: string): number {
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Subscribes to all AI chat threads owned by the signed-in user in real time,
 * sorted newest-updated first without requiring a composite Firestore index.
 */
export function subscribeUserChatThreads(
  user: User,
  onThreads: (threads: ChatThread[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${user.uid}/chatThreads`;
  const q = query(
    collection(db, 'users', user.uid, 'chatThreads'),
    where('ownerId', '==', user.uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChatThread[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : user.uid,
          title: typeof d.title === 'string' && d.title.trim() ? d.title : 'New Conversation',
          lastMode: sanitizeChatMode(d.lastMode),
          lastMessagePreview:
            typeof d.lastMessagePreview === 'string' ? d.lastMessagePreview : '',
          messageCount:
            typeof d.messageCount === 'number' && Number.isFinite(d.messageCount)
              ? Math.max(0, Math.floor(d.messageCount))
              : 0,
          createdAt: toIsoTimestamp(d.createdAt),
          updatedAt: toIsoTimestamp(d.updatedAt),
        };
      });
      items.sort((a, b) => toEpochMs(b.updatedAt) - toEpochMs(a.updatedAt));
      onThreads(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

/**
 * Subscribes to all persisted messages for a single chat thread in real time,
 * ordered deterministically by monotonic sequence then timestamp.
 */
export function subscribeChatThreadMessages(
  user: User,
  threadId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeThreadId = sanitizeId(threadId, 'thread');
  const path = `users/${user.uid}/chatThreads/${safeThreadId}/messages`;
  const q = query(
    collection(db, 'users', user.uid, 'chatThreads', safeThreadId, 'messages'),
    where('ownerId', '==', user.uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChatMessage[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const actionSummaries = Array.isArray(d.actionSummaries)
          ? d.actionSummaries
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .slice(0, MAX_ACTION_SUMMARIES)
          : [];
        const actions: ExecutedActionLog[] | undefined =
          actionSummaries.length > 0
            ? actionSummaries.map((summary) => ({ type: 'mode', summary }))
            : undefined;
        const seq =
          typeof d.sequence === 'number' && Number.isFinite(d.sequence)
            ? d.sequence
            : toEpochMs(toIsoTimestamp(d.createdAt));

        return {
          id: docSnap.id,
          role: d.role === 'user' ? 'user' : 'assistant',
          text: typeof d.text === 'string' ? d.text : '',
          mode: sanitizeChatMode(d.mode),
          timestamp: toIsoTimestamp(d.createdAt),
          sequence: seq,
          ...(typeof d.latencyMs === 'number' && Number.isFinite(d.latencyMs)
            ? { latencyMs: Math.round(d.latencyMs) }
            : {}),
          ...(actions ? { actions } : {}),
        };
      });

      items.sort((a, b) => {
        const seqDiff = (a.sequence ?? 0) - (b.sequence ?? 0);
        if (seqDiff !== 0) return seqDiff;
        return toEpochMs(a.timestamp) - toEpochMs(b.timestamp);
      });
      onMessages(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

/**
 * Atomically persists a chat message and creates or updates its parent chat thread
 * in a single Firestore batch, enforcing all blueprint size and schema constraints.
 */
export async function persistChatMessageToCloud(
  user: User,
  input: {
    threadId: string;
    message: ChatMessage;
    titleHint?: string;
  }
): Promise<boolean> {
  if (!isVerifiedFirebaseUser(user)) return false;

  const safeThreadId = sanitizeId(input.threadId, 'thread');
  const safeMsgId = sanitizeId(input.message.id, 'msg');
  const threadPath = `users/${user.uid}/chatThreads/${safeThreadId}`;
  const msgPath = `${threadPath}/messages/${safeMsgId}`;

  const threadRef = doc(db, 'users', user.uid, 'chatThreads', safeThreadId);
  const msgRef = doc(db, 'users', user.uid, 'chatThreads', safeThreadId, 'messages', safeMsgId);

  let threadSnap;
  try {
    threadSnap = await getDoc(threadRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, threadPath);
  }

  const safeMode = sanitizeChatMode(input.message.mode);
  const safeText = (input.message.text || '').trim().slice(0, MAX_MESSAGE_TEXT_LEN) || '...';
  const safePreview = safeText.replace(/\s+/g, ' ').slice(0, MAX_THREAD_PREVIEW_LEN);
  const safeSequence = clamp(
    typeof input.message.sequence === 'number' ? input.message.sequence : Date.now(),
    0,
    MAX_SEQUENCE
  );

  const actionSummaries = (input.message.actions ?? [])
    .map((a) => (a.summary || '').trim().slice(0, MAX_ACTION_SUMMARY_LEN))
    .filter((s) => s.length > 0)
    .slice(0, MAX_ACTION_SUMMARIES);

  const msgPayload: Record<string, unknown> = {
    ownerId: user.uid,
    threadId: safeThreadId,
    role: input.message.role === 'user' ? 'user' : 'assistant',
    text: safeText,
    mode: safeMode,
    sequence: safeSequence,
    createdAt: serverTimestamp(),
  };

  if (
    typeof input.message.latencyMs === 'number' &&
    Number.isFinite(input.message.latencyMs) &&
    input.message.latencyMs >= 0
  ) {
    msgPayload.latencyMs = Math.round(clamp(input.message.latencyMs, 0, MAX_LATENCY_MS));
  }

  if (actionSummaries.length > 0) {
    msgPayload.actionSummaries = actionSummaries;
  }

  const batch = writeBatch(db);

  if (threadSnap.exists()) {
    const existingData = threadSnap.data() as Record<string, unknown>;
    const currentCount =
      typeof existingData.messageCount === 'number' && Number.isFinite(existingData.messageCount)
        ? Math.max(0, Math.floor(existingData.messageCount))
        : 0;
    const nextCount = Math.min(MAX_MESSAGE_COUNT, currentCount + 1);
    const existingTitle = typeof existingData.title === 'string' ? existingData.title : '';
    const updatePayload: Record<string, unknown> = {
      lastMode: safeMode,
      lastMessagePreview: safePreview,
      messageCount: nextCount,
      updatedAt: serverTimestamp(),
    };
    if (
      (!existingTitle || existingTitle === 'New Conversation') &&
      input.message.role === 'user'
    ) {
      updatePayload.title = buildChatThreadTitle(input.titleHint || safeText);
    }
    batch.update(threadRef, updatePayload);
  } else {
    const initialTitle = buildChatThreadTitle(
      input.titleHint || (input.message.role === 'user' ? safeText : 'New Conversation')
    );
    batch.set(threadRef, {
      ownerId: user.uid,
      title: initialTitle,
      lastMode: safeMode,
      lastMessagePreview: safePreview,
      messageCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(msgRef, msgPayload);

  try {
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }
}

export async function renameChatThreadInCloud(
  user: User,
  threadId: string,
  nextTitle: string
): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const safeThreadId = sanitizeId(threadId, 'thread');
  const safeTitle = buildChatThreadTitle(nextTitle);
  const path = `users/${user.uid}/chatThreads/${safeThreadId}`;
  try {
    await updateDoc(doc(db, 'users', user.uid, 'chatThreads', safeThreadId), {
      title: safeTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Deletes a chat thread and all of its persisted messages in chunked atomic batches.
 */
export async function deleteChatThreadFromCloud(user: User, threadId: string): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const safeThreadId = sanitizeId(threadId, 'thread');
  const threadPath = `users/${user.uid}/chatThreads/${safeThreadId}`;
  const messagesPath = `${threadPath}/messages`;

  let msgDocs;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'chatThreads', safeThreadId, 'messages'),
      where('ownerId', '==', user.uid)
    );
    const snap = await getDocs(q);
    msgDocs = snap.docs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, messagesPath);
  }

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < msgDocs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const slice = msgDocs.slice(i, i + CHUNK_SIZE);
      for (const mDoc of slice) {
        batch.delete(mDoc.ref);
      }
      if (i + CHUNK_SIZE >= msgDocs.length) {
        batch.delete(doc(db, 'users', user.uid, 'chatThreads', safeThreadId));
      }
      await batch.commit();
    }
    if (msgDocs.length === 0) {
      await deleteDoc(doc(db, 'users', user.uid, 'chatThreads', safeThreadId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, threadPath);
  }
}
