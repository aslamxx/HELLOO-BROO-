import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  ChevronDown,
  Database,
  EyeOff,
  LogIn,
  LogOut,
  PictureInPicture2,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AssistantSessionProvider,
  PEDESTAL_MODE_META,
  useAssistantSession,
} from './context/AssistantSessionContext';
import { aeonSoundEngine } from './engine/audio/aeonSoundEngine';
import {
  HologramCanvas,
  type AvatarScreenAnchor,
  type HologramCameraActions,
} from './components/HologramCanvas';
import type {
  AvatarDebugControlsInput,
  CustomAvatarAsset,
} from './engine/avatar/avatarTypes';
import { detectAvatarSentiment } from './engine/avatar/avatarVoiceDriver';
import { isValidGlbAvatarUrl } from './engine/avatar/glbAvatarLoader';
import { AdaptiveBrainPanel } from './components/AdaptiveBrainPanel';
import { AvatarFacialDebugHud } from './components/AvatarFacialDebugHud';
import { BottomControlDock } from './components/BottomControlDock';
import { ChatDrawer } from './components/ChatDrawer';
import { ChatOnlyOverlayWindow } from './components/ChatOnlyOverlayWindow';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { ConnectorsHub, type ConnectorSubView } from './components/ConnectorsHub';
import { ContextEnginePanel } from './components/ContextEnginePanel';
import { ExplorePanel } from './components/ExplorePanel';
import {
  FloatingContextWidget,
  type IncomingSharedContext,
} from './components/FloatingContextWidget';
import { GmailPage } from './components/GmailPage';
import {
  extractActiveSentence,
  LiveSentenceCaptionCard,
} from './components/LiveSentenceCaptionCard';
import { LiveProjectionCard } from './components/LiveProjectionCard';
import {
  MemoryFilamentOverlay,
  type MemoryFilamentEvent,
} from './components/MemoryFilamentOverlay';
import { MemorySparksOverlay } from './components/MemorySparksOverlay';
import { NodeInspectorHud } from './components/NodeInspectorHud';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlannerPanel, type PlannerTabId } from './components/PlannerPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SecretVisualDrawer } from './components/SecretVisualDrawer';
import { ServicesHub, type ServiceSubView } from './components/ServicesHub';
import { SettingsModal } from './components/SettingsModal';
import { SkillsPortalModal } from './components/SkillsPortalModal';
import { DataHistoryModal } from './components/DataHistoryModal';
import { SmartRoomSidebar } from './components/SmartRoomSidebar';
import { AwakeningOverlay } from './components/AwakeningOverlay';
import { HelloEonLogo } from './components/HelloEonLogo';
import {
  AuthPage,
  type AuthGateStage,
  type AuthPageMode,
  type SessionInitProgress,
} from './components/AuthPage';
import {
  acquireScreenWakeLock,
  loadSmartBridgeConfig,
  releaseScreenWakeLock,
  saveSmartBridgeConfig,
  sendEonNotification,
  triggerSmartBridgeWebhook,
  type SmartBridgeConfig,
} from './services/deviceBridge';
import {
  loadContextWebhookConfig,
  loadSavedContextCaptures,
  saveContextCaptures,
  saveContextWebhookConfig,
} from './services/contextEngine';
import {
  getCurrentFirebaseUser,
  loadCachedAccountSnapshot,
  logoutEmailAccount,
  mapFirebaseUserToAccount,
  parseAuthRouteFromLocation,
  pushAppRoute,
  pushAuthRoute,
  refreshAuthVerificationStatus,
  resendVerificationEmail,
  saveCachedAccountSnapshot,
  subscribeToAuthSession,
} from './services/accountAuth';
import {
  captureHighAccuracyPosition,
  createChatThreadId,
  deleteChatThreadFromCloud,
  persistChatMessageToCloud,
  recordLocationHistoryToCloud,
  recordLoginHistoryToCloud,
  renameChatThreadInCloud,
  saveLocationConsentToCloud,
  saveUserPreferencesToCloud,
  subscribeChatThreadMessages,
  subscribeUserChatThreads,
  subscribeUserLocationHistory,
  subscribeUserLoginHistory,
  subscribeUserPresets,
  subscribeUserProfile,
  upsertUserProfile,
} from './services/firestoreSync';
import { LiveVoiceClient } from './services/liveVoiceClient';
import {
  AlwaysOnWakeWordService,
  type WakeWordStatus,
  type WakeWordTriggerPayload,
} from './services/alwaysOnWakeWord';
import { RoomSocketClient } from './services/roomSocket';
import { AmbientMusicController } from './services/audio/ambientMusicController';
import { VISUAL_MODES } from './engine/modes/visualModeController';
import { resolveWelcomeGreetingMessage } from './utils/welcomeGreetings';
import type { CosmicEventType } from './engine/cosmos/cosmicEventDirector';
import type { PeerBeaconUpdate } from './engine/cosmos/peerBeaconsManager';
import {
  appendSheetTaskRow,
  createDailyTaskSpreadsheet,
  createGoogleCalendarEvent,
  createGoogleTask,
  deleteGoogleCalendarEvent,
  deleteGoogleTask,
  extractSpreadsheetId,
  fetchGmailMessages,
  fetchGoogleCalendarEvents,
  fetchGoogleTasks,
  fetchSheetTasks,
  initGoogleAuth,
  loadWorkspaceSnapshotCache,
  modifyGmailMessageLabels,
  saveWorkspaceSnapshotCache,
  sendGmailMessage,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  toggleGoogleTask,
  trashGmailMessage,
  updateGoogleCalendarEvent,
  updateSheetTaskStatus,
} from './services/googleWorkspace';
import type {
  AdaptiveAnalysisResult,
  AdaptivePreference,
  AeonPedestalMode,
  AmbientTrackId,
  AudioSpectrumFrame,
  AuthRedirectTarget,
  AvatarBehaviorState,
  AvatarDebugEmotionMode,
  AvatarDebugVisemeId,
  AvatarFacialTelemetry,
  AvatarMorphSyncInfo,
  AvatarSentiment,
  CalendarEventItem,
  ChatMessage,
  ChatMode,
  ChatThread,
  ContextWebhookConfig,
  EonAccountUser,
  EonSettings,
  EonVisualMode,
  EonVoiceName,
  ExecutedActionLog,
  GmailMessageItem,
  HabitEvent,
  HologramFormation,
  HologramPreset,
  LearnedRoutine,
  LocationHistoryEntry,
  LoginHistoryEntry,
  LoginHistoryEventType,
  LoginHistoryProvider,
  MemorySparkItem,
  Participant,
  ParticleRipple,
  PendingWorkspaceMutation,
  ProjectionCardPayload,
  PulseFormatResult,
  SavedContextCapture,
  SheetTaskRow,
  SmartRoomState,
  SpatialNode,
  TaskItem,
  VoiceSessionStatus,
} from './types/eon';

const SETTINGS_STORAGE_KEY = 'hello-eon-settings-v1';
const SHEET_ID_STORAGE_KEY = 'hello_eon_sheet_id_v1';
const ACTIVE_CHAT_THREAD_STORAGE_PREFIX = 'hello-eon-active-chat-thread-v1-';
const LOCATION_AUTOCAPTURE_STORAGE_KEY = 'hello_eon_loc_autocapture_v1';
const LOGIN_LOGGED_SESSION_PREFIX = 'hello_eon_login_logged_v1_';
const LOCATION_CAPTURED_SESSION_PREFIX = 'hello_eon_loc_captured_v1_';
const CUSTOM_GLB_URL_STORAGE_KEY = 'aeon_custom_glb_url_v1';

function extractAvatarLabelFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : rawUrl;
  } catch {
    return rawUrl;
  }
}

async function inspectGlbRigMetadata(
  file: File
): Promise<{ morphCount: number; hasSkin: boolean }> {
  try {
    const headerBuf = await file.slice(0, 20).arrayBuffer();
    if (headerBuf.byteLength < 20) return { morphCount: 0, hasSkin: false };
    const header = new DataView(headerBuf);
    const magic = header.getUint32(0, true);
    const version = header.getUint32(4, true);
    const jsonChunkLength = header.getUint32(12, true);
    const jsonChunkType = header.getUint32(16, true);
    if (magic !== 0x46546c67 || version !== 2 || jsonChunkType !== 0x4e4f534a) {
      return { morphCount: 0, hasSkin: false };
    }
    if (jsonChunkLength === 0 || jsonChunkLength > 8 * 1024 * 1024) {
      return { morphCount: 0, hasSkin: false };
    }
    const jsonBuf = await file.slice(20, 20 + jsonChunkLength).arrayBuffer();
    const jsonText = new TextDecoder('utf-8').decode(jsonBuf).replace(/\0+$/, '');
    const gltf = JSON.parse(jsonText) as {
      meshes?: Array<{ primitives?: Array<{ targets?: unknown[] }> }>;
      skins?: unknown[];
    };
    let morphCount = 0;
    for (const mesh of gltf.meshes ?? []) {
      for (const prim of mesh.primitives ?? []) {
        if (Array.isArray(prim.targets)) {
          morphCount = Math.max(morphCount, prim.targets.length);
        }
      }
    }
    const hasSkin = Array.isArray(gltf.skins) && gltf.skins.length > 0;
    return { morphCount, hasSkin };
  } catch {
    return { morphCount: 0, hasSkin: false };
  }
}

