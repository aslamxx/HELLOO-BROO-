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
  AdminUserDirectoryItem,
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
  LocationCaptureSource,
  LocationHistoryEntry,
  LoginHistoryEntry,
  LoginHistoryEventType,
  LoginHistoryProvider,
  WelcomeGreetingStyle,
} from '../types/eon';
import { VALID_WELCOME_GREETING_STYLES } from '../utils/welcomeGreetings';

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

const verifiedTokenClaimUids = new Set<string>();

/**
 * Ensures the Firebase Auth ID token sent to Firestore carries `email_verified: true`.
 * After clicking a verification link and calling `reload(user)`, the client SDK can have
 * `user.emailVerified === true` while the cached JWT still has `email_verified: false`.
 */
async function ensureFreshVerifiedToken(user: User): Promise<boolean> {
  if (!isVerifiedFirebaseUser(user)) return false;
  if (verifiedTokenClaimUids.has(user.uid)) return true;

  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult?.claims?.email_verified === true) {
      verifiedTokenClaimUids.add(user.uid);
      return true;
    }
    await user.getIdToken(true);
    const refreshedResult = await user.getIdTokenResult();
    if (refreshedResult?.claims?.email_verified === true) {
      verifiedTokenClaimUids.add(user.uid);
      return true;
    }
    return false;
  } catch {
    return user.emailVerified;
  }
}

const ALLOWED_USER_PROFILE_KEYS = new Set<string>([
  'uid',
  'displayName',
  'email',
  'photoURL',
  'voiceName',
  'backdropScene',
  'graphicsTier',
  'ambientTrack',
  'userHandle',
  'musicEnabled',
  'musicVolume',
  'voiceVolume',
  'welcomeGreetingStyle',
  'lastLoginAt',
  'lastLoginProvider',
  'lastLatitude',
  'lastLongitude',
  'lastLocationAccuracy',
  'locationConsentEnabled',
  'createdAt',
  'updatedAt',
]);

function isFirestoreTimestampValue(value: unknown): boolean {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'toDate' in value &&
      typeof (value as { toDate?: unknown }).toDate === 'function'
  );
}

