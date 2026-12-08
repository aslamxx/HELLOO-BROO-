import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ChevronDown,
  Database,
  Lock,
  LogIn,
  MoreHorizontal,
  Settings,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  HologramCanvas,
  type AvatarScreenAnchor,
  type HologramCameraActions,
} from './components/HologramCanvas';
import type { CustomAvatarAsset } from './engine/avatar/avatarTypes';
import { AdaptiveBrainPanel } from './components/AdaptiveBrainPanel';
import {
  BottomControlDock,
  type DockPopoverId,
} from './components/BottomControlDock';
import { ChatDrawer } from './components/ChatDrawer';
import { ChatOnlyOverlayWindow } from './components/ChatOnlyOverlayWindow';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { ExplorePanel } from './components/ExplorePanel';
import { GmailPage } from './components/GmailPage';
import {
  extractActiveSentence,
  LiveSentenceCaptionCard,
} from './components/LiveSentenceCaptionCard';
import { MusicEnvironmentPopover } from './components/MusicEnvironmentPopover';
import { NodeInspectorHud } from './components/NodeInspectorHud';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlannerPanel, type PlannerTabId } from './components/PlannerPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PrivacyShieldDrawer } from './components/PrivacyShieldDrawer';
import { SettingsModal } from './components/SettingsModal';
import { SkillsPortalModal } from './components/SkillsPortalModal';
import { DataHistoryModal } from './components/DataHistoryModal';
import { SmartRoomSidebar } from './components/SmartRoomSidebar';
import {
  BrainLatticeEmblem,
  ChatPulseEmblem,
  ExploreCompassEmblem,
  GmailEnvelopeEmblem,
  PlannerGridEmblem,
  RoomMatrixEmblem,
  SkillsPortalEmblem,
  SoundWaveEmblem,
  StageOrbEmblem,
} from './components/StudioEmblems';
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
  getCurrentFirebaseUser,
  logoutEmailAccount,
  mapFirebaseUserToAccount,
  parseAuthRouteFromLocation,
  pushAppRoute,
  pushAuthRoute,
  refreshAuthVerificationStatus,
  resendVerificationEmail,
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
  modifyGmailMessageLabels,
  sendGmailMessage,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  toggleGoogleTask,
  trashGmailMessage,
  updateGoogleCalendarEvent,
  updateSheetTaskStatus,
} from './services/googleWorkspace';
import {
  applyPosturePreset,
  buildPrivacyRequestHeaders,
  createEncryptedLocalVault,
  exportEncryptedVaultRaw,
  hasEncryptedLocalVault,
  importEncryptedVaultBackup,
  isAuthorizedOwnerEmail,
  isLocalVaultUnlocked,
  loadPrivacySettings,
  lockLocalVault,
  panicWipeAllLocalVaultData,
  savePrivacySettings,
  saveToEncryptedLocalVault,
  unlockEncryptedLocalVault,
} from './services/privateVault';
import { runAirGappedLocalChat } from './services/localJarvisEngine';
import type {
  AdaptiveAnalysisResult,
  AdaptivePreference,
  AmbientTrackId,
  AudioSpectrumFrame,
  AuthRedirectTarget,
  AvatarBehaviorState,
  AvatarMorphSyncInfo,
  CalendarEventItem,
  ChatMessage,
  ChatMode,
  ChatThread,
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
  LocalVaultPayload,
  LocationHistoryEntry,
  LoginHistoryEntry,
  LoginHistoryEventType,
  LoginHistoryProvider,
  Participant,
  ParticleRipple,
  PendingWorkspaceMutation,
  PrivacyPosture,
  PrivacySettings,
  PulseFormatResult,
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

function loadInitialLocationAutoCapture(): boolean {
  try {
    const privacy = loadPrivacySettings();
    if (!privacy.allowLocationCapture) return false;
    const raw = window.localStorage.getItem(LOCATION_AUTOCAPTURE_STORAGE_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome-1',
    role: 'assistant',
    text: 'Hello, I am AEON — your private personal assistant. Strict Private Mode is active by default so your data stays on this device. Ask me anything, organize tasks, or tune your Smart Room.',
    mode: 'companion',
    timestamp: new Date().toISOString(),
  };
}

const INITIAL_PRESET: HologramPreset = {
  id: 'eon-neural-cosmos',
  name: 'Neural Cosmos',
  creator: 'EON',
  formation: 'eon_constellation',
  cyanWeight: 0.95,
  ultravioletWeight: 0.85,
  magentaWeight: 0.55,
  limeWeight: 0.2,
  turbulence: 0.42,
  audioGain: 1.35,
  speed: 1.0,
  cameraPreset: 'hero',
  bulbColorHex: '#D946EF',
  createdAt: new Date().toISOString(),
};

const INITIAL_SMART_ROOM: SmartRoomState = {
  ac: { on: true, tempC: 22, mode: 'cool' },
  projector: { on: false, source: 'HDMI 1', ambientSync: true },
  bulbs: { on: true, brightness: 76, colorHex: '#D946EF', sceneName: 'Orchid Focus' },
  plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 45 },
};

const INITIAL_LOCAL_SHEET_ROWS: SheetTaskRow[] = [
  {
    rowNumber: 2,
    date: new Date().toISOString().slice(0, 10),
    task: 'Review today’s priorities with EON AI Assistant',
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
  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room') || 'neural-cosmos';
  const initialPresetParam = urlParams.get('preset') || undefined;

  const initialAuthRoute = parseAuthRouteFromLocation();

  const [activePopover, setActivePopover] = useState<DockPopoverId>('none');
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [authHydrated, setAuthHydrated] = useState(false);
  const [authRouteMode, setAuthRouteMode] = useState<AuthPageMode | null>(
    initialAuthRoute.authMode ?? 'vault'
  );
  const [authRedirectTarget, setAuthRedirectTarget] = useState<AuthRedirectTarget>(
    initialAuthRoute.redirectTarget
  );
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(loadPrivacySettings);
  const privacySettingsRef = useRef<PrivacySettings>(privacySettings);
  const [privacyDrawerOpen, setPrivacyDrawerOpen] = useState(false);
  const [localVaultUnlocked, setLocalVaultUnlocked] = useState<boolean>(() =>
    isLocalVaultUnlocked()
  );
  const [localVaultHasPassphrase, setLocalVaultHasPassphrase] = useState<boolean>(() =>
    hasEncryptedLocalVault()
  );
  const [localMessagesByThread, setLocalMessagesByThread] = useState<
    Record<string, ChatMessage[]>
  >({});
  const localMessagesByThreadRef = useRef<Record<string, ChatMessage[]>>({});
  const [accountUser, setAccountUser] = useState<EonAccountUser | null>(null);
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
  const [soundOpen, setSoundOpen] = useState(false);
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
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<EonSettings>(loadInitialSettings);
  const [avatarMorphInfo, setAvatarMorphInfo] = useState<AvatarMorphSyncInfo | null>(null);
  const [bridgeConfig, setBridgeConfig] = useState<SmartBridgeConfig>(loadSmartBridgeConfig);

  // Private JARVIS Gate: unlocks via on-device AES-256-GCM Local Vault OR single authorized verified owner
  const isAuthorizedFirebaseOwner = Boolean(
    firebaseUser && isAuthorizedOwnerEmail(firebaseUser.email)
  );
  const cloudSyncEligible = Boolean(
    privacySettings.allowCloudSync &&
      privacySettings.posture !== 'airgapped_local' &&
      isAuthorizedFirebaseOwner &&
      firebaseUser?.emailVerified
  );
  const firestoreSessionReady =
    sessionInitProgress.profileReady &&
    sessionInitProgress.loginRecorded &&
    sessionInitProgress.locationInitialized &&
    !sessionInitProgress.error;

  const isSessionUnlocked = Boolean(
    localVaultUnlocked ||
      (authHydrated &&
        isAuthorizedFirebaseOwner &&
        firebaseUser?.emailVerified &&
        (!cloudSyncEligible || firestoreSessionReady))
  );

  const authGateStage: AuthGateStage | null = localVaultUnlocked
    ? null
    : !authHydrated
      ? 'hydrating'
      : !firebaseUser
        ? 'unauthenticated'
        : !isAuthorizedFirebaseOwner
          ? 'unauthorized_owner'
          : !firebaseUser.emailVerified
            ? 'unverified'
            : cloudSyncEligible && !firestoreSessionReady
              ? 'initializing'
              : null;

  // Awakening Intro starts paused until the verified user unlocks the session
  const [introActive, setIntroActive] = useState<boolean>(false);
  const [introProgress, setIntroProgress] = useState(0);
  const [introPhaseLabel, setIntroPhaseLabel] = useState('Neural Particle Convergence');
  const [skipIntroNonce, setSkipIntroNonce] = useState(0);
  const [replayIntroNonce, setReplayIntroNonce] = useState(0);
  const [musicAutoplayBlocked, setMusicAutoplayBlocked] = useState(false);
  const [visualMode, setVisualMode] = useState<EonVisualMode>('ai_intelligence');
  const [lastCosmicEvent, setLastCosmicEvent] = useState<string | null>(null);

  // Spatial Inspection & 3D Avatar Asset State (granado_espada_meriel_3d_model_extract / uploaded .glb/.gltf)
  const [selectedNode, setSelectedNode] = useState<SpatialNode | null>(null);
  const [customAvatarAsset, setCustomAvatarAsset] = useState<CustomAvatarAsset | null>(null);
  const [defaultModelFilename, setDefaultModelFilename] = useState<string | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);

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
  const [studioDirection, setStudioDirection] = useState<number>(1);
  const lastVoiceTurnSpeakerRef = useRef<'user' | 'agent' | null>(null);
  const liveUserFullTurnRef = useRef('');
  const liveAgentFullTurnRef = useRef('');
  const liveUserLastSegIdxRef = useRef(0);
  const liveAgentLastSegIdxRef = useRef(0);
  const activeStudioIndexRef = useRef(0);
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
  const avatarScreenPosRef = useRef<AvatarScreenAnchor>({ x: 0, y: 0, visible: false });
  const cameraActionRef = useRef<HologramCameraActions | null>(null);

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
  const habitsRef = useRef<HabitEvent[]>(habits);
  const tasksRef = useRef<TaskItem[]>(tasks);
  const eventsRef = useRef<CalendarEventItem[]>(events);
  const sheetRowsRef = useRef<SheetTaskRow[]>(sheetRows);
  const chatThreadsRef = useRef<ChatThread[]>(chatThreads);
  const localVaultUnlockedRef = useRef<boolean>(localVaultUnlocked);

  useEffect(() => {
    privacySettingsRef.current = privacySettings;
    savePrivacySettings(privacySettings);
    if (!privacySettings.allowLocationCapture && locationAutoCaptureRef.current) {
      locationAutoCaptureRef.current = false;
      setLocationAutoCapture(false);
    }
  }, [privacySettings]);

  useEffect(() => {
    localMessagesByThreadRef.current = localMessagesByThread;
  }, [localMessagesByThread]);
  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);
  useEffect(() => {
    habitsRef.current = habits;
  }, [habits]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);
  useEffect(() => {
    sheetRowsRef.current = sheetRows;
  }, [sheetRows]);
  useEffect(() => {
    chatThreadsRef.current = chatThreads;
  }, [chatThreads]);
  useEffect(() => {
    localVaultUnlockedRef.current = localVaultUnlocked;
  }, [localVaultUnlocked]);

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
    musicCtrlRef.current?.setVolume(settings.musicVolume);
    musicCtrlRef.current?.setMuted(settings.musicMuted);
    musicCtrlRef.current?.setDuckMode(settings.musicDuckMode);

    // Debounced Firestore sync of assistant preferences only when Cloud Sync is explicitly enabled by the owner
    const activeFbUser = firebaseUserRef.current;
    const curPrivacy = privacySettingsRef.current;
    if (
      curPrivacy.allowCloudSync &&
      curPrivacy.posture !== 'airgapped_local' &&
      activeFbUser &&
      activeFbUser.emailVerified &&
      isAuthorizedOwnerEmail(activeFbUser.email) &&
      isSessionUnlockedRef.current &&
      !applyingCloudPatchRef.current
    ) {
      if (prefSyncTimerRef.current) {
        window.clearTimeout(prefSyncTimerRef.current);
      }
      prefSyncTimerRef.current = window.setTimeout(() => {
        const latestUser = firebaseUserRef.current;
        const latestPrivacy = privacySettingsRef.current;
        if (
          !latestPrivacy.allowCloudSync ||
          latestPrivacy.posture === 'airgapped_local' ||
          !latestUser ||
          !latestUser.emailVerified ||
          !isAuthorizedOwnerEmail(latestUser.email) ||
          !isSessionUnlockedRef.current
        ) {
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

  // Build snapshot of all on-device private state for AES-256-GCM Local Vault persistence
  const buildCurrentVaultSnapshot = useCallback((): LocalVaultPayload => {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      threads: chatThreadsRef.current,
      messagesByThread: localMessagesByThreadRef.current,
      preferences: preferencesRef.current,
      habits: habitsRef.current,
      routines: routinesRef.current,
      presets: presetsRef.current,
      tasks: tasksRef.current,
      events: eventsRef.current,
      sheetRows: sheetRowsRef.current,
      smartRoom: smartRoomRef.current,
    };
  }, []);

  // Hydrate React state from a decrypted AES-256-GCM Local Vault payload
  const hydrateFromVaultPayload = useCallback((payload: LocalVaultPayload) => {
    const restoredThreads = Array.isArray(payload.threads) ? payload.threads : [];
    const restoredByThread = payload.messagesByThread || {};
    setChatThreads(restoredThreads);
    setLocalMessagesByThread(restoredByThread);
    localMessagesByThreadRef.current = restoredByThread;
    if (Array.isArray(payload.preferences)) setPreferences(payload.preferences);
    if (Array.isArray(payload.habits)) setHabits(payload.habits);
    if (Array.isArray(payload.routines)) setRoutines(payload.routines);
    if (Array.isArray(payload.presets) && payload.presets.length > 0) setPresets(payload.presets);
    if (Array.isArray(payload.tasks)) setTasks(payload.tasks);
    if (Array.isArray(payload.events)) setEvents(payload.events);
    if (Array.isArray(payload.sheetRows)) setSheetRows(payload.sheetRows);
    if (payload.smartRoom) setSmartRoom(payload.smartRoom);

    if (restoredThreads.length > 0) {
      const firstId = restoredThreads[0].id;
      activeChatThreadIdRef.current = firstId;
      setActiveChatThreadId(firstId);
      const firstMsgs = restoredByThread[firstId];
      setMessages(firstMsgs && firstMsgs.length > 0 ? firstMsgs : [createWelcomeMessage()]);
    } else {
      activeChatThreadIdRef.current = null;
      setActiveChatThreadId(null);
      setMessages([createWelcomeMessage()]);
    }
  }, []);

  // Debounced AES-256-GCM encrypted vault auto-save whenever vault is unlocked
  const vaultSaveTimerRef = useRef<number | null>(null);
  useEffect(() => {
    if (!localVaultUnlocked || !isLocalVaultUnlocked()) return;
    if (vaultSaveTimerRef.current) {
      window.clearTimeout(vaultSaveTimerRef.current);
    }
    vaultSaveTimerRef.current = window.setTimeout(() => {
      void saveToEncryptedLocalVault(buildCurrentVaultSnapshot());
    }, 600);
    return () => {
      if (vaultSaveTimerRef.current) {
        window.clearTimeout(vaultSaveTimerRef.current);
      }
    };
  }, [
    localVaultUnlocked,
    chatThreads,
    localMessagesByThread,
    preferences,
    habits,
    routines,
    presets,
    tasks,
    events,
    sheetRows,
    smartRoom,
    buildCurrentVaultSnapshot,
  ]);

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
      setActivePopover('none');
      setAccountMenuOpen(false);
      setMobileMoreOpen(false);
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
      setSoundOpen(false);
      return;
    }

    setAuthRouteMode(null);
    if (!hasUnlockedOnceRef.current) {
      hasUnlockedOnceRef.current = true;
      if (authRedirectTarget && authRedirectTarget !== 'assistant') {
        setGmailOpen(authRedirectTarget === 'gmail');
        setPlannerOpen(authRedirectTarget === 'sheets');
        if (authRedirectTarget === 'sheets') setPlannerTab('sheets');
        setChatOpen(authRedirectTarget === 'chat');
        setRoomOpen(authRedirectTarget === 'room');
        setRadarOpen(authRedirectTarget === 'explore');
        setBrainOpen(authRedirectTarget === 'brain');
        setSoundOpen(authRedirectTarget === 'sound');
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

  // Keep avatar behavior state & voice-aware music auto-ducking synced
  useEffect(() => {
    const isSpeaking =
      voiceStatus === 'speaking' || speakingMessageId !== null || testingVoice;
    if (isSpeaking) {
      avatarStateRef.current =
        activePreset.turbulence > 0.72 ? 'high_energy' : 'speaking';
      musicCtrlRef.current?.setVoiceDuckState('speaking');
    } else if (chatBusy || fastBusy) {
      avatarStateRef.current = 'thinking';
      musicCtrlRef.current?.setVoiceDuckState('normal');
    } else if (voiceStatus === 'listening') {
      avatarStateRef.current = 'listening';
      musicCtrlRef.current?.setVoiceDuckState('listening');
    } else {
      avatarStateRef.current = 'idle';
      musicCtrlRef.current?.setVoiceDuckState('normal');
    }
  }, [voiceStatus, speakingMessageId, testingVoice, chatBusy, fastBusy, activePreset.turbulence]);

  // Cleanup custom GLB/GLTF blob URLs (and companion .bin/texture URLs) on unmount or swap
  useEffect(() => {
    return () => {
      if (customAvatarAsset) {
        URL.revokeObjectURL(customAvatarAsset.url);
        if (customAvatarAsset.resourceMap) {
          for (const blobUrl of Object.values(customAvatarAsset.resourceMap)) {
            URL.revokeObjectURL(blobUrl);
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

  const isPrivateLocalStorageOnly = useCallback(() => {
    const p = privacySettingsRef.current;
    return p.posture !== 'connected_private' || !p.allowCloudSync;
  }, []);

  const refreshMemory = useCallback(async () => {
    if (isPrivateLocalStorageOnly()) return;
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
  }, [isPrivateLocalStorageOnly]);

  const handleAddPreference = useCallback(
    async (key: string, value: string, category: AdaptivePreference['category']) => {
      if (isPrivateLocalStorageOnly()) {
        const cleanKey = key.trim().slice(0, 60);
        const cleanVal = value.trim().slice(0, 140);
        if (!cleanKey || !cleanVal) return;
        const nowIso = new Date().toISOString();
        setPreferences((prev) => {
          const idx = prev.findIndex((p) => p.key.toLowerCase() === cleanKey.toLowerCase());
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = { ...copy[idx], value: cleanVal, category, updatedAt: nowIso };
            return copy;
          }
          return [
            {
              id: `local-pref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              key: cleanKey,
              value: cleanVal,
              category,
              confidence: 0.92,
              updatedAt: nowIso,
            },
            ...prev,
          ];
        });
        showToast(`Saved privately on-device: ${cleanKey}`);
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
    [isPrivateLocalStorageOnly, refreshMemory, showToast]
  );

  const handleDeletePreference = useCallback(
    async (id: string) => {
      if (isPrivateLocalStorageOnly()) {
        setPreferences((prev) => prev.filter((p) => p.id !== id));
        return;
      }
      const resp = await fetch(`/api/memory/preference/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        await refreshMemory();
      }
    },
    [isPrivateLocalStorageOnly, refreshMemory]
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

      if (isPrivateLocalStorageOnly()) {
        const localRoutine: LearnedRoutine = {
          id: `local-rtn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: routine.name,
          triggerPhrase: routine.triggerPhrase,
          description: routine.description,
          focusNote: routine.focusNote,
          isAiSuggested: true,
          devicePatch,
          runCount: 0,
        };
        setRoutines((prev) => [localRoutine, ...prev]);
        showToast(`Saved routine privately: ${routine.name}`);
        return;
      }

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
    [isPrivateLocalStorageOnly, refreshMemory, showToast]
  );

  const handleDeleteRoutine = useCallback(
    async (id: string) => {
      if (isPrivateLocalStorageOnly()) {
        setRoutines((prev) => prev.filter((r) => r.id !== id));
        showToast('Routine removed');
        return;
      }
      const resp = await fetch(`/api/routines/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (resp.ok) {
        await refreshMemory();
        showToast('Routine removed');
      }
    },
    [isPrivateLocalStorageOnly, refreshMemory, showToast]
  );

  const refreshPresets = useCallback(async () => {
    if (isPrivateLocalStorageOnly()) return;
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
  }, [isPrivateLocalStorageOnly]);

  const logHabitEvent = useCallback(
    async (action: string, category: HabitEvent['category'], detail: string) => {
      if (isPrivateLocalStorageOnly()) {
        const nowDate = new Date();
        const entry: HabitEvent = {
          id: `local-hab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowDate.toISOString(),
          hourOfDay: nowDate.getHours(),
          action: action.slice(0, 90),
          category,
          detail: detail.slice(0, 140),
        };
        setHabits((prev) => [entry, ...prev].slice(0, 80));
        return;
      }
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
    [isPrivateLocalStorageOnly, refreshMemory]
  );

  useEffect(() => {
    if (privacySettings.posture === 'connected_private' && privacySettings.allowCloudSync) {
      void refreshPresets();
      void refreshMemory();
    }
  }, [privacySettings.posture, privacySettings.allowCloudSync, refreshPresets, refreshMemory]);

  // Keyboard shortcut 'H' for Zen / Cinema dock collapse (disabled while auth gate is locked)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSessionUnlockedRef.current) return;
      if (
        e.key.toLowerCase() === 'h' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        setDockCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

      if (targetSheetId) {
        try {
          const sheetData = await fetchSheetTasks(targetSheetId);
          setSpreadsheetTitle(sheetData.spreadsheetTitle);
          setSpreadsheetUrl(sheetData.spreadsheetUrl);
          setSheetRows(sheetData.rows);
        } catch {
          // Saved sheet ID may have been deleted or belong to a different Google account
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
    const unsubscribeSession = subscribeToAuthSession((fbUser, mapped) => {
      setFirebaseUser(fbUser);
      setAuthHydrated(true);
      if (fbUser) {
        setAccountUser(mapped);
        if (mapped?.provider === 'google') {
          setGoogleUser(fbUser);
        }
      } else {
        setGoogleUser(null);
        setGoogleConnected(false);
        setCloudSyncActive(false);
        setVerificationNote(null);
        if (!localVaultUnlockedRef.current) {
          hasUnlockedOnceRef.current = false;
          setAccountUser(null);
          setAuthRouteMode((prev) => prev ?? 'vault');
        }
      }
    });

    const unsubscribeWorkspace = initGoogleAuth(
      (user) => {
        if (!isAuthorizedOwnerEmail(user.email)) {
          return;
        }
        setGoogleUser(user);
        setGoogleConnected(true);
        setFirebaseUser(user);
        setAccountUser(mapFirebaseUserToAccount(user));
        setAuthHydrated(true);
        if (
          privacySettingsRef.current.allowGoogleWorkspace &&
          privacySettingsRef.current.posture !== 'airgapped_local'
        ) {
          void syncGoogleWorkspaceData();
        }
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

  // Opt-in Firestore cloud sync ONLY when explicitly enabled in Privacy Shield by the single verified owner
  useEffect(() => {
    if (!cloudSyncEligible || !firebaseUser) {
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
  }, [cloudSyncEligible, firebaseUser, verificationNonce, sessionInitNonce]);

  // Active AI chat thread loader: uses Encrypted Local Vault in Private Mode, or Firestore when Cloud Sync is opted-in
  useEffect(() => {
    if (!activeChatThreadId) {
      setChatMessagesLoading(false);
      return;
    }

    if (!cloudSyncEligible || !firebaseUser) {
      setChatMessagesLoading(false);
      const localMsgs = localMessagesByThreadRef.current[activeChatThreadId];
      if (localMsgs && localMsgs.length > 0) {
        setMessages(localMsgs);
      } else if (!chatBusyRef.current) {
        setMessages([createWelcomeMessage()]);
      }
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
  }, [cloudSyncEligible, firebaseUser, activeChatThreadId]);

  const handleGoogleSignIn = async (): Promise<EonAccountUser | null> => {
    if (privacySettingsRef.current.posture === 'airgapped_local') {
      const msg = 'Google Sign-In is disabled in Air-Gapped Local Mode. Switch posture in Privacy Shield first.';
      setWorkspaceError(msg);
      showToast(msg);
      throw new Error(msg);
    }
    setAuthLoading(true);
    setWorkspaceError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      if (!isAuthorizedOwnerEmail(res.user.email)) {
        await Promise.all([signOutGoogleWorkspace(), logoutEmailAccount()]).catch(() => {});
        throw new Error('This Private JARVIS instance is locked to its single authorized owner.');
      }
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
      if (privacySettingsRef.current.allowGoogleWorkspace) {
        await syncGoogleWorkspaceData();
        showToast(`Signed in as ${mapped.displayName} · Workspace connected`);
      } else {
        showToast(`Owner verified: ${mapped.displayName} · Strict Private Mode active`);
      }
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
      if (enabled && privacySettingsRef.current.posture === 'airgapped_local') {
        showToast('GPS capture is disabled in Air-Gapped Local Mode.');
        return;
      }
      setPrivacySettings((prev) => ({ ...prev, allowLocationCapture: enabled }));
      setLocationAutoCapture(enabled);
      locationAutoCaptureRef.current = enabled;
      try {
        window.localStorage.setItem(LOCATION_AUTOCAPTURE_STORAGE_KEY, String(enabled));
      } catch {
        // ignore storage errors
      }
      if (
        privacySettingsRef.current.allowCloudSync &&
        firebaseUser &&
        firebaseUser.emailVerified &&
        isAuthorizedOwnerEmail(firebaseUser.email) &&
        isSessionUnlockedRef.current
      ) {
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
    if (
      privacySettingsRef.current.posture === 'airgapped_local' ||
      !privacySettingsRef.current.allowLocationCapture
    ) {
      setLocationError('Location capture is blocked by Privacy Shield. Enable GPS Capture in Privacy Shield first.');
      return;
    }
    if (!privacySettingsRef.current.allowCloudSync || !firebaseUser || !firebaseUser.emailVerified) {
      setLocationError('Enable Optional Cloud Sync in Privacy Shield with your verified owner account to save cloud location history.');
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
      lockLocalVault();
      await Promise.all([signOutGoogleWorkspace(), logoutEmailAccount()]);
    } catch {
      // Proceed with local session cleanup even if sign-out network request fails
    }
    hasUnlockedOnceRef.current = false;
    setLocalVaultUnlocked(false);
    setPrivacyDrawerOpen(false);
    setFirebaseUser(null);
    setGoogleUser(null);
    setGoogleConnected(false);
    setCloudSyncActive(false);
    setAccountUser(null);
    setVerificationNote(null);
    setAuthRouteMode('vault');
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
    setLocalMessagesByThread({});
    localMessagesByThreadRef.current = {};
    setActiveChatThreadId(null);
    activeChatThreadIdRef.current = null;
    setMessages([createWelcomeMessage()]);
    localPulseFormatsRef.current.clear();
    showToast('AEON Vault locked and signed out');
  };

  // --- Private JARVIS Local Vault & Privacy Shield Handlers ---
  const handleUnlockLocalVault = useCallback(
    async (passphrase: string, airGapped: boolean) => {
      if (hasEncryptedLocalVault()) {
        const decrypted = await unlockEncryptedLocalVault(passphrase);
        hydrateFromVaultPayload(decrypted);
      } else {
        await createEncryptedLocalVault(passphrase, buildCurrentVaultSnapshot());
        setLocalVaultHasPassphrase(true);
      }

      if (airGapped) {
        setPrivacySettings((prev) => applyPosturePreset(prev, 'airgapped_local'));
      }

      setLocalVaultUnlocked(true);
      localVaultUnlockedRef.current = true;
      setAccountUser((prev) =>
        prev ?? {
          id: 'local-vault-owner',
          email: 'AES-256-GCM Local Vault',
          displayName: 'Private Owner',
          provider: 'local_vault',
          emailVerified: true,
          createdAt: new Date().toISOString(),
        }
      );
      showToast(
        airGapped
          ? 'Local Vault unlocked · 100% Air-Gapped Local Mode active'
          : 'AES-256-GCM Local Vault unlocked · Zero external sharing'
      );
    },
    [buildCurrentVaultSnapshot, hydrateFromVaultPayload, showToast]
  );

  const handleSetVaultPassphrase = useCallback(
    async (passphrase: string) => {
      await createEncryptedLocalVault(passphrase, buildCurrentVaultSnapshot());
      setLocalVaultHasPassphrase(true);
      setLocalVaultUnlocked(true);
      localVaultUnlockedRef.current = true;
      showToast('Local Vault encrypted with AES-256-GCM');
    },
    [buildCurrentVaultSnapshot, showToast]
  );

  const handleLockVault = useCallback(() => {
    void handleGoogleSignOut();
  }, []);

  const handleExportEncryptedVault = useCallback(() => {
    const raw = exportEncryptedVaultRaw();
    if (!raw) {
      showToast('Set a vault passphrase first to export an encrypted .aeonvault backup.');
      return;
    }
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aeon-private-vault-${new Date().toISOString().slice(0, 10)}.aeonvault`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported AES-256-GCM encrypted .aeonvault backup');
  }, [showToast]);

  const handleImportEncryptedVault = useCallback(
    async (rawJson: string, passphrase: string) => {
      const payload = await importEncryptedVaultBackup(rawJson, passphrase);
      hydrateFromVaultPayload(payload);
      setLocalVaultHasPassphrase(true);
      setLocalVaultUnlocked(true);
      localVaultUnlockedRef.current = true;
      showToast('Decrypted and restored .aeonvault backup locally');
    },
    [hydrateFromVaultPayload, showToast]
  );

  const handlePanicWipe = useCallback(async () => {
    panicWipeAllLocalVaultData();
    setLocalVaultHasPassphrase(false);
    setPrivacySettings(loadPrivacySettings());
    setPreferences([]);
    setHabits([]);
    setRoutines([]);
    setPresets([INITIAL_PRESET]);
    setActivePreset(INITIAL_PRESET);
    setSmartRoom(INITIAL_SMART_ROOM);
    await handleGoogleSignOut();
    showToast('Panic Wipe complete — all local encrypted data erased');
  }, [showToast]);

  const handleSelectPrivacyPosture = useCallback(
    (posture: PrivacyPosture) => {
      setPrivacySettings((prev) => applyPosturePreset(prev, posture));
      if (posture === 'airgapped_local') {
        liveVoiceRef.current?.disconnect();
        showToast('Air-Gapped Local Mode active — zero cloud data sent');
      } else if (posture === 'strict_private') {
        showToast('Strict Private Mode active — local vault only, ephemeral AI');
      } else {
        showToast('Private + Tools posture active — customize individual permissions below');
      }
    },
    [showToast]
  );

  const handleUpdatePrivacySettings = useCallback((patch: Partial<PrivacySettings>) => {
    setPrivacySettings((prev) => {
      const next: PrivacySettings = {
        ...prev,
        ...patch,
        allowMultiUserRoom: false,
      };
      if (patch.allowLocationCapture !== undefined) {
        setLocationAutoCapture(patch.allowLocationCapture);
        locationAutoCaptureRef.current = patch.allowLocationCapture;
      }
      return next;
    });
  }, []);

  // Inactivity Auto-Lock Vault Timer
  useEffect(() => {
    if (!isSessionUnlocked || privacySettings.autoLockMinutes <= 0) return;
    const timeoutMs = privacySettings.autoLockMinutes * 60_000;
    let timer = window.setTimeout(() => {
      handleLockVault();
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        handleLockVault();
      }, timeoutMs);
    };

    window.addEventListener('pointerdown', resetTimer, { passive: true });
    window.addEventListener('keydown', resetTimer, { passive: true });
    window.addEventListener('touchstart', resetTimer, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
      window.removeEventListener('touchstart', resetTimer);
    };
  }, [isSessionUnlocked, privacySettings.autoLockMinutes, handleLockVault]);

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

  // Update Smart Room + broadcast only if Room explicitly allowed + optional Smart Bridge dispatch
  const handleUpdateSmartRoom = useCallback(
    (next: SmartRoomState, logAction?: string, logDetail?: string) => {
      setSmartRoom(next);
      roomSocketRef.current?.emitSmartRoom(next);
      if (logAction) {
        void logHabitEvent(logAction, 'room', logDetail || '');
      }
      const cfg = bridgeConfigRef.current;
      const privacy = privacySettingsRef.current;
      if (
        privacy.allowSmartBridgeWebhooks &&
        privacy.posture !== 'airgapped_local' &&
        cfg.autoSyncToggles &&
        cfg.webhookUrl.trim()
      ) {
        void triggerSmartBridgeWebhook(
          cfg,
          {
            event: 'smart_room_update',
            action: logAction || 'Room updated',
            detail: logDetail || '',
            smartRoom: next,
          },
          buildPrivacyRequestHeaders(privacy)
        ).catch(() => {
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

      if (isPrivateLocalStorageOnly()) {
        setRoutines((prev) =>
          prev.map((r) => (r.id === routine.id ? { ...r, runCount: r.runCount + 1 } : r))
        );
      } else {
        void fetch(`/api/routines/${encodeURIComponent(routine.id)}/run`, {
          method: 'POST',
        }).then(() => refreshMemory());
      }

      const cfg = bridgeConfigRef.current;
      if (cfg.routineNotifications) {
        sendEonNotification(
          `AEON · ${routine.name}`,
          routine.description || 'Smart Room routine activated.'
        );
      }
      const privacy = privacySettingsRef.current;
      if (
        privacy.allowSmartBridgeWebhooks &&
        privacy.posture !== 'airgapped_local' &&
        cfg.webhookUrl.trim()
      ) {
        void triggerSmartBridgeWebhook(
          cfg,
          {
            event: 'routine_triggered',
            routineName: routine.name,
            smartRoom: merged,
          },
          buildPrivacyRequestHeaders(privacy)
        ).catch(() => {});
      }

      showToast(`Routine active: ${routine.name}`);
    },
    [isPrivateLocalStorageOnly, refreshMemory, showToast]
  );

  // Stage explicit confirmation modal before any Workspace mutation
  const handleStageMutation = useCallback((mutation: Omit<PendingWorkspaceMutation, 'id'>) => {
    setPendingMutation({
      ...mutation,
      id: `mut-${Date.now().toString(36)}`,
    });
  }, []);

  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    setMutationBusy(true);
    setWorkspaceError(null);
    const { type, payload, requiresGoogleAuth } = pendingMutation;

    try {
      if (type === 'create_sheet') {
        const title = String(payload.title || 'EON — Daily Tasks');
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
          const prefCat = (
            args.category === 'room' ||
            args.category === 'schedule' ||
            args.category === 'style'
              ? args.category
              : 'habit'
          ) as AdaptivePreference['category'];
          if (isPrivateLocalStorageOnly() && prefKey && prefVal) {
            void handleAddPreference(prefKey, prefVal, prefCat);
          } else {
            void refreshMemory();
          }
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
            setMessages((prev) => [
              ...prev.filter((m) => m.id !== 'welcome-1'),
              userPfMsg,
              assistantPfMsg,
            ]);

            const fbUser = firebaseUserRef.current;
            const privacy = privacySettingsRef.current;
            const shouldCloudSync = Boolean(
              privacy.allowCloudSync &&
                privacy.posture !== 'airgapped_local' &&
                fbUser &&
                fbUser.emailVerified &&
                isAuthorizedOwnerEmail(fbUser.email)
            );
            let targetId = activeChatThreadIdRef.current;
            if (!targetId) {
              targetId = createChatThreadId();
              skipNextThreadLoaderRef.current = true;
              hasAutoSelectedInitialThreadRef.current = true;
              activeChatThreadIdRef.current = targetId;
              setActiveChatThreadId(targetId);
            }
            const threadIdToSave = targetId;
            setLocalMessagesByThread((prev) => ({
              ...prev,
              [threadIdToSave]: [...(prev[threadIdToSave] || []), userPfMsg, assistantPfMsg],
            }));
            setChatThreads((prev) => {
              const nowIso = new Date().toISOString();
              const existing = prev.find((t) => t.id === threadIdToSave);
              if (existing) {
                return [
                  {
                    ...existing,
                    lastMode: 'pulse_format',
                    lastMessagePreview: pfResult.formattedText.slice(0, 110),
                    messageCount: existing.messageCount + 2,
                    updatedAt: nowIso,
                  },
                  ...prev.filter((t) => t.id !== threadIdToSave),
                ];
              }
              return [
                {
                  id: threadIdToSave,
                  ownerId: firebaseUserRef.current?.uid || 'local-vault-owner',
                  title: pfResult.originalText.slice(0, 48) || 'Pulse Format',
                  lastMode: 'pulse_format',
                  lastMessagePreview: pfResult.formattedText.slice(0, 110),
                  messageCount: 2,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
                ...prev,
              ];
            });
            if (shouldCloudSync && fbUser) {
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
      handleAddPreference,
      handlePatchPreset,
      handleRunRoutine,
      handleSelectVisualMode,
      handleStageMutation,
      handleUpdateSmartRoom,
      isPrivateLocalStorageOnly,
      refreshMemory,
    ]
  );

  // Collaborative Room WebSocket Lifecycle (BLOCKED by default in Private JARVIS Mode)
  useEffect(() => {
    if (
      !isSessionUnlocked ||
      !privacySettings.allowMultiUserRoom ||
      privacySettings.posture !== 'connected_private'
    ) {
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
  }, [
    roomId,
    initialPresetParam,
    isSessionUnlocked,
    privacySettings.allowMultiUserRoom,
    privacySettings.posture,
  ]);

  // Helper to record a chat message into on-device Local Vault threads
  const recordLocalThreadMessage = useCallback(
    (threadId: string, message: ChatMessage, titleHint?: string) => {
      setLocalMessagesByThread((prev) => {
        const list = prev[threadId] || [];
        if (list.some((m) => m.id === message.id)) return prev;
        return { ...prev, [threadId]: [...list, message] };
      });
      setChatThreads((prev) => {
        const nowIso = new Date().toISOString();
        const existing = prev.find((t) => t.id === threadId);
        if (existing) {
          return [
            {
              ...existing,
              lastMode: message.mode,
              lastMessagePreview: message.text.slice(0, 110),
              messageCount: existing.messageCount + 1,
              updatedAt: nowIso,
            },
            ...prev.filter((t) => t.id !== threadId),
          ];
        }
        const derivedTitle = (titleHint || message.text).trim().replace(/\s+/g, ' ').slice(0, 48);
        return [
          {
            id: threadId,
            ownerId: firebaseUserRef.current?.uid || 'local-vault-owner',
            title: derivedTitle || 'Private Conversation',
            lastMode: message.mode,
            lastMessagePreview: message.text.slice(0, 110),
            messageCount: 1,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...prev,
        ];
      });
    },
    []
  );

  // Silently commit completed Live Voice turns to Local Vault history (& opt-in Firestore)
  const commitVoiceTurnToHistory = useCallback(
    (speaker: 'user' | 'agent') => {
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

      const seq = Date.now() + (speaker === 'agent' ? 1 : 0);
      const voiceMsg: ChatMessage = {
        id: `voice-${speaker === 'user' ? 'u' : 'a'}-${seq}-${Math.random().toString(36).slice(2, 6)}`,
        role: speaker === 'user' ? 'user' : 'assistant',
        text: rawText,
        mode: 'companion',
        timestamp: new Date(seq).toISOString(),
        sequence: seq,
      };

      let targetThreadId = activeChatThreadIdRef.current;
      if (!targetThreadId) {
        targetThreadId = createChatThreadId();
        skipNextThreadLoaderRef.current = true;
        hasAutoSelectedInitialThreadRef.current = true;
        activeChatThreadIdRef.current = targetThreadId;
        setActiveChatThreadId(targetThreadId);
      }

      setMessages((prev) => [...prev.filter((m) => m.id !== 'welcome-1'), voiceMsg]);
      recordLocalThreadMessage(
        targetThreadId,
        voiceMsg,
        speaker === 'user' ? rawText : undefined
      );

      const fbUser = firebaseUserRef.current;
      const privacy = privacySettingsRef.current;
      if (
        privacy.allowCloudSync &&
        privacy.posture !== 'airgapped_local' &&
        fbUser &&
        fbUser.emailVerified &&
        isAuthorizedOwnerEmail(fbUser.email) &&
        isSessionUnlockedRef.current
      ) {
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
    },
    [recordLocalThreadMessage]
  );

  const flushAllVoiceTurnsToHistory = useCallback(() => {
    commitVoiceTurnToHistory('user');
    commitVoiceTurnToHistory('agent');
  }, [commitVoiceTurnToHistory]);

  // Live Voice Client Lifecycle (gemini-3.8-live + shared TTS audio bus)
  useEffect(() => {
    const voice = new LiveVoiceClient({
      onStatusChange: (status, detail) => {
        setVoiceStatus(status);
        if (detail !== undefined) setVoiceStatusText(detail);
        if (status === 'idle') {
          flushAllVoiceTurnsToHistory();
          setSpeakingMessageId(null);
          setTestingVoice(false);
        }
      },
      onInputTranscript: (text) => {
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
      },
      onOutputTranscript: (text) => {
        const startsNewAgentTurn = lastVoiceTurnSpeakerRef.current === 'user';
        if (startsNewAgentTurn) {
          commitVoiceTurnToHistory('user');
          liveAgentFullTurnRef.current = '';
          liveAgentLastSegIdxRef.current = 0;
        }
        lastVoiceTurnSpeakerRef.current = 'agent';
        liveAgentFullTurnRef.current = `${liveAgentFullTurnRef.current}${text}`;
        setLiveAgentFullPreview(liveAgentFullTurnRef.current);

        const { sentence, sentenceIndex } = extractActiveSentence(liveAgentFullTurnRef.current);
        setLiveAgentLine(sentence);
        if (sentenceIndex !== liveAgentLastSegIdxRef.current) {
          liveAgentLastSegIdxRef.current = sentenceIndex;
          setLiveAgentSentenceKey((k) => k + 1);
        }
      },
      onTurnComplete: () => {
        flushAllVoiceTurnsToHistory();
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
    liveVoiceRef.current = voice;

    return () => {
      voice.dispose();
      liveVoiceRef.current = null;
    };
  }, [applyAiToolCalls, commitVoiceTurnToHistory, flushAllVoiceTurnsToHistory, showToast]);

  const startLiveVoiceSession = useCallback(
    async (options?: { initialWakePrompt?: string; seedUserCaption?: string }) => {
      if (!isSessionUnlockedRef.current) return;
      const privacy = privacySettingsRef.current;

      // 100% Air-Gapped Local Mode: never open cloud /ws/live — handle locally on-device
      if (privacy.posture === 'airgapped_local') {
        if (options?.initialWakePrompt && !options.initialWakePrompt.startsWith('The user just woke you up')) {
          const localRes = await runAirGappedLocalChat({
            messages: [{ role: 'user', text: options.initialWakePrompt }],
            endpoint: privacy.localLlmEndpoint,
            model: privacy.localLlmModel,
            tone: settingsRef.current.conversationTone || 'adaptive',
            smartRoom: smartRoomRef.current,
            activePreset: activePresetRef.current,
            preferences: preferencesRef.current,
            routines: routinesRef.current,
            tasks: tasksRef.current,
            events: eventsRef.current,
            history: messagesRef.current,
          });
          if (localRes.toolCalls.length > 0) {
            applyAiToolCalls(localRes.toolCalls);
          }
          void liveVoiceRef.current?.speakWithBrowserSpeech(localRes.text);
          showToast(localRes.text.slice(0, 96));
        } else {
          const reply = 'AEON is awake in 100% Air-Gapped Local Mode. Say AEON followed by a command, or type in private chat.';
          void liveVoiceRef.current?.speakWithBrowserSpeech(reply);
          showToast('Air-Gapped Local Mode — cloud live voice is blocked; local voice & Ollama active');
        }
        return;
      }

      wakeWordRef.current?.setPaused(true);
      lastVoiceTurnSpeakerRef.current = null;
      liveUserFullTurnRef.current = '';
      liveAgentFullTurnRef.current = '';
      liveUserLastSegIdxRef.current = 0;
      liveAgentLastSegIdxRef.current = 0;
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
            initialWakePrompt: options?.initialWakePrompt,
            privateMode: privacy.posture !== 'connected_private' || !privacy.allowCloudSync,
          }
        );
      } catch (err) {
        setVoiceStatus('error');
        setVoiceStatusText(
          err instanceof Error ? err.message : 'Unable to start Live Voice right now.'
        );
      }
    },
    [applyAiToolCalls, roomId, showToast]
  );

  const handleToggleVoice = async () => {
    if (!isSessionUnlockedRef.current) return;
    if (
      voiceStatus === 'listening' ||
      voiceStatus === 'speaking' ||
      voiceStatus === 'connecting'
    ) {
      flushAllVoiceTurnsToHistory();
      liveVoiceRef.current?.disconnect();
      lastVoiceTurnSpeakerRef.current = null;
      setLiveUserLine('');
      setLiveAgentLine('');
      return;
    }
    await startLiveVoiceSession();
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
            ? 'Live transcription on — showing what EON hears'
            : 'Live transcription enabled — start Talk to see what EON hears'
          : 'Live voice transcription hidden'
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

        // Air-Gapped Local Mode: zero cloud TTS calls — use local on-device browser speech synthesis
        if (privacySettingsRef.current.posture === 'airgapped_local') {
          await tryBrowserFallback(false);
          return;
        }

        // If free-tier daily quota was already exhausted this session, go straight to browser speech
        if (ttsQuotaFallbackRef.current) {
          await tryBrowserFallback(false);
          return;
        }

        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildPrivacyRequestHeaders(privacySettingsRef.current),
          },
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
    setActivePopover('none');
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
        setLastCosmicEvent(label);
        showToast(`Cosmic Event: ${label}`);
      }
    },
    [showToast]
  );

  const persistChatMessageIfSynced = useCallback(
    async (threadId: string | null, message: ChatMessage, titleHint?: string) => {
      if (!threadId) return;
      recordLocalThreadMessage(threadId, message, titleHint);
      const fbUser = firebaseUserRef.current;
      const privacy = privacySettingsRef.current;
      if (
        !privacy.allowCloudSync ||
        privacy.posture === 'airgapped_local' ||
        !fbUser ||
        !fbUser.emailVerified ||
        !isAuthorizedOwnerEmail(fbUser.email)
      ) {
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
    [recordLocalThreadMessage]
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
      if (!privacySettingsRef.current.allowCloudSync || privacySettingsRef.current.posture === 'airgapped_local') {
        const localMsgs = localMessagesByThreadRef.current[threadId];
        setMessages(localMsgs && localMsgs.length > 0 ? localMsgs : [createWelcomeMessage()]);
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
      if (
        privacySettingsRef.current.allowCloudSync &&
        privacySettingsRef.current.posture !== 'airgapped_local' &&
        fbUser &&
        fbUser.emailVerified &&
        isAuthorizedOwnerEmail(fbUser.email)
      ) {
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
      setLocalMessagesByThread((prev) => {
        const copy = { ...prev };
        delete copy[threadId];
        return copy;
      });
      if (activeChatThreadIdRef.current === threadId) {
        if (remaining.length > 0) {
          activeChatThreadIdRef.current = remaining[0].id;
          setActiveChatThreadId(remaining[0].id);
          const nextMsgs = localMessagesByThreadRef.current[remaining[0].id];
          if (nextMsgs && nextMsgs.length > 0) setMessages(nextMsgs);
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
      if (
        privacySettingsRef.current.allowCloudSync &&
        privacySettingsRef.current.posture !== 'airgapped_local' &&
        fbUser &&
        fbUser.emailVerified &&
        isAuthorizedOwnerEmail(fbUser.email)
      ) {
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

  // Send message to Multi-Turn Chat, Quick Command Bar, Air-Gapped Local Engine, or Pulse Format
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

    // Always maintain a thread ID so private Local Vault & opt-in Cloud threads work identically
    let targetThreadId = activeChatThreadIdRef.current;
    if (!targetThreadId) {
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
    const privacy = privacySettingsRef.current;
    const privacyHeaders = buildPrivacyRequestHeaders(privacy);

    try {
      // 100% Air-Gapped Local Mode: zero external/cloud network calls
      if (privacy.posture === 'airgapped_local') {
        const localRes = await runAirGappedLocalChat({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          endpoint: privacy.localLlmEndpoint,
          model: privacy.localLlmModel,
          tone: settingsRef.current.conversationTone || 'adaptive',
          smartRoom: smartRoomRef.current,
          activePreset: activePresetRef.current,
          preferences: preferencesRef.current,
          routines: routinesRef.current,
          tasks: tasksRef.current,
          events: eventsRef.current,
          history: baseHistory,
        });
        const executedLogs = localRes.toolCalls.length ? applyAiToolCalls(localRes.toolCalls) : [];
        const replySeq = Math.max(Date.now(), nowMs + 1);
        const replyMsg: ChatMessage = {
          id: `a-local-${replySeq}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: localRes.text,
          mode: effectiveMode,
          timestamp: new Date(replySeq).toISOString(),
          sequence: replySeq,
          latencyMs: localRes.latencyMs,
          actions: executedLogs,
        };
        setMessages((prev) => [...prev, replyMsg]);
        await userPersistPromise;
        void persistChatMessageIfSynced(targetThreadId, replyMsg);
        if (modeOverride === 'fast') {
          showToast(replyMsg.text.slice(0, 96));
        }
        return;
      }

      if (effectiveMode === 'pulse_format') {
        const resp = await fetch('/api/pulse-format', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...privacyHeaders,
          },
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
        headers: {
          'Content-Type': 'application/json',
          ...privacyHeaders,
        },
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

  const handleUploadGlb = (filesInput: FileList | File[]) => {
    const fileList = Array.from(filesInput);
    const primaryFile = fileList.find((f) => /\.(glb|gltf)$/i.test(f.name));
    if (!primaryFile) {
      const errMsg = 'Please select a .glb or .gltf 3D model file.';
      setGlbError(errMsg);
      showToast(errMsg);
      return;
    }

    setGlbError(null);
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
      resourceMap: Object.keys(resourceMap).length > 0 ? resourceMap : undefined,
    });
    showToast(`Loading 3D avatar: ${primaryFile.name}`);
  };

  const handleResetGlb = () => {
    setGlbError(null);
    setCustomAvatarAsset(null);
    showToast('Restored default EON avatar configuration');
  };

  const handleOpenOrbFeature = (target: NonNullable<SpatialNode['actionTarget']>) => {
    if (!isSessionUnlockedRef.current) return;
    setSelectedNode(null);
    setActivePopover('none');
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
      handleSelectTopNav('sound');
    }
  };

  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const isEonSpeaking =
    voiceStatus === 'speaking' || speakingMessageId !== null || testingVoice;

  // Screen Wake Lock: automatically keep screen awake while Live Voice session is active
  useEffect(() => {
    if (!isVoiceLive) {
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
  }, [isVoiceLive]);

  type TopNavKey = AuthRedirectTarget;
  const activeTopNav: TopNavKey = gmailOpen
    ? 'gmail'
    : plannerOpen
      ? 'sheets'
      : chatOpen
        ? 'chat'
        : roomOpen
          ? 'room'
          : radarOpen
            ? 'explore'
            : brainOpen
              ? 'brain'
              : soundOpen
                ? 'sound'
                : 'assistant';

  const STUDIO_ORDER: TopNavKey[] = [
    'assistant',
    'chat',
    'gmail',
    'sheets',
    'room',
    'explore',
    'brain',
    'sound',
  ];
  const activeStudioIndex = Math.max(0, STUDIO_ORDER.indexOf(activeTopNav));
  activeStudioIndexRef.current = activeStudioIndex;

  const isStudioOverlayOpen = !authRouteMode && activeTopNav !== 'assistant';

  const topNavItems: Array<{ id: TopNavKey; label: string; icon: React.ReactNode }> = [
    { id: 'assistant', label: 'Stage', icon: <StageOrbEmblem className="w-3.5 h-3.5" /> },
    { id: 'chat', label: 'Chat', icon: <ChatPulseEmblem className="w-3.5 h-3.5" /> },
    { id: 'gmail', label: 'Gmail', icon: <GmailEnvelopeEmblem className="w-3.5 h-3.5" /> },
    { id: 'sheets', label: 'Planner', icon: <PlannerGridEmblem className="w-3.5 h-3.5" /> },
    { id: 'room', label: 'Room', icon: <RoomMatrixEmblem className="w-3.5 h-3.5" /> },
    { id: 'explore', label: 'Explore', icon: <ExploreCompassEmblem className="w-3.5 h-3.5" /> },
    { id: 'brain', label: 'Brain', icon: <BrainLatticeEmblem className="w-3.5 h-3.5" /> },
    { id: 'sound', label: 'Sound', icon: <SoundWaveEmblem className="w-3.5 h-3.5" /> },
  ];

  const mobilePrimaryNav: Array<{ id: TopNavKey; label: string; icon: React.ReactNode }> = [
    { id: 'assistant', label: 'Stage', icon: <StageOrbEmblem className="w-[18px] h-[18px]" /> },
    { id: 'chat', label: 'Chat', icon: <ChatPulseEmblem className="w-[18px] h-[18px]" /> },
    { id: 'room', label: 'Room', icon: <RoomMatrixEmblem className="w-[18px] h-[18px]" /> },
    { id: 'sheets', label: 'Planner', icon: <PlannerGridEmblem className="w-[18px] h-[18px]" /> },
  ];

  const mobileSecondaryNav: Array<{
    id: TopNavKey;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    { id: 'gmail', label: 'Gmail', subtitle: 'Inbox & replies', icon: <GmailEnvelopeEmblem className="w-4 h-4" /> },
    { id: 'explore', label: 'Explore', subtitle: 'Web & places', icon: <ExploreCompassEmblem className="w-4 h-4" /> },
    { id: 'brain', label: 'Brain', subtitle: 'Memory & plans', icon: <BrainLatticeEmblem className="w-4 h-4" /> },
    { id: 'sound', label: 'Sound', subtitle: 'Ambient tracks', icon: <SoundWaveEmblem className="w-4 h-4" /> },
  ];

  const handleSelectTopNav = useCallback((key: TopNavKey) => {
    if (!isSessionUnlockedRef.current) return;
    const order: TopNavKey[] = [
      'assistant',
      'chat',
      'gmail',
      'sheets',
      'room',
      'explore',
      'brain',
      'sound',
    ];
    const nextIdx = Math.max(0, order.indexOf(key));
    const prevIdx = activeStudioIndexRef.current;
    if (nextIdx !== prevIdx) {
      setStudioDirection(nextIdx > prevIdx ? 1 : -1);
    }
    setAuthRouteMode(null);
    setChatOverlayOpen(false);
    setAccountMenuOpen(false);
    setMobileMoreOpen(false);
    setSelectedNode(null);
    setActivePopover('none');
    setGmailOpen(key === 'gmail');
    setPlannerOpen(key === 'sheets');
    if (key === 'sheets') setPlannerTab('sheets');
    setChatOpen(key === 'chat');
    setRoomOpen(key === 'room');
    setRadarOpen(key === 'explore');
    setBrainOpen(key === 'brain');
    setSoundOpen(key === 'sound');
    pushAppRoute(key);
  }, []);

  // Alt + Left/Right Arrow smooth studio inertia navigation across all 8 studios
  useEffect(() => {
    const order: TopNavKey[] = [
      'assistant',
      'chat',
      'gmail',
      'sheets',
      'room',
      'explore',
      'brain',
      'sound',
    ];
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
      handleSelectTopNav(order[nextIndex]);
    };
    window.addEventListener('keydown', onStudioKey);
    return () => window.removeEventListener('keydown', onStudioKey);
  }, [handleSelectTopNav]);

  const handleNavigateToAuth = useCallback(
    (mode: AuthPageMode, redirectOverride?: AuthRedirectTarget) => {
      const target = redirectOverride ?? activeTopNav;
      setAccountMenuOpen(false);
      setMobileMoreOpen(false);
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
          ? `Welcome to EON, ${user.displayName}`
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

  const isMoreSectionActive =
    !authRouteMode &&
    (activeTopNav === 'gmail' ||
      activeTopNav === 'explore' ||
      activeTopNav === 'brain' ||
      activeTopNav === 'sound');

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative h-[100dvh] w-full flex flex-col bg-[#060609] text-[#F5F3FF] overflow-hidden">
      {/* Compact Floating Watercolor-Overlay Header (blends seamlessly into the 3D cosmos with zero dividing lines) */}
      {isSessionUnlocked && (
      <header className="absolute top-0 inset-x-0 h-[44px] md:h-[46px] px-3 sm:px-5 lg:px-6 pt-[env(safe-area-inset-top)] uai-header-surface flex items-center justify-between gap-2 lg:gap-4 z-40">
        {/* Zone 1: Compact Audio-Reactive EON Brand Mark */}
        <button
          type="button"
          onClick={() => {
            handleSelectTopNav('assistant');
            cameraActionRef.current?.resetCamera();
          }}
          aria-label="EON — Return to 3D Stage"
          className="relative z-10 inline-flex items-center hover:brightness-110 transition-[filter,transform] active:scale-[0.98] whitespace-nowrap shrink-0 rounded-md"
        >
          <HelloEonLogo
            variant="header"
            audioSpectrumRef={audioSpectrumRef}
            voiceActive={isVoiceLive || isEonSpeaking}
          />
        </button>

        {/* Zone 2: Small, Airy 8-Studio Tabs with Borderless Watercolor Mist Highlight */}
        <nav
          aria-label="Main studios"
          className="relative z-10 hidden md:flex items-center gap-0.5 lg:gap-1.5 xl:gap-2.5 text-[11.5px] lg:text-[12px] font-medium overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {topNavItems.map((item) => {
            const active = !authRouteMode && activeTopNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTopNav(item.id)}
                className={`relative px-2 lg:px-2.5 py-1.5 rounded-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#FFF5FC] uai-text-shadow-active'
                    : 'text-[#D6C8E6]/90 hover:text-[#FFF5FC] uai-text-shadow'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="eon-nav-watercolor"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-1 -inset-y-0.5 rounded-full uai-watercolor-tab-active"
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active
                      ? 'text-[#F472B6] drop-shadow-[0_0_8px_rgba(244,114,182,0.8)]'
                      : 'text-[#C8AEDB] transition-colors drop-shadow-[0_1px_4px_rgba(4,3,10,0.85)]'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="relative z-10 tracking-[0.015em]">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Borderless Watercolor Actions (Privacy Shield, Install, Account, Settings) */}
        <div className="relative z-10 flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setPrivacyDrawerOpen(true)}
            aria-label="Open Privacy Shield & Local Vault"
            title="Private JARVIS Mode · Privacy Shield & Encrypted Local Vault"
            className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-lg uai-watercolor-chip text-[#CFFAFE] hover:text-white uai-text-shadow flex items-center gap-1.5 text-[11px] font-medium transition-all shrink-0 whitespace-nowrap touch-manipulation"
          >
            {privacySettings.posture === 'airgapped_local' ? (
              <WifiOff className="w-3.5 h-3.5 text-[#22D3EE] drop-shadow-[0_1px_6px_rgba(34,211,238,0.65)]" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-[#22D3EE] drop-shadow-[0_1px_6px_rgba(34,211,238,0.65)]" />
            )}
            <span className="hidden sm:inline">
              {privacySettings.posture === 'airgapped_local' ? 'Air-Gap' : 'Private'}
            </span>
          </button>

          <PWAInstallButton compact />
          {accountUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                aria-label="Account Menu"
                className="h-7 sm:h-8 pl-1 pr-2 rounded-lg uai-watercolor-chip text-[#FFF5FC] uai-text-shadow flex items-center gap-1.5 text-[11px] font-medium transition-all shrink-0 whitespace-nowrap touch-manipulation"
              >
                {accountUser.photoURL ? (
                  <img
                    src={accountUser.photoURL}
                    alt={accountUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover shadow-[0_0_10px_rgba(244,114,182,0.4)]"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#EC4899] to-[#A855F7] text-[9px] font-bold text-white flex items-center justify-center shadow-[0_0_10px_rgba(217,70,239,0.45)]">
                    {accountInitials}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {accountUser.displayName}
                </span>
                <ChevronDown className="w-3 h-3 text-[#F472B6]" />
              </button>

              {accountMenuOpen && (
                <>
                  <div
                    aria-hidden="true"
                    onClick={() => setAccountMenuOpen(false)}
                    className="fixed inset-0 z-30"
                  />
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl uai-panel-strong p-3 z-40 space-y-2">
                    <div className="pb-2 space-y-0.5">
                      <p className="text-sm font-semibold text-[#FFF5FC] truncate">
                        {accountUser.displayName}
                      </p>
                      <p className="text-xs text-[#C7C3D8] truncate">{accountUser.email}</p>
                      <p className="text-[11px] text-[#67E8F9] pt-0.5">
                        {privacySettings.posture === 'airgapped_local'
                          ? 'Air-Gapped Local · Zero Cloud Data'
                          : accountUser.provider === 'local_vault'
                            ? 'AES-256-GCM Local Vault · On-Device Only'
                            : cloudSyncActive
                              ? 'Single Owner · Opt-In Cloud Sync Active'
                              : 'Single Owner · Strict Private Mode'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setPrivacyDrawerOpen(true);
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#22D3EE]/12 hover:bg-[#22D3EE]/20 border border-[#22D3EE]/35 text-xs font-medium text-[#CFFAFE] text-left flex items-center justify-between transition-colors touch-manipulation"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#22D3EE]" />
                        <span>Privacy Shield &amp; Vault</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#67E8F9]">
                        {privacySettings.posture === 'airgapped_local' ? 'AIR-GAP' : 'PRIVATE'}
                      </span>
                    </button>

                    {!googleConnected &&
                      privacySettings.posture !== 'airgapped_local' &&
                      privacySettings.allowGoogleWorkspace && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void handleGoogleSignIn().catch(() => {});
                        }}
                        disabled={authLoading}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#F5F3FF] text-left flex items-center justify-between transition-colors touch-manipulation"
                      >
                        <span>Connect Google Workspace</span>
                        <Sparkles className="w-3.5 h-3.5 text-[#F472B6]" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setDataHistoryOpen(true);
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/6 text-xs font-medium text-[#DECBE9] hover:text-white flex items-center justify-between gap-2 transition-colors touch-manipulation"
                    >
                      <span className="flex items-center gap-2">
                        <Database className="w-3.5 h-3.5 text-[#F472B6]" />
                        <span>Data &amp; Location History</span>
                      </span>
                      {(loginHistory.length > 0 || locationHistory.length > 0) && (
                        <span className="text-[10px] font-mono text-[#F9A8D4]">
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
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-white/6 text-xs font-medium text-[#DECBE9] hover:text-white flex items-center gap-2 transition-colors touch-manipulation"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#F472B6]" />
                      <span>Voice & Visual Settings</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLockVault}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-lg hover:bg-[#F43F5E]/15 text-xs font-medium text-[#FDA4AF] flex items-center gap-2 transition-colors touch-manipulation"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock Vault &amp; Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavigateToAuth('vault')}
                className="h-7 sm:h-8 px-2.5 rounded-lg uai-watercolor-chip text-[#F8E7FA] hover:text-white uai-text-shadow flex items-center gap-1.5 text-[11px] font-medium transition-all shrink-0 whitespace-nowrap touch-manipulation"
              >
                <LogIn className="w-3.5 h-3.5 text-[#F472B6]" />
                <span>Unlock</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open Settings"
            title="Voice & Visual Settings"
            className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg uai-watercolor-chip text-[#F8E7FA] hover:text-white uai-text-shadow flex items-center justify-center gap-1.5 text-[11px] font-medium transition-all shrink-0 whitespace-nowrap touch-manipulation"
          >
            <Settings className="w-3.5 h-3.5 text-[#F472B6] drop-shadow-[0_1px_6px_rgba(244,114,182,0.55)]" />
            <span className="hidden lg:inline">Settings</span>
          </button>
        </div>
      </header>
      )}

      {/* Offline Status Strip (auto-hidden when online) */}
      {isSessionUnlocked && <OfflineIndicator />}

      {/* Full-Width 100% Unobstructed 3D Hologram Universe Stage (dimmed & blurred behind Auth Gate when locked) */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden bg-[#060609]">
        <main className="flex-1 min-w-0 relative h-full">
          <div
            aria-hidden={!isSessionUnlocked}
            className={`absolute inset-0 transition-[transform,opacity,filter] duration-500 ease-out will-change-transform ${
              !isSessionUnlocked
                ? 'scale-[1.03] blur-[14px] brightness-[0.38] saturate-[0.85] pointer-events-none select-none'
                : isStudioOverlayOpen
                  ? 'scale-[0.985] opacity-40 pointer-events-none'
                  : 'scale-100 opacity-100'
            }`}
          >
            <HologramCanvas
              preset={activePreset}
              smartRoom={smartRoom}
              audioSpectrumRef={audioSpectrumRef}
              avatarStateRef={avatarStateRef}
              avatarScreenPosRef={avatarScreenPosRef}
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
              onSpawnRipple={handleSpawnRipple}
              onLocalCursorMove={handleLocalCursorMove}
              onIntroProgress={handleIntroProgress}
              onIntroGreetingCue={handleIntroGreetingCue}
              onIntroComplete={handleIntroComplete}
            />
          </div>

          {/* Subtle Architectural Grid & Animated Pinkish-Violet Chromatic Atmosphere (non-interactive, center unobstructed) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] uai-grid-overlay"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] uai-ambient-aura"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] uai-landing-aurora"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] uai-landing-aurora-secondary"
          />

          {/* 7-Second Live Three.js EON Awakening Intro Overlay (Unlocked Sessions Only) */}
          {isSessionUnlocked && (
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
          )}

          {/* Contextual 3D Orb Feature Guide (top-right inside stage, clear of slim watercolor header) */}
          {isSessionUnlocked && selectedNode && activeTopNav === 'assistant' && (
            <div className="pointer-events-none absolute top-[52px] right-3 left-3 sm:left-auto sm:top-[56px] sm:right-6 z-20 flex justify-end">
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
          )}

          {/* Feedback Toast — Watercolor Blended with Crisp Text Shadow */}
          {isSessionUnlocked && toast && (
            <div
              role="status"
              className="pointer-events-none absolute top-[54px] right-5 z-30 max-w-xs rounded-2xl uai-panel-strong px-3.5 py-2 text-xs text-[#F5F3FF] uai-text-shadow"
            >
              {toast}
            </div>
          )}

          {/* Private JARVIS Local Vault & Single-Owner Gate Modal */}
          {authGateStage !== null && (
            <AuthPage
              gateStage={authGateStage}
              mode={authRouteMode ?? 'vault'}
              redirectTarget={authRedirectTarget}
              defaultVoice={settings.voiceName}
              accountUser={accountUser}
              googleBusy={authLoading}
              verificationBusy={verificationBusy}
              verificationNote={verificationNote}
              initProgress={sessionInitProgress}
              hasExistingLocalVault={localVaultHasPassphrase}
              onSwitchMode={(nextMode) => {
                setAuthRouteMode(nextMode);
                pushAuthRoute(nextMode, authRedirectTarget);
              }}
              onUnlockLocalVault={handleUnlockLocalVault}
              onGoogleAuthenticate={handleGoogleSignIn}
              onEmailAuthenticated={handleEmailAuthenticated}
              onResendVerification={handleResendVerification}
              onRefreshVerification={handleRefreshVerification}
              onRetrySessionInit={() => setSessionInitNonce((n) => n + 1)}
              onSignOut={handleGoogleSignOut}
            />
          )}

          {/* Unified 8-Studio Directional Spring Inertia Transitions (Strictly Unlocked Sessions Only) */}
          {isSessionUnlocked && (
          <AnimatePresence mode="wait" custom={studioDirection}>
            {/* Full-Page AI Chat & Pulse Format Studio */}
            {chatOpen && !authRouteMode && (
              <motion.div
                key="studio-chat"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
                <ChatDrawer
                  open
                  messages={messages}
                  threads={chatThreads}
                  activeThreadId={activeChatThreadId}
                  threadsLoading={chatThreadsLoading}
                  messagesLoading={chatMessagesLoading}
                  syncState={
                    localVaultUnlocked || !privacySettings.allowCloudSync
                      ? 'synced'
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
                  onClose={() => handleSelectTopNav('assistant')}
                />
              </motion.div>
            )}

            {/* Full-Page Gmail Command Center */}
            {gmailOpen && !authRouteMode && (
              <motion.div
                key="studio-gmail"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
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
                    handleSelectTopNav('chat');
                    setChatMode('companion');
                    void sendChatRequest(prompt, 'companion');
                  }}
                  onBackToStage={() => handleSelectTopNav('assistant')}
                />
              </motion.div>
            )}

            {/* Full-Page Google Sheets, Daily Tasks & Calendar Studio */}
            {plannerOpen && !authRouteMode && (
              <motion.div
                key="studio-planner"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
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
                  onClose={() => handleSelectTopNav('assistant')}
                />
              </motion.div>
            )}

            {/* Full-Page Live Explore Studio */}
            {radarOpen && !authRouteMode && (
              <motion.div
                key="studio-explore"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
                <ExplorePanel
                  googleConnected={googleConnected}
                  privacySettings={privacySettings}
                  onOpenPrivacyShield={() => setPrivacyDrawerOpen(true)}
                  onStageMutation={handleStageMutation}
                  onClose={() => handleSelectTopNav('assistant')}
                />
              </motion.div>
            )}

            {/* Full-Page Smart Room & Device Bridge Studio */}
            {roomOpen && !authRouteMode && (
              <motion.div
                key="studio-room"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
                <SmartRoomSidebar
                  smartRoom={smartRoom}
                  routines={routines}
                  bridgeConfig={bridgeConfig}
                  privacySettings={privacySettings}
                  onOpenPrivacyShield={() => setPrivacyDrawerOpen(true)}
                  onUpdateBridgeConfig={setBridgeConfig}
                  onUpdateSmartRoom={handleUpdateSmartRoom}
                  onRunRoutine={handleRunRoutine}
                  onOpenSkills={() => setSkillsOpen(true)}
                  onBackToStage={() => handleSelectTopNav('assistant')}
                  onNotify={showToast}
                />
              </motion.div>
            )}

            {/* Full-Page Adaptive Brain Studio */}
            {brainOpen && !authRouteMode && (
              <motion.div
                key="studio-brain"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
                <AdaptiveBrainPanel
                  preferences={preferences}
                  habits={habits}
                  routines={routines}
                  smartRoom={smartRoom}
                  events={events}
                  tasks={tasks}
                  privacySettings={privacySettings}
                  onAddPreference={handleAddPreference}
                  onDeletePreference={handleDeletePreference}
                  onSaveSuggestedRoutine={handleSaveSuggestedRoutine}
                  onRunRoutine={handleRunRoutine}
                  onDeleteRoutine={handleDeleteRoutine}
                  onClose={() => handleSelectTopNav('assistant')}
                />
              </motion.div>
            )}

            {/* Full-Page Neural Soundscapes Studio */}
            {soundOpen && !authRouteMode && (
              <motion.div
                key="studio-sound"
                custom={studioDirection}
                initial={{ opacity: 0, x: studioDirection * 36, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -studioDirection * 24, scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.88 }}
                className="absolute inset-0 pt-[44px] md:pt-[46px] z-30"
              >
                <MusicEnvironmentPopover
                  open
                  activeTrack={settings.ambientTrack}
                  musicEnabled={settings.musicEnabled}
                  musicMuted={settings.musicMuted}
                  musicVolume={settings.musicVolume}
                  voiceVolume={settings.voiceVolume}
                  duckMode={settings.musicDuckMode}
                  autoplayBlocked={musicAutoplayBlocked}
                  onSelectTrack={(trackId) => {
                    updateSettings({ ambientTrack: trackId, musicEnabled: true, musicMuted: false });
                    void musicCtrlRef.current?.setTrack(trackId, true);
                  }}
                  onTogglePlay={() => {
                    const next = !settings.musicEnabled;
                    updateSettings({ musicEnabled: next });
                    void musicCtrlRef.current?.setPlaying(next);
                  }}
                  onToggleMute={() => updateSettings({ musicMuted: !settings.musicMuted })}
                  onChangeMusicVolume={(v) => updateSettings({ musicVolume: v })}
                  onChangeVoiceVolume={(v) => updateSettings({ voiceVolume: v })}
                  onChangeDuckMode={(mode) => updateSettings({ musicDuckMode: mode })}
                  onUnlockAudio={() => void handleUnlockAudio()}
                  onClose={() => handleSelectTopNav('assistant')}
                />
              </motion.div>
            )}
          </AnimatePresence>
          )}

          {/* Clear Labeled Action Buttons + Streamlined Scene Bar (3D Assistant Stage Only, Unlocked) */}
          {isSessionUnlocked && !introActive && activeTopNav === 'assistant' && (
            <BottomControlDock
              activePreset={activePreset}
              collapsed={dockCollapsed}
              idleOrbit={settings.idleOrbit}
              motionBlurEnabled={settings.motionBlurEnabled}
              backdropScene={settings.backdropScene}
              activePopover={activePopover}
              activeVisualMode={visualMode}
              lastCosmicEvent={lastCosmicEvent}
              voiceStatus={voiceStatus}
              voiceMuted={voiceMuted}
              isEonSpeaking={isEonSpeaking}
              liveTranscriptEnabled={liveTranscriptEnabled}
              alwaysOnHearing={settings.alwaysOnHearing}
              wakeWordStatus={wakeWordStatus}
              chatOpen={chatOpen}
              avatarScreenPosRef={avatarScreenPosRef}
              onMicDroppedOnAvatar={handleMicDroppedOnAvatar}
              voiceDialogueSlot={
                !radarOpen && (isVoiceLive || voiceStatus === 'error') ? (
                  <LiveSentenceCaptionCard
                    voiceStatus={voiceStatus}
                    voiceStatusText={voiceStatusText}
                    voiceMuted={voiceMuted}
                    liveTranscriptEnabled={liveTranscriptEnabled}
                    userSentence={liveUserLine}
                    userSentenceKey={liveUserSentenceKey}
                    agentSentence={liveAgentLine}
                    agentSentenceKey={liveAgentSentenceKey}
                    savedMessageCount={messages.filter((m) => m.id !== 'welcome-1').length}
                    dockCollapsed={dockCollapsed}
                    audioSpectrumRef={audioSpectrumRef}
                    onToggleMute={handleToggleMute}
                    onClearUserSentence={() => setLiveUserLine('')}
                    onOpenChatOverlay={() => setChatOverlayOpen(true)}
                  />
                ) : null
              }
              onChangePopover={setActivePopover}
              onToggleCollapse={() => setDockCollapsed((v) => !v)}
              onPatchPreset={handlePatchPreset}
              onToggleChat={() => handleSelectTopNav('chat')}
              onToggleVoice={() => void handleToggleVoice()}
              onToggleVoiceMute={handleToggleMute}
              onToggleLiveTranscript={handleToggleLiveTranscript}
              onToggleAlwaysOnHearing={handleToggleAlwaysOnHearing}
              onTriggerVoiceDemo={() =>
                void synthesizeAndPlaySpeech(
                  'Hey! I am AEON, always listening when you need me. Just say AEON anytime to start talking, solve a problem, or organize your day.'
                )
              }
              onToggleMotionBlur={() =>
                updateSettings({ motionBlurEnabled: !settings.motionBlurEnabled })
              }
              onSelectBackdropScene={(scene) => updateSettings({ backdropScene: scene })}
              onToggleIdleOrbit={() =>
                updateSettings({ idleOrbit: !settings.idleOrbit })
              }
              onResetCamera={() => cameraActionRef.current?.resetCamera()}
              onSelectVisualMode={(mode) => handleSelectVisualMode(mode)}
              onTriggerCosmicEvent={handleTriggerCosmicEvent}
            />
          )}
        </main>
      </div>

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

      {/* Centralized EON Settings Modal */}
      {isSessionUnlocked && (
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        customGlbName={customAvatarAsset?.name ?? null}
        defaultModelFilename={defaultModelFilename}
        glbError={glbError}
        avatarMorphInfo={avatarMorphInfo}
        isTestingVoice={testingVoice}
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
        onReplayIntro={handleReplayIntro}
        onUploadGlb={handleUploadGlb}
        onResetGlb={handleResetGlb}
        onOpenDataHistory={() => setDataHistoryOpen(true)}
      />
      )}

      {/* Embedded Web Skills Portal */}
      {isSessionUnlocked && (
        <SkillsPortalModal open={skillsOpen} onClose={() => setSkillsOpen(false)} />
      )}

      {/* Private JARVIS Privacy Shield & AES-256-GCM Local Vault Drawer */}
      {isSessionUnlocked && (
        <PrivacyShieldDrawer
          open={privacyDrawerOpen}
          privacy={privacySettings}
          vaultHasPassphrase={localVaultHasPassphrase}
          vaultUnlocked={localVaultUnlocked}
          vaultStats={{
            threads: chatThreads.length,
            messages: Object.values(localMessagesByThread).reduce(
              (sum, list) => sum + list.length,
              0
            ),
            tasks: tasks.length + sheetRows.length,
            traits: preferences.length,
          }}
          onClose={() => setPrivacyDrawerOpen(false)}
          onSelectPosture={handleSelectPrivacyPosture}
          onUpdatePrivacy={handleUpdatePrivacySettings}
          onSetVaultPassphrase={handleSetVaultPassphrase}
          onLockVault={handleLockVault}
          onExportEncryptedVault={handleExportEncryptedVault}
          onImportEncryptedVault={handleImportEncryptedVault}
          onPanicWipe={handlePanicWipe}
        />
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

      {/* Mobile Fixed Thumb-Zone Bottom Tab Dock with Shared-Element layoutId Highlight */}
      {isSessionUnlocked && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 obsidian-mobile-dock"
        >
          <div className="grid grid-cols-5 h-[56px] px-1">
            {mobilePrimaryNav.map((item) => {
              const active = activeTopNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTopNav(item.id)}
                  className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors touch-manipulation whitespace-nowrap ${
                    active
                      ? 'text-[#FFF5FC] uai-text-shadow-active'
                      : 'text-[#B5A9CC] uai-text-shadow'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="eon-mobile-nav-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-1 inset-y-1.5 rounded-full uai-watercolor-tab-active"
                    />
                  )}
                  <span className={`relative z-10 ${active ? 'text-[#F472B6]' : 'text-[#A99EC0]'}`}>
                    {item.icon}
                  </span>
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMobileMoreOpen((v) => !v)}
              aria-expanded={mobileMoreOpen}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors touch-manipulation whitespace-nowrap ${
                mobileMoreOpen || isMoreSectionActive
                  ? 'text-[#FFF5FC] uai-text-shadow-active'
                  : 'text-[#B5A9CC] uai-text-shadow'
              }`}
            >
              {(mobileMoreOpen || isMoreSectionActive) && (
                <motion.span
                  layoutId="eon-mobile-nav-indicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1 inset-y-1.5 rounded-full uai-watercolor-tab-active"
                />
              )}
              <MoreHorizontal className="relative z-10 w-[18px] h-[18px]" />
              <span className="relative z-10">More</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile "More" Bottom Sheet (Gmail, Explore, Brain, Sound, Web Skills) */}
      <AnimatePresence>
        {isSessionUnlocked && mobileMoreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="md:hidden fixed inset-0 z-50 bg-black/72 flex items-end"
            onClick={() => setMobileMoreOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 38 }}
              className="w-full rounded-t-3xl obsidian-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                  More Studios
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen(false)}
                  aria-label="Close studios menu"
                  className="w-9 h-9 rounded-xl bg-white/5 text-[#C7C3D8] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {mobileSecondaryNav.map((item) => {
                  const active = activeTopNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTopNav(item.id)}
                      className={`min-h-[60px] p-3 rounded-2xl border text-left flex items-center gap-3 transition-colors touch-manipulation ${
                        active
                          ? 'bg-[#D946EF]/18 border-[#F472B6]/55 text-[#FFF5FC]'
                          : 'bg-white/4 border-white/10 text-[#E5E0F5]'
                      }`}
                    >
                      <span className="w-9 h-9 rounded-xl bg-[#D946EF]/15 border border-[#F472B6]/35 text-[#F472B6] flex items-center justify-center shrink-0">
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.label}</p>
                        <p className="text-[11px] text-[#9B95B3] truncate">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setPrivacyDrawerOpen(true);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[#22D3EE]/12 border border-[#22D3EE]/35 text-xs font-semibold text-[#CFFAFE] flex items-center justify-between touch-manipulation"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#22D3EE]" />
                  <span>Privacy Shield &amp; Local Vault</span>
                </span>
                <span className="text-[11px] font-mono text-[#67E8F9]">
                  {privacySettings.posture === 'airgapped_local' ? 'Air-Gap' : 'Private'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setSkillsOpen(true);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[rgba(54,18,64,0.68)] border border-[rgba(244,114,182,0.4)] text-xs font-semibold text-[#FFF5FC] flex items-center justify-between touch-manipulation"
              >
                <span className="flex items-center gap-2.5">
                  <SkillsPortalEmblem className="w-4 h-4 text-[#F472B6]" />
                  <span>Web Skills Portal</span>
                </span>
                <span className="text-[11px] text-[#F9A8D4]">Launch</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setDataHistoryOpen(true);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-white/5 border border-white/12 text-xs font-semibold text-[#FFF5FC] flex items-center justify-between touch-manipulation"
              >
                <span className="flex items-center gap-2.5">
                  <Database className="w-4 h-4 text-[#F472B6]" />
                  <span>Data &amp; Location History</span>
                </span>
                <span className="text-[11px] text-[#F9A8D4]">
                  {loginHistory.length + locationHistory.length > 0
                    ? `${loginHistory.length + locationHistory.length} saved`
                    : 'View'}
                </span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