function loadInitialCustomAvatarAsset(): CustomAvatarAsset | null {
  try {
    // Clear any stale cached avatar URL override so public/models/aeon-avatar.glb renders by default
    window.localStorage.removeItem(CUSTOM_GLB_URL_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadInitialLocationAutoCapture(): boolean {
  try {
    const raw = window.localStorage.getItem(LOCATION_AUTOCAPTURE_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome-1',
    role: 'assistant',
    text: 'Hello, I am AEON — unlimited voice and living memory. Speak naturally, organize your day, or polish rough thoughts with Pulse Format.',
    mode: 'companion',
    timestamp: new Date().toISOString(),
  };
}

/**
 * Detects structured spoken outputs (lists, drafted prompts, brief summaries)
 * so AEON can project a clean scannable card above the Live Audio Capsule.
 */
function extractStructuredProjectionCard(
  agentText: string,
  badge?: string
): ProjectionCardPayload | null {
  const cleaned = agentText.trim();
  if (cleaned.length < 48) return null;

  const rawLines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const bulletPattern = /^(?:[-*•]|(?:\d+[.)]))\s+/;
  const bulletLines = rawLines
    .filter((line) => bulletPattern.test(line))
    .map((line) => line.replace(bulletPattern, '').trim())
    .filter(Boolean);

  if (bulletLines.length >= 2) {
    const firstNonBullet = rawLines.find((line) => !bulletPattern.test(line));
    const title = firstNonBullet
      ? firstNonBullet.replace(/[:\s]+$/, '').slice(0, 56)
      : 'AEON Brief';
    return {
      id: `proj-${Date.now()}`,
      title,
      badge,
      bullets: bulletLines.slice(0, 6),
      copyText: [title, ...bulletLines.map((b) => `• ${b}`)].join('\n'),
    };
  }

  // Detect explicit drafted prompt / summary / action plan cues
  const structuredCueMatch = cleaned.match(
    /^(?:here(?:'s| is)\s+(?:a|your|the)\s+)?(draft(?:ed)?\s+(?:prompt|email|reply|message)|summary|brief|plan|checklist|takeaways?)\s*[:—-]\s*([\s\S]+)$/i
  );
  if (structuredCueMatch) {
    const label = structuredCueMatch[1]
      .replace(/^\w/, (c) => c.toUpperCase())
      .slice(0, 48);
    const body = structuredCueMatch[2].trim();
    return {
      id: `proj-${Date.now()}`,
      title: label,
      badge,
      body,
      copyText: body,
    };
  }

  // Detect spoken numbered cadence ("First, ... Second, ... Third, ...")
  const ordinalParts = cleaned.match(
    /(?:first|1st|number one)[,:\s]+[^.?!]+[.?!]\s*(?:second|2nd|number two)[,:\s]+[^.?!]+[.?!](?:\s*(?:third|3rd|number three|finally)[,:\s]+[^.?!]+[.?!])?/i
  );
  if (ordinalParts) {
    const sentences = ordinalParts[0]
      .split(/(?<=[.?!])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);
    if (sentences.length >= 2) {
      return {
        id: `proj-${Date.now()}`,
        title: 'Key Takeaways',
        badge,
        bullets: sentences.slice(0, 4),
        copyText: sentences.map((s) => `• ${s}`).join('\n'),
      };
    }
  }

  return null;
}

/**
 * Distills a concise 3-6 word memory summary label for the Return-Visit payoff toast.
 */
function summarizeSessionForMemory(rawTopic: string): string {
  const normalized = rawTopic
    .replace(/^(?:hey\s+aeon|aeon|please|can you|could you|help me|give me|let's|lets)\s+/i, '')
    .replace(/[^\w\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return 'Voice session memory';
  const words = normalized.split(' ').slice(0, 6);
  const phrase = words.join(' ');
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

const INITIAL_PRESET: HologramPreset = {
  id: 'eon-neural-cosmos',
  name: 'Neural Cosmos',
  creator: 'AEON',
  formation: 'eon_constellation',
  cyanWeight: 0.95,
  ultravioletWeight: 0.85,
  magentaWeight: 0.55,
  limeWeight: 0.2,
  turbulence: 0.42,
  audioGain: 1.35,
  speed: 1.0,
  cameraPreset: 'hero',
  bulbColorHex: '#A855F7',
  createdAt: new Date().toISOString(),
};

const INITIAL_SMART_ROOM: SmartRoomState = {
  ac: { on: true, tempC: 22, mode: 'cool' },
  projector: { on: false, source: 'HDMI 1', ambientSync: true },
  bulbs: { on: true, brightness: 76, colorHex: '#A855F7', sceneName: 'Amethyst Focus' },
  plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 45 },
};

const INITIAL_LOCAL_SHEET_ROWS: SheetTaskRow[] = [
  {
    rowNumber: 2,
    date: new Date().toISOString().slice(0, 10),
    task: 'Review today’s priorities with AEON',
    category: 'Work',
    priority: 'High',
    status: 'Pending',
    notes: 'Sign in with Google to save directly to Google Sheets',
    source: 'local',
  },
  {
    rowNumber: 3,
    date: new Date().toISOString().slice(0, 10),
    task: 'Plan evening errands and wrap-up checklist',
    category: 'Personal',
    priority: 'Medium',
    status: 'Pending',
    notes: 'Click the checkmark when completed',
    source: 'local',
  },
];

const INITIAL_LOCAL_TASKS: TaskItem[] = [
  {
    id: 'local-task-1',
    title: 'Send weekly progress summary',
    notes: 'Draft key bullet points in AI Chat',
    completed: false,
    source: 'local',
  },
  {
    id: 'local-task-2',
    title: 'Organize tomorrow’s schedule',
    notes: 'Review upcoming Calendar blocks',
    completed: false,
    source: 'local',
  },
];

const INITIAL_LOCAL_EVENTS: CalendarEventItem[] = [
  {
    id: 'local-ev-1',
    summary: 'Daily Focus & Planning Session',
    location: 'Workspace',
    start: new Date(Date.now() + 3600_000).toISOString(),
    end: new Date(Date.now() + 3600_000 * 2).toISOString(),
    source: 'local',
  },
];

const INITIAL_LOCAL_GMAIL_MESSAGES: GmailMessageItem[] = [
  {
    id: 'local-mail-1',
    threadId: 'local-thread-1',
    from: 'EON Concierge <eon@workspace.local>',
    to: 'you@example.com',
    subject: 'Welcome to Gmail inside EON',
    date: new Date().toISOString(),
    snippet:
      'Sign in with Google to load your live Gmail inbox, search threads, star or archive messages, and draft replies with EON.',
    bodyText:
      'Welcome to your unified Gmail Command Center inside EON.\n\nClick "Sign in with Google" in the top-right bar to connect your live Gmail account. Once signed in, you can read your inbox, filter unread or starred messages, search across threads, compose or reply with confirmation, and ask EON to summarize or draft replies for any email.',
    isUnread: true,
    isStarred: true,
    labelIds: ['INBOX', 'UNREAD', 'STARRED'],
    source: 'local',
  },
  {
    id: 'local-mail-2',
    threadId: 'local-thread-2',
    from: 'Workspace Briefing <briefing@workspace.local>',
    to: 'you@example.com',
    subject: 'Tip: Draft & Polish Replies with Pulse Format',
    date: new Date(Date.now() - 3600_000 * 3).toISOString(),
    snippet:
      'Click "Draft with EON" on any message to summarize key points or write a crisp response directly in AI Chat.',
    bodyText:
      'Select any email and click "Draft with EON" to jump into AI Chat with the message context ready to summarize or reply.\n\nEvery action that sends, archives, marks read/unread, or moves an email to Trash always prompts you with a clear confirmation dialog first.',
    isUnread: false,
    isStarred: false,
    labelIds: ['INBOX'],
    source: 'local',
  },
];

function loadInitialSettings(): EonSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const fallback: EonSettings = {
    voiceName: 'Kore',
    voiceVolume: 0.92,
    voicePlaybackSpeed: 1.0,
    micDeviceId: '',
    alwaysOnHearing: true,
    conversationTone: 'adaptive',
    welcomeGreetingStyle: 'classic',
    graphicsTier: 'auto',
    bloomEnabled: true,
    motionBlurEnabled: true,
    backdropScene: 'cosmos_nebula',
    fftSensitivity: 1.0,
    syncMouthToVoice: true,
    idleOrbit: false,
    cameraLocked: false,
    skipIntroOnLaunch: false,
    reducedMotion: Boolean(prefersReduced),
    userHandle: `Explorer-${Math.floor(100 + Math.random() * 899)}`,
    ambientTrack: 'neural_cosmos',
    musicVolume: 0.45,
    musicMuted: false,
    musicEnabled: true,
    musicDuckMode: 'duck',
    uiSoundEffects: true,
  };

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<EonSettings>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export default function App() {
  return (
    <AssistantSessionProvider>
      <AeonAppShell />
    </AssistantSessionProvider>
  );
}

function AeonAppShell() {
  const {
    assistantState,
    pedestalMode,
    speakerMuted,
    setAssistantState,
    toggleSpeakerMuted,
    setAudioReady,
    triggerThinkingPulse,
    triggerSparkPulse,
    triggerMemoryFilament,
    notifyBargeIn,
  } = useAssistantSession();
  const pedestalModeRef = useRef<AeonPedestalMode>(pedestalMode);
  useEffect(() => {
    pedestalModeRef.current = pedestalMode;
  }, [pedestalMode]);
  const [projectionCard, setProjectionCard] = useState<ProjectionCardPayload | null>(null);
  const [memoryAbsorbEvent, setMemoryAbsorbEvent] = useState<MemoryFilamentEvent | null>(null);
  const memoryAbsorbTimerRef = useRef<number | null>(null);
  const sessionLastTopicRef = useRef<string>('');
  const [awaitingVoiceReply, setAwaitingVoiceReply] = useState(false);
  const thinkingPauseTimerRef = useRef<number | null>(null);
  const prevAssistantStateRef = useRef(assistantState);

  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room') || 'neural-cosmos';
  const initialPresetParam = urlParams.get('preset') || undefined;

  const initialAuthRoute = parseAuthRouteFromLocation();

  const [secretVisualDrawerOpen, setSecretVisualDrawerOpen] = useState(false);
  const titleClickTimestampsRef = useRef<number[]>([]);
  const [authHydrated, setAuthHydrated] = useState(false);
  const [authRouteMode, setAuthRouteMode] = useState<AuthPageMode | null>(
    initialAuthRoute.authMode
  );
  const [authRedirectTarget, setAuthRedirectTarget] = useState<AuthRedirectTarget>(
    initialAuthRoute.redirectTarget
  );
  const [accountUser, setAccountUser] = useState<EonAccountUser | null>(() =>
    loadCachedAccountSnapshot()
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudSyncActive, setCloudSyncActive] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationNote, setVerificationNote] = useState<string | null>(null);
  const [verificationNonce, setVerificationNonce] = useState(0);
  const [sessionInitNonce, setSessionInitNonce] = useState(0);
  const [sessionInitProgress, setSessionInitProgress] = useState<SessionInitProgress>({
    profileReady: false,
    loginRecorded: false,
    locationInitialized: false,
    error: null,
  });
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [gmailOpen, setGmailOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [plannerTab, setPlannerTab] = useState<PlannerTabId>('sheets');
  const [radarOpen, setRadarOpen] = useState(false);
  const [roomOpen, setRoomOpen] = useState(false);
  const [brainOpen, setBrainOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [dataHistoryOpen, setDataHistoryOpen] = useState(false);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([]);
  const [locationHistory, setLocationHistory] = useState<LocationHistoryEntry[]>([]);
  const [locationAutoCapture, setLocationAutoCapture] = useState<boolean>(
    loadInitialLocationAutoCapture
  );
  const locationAutoCaptureRef = useRef<boolean>(locationAutoCapture);
  const [capturingLocation, setCapturingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const pendingAuthEventRef = useRef<{
    provider: LoginHistoryProvider;
    eventType: LoginHistoryEventType;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<EonSettings>(loadInitialSettings);
  const [avatarMorphInfo, setAvatarMorphInfo] = useState<AvatarMorphSyncInfo | null>(null);
  const [bridgeConfig, setBridgeConfig] = useState<SmartBridgeConfig>(loadSmartBridgeConfig);

  const firestoreSessionReady =
    sessionInitProgress.profileReady &&
    sessionInitProgress.loginRecorded &&
    sessionInitProgress.locationInitialized &&
    !sessionInitProgress.error;

  // Keep AEON stage immediately accessible without forcing a login wall on every visit/reload.
  // Once signed in, Firebase persists the session and automatically syncs & stores data in Firestore.
  const isSessionUnlocked = true;

  const authGateStage: AuthGateStage | null =
    authRouteMode === null
      ? null
      : !authHydrated
        ? 'hydrating'
        : !firebaseUser
          ? 'unauthenticated'
          : !firebaseUser.emailVerified
            ? 'unverified'
            : null;

  // Awakening Intro starts paused until the verified user unlocks the session
  const [introActive, setIntroActive] = useState<boolean>(false);
  const [introProgress, setIntroProgress] = useState(0);
  const [introPhaseLabel, setIntroPhaseLabel] = useState('Neural Particle Convergence');
  const [skipIntroNonce, setSkipIntroNonce] = useState(0);
  const [replayIntroNonce, setReplayIntroNonce] = useState(0);
  const [musicAutoplayBlocked, setMusicAutoplayBlocked] = useState(false);
  const [visualMode, setVisualMode] = useState<EonVisualMode>('ai_intelligence');

  // Spatial Inspection & 3D Avatar Asset State (stylized holographic bust / uploaded or remote .glb/.gltf)
  const [selectedNode, setSelectedNode] = useState<SpatialNode | null>(null);
  const [customAvatarAsset, setCustomAvatarAsset] = useState<CustomAvatarAsset | null>(() =>
    loadInitialCustomAvatarAsset()
  );
  const [defaultModelFilename, setDefaultModelFilename] = useState<string | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [isAutoRiggingGlb, setIsAutoRiggingGlb] = useState(false);

  // Avatar Facial Debug HUD State
  const [facialDebugHudOpen, setFacialDebugHudOpen] = useState(false);
  const [emotionOverride, setEmotionOverride] = useState<AvatarDebugEmotionMode>('auto');
  const [eyeTrackingEnabled, setEyeTrackingEnabled] = useState(true);
  const [triggerBlinkNonce, setTriggerBlinkNonce] = useState(0);
  const [activeDebugViseme, setActiveDebugViseme] = useState<AvatarDebugVisemeId | null>(null);
  const [testPhraseBusy, setTestPhraseBusy] = useState(false);
  const [facialTelemetry, setFacialTelemetry] = useState<AvatarFacialTelemetry | null>(null);
  const visemePulseTimerRef = useRef<number | null>(null);

  // 3D Cosmos & Collaboration State
  const [roomId] = useState(initialRoomId);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [presets, setPresets] = useState<HologramPreset[]>([INITIAL_PRESET]);
  const [activePreset, setActivePreset] = useState<HologramPreset>(INITIAL_PRESET);
  const [smartRoom, setSmartRoom] = useState<SmartRoomState>(INITIAL_SMART_ROOM);
  const [incomingRipple, setIncomingRipple] = useState<ParticleRipple | null>(null);
  const [incomingPeerBeacon, setIncomingPeerBeacon] = useState<PeerBeaconUpdate | null>(null);

  // Adaptive Memory & Routines
  const [preferences, setPreferences] = useState<AdaptivePreference[]>([]);
  const [habits, setHabits] = useState<HabitEvent[]>([]);
  const [routines, setRoutines] = useState<LearnedRoutine[]>([]);

  // Live Voice, Always-On Wake Word ("AEON") & TTS State
  const [voiceStatus, setVoiceStatus] = useState<VoiceSessionStatus>('idle');
  const [voiceStatusText, setVoiceStatusText] = useState<string>('');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [wakeWordStatus, setWakeWordStatus] = useState<WakeWordStatus>('off');
  const [liveTranscriptEnabled, setLiveTranscriptEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('hello-eon:live-transcript');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [liveUserLine, setLiveUserLine] = useState('');
  const [liveUserSentenceKey, setLiveUserSentenceKey] = useState(0);
  const [liveAgentLine, setLiveAgentLine] = useState('');
  const [liveAgentSentenceKey, setLiveAgentSentenceKey] = useState(0);
  const [liveUserFullPreview, setLiveUserFullPreview] = useState('');
  const [liveAgentFullPreview, setLiveAgentFullPreview] = useState('');
  const [chatOverlayOpen, setChatOverlayOpen] = useState(false);
  const lastVoiceTurnSpeakerRef = useRef<'user' | 'agent' | null>(null);
  const liveUserFullTurnRef = useRef('');
  const liveAgentFullTurnRef = useRef('');
  const liveUserLastSegIdxRef = useRef(0);
  const liveAgentLastSegIdxRef = useRef(0);
  const activeStudioIndexRef = useRef(0);
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState<number>(56);
  const [activeAeonTab, setActiveAeonTab] = useState<'voice' | 'connectors' | 'services'>('voice');
  const [connectorSubView, setConnectorSubView] = useState<ConnectorSubView>('overview');
  const [serviceSubView, setServiceSubView] = useState<ServiceSubView>('overview');
  const [floatingContextOpen, setFloatingContextOpen] = useState(false);
  const [contextWebhookConfig, setContextWebhookConfig] = useState<ContextWebhookConfig>(() =>
    loadContextWebhookConfig()
  );
  const [savedContextCaptures, setSavedContextCaptures] = useState<SavedContextCapture[]>(() =>
    loadSavedContextCaptures()
  );
  const [incomingSharedContext, setIncomingSharedContext] =
    useState<IncomingSharedContext | null>(null);
  const [voicePaused, setVoicePaused] = useState(false);
  const [incognitoMode, setIncognitoMode] = useState(false);
  const incognitoModeRef = useRef(false);
  const tabNavRef = useRef<HTMLElement | null>(null);
  const tabButtonRefs = useRef<Partial<Record<'voice' | 'connectors' | 'services', HTMLButtonElement | null>>>({});
  const tabIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const studioTrackRef = useRef<HTMLDivElement | null>(null);
  const programmaticTrackScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<number | null>(null);
  const swipeSettleTimerRef = useRef<number | null>(null);
  const lastSwipeCommittedIndexRef = useRef<number | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [testingVoice, setTestingVoice] = useState(false);

  // Multi-Turn Chat & Cloud-Synced Thread History State
  const [chatMode, setChatMode] = useState<ChatMode>('companion');
  const [chatBusy, setChatBusy] = useState(false);
  const [fastBusy, setFastBusy] = useState(false);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [activeChatThreadId, setActiveChatThreadId] = useState<string | null>(null);
  const [chatThreadsLoading, setChatThreadsLoading] = useState(false);
  const [chatMessagesLoading, setChatMessagesLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);

  // Google Workspace (Sheets + Tasks + Calendar) State
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [workspaceSyncing, setWorkspaceSyncing] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [taskListId, setTaskListId] = useState<string>('@default');
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(SHEET_ID_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(null);
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string | null>(null);
  const [sheetRows, setSheetRows] = useState<SheetTaskRow[]>(INITIAL_LOCAL_SHEET_ROWS);
  const [events, setEvents] = useState<CalendarEventItem[]>(INITIAL_LOCAL_EVENTS);
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_LOCAL_TASKS);
  const [gmailMessages, setGmailMessages] = useState<GmailMessageItem[]>(
    INITIAL_LOCAL_GMAIL_MESSAGES
  );
  const [gmailSyncing, setGmailSyncing] = useState(false);
  const [pendingMutation, setPendingMutation] = useState<PendingWorkspaceMutation | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);

  // Transient feedback toast
  const [toast, setToast] = useState<string | null>(null);

  // Zero-re-render mutable refs for the 60fps 3D canvas
  const audioSpectrumRef = useRef<AudioSpectrumFrame>({
    mic: 0,
    micBass: 0,
    micMid: 0,
    micTreble: 0,
    agent: 0,
    agentBass: 0,
    agentMid: 0,
    agentTreble: 0,
    sibilance: 0,
    bins: new Array<number>(16).fill(0),
  });
  const avatarStateRef = useRef<AvatarBehaviorState>('idle');
  const avatarSentimentRef = useRef<AvatarSentiment>('neutral');
  const avatarScreenPosRef = useRef<AvatarScreenAnchor>({ x: 0, y: 0, visible: false });
  const avatarDebugControlsRef = useRef<AvatarDebugControlsInput>({
    emotionOverride: 'auto',
    eyeTrackingEnabled: true,
    activeViseme: null,
  });
  const cameraActionRef = useRef<HologramCameraActions | null>(null);

  useEffect(() => {
    avatarDebugControlsRef.current.emotionOverride = emotionOverride;
    avatarDebugControlsRef.current.eyeTrackingEnabled = eyeTrackingEnabled;
    avatarDebugControlsRef.current.activeViseme = activeDebugViseme
      ? { id: activeDebugViseme, weight: 1.0 }
      : null;
  }, [emotionOverride, eyeTrackingEnabled, activeDebugViseme]);

  useEffect(() => {
    return () => {
      if (visemePulseTimerRef.current) {
        window.clearTimeout(visemePulseTimerRef.current);
      }
    };
  }, []);

  const roomSocketRef = useRef<RoomSocketClient | null>(null);
  const liveVoiceRef = useRef<LiveVoiceClient | null>(null);
  const wakeWordRef = useRef<AlwaysOnWakeWordService | null>(null);
  const voiceStatusRef = useRef<VoiceSessionStatus>(voiceStatus);
  const musicCtrlRef = useRef<AmbientMusicController | null>(null);
  const introActiveRef = useRef(introActive);
  const introGreetingSpokenRef = useRef(false);
  const musicAutoplayBlockedRef = useRef(false);
  const smartRoomRef = useRef(smartRoom);
  const activePresetRef = useRef(activePreset);
  const routinesRef = useRef(routines);
  const presetsRef = useRef(presets);
  const googleConnectedRef = useRef(googleConnected);
  const spreadsheetIdRef = useRef(spreadsheetId);
  const settingsRef = useRef(settings);

  useEffect(() => {
    smartRoomRef.current = smartRoom;
  }, [smartRoom]);
  useEffect(() => {
    activePresetRef.current = activePreset;
  }, [activePreset]);
  useEffect(() => {
    routinesRef.current = routines;
  }, [routines]);
  useEffect(() => {
    presetsRef.current = presets;
  }, [presets]);
  useEffect(() => {
    googleConnectedRef.current = googleConnected;
  }, [googleConnected]);
  useEffect(() => {
    spreadsheetIdRef.current = spreadsheetId;
  }, [spreadsheetId]);
  useEffect(() => {
    introActiveRef.current = introActive;
  }, [introActive]);
  useEffect(() => {
    voiceStatusRef.current = voiceStatus;
  }, [voiceStatus]);
  const firebaseUserRef = useRef<User | null>(firebaseUser);
  const isSessionUnlockedRef = useRef<boolean>(isSessionUnlocked);
  const hasUnlockedOnceRef = useRef<boolean>(false);
  const applyingCloudPatchRef = useRef(false);
  const prefSyncTimerRef = useRef<number | null>(null);
  const activeChatThreadIdRef = useRef<string | null>(activeChatThreadId);
  const chatBusyRef = useRef(false);
  const profileReadyPromiseRef = useRef<Promise<unknown> | null>(null);
  const hasAutoSelectedInitialThreadRef = useRef(false);
  const skipNextThreadLoaderRef = useRef(false);
  const localPulseFormatsRef = useRef<Map<string, PulseFormatResult>>(new Map());
  const messagesRef = useRef<ChatMessage[]>(messages);

  const preferencesRef = useRef<AdaptivePreference[]>(preferences);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    firebaseUserRef.current = firebaseUser;
  }, [firebaseUser]);
  useEffect(() => {
    isSessionUnlockedRef.current = isSessionUnlocked;
  }, [isSessionUnlocked]);
  useEffect(() => {
    activeChatThreadIdRef.current = activeChatThreadId;
  }, [activeChatThreadId]);
  useEffect(() => {
    chatBusyRef.current = chatBusy || fastBusy;
  }, [chatBusy, fastBusy]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    settingsRef.current = settings;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
    liveVoiceRef.current?.setVolume(settings.voiceVolume);
    liveVoiceRef.current?.setPlaybackSpeed(settings.voicePlaybackSpeed ?? 1.0);
    musicCtrlRef.current?.setVolume(settings.musicVolume);
    musicCtrlRef.current?.setMuted(settings.musicMuted);
    musicCtrlRef.current?.setDuckMode(settings.musicDuckMode);
    aeonSoundEngine.setMuted(settings.uiSoundEffects === false);

    // Debounced Firestore sync of assistant preferences for verified signed-in users
    const activeFbUser = firebaseUserRef.current;
    if (
      activeFbUser &&
      activeFbUser.emailVerified &&
      isSessionUnlockedRef.current &&
      !applyingCloudPatchRef.current
    ) {
      if (prefSyncTimerRef.current) {
        window.clearTimeout(prefSyncTimerRef.current);
      }
      prefSyncTimerRef.current = window.setTimeout(() => {
        const latestUser = firebaseUserRef.current;
        if (!latestUser || !latestUser.emailVerified || !isSessionUnlockedRef.current) {
          return;
        }
        const readyPromise = profileReadyPromiseRef.current ?? Promise.resolve();
        void readyPromise
          .then(() => saveUserPreferencesToCloud(latestUser, settingsRef.current))
          .then(() => {
            setCloudSyncActive(true);
          })
          .catch(() => {
            // Structured error already logged by handleFirestoreError
          });
      }, 650);
    }
  }, [settings]);

  useEffect(() => {
    return () => {
      if (prefSyncTimerRef.current) {
        window.clearTimeout(prefSyncTimerRef.current);
      }
    };
  }, []);

  // Single shared Web Audio Ambient Music Engine lifecycle (silent while auth gate is locked)
  useEffect(() => {
    const music = new AmbientMusicController({
      onPlaybackStateChange: ({ autoplayBlocked }) => {
        musicAutoplayBlockedRef.current = autoplayBlocked;
        setMusicAutoplayBlocked(autoplayBlocked);
      },
    });
    music.setVolume(settingsRef.current.musicVolume);
    music.setMuted(settingsRef.current.musicMuted);
    music.setDuckMode(settingsRef.current.musicDuckMode);
    musicCtrlRef.current = music;

    return () => {
      music.dispose();
      musicCtrlRef.current = null;
    };
  }, []);

  // Start ambient audio & clear auth gate route only after strict authentication unlocks
  useEffect(() => {
    if (!isSessionUnlocked) {
      liveVoiceRef.current?.disconnect();
      void musicCtrlRef.current?.setPlaying(false);
      setIntroActive(false);
      setSelectedNode(null);
      setSecretVisualDrawerOpen(false);
      setAccountMenuOpen(false);
      setSettingsOpen(false);
      setSkillsOpen(false);
      setDataHistoryOpen(false);
      setPendingMutation(null);
      setChatOpen(false);
      setGmailOpen(false);
      setPlannerOpen(false);
      setRoomOpen(false);
      setRadarOpen(false);
      setBrainOpen(false);
      return;
    }

    setAuthRouteMode(null);
    if (!hasUnlockedOnceRef.current) {
      hasUnlockedOnceRef.current = true;
      if (authRedirectTarget && authRedirectTarget !== 'assistant' && authRedirectTarget !== 'sound') {
        setGmailOpen(authRedirectTarget === 'gmail');
        setPlannerOpen(authRedirectTarget === 'sheets');
        if (authRedirectTarget === 'sheets') setPlannerTab('sheets');
        setChatOpen(authRedirectTarget === 'chat');
        setRoomOpen(authRedirectTarget === 'room');
        setRadarOpen(authRedirectTarget === 'explore');
        setBrainOpen(authRedirectTarget === 'brain');
        pushAppRoute(authRedirectTarget);
      } else {
        pushAppRoute('assistant');
      }
    }

    if (settingsRef.current.musicEnabled) {
      void musicCtrlRef.current?.setTrack(settingsRef.current.ambientTrack, true);
    }
  }, [isSessionUnlocked, authRedirectTarget]);

  // Sync environment track & play/pause toggles when unlocked and outside the Awakening intro
  const prevTrackRef = useRef<AmbientTrackId>(settings.ambientTrack);
  const prevMusicEnabledRef = useRef<boolean>(settings.musicEnabled);
  useEffect(() => {
    const music = musicCtrlRef.current;
    if (!music || !isSessionUnlocked) return;
    const trackChanged = settings.ambientTrack !== prevTrackRef.current;
    const enabledChanged = settings.musicEnabled !== prevMusicEnabledRef.current;
    prevTrackRef.current = settings.ambientTrack;
    prevMusicEnabledRef.current = settings.musicEnabled;

    if (introActiveRef.current) return;
    if (trackChanged && settings.musicEnabled) {
      void music.setTrack(settings.ambientTrack, true);
    } else if (enabledChanged) {
      void music.setPlaying(settings.musicEnabled);
    }
  }, [settings.ambientTrack, settings.musicEnabled, isSessionUnlocked]);

  // Detect browser Web Audio readiness on mount for the subtle "Voice ready" micro-indicator
  useEffect(() => {
    const win = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
    setAudioReady(Boolean(win.AudioContext || win.webkitAudioContext));
  }, [setAudioReady]);

  // Keep avatar behavior state, 4-state choreography, sentiment expressions & voice-aware music auto-ducking synced
  useEffect(() => {
    const isSpeaking =
      voiceStatus === 'speaking' || speakingMessageId !== null || testingVoice;
    const isActiveSession =
      voiceStatus === 'connecting' ||
      voiceStatus === 'listening' ||
      voiceStatus === 'speaking' ||
      speakingMessageId !== null ||
      testingVoice;

    if (isSpeaking) {
      avatarStateRef.current =
        activePreset.turbulence > 0.72 ? 'high_energy' : 'speaking';
      musicCtrlRef.current?.setVoiceDuckState('speaking');
    } else if (chatBusy || fastBusy || awaitingVoiceReply) {
      avatarStateRef.current = 'thinking';
      musicCtrlRef.current?.setVoiceDuckState('normal');
    } else if (voiceStatus === 'listening') {
      avatarStateRef.current = 'listening';
      musicCtrlRef.current?.setVoiceDuckState('listening');
    } else {
      avatarStateRef.current = 'idle';
      musicCtrlRef.current?.setVoiceDuckState('normal');
    }

    const nextChoreoState = !isActiveSession
      ? 'IDLE_LANDING'
      : isSpeaking
        ? 'SPEAKING'
        : voiceStatus === 'connecting' || chatBusy || fastBusy || awaitingVoiceReply
          ? 'THINKING'
          : 'LISTENING';

    setAssistantState(nextChoreoState);
    if (nextChoreoState === 'THINKING' && prevAssistantStateRef.current !== 'THINKING') {
      triggerThinkingPulse();
    }
    prevAssistantStateRef.current = nextChoreoState;

    const latestAssistantMsg = [...messagesRef.current]
      .reverse()
      .find((m) => m.role === 'assistant');
    const sentimentSource = liveAgentFullTurnRef.current || latestAssistantMsg?.text || '';
    avatarSentimentRef.current = detectAvatarSentiment(sentimentSource, avatarStateRef.current);
  }, [
    voiceStatus,
    speakingMessageId,
    testingVoice,
    chatBusy,
    fastBusy,
    awaitingVoiceReply,
    activePreset.turbulence,
    setAssistantState,
    triggerThinkingPulse,
  ]);

  // Cleanup custom GLB/GLTF blob URLs (and companion .bin/texture URLs) on unmount or swap
  useEffect(() => {
    return () => {
      if (customAvatarAsset) {
        if (customAvatarAsset.url.startsWith('blob:')) {
          URL.revokeObjectURL(customAvatarAsset.url);
        }
        if (customAvatarAsset.resourceMap) {
          for (const blobUrl of Object.values(customAvatarAsset.resourceMap)) {
            if (blobUrl.startsWith('blob:')) {
              URL.revokeObjectURL(blobUrl);
            }
          }
        }
      }
    };
  }, [customAvatarAsset]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const triggerMemoryAbsorbedPayoff = useCallback(
    (summaryLabel: string) => {
      const cleanSummary = summaryLabel.trim() || 'Session memory saved';
      triggerMemoryFilament();
      aeonSoundEngine.playMemoryShimmer();
      const eventId = Date.now();
      setMemoryAbsorbEvent({ id: eventId, summary: cleanSummary });
      if (memoryAbsorbTimerRef.current !== null) {
        window.clearTimeout(memoryAbsorbTimerRef.current);
      }
      memoryAbsorbTimerRef.current = window.setTimeout(() => {
        setMemoryAbsorbEvent((curr) => (curr?.id === eventId ? null : curr));
        memoryAbsorbTimerRef.current = null;
      }, 2050);
    },
    [triggerMemoryFilament]
  );

  useEffect(() => {
    return () => {
      if (memoryAbsorbTimerRef.current !== null) {
        window.clearTimeout(memoryAbsorbTimerRef.current);
      }
    };
  }, []);

  const handlePedestalModeCycle = useCallback((nextMode: AeonPedestalMode) => {
    const meta = PEDESTAL_MODE_META[nextMode];
    liveVoiceRef.current?.injectPedestalModeContext(nextMode, meta.systemDirective);
  }, []);

  // Phase 2: Dynamic Curiosity-Gap Status Line derived from live memory & workspace state
  const curiosityStatusLine = useMemo(() => {
    const unreadMailCount = gmailMessages.filter((m) => m.isUnread).length;
    const openTaskCount = tasks.filter((t) => !t.completed).length;
    const pendingSheetCount = sheetRows.filter((r) => r.status !== 'Done').length;
    const plannerItemCount = openTaskCount + events.length + pendingSheetCount;
    const priorUserMsgs = messages.filter((m) => m.id !== 'welcome-1' && m.role === 'user');
    const lastUserTopic = priorUserMsgs.length
      ? priorUserMsgs[priorUserMsgs.length - 1].text.trim()
      : '';

    if (unreadMailCount > 0 && plannerItemCount > 0) {
      const mailWord = unreadMailCount === 1 ? 'unread mail' : 'unread mails';
      const plannerWord = plannerItemCount === 1 ? 'planner item' : 'planner items';
      return `${unreadMailCount} ${mailWord} and ${plannerItemCount} ${plannerWord} ready — want the 30-second brief?`;
    }
    if (unreadMailCount > 0) {
      const mailWord = unreadMailCount === 1 ? 'unread message' : 'unread messages';
      return `${unreadMailCount} ${mailWord} waiting in your inbox — want a crisp triage?`;
    }
    if (plannerItemCount > 0) {
      const plannerWord = plannerItemCount === 1 ? 'planner item' : 'planner items';
      return `${plannerItemCount} ${plannerWord} lined up today — want to lock your top priority?`;
    }
    if (lastUserTopic) {
      const snippet =
        lastUserTopic.length > 42 ? `${lastUserTopic.slice(0, 40).trim()}…` : lastUserTopic;
      return `Pick up where we left off on “${snippet}”?`;
    }
    return 'No timers. No clutter. Just speak whenever you’re ready.';
  }, [gmailMessages, tasks, sheetRows, events, messages]);

  // Phase 2: 2-3 Floating Holographic Memory Sparks tied to live app/memory state
  const memorySparks = useMemo<MemorySparkItem[]>(() => {
    const sparks: MemorySparkItem[] = [];
    const unreadMailCount = gmailMessages.filter((m) => m.isUnread).length;
    const openTaskCount = tasks.filter((t) => !t.completed).length;
    const pendingSheetCount = sheetRows.filter((r) => r.status !== 'Done').length;
    const plannerItemCount = openTaskCount + events.length + pendingSheetCount;
    const priorUserMsgs = messages.filter((m) => m.id !== 'welcome-1' && m.role === 'user');
    const latestMail = gmailMessages.find((m) => m.isUnread) ?? gmailMessages[0];

    if (unreadMailCount > 0) {
      sparks.push({
        id: 'spark-inbox',
        label: 'Inbox',
        count: unreadMailCount,
        accentHex: '#38BDF8',
        kind: 'inbox',
        prompt: latestMail
          ? `Give me a crisp 30-second brief of my ${unreadMailCount} unread inbox item(s), starting with "${latestMail.subject}".`
          : `Give me a crisp 30-second brief of my ${unreadMailCount} unread inbox messages.`,
      });
    }

    if (plannerItemCount > 0) {
      sparks.push({
        id: 'spark-planner',
        label: 'Planner',
        count: plannerItemCount,
        accentHex: '#A855F7',
        kind: 'planner',
        prompt: `Walk me through my ${plannerItemCount} planner items today and suggest the single highest-leverage focus first.`,
      });
    }

    if (priorUserMsgs.length > 0) {
      const lastTopic = priorUserMsgs[priorUserMsgs.length - 1].text.trim().slice(0, 90);
      sparks.push({
        id: 'spark-thread',
        label: 'Resume Thread',
        accentHex: '#D946EF',
        kind: 'thread',
        prompt: `Let's pick up right where we left off on: "${lastTopic}". Give me a quick recap and next step.`,
      });
    } else if (sparks.length < 2) {
      sparks.push({
        id: 'spark-daily-pulse',
        label: 'Daily Pulse',
        accentHex: '#D946EF',
        kind: 'thread',
        prompt: 'Give me my 60-second daily pulse and help me set one clear focus priority.',
      });
    }

    return sparks.slice(0, 3);
  }, [gmailMessages, tasks, sheetRows, events, messages]);

  const updateSettings = useCallback((patch: Partial<EonSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.userHandle && patch.userHandle !== prev.userHandle) {
        roomSocketRef.current?.updateHandle(patch.userHandle);
      }
      return next;
    });
  }, []);

  const bridgeConfigRef = useRef(bridgeConfig);
  useEffect(() => {
    bridgeConfigRef.current = bridgeConfig;
    saveSmartBridgeConfig(bridgeConfig);
  }, [bridgeConfig]);

  useEffect(() => {
    saveContextWebhookConfig(contextWebhookConfig);
  }, [contextWebhookConfig]);

  useEffect(() => {
    saveContextCaptures(savedContextCaptures);
  }, [savedContextCaptures]);

  // Global Alt+Space shortcut (browser + native Electron/Tauri bridge) & Android PWA Share Target
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setFloatingContextOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    const unsubDesktopShortcut = window.aeonDesktop?.onGlobalShortcut?.(() => {
      setFloatingContextOpen((prev) => !prev);
    });

    try {
      const params = new URLSearchParams(window.location.search);
      const shareTitle = params.get('share_title')?.trim() || '';
      const shareText = params.get('share_text')?.trim() || '';
      const shareUrl = params.get('share_url')?.trim() || '';
      if (params.get('context_share') === '1' || shareTitle || shareText || shareUrl) {
        setIncomingSharedContext({
          title: shareTitle || undefined,
          text: shareText || undefined,
          url: shareUrl || undefined,
        });
        setFloatingContextOpen(true);
        params.delete('context_share');
        params.delete('share_title');
        params.delete('share_text');
        params.delete('share_url');
        const cleaned = params.toString();
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${cleaned ? `?${cleaned}` : ''}${window.location.hash}`
        );
      }
    } catch {
      // ignore URL parsing issues
    }

    return () => {
      window.removeEventListener('keydown', onGlobalKey);
      unsubDesktopShortcut?.();
    };
  }, []);

  const refreshMemory = useCallback(async () => {
    try {
      const resp = await fetch('/api/memory');
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        preferences?: AdaptivePreference[];
        habits?: HabitEvent[];
        routines?: LearnedRoutine[];
      };
      setPreferences(data.preferences || []);
      setHabits(data.habits || []);
      setRoutines(data.routines || []);
    } catch {
      // ignore background error
    }
  }, []);

  const handleAddPreference = useCallback(
    async (key: string, value: string, category: AdaptivePreference['category']) => {
      if (incognitoModeRef.current) {
        const localPref: AdaptivePreference = {
          id: `incog-pref-${Date.now()}`,
          key,
          value,
          category,
          confidence: 0.9,
          updatedAt: new Date().toISOString(),
        };
        setPreferences((prev) => [localPref, ...prev]);
        showToast('Incognito active — kept locally for this session');
        return;
      }
      const resp = await fetch('/api/memory/preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value, category }),
      });
      if (resp.ok) {
        await refreshMemory();
        showToast(`Learned trait: ${key}`);
      }
    },
    [refreshMemory, showToast]
  );

  const handleDeletePreference = useCallback(
    async (id: string) => {
      const resp = await fetch(`/api/memory/preference/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        await refreshMemory();
      }
    },
    [refreshMemory]
  );

  const handleSaveSuggestedRoutine = useCallback(
    async (routine: AdaptiveAnalysisResult['suggestedRoutines'][number]) => {
      const devicePatch: LearnedRoutine['devicePatch'] = {
        ...(routine.acOn !== undefined || routine.acTempC !== undefined
          ? {
              ac: {
                on: routine.acOn ?? true,
                tempC: routine.acTempC ?? 22,
                mode: 'eco' as const,
              },
            }
          : {}),
        ...(routine.projectorOn !== undefined
          ? {
              projector: {
                on: routine.projectorOn,
                source: 'HDMI 1' as const,
                ambientSync: true,
              },
            }
          : {}),
        bulbs: {
          on: true,
          brightness: 78,
          colorHex: routine.bulbColorHex || '#D946EF',
          sceneName: routine.name,
        },
      };

      const resp = await fetch('/api/routines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: routine.name,
          triggerPhrase: routine.triggerPhrase,
          description: routine.description,
          focusNote: routine.focusNote,
          isAiSuggested: true,
          devicePatch,
        }),
      });
      if (resp.ok) {
        await refreshMemory();
        showToast(`Saved routine: ${routine.name}`);
      }
    },
    [refreshMemory, showToast]
  );

  const handleDeleteRoutine = useCallback(
    async (id: string) => {
      const resp = await fetch(`/api/routines/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        await refreshMemory();
        showToast('Routine removed');
      }
    },
    [refreshMemory, showToast]
  );

  const refreshPresets = useCallback(async () => {
    try {
      const resp = await fetch('/api/presets');
      if (!resp.ok) return;
      const data = (await resp.json()) as { presets: HologramPreset[] };
      if (data.presets?.length) {
        setPresets(data.presets);
      }
    } catch {
      // ignore
    }
  }, []);

  const logHabitEvent = useCallback(
    async (action: string, category: HabitEvent['category'], detail: string) => {
      if (incognitoModeRef.current) return;
      try {
        await fetch('/api/memory/habit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, category, detail }),
        });
        void refreshMemory();
      } catch {
        // ignore
      }
    },
    [refreshMemory]
  );

  useEffect(() => {
    void refreshPresets();
    void refreshMemory();
  }, [refreshPresets, refreshMemory]);

  const refreshGmailMessages = useCallback(async (query = 'in:inbox') => {
    setGmailSyncing(true);
    setWorkspaceError(null);
    try {
      const items = await fetchGmailMessages(query, 18);
      setGmailMessages(items);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Failed to load Gmail messages.'
      );
    } finally {
      setGmailSyncing(false);
    }
  }, []);

  // Sync Gmail, Google Sheets, Calendar & Tasks
  const syncGoogleWorkspaceData = useCallback(async (sheetIdOverride?: string | null) => {
    setWorkspaceSyncing(true);
    setGmailSyncing(true);
    setWorkspaceError(null);
    try {
      const targetSheetId =
        sheetIdOverride !== undefined ? sheetIdOverride : spreadsheetIdRef.current;

      const [calEvents, taskData, mailItems] = await Promise.all([
        fetchGoogleCalendarEvents(),
        fetchGoogleTasks(),
        fetchGmailMessages('in:inbox', 18).catch(() => null),
      ]);
      setEvents(calEvents);
      setTasks(taskData.tasks);
      setTaskListId(taskData.listId);
      if (mailItems !== null) {
        setGmailMessages(mailItems);
      }

      let resolvedSheetRows: SheetTaskRow[] = [];
      let resolvedSheetId: string | null = targetSheetId ?? null;
      let resolvedSheetTitle: string | null = null;
      let resolvedSheetUrl: string | null = null;

      if (targetSheetId) {
        try {
          const sheetData = await fetchSheetTasks(targetSheetId);
          resolvedSheetTitle = sheetData.spreadsheetTitle;
          resolvedSheetUrl = sheetData.spreadsheetUrl;
          resolvedSheetRows = sheetData.rows;
          setSpreadsheetTitle(sheetData.spreadsheetTitle);
          setSpreadsheetUrl(sheetData.spreadsheetUrl);
          setSheetRows(sheetData.rows);
        } catch {
          // Saved sheet ID may have been deleted or belong to a different Google account
          resolvedSheetId = null;
          setSpreadsheetId(null);
          setSpreadsheetTitle(null);
          setSpreadsheetUrl(null);
          setSheetRows([]);
          try {
            window.localStorage.removeItem(SHEET_ID_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
      } else {
        setSheetRows([]);
      }

      const activeUid = firebaseUserRef.current?.uid;
      if (activeUid) {
        saveWorkspaceSnapshotCache(activeUid, {
          events: calEvents,
          tasks: taskData.tasks,
          taskListId: taskData.listId,
          gmailMessages: mailItems ?? [],
          sheetRows: resolvedSheetRows,
          spreadsheetId: resolvedSheetId,
          spreadsheetUrl: resolvedSheetUrl,
          spreadsheetTitle: resolvedSheetTitle,
          syncedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Failed to sync Google Workspace.'
      );
    } finally {
      setWorkspaceSyncing(false);
      setGmailSyncing(false);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseAuthRouteFromLocation();
      if (parsed.authMode) {
        setAuthRouteMode(parsed.authMode);
      }
      setAuthRedirectTarget(parsed.redirectTarget);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Persist and restore Firebase Authentication sessions (Email/Password + Google) across reloads
  useEffect(() => {
    const hydrateStoredWorkspaceForUid = (uid: string) => {
      const cached = loadWorkspaceSnapshotCache(uid);
      if (!cached) return;
      if (cached.events.length > 0) setEvents(cached.events);
      if (cached.tasks.length > 0) setTasks(cached.tasks);
      if (cached.taskListId) setTaskListId(cached.taskListId);
      if (cached.gmailMessages.length > 0) setGmailMessages(cached.gmailMessages);
      if (cached.sheetRows.length > 0) setSheetRows(cached.sheetRows);
      if (cached.spreadsheetId) setSpreadsheetId(cached.spreadsheetId);
      if (cached.spreadsheetUrl) setSpreadsheetUrl(cached.spreadsheetUrl);
      if (cached.spreadsheetTitle) setSpreadsheetTitle(cached.spreadsheetTitle);
    };

    const unsubscribeSession = subscribeToAuthSession((fbUser, mapped) => {
      setFirebaseUser(fbUser);
      setAuthHydrated(true);
      if (fbUser) {
        setAccountUser(mapped);
        if (mapped) {
          saveCachedAccountSnapshot(mapped);
        }
        if (mapped?.provider === 'google') {
          setGoogleUser(fbUser);
        }
        hydrateStoredWorkspaceForUid(fbUser.uid);
        if (fbUser.emailVerified) {
          setAuthRouteMode(null);
          pushAppRoute('assistant');
        }
      } else {
        setGoogleUser(null);
        setGoogleConnected(false);
        setCloudSyncActive(false);
        setVerificationNote(null);
        setAccountUser(null);
      }
    });

    const unsubscribeWorkspace = initGoogleAuth(
      (user) => {
        const mapped = mapFirebaseUserToAccount(user);
        setGoogleUser(user);
        setGoogleConnected(true);
        setFirebaseUser(user);
        setAccountUser(mapped);
        saveCachedAccountSnapshot(mapped);
        setAuthHydrated(true);
        if (user.emailVerified) {
          setAuthRouteMode(null);
          pushAppRoute('assistant');
        }
        void syncGoogleWorkspaceData();
      },
      () => {
        setGoogleConnected(false);
      }
    );

    return () => {
      unsubscribeSession();
      unsubscribeWorkspace();
    };
  }, [syncGoogleWorkspaceData]);

  // Real-time Firestore cloud sync for verified signed-in EON users
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setCloudSyncActive(false);
      setChatThreadsLoading(false);
      setChatMessagesLoading(false);
      setLoginHistory([]);
      setLocationHistory([]);
      setLocationError(null);
      setSessionInitProgress({
        profileReady: false,
        loginRecorded: false,
        locationInitialized: false,
        error: null,
      });
      profileReadyPromiseRef.current = null;
      return;
    }

    let cancelled = false;
    const unsubs: Array<() => void> = [];
    setChatThreadsLoading(true);
    hasAutoSelectedInitialThreadRef.current = false;
    setSessionInitProgress({
      profileReady: false,
      loginRecorded: false,
      locationInitialized: false,
      error: null,
    });

    const initPromise = (async () => {
      try {
        // 1. Ensure owner profile exists in Firestore (/users/{uid})
        const cloudPatch = await upsertUserProfile(firebaseUser, settingsRef.current);
        if (cancelled) return;
        if (cloudPatch && Object.keys(cloudPatch).length > 0) {
          applyingCloudPatchRef.current = true;
          setSettings((prev) => ({ ...prev, ...cloudPatch }));
          window.setTimeout(() => {
            applyingCloudPatchRef.current = false;
          }, 0);
        }
        setSessionInitProgress((prev) => ({ ...prev, profileReady: true }));

        // 2. Initialize immutable login record in Firestore (/users/{uid}/loginHistory/{eventId})
        const loginKey = `${LOGIN_LOGGED_SESSION_PREFIX}${firebaseUser.uid}`;
        const pendingEvent = pendingAuthEventRef.current;
        let alreadyLoggedThisTab = false;
        try {
          alreadyLoggedThisTab = window.sessionStorage.getItem(loginKey) === '1';
        } catch {
          alreadyLoggedThisTab = false;
        }

        if (pendingEvent) {
          pendingAuthEventRef.current = null;
          await recordLoginHistoryToCloud(firebaseUser, pendingEvent);
          try {
            window.sessionStorage.setItem(loginKey, '1');
          } catch {
            // ignore sessionStorage errors
          }
        } else if (!alreadyLoggedThisTab) {
          const inferredProvider: LoginHistoryProvider = firebaseUser.providerData?.some(
            (p) => p?.providerId === 'google.com'
          )
            ? 'google'
            : firebaseUser.providerData?.some((p) => p?.providerId === 'password')
              ? 'email'
              : 'session_resume';
          await recordLoginHistoryToCloud(firebaseUser, {
            provider: inferredProvider,
            eventType: 'session_resume',
          });
          try {
            window.sessionStorage.setItem(loginKey, '1');
          } catch {
            // ignore sessionStorage errors
          }
        }
        if (cancelled) return;
        setSessionInitProgress((prev) => ({ ...prev, loginRecorded: true }));

        // 3. Initialize location consent metadata & capture precise geolocation in Firestore
        await saveLocationConsentToCloud(firebaseUser, locationAutoCaptureRef.current).catch(
          () => {
            // Non-fatal fallback; profile already exists
          }
        );

        const locKey = `${LOCATION_CAPTURED_SESSION_PREFIX}${firebaseUser.uid}`;
        let alreadyCapturedLocationThisTab = false;
        try {
          alreadyCapturedLocationThisTab = window.sessionStorage.getItem(locKey) === '1';
        } catch {
          alreadyCapturedLocationThisTab = false;
        }

        if (locationAutoCaptureRef.current && !alreadyCapturedLocationThisTab) {
          try {
            window.sessionStorage.setItem(locKey, '1');
          } catch {
            // ignore sessionStorage errors
          }
          const geoCapturePromise = captureHighAccuracyPosition(10000)
            .then((coords) => {
              if (cancelled) return;
              return recordLocationHistoryToCloud(firebaseUser, {
                ...coords,
                source: 'login_capture',
              }).catch(() => {
                // Non-fatal if background write interrupted
              });
            })
            .catch(() => {
              // Permission may be denied or unavailable; consent record is already saved
            });

          // Wait briefly for instant GPS fixes without permanently blocking if user ignores browser prompt
          await Promise.race([
            geoCapturePromise,
            new Promise<void>((resolve) => {
              window.setTimeout(resolve, 2600);
            }),
          ]);
        }

        if (cancelled) return;
        setCloudSyncActive(true);
        setSessionInitProgress({
          profileReady: true,
          loginRecorded: true,
          locationInitialized: true,
          error: null,
        });

        // 4. Attach real-time Firestore listeners only after profile & login record are initialized
        unsubs.push(
          subscribeUserProfile(
            firebaseUser,
            (patch: Partial<EonSettings>) => {
              if (cancelled) return;
              setCloudSyncActive(true);
              applyingCloudPatchRef.current = true;
              setSettings((prev) => ({ ...prev, ...patch }));
              window.setTimeout(() => {
                applyingCloudPatchRef.current = false;
              }, 0);
            },
            () => {
              if (!cancelled) setCloudSyncActive(false);
            }
          )
        );

        unsubs.push(
          subscribeUserPresets(
            firebaseUser,
            (cloudPresets: HologramPreset[]) => {
              if (cancelled || cloudPresets.length === 0) return;
              setPresets((prev) => {
                const cloudIds = new Set(cloudPresets.map((p) => p.id));
                return [...cloudPresets, ...prev.filter((p) => !cloudIds.has(p.id))];
              });
            },
            () => {
              // Error already reported via handleFirestoreError
            }
          )
        );

        unsubs.push(
          subscribeUserChatThreads(
            firebaseUser,
            (threads: ChatThread[]) => {
              if (cancelled) return;
              setChatThreads(threads);
              setChatThreadsLoading(false);
              setCloudSyncActive(true);

              if (!hasAutoSelectedInitialThreadRef.current) {
                hasAutoSelectedInitialThreadRef.current = true;
                if (!activeChatThreadIdRef.current && threads.length > 0) {
                  let preferredId: string | null = null;
                  try {
                    preferredId = window.localStorage.getItem(
                      `${ACTIVE_CHAT_THREAD_STORAGE_PREFIX}${firebaseUser.uid}`
                    );
                  } catch {
                    preferredId = null;
                  }
                  const matched = preferredId ? threads.find((t) => t.id === preferredId) : null;
                  const targetId = matched ? matched.id : threads[0].id;
                  activeChatThreadIdRef.current = targetId;
                  setActiveChatThreadId(targetId);
                }
              }
            },
            () => {
              if (!cancelled) {
                setChatThreadsLoading(false);
              }
            }
          )
        );

        unsubs.push(
          subscribeUserLoginHistory(firebaseUser.uid, (entries) => {
            if (!cancelled) setLoginHistory(entries);
          })
        );

        unsubs.push(
          subscribeUserLocationHistory(firebaseUser.uid, (entries) => {
            if (!cancelled) setLocationHistory(entries);
          })
        );
      } catch (err) {
        if (cancelled) return;
        setCloudSyncActive(false);
        setChatThreadsLoading(false);
        let friendlyMessage =
          'Could not initialize your Firestore session record. Check your connection and retry.';
        if (err instanceof Error && err.message) {
          try {
            const parsed = JSON.parse(err.message) as { error?: string };
            if (parsed?.error) {
              friendlyMessage = parsed.error.includes('Missing or insufficient permissions')
                ? 'Firestore permission check failed. Please verify your account email or sign in again.'
                : parsed.error;
            }
          } catch {
            friendlyMessage = err.message;
          }
        }
        setSessionInitProgress((prev) => ({
          ...prev,
          error: friendlyMessage,
        }));
      }
    })();

    profileReadyPromiseRef.current = initPromise;

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseUser, verificationNonce, sessionInitNonce]);

  // Active AI chat thread loader synced with Firestore
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !activeChatThreadId) {
      setChatMessagesLoading(false);
      return;
    }

    try {
      window.localStorage.setItem(
        `${ACTIVE_CHAT_THREAD_STORAGE_PREFIX}${firebaseUser.uid}`,
        activeChatThreadId
      );
    } catch {
      // ignore storage quota errors
    }

    let cancelled = false;
    if (skipNextThreadLoaderRef.current) {
      skipNextThreadLoaderRef.current = false;
    } else {
      setChatMessagesLoading(true);
    }

    const unsubMessages = subscribeChatThreadMessages(
      firebaseUser,
      activeChatThreadId,
      (cloudMessages: ChatMessage[]) => {
        if (cancelled) return;
        setChatMessagesLoading(false);
        if (cloudMessages.length > 0) {
          const hydrated = cloudMessages.map((msg) => {
            const cachedPf = localPulseFormatsRef.current.get(msg.id);
            return cachedPf ? { ...msg, pulseFormat: cachedPf } : msg;
          });
          setMessages(hydrated);
        } else if (!chatBusyRef.current) {
          setMessages([createWelcomeMessage()]);
        }
      },
      () => {
        if (!cancelled) {
          setChatMessagesLoading(false);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubMessages();
    };
  }, [firebaseUser, activeChatThreadId]);

  const handleGoogleSignIn = async (): Promise<EonAccountUser | null> => {
    setAuthLoading(true);
    setWorkspaceError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      const mapped = mapFirebaseUserToAccount(res.user);
      pendingAuthEventRef.current = { provider: 'google', eventType: 'sign_in' };
      try {
        window.sessionStorage.removeItem(`${LOGIN_LOGGED_SESSION_PREFIX}${res.user.uid}`);
        window.sessionStorage.removeItem(`${LOCATION_CAPTURED_SESSION_PREFIX}${res.user.uid}`);
      } catch {
        // ignore storage errors
      }
      setFirebaseUser(res.user);
      setGoogleUser(res.user);
      setGoogleConnected(true);
      setAccountUser(mapped);
      updateSettings({ userHandle: mapped.displayName });
      await syncGoogleWorkspaceData();
      showToast(`Signed in as ${mapped.displayName} · Workspace connected`);
      return mapped;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed.';
      setWorkspaceError(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleLocationAutoCapture = useCallback(
    (enabled: boolean) => {
      setLocationAutoCapture(enabled);
      locationAutoCaptureRef.current = enabled;
      try {
        window.localStorage.setItem(LOCATION_AUTOCAPTURE_STORAGE_KEY, String(enabled));
      } catch {
        // ignore storage errors
      }
      if (firebaseUser && firebaseUser.emailVerified && isSessionUnlockedRef.current) {
        void saveLocationConsentToCloud(firebaseUser, enabled).catch(() => {
          // Structured error already logged by handleFirestoreError
        });
      }
      showToast(
        enabled
          ? 'Automatic precise location capture enabled'
          : 'Automatic precise location capture paused'
      );
    },
    [firebaseUser, showToast]
  );

  const handleCaptureLocationNow = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setLocationError('Sign in with a verified account to save location history.');
      return;
    }
    setCapturingLocation(true);
    setLocationError(null);
    try {
      if (profileReadyPromiseRef.current) {
        await profileReadyPromiseRef.current;
      }
      const coords = await captureHighAccuracyPosition();
      await recordLocationHistoryToCloud(firebaseUser, {
        ...coords,
        source: 'manual_capture',
      });
      showToast('Precise location saved to history');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to capture precise location. Check browser location permissions.';
      setLocationError(msg);
    } finally {
      setCapturingLocation(false);
    }
  }, [firebaseUser, showToast]);

  const handleResendVerification = async () => {
    setVerificationBusy(true);
    setVerificationNote(null);
    try {
      await resendVerificationEmail();
      setVerificationNote('Verification email sent — check your inbox and spam folder.');
      showToast('Verification email sent — check your inbox');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not send verification email right now.';
      setVerificationNote(msg);
      showToast(msg);
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerificationBusy(true);
    setVerificationNote(null);
    try {
      const { user, account } = await refreshAuthVerificationStatus();
      setFirebaseUser(user);
      setAccountUser(account);
      setVerificationNonce((n) => n + 1);
      if (user?.emailVerified) {
        setVerificationNote(null);
        showToast('Email verified — initializing your Firestore session');
      } else {
        setVerificationNote(
          'Email is not verified yet — please click the verification link in your inbox first.'
        );
        showToast('Email not verified yet — please click the link in your inbox');
      }
    } catch {
      setVerificationNote('Unable to refresh verification status right now. Please try again.');
      showToast('Unable to refresh verification status right now.');
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      liveVoiceRef.current?.disconnect();
      await Promise.all([signOutGoogleWorkspace(), logoutEmailAccount()]);
    } catch {
      // Proceed with local session cleanup even if sign-out network request fails
    }
    hasUnlockedOnceRef.current = false;
    setFirebaseUser(null);
    setGoogleUser(null);
    setGoogleConnected(false);
    setCloudSyncActive(false);
    setAccountUser(null);
    setVerificationNote(null);
    setAuthRouteMode(null);
    setSessionInitProgress({
      profileReady: false,
      loginRecorded: false,
      locationInitialized: false,
      error: null,
    });
    setAccountMenuOpen(false);
    setSpreadsheetUrl(null);
    setSpreadsheetTitle(null);
    setSheetRows(INITIAL_LOCAL_SHEET_ROWS);
    setEvents(INITIAL_LOCAL_EVENTS);
    setTasks(INITIAL_LOCAL_TASKS);
    setGmailMessages(INITIAL_LOCAL_GMAIL_MESSAGES);
    setChatThreads([]);
    setActiveChatThreadId(null);
    activeChatThreadIdRef.current = null;
    setMessages([createWelcomeMessage()]);
    localPulseFormatsRef.current.clear();
    showToast('Signed out of AEON');
  };

  const handleConnectExistingSheet = async (idOrUrl: string) => {
    const parsedId = extractSpreadsheetId(idOrUrl);
    if (!parsedId) {
      setWorkspaceError('Please paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    setWorkspaceError(null);
    setWorkspaceSyncing(true);
    try {
      const sheetData = await fetchSheetTasks(parsedId);
      setSpreadsheetId(parsedId);
      setSpreadsheetTitle(sheetData.spreadsheetTitle);
      setSpreadsheetUrl(sheetData.spreadsheetUrl);
      setSheetRows(sheetData.rows);
      try {
        window.localStorage.setItem(SHEET_ID_STORAGE_KEY, parsedId);
      } catch {
        // ignore storage quota errors
      }
      showToast(`Connected Google Sheet "${sheetData.spreadsheetTitle}"`);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : 'Could not open that Google Sheet. Check the link and permissions.'
      );
    } finally {
      setWorkspaceSyncing(false);
    }
  };

  // Update Smart Room + broadcast over RoomSocket + optional Smart Bridge dispatch
  const handleUpdateSmartRoom = useCallback(
    (next: SmartRoomState, logAction?: string, logDetail?: string) => {
      setSmartRoom(next);
      roomSocketRef.current?.emitSmartRoom(next);
      if (logAction) {
        void logHabitEvent(logAction, 'room', logDetail || '');
      }
      const cfg = bridgeConfigRef.current;
      if (cfg.autoSyncToggles && cfg.webhookUrl.trim()) {
        void triggerSmartBridgeWebhook(cfg, {
          event: 'smart_room_update',
          action: logAction || 'Room updated',
          detail: logDetail || '',
          smartRoom: next,
        }).catch(() => {
          // Non-blocking background bridge dispatch
        });
      }
    },
    [logHabitEvent]
  );

  const handlePatchPreset = useCallback((patch: Partial<HologramPreset>) => {
    const next: HologramPreset = { ...activePresetRef.current, ...patch };
    setActivePreset(next);
    roomSocketRef.current?.emitPreset(next);
    if (patch.cameraPreset) {
      cameraActionRef.current?.applyPreset(patch.cameraPreset);
    }
  }, []);

  // Run an Adaptive Routine
  const handleRunRoutine = useCallback(
    (routine: LearnedRoutine) => {
      const curr = smartRoomRef.current;
      const merged: SmartRoomState = {
        ac: routine.devicePatch.ac ? { ...curr.ac, ...routine.devicePatch.ac } : curr.ac,
        projector: routine.devicePatch.projector
          ? { ...curr.projector, ...routine.devicePatch.projector }
          : curr.projector,
        bulbs: routine.devicePatch.bulbs
          ? { ...curr.bulbs, ...routine.devicePatch.bulbs }
          : curr.bulbs,
        plugs: routine.devicePatch.plugs
          ? { ...curr.plugs, ...routine.devicePatch.plugs }
          : curr.plugs,
      };
      setSmartRoom(merged);
      roomSocketRef.current?.emitSmartRoom(merged);

      if (routine.presetId) {
        const match = presetsRef.current.find((p) => p.id === routine.presetId);
        if (match) {
          setActivePreset(match);
          roomSocketRef.current?.emitPreset(match);
        }
      }

      setIncomingRipple({
        id: `rip-${Date.now()}`,
        x: 0,
        y: 2.38,
        z: 0,
        colorHex: merged.bulbs.colorHex || '#D946EF',
        intensity: 1.2,
        senderHandle: 'AEON',
        createdAt: Date.now(),
      });

      void fetch(`/api/routines/${encodeURIComponent(routine.id)}/run`, {
        method: 'POST',
      }).then(() => refreshMemory());

      const cfg = bridgeConfigRef.current;
      if (cfg.routineNotifications) {
        sendEonNotification(
          `AEON · ${routine.name}`,
          routine.description || 'Smart Room routine activated.'
        );
      }
      if (cfg.webhookUrl.trim()) {
        void triggerSmartBridgeWebhook(cfg, {
          event: 'routine_triggered',
          routineName: routine.name,
          smartRoom: merged,
        }).catch(() => {});
      }

      showToast(`Routine active: ${routine.name}`);
    },
    [refreshMemory, showToast]
  );

  // Stage explicit confirmation modal before any Workspace mutation
  const handleStageMutation = useCallback((mutation: Omit<PendingWorkspaceMutation, 'id'>) => {
    setPendingMutation({
      ...mutation,
      id: `mut-${Date.now().toString(36)}`,
    });
  }, []);

  const handleContextCaptureSaved = useCallback((capture: SavedContextCapture) => {
    setSavedContextCaptures((prev) => [capture, ...prev].slice(0, 30));
  }, []);

  const handleContextCaptureUpdated = useCallback(
    (id: string, patch: Partial<SavedContextCapture>) => {
      setSavedContextCaptures((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const handleContextCaptureDeleted = useCallback((id: string) => {
    setSavedContextCaptures((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleSaveContextToSheets = useCallback(
    (capture: SavedContextCapture) => {
      const { extracted } = capture;
      const taskLabel = extracted.organization
        ? `${extracted.title} — ${extracted.organization}`
        : extracted.title;
      const noteParts = [
        extracted.summary,
        extracted.url ? `Link: ${extracted.url}` : '',
        extracted.reminderLabel ? `Reminder: ${extracted.reminderLabel}` : '',
        extracted.keyDetails.length ? extracted.keyDetails.join(' · ') : '',
      ].filter(Boolean);

      handleStageMutation({
        type: 'log_sheet_task',
        title: `Save "${extracted.title}" to Google Sheets`,
        description: googleConnected
          ? 'Append this extracted screen capture as a new row in your AEON Google Sheet.'
          : 'Save this extracted screen capture to your local task sheet (connect Google to sync).',
        targetName: googleConnected ? 'Google Sheets' : 'Local Task Sheet',
        requiresGoogleAuth: googleConnected,
        payload: {
          task: taskLabel,
          category: extracted.suggestedSheetCategory || 'Work',
          priority: extracted.suggestedPriority || 'Medium',
          notes: noteParts.join(' | ').slice(0, 500),
          alsoAddGoogleTask: true,
        },
      });
    },
    [googleConnected, handleStageMutation]
  );

  const handleCreateContextCalendarReminder = useCallback(
    (capture: SavedContextCapture) => {
      const { extracted } = capture;
      const startDate =
        extracted.reminderIso && !Number.isNaN(Date.parse(extracted.reminderIso))
          ? new Date(extracted.reminderIso)
          : new Date(Date.now() + 24 * 60 * 60 * 1000);
      if (!extracted.reminderIso) {
        startDate.setHours(9, 0, 0, 0);
      }
      const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
      const summary = extracted.organization
        ? `Reminder: ${extracted.title} (${extracted.organization})`
        : `Reminder: ${extracted.title}`;
      const description = [
        extracted.summary,
        extracted.url ? `URL: ${extracted.url}` : '',
        extracted.keyDetails.length ? `Details:\n- ${extracted.keyDetails.join('\n- ')}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      handleStageMutation({
        type: 'create_event',
        title: `Schedule "${summary}"`,
        description: googleConnected
          ? `Create a Google Calendar reminder for ${startDate.toLocaleString()}.`
          : `Add a local calendar reminder for ${startDate.toLocaleString()}.`,
        targetName: googleConnected ? 'Google Calendar' : 'Local Calendar',
        requiresGoogleAuth: googleConnected,
        payload: {
          summary,
          startIso: startDate.toISOString(),
          endIso: endDate.toISOString(),
          description,
        },
      });
    },
    [googleConnected, handleStageMutation]
  );

  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    setMutationBusy(true);
    setWorkspaceError(null);
    const { type, payload, requiresGoogleAuth } = pendingMutation;

    try {
      if (type === 'create_sheet') {
        const title = String(payload.title || 'AEON — Daily Tasks');
        const created = await createDailyTaskSpreadsheet(title);
        setSpreadsheetId(created.spreadsheetId);
        setSpreadsheetUrl(created.spreadsheetUrl);
        setSpreadsheetTitle(created.spreadsheetTitle);
        setSheetRows([]);
        try {
          window.localStorage.setItem(SHEET_ID_STORAGE_KEY, created.spreadsheetId);
        } catch {
          // ignore
        }
        showToast(`Created Google Sheet "${created.spreadsheetTitle}"`);
      } else if (type === 'log_sheet_task') {
        const taskText = String(payload.task || 'Daily Task');
        const category = String(payload.category || 'General');
        const priorityRaw = String(payload.priority || 'Medium');
        const priority: SheetTaskRow['priority'] =
          priorityRaw === 'High' || priorityRaw === 'Low' ? priorityRaw : 'Medium';
        const notes = payload.notes ? String(payload.notes) : '';
        const alsoAddGoogleTask = Boolean(payload.alsoAddGoogleTask);

        if (requiresGoogleAuth && googleConnected) {
          let activeSheetId = spreadsheetIdRef.current;
          if (!activeSheetId) {
            const createdSheet = await createDailyTaskSpreadsheet('EON — Daily Tasks');
            activeSheetId = createdSheet.spreadsheetId;
            setSpreadsheetId(createdSheet.spreadsheetId);
            setSpreadsheetUrl(createdSheet.spreadsheetUrl);
            setSpreadsheetTitle(createdSheet.spreadsheetTitle);
            try {
              window.localStorage.setItem(SHEET_ID_STORAGE_KEY, createdSheet.spreadsheetId);
            } catch {
              // ignore
            }
          }

          await appendSheetTaskRow(activeSheetId, {
            task: taskText,
            category,
            priority,
            notes,
          });
          const refreshed = await fetchSheetTasks(activeSheetId);
          setSheetRows(refreshed.rows);
          setSpreadsheetTitle(refreshed.spreadsheetTitle);
          setSpreadsheetUrl(refreshed.spreadsheetUrl);

          if (alsoAddGoogleTask) {
            const createdTask = await createGoogleTask(taskListId, {
              title: taskText,
              notes: notes ? `[${category} · ${priority}] ${notes}` : `[${category} · ${priority}]`,
            });
            setTasks((prev) => [createdTask, ...prev]);
          }

          showToast(`Saved "${taskText}" to Google Sheets`);
        } else {
          const nextRowNum =
            sheetRows.reduce((max, r) => Math.max(max, r.rowNumber), 1) + 1;
          const localRow: SheetTaskRow = {
            rowNumber: nextRowNum,
            date: new Date().toISOString().slice(0, 10),
            task: taskText,
            category,
            priority,
            status: 'Pending',
            notes,
            source: 'local',
          };
          setSheetRows((prev) => [localRow, ...prev]);
          showToast(`Added "${taskText}" to preview task sheet`);
        }
        void logHabitEvent(`Logged sheet task: ${taskText}`, 'task', `${category} · ${priority}`);
      } else if (type === 'update_sheet_task_status') {
        const rowNumber = Number(payload.rowNumber);
        const status: 'Pending' | 'Done' = payload.status === 'Done' ? 'Done' : 'Pending';
        const source = String(payload.source || 'local');
        if (source === 'google_sheets' && googleConnected && spreadsheetIdRef.current) {
          await updateSheetTaskStatus(spreadsheetIdRef.current, rowNumber, status);
        }
        setSheetRows((prev) =>
          prev.map((row) => (row.rowNumber === rowNumber ? { ...row, status } : row))
        );
        showToast(status === 'Done' ? 'Marked sheet task Done' : 'Reopened sheet task');
      } else if (type === 'create_task') {
        const title = String(payload.title || 'New Task');
        const notes = payload.notes ? String(payload.notes) : undefined;
        const due = payload.due ? String(payload.due) : undefined;
        if (requiresGoogleAuth && googleConnected) {
          const created = await createGoogleTask(taskListId, { title, notes, due });
          setTasks((prev) => [created, ...prev]);
          showToast(`Added "${created.title}" to Google Tasks`);
        } else {
          const localTask: TaskItem = {
            id: `local-task-${Date.now()}`,
            title,
            notes,
            due,
            completed: false,
            source: 'local',
          };
          setTasks((prev) => [localTask, ...prev]);
          showToast(`Added "${localTask.title}" to local tasks`);
        }
        void logHabitEvent(`Added task: ${title}`, 'task', due || 'No due date');
      } else if (type === 'toggle_task') {
        const taskId = String(payload.taskId);
        const completed = Boolean(payload.completed);
        const source = String(payload.source || 'local');
        if (source === 'google' && googleConnected) {
          await toggleGoogleTask(String(payload.listId || taskListId), taskId, completed);
        }
        setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, completed } : t)));
        showToast(completed ? 'Task marked complete' : 'Task reopened');
      } else if (type === 'delete_task') {
        const taskId = String(payload.taskId);
        const source = String(payload.source || 'local');
        if (source === 'google' && googleConnected) {
          await deleteGoogleTask(String(payload.listId || taskListId), taskId);
        }
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
        showToast('Task deleted');
      } else if (type === 'create_event') {
        const summary = String(payload.summary || 'New Event');
        const startIso = String(payload.startIso);
        const endIso = String(payload.endIso);
        const location = payload.location ? String(payload.location) : undefined;
        const description = payload.description ? String(payload.description) : undefined;
        if (requiresGoogleAuth && googleConnected) {
          const created = await createGoogleCalendarEvent({
            summary,
            startIso,
            endIso,
            location,
            description,
          });
          setEvents((prev) =>
            [...prev, created].sort(
              (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
            )
          );
          showToast(`Scheduled "${created.summary}" on Google Calendar`);
        } else {
          const localEv: CalendarEventItem = {
            id: `local-ev-${Date.now()}`,
            summary,
            start: startIso,
            end: endIso,
            location,
            description,
            source: 'local',
          };
          setEvents((prev) =>
            [...prev, localEv].sort(
              (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()
            )
          );
          showToast(`Scheduled "${localEv.summary}"`);
        }
        void logHabitEvent(`Scheduled event: ${summary}`, 'task', startIso);
      } else if (type === 'update_event') {
        const eventId = String(payload.eventId);
        const source = String(payload.source || 'local');
        const summary = String(payload.summary || 'Updated Event');
        const startIso = String(payload.startIso);
        const endIso = String(payload.endIso);
        const location = payload.location ? String(payload.location) : undefined;
        const description = payload.description ? String(payload.description) : undefined;

        if (source === 'google' && googleConnected) {
          const updated = await updateGoogleCalendarEvent(eventId, {
            summary,
            startIso,
            endIso,
            location,
            description,
          });
          setEvents((prev) =>
            prev
              .map((ev) => (ev.id === eventId ? updated : ev))
              .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
          );
          showToast(`Updated "${updated.summary}" on Google Calendar`);
        } else {
          setEvents((prev) =>
            prev
              .map((ev) =>
                ev.id === eventId
                  ? { ...ev, summary, start: startIso, end: endIso, location, description }
                  : ev
              )
              .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
          );
          showToast(`Updated "${summary}"`);
        }
        void logHabitEvent(`Updated event: ${summary}`, 'task', startIso);
      } else if (type === 'delete_event') {
        const eventId = String(payload.eventId);
        const source = String(payload.source || 'local');
        if (source === 'google' && googleConnected) {
          await deleteGoogleCalendarEvent(eventId);
        }
        setEvents((prev) => prev.filter((e) => e.id !== eventId));
        showToast('Event removed');
      } else if (type === 'gmail_send') {
        const to = String(payload.to || '');
        const subject = String(payload.subject || '(No Subject)');
        const body = String(payload.body || '');
        const threadId = payload.threadId ? String(payload.threadId) : undefined;
        if (requiresGoogleAuth && googleConnected) {
          const sent = await sendGmailMessage({ to, subject, body, threadId });
          setGmailMessages((prev) => [
            {
              id: sent.id,
              threadId: sent.threadId || threadId || sent.id,
              from: googleUser?.email || 'You',
              to,
              subject,
              date: new Date().toISOString(),
              snippet: body.slice(0, 140),
              bodyText: body,
              isUnread: false,
              isStarred: false,
              labelIds: ['SENT'],
              source: 'gmail',
            },
            ...prev,
          ]);
          showToast(`Email sent to ${to}`);
        } else {
          setGmailMessages((prev) => [
            {
              id: `local-sent-${Date.now()}`,
              threadId: threadId || `local-thread-${Date.now()}`,
              from: 'You (Preview)',
              to,
              subject,
              date: new Date().toISOString(),
              snippet: body.slice(0, 140),
              bodyText: body,
              isUnread: false,
              isStarred: false,
              labelIds: ['SENT'],
              source: 'local',
            },
            ...prev,
          ]);
          showToast(`Saved preview email to ${to}`);
        }
      } else if (type === 'gmail_toggle_read') {
        const messageId = String(payload.messageId);
        const markAsRead = Boolean(payload.markAsRead);
        const source = String(payload.source || 'local');
        if (source === 'gmail' && googleConnected) {
          await modifyGmailMessageLabels(
            messageId,
            markAsRead ? [] : ['UNREAD'],
            markAsRead ? ['UNREAD'] : []
          );
        }
        setGmailMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  isUnread: !markAsRead,
                  labelIds: markAsRead
                    ? m.labelIds.filter((l) => l !== 'UNREAD')
                    : Array.from(new Set([...m.labelIds, 'UNREAD'])),
                }
              : m
          )
        );
        showToast(markAsRead ? 'Marked email as read' : 'Marked email as unread');
      } else if (type === 'gmail_toggle_star') {
        const messageId = String(payload.messageId);
        const star = Boolean(payload.star);
        const source = String(payload.source || 'local');
        if (source === 'gmail' && googleConnected) {
          await modifyGmailMessageLabels(
            messageId,
            star ? ['STARRED'] : [],
            star ? [] : ['STARRED']
          );
        }
        setGmailMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  isStarred: star,
                  labelIds: star
                    ? Array.from(new Set([...m.labelIds, 'STARRED']))
                    : m.labelIds.filter((l) => l !== 'STARRED'),
                }
              : m
          )
        );
        showToast(star ? 'Email starred' : 'Star removed');
      } else if (type === 'gmail_archive') {
        const messageId = String(payload.messageId);
        const source = String(payload.source || 'local');
        if (source === 'gmail' && googleConnected) {
          await modifyGmailMessageLabels(messageId, [], ['INBOX']);
        }
        setGmailMessages((prev) => prev.filter((m) => m.id !== messageId));
        showToast('Email archived');
      } else if (type === 'gmail_trash') {
        const messageId = String(payload.messageId);
        const source = String(payload.source || 'local');
        if (source === 'gmail' && googleConnected) {
          await trashGmailMessage(messageId);
        }
        setGmailMessages((prev) => prev.filter((m) => m.id !== messageId));
        showToast('Email moved to Trash');
      }
      setPendingMutation(null);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Workspace operation failed.');
    } finally {
      setMutationBusy(false);
    }
  };

  // Content-Aware Visual Mode switcher (adapts 3D spatial layers & matching environment soundtrack while preserving EON identity)
  const handleSelectVisualMode = useCallback(
    (mode: EonVisualMode, silent = false) => {
      const def = VISUAL_MODES.find((m) => m.id === mode);
      if (!def) return;
      setVisualMode(mode);
      handlePatchPreset({
        formation: def.recommendedFormation,
        cyanWeight: def.colorWeights.cyanWeight,
        ultravioletWeight: def.colorWeights.ultravioletWeight,
        magentaWeight: def.colorWeights.magentaWeight,
        limeWeight: def.colorWeights.limeWeight,
      });
      if (settingsRef.current.ambientTrack !== def.recommendedTrack) {
        updateSettings({ ambientTrack: def.recommendedTrack });
      }
      setIncomingRipple({
        id: `rip-mode-${Date.now()}`,
        x: 0,
        y: 2.38,
        z: 0,
        colorHex: def.primaryHex,
        intensity: 1.1,
        senderHandle: 'EON',
        createdAt: Date.now(),
      });
      if (!silent) {
        showToast(`${def.label} · ${def.dataBasis}`);
      }
    },
    [handlePatchPreset, showToast, updateSettings]
  );

  // Unified AI Tool Call Executor (shared between Live Voice & Chat/Fast commands)
  const applyAiToolCalls = useCallback(
    (
      calls: Array<{ id?: string; name: string; args: Record<string, unknown> }>
    ): ExecutedActionLog[] => {
      const logs: ExecutedActionLog[] = [];

      for (const call of calls) {
        const args = call.args || {};

        if (call.name === 'control_room_device') {
          const device = String(args.device || '').toLowerCase();
          const curr = smartRoomRef.current;
          const next: SmartRoomState = JSON.parse(JSON.stringify(curr)) as SmartRoomState;

          if (device === 'ac') {
            if (typeof args.on === 'boolean') next.ac.on = args.on;
            if (typeof args.tempC === 'number') {
              next.ac.tempC = Math.max(16, Math.min(30, Math.round(args.tempC)));
              next.ac.on = true;
            }
            if (args.acMode === 'cool' || args.acMode === 'eco' || args.acMode === 'turbo') {
              next.ac.mode = args.acMode;
              next.ac.on = true;
            }
            logs.push({
              type: 'room',
              summary: `AC ${next.ac.on ? `On · ${next.ac.tempC}°C (${next.ac.mode})` : 'Off'}`,
            });
          } else if (device === 'projector') {
            if (typeof args.on === 'boolean') next.projector.on = args.on;
            if (
              args.projectorSource === 'HDMI 1' ||
              args.projectorSource === 'Cast' ||
              args.projectorSource === 'Console'
            ) {
              next.projector.source = args.projectorSource;
              next.projector.on = true;
            }
            logs.push({
              type: 'room',
              summary: `Projector ${next.projector.on ? `On (${next.projector.source})` : 'Off'}`,
            });
          } else if (device === 'bulbs' || device === 'lights') {
            if (typeof args.on === 'boolean') next.bulbs.on = args.on;
            if (typeof args.brightness === 'number') {
              next.bulbs.brightness = Math.max(5, Math.min(100, Math.round(args.brightness)));
              next.bulbs.on = true;
            }
            if (typeof args.colorHex === 'string' && args.colorHex.startsWith('#')) {
              next.bulbs.colorHex = args.colorHex;
              next.bulbs.on = true;
            }
            if (typeof args.sceneName === 'string') {
              next.bulbs.sceneName = args.sceneName;
            }
            logs.push({
              type: 'room',
              summary: `Smart Bulbs ${next.bulbs.on ? `${next.bulbs.sceneName} · ${next.bulbs.brightness}%` : 'Off'}`,
            });
          } else if (device === 'geyser') {
            next.plugs.geyserOn =
              typeof args.on === 'boolean' ? args.on : !next.plugs.geyserOn;
            logs.push({
              type: 'room',
              summary: `Geyser Plug ${next.plugs.geyserOn ? 'On' : 'Off'}`,
            });
          } else if (device === 'desk_rig') {
            next.plugs.deskRigOn =
              typeof args.on === 'boolean' ? args.on : !next.plugs.deskRigOn;
            logs.push({
              type: 'room',
              summary: `Desk Rig ${next.plugs.deskRigOn ? 'On' : 'Off'}`,
            });
          }

          handleUpdateSmartRoom(
            next,
            `EON controlled ${device}`,
            logs[logs.length - 1]?.summary
          );
        } else if (call.name === 'set_hologram_preset') {
          const validFormations: HologramFormation[] = [
            'eon_constellation',
            'nebula',
            'torus',
            'helix',
            'matrix',
            'vortex',
          ];
          const rawFormation = String(
            args.formation || 'eon_constellation'
          ).toLowerCase() as HologramFormation;
          const formation = validFormations.includes(rawFormation)
            ? rawFormation
            : 'eon_constellation';
          const patch: Partial<HologramPreset> = {
            formation,
            ...(typeof args.presetName === 'string' ? { name: args.presetName } : {}),
            ...(typeof args.cyanWeight === 'number'
              ? { cyanWeight: Math.max(0, Math.min(1, args.cyanWeight)) }
              : {}),
            ...(typeof args.ultravioletWeight === 'number'
              ? { ultravioletWeight: Math.max(0, Math.min(1, args.ultravioletWeight)) }
              : {}),
            ...(typeof args.magentaWeight === 'number'
              ? { magentaWeight: Math.max(0, Math.min(1, args.magentaWeight)) }
              : {}),
            ...(typeof args.limeWeight === 'number'
              ? { limeWeight: Math.max(0, Math.min(1, args.limeWeight)) }
              : {}),
            ...(typeof args.turbulence === 'number'
              ? { turbulence: Math.max(0.1, Math.min(1, args.turbulence)) }
              : {}),
          };
          handlePatchPreset(patch);
          setIncomingRipple({
            id: `rip-ai-${Date.now()}`,
            x: 0,
            y: 2.38,
            z: 0,
            colorHex: '#22D3EE',
            intensity: 1.15,
            senderHandle: 'EON',
            createdAt: Date.now(),
          });
          logs.push({
            type: 'hologram',
            summary: `Morphed Neural Cosmos to ${formation}`,
          });
        } else if (call.name === 'set_visual_mode') {
          const validModes: EonVisualMode[] = [
            'ai_intelligence',
            'scientific',
            'cosmic',
            'financial',
            'architectural',
          ];
          const requested = String(args.mode || 'ai_intelligence').toLowerCase() as EonVisualMode;
          const mode = validModes.includes(requested) ? requested : 'ai_intelligence';
          const def = VISUAL_MODES.find((m) => m.id === mode);
          handleSelectVisualMode(mode, true);
          logs.push({
            type: 'mode',
            summary: `Spatial Mode: ${def?.label || mode} (${def?.dataBasis || 'Illustrative'})`,
          });
        } else if (call.name === 'trigger_routine') {
          const target = String(args.routineName || '').toLowerCase();
          const matched = routinesRef.current.find(
            (r) =>
              r.name.toLowerCase().includes(target) ||
              target.includes(r.name.toLowerCase()) ||
              r.triggerPhrase.toLowerCase().includes(target)
          );
          if (matched) {
            handleRunRoutine(matched);
            logs.push({ type: 'routine', summary: `Launched routine: ${matched.name}` });
          }
        } else if (call.name === 'learn_preference') {
          const prefKey = String(args.key || '').trim();
          const prefVal = String(args.value || '').trim();
          void refreshMemory();
          logs.push({
            type: 'memory',
            summary: `Learned: ${prefKey} = ${prefVal}`,
          });
        } else if (call.name === 'propose_sheet_task') {
          const taskText = String(args.task || 'Daily Task');
          const category = String(args.category || 'General');
          const priorityRaw = String(args.priority || 'Medium');
          const priority: SheetTaskRow['priority'] =
            priorityRaw === 'High' || priorityRaw === 'Low' ? priorityRaw : 'Medium';
          const notes = args.notes ? String(args.notes) : '';
          const alsoAddGoogleTask = Boolean(args.alsoAddGoogleTask);
          const isGoogle = googleConnectedRef.current;

          handleStageMutation({
            type: 'log_sheet_task',
            title: isGoogle ? 'Save Task to Google Sheets?' : 'Add Daily Task to Preview Log?',
            targetName: taskText,
            description: isGoogle
              ? `EON prepared "${taskText}" (${category} · ${priority} priority) to append to your Google Sheet${
                  alsoAddGoogleTask ? ' and Google Tasks' : ''
                }.`
              : `EON prepared "${taskText}" (${category} · ${priority} priority) for your preview task table. Connect Google to save to Google Sheets.`,
            requiresGoogleAuth: isGoogle,
            payload: {
              task: taskText,
              category,
              priority,
              notes,
              alsoAddGoogleTask: isGoogle && alsoAddGoogleTask,
            },
          });
          logs.push({
            type: 'proposal',
            summary: `Prepared Google Sheet row: "${taskText}"`,
          });
        } else if (call.name === 'propose_task') {
          const title = String(args.title || 'New Task');
          const notes = args.notes ? String(args.notes) : undefined;
          const due = args.dueDate ? String(args.dueDate) : undefined;
          const isGoogle = googleConnectedRef.current;
          handleStageMutation({
            type: 'create_task',
            title: isGoogle ? 'Add Google Task from EON?' : 'Add Task from EON?',
            targetName: title,
            description: isGoogle
              ? `EON prepared "${title}" for your Google Tasks list${due ? ` (due ${due})` : ''}.`
              : `EON prepared "${title}" for your local task board.`,
            requiresGoogleAuth: isGoogle,
            payload: { title, notes, due },
          });
          logs.push({ type: 'proposal', summary: `Staged task confirmation: "${title}"` });
        } else if (call.name === 'propose_calendar_event') {
          const summary = String(args.summary || 'EON Event');
          const startDate = new Date(
            String(args.startIso || new Date(Date.now() + 3600_000).toISOString())
          );
          const safeStart = Number.isNaN(startDate.getTime())
            ? new Date(Date.now() + 3600_000)
            : startDate;
          const mins = typeof args.durationMinutes === 'number' ? args.durationMinutes : 45;
          const safeEnd = new Date(safeStart.getTime() + mins * 60_000);
          const isGoogle = googleConnectedRef.current;

          handleStageMutation({
            type: 'create_event',
            title: isGoogle ? 'Create Google Calendar Event?' : 'Add Event to Schedule?',
            targetName: summary,
            description: `Starts ${safeStart.toLocaleString()} (${mins} mins)${
              args.location ? ` · ${String(args.location)}` : ''
            }.`,
            requiresGoogleAuth: isGoogle,
            payload: {
              summary,
              description: args.description ? String(args.description) : undefined,
              location: args.location ? String(args.location) : undefined,
              startIso: safeStart.toISOString(),
              endIso: safeEnd.toISOString(),
            },
          });
          logs.push({
            type: 'proposal',
            summary: `Staged calendar confirmation: "${summary}"`,
          });
        } else if (call.name === 'pulse_format_text') {
          const pfResult = args.pulseFormatResult as PulseFormatResult | undefined;
          if (pfResult && pfResult.formattedText) {
            setPlannerOpen(false);
            setRadarOpen(false);
            setRoomOpen(false);
            setChatMode('pulse_format');
            setChatOpen(true);
            const nowMs = Date.now();
            const userPfMsg: ChatMessage = {
              id: `u-pf-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
              role: 'user',
              text: pfResult.originalText,
              mode: 'pulse_format',
              timestamp: new Date(nowMs).toISOString(),
              sequence: nowMs,
            };
            const assistantPfMsg: ChatMessage = {
              id: `a-pf-${nowMs + 1}-${Math.random().toString(36).slice(2, 6)}`,
              role: 'assistant',
              text: pfResult.formattedText,
              mode: 'pulse_format',
              timestamp: new Date(nowMs + 1).toISOString(),
              sequence: nowMs + 1,
              pulseFormat: pfResult,
              actions: [
                {
                  type: 'pulse_format',
                  summary: pfResult.summary,
                },
              ],
            };
            localPulseFormatsRef.current.set(assistantPfMsg.id, pfResult);
            setProjectionCard({
              id: `proj-pf-${nowMs}`,
              title: 'Polished Draft',
              badge: 'Pulse Format',
              body: pfResult.formattedText,
              copyText: pfResult.formattedText,
            });
            setMessages((prev) => [
              ...prev.filter((m) => m.id !== 'welcome-1'),
              userPfMsg,
              assistantPfMsg,
            ]);

            const fbUser = firebaseUserRef.current;
            if (fbUser && fbUser.emailVerified && !incognitoModeRef.current) {
              let targetId = activeChatThreadIdRef.current;
              if (!targetId) {
                targetId = createChatThreadId();
                skipNextThreadLoaderRef.current = true;
                hasAutoSelectedInitialThreadRef.current = true;
                activeChatThreadIdRef.current = targetId;
                setActiveChatThreadId(targetId);
              }
              const threadIdToSave = targetId;
              void (async () => {
                try {
                  if (profileReadyPromiseRef.current) {
                    await profileReadyPromiseRef.current;
                  }
                  await persistChatMessageToCloud(fbUser, {
                    threadId: threadIdToSave,
                    message: userPfMsg,
                    titleHint: pfResult.originalText,
                  });
                  await persistChatMessageToCloud(fbUser, {
                    threadId: threadIdToSave,
                    message: assistantPfMsg,
                  });
                } catch {
                  // Structured error already logged by handleFirestoreError
                }
              })();
            }
          }
          logs.push({
            type: 'pulse_format',
            summary: pfResult
              ? `Pulse Format applied (${pfResult.stats.totalFixes} fixes, 0 words changed)`
              : 'Pulse Format applied without changing words',
          });
        }
      }

      return logs;
    },
    [
      handlePatchPreset,
      handleRunRoutine,
      handleSelectVisualMode,
      handleStageMutation,
      handleUpdateSmartRoom,
      refreshMemory,
    ]
  );

  // Collaborative Room WebSocket Lifecycle
  useEffect(() => {
    if (!isSessionUnlocked) {
      setParticipants([]);
      return;
    }
    const client = new RoomSocketClient({
      onInit: (_selfId, state) => {
        setParticipants(state.participants);
        setActivePreset(state.activePreset);
        setSmartRoom(state.smartRoom);
      },
      onPresenceUpdate: (list) => setParticipants(list),
      onPresetUpdate: (preset) => setActivePreset(preset),
      onDeviceUpdate: (room) => setSmartRoom(room),
      onRippleSpawn: (ripple) => {
        setIncomingRipple(ripple);
      },
      onPeerBeacon: (beacon) => {
        setIncomingPeerBeacon(beacon);
      },
      onConnectionChange: () => {
        // connection state managed silently
      },
    });

    roomSocketRef.current = client;
    client.connect(roomId, settingsRef.current.userHandle || 'Explorer', initialPresetParam);

    return () => {
      client.disconnect();
      roomSocketRef.current = null;
    };
  }, [roomId, initialPresetParam, isSessionUnlocked]);

  // Silently commit completed Live Voice turns to Firestore chat history
  const commitVoiceTurnToHistory = useCallback((speaker: 'user' | 'agent') => {
    const rawText =
      speaker === 'user'
        ? liveUserFullTurnRef.current.trim()
        : liveAgentFullTurnRef.current.trim();

    if (speaker === 'user') {
      liveUserFullTurnRef.current = '';
      liveUserLastSegIdxRef.current = 0;
      setLiveUserFullPreview('');
    } else {
      liveAgentFullTurnRef.current = '';
      liveAgentLastSegIdxRef.current = 0;
      setLiveAgentFullPreview('');
    }

    if (!rawText) return;

    if (speaker === 'user' || !sessionLastTopicRef.current) {
      sessionLastTopicRef.current = rawText;
    }

    const seq = Date.now() + (speaker === 'agent' ? 1 : 0);
    const voiceMsg: ChatMessage = {
      id: `voice-${speaker === 'user' ? 'u' : 'a'}-${seq}-${Math.random().toString(36).slice(2, 6)}`,
      role: speaker === 'user' ? 'user' : 'assistant',
      text: rawText,
      mode: 'companion',
      timestamp: new Date(seq).toISOString(),
      sequence: seq,
    };

    setMessages((prev) => [...prev.filter((m) => m.id !== 'welcome-1'), voiceMsg]);

    const fbUser = firebaseUserRef.current;
    if (
      fbUser &&
      fbUser.emailVerified &&
      isSessionUnlockedRef.current &&
      !incognitoModeRef.current
    ) {
      let targetThreadId = activeChatThreadIdRef.current;
      if (!targetThreadId) {
        targetThreadId = createChatThreadId();
        skipNextThreadLoaderRef.current = true;
        hasAutoSelectedInitialThreadRef.current = true;
        activeChatThreadIdRef.current = targetThreadId;
        setActiveChatThreadId(targetThreadId);
      }
      const threadIdToSave = targetThreadId;
      void (async () => {
        try {
          if (profileReadyPromiseRef.current) {
            await profileReadyPromiseRef.current;
          }
          await persistChatMessageToCloud(fbUser, {
            threadId: threadIdToSave,
            message: voiceMsg,
            titleHint: speaker === 'user' ? rawText : undefined,
          });
        } catch {
          // Structured error already logged by handleFirestoreError
        }
      })();
    }
  }, []);

  const flushAllVoiceTurnsToHistory = useCallback(() => {
    commitVoiceTurnToHistory('user');
    commitVoiceTurnToHistory('agent');
  }, [commitVoiceTurnToHistory]);

  // Live Voice Client Lifecycle (gemini-3.8-live + shared TTS audio bus)
  useEffect(() => {
    const clearThinkingTimer = () => {
      if (thinkingPauseTimerRef.current !== null) {
        window.clearTimeout(thinkingPauseTimerRef.current);
        thinkingPauseTimerRef.current = null;
      }
    };

    const voice = new LiveVoiceClient({
      onStatusChange: (status, detail) => {
        setVoiceStatus(status);
        if (detail !== undefined) setVoiceStatusText(detail);
        if (status === 'speaking' || status === 'idle' || status === 'error') {
          clearThinkingTimer();
          setAwaitingVoiceReply(false);
        }
        if (status === 'idle') {
          flushAllVoiceTurnsToHistory();
          setSpeakingMessageId(null);
          setTestingVoice(false);
        }
      },
      onInputTranscript: (text) => {
        clearThinkingTimer();
        setAwaitingVoiceReply(false);

        const startsNewUserTurn = lastVoiceTurnSpeakerRef.current === 'agent';
        if (startsNewUserTurn) {
          commitVoiceTurnToHistory('agent');
          liveUserFullTurnRef.current = '';
          liveUserLastSegIdxRef.current = 0;
        }
        lastVoiceTurnSpeakerRef.current = 'user';
        liveUserFullTurnRef.current = `${liveUserFullTurnRef.current}${text}`;
        setLiveUserFullPreview(liveUserFullTurnRef.current);

        const { sentence, sentenceIndex } = extractActiveSentence(liveUserFullTurnRef.current);
        setLiveUserLine(sentence);
        if (sentenceIndex !== liveUserLastSegIdxRef.current) {
          liveUserLastSegIdxRef.current = sentenceIndex;
          setLiveUserSentenceKey((k) => k + 1);
        }

        // Briefly enter THINKING shimmer + upward light pulse once user pauses at end of utterance
        if (liveUserFullTurnRef.current.trim().length > 2) {
          thinkingPauseTimerRef.current = window.setTimeout(() => {
            if (voiceStatusRef.current === 'listening') {
              setAwaitingVoiceReply(true);
            }
          }, 950);
        }
      },
      onOutputTranscript: (text) => {
        clearThinkingTimer();
        setAwaitingVoiceReply(false);

        const startsNewAgentTurn = lastVoiceTurnSpeakerRef.current === 'user';
        if (startsNewAgentTurn) {
          commitVoiceTurnToHistory('user');
          liveAgentFullTurnRef.current = '';
          liveAgentLastSegIdxRef.current = 0;
        }
        lastVoiceTurnSpeakerRef.current = 'agent';
        liveAgentFullTurnRef.current = `${liveAgentFullTurnRef.current}${text}`;
        avatarSentimentRef.current = detectAvatarSentiment(
          liveAgentFullTurnRef.current,
          'speaking'
        );
        setLiveAgentFullPreview(liveAgentFullTurnRef.current);

        const { sentence, sentenceIndex } = extractActiveSentence(liveAgentFullTurnRef.current);
        setLiveAgentLine(sentence);
        if (sentenceIndex !== liveAgentLastSegIdxRef.current) {
          liveAgentLastSegIdxRef.current = sentenceIndex;
          setLiveAgentSentenceKey((k) => k + 1);
        }
      },
      onTurnComplete: () => {
        clearThinkingTimer();
        setAwaitingVoiceReply(false);
        const completedAgentTurn = liveAgentFullTurnRef.current.trim();
        if (completedAgentTurn) {
          const card = extractStructuredProjectionCard(
            completedAgentTurn,
            PEDESTAL_MODE_META[pedestalModeRef.current].label
          );
          if (card) {
            setProjectionCard(card);
          }
        }
        flushAllVoiceTurnsToHistory();
      },
      onBargeIn: () => {
        clearThinkingTimer();
        setAwaitingVoiceReply(false);
        liveAgentFullTurnRef.current = '';
        liveAgentLastSegIdxRef.current = 0;
        setLiveAgentLine('');
        setLiveAgentFullPreview('');
        setSpeakingMessageId(null);
        setTestingVoice(false);
        notifyBargeIn();
      },
      onToolCall: (call) => {
        if (!isSessionUnlockedRef.current) return;
        const logs = applyAiToolCalls([call]);
        if (logs.length > 0) {
          showToast(`EON: ${logs[0].summary}`);
        }
      },
      onAudioSpectrum: (frame) => {
        audioSpectrumRef.current = frame;
      },
    });
    voice.setVolume(settingsRef.current.voiceVolume);
    voice.setPlaybackSpeed(settingsRef.current.voicePlaybackSpeed ?? 1.0);
    liveVoiceRef.current = voice;

    return () => {
      clearThinkingTimer();
      voice.dispose();
      liveVoiceRef.current = null;
    };
  }, [applyAiToolCalls, commitVoiceTurnToHistory, flushAllVoiceTurnsToHistory, notifyBargeIn, showToast]);

  // Sync top-corner Speaker Mute toggle into LiveVoiceClient (downstream of AnalyserNode so lip-sync stays intact)
  useEffect(() => {
    liveVoiceRef.current?.setSpeakerMuted(speakerMuted);
  }, [speakerMuted]);

  const handleBargeIn = useCallback(() => {
    if (thinkingPauseTimerRef.current !== null) {
      window.clearTimeout(thinkingPauseTimerRef.current);
      thinkingPauseTimerRef.current = null;
    }
    setAwaitingVoiceReply(false);
    liveVoiceRef.current?.bargeInInterrupt('manual', 120);
    liveAgentFullTurnRef.current = '';
    liveAgentLastSegIdxRef.current = 0;
    setLiveAgentLine('');
    setLiveAgentFullPreview('');
    setSpeakingMessageId(null);
    setTestingVoice(false);
    notifyBargeIn();
  }, [notifyBargeIn]);

  // Spacebar manual barge-in fallback while AEON is SPEAKING
  useEffect(() => {
    if (assistantState !== 'SPEAKING' || !isSessionUnlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleBargeIn();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [assistantState, isSessionUnlocked, handleBargeIn]);

  const startLiveVoiceSession = useCallback(
    async (options?: { initialWakePrompt?: string; seedUserCaption?: string }) => {
      if (!isSessionUnlockedRef.current) return;

      wakeWordRef.current?.setPaused(true);
      lastVoiceTurnSpeakerRef.current = null;
      liveUserFullTurnRef.current = '';
      liveAgentFullTurnRef.current = '';
      liveUserLastSegIdxRef.current = 0;
      liveAgentLastSegIdxRef.current = 0;
      sessionLastTopicRef.current = options?.seedUserCaption?.trim() || '';
      setLiveUserFullPreview(options?.seedUserCaption || '');
      setLiveAgentFullPreview('');
      setLiveUserLine(options?.seedUserCaption || '');
      setLiveAgentLine('');
      try {
        await liveVoiceRef.current?.connect(
          roomId,
          settingsRef.current.voiceName,
          settingsRef.current.micDeviceId || undefined,
          {
            tone: settingsRef.current.conversationTone || 'adaptive',
            pedestalMode: pedestalModeRef.current,
            initialWakePrompt: options?.initialWakePrompt,
          }
        );
      } catch (err) {
        setVoiceStatus('error');
        setVoiceStatusText(
          err instanceof Error ? err.message : 'Unable to start Live Voice right now.'
        );
      }
    },
    [roomId]
  );

  const handleStartTalking = useCallback(
    async (whisperPrompt?: string) => {
      if (!isSessionUnlockedRef.current) return;
      setActiveAeonTab('voice');
      setVoicePaused(false);
      setVoiceMuted(false);
      liveVoiceRef.current?.setMuted(false);
      liveVoiceRef.current?.setPaused(false);
      void acquireScreenWakeLock();

      setIncomingRipple({
        id: `aeon-start-${Date.now()}`,
        x: 0,
        y: 2.55,
        z: 0,
        colorHex: '#A855F7',
        intensity: 1.05,
        senderHandle: 'AEON',
        createdAt: Date.now(),
      });

      const trimmed = whisperPrompt?.trim();
      if (trimmed) {
        setAwaitingVoiceReply(true);
      }
      await startLiveVoiceSession(
        trimmed
          ? {
              initialWakePrompt: trimmed,
              seedUserCaption: trimmed,
            }
          : undefined
      );
    },
    [startLiveVoiceSession]
  );

  const handleEndVoice = useCallback(() => {
    if (thinkingPauseTimerRef.current !== null) {
      window.clearTimeout(thinkingPauseTimerRef.current);
      thinkingPauseTimerRef.current = null;
    }
    setAwaitingVoiceReply(false);
    const capturedTopic =
      liveUserFullTurnRef.current.trim() ||
      sessionLastTopicRef.current.trim() ||
      liveAgentFullTurnRef.current.trim();
    flushAllVoiceTurnsToHistory();
    setVoicePaused(false);
    setVoiceMuted(false);
    liveVoiceRef.current?.setPaused(false);
    liveVoiceRef.current?.setMuted(false);
    liveVoiceRef.current?.disconnect();
    void releaseScreenWakeLock();
    lastVoiceTurnSpeakerRef.current = null;
    sessionLastTopicRef.current = '';
    setLiveUserLine('');
    setLiveAgentLine('');

    if (capturedTopic && !incognitoModeRef.current) {
      const memoryLabel = summarizeSessionForMemory(capturedTopic);
      triggerMemoryAbsorbedPayoff(memoryLabel);
    }
  }, [flushAllVoiceTurnsToHistory, triggerMemoryAbsorbedPayoff]);

  const handleToggleVoice = async () => {
    if (!isSessionUnlockedRef.current) return;
    if (
      voiceStatus === 'listening' ||
      voiceStatus === 'speaking' ||
      voiceStatus === 'connecting'
    ) {
      handleEndVoice();
      return;
    }
    await handleStartTalking();
  };

  // Handle "AEON" Always-On Wake Word Detection -> Ripple + Immediate Live or Air-Gapped Local Voice Response
  const handleAeonWakeDetected = useCallback(
    (payload: WakeWordTriggerPayload) => {
      if (!isSessionUnlockedRef.current) return;
      const curStatus = voiceStatusRef.current;
      if (curStatus === 'listening' || curStatus === 'speaking' || curStatus === 'connecting') {
        return;
      }

      // Visual energy pulse on the 3D hologram core
      setIncomingRipple({
        id: `aeon-wake-${Date.now()}`,
        x: 0,
        y: 2.55,
        z: 0,
        colorHex: '#22D3EE',
        intensity: 1.15,
        senderHandle: 'AEON',
        createdAt: Date.now(),
      });

      const trailing = payload.trailingCommand.trim();
      const initialWakePrompt = trailing
        ? trailing
        : 'The user just woke you up by saying "AEON". Speak back right now in one short, lively, natural sentence confirming you are awake and ready to start the conversation.';

      showToast(
        trailing ? `AEON heard: "${trailing}"` : 'AEON is awake — speaking back now...'
      );

      void startLiveVoiceSession({
        initialWakePrompt,
        seedUserCaption: payload.rawTranscript || 'AEON',
      });
    },
    [showToast, startLiveVoiceSession]
  );

  // Always-On Wake-Word Service Lifecycle ("AEON")
  useEffect(() => {
    const svc = new AlwaysOnWakeWordService({
      onStatusChange: (status) => {
        setWakeWordStatus(status);
      },
      onWake: (payload) => {
        handleAeonWakeDetected(payload);
      },
    });
    wakeWordRef.current = svc;
    return () => {
      svc.dispose();
      wakeWordRef.current = null;
    };
  }, [handleAeonWakeDetected]);

  // Sync Always-On Hearing enabled & pause states (pauses during Live Voice or TTS to prevent echo)
  useEffect(() => {
    const svc = wakeWordRef.current;
    if (!svc) return;

    const shouldEnable = Boolean(isSessionUnlocked && settings.alwaysOnHearing);
    const shouldPause =
      voiceStatus === 'connecting' ||
      voiceStatus === 'listening' ||
      voiceStatus === 'speaking' ||
      speakingMessageId !== null ||
      testingVoice ||
      introActive;

    svc.setPaused(shouldPause);
    svc.setEnabled(shouldEnable);
  }, [
    isSessionUnlocked,
    settings.alwaysOnHearing,
    voiceStatus,
    speakingMessageId,
    testingVoice,
    introActive,
  ]);

  // Gesture-safe auto-arming: if browser blocked auto-start prior to first tap, arm silently on first interaction
  useEffect(() => {
    if (!isSessionUnlocked || !settings.alwaysOnHearing) return;
    if (wakeWordStatus !== 'needs_gesture' && wakeWordStatus !== 'permission_denied') return;

    const arm = () => {
      void liveVoiceRef.current?.unlockOutputAudio();
      wakeWordRef.current?.armFromUserGesture();
    };
    window.addEventListener('pointerdown', arm, { once: true, passive: true });
    window.addEventListener('keydown', arm, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, [isSessionUnlocked, settings.alwaysOnHearing, wakeWordStatus]);

  const handleToggleAlwaysOnHearing = useCallback(() => {
    void liveVoiceRef.current?.unlockOutputAudio();

    if (!AlwaysOnWakeWordService.isSupported()) {
      showToast('Always-on "AEON" wake word requires Chrome, Edge, or Safari — use Talk anytime.');
      return;
    }

    if (
      settingsRef.current.alwaysOnHearing &&
      (wakeWordStatus === 'needs_gesture' || wakeWordStatus === 'permission_denied')
    ) {
      wakeWordRef.current?.armFromUserGesture();
      showToast('Always-On Hearing armed — say "AEON" anytime to talk');
      return;
    }

    const next = !settingsRef.current.alwaysOnHearing;
    updateSettings({ alwaysOnHearing: next });
    if (next) {
      window.setTimeout(() => wakeWordRef.current?.armFromUserGesture(), 40);
      showToast('Always-On Hearing active — say "AEON" anytime to start talking');
    } else {
      showToast('Always-On Hearing paused — tap Talk anytime');
    }
  }, [showToast, updateSettings, wakeWordStatus]);

  const handleMicDroppedOnAvatar = useCallback(() => {
    if (!isSessionUnlockedRef.current) return;
    setIncomingRipple({
      id: `mic-snap-${Date.now()}`,
      x: 0,
      y: 2.55,
      z: 0,
      colorHex: '#22D3EE',
      intensity: 1,
      senderHandle: settingsRef.current.userHandle || 'Explorer',
      createdAt: Date.now(),
    });
    setChatOverlayOpen(true);
  }, []);

  const handleToggleMute = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    liveVoiceRef.current?.setMuted(next);
  };

  const handleToggleVoicePause = useCallback(() => {
    setVoicePaused((prev) => {
      const next = !prev;
      liveVoiceRef.current?.setPaused(next);
      avatarStateRef.current = next ? 'idle' : 'listening';
      showToast(next ? 'Voice session paused' : 'Listening resumed');
      return next;
    });
  }, [showToast]);

  const handleToggleIncognito = useCallback(() => {
    setIncognitoMode((prev) => {
      const next = !prev;
      incognitoModeRef.current = next;
      showToast(
        next
          ? 'Incognito active — chats & memories paused from cloud'
          : 'Incognito off — cloud memory sync resumed'
      );
      return next;
    });
  }, [showToast]);

  const handleKeyboardHandoff = useCallback(() => {
    setChatOverlayOpen(true);
  }, []);

  const handleToggleLiveTranscript = useCallback(() => {
    const voiceActive = voiceStatus === 'listening' || voiceStatus === 'speaking';
    setLiveTranscriptEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('hello-eon:live-transcript', String(next));
      } catch {
        // ignore storage restrictions
      }
      showToast(
        next
          ? voiceActive
            ? 'Live captions on'
            : 'Live captions enabled'
          : 'Live captions hidden'
      );
      return next;
    });
  }, [voiceStatus, showToast]);

  // Client-side cache for synthesized TTS clips + quota-aware fallback tracker
  const ttsAudioCacheRef = useRef<Map<string, string>>(new Map());
  const ttsQuotaFallbackRef = useRef(false);
  const ttsQuotaNotifiedRef = useRef(false);

  // Synthesize EON speech via /api/tts (with cache & automatic browser-voice fallback on 429 quota exhaustion)
  const synthesizeAndPlaySpeech = useCallback(
    async (
      text: string,
      voiceOverride?: EonVoiceName,
      messageId?: string,
      options?: { silentError?: boolean }
    ) => {
      if (!isSessionUnlockedRef.current) return;
      avatarSentimentRef.current = detectAvatarSentiment(text, 'speaking');
      const voiceName = voiceOverride || settingsRef.current.voiceName;
      const cacheKey = `${voiceName}::${text.trim().toLowerCase()}`;

      const tryBrowserFallback = async (notifyQuota: boolean) => {
        const startedFallback = await liveVoiceRef.current?.speakWithBrowserSpeech(text);
        if (!startedFallback) {
          setSpeakingMessageId(null);
          setTestingVoice(false);
        }
        if (notifyQuota && !options?.silentError && !ttsQuotaNotifiedRef.current) {
          ttsQuotaNotifiedRef.current = true;
          showToast(
            'Gemini TTS daily quota reached — switched EON to browser voice. Add a billing-enabled API key in Settings > Secrets for higher quota.'
          );
        }
        return Boolean(startedFallback);
      };

      try {
        // Unlock Web Audio output synchronously inside user gesture before awaiting network TTS
        void liveVoiceRef.current?.unlockOutputAudio();
        if (messageId) setSpeakingMessageId(messageId);
        else setTestingVoice(true);

        const cachedBase64 = ttsAudioCacheRef.current.get(cacheKey);
        if (cachedBase64) {
          const started = await liveVoiceRef.current?.playTtsWav(cachedBase64);
          if (!started) {
            setSpeakingMessageId(null);
            setTestingVoice(false);
          }
          return;
        }

        // If free-tier daily quota was already exhausted this session, go straight to browser speech
        if (ttsQuotaFallbackRef.current) {
          await tryBrowserFallback(false);
          return;
        }

        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceName }),
        });
        const data = (await resp.json()) as {
          audioBase64?: string;
          code?: string;
          error?: string;
        };

        if (resp.status === 429 || data.code === 'QUOTA_EXHAUSTED') {
          ttsQuotaFallbackRef.current = true;
          await tryBrowserFallback(true);
          return;
        }

        if (!resp.ok || !data.audioBase64) {
          const startedFallback = await tryBrowserFallback(false);
          if (!startedFallback && !options?.silentError) {
            showToast(data.error || 'Voice synthesis temporarily unavailable.');
          }
          return;
        }

        ttsAudioCacheRef.current.set(cacheKey, data.audioBase64);
        const started = await liveVoiceRef.current?.playTtsWav(data.audioBase64);
        if (!started) {
          setSpeakingMessageId(null);
          setTestingVoice(false);
        }
      } catch (err) {
        const startedFallback = await tryBrowserFallback(false);
        if (!startedFallback) {
          setSpeakingMessageId(null);
          setTestingVoice(false);
          if (!options?.silentError) {
            showToast(err instanceof Error ? err.message : 'Unable to synthesize EON voice.');
          }
        }
      }
    },
    [showToast]
  );

  // Pointer click on open space in 3D cosmos -> local ripple + WebSocket room broadcast
  const handleSpawnRipple = useCallback(
    (coords: { x: number; y: number; z: number; colorHex: string }) => {
      if (!isSessionUnlockedRef.current) return;
      const ripple: ParticleRipple = {
        id: `rip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        x: coords.x,
        y: coords.y,
        z: coords.z,
        colorHex: coords.colorHex,
        intensity: 1.0,
        senderHandle: settingsRef.current.userHandle || 'Explorer',
        createdAt: Date.now(),
      };
      roomSocketRef.current?.emitRipple(ripple);
    },
    []
  );

  const handleLocalCursorMove = useCallback((coords: { x: number; y: number; z: number }) => {
    if (!isSessionUnlockedRef.current) return;
    roomSocketRef.current?.emitCursor(coords.x, coords.y, coords.z);
  }, []);

  // Awakening Intro callbacks & handlers
  const handleIntroProgress = useCallback((progress: number, phaseLabel: string) => {
    setIntroProgress(progress);
    setIntroPhaseLabel(phaseLabel);
  }, []);

  const handleIntroGreetingCue = useCallback(() => {
    if (!isSessionUnlockedRef.current || introGreetingSpokenRef.current || musicAutoplayBlockedRef.current) return;
    introGreetingSpokenRef.current = true;
    const greetingText = resolveWelcomeGreetingMessage(
      settingsRef.current.welcomeGreetingStyle,
      settingsRef.current.userHandle
    );
    void synthesizeAndPlaySpeech(
      greetingText,
      settingsRef.current.voiceName,
      undefined,
      { silentError: true }
    );
  }, [synthesizeAndPlaySpeech]);

  const handleIntroComplete = useCallback(() => {
    setIntroActive(false);
    musicCtrlRef.current?.transitionIntroToEnvironment(
      settingsRef.current.ambientTrack,
      settingsRef.current.musicEnabled
    );
  }, []);

  const handleSkipIntro = useCallback(() => {
    setSkipIntroNonce((n) => n + 1);
    setIntroActive(false);
    musicCtrlRef.current?.transitionIntroToEnvironment(
      settingsRef.current.ambientTrack,
      settingsRef.current.musicEnabled
    );
  }, []);

  const handleReplayIntro = useCallback(() => {
    setSecretVisualDrawerOpen(false);
    setSelectedNode(null);
    setChatOpen(false);
    setIntroProgress(0);
    setIntroPhaseLabel('Neural Particle Convergence');
    introGreetingSpokenRef.current = false;
    setIntroActive(true);
    setReplayIntroNonce((n) => n + 1);
    void musicCtrlRef.current?.startIntroTheme();
  }, []);

  const handleUnlockAudio = useCallback(async () => {
    const [unlocked] = await Promise.all([
      musicCtrlRef.current?.unlockAudio(),
      liveVoiceRef.current?.unlockOutputAudio(),
    ]);
    if (unlocked && introActiveRef.current && !introGreetingSpokenRef.current) {
      introGreetingSpokenRef.current = true;
      const greetingText = resolveWelcomeGreetingMessage(
        settingsRef.current.welcomeGreetingStyle,
        settingsRef.current.userHandle
      );
      void synthesizeAndPlaySpeech(
        greetingText,
        settingsRef.current.voiceName
      );
    }
  }, [synthesizeAndPlaySpeech]);

  const handleTriggerCosmicEvent = useCallback(
    (type?: CosmicEventType) => {
      const label = cameraActionRef.current?.triggerCosmicEvent(type);
      if (label) {
        showToast(`Cosmic Event: ${label}`);
      }
    },
    [showToast]
  );

  const persistChatMessageIfSynced = useCallback(
    async (threadId: string | null, message: ChatMessage, titleHint?: string) => {
      if (!threadId || incognitoModeRef.current) return;
      const fbUser = firebaseUserRef.current;
      if (!fbUser || !fbUser.emailVerified) {
        return;
      }
      try {
        if (profileReadyPromiseRef.current) {
          await profileReadyPromiseRef.current;
        }
        await persistChatMessageToCloud(fbUser, {
          threadId,
          message,
          titleHint,
        });
      } catch {
        // Structured error already logged by handleFirestoreError
      }
    },
    []
  );

  const handleNewChatThread = useCallback(() => {
    activeChatThreadIdRef.current = null;
    setActiveChatThreadId(null);
    setChatMessagesLoading(false);
    setMessages([createWelcomeMessage()]);
    const fbUser = firebaseUserRef.current;
    if (fbUser) {
      try {
        window.localStorage.removeItem(`${ACTIVE_CHAT_THREAD_STORAGE_PREFIX}${fbUser.uid}`);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const handleSelectChatThread = useCallback(
    (threadId: string) => {
      if (threadId === activeChatThreadIdRef.current) return;
      activeChatThreadIdRef.current = threadId;
      setActiveChatThreadId(threadId);
      const matched = chatThreads.find((t) => t.id === threadId);
      if (matched) {
        setChatMode(matched.lastMode);
      }
    },
    [chatThreads]
  );

  const handleRenameChatThread = useCallback(
    async (threadId: string, nextTitle: string) => {
      const cleaned = nextTitle.trim().slice(0, 80);
      if (!cleaned) return;
      setChatThreads((prev) =>
        prev.map((t) =>
          t.id === threadId ? { ...t, title: cleaned, updatedAt: new Date().toISOString() } : t
        )
      );
      const fbUser = firebaseUserRef.current;
      if (fbUser && fbUser.emailVerified) {
        try {
          await renameChatThreadInCloud(fbUser, threadId, cleaned);
        } catch {
          showToast('Renamed locally; cloud sync rename failed.');
          return;
        }
      }
      showToast('Conversation renamed');
    },
    [showToast]
  );

  const handleDeleteChatThread = useCallback(
    async (threadId: string) => {
      const remaining = chatThreads.filter((t) => t.id !== threadId);
      setChatThreads(remaining);
      if (activeChatThreadIdRef.current === threadId) {
        if (remaining.length > 0) {
          activeChatThreadIdRef.current = remaining[0].id;
          setActiveChatThreadId(remaining[0].id);
        } else {
          activeChatThreadIdRef.current = null;
          setActiveChatThreadId(null);
          setMessages([createWelcomeMessage()]);
          const fbUser = firebaseUserRef.current;
          if (fbUser) {
            try {
              window.localStorage.removeItem(`${ACTIVE_CHAT_THREAD_STORAGE_PREFIX}${fbUser.uid}`);
            } catch {
              // ignore
            }
          }
        }
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser && fbUser.emailVerified) {
        try {
          await deleteChatThreadFromCloud(fbUser, threadId);
        } catch {
          showToast('Deleted locally; cloud delete failed.');
          return;
        }
      }
      showToast('Conversation deleted');
    },
    [chatThreads, showToast]
  );

  // Send message to Multi-Turn Chat, Quick Command Bar, or Pulse Format
  const sendChatRequest = async (text: string, modeOverride?: ChatMode) => {
    if (!isSessionUnlockedRef.current) return;
    const effectiveMode = modeOverride || chatMode;
    const nowMs = Date.now();
    const userMsg: ChatMessage = {
      id: `u-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text,
      mode: effectiveMode,
      timestamp: new Date(nowMs).toISOString(),
      sequence: nowMs,
    };

    const fbUser = firebaseUserRef.current;
    let targetThreadId = activeChatThreadIdRef.current;
    if (fbUser && fbUser.emailVerified && !targetThreadId) {
      targetThreadId = createChatThreadId();
      skipNextThreadLoaderRef.current = true;
      hasAutoSelectedInitialThreadRef.current = true;
      activeChatThreadIdRef.current = targetThreadId;
      setActiveChatThreadId(targetThreadId);
    }

    const baseHistory = messagesRef.current.filter((m) => m.id !== 'welcome-1');
    const nextHistory = [...baseHistory, userMsg];
    setMessages(nextHistory);

    if (modeOverride === 'fast') setFastBusy(true);
    else setChatBusy(true);

    const userPersistPromise = persistChatMessageIfSynced(targetThreadId, userMsg, text);

    try {
      if (effectiveMode === 'pulse_format') {
        const resp = await fetch('/api/pulse-format', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        const data = (await resp.json()) as {
          result?: PulseFormatResult;
          latencyMs?: number;
          error?: string;
        };
        if (!resp.ok || !data.result) {
          throw new Error(
            data.error || 'Pulse Format requires an active AI connection. Please try again.'
          );
        }

        const pf = data.result;
        const replySeq = Math.max(Date.now(), nowMs + 1);
        const pfReplyMsg: ChatMessage = {
          id: `a-pf-${replySeq}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: pf.formattedText,
          mode: 'pulse_format',
          timestamp: new Date(replySeq).toISOString(),
          sequence: replySeq,
          latencyMs: data.latencyMs,
          pulseFormat: pf,
          actions: [{ type: 'pulse_format', summary: pf.summary }],
        };
        localPulseFormatsRef.current.set(pfReplyMsg.id, pf);
        setMessages((prev) => [...prev, pfReplyMsg]);
        await userPersistPromise;
        void persistChatMessageIfSynced(targetThreadId, pfReplyMsg);
        showToast(
          `Pulse Format: ${pf.stats.totalFixes} fix${pf.stats.totalFixes === 1 ? '' : 'es'} · 0 words changed`
        );
        return;
      }

      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          mode: effectiveMode,
          tone: settingsRef.current.conversationTone || 'adaptive',
          smartRoom: smartRoomRef.current,
          activePreset: activePresetRef.current,
          preferences: preferencesRef.current,
          routines: routinesRef.current,
        }),
      });
      const data = (await resp.json()) as {
        text?: string;
        toolCalls?: Array<{ id?: string; name: string; args: Record<string, unknown> }>;
        pulseFormat?: PulseFormatResult;
        latencyMs?: number;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'AEON request failed.');

      const executedLogs = data.toolCalls?.length ? applyAiToolCalls(data.toolCalls) : [];
      const replySeq = Math.max(Date.now(), nowMs + 1);
      const replyMsg: ChatMessage = {
        id: `a-${replySeq}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: data.pulseFormat?.formattedText || data.text || 'Done. Your space is updated.',
        mode: data.pulseFormat ? 'pulse_format' : effectiveMode,
        timestamp: new Date(replySeq).toISOString(),
        sequence: replySeq,
        latencyMs: data.latencyMs,
        actions: executedLogs,
        pulseFormat: data.pulseFormat,
      };
      if (data.pulseFormat) {
        localPulseFormatsRef.current.set(replyMsg.id, data.pulseFormat);
      }
      setMessages((prev) => [...prev, replyMsg]);
      await userPersistPromise;
      void persistChatMessageIfSynced(targetThreadId, replyMsg);
      if (modeOverride === 'fast') {
        showToast(replyMsg.text.slice(0, 96));
      }
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Something went wrong.';
      const errSeq = Math.max(Date.now(), nowMs + 1);
      const errMsg: ChatMessage = {
        id: `err-${errSeq}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: errText,
        mode: effectiveMode,
        timestamp: new Date(errSeq).toISOString(),
        sequence: errSeq,
      };
      setMessages((prev) => [...prev, errMsg]);
      await userPersistPromise;
      void persistChatMessageIfSynced(targetThreadId, errMsg);
      showToast(errText);
    } finally {
      setFastBusy(false);
      setChatBusy(false);
    }
  };

  const handleUploadGlb = async (filesInput: FileList | File[]) => {
    const fileList = Array.from(filesInput);
    const primaryFile = fileList.find((f) => /\.(glb|gltf)$/i.test(f.name));
    if (!primaryFile) {
      const errMsg = 'Please select a .glb or .gltf 3D model file.';
      setGlbError(errMsg);
      showToast(errMsg);
      return;
    }

    setGlbError(null);
    try {
      window.localStorage.removeItem(CUSTOM_GLB_URL_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    const isBinaryGlb = /\.glb$/i.test(primaryFile.name);
    if (isBinaryGlb) {
      const meta = await inspectGlbRigMetadata(primaryFile);
      if (meta.morphCount < 52 || !meta.hasSkin) {
        setIsAutoRiggingGlb(true);
        showToast('Auto-rigging 52 ARKit blendshapes & Head/Neck skeleton…');
        try {
          const rawBytes = await primaryFile.arrayBuffer();
          const resp = await fetch('/api/models/auto-rig', {
            method: 'POST',
            headers: {
              'Content-Type': 'model/gltf-binary',
            },
            body: rawBytes,
          });
          if (resp.ok) {
            const riggedBlob = await resp.blob();
            const riggedUrl = URL.createObjectURL(riggedBlob);
            const wasAutoRigged = resp.headers.get('X-AEON-Auto-Rigged') === 'true';
            const baseName = primaryFile.name.replace(/\.glb$/i, '');
            const downloadName = `${baseName}-arkit52.glb`;
            setCustomAvatarAsset({
              url: riggedUrl,
              name: primaryFile.name,
              source: 'file',
              autoRigged: wasAutoRigged,
              downloadName,
            });
            showToast(
              wasAutoRigged
                ? 'Auto-rigged with 52 ARKit blendshapes — ready to preview or download.'
                : `Loaded 3D avatar: ${primaryFile.name}`
            );
            return;
          }
        } catch {
          // Fall through cleanly to direct preview if server auto-rig is unavailable
        } finally {
          setIsAutoRiggingGlb(false);
        }
      }
    }

    const primaryUrl = URL.createObjectURL(primaryFile);
    const resourceMap: Record<string, string> = {};
    for (const file of fileList) {
      if (file === primaryFile) continue;
      const blobUrl = URL.createObjectURL(file);
      resourceMap[file.name] = blobUrl;
      const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
      if (relPath) {
        resourceMap[relPath] = blobUrl;
      }
    }

    setCustomAvatarAsset({
      url: primaryUrl,
      name: primaryFile.name,
      source: 'file',
      resourceMap: Object.keys(resourceMap).length > 0 ? resourceMap : undefined,
    });
    showToast(`Loading 3D avatar: ${primaryFile.name}`);
  };

  const handleDownloadRiggedGlb = useCallback(() => {
    if (!customAvatarAsset || !customAvatarAsset.autoRigged) return;
    const link = document.createElement('a');
    link.href = customAvatarAsset.url;
    link.download =
      customAvatarAsset.downloadName ||
      customAvatarAsset.name.replace(/\.glb$/i, '-arkit52.glb');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloading ${link.download}`);
  }, [customAvatarAsset, showToast]);

  const handleDebugVisemePulse = useCallback((viseme: AvatarDebugVisemeId) => {
    if (visemePulseTimerRef.current) {
      window.clearTimeout(visemePulseTimerRef.current);
    }
    setActiveDebugViseme(viseme);
    liveVoiceRef.current?.playVisemeCue(viseme);
    visemePulseTimerRef.current = window.setTimeout(() => {
      setActiveDebugViseme(null);
      visemePulseTimerRef.current = null;
    }, 440);
  }, []);

  const handleTestFullSpeechPhrase = useCallback(async () => {
    if (testPhraseBusy) return;
    if (visemePulseTimerRef.current) {
      window.clearTimeout(visemePulseTimerRef.current);
      visemePulseTimerRef.current = null;
    }
    setTestPhraseBusy(true);
    try {
      const client = liveVoiceRef.current;
      if (client) {
        await client.playTestSpeechPhrase((stepViseme) => {
          setActiveDebugViseme(stepViseme);
        });
      }
    } finally {
      setActiveDebugViseme(null);
      setTestPhraseBusy(false);
    }
  }, [testPhraseBusy]);

  const handleTriggerBlink = useCallback(() => {
    setTriggerBlinkNonce((n) => n + 1);
  }, []);

  const handleLoadGlbUrl = (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!isValidGlbAvatarUrl(trimmed)) {
      const errMsg = 'Enter a valid .glb or .gltf URL (e.g. /models/aeon-avatar.glb).';
      setGlbError(errMsg);
      showToast(errMsg);
      return;
    }

    setGlbError(null);
    const name = extractAvatarLabelFromUrl(trimmed);
    try {
      window.localStorage.setItem(CUSTOM_GLB_URL_STORAGE_KEY, trimmed);
    } catch {
      // ignore storage quota errors
    }
    setCustomAvatarAsset({
      url: trimmed,
      name,
      source: 'url',
    });
    showToast(`Loading 3D avatar: ${name}`);
  };

  const handleResetGlb = () => {
    setGlbError(null);
    try {
      window.localStorage.removeItem(CUSTOM_GLB_URL_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setCustomAvatarAsset(null);
    showToast('Restored default AEON avatar');
  };

  const handleOpenOrbFeature = (target: NonNullable<SpatialNode['actionTarget']>) => {
    if (!isSessionUnlockedRef.current) return;
    setSelectedNode(null);
    if (target === 'pulse_format') {
      handleSelectVisualMode('ai_intelligence', true);
      setChatMode('pulse_format');
      handleSelectTopNav('chat');
    } else if (target === 'chat') {
      handleSelectTopNav('chat');
    } else if (target === 'sheets' || target === 'tasks' || target === 'calendar') {
      handleSelectVisualMode('financial', true);
      setPlannerTab(target);
      handleSelectTopNav('sheets');
    } else if (target === 'voice') {
      handleSelectVisualMode('cosmic', true);
      void handleToggleVoice();
    } else if (target === 'radar' || target === 'explore') {
      handleSelectVisualMode('scientific', true);
      handleSelectTopNav('explore');
    } else if (target === 'room') {
      handleSelectVisualMode('architectural', true);
      handleSelectTopNav('room');
    } else if (target === 'brain') {
      handleSelectVisualMode('ai_intelligence', true);
      handleSelectTopNav('brain');
    } else if (target === 'sound') {
      setSecretVisualDrawerOpen(true);
    }
  };

  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isVoiceSessionActive = voiceStatus === 'connecting' || isVoiceLive;
  const isEonSpeaking =
    voiceStatus === 'speaking' || speakingMessageId !== null || testingVoice;

  // Screen Wake Lock: automatically keep screen awake while Live Voice session is active
  useEffect(() => {
    if (!isVoiceSessionActive) {
      void releaseScreenWakeLock();
      return;
    }
    void acquireScreenWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquireScreenWakeLock();
      } else {
        void releaseScreenWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void releaseScreenWakeLock();
    };
  }, [isVoiceSessionActive]);

  type TopNavKey = Exclude<AuthRedirectTarget, 'sound'>;
  type AeonTabKey = 'voice' | 'connectors' | 'services';
  const AEON_TAB_ORDER: AeonTabKey[] = ['voice', 'connectors', 'services'];
  const activeTopNav: TopNavKey =
    activeAeonTab === 'connectors'
      ? connectorSubView === 'gmail'
        ? 'gmail'
        : connectorSubView === 'planner'
          ? 'sheets'
          : 'room'
      : activeAeonTab === 'services'
        ? serviceSubView === 'search'
          ? 'explore'
          : serviceSubView === 'memory'
            ? 'brain'
            : 'chat'
        : 'assistant';

  const activeStudioIndex = Math.max(0, AEON_TAB_ORDER.indexOf(activeAeonTab));
  activeStudioIndexRef.current = activeStudioIndex;

  const aeonTabItems: Array<{ id: AeonTabKey; label: string }> = [
    { id: 'voice', label: 'Live Voice' },
    { id: 'connectors', label: 'Connectors' },
    { id: 'services', label: 'Services' },
  ];

  const applyAeonTab = useCallback((tab: AeonTabKey) => {
    setAuthRouteMode(null);
    setChatOverlayOpen(false);
    setAccountMenuOpen(false);
    setSelectedNode(null);
    setActiveAeonTab(tab);
    setGmailOpen(false);
    setPlannerOpen(false);
    setChatOpen(false);
    setRoomOpen(false);
    setRadarOpen(false);
    setBrainOpen(false);
    pushAppRoute(tab === 'voice' ? 'assistant' : tab === 'connectors' ? 'room' : 'chat');
  }, []);

  const handleSelectAeonTab = useCallback(
    (tab: AeonTabKey) => {
      if (!isSessionUnlockedRef.current) return;
      lastSwipeCommittedIndexRef.current = null;
      if (tab === 'connectors') {
        setConnectorSubView('overview');
      } else if (tab === 'services') {
        setServiceSubView('overview');
      }
      applyAeonTab(tab);
    },
    [applyAeonTab]
  );

  const applyStudioNavState = useCallback((key: TopNavKey) => {
    setAuthRouteMode(null);
    setChatOverlayOpen(false);
    setAccountMenuOpen(false);
    setSelectedNode(null);
    if (key === 'gmail') {
      setActiveAeonTab('connectors');
      setConnectorSubView('gmail');
    } else if (key === 'sheets') {
      setActiveAeonTab('connectors');
      setConnectorSubView('planner');
      setPlannerTab('sheets');
    } else if (key === 'room') {
      setActiveAeonTab('connectors');
      setConnectorSubView('room');
    } else if (key === 'chat') {
      setActiveAeonTab('services');
      setServiceSubView('chat');
    } else if (key === 'explore') {
      setActiveAeonTab('services');
      setServiceSubView('search');
    } else if (key === 'brain') {
      setActiveAeonTab('services');
      setServiceSubView('memory');
    } else {
      setActiveAeonTab('voice');
    }
    pushAppRoute(key);
  }, []);

  const handleSelectTopNav = useCallback(
    (key: TopNavKey) => {
      if (!isSessionUnlockedRef.current) return;
      lastSwipeCommittedIndexRef.current = null;
      applyStudioNavState(key);
    },
    [applyStudioNavState]
  );

  // Secret triple-click on AEON header logo toggles hidden Visual & Debug Controls
  const handleAppTitleClick = useCallback(() => {
    const now = Date.now();
    const recent = [...titleClickTimestampsRef.current.filter((t) => now - t < 650), now];
    titleClickTimestampsRef.current = recent;
    if (recent.length >= 3) {
      titleClickTimestampsRef.current = [];
      setSecretVisualDrawerOpen((open) => !open);
      return;
    }
    handleSelectAeonTab('voice');
    cameraActionRef.current?.resetCamera();
  }, [handleSelectAeonTab]);

  // Progressive disclosure (auto-dim active bottom pill to 0.35 on Live Voice stage while speaking/listening)
  const [stageIdleDimmed, setStageIdleDimmed] = useState(false);
  const stageIdleTimerRef = useRef<number | null>(null);
  const stageChromeHoverRef = useRef(false);

  const canAutoDimStage =
    isSessionUnlocked &&
    activeAeonTab === 'voice' &&
    isVoiceSessionActive &&
    !authRouteMode &&
    !accountMenuOpen &&
    !secretVisualDrawerOpen &&
    !settingsOpen &&
    !skillsOpen &&
    !dataHistoryOpen &&
    !chatOverlayOpen &&
    !floatingContextOpen &&
    !selectedNode;

  const scheduleStageIdleDim = useCallback(
    (delayMs?: number) => {
      if (stageIdleTimerRef.current) {
        window.clearTimeout(stageIdleTimerRef.current);
        stageIdleTimerRef.current = null;
      }
      if (!canAutoDimStage || stageChromeHoverRef.current) {
        setStageIdleDimmed(false);
        return;
      }
      const timeout = delayMs ?? (isVoiceLive || isEonSpeaking ? 1800 : 4200);
      stageIdleTimerRef.current = window.setTimeout(() => {
        if (!stageChromeHoverRef.current) {
          setStageIdleDimmed(true);
        }
      }, timeout);
    },
    [canAutoDimStage, isEonSpeaking, isVoiceLive]
  );

  const wakeStageChrome = useCallback(() => {
    setStageIdleDimmed(false);
    scheduleStageIdleDim(2800);
  }, [scheduleStageIdleDim]);

  const handleStageChromeHoverStart = useCallback(() => {
    stageChromeHoverRef.current = true;
    if (stageIdleTimerRef.current) {
      window.clearTimeout(stageIdleTimerRef.current);
      stageIdleTimerRef.current = null;
    }
    setStageIdleDimmed(false);
  }, []);

  const handleStageChromeHoverEnd = useCallback(() => {
    stageChromeHoverRef.current = false;
    scheduleStageIdleDim();
  }, [scheduleStageIdleDim]);

  useEffect(() => {
    if (!canAutoDimStage) {
      if (stageIdleTimerRef.current) {
        window.clearTimeout(stageIdleTimerRef.current);
        stageIdleTimerRef.current = null;
      }
      setStageIdleDimmed(false);
      return;
    }
    scheduleStageIdleDim();
    return () => {
      if (stageIdleTimerRef.current) {
        window.clearTimeout(stageIdleTimerRef.current);
        stageIdleTimerRef.current = null;
      }
    };
  }, [canAutoDimStage, scheduleStageIdleDim]);

  const stageChromeDimmed = canAutoDimStage && stageIdleDimmed;

  // Measure sticky header height for locked viewport math (calc(100dvh - headerHeight))
  useEffect(() => {
    if (!isSessionUnlocked) {
      setHeaderHeight(0);
      return;
    }
    const headerEl = headerRef.current;
    if (!headerEl) return;
    const measure = () => {
      const nextH = Math.round(headerEl.getBoundingClientRect().height);
      if (nextH > 0) setHeaderHeight(nextH);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(headerEl);
    return () => ro.disconnect();
  }, [isSessionUnlocked]);

  // Helper to position the GPU-composited sliding tab indicator under the active tab
  const positionTabIndicator = useCallback((key: AeonTabKey, animate: boolean) => {
    const indicator = tabIndicatorRef.current;
    const btn = tabButtonRefs.current[key];
    if (!indicator || !btn) return;
    const inset = 12;
    const width = Math.max(18, btn.offsetWidth - inset * 2);
    const left = btn.offsetLeft + inset;
    if (!animate) {
      indicator.style.transition = 'none';
    } else {
      indicator.style.transition = '';
    }
    indicator.style.opacity = '1';
    indicator.style.transform = `translate3d(${left}px, 0, 0) scaleX(${width})`;
    if (!animate) {
      void indicator.offsetWidth;
      indicator.style.transition = '';
    }
  }, []);

  // Glide sliding indicator & auto-center active tab in horizontal strip on mobile/narrow viewports
  useEffect(() => {
    if (!isSessionUnlocked) return;
    positionTabIndicator(activeAeonTab, true);

    const nav = tabNavRef.current;
    const btn = tabButtonRefs.current[activeAeonTab];
    if (nav && btn && nav.scrollWidth > nav.clientWidth + 2) {
      const targetScrollLeft = btn.offsetLeft - nav.clientWidth / 2 + btn.offsetWidth / 2;
      nav.scrollTo({ left: Math.max(0, targetScrollLeft), behavior: 'smooth' });
    }
  }, [activeAeonTab, isSessionUnlocked, positionTabIndicator]);

  // Keep sliding indicator aligned on header/tab-bar resize
  useEffect(() => {
    if (!isSessionUnlocked) return;
    const nav = tabNavRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => {
      positionTabIndicator(AEON_TAB_ORDER[activeStudioIndexRef.current] ?? 'voice', false);
    });
    ro.observe(nav);
    return () => ro.disconnect();
  }, [isSessionUnlocked, positionTabIndicator]);

  // Programmatically scroll horizontal snap track when activeStudioIndex changes via click/keyboard/tool
  useEffect(() => {
    if (!isSessionUnlocked) return;
    const track = studioTrackRef.current;
    if (!track) return;

    if (lastSwipeCommittedIndexRef.current === activeStudioIndex) {
      lastSwipeCommittedIndexRef.current = null;
      return;
    }

    const slideWidth = track.clientWidth;
    if (slideWidth <= 0) return;
    const targetLeft = activeStudioIndex * slideWidth;
    if (Math.abs(track.scrollLeft - targetLeft) < 2) return;

    programmaticTrackScrollRef.current = true;
    if (programmaticScrollTimerRef.current) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    track.scrollTo({ left: targetLeft, behavior: 'smooth' });
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      programmaticTrackScrollRef.current = false;
    }, 520);
  }, [activeStudioIndex, isSessionUnlocked]);

  // Re-align snap track cleanly on viewport resize or orientation change
  useEffect(() => {
    const track = studioTrackRef.current;
    if (!track) return;
    const realign = () => {
      const w = track.clientWidth;
      if (w <= 0) return;
      programmaticTrackScrollRef.current = true;
      track.scrollLeft = activeStudioIndexRef.current * w;
      if (programmaticScrollTimerRef.current) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
      programmaticScrollTimerRef.current = window.setTimeout(() => {
        programmaticTrackScrollRef.current = false;
      }, 120);
    };
    const ro = new ResizeObserver(realign);
    ro.observe(track);
    return () => ro.disconnect();
  }, []);

  // Commit snapped tab index after touch swipe / trackpad horizontal flick settles
  const settleStudioTrackSwipe = useCallback(() => {
    const track = studioTrackRef.current;
    if (!track || !isSessionUnlockedRef.current) return;
    if (programmaticTrackScrollRef.current) {
      programmaticTrackScrollRef.current = false;
      return;
    }
    const w = track.clientWidth;
    if (w <= 0) return;
    const settledIdx = Math.max(
      0,
      Math.min(AEON_TAB_ORDER.length - 1, Math.round(track.scrollLeft / w))
    );
    const settledTab = AEON_TAB_ORDER[settledIdx];
    const indicator = tabIndicatorRef.current;
    if (indicator) {
      indicator.style.transition = '';
    }
    if (settledIdx !== activeStudioIndexRef.current) {
      lastSwipeCommittedIndexRef.current = settledIdx;
      applyAeonTab(settledTab);
    } else {
      positionTabIndicator(settledTab, true);
    }
  }, [applyAeonTab, positionTabIndicator]);

  // Attach native scrollend listener when supported for instant snap completion
  useEffect(() => {
    const track = studioTrackRef.current;
    if (!track) return;
    const onScrollEnd = () => {
      if (swipeSettleTimerRef.current) {
        window.clearTimeout(swipeSettleTimerRef.current);
        swipeSettleTimerRef.current = null;
      }
      settleStudioTrackSwipe();
    };
    track.addEventListener('scrollend', onScrollEnd);
    return () => {
      track.removeEventListener('scrollend', onScrollEnd);
      if (swipeSettleTimerRef.current) window.clearTimeout(swipeSettleTimerRef.current);
      if (programmaticScrollTimerRef.current) window.clearTimeout(programmaticScrollTimerRef.current);
    };
  }, [settleStudioTrackSwipe]);

  // Live 1:1 finger-tracked sliding indicator interpolation during horizontal swipes
  const handleStudioTrackScroll = useCallback(() => {
    const track = studioTrackRef.current;
    if (!track || !isSessionUnlockedRef.current) return;
    const w = track.clientWidth;
    if (w <= 0) return;

    if (!programmaticTrackScrollRef.current) {
      const progress = Math.max(0, Math.min(AEON_TAB_ORDER.length - 1, track.scrollLeft / w));
      const i0 = Math.floor(progress);
      const i1 = Math.min(AEON_TAB_ORDER.length - 1, Math.ceil(progress));
      const t = progress - i0;
      const btn0 = tabButtonRefs.current[AEON_TAB_ORDER[i0]];
      const btn1 = tabButtonRefs.current[AEON_TAB_ORDER[i1]];
      const indicator = tabIndicatorRef.current;
      if (btn0 && btn1 && indicator) {
        const inset = 12;
        const left0 = btn0.offsetLeft + inset;
        const width0 = Math.max(18, btn0.offsetWidth - inset * 2);
        const left1 = btn1.offsetLeft + inset;
        const width1 = Math.max(18, btn1.offsetWidth - inset * 2);
        const lerpLeft = left0 + (left1 - left0) * t;
        const lerpWidth = width0 + (width1 - width0) * t;
        indicator.style.transition = 'none';
        indicator.style.opacity = '1';
        indicator.style.transform = `translate3d(${lerpLeft}px, 0, 0) scaleX(${lerpWidth})`;
      }
    }

    if (swipeSettleTimerRef.current) {
      window.clearTimeout(swipeSettleTimerRef.current);
    }
    swipeSettleTimerRef.current = window.setTimeout(() => {
      settleStudioTrackSwipe();
    }, 115);
  }, [settleStudioTrackSwipe]);

  // Alt + Left/Right Arrow smooth tab navigation across Live Voice, Connectors, Services
  useEffect(() => {
    const order: AeonTabKey[] = ['voice', 'connectors', 'services'];
    const onStudioKey = (e: KeyboardEvent) => {
      if (!isSessionUnlockedRef.current || !e.altKey) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      e.preventDefault();
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const nextIndex = (activeStudioIndexRef.current + delta + order.length) % order.length;
      handleSelectAeonTab(order[nextIndex]);
    };
    window.addEventListener('keydown', onStudioKey);
    return () => window.removeEventListener('keydown', onStudioKey);
  }, [handleSelectAeonTab]);

  const handleNavigateToAuth = useCallback(
    (mode: AuthPageMode, redirectOverride?: AuthRedirectTarget) => {
      const target = redirectOverride ?? activeTopNav;
      setAccountMenuOpen(false);
      setIntroActive(false);
      setAuthRedirectTarget(target);
      setAuthRouteMode(mode);
      pushAuthRoute(mode, target);
    },
    [activeTopNav]
  );

  const handleEmailAuthenticated = useCallback(
    (user: EonAccountUser, isNewAccount: boolean) => {
      const currentFbUser = getCurrentFirebaseUser();
      pendingAuthEventRef.current = {
        provider: 'email',
        eventType: isNewAccount ? 'sign_up' : 'sign_in',
      };
      if (currentFbUser) {
        try {
          window.sessionStorage.removeItem(`${LOGIN_LOGGED_SESSION_PREFIX}${currentFbUser.uid}`);
          window.sessionStorage.removeItem(
            `${LOCATION_CAPTURED_SESSION_PREFIX}${currentFbUser.uid}`
          );
        } catch {
          // ignore storage errors
        }
      }
      setFirebaseUser(currentFbUser);
      setAccountUser(user);
      updateSettings({
        userHandle: user.displayName,
        ...(user.preferredVoice ? { voiceName: user.preferredVoice } : {}),
      });
      showToast(
        isNewAccount
          ? `Welcome to AEON, ${user.displayName}`
          : `Welcome back, ${user.displayName}`
      );
    },
    [showToast, updateSettings]
  );

  const accountInitials = accountUser
    ? accountUser.displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('') || 'E'
    : '';

  return (
    <MotionConfig reducedMotion="user">
    <div
      className="relative h-[100dvh] w-full flex flex-col bg-[#060609] text-[#F4F4F6] overflow-hidden"
      style={
        {
          '--aeon-header-height': `${isSessionUnlocked ? headerHeight : 0}px`,
          '--eon-header-height': `${isSessionUnlocked ? headerHeight : 0}px`,
        } as React.CSSProperties
      }
    >
      {/* Sticky Smoked-Glass Horizontal Header (Secondary nav gently fades to 50% on landing, lifting to 100% on hover or active session) */}
      {isSessionUnlocked && (
      <header
        ref={headerRef}
        className="group/header sticky top-0 z-40 w-full aeon-sticky-header grid grid-cols-[1fr_auto_1fr] items-center px-3.5 sm:px-6 shrink-0"
      >
        {/* Zone 1 (Far-Left): Standalone Transparent AEON Cutout Logo (triple-click for hidden visual controls) */}
        <div className="flex items-center justify-start min-w-0">
          <button
            type="button"
            onClick={handleAppTitleClick}
            aria-label="AEON — Live Voice"
            className="inline-flex items-center py-1 rounded-lg hover:opacity-100 transition-opacity active:scale-[0.98] shrink-0 touch-manipulation"
          >
            <HelloEonLogo variant="header" />
          </button>
        </div>

        {/* Zone 2 (Center): 3 Horizontal Tabs (Live Voice, Connectors, Services) with Gliding Underline Indicator */}
        <nav
          ref={tabNavRef}
          aria-label="Primary navigation"
          className="h-full eon-tab-strip relative flex items-stretch justify-center max-w-[62vw] sm:max-w-none"
        >
          <div className="relative inline-flex items-stretch gap-1 sm:gap-2 px-1 min-w-max h-full">
            {aeonTabItems.map((item) => {
              const active = !authRouteMode && activeAeonTab === item.id;
              const fadeOnLanding =
                assistantState === 'IDLE_LANDING' && activeAeonTab === 'voice' && !active;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabButtonRefs.current[item.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectAeonTab(item.id)}
                  className={`relative px-3 sm:px-4 h-full inline-flex items-center text-[12.5px] font-medium transition-[color,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] whitespace-nowrap shrink-0 touch-manipulation ${
                    active
                      ? 'text-[#F4F4F6] opacity-100'
                      : fadeOnLanding
                        ? 'text-[#A1A1AA] opacity-50 group-hover/header:opacity-100 hover:text-[#F4F4F6]'
                        : 'text-[#71717A] hover:text-[#F4F4F6]'
                  }`}
                >
                  <span className="relative z-10 tracking-[0.01em]">{item.label}</span>
                </button>
              );
            })}
            {/* Animated Sliding Active Tab Underline (cubic-bezier(0.22, 1, 0.36, 1)) */}
            <span
              ref={tabIndicatorRef}
              aria-hidden="true"
              className="eon-tab-indicator opacity-0"
            />
          </div>
        </nav>

        {/* Zone 3 (Far-Right): Context, Account, Speaker Mute & Incognito Toggle */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 min-w-0">
          {isSessionUnlocked && (
            <button
              type="button"
              onClick={() => setFloatingContextOpen((v) => !v)}
              title="Always-on-Top Floating Context Engine (Alt+Space)"
              aria-label="Open Floating Context Engine"
              className={`h-8 px-2 sm:px-2.5 rounded-full border text-[11px] font-medium inline-flex items-center gap-1.5 transition-[background-color,border-color,color,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 touch-manipulation ${
                floatingContextOpen
                  ? 'bg-[#A855F7]/24 border-[#A855F7]/50 text-[#F4F4F6] opacity-100'
                  : assistantState === 'IDLE_LANDING' && activeAeonTab === 'voice'
                    ? 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] text-[#D4D4D8] opacity-50 group-hover/header:opacity-100'
                    : 'bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.08] text-[#D4D4D8]'
              }`}
            >
              <PictureInPicture2 className="w-3.5 h-3.5 text-[#A855F7]" />
              <span className="hidden md:inline">Context</span>
            </button>
          )}
          <PWAInstallButton compact />

          {accountUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                aria-label="Account Menu"
                className="h-8 pl-1 pr-1.5 rounded-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-[#F4F4F6] flex items-center gap-1 transition-colors shrink-0 touch-manipulation"
              >
                {accountUser.photoURL ? (
                  <img
                    src={accountUser.photoURL}
                    alt={accountUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#A855F7]/22 border border-[#A855F7]/40 text-[9px] font-semibold text-[#F4F4F6] flex items-center justify-center">
                    {accountInitials}
                  </span>
                )}
                <ChevronDown className="w-3 h-3 text-[#71717A]" />
              </button>

              {accountMenuOpen && (
                <>
                  <div
                    aria-hidden="true"
                    onClick={() => setAccountMenuOpen(false)}
                    className="fixed inset-0 z-30"
                  />
                  <div className="absolute right-0 mt-3 w-64 rounded-2xl eon-smoked-surface p-3 z-40 space-y-1.5">
                    <div className="pb-2.5 mb-1 border-b border-white/[0.08] space-y-0.5">
                      <p className="text-sm font-medium text-[#F4F4F6] truncate">
                        {accountUser.displayName}
                      </p>
                      <p className="text-xs text-[#71717A] truncate">{accountUser.email}</p>
                      <p className="text-[11px] text-[#A855F7] pt-0.5">
                        {incognitoMode
                          ? 'Incognito · Cloud Saving Paused'
                          : cloudSyncActive
                            ? 'AEON Cloud Sync Active'
                            : 'Verified AEON Account'}
                      </p>
                    </div>

                    {!googleConnected && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void handleGoogleSignIn().catch(() => {});
                        }}
                        disabled={authLoading}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] text-left flex items-center justify-between transition-colors touch-manipulation"
                      >
                        <span>Connect Google Workspace</span>
                        <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setDataHistoryOpen(true);
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl hover:bg-white/[0.05] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center justify-between gap-2 transition-colors touch-manipulation"
                    >
                      <span className="flex items-center gap-2">
                        <Database className="w-3.5 h-3.5 text-[#71717A]" />
                        <span>Data &amp; Location History</span>
                      </span>
                      {(loginHistory.length > 0 || locationHistory.length > 0) && (
                        <span className="text-[10px] font-mono tabular-nums text-[#A855F7]">
                          {loginHistory.length + locationHistory.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl hover:bg-white/[0.05] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center gap-2 transition-colors touch-manipulation"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#71717A]" />
                      <span>Preferences</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleGoogleSignOut()}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl hover:bg-[#F43F5E]/12 text-xs font-medium text-[#FDA4AF] flex items-center gap-2 transition-colors touch-manipulation"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNavigateToAuth('login')}
              className="h-8 px-3 rounded-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-[#F4F4F6] flex items-center gap-1.5 text-[11px] font-medium transition-colors shrink-0 whitespace-nowrap touch-manipulation"
            >
              <LogIn className="w-3.5 h-3.5 text-[#A855F7]" />
              <span>Sign In</span>
            </button>
          )}

          {/* Low-Opacity Speaker Mute Toggle (silences AEON voice output without interrupting lip-sync) */}
          <button
            type="button"
            onClick={toggleSpeakerMuted}
            aria-pressed={speakerMuted}
            aria-label={speakerMuted ? 'Unmute AEON speaker' : 'Mute AEON speaker'}
            title={speakerMuted ? 'Speaker Muted — click to unmute' : 'Mute AEON Speaker'}
            className={`h-8 w-8 rounded-full border flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 touch-manipulation ${
              speakerMuted
                ? 'bg-[#D946EF]/20 border-[#D946EF]/50 text-[#F5D0FE] opacity-100'
                : 'bg-transparent hover:bg-white/[0.06] border-white/[0.06] hover:border-white/[0.14] text-[#A1A1AA] hover:text-[#F4F4F6] opacity-55 hover:opacity-100'
            }`}
          >
            {speakerMuted ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Far-Right Subtle Incognito Toggle Icon (Pauses saving chats & memories to cloud) */}
          <button
            type="button"
            onClick={handleToggleIncognito}
            aria-pressed={incognitoMode}
            aria-label={
              incognitoMode
                ? 'Incognito mode active — click to resume cloud saving'
                : 'Enable Incognito mode — pause cloud saving'
            }
            title={
              incognitoMode
                ? 'Incognito On (cloud saving paused)'
                : 'Incognito Mode (pause cloud saving)'
            }
            className={`h-8 w-8 rounded-full border flex items-center justify-center transition-all duration-300 shrink-0 touch-manipulation ${
              incognitoMode
                ? 'bg-[#A855F7]/20 border-[#A855F7]/50 text-[#C084FC] shadow-[0_0_16px_rgba(168,85,247,0.28)] opacity-100'
                : 'bg-transparent hover:bg-white/[0.05] border-white/[0.06] hover:border-white/[0.14] text-[#71717A] hover:text-[#F4F4F6] opacity-55 group-hover/header:opacity-100'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>
      )}

      {/* Fixed Full-Bleed 3D WebGL Stage — Void #060609 canvas with native 3D 12% portrait dolly */}
      <div
        aria-hidden={!isSessionUnlocked}
        className={`fixed inset-0 w-screen h-[100dvh] z-0 overflow-hidden bg-[#060609] transition-[transform,opacity,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          !isSessionUnlocked
            ? 'scale-[1.03] blur-[14px] brightness-[0.38] saturate-[0.85] pointer-events-none select-none'
            : 'scale-100 opacity-100'
        }`}
      >
        {/* Subtle Organic 15s Breathing Halo Centered Behind the AEON Avatar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <div
            className="h-[340px] w-[340px] sm:h-[460px] sm:w-[460px] rounded-full uai-orb-float"
            style={{
              background:
                'radial-gradient(circle, rgba(168, 85, 247, 0.14) 0%, rgba(217, 70, 239, 0.045) 44%, rgba(6, 6, 9, 0) 72%)',
            }}
          />
        </div>

        {/* Full-Viewport Interactive WebGL Canvas */}
        <div className="relative w-full h-full">
          <HologramCanvas
            preset={activePreset}
            smartRoom={smartRoom}
            audioSpectrumRef={audioSpectrumRef}
            avatarStateRef={avatarStateRef}
            avatarSentimentRef={avatarSentimentRef}
            avatarScreenPosRef={avatarScreenPosRef}
            avatarDebugControlsRef={avatarDebugControlsRef}
            triggerBlinkNonce={triggerBlinkNonce}
            facialDebugHudOpen={facialDebugHudOpen}
            activeStudioIndex={activeStudioIndex}
            incomingRipple={incomingRipple}
            incomingPeerBeacon={incomingPeerBeacon}
            participants={participants}
            visualMode={visualMode}
            settings={settings}
            customAvatarAsset={customAvatarAsset}
            selectedNodeId={isSessionUnlocked ? (selectedNode?.id ?? null) : null}
            introActive={isSessionUnlocked && introActive}
            skipIntroNonce={skipIntroNonce}
            replayIntroNonce={replayIntroNonce}
            cameraActionRef={cameraActionRef}
            onSelectNode={(node) => {
              if (isSessionUnlockedRef.current) setSelectedNode(node);
            }}
            onIdleOrbitInterrupted={() => {
              if (isSessionUnlockedRef.current) updateSettings({ idleOrbit: false });
            }}
            onGlbError={(msg) => {
              setGlbError(msg);
              if (isSessionUnlockedRef.current) showToast(msg);
            }}
            onDefaultAvatarDetected={setDefaultModelFilename}
            onAvatarMorphInfo={setAvatarMorphInfo}
            onFacialTelemetry={setFacialTelemetry}
            onSpawnRipple={handleSpawnRipple}
            onLocalCursorMove={handleLocalCursorMove}
            onIntroProgress={handleIntroProgress}
            onIntroGreetingCue={handleIntroGreetingCue}
            onIntroComplete={handleIntroComplete}
            onPedestalModeCycle={handlePedestalModeCycle}
          />
        </div>

        {/* Subtle Obsidian Depth Atmosphere & Outer Cosmic DoF Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] aeon-cosmic-vignette"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] uai-ambient-aura"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] uai-landing-aurora"
        />
      </div>

      {/* Offline Status Pill (auto-hidden when online) */}
      {isSessionUnlocked && <OfflineIndicator />}

      {/* Transparent Foreground Viewport Over Fixed Full-Bleed 3D Canvas */}
      <main
        className={`relative z-10 flex-1 min-h-0 w-full overflow-hidden bg-transparent ${
          isSessionUnlocked && activeAeonTab === 'voice' && authGateStage === null
            ? 'pointer-events-none'
            : 'pointer-events-auto'
        }`}
      >
        {/* Feedback Toast — Floating cleanly below the sticky smoked-glass header */}
        {isSessionUnlocked && toast && (
          <div
            role="status"
            className="pointer-events-none fixed top-[68px] right-4 z-40 max-w-xs rounded-full eon-floating-capsule px-4 py-2 text-xs text-[#F4F4F6]"
          >
            {toast}
          </div>
        )}

        {/* AEON Account Authentication Gate Modal */}
        {authGateStage !== null && (
          <div className="pointer-events-auto">
            <AuthPage
              gateStage={authGateStage}
              mode={authRouteMode ?? 'login'}
              redirectTarget={authRedirectTarget}
              defaultVoice={settings.voiceName}
              accountUser={accountUser}
              googleBusy={authLoading}
              verificationBusy={verificationBusy}
              verificationNote={verificationNote}
              initProgress={sessionInitProgress}
              onSwitchMode={(nextMode) => {
                setAuthRouteMode(nextMode);
                pushAuthRoute(nextMode, authRedirectTarget);
              }}
              onGoogleAuthenticate={handleGoogleSignIn}
              onEmailAuthenticated={handleEmailAuthenticated}
              onResendVerification={handleResendVerification}
              onRefreshVerification={handleRefreshVerification}
              onRetrySessionInit={() => setSessionInitNonce((n) => n + 1)}
              onSignOut={handleGoogleSignOut}
              onClose={() => {
                setAuthRouteMode(null);
                pushAppRoute('assistant');
              }}
            />
          </div>
        )}

        {/* Horizontal scroll-snap-type: x mandatory Track across Live Voice, Connectors, Services */}
        <div
          ref={studioTrackRef}
          onScroll={handleStudioTrackScroll}
          className={`eon-studio-track bg-transparent ${!isSessionUnlocked ? '!overflow-x-hidden' : ''}`}
        >
          {/* Slide 0: Live Voice (Transparent overlay over the Fixed Full-Bleed 3D Avatar Stage) */}
          <div
            role="tabpanel"
            aria-label="Live Voice"
            className="eon-studio-slide bg-transparent pointer-events-none"
          >
            {/* Awakening Intro Overlay */}
            {isSessionUnlocked && introActive && (
              <div className="pointer-events-auto">
                <AwakeningOverlay
                  visible={introActive}
                  progress={introProgress}
                  phaseLabel={introPhaseLabel}
                  autoplayBlocked={musicAutoplayBlocked}
                  skipOnLaunch={settings.skipIntroOnLaunch}
                  onSkip={handleSkipIntro}
                  onUnlockAudio={() => void handleUnlockAudio()}
                  onToggleSkipOnLaunch={(skip) => updateSettings({ skipIntroOnLaunch: skip })}
                />
              </div>
            )}

            {/* Contextual 3D Orb Feature Guide */}
            {isSessionUnlocked && selectedNode && activeAeonTab === 'voice' && (
              <div className="pointer-events-none absolute top-4 right-3 left-3 sm:left-auto sm:top-5 sm:right-6 z-20 flex justify-end">
                <div className="pointer-events-auto">
                  <NodeInspectorHud
                    node={selectedNode}
                    onFocusCloser={(nodeId) => cameraActionRef.current?.focusNode(nodeId)}
                    onSelectConnected={(nextNode) => {
                      setSelectedNode(nextNode);
                      cameraActionRef.current?.focusNode(nextNode.id);
                    }}
                    onOpenFeature={handleOpenOrbFeature}
                    onReturnOverview={() => {
                      setSelectedNode(null);
                      cameraActionRef.current?.resetCamera();
                    }}
                    onClose={() => setSelectedNode(null)}
                  />
                </div>
              </div>
            )}

            {/* Floating Holographic Memory Sparks (IDLE_LANDING only, auto-fades during active voice) */}
            {isSessionUnlocked && !introActive && activeAeonTab === 'voice' && (
              <MemorySparksOverlay
                sparks={memorySparks}
                visible={assistantState === 'IDLE_LANDING' && authGateStage === null}
                onPulseDispatched={triggerSparkPulse}
                onTriggerSpark={(spark) => void handleStartTalking(spark.prompt)}
              />
            )}

            {/* Return-Visit "Memory Absorbed" Rising Filament & 2s Floating Toast */}
            <MemoryFilamentOverlay activeEvent={memoryAbsorbEvent} />

            {/* AEON Flagship Landing & 4-State Live Audio Capsule */}
            {isSessionUnlocked && !introActive && activeAeonTab === 'voice' && (
              <BottomControlDock
                stageChromeDimmed={stageChromeDimmed}
                onChromeHoverStart={handleStageChromeHoverStart}
                onChromeHoverEnd={handleStageChromeHoverEnd}
                onWakeChrome={wakeStageChrome}
                voiceStatus={voiceStatus}
                voiceMuted={voiceMuted}
                voicePaused={voicePaused}
                chatOpen={chatOverlayOpen}
                userSentence={liveUserLine}
                curiosityStatusLine={curiosityStatusLine}
                savedMessageCount={messages.filter((m) => m.id !== 'welcome-1').length}
                audioSpectrumRef={audioSpectrumRef}
                hasProjectionCard={Boolean(projectionCard)}
                projectionCardSlot={
                  <LiveProjectionCard
                    card={projectionCard}
                    onDismiss={() => setProjectionCard(null)}
                  />
                }
                voiceDialogueSlot={
                  isVoiceLive || voiceStatus === 'error' ? (
                    <LiveSentenceCaptionCard
                      voiceStatus={voiceStatus}
                      voiceStatusText={voiceStatusText}
                      voiceMuted={voiceMuted}
                      voicePaused={voicePaused}
                      liveTranscriptEnabled={liveTranscriptEnabled}
                      userSentence={liveUserLine}
                      userSentenceKey={liveUserSentenceKey}
                      agentSentence={liveAgentLine}
                      agentSentenceKey={liveAgentSentenceKey}
                      savedMessageCount={messages.filter((m) => m.id !== 'welcome-1').length}
                      dockCollapsed
                      audioSpectrumRef={audioSpectrumRef}
                      onToggleMute={handleToggleMute}
                      onClearUserSentence={() => setLiveUserLine('')}
                      onOpenChatOverlay={() => setChatOverlayOpen(true)}
                    />
                  ) : null
                }
                onStartTalking={(whisper) => void handleStartTalking(whisper)}
                onEndVoice={handleEndVoice}
                onToggleVoiceMute={handleToggleMute}
                onToggleVoicePause={handleToggleVoicePause}
                onKeyboardHandoff={handleKeyboardHandoff}
                onBargeIn={handleBargeIn}
                onOpenBeyondSuite={() => setChatOverlayOpen(true)}
              />
            )}

            {/* Toggleable Bottom-Left Avatar Facial Debug HUD */}
            {isSessionUnlocked && facialDebugHudOpen && activeAeonTab === 'voice' && (
              <AvatarFacialDebugHud
                open={facialDebugHudOpen}
                telemetry={facialTelemetry}
                fallbackFilename={
                  customAvatarAsset?.name || defaultModelFilename || 'aeon-avatar.glb'
                }
                emotionOverride={emotionOverride}
                activeViseme={activeDebugViseme}
                eyeTrackingEnabled={eyeTrackingEnabled}
                testPhraseBusy={testPhraseBusy}
                onSelectEmotion={setEmotionOverride}
                onPulseViseme={handleDebugVisemePulse}
                onTestFullSpeechPhrase={() => void handleTestFullSpeechPhrase()}
                onTriggerBlink={handleTriggerBlink}
                onToggleEyeTracking={setEyeTrackingEnabled}
                onTestMemoryFilament={() =>
                  triggerMemoryAbsorbedPayoff('Morning focus priority')
                }
                onTestProjectionCard={() =>
                  setProjectionCard({
                    id: `test-proj-${Date.now()}`,
                    title: 'Morning Executive Brief',
                    badge: PEDESTAL_MODE_META[pedestalMode].label,
                    body: 'Three high-leverage priorities distilled from your active context:',
                    bullets: [
                      'Triage priority unread thread before 11:00 AM',
                      'Protect 60-minute deep-work block for your top deliverable',
                      'Review tomorrow’s schedule conflicts before evening wrap-up',
                    ],
                    copyText:
                      'Morning Executive Brief\n• Triage priority unread thread before 11:00 AM\n• Protect 60-minute deep-work block for your top deliverable\n• Review tomorrow’s schedule conflicts before evening wrap-up',
                  })
                }
                onClose={() => setFacialDebugHudOpen(false)}
              />
            )}
          </div>

          {/* Slide 1: Connectors (Accounts, Workspace Channels & Hardware Bridges) */}
          {isSessionUnlocked && (
            <div role="tabpanel" aria-label="Connectors" className="eon-studio-slide pointer-events-auto">
              <ConnectorsHub
                activeView={connectorSubView}
                onSelectView={setConnectorSubView}
                googleConnected={googleConnected}
                googleEmail={googleUser?.email ?? accountUser?.email}
                authLoading={authLoading}
                syncingWorkspace={workspaceSyncing || gmailSyncing}
                unreadMailCount={gmailMessages.filter((m) => m.isUnread).length}
                upcomingEventCount={events.length}
                openTaskCount={tasks.filter((t) => !t.completed).length}
                smartRoom={smartRoom}
                bridgeEnabled={Boolean(bridgeConfig.webhookUrl.trim())}
                accountUser={accountUser}
                cloudSyncActive={cloudSyncActive}
                incognitoMode={incognitoMode}
                historyCount={loginHistory.length + locationHistory.length}
                onConnectGoogle={() => {
                  void handleGoogleSignIn().catch(() => {});
                }}
                onSyncWorkspace={() => {
                  void syncGoogleWorkspaceData();
                  void refreshGmailMessages();
                }}
                onToggleIncognito={handleToggleIncognito}
                onOpenDataHistory={() => setDataHistoryOpen(true)}
                onOpenPreferences={() => setSettingsOpen(true)}
                gmailSlot={
                  <GmailPage
                    user={googleUser}
                    googleConnected={googleConnected}
                    authLoading={authLoading}
                    syncing={gmailSyncing}
                    error={workspaceError}
                    messages={gmailMessages}
                    onSignIn={async () => {
                      try {
                        await handleGoogleSignIn();
                      } catch {
                        // surfaced via workspaceError
                      }
                    }}
                    onSignOut={handleGoogleSignOut}
                    onRefresh={refreshGmailMessages}
                    onStageMutation={handleStageMutation}
                    onAskEonAboutEmail={(prompt) => {
                      setActiveAeonTab('services');
                      setServiceSubView('chat');
                      setChatMode('companion');
                      void sendChatRequest(prompt, 'companion');
                    }}
                    onBackToStage={() => setConnectorSubView('overview')}
                  />
                }
                plannerSlot={
                  <PlannerPanel
                    user={googleUser}
                    googleConnected={googleConnected}
                    authLoading={authLoading}
                    syncing={workspaceSyncing}
                    error={workspaceError}
                    initialTab={plannerTab}
                    spreadsheetId={spreadsheetId}
                    spreadsheetUrl={spreadsheetUrl}
                    spreadsheetTitle={spreadsheetTitle}
                    sheetRows={sheetRows}
                    events={events}
                    tasks={tasks}
                    onSignIn={async () => {
                      try {
                        await handleGoogleSignIn();
                      } catch {
                        // surfaced via workspaceError
                      }
                    }}
                    onSignOut={handleGoogleSignOut}
                    onRefresh={() => syncGoogleWorkspaceData()}
                    onConnectExistingSheet={handleConnectExistingSheet}
                    onStageMutation={handleStageMutation}
                    onClose={() => setConnectorSubView('overview')}
                  />
                }
                smartRoomSlot={
                  <SmartRoomSidebar
                    smartRoom={smartRoom}
                    routines={routines}
                    bridgeConfig={bridgeConfig}
                    onUpdateBridgeConfig={setBridgeConfig}
                    onUpdateSmartRoom={handleUpdateSmartRoom}
                    onRunRoutine={handleRunRoutine}
                    onOpenSkills={() => setSkillsOpen(true)}
                    onBackToStage={() => setConnectorSubView('overview')}
                    onNotify={showToast}
                  />
                }
              />
            </div>
          )}

          {/* Slide 2: Services (Quick AI Tools: AI Chat & Pulse Format, Web Search, Living Memory) */}
          {isSessionUnlocked && (
            <div role="tabpanel" aria-label="Services" className="eon-studio-slide pointer-events-auto">
              <ServicesHub
                activeView={serviceSubView}
                onSelectView={setServiceSubView}
                messageCount={messages.filter((m) => m.id !== 'welcome-1').length}
                memoryCount={preferences.length + routines.length}
                captureCount={savedContextCaptures.length}
                incognitoMode={incognitoMode}
                onLaunchFloatingContext={() => setFloatingContextOpen(true)}
                contextSlot={
                  <ContextEnginePanel
                    webhookConfig={contextWebhookConfig}
                    captures={savedContextCaptures}
                    onUpdateWebhookConfig={setContextWebhookConfig}
                    onUpdateCapture={handleContextCaptureUpdated}
                    onDeleteCapture={handleContextCaptureDeleted}
                    onSaveToSheets={handleSaveContextToSheets}
                    onCreateCalendarReminder={handleCreateContextCalendarReminder}
                    onLaunchFloatingWidget={() => setFloatingContextOpen(true)}
                    onNotify={showToast}
                  />
                }
                chatSlot={
                  <ChatDrawer
                    open
                    messages={messages}
                    threads={chatThreads}
                    activeThreadId={activeChatThreadId}
                    threadsLoading={chatThreadsLoading}
                    messagesLoading={chatMessagesLoading}
                    syncState={
                      incognitoMode
                        ? 'guest'
                        : firebaseUser
                          ? firebaseUser.emailVerified
                            ? 'synced'
                            : 'unverified'
                          : 'guest'
                    }
                    mode={chatMode}
                    busy={chatBusy}
                    speakingMessageId={speakingMessageId}
                    onModeChange={setChatMode}
                    onSendMessage={(txt) => sendChatRequest(txt)}
                    onSpeakMessage={(id, txt) => void synthesizeAndPlaySpeech(txt, undefined, id)}
                    onNewThread={handleNewChatThread}
                    onSelectThread={handleSelectChatThread}
                    onRenameThread={handleRenameChatThread}
                    onDeleteThread={handleDeleteChatThread}
                    onRequestSignIn={() => handleNavigateToAuth('login', 'chat')}
                    onRequestVerifyRefresh={() => void handleRefreshVerification()}
                    onOpenGmail={() => handleSelectTopNav('gmail')}
                    onOpenSheets={() => handleSelectTopNav('sheets')}
                    onClose={() => setServiceSubView('overview')}
                  />
                }
                searchSlot={
                  <ExplorePanel
                    googleConnected={googleConnected}
                    onStageMutation={handleStageMutation}
                    onClose={() => setServiceSubView('overview')}
                  />
                }
                memorySlot={
                  <AdaptiveBrainPanel
                    preferences={preferences}
                    habits={habits}
                    routines={routines}
                    smartRoom={smartRoom}
                    events={events}
                    tasks={tasks}
                    onAddPreference={handleAddPreference}
                    onDeletePreference={handleDeletePreference}
                    onSaveSuggestedRoutine={handleSaveSuggestedRoutine}
                    onRunRoutine={handleRunRoutine}
                    onDeleteRoutine={handleDeleteRoutine}
                    onClose={() => setServiceSubView('overview')}
                  />
                }
              />
            </div>
          )}
        </div>
      </main>

      {/* Dedicated Chat-Only Overlay Window (Opened via Draggable Mic Magnetic Snap on Avatar or Live Caption History) */}
      {isSessionUnlocked && (
        <ChatOnlyOverlayWindow
          open={chatOverlayOpen}
          messages={messages}
          threads={chatThreads}
          activeThreadId={activeChatThreadId}
          busy={chatBusy}
          speakingMessageId={speakingMessageId}
          liveUserBuffer={liveUserFullPreview}
          liveAgentBuffer={liveAgentFullPreview}
          isVoiceLive={isVoiceLive}
          onSendMessage={(txt) => sendChatRequest(txt)}
          onSpeakMessage={(id, txt) => void synthesizeAndPlaySpeech(txt, undefined, id)}
          onSelectThread={handleSelectChatThread}
          onNewThread={handleNewChatThread}
          onOpenFullChatStudio={() => handleSelectTopNav('chat')}
          onClose={() => setChatOverlayOpen(false)}
        />
      )}

      {/* Explicit Confirmation Modal for Every Calendar / Task Mutation */}
      {isSessionUnlocked && (
      <ConfirmMutationModal
        mutation={pendingMutation}
        busy={mutationBusy}
        onConfirm={executeConfirmedMutation}
        onCancel={() => setPendingMutation(null)}
      />
      )}

      {/* Core AEON Preferences Modal */}
      {isSessionUnlocked && (
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        isTestingVoice={testingVoice}
        customGlbName={customAvatarAsset?.name ?? null}
        customGlbUrl={customAvatarAsset?.source === 'url' ? customAvatarAsset.url : null}
        defaultModelFilename={defaultModelFilename}
        glbError={glbError}
        avatarMorphInfo={avatarMorphInfo}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onTestVoice={(voiceName, greetingStyle) =>
          void synthesizeAndPlaySpeech(
            resolveWelcomeGreetingMessage(
              greetingStyle ?? settingsRef.current.welcomeGreetingStyle,
              settingsRef.current.userHandle
            ),
            voiceName
          )
        }
        onUploadGlb={handleUploadGlb}
        onLoadGlbUrl={handleLoadGlbUrl}
        onResetGlb={handleResetGlb}
        onOpenDataHistory={() => setDataHistoryOpen(true)}
      />
      )}

      {/* Secret Triple-Click Visual & Debug Drawer */}
      {isSessionUnlocked && (
      <SecretVisualDrawer
        open={secretVisualDrawerOpen}
        settings={settings}
        activePreset={activePreset}
        activeVisualMode={visualMode}
        customGlbName={customAvatarAsset?.name ?? null}
        customGlbUrl={customAvatarAsset?.source === 'url' ? customAvatarAsset.url : null}
        defaultModelFilename={defaultModelFilename}
        glbError={glbError}
        avatarMorphInfo={avatarMorphInfo}
        autoplayBlocked={musicAutoplayBlocked}
        facialDebugHudOpen={facialDebugHudOpen}
        isAutoRiggingGlb={isAutoRiggingGlb}
        canDownloadRiggedGlb={Boolean(customAvatarAsset?.autoRigged)}
        onClose={() => setSecretVisualDrawerOpen(false)}
        onUpdateSettings={updateSettings}
        onPatchPreset={handlePatchPreset}
        onSelectVisualMode={(mode) => handleSelectVisualMode(mode)}
        onTriggerCosmicEvent={handleTriggerCosmicEvent}
        onResetCamera={() => cameraActionRef.current?.resetCamera()}
        onReplayIntro={handleReplayIntro}
        onUploadGlb={handleUploadGlb}
        onLoadGlbUrl={handleLoadGlbUrl}
        onResetGlb={handleResetGlb}
        onDownloadRiggedGlb={handleDownloadRiggedGlb}
        onToggleFacialDebugHud={setFacialDebugHudOpen}
        onSelectAmbientTrack={(trackId) => {
          updateSettings({ ambientTrack: trackId, musicEnabled: true, musicMuted: false });
          void musicCtrlRef.current?.setTrack(trackId, true);
        }}
        onToggleAmbientPlay={() => {
          const next = !settings.musicEnabled;
          updateSettings({ musicEnabled: next });
          void musicCtrlRef.current?.setPlaying(next);
        }}
        onUnlockAudio={() => void handleUnlockAudio()}
        onOpenSkillsPortal={() => setSkillsOpen(true)}
      />
      )}

      {/* Embedded Web Skills Portal */}
      {isSessionUnlocked && (
        <SkillsPortalModal open={skillsOpen} onClose={() => setSkillsOpen(false)} />
      )}

      {/* User Login & Precise Location Data Collection History Modal */}
      {isSessionUnlocked && (
      <DataHistoryModal
        open={dataHistoryOpen}
        firebaseUser={firebaseUser}
        cloudSyncActive={cloudSyncActive}
        loginHistory={loginHistory}
        locationHistory={locationHistory}
        locationAutoCapture={locationAutoCapture}
        capturingLocation={capturingLocation}
        locationError={locationError}
        onToggleLocationAutoCapture={handleToggleLocationAutoCapture}
        onCaptureLocationNow={handleCaptureLocationNow}
        onRequestSignIn={() => {
          setDataHistoryOpen(false);
          handleNavigateToAuth('login');
        }}
        onNotify={showToast}
        onClose={() => setDataHistoryOpen(false)}
      />
      )}

      {/* Always-on-Top Floating Context Engine (Alt+Space · Document PiP · Vision Capture · n8n/Make/WhatsApp) */}
      {isSessionUnlocked && (
        <FloatingContextWidget
          open={floatingContextOpen}
          webhookConfig={contextWebhookConfig}
          incomingShare={incomingSharedContext}
          onClearIncomingShare={() => setIncomingSharedContext(null)}
          onCaptureSaved={handleContextCaptureSaved}
          onUpdateCapture={handleContextCaptureUpdated}
          onSaveToSheets={handleSaveContextToSheets}
          onCreateCalendarReminder={handleCreateContextCalendarReminder}
          onOpenSettingsPanel={() => {
            applyAeonTab('services');
            setServiceSubView('context');
          }}
          onNotify={showToast}
          onClose={() => setFloatingContextOpen(false)}
        />
      )}

    </div>
    </MotionConfig>
  );
}