function isExistingUserProfileSchemaValid(
  data: Record<string, unknown>,
  uid: string
): boolean {
  const keys = Object.keys(data);
  if (keys.some((k) => !ALLOWED_USER_PROFILE_KEYS.has(k))) return false;
  if (data.uid !== uid) return false;
  if (
    typeof data.displayName !== 'string' ||
    data.displayName.length < 1 ||
    data.displayName.length > 80
  ) {
    return false;
  }
  if (typeof data.email !== 'string' || data.email.length < 3 || data.email.length > 254) {
    return false;
  }
  if (
    'photoURL' in data &&
    (typeof data.photoURL !== 'string' || data.photoURL.length > 1024)
  ) {
    return false;
  }
  if (
    typeof data.voiceName !== 'string' ||
    !VALID_VOICES.includes(data.voiceName as EonVoiceName)
  ) {
    return false;
  }
  if (
    typeof data.backdropScene !== 'string' ||
    !VALID_BACKDROPS.includes(data.backdropScene as BackdropSceneId)
  ) {
    return false;
  }
  if (
    typeof data.graphicsTier !== 'string' ||
    !VALID_TIERS.includes(data.graphicsTier as GraphicsTier)
  ) {
    return false;
  }
  if (
    typeof data.ambientTrack !== 'string' ||
    !VALID_TRACKS.includes(data.ambientTrack as AmbientTrackId)
  ) {
    return false;
  }
  if (
    typeof data.userHandle !== 'string' ||
    data.userHandle.length < 1 ||
    data.userHandle.length > 40
  ) {
    return false;
  }
  if (typeof data.musicEnabled !== 'boolean') return false;
  if (
    typeof data.musicVolume !== 'number' ||
    !Number.isFinite(data.musicVolume) ||
    data.musicVolume < 0 ||
    data.musicVolume > 1
  ) {
    return false;
  }
  if (
    typeof data.voiceVolume !== 'number' ||
    !Number.isFinite(data.voiceVolume) ||
    data.voiceVolume < 0 ||
    data.voiceVolume > 1
  ) {
    return false;
  }
  if (
    'welcomeGreetingStyle' in data &&
    (typeof data.welcomeGreetingStyle !== 'string' ||
      !VALID_WELCOME_GREETING_STYLES.includes(data.welcomeGreetingStyle as WelcomeGreetingStyle))
  ) {
    return false;
  }
  if ('lastLoginAt' in data && !isFirestoreTimestampValue(data.lastLoginAt)) return false;
  if (
    'lastLoginProvider' in data &&
    (typeof data.lastLoginProvider !== 'string' ||
      !VALID_LOGIN_PROVIDERS.includes(data.lastLoginProvider as LoginHistoryProvider))
  ) {
    return false;
  }
  if (
    'lastLatitude' in data &&
    (typeof data.lastLatitude !== 'number' ||
      !Number.isFinite(data.lastLatitude) ||
      data.lastLatitude < -90 ||
      data.lastLatitude > 90)
  ) {
    return false;
  }
  if (
    'lastLongitude' in data &&
    (typeof data.lastLongitude !== 'number' ||
      !Number.isFinite(data.lastLongitude) ||
      data.lastLongitude < -180 ||
      data.lastLongitude > 180)
  ) {
    return false;
  }
  if (
    'lastLocationAccuracy' in data &&
    (typeof data.lastLocationAccuracy !== 'number' ||
      !Number.isFinite(data.lastLocationAccuracy) ||
      data.lastLocationAccuracy < 0 ||
      data.lastLocationAccuracy > 1000000)
  ) {
    return false;
  }
  if ('locationConsentEnabled' in data && typeof data.locationConsentEnabled !== 'boolean') {
    return false;
  }
  if (!isFirestoreTimestampValue(data.createdAt)) return false;
  if (!isFirestoreTimestampValue(data.updatedAt)) return false;
  return true;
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
  if (
    typeof data.welcomeGreetingStyle === 'string' &&
    VALID_WELCOME_GREETING_STYLES.includes(data.welcomeGreetingStyle as WelcomeGreetingStyle)
  ) {
    patch.welcomeGreetingStyle = data.welcomeGreetingStyle as WelcomeGreetingStyle;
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
  await ensureFreshVerifiedToken(user);

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const safeDisplayName =
    (user.displayName || user.email?.split('@')[0] || 'Explorer').trim().slice(0, 80) ||
    'Explorer';
  const safeEmail = user.email!.trim().slice(0, 254);
  if (safeEmail.length < 3) return null;
  const safeHandle =
    (localSettings.userHandle || safeDisplayName).trim().slice(0, 40) || 'Explorer';
  const safePhoto = user.photoURL ? user.photoURL.trim().slice(0, 1024) : undefined;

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
      welcomeGreetingStyle: VALID_WELCOME_GREETING_STYLES.includes(
        localSettings.welcomeGreetingStyle
      )
        ? localSettings.welcomeGreetingStyle
        : 'classic',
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
  const cloudPatch = extractCloudPreferences(existingData);

  if (!isExistingUserProfileSchemaValid(existingData, user.uid)) {
    const normalizedProfile: Record<string, unknown> = {
      uid: user.uid,
      displayName: safeDisplayName,
      email: safeEmail,
      voiceName:
        cloudPatch.voiceName ??
        (VALID_VOICES.includes(localSettings.voiceName) ? localSettings.voiceName : 'Kore'),
      backdropScene:
        cloudPatch.backdropScene ??
        (VALID_BACKDROPS.includes(localSettings.backdropScene)
          ? localSettings.backdropScene
          : 'cosmos_nebula'),
      graphicsTier:
        cloudPatch.graphicsTier ??
        (VALID_TIERS.includes(localSettings.graphicsTier) ? localSettings.graphicsTier : 'auto'),
      ambientTrack:
        cloudPatch.ambientTrack ??
        (VALID_TRACKS.includes(localSettings.ambientTrack)
          ? localSettings.ambientTrack
          : 'neural_cosmos'),
      userHandle: cloudPatch.userHandle ?? safeHandle,
      musicEnabled: cloudPatch.musicEnabled ?? Boolean(localSettings.musicEnabled),
      musicVolume: cloudPatch.musicVolume ?? clamp(localSettings.musicVolume, 0, 1),
      voiceVolume: cloudPatch.voiceVolume ?? clamp(localSettings.voiceVolume, 0, 1),
      welcomeGreetingStyle:
        cloudPatch.welcomeGreetingStyle ??
        (VALID_WELCOME_GREETING_STYLES.includes(localSettings.welcomeGreetingStyle)
          ? localSettings.welcomeGreetingStyle
          : 'classic'),
      createdAt: isFirestoreTimestampValue(existingData.createdAt)
        ? existingData.createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) {
      normalizedProfile.photoURL = safePhoto;
    } else if (
      typeof existingData.photoURL === 'string' &&
      existingData.photoURL.length <= 1024
    ) {
      normalizedProfile.photoURL = existingData.photoURL;
    }
    if (isFirestoreTimestampValue(existingData.lastLoginAt)) {
      normalizedProfile.lastLoginAt = existingData.lastLoginAt;
    }
    if (
      typeof existingData.lastLoginProvider === 'string' &&
      VALID_LOGIN_PROVIDERS.includes(existingData.lastLoginProvider as LoginHistoryProvider)
    ) {
      normalizedProfile.lastLoginProvider = existingData.lastLoginProvider;
    }
    if (
      typeof existingData.lastLatitude === 'number' &&
      Number.isFinite(existingData.lastLatitude)
    ) {
      normalizedProfile.lastLatitude = clamp(existingData.lastLatitude, -90, 90);
    }
    if (
      typeof existingData.lastLongitude === 'number' &&
      Number.isFinite(existingData.lastLongitude)
    ) {
      normalizedProfile.lastLongitude = clamp(existingData.lastLongitude, -180, 180);
    }
    if (
      typeof existingData.lastLocationAccuracy === 'number' &&
      Number.isFinite(existingData.lastLocationAccuracy)
    ) {
      normalizedProfile.lastLocationAccuracy = clamp(existingData.lastLocationAccuracy, 0, 1000000);
    }
    if (typeof existingData.locationConsentEnabled === 'boolean') {
      normalizedProfile.locationConsentEnabled = existingData.locationConsentEnabled;
    }

    try {
      await setDoc(ref, normalizedProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return cloudPatch;
  }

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

  return cloudPatch;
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
    welcomeGreetingStyle: VALID_WELCOME_GREETING_STYLES.includes(settings.welcomeGreetingStyle)
      ? settings.welcomeGreetingStyle
      : 'classic',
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

const pendingThreadWriteQueue = new Map<string, Promise<unknown>>();

/**
 * Atomically persists a chat message and creates or updates its parent chat thread
 * in a single Firestore batch, enforcing all blueprint size and schema constraints.
 * Serializes writes per thread to prevent create/update collisions during rapid turns.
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
  const queueKey = `${user.uid}:${safeThreadId}`;
  const prevTask = pendingThreadWriteQueue.get(queueKey) ?? Promise.resolve();

  const runPersist = async (): Promise<boolean> => {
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
  };

  const nextTask = prevTask.catch(() => undefined).then(runPersist);
  pendingThreadWriteQueue.set(queueKey, nextTask);
  try {
    return await nextTask;
  } finally {
    if (pendingThreadWriteQueue.get(queueKey) === nextTask) {
      pendingThreadWriteQueue.delete(queueKey);
    }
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

// --- User Login Details & Precise Location History Collection (/users/{uid}/loginHistory & /locationHistory) ---

export const ADMIN_BOOTSTRAP_EMAIL = 'mohammedaslams1998@gmail.com';

const VALID_LOGIN_PROVIDERS: readonly LoginHistoryProvider[] = ['google', 'email', 'session_resume'];
const VALID_LOGIN_EVENTS: readonly LoginHistoryEventType[] = [
  'sign_in',
  'sign_up',
  'session_resume',
  'sign_out',
];
const VALID_LOCATION_SOURCES: readonly LocationCaptureSource[] = [
  'login_capture',
  'manual_capture',
  'auto_checkin',
];

export function isBootstrapAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL
  );
}

function detectClientEnvironment(): {
  deviceType: 'desktop' | 'mobile' | 'tablet';
  platform: string;
  userAgent: string;
  timezone: string;
  language: string;
  screenResolution: string;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceType: 'desktop',
      platform: 'Unknown',
      userAgent: 'Unknown',
      timezone: 'UTC',
      language: 'en',
      screenResolution: '0x0',
    };
  }

  const ua = (navigator.userAgent || 'Browser').trim().slice(0, 280);
  const lowerUa = ua.toLowerCase();
  const deviceType: 'desktop' | 'mobile' | 'tablet' =
    /ipad|tablet|playbook|silk/.test(lowerUa) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      ? 'tablet'
      : /mobi|android|iphone|ipod/.test(lowerUa)
        ? 'mobile'
        : 'desktop';

  const navWithUAData = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const rawPlatform =
    navWithUAData.userAgentData?.platform || navigator.platform || 'Web Browser';
  const platform = String(rawPlatform).trim().slice(0, 80) || 'Web Browser';

  let timezone = 'UTC';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    timezone = 'UTC';
  }

  const language = (navigator.language || 'en-US').trim().slice(0, 24) || 'en-US';
  const width = Math.max(0, Math.round(window.screen?.width || window.innerWidth || 0));
  const height = Math.max(0, Math.round(window.screen?.height || window.innerHeight || 0));
  const screenResolution = `${width}x${height}`.slice(0, 24);

  return {
    deviceType,
    platform,
    userAgent: ua || 'Browser',
    timezone: timezone.trim().slice(0, 64) || 'UTC',
    language,
    screenResolution: screenResolution.length >= 3 ? screenResolution : '0x0',
  };
}

export interface CapturedGeoCoordinates {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  altitudeMeters?: number;
  headingDegrees?: number;
  speedMps?: number;
}

/**
 * Requests high-accuracy GPS/Wi-Fi coordinates from the browser Geolocation API.
 */
export function captureHighAccuracyPosition(timeoutMs = 12000): Promise<CapturedGeoCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported in this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = pos.coords;
        const result: CapturedGeoCoordinates = {
          latitude: clamp(Number(coords.latitude.toFixed(7)), -90, 90),
          longitude: clamp(Number(coords.longitude.toFixed(7)), -180, 180),
          accuracyMeters: clamp(Math.round(coords.accuracy || 0), 0, 1000000),
        };
        if (typeof coords.altitude === 'number' && Number.isFinite(coords.altitude)) {
          result.altitudeMeters = clamp(Number(coords.altitude.toFixed(1)), -1000, 100000);
        }
        if (
          typeof coords.heading === 'number' &&
          Number.isFinite(coords.heading) &&
          coords.heading >= 0 &&
          coords.heading <= 360
        ) {
          result.headingDegrees = clamp(Number(coords.heading.toFixed(1)), 0, 360);
        }
        if (typeof coords.speed === 'number' && Number.isFinite(coords.speed) && coords.speed >= 0) {
          result.speedMps = clamp(Number(coords.speed.toFixed(2)), 0, 500);
        }
        resolve(result);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              'Location access was denied. Allow location permission in your browser site settings to save precise coordinates.'
            )
          );
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location request timed out. Move near a window or try again.'));
        } else {
          reject(new Error('Unable to determine precise location right now.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: Math.max(2000, Math.min(30000, timeoutMs)),
        maximumAge: 0,
      }
    );
  });
}

/**
 * Persists an immutable login event under /users/{uid}/loginHistory/{eventId}
 * and atomically updates lastLoginAt / lastLoginProvider on /users/{uid}.
 */
export async function recordLoginHistoryToCloud(
  user: User,
  input: {
    provider: LoginHistoryProvider;
    eventType: LoginHistoryEventType;
  }
): Promise<string | null> {
  if (!isVerifiedFirebaseUser(user)) return null;
  await ensureFreshVerifiedToken(user);

  const eventId = sanitizeId(
    `login-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    'login'
  );
  const path = `users/${user.uid}/loginHistory/${eventId}`;
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const eventRef = doc(db, 'users', user.uid, 'loginHistory', eventId);

  const env = detectClientEnvironment();
  const safeProvider = VALID_LOGIN_PROVIDERS.includes(input.provider)
    ? input.provider
    : 'session_resume';
  const safeEvent = VALID_LOGIN_EVENTS.includes(input.eventType)
    ? input.eventType
    : 'session_resume';
  const safeEmail = user.email!.trim().slice(0, 254);
  if (safeEmail.length < 3) return null;
  const safeName =
    (user.displayName || user.email?.split('@')[0] || 'Explorer').trim().slice(0, 80) ||
    'Explorer';

  try {
    await setDoc(eventRef, {
      ownerId: user.uid,
      email: safeEmail,
      displayName: safeName || 'Explorer',
      provider: safeProvider,
      eventType: safeEvent,
      deviceType: env.deviceType,
      platform: env.platform,
      userAgent: env.userAgent,
      timezone: env.timezone,
      language: env.language,
      screenResolution: env.screenResolution,
      sequence: clamp(Date.now(), 0, MAX_SEQUENCE),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  try {
    await updateDoc(userRef, {
      lastLoginAt: serverTimestamp(),
      lastLoginProvider: safeProvider,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return eventId;
}

/**
 * Persists an immutable precise location capture under /users/{uid}/locationHistory/{entryId}
 * and updates latest location summary on /users/{uid}.
 */
export async function recordLocationHistoryToCloud(
  user: User,
  input: CapturedGeoCoordinates & {
    source: LocationCaptureSource;
  }
): Promise<string | null> {
  if (!isVerifiedFirebaseUser(user)) return null;
  await ensureFreshVerifiedToken(user);

  const entryId = sanitizeId(
    `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    'loc'
  );
  const path = `users/${user.uid}/locationHistory/${entryId}`;
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const entryRef = doc(db, 'users', user.uid, 'locationHistory', entryId);

  const env = detectClientEnvironment();
  const safeLat = clamp(input.latitude, -90, 90);
  const safeLng = clamp(input.longitude, -180, 180);
  const safeAcc = clamp(input.accuracyMeters, 0, 1000000);
  const safeSource = VALID_LOCATION_SOURCES.includes(input.source)
    ? input.source
    : 'manual_capture';

  const safeEmail = user.email!.trim().slice(0, 254);
  if (safeEmail.length < 3) return null;
  const entryPayload: Record<string, unknown> = {
    ownerId: user.uid,
    email: safeEmail,
    latitude: safeLat,
    longitude: safeLng,
    accuracyMeters: safeAcc,
    source: safeSource,
    timezone: env.timezone,
    sequence: clamp(Date.now(), 0, MAX_SEQUENCE),
    createdAt: serverTimestamp(),
  };
  if (typeof input.altitudeMeters === 'number' && Number.isFinite(input.altitudeMeters)) {
    entryPayload.altitudeMeters = clamp(input.altitudeMeters, -1000, 100000);
  }
  if (typeof input.headingDegrees === 'number' && Number.isFinite(input.headingDegrees)) {
    entryPayload.headingDegrees = clamp(input.headingDegrees, 0, 360);
  }
  if (typeof input.speedMps === 'number' && Number.isFinite(input.speedMps)) {
    entryPayload.speedMps = clamp(input.speedMps, 0, 500);
  }

  try {
    await setDoc(entryRef, entryPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  try {
    await updateDoc(userRef, {
      lastLatitude: safeLat,
      lastLongitude: safeLng,
      lastLocationAccuracy: safeAcc,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return entryId;
}

export async function saveLocationConsentToCloud(user: User, enabled: boolean): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      locationConsentEnabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserLoginHistory(
  targetUserId: string,
  onEntries: (entries: LoginHistoryEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeUid = sanitizeId(targetUserId, 'user');
  const path = `users/${safeUid}/loginHistory`;
  const q = query(
    collection(db, 'users', safeUid, 'loginHistory'),
    where('ownerId', '==', safeUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: LoginHistoryEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : safeUid,
          email: typeof d.email === 'string' ? d.email : '',
          displayName: typeof d.displayName === 'string' ? d.displayName : 'Explorer',
          provider: VALID_LOGIN_PROVIDERS.includes(d.provider as LoginHistoryProvider)
            ? (d.provider as LoginHistoryProvider)
            : 'session_resume',
          eventType: VALID_LOGIN_EVENTS.includes(d.eventType as LoginHistoryEventType)
            ? (d.eventType as LoginHistoryEventType)
            : 'session_resume',
          deviceType:
            d.deviceType === 'mobile' || d.deviceType === 'tablet' ? d.deviceType : 'desktop',
          platform: typeof d.platform === 'string' ? d.platform : 'Web',
          userAgent: typeof d.userAgent === 'string' ? d.userAgent : '',
          timezone: typeof d.timezone === 'string' ? d.timezone : 'UTC',
          language: typeof d.language === 'string' ? d.language : 'en',
          screenResolution: typeof d.screenResolution === 'string' ? d.screenResolution : '',
          sequence:
            typeof d.sequence === 'number' && Number.isFinite(d.sequence)
              ? d.sequence
              : toEpochMs(toIsoTimestamp(d.createdAt)),
          createdAt: toIsoTimestamp(d.createdAt),
        };
      });
      items.sort((a, b) => b.sequence - a.sequence);
      onEntries(items);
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

export function subscribeUserLocationHistory(
  targetUserId: string,
  onEntries: (entries: LocationHistoryEntry[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeUid = sanitizeId(targetUserId, 'user');
  const path = `users/${safeUid}/locationHistory`;
  const q = query(
    collection(db, 'users', safeUid, 'locationHistory'),
    where('ownerId', '==', safeUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: LocationHistoryEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : safeUid,
          email: typeof d.email === 'string' ? d.email : '',
          latitude: typeof d.latitude === 'number' ? d.latitude : 0,
          longitude: typeof d.longitude === 'number' ? d.longitude : 0,
          accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : 0,
          ...(typeof d.altitudeMeters === 'number' ? { altitudeMeters: d.altitudeMeters } : {}),
          ...(typeof d.headingDegrees === 'number' ? { headingDegrees: d.headingDegrees } : {}),
          ...(typeof d.speedMps === 'number' ? { speedMps: d.speedMps } : {}),
          source: VALID_LOCATION_SOURCES.includes(d.source as LocationCaptureSource)
            ? (d.source as LocationCaptureSource)
            : 'manual_capture',
          timezone: typeof d.timezone === 'string' ? d.timezone : 'UTC',
          sequence:
            typeof d.sequence === 'number' && Number.isFinite(d.sequence)
              ? d.sequence
              : toEpochMs(toIsoTimestamp(d.createdAt)),
          createdAt: toIsoTimestamp(d.createdAt),
        };
      });
      items.sort((a, b) => b.sequence - a.sequence);
      onEntries(items);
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

export async function deleteLoginHistoryEntryFromCloud(
  user: User,
  targetUserId: string,
  eventId: string
): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const safeUid = sanitizeId(targetUserId, 'user');
  const safeEventId = sanitizeId(eventId, 'login');
  const path = `users/${safeUid}/loginHistory/${safeEventId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'loginHistory', safeEventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteLocationHistoryEntryFromCloud(
  user: User,
  targetUserId: string,
  entryId: string
): Promise<void> {
  if (!isVerifiedFirebaseUser(user)) return;
  const safeUid = sanitizeId(targetUserId, 'user');
  const safeEntryId = sanitizeId(entryId, 'loc');
  const path = `users/${safeUid}/locationHistory/${safeEntryId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'locationHistory', safeEntryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Verified bootstrap admin only: subscribes to the complete registered /users directory
 * so the site owner can inspect saved login & location history anytime.
 */
export function subscribeAdminUsersDirectory(
  user: User,
  onUsers: (users: AdminUserDirectoryItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!isBootstrapAdminUser(user)) {
    onUsers([]);
    return () => {};
  }

  const path = 'users';
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const items: AdminUserDirectoryItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          uid: docSnap.id,
          displayName: typeof d.displayName === 'string' ? d.displayName : 'Explorer',
          email: typeof d.email === 'string' ? d.email : '',
          photoURL: typeof d.photoURL === 'string' ? d.photoURL : undefined,
          lastLoginAt: d.lastLoginAt ? toIsoTimestamp(d.lastLoginAt) : undefined,
          lastLoginProvider: VALID_LOGIN_PROVIDERS.includes(
            d.lastLoginProvider as LoginHistoryProvider
          )
            ? (d.lastLoginProvider as LoginHistoryProvider)
            : undefined,
          lastLatitude: typeof d.lastLatitude === 'number' ? d.lastLatitude : undefined,
          lastLongitude: typeof d.lastLongitude === 'number' ? d.lastLongitude : undefined,
          lastLocationAccuracy:
            typeof d.lastLocationAccuracy === 'number' ? d.lastLocationAccuracy : undefined,
          locationConsentEnabled:
            typeof d.locationConsentEnabled === 'boolean' ? d.locationConsentEnabled : undefined,
          createdAt: toIsoTimestamp(d.createdAt),
          updatedAt: toIsoTimestamp(d.updatedAt),
        };
      });
      items.sort(
        (a, b) =>
          toEpochMs(b.lastLoginAt || b.updatedAt) - toEpochMs(a.lastLoginAt || a.updatedAt)
      );
      onUsers(items);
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

