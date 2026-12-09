export type HologramFormation =
  | 'eon_constellation'
  | 'nebula'
  | 'torus'
  | 'helix'
  | 'matrix'
  | 'vortex';

export type CameraPreset = 'overview' | 'hero' | 'closeup' | 'top' | 'orbit';

export type CameraLodTier = 'overview' | 'inspection' | 'micro_topology';

export type ActiveView = 'hologram' | 'planner' | 'brain' | 'explore';

export type VoiceSessionStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

export type AssistantChoreographyState =
  | 'IDLE_LANDING'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING';

export type AeonPedestalMode = 'pulse' | 'unknot' | 'spark';

export interface MemorySparkItem {
  id: string;
  label: string;
  count?: number | string;
  accentHex: string;
  prompt: string;
  kind: 'inbox' | 'planner' | 'thread';
}

export interface ProjectionCardPayload {
  id: string;
  title: string;
  badge?: string;
  body?: string;
  bullets?: string[];
  copyText: string;
}

export interface AssistantChoreographySnapshot {
  state: AssistantChoreographyState;
  /** Active conversational pedestal vibe mode */
  pedestalMode: AeonPedestalMode;
  /** performance.now() timestamp when pedestal mode was last cycled */
  pedestalModeChangedAtMs: number;
  /** True while pointer is hovering the 3D circular emitter pedestal */
  pedestalHovered: boolean;
  /** performance.now() timestamp of the most recent THINKING upward pulse */
  thinkingPulseAtMs: number;
  /** performance.now() timestamp when a Memory Spark pulse hit the pedestal */
  sparkPulseAtMs: number;
  /** performance.now() timestamp when a Memory Absorbed filament rose into the hex frame */
  memoryFilamentAtMs: number;
  /** Incremented whenever hybrid barge-in interrupts AEON mid-speech */
  bargeInNonce: number;
  /** True while AEON's speaker output is muted from the top-corner toggle */
  speakerMuted: boolean;
  /** Latest viewport screen X/Y of the 3D circular emitter pedestal center (updated in rAF, zero React re-renders) */
  pedestalScreenX: number;
  pedestalScreenY: number;
}

export type AvatarBehaviorState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'high_energy';

export type AvatarSentiment =
  | 'neutral'
  | 'happy'
  | 'curious'
  | 'focused'
  | 'empathetic'
  | 'listening'
  | 'speaking'
  | 'excited';

export type AvatarDebugEmotionMode =
  | 'auto'
  | 'neutral'
  | 'happy'
  | 'curious'
  | 'empathetic'
  | 'focused'
  | 'listening'
  | 'speaking';

export type AvatarDebugVisemeId = 'AH' | 'OH' | 'OO' | 'EE' | 'MBP';

export interface AvatarFacialTelemetry {
  filename: string;
  morphCount: number;
  activeEmotion: string;
  topShapes: Array<{ name: string; weight: number }>;
}

export type ChatMode = 'companion' | 'fast' | 'think' | 'pulse_format';

export type EonVoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export type EonVisualMode =
  | 'ai_intelligence'
  | 'scientific'
  | 'cosmic'
  | 'financial'
  | 'architectural';

export type GraphicsTier = 'auto' | 'high' | 'balanced' | 'low';

export type AmbientTrackId =
  | 'neural_cosmos'
  | 'cybernetic_intelligence'
  | 'celestial_realm'
  | 'intelligence_core'
  | 'spatial_architecture';

export interface AudioSpectrumFrame {
  mic: number;
  micBass: number;
  micMid: number;
  micTreble: number;
  agent: number;
  agentBass: number;
  agentMid: number;
  agentTreble: number;
  sibilance: number;
  /** Formant band: 300-900 Hz open vowels (AH) */
  openVowel?: number;
  /** Formant band: 400-800 Hz with low HF ratio rounded vowels (O / U) */
  roundVowel?: number;
  /** Formant band: 1.5-3.5 kHz wide vowels (E / I) */
  wideVowel?: number;
  /** Formant band: >3.5 kHz bilabial / sibilant consonant bursts (M / B / P / S) */
  consonantBurst?: number;
  bins: number[];
}

export interface SpatialNode {
  id: string;
  label: string;
  cluster: string;
  category: 'core' | 'neural' | 'memory' | 'cosmos' | 'architecture';
  summary: string;
  dataType: 'factual' | 'illustrative';
  position: [number, number, number];
  radius: number;
  colorHex: string;
  connections: string[];
  metrics: Array<{ label: string; value: string }>;
  actionLabel?: string;
  actionTarget?:
    | 'chat'
    | 'pulse_format'
    | 'sheets'
    | 'tasks'
    | 'calendar'
    | 'voice'
    | 'sound'
    | 'radar'
    | 'explore'
    | 'room'
    | 'brain';
  statusNote?: string;
}

export interface ProjectedNodeAnchor {
  node: SpatialNode;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export type BackdropSceneId = 'cosmos_nebula' | 'aurora_obsidian' | 'volumetric_void';

export interface AvatarMorphSyncInfo {
  source: 'glb' | 'procedural';
  boundMouthMorphCount: number;
  totalMorphCount: number;
  hasJawBone: boolean;
}

export type ConversationToneMode = 'adaptive' | 'funny' | 'genz' | 'serious';

export type WelcomeGreetingStyle =
  | 'classic'
  | 'personal'
  | 'executive'
  | 'genz'
  | 'funny'
  | 'minimal';

export interface EonSettings {
  voiceName: EonVoiceName;
  voiceVolume: number;
  voicePlaybackSpeed: number;
  micDeviceId: string;
  alwaysOnHearing: boolean;
  conversationTone: ConversationToneMode;
  welcomeGreetingStyle: WelcomeGreetingStyle;
  graphicsTier: GraphicsTier;
  bloomEnabled: boolean;
  motionBlurEnabled: boolean;
  backdropScene: BackdropSceneId;
  fftSensitivity: number;
  syncMouthToVoice: boolean;
  idleOrbit: boolean;
  cameraLocked: boolean;
  skipIntroOnLaunch: boolean;
  reducedMotion: boolean;
  userHandle: string;
  ambientTrack: AmbientTrackId;
  musicVolume: number;
  musicMuted: boolean;
  musicEnabled: boolean;
  musicDuckMode: 'duck' | 'pause';
  /** Subtle Web Audio tactile UI sounds (mode ticks, mic engage, memory shimmer) */
  uiSoundEffects?: boolean;
}

export interface HologramPreset {
  id: string;
  name: string;
  creator: string;
  formation: HologramFormation;
  ultravioletWeight: number;
  magentaWeight: number;
  limeWeight: number;
  cyanWeight?: number;
  turbulence: number;
  audioGain: number;
  speed: number;
  cameraPreset: CameraPreset;
  bulbColorHex?: string;
  createdAt: string;
}

export interface SmartRoomState {
  ac: {
    on: boolean;
    tempC: number;
    mode: 'cool' | 'eco' | 'turbo';
  };
  projector: {
    on: boolean;
    source: 'HDMI 1' | 'Cast' | 'Console';
    ambientSync: boolean;
  };
  bulbs: {
    on: boolean;
    brightness: number;
    colorHex: string;
    sceneName: string;
  };
  plugs: {
    geyserOn: boolean;
    deskRigOn: boolean;
    autoOffMins: number;
  };
}

export interface AdaptivePreference {
  id: string;
  key: string;
  value: string;
  category: 'room' | 'schedule' | 'vibe' | 'voice';
  confidence: number;
  updatedAt: string;
}

export interface HabitEvent {
  id: string;
  action: string;
  category: 'room' | 'hologram' | 'task' | 'voice' | 'routine';
  detail: string;
  hourOfDay: number;
  timestamp: string;
}

export interface LearnedRoutine {
  id: string;
  name: string;
  triggerPhrase: string;
  description: string;
  presetId?: string;
  devicePatch: Partial<SmartRoomState>;
  focusNote?: string;
  isAiSuggested: boolean;
  runCount: number;
  lastRunAt?: string;
}

export interface Participant {
  id: string;
  handle: string;
  accentColor: string;
  joinedAt: string;
}

export interface ParticleRipple {
  id: string;
  x: number;
  y: number;
  z: number;
  colorHex: string;
  intensity: number;
  senderHandle: string;
  createdAt: number;
}

export interface RoomSyncState {
  roomId: string;
  participants: Participant[];
  activePreset: HologramPreset;
  smartRoom: SmartRoomState;
}

export interface GroundingWebSource {
  title: string;
  uri: string;
}

export interface GroundingMapPlace {
  title: string;
  uri: string;
  snippets: string[];
}

export interface PulseFormatSegment {
  text: string;
  original: string;
  kind: 'unchanged' | 'capitalization' | 'punctuation' | 'both';
  capChanged: boolean;
  punctChanged: boolean;
  sentenceBreak: boolean;
}

export interface PulseFormatResult {
  originalText: string;
  formattedText: string;
  summary: string;
  segments: PulseFormatSegment[];
  stats: {
    capitalizationFixes: number;
    punctuationFixes: number;
    sentenceBreaks: number;
    totalFixes: number;
    wordCount: number;
  };
}

export interface ExecutedActionLog {
  type: 'room' | 'hologram' | 'routine' | 'memory' | 'proposal' | 'mode' | 'pulse_format';
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: ChatMode;
  timestamp: string;
  sequence?: number;
  latencyMs?: number;
  actions?: ExecutedActionLog[];
  webSources?: GroundingWebSource[];
  mapPlaces?: GroundingMapPlace[];
  pulseFormat?: PulseFormatResult;
}

export interface ChatThread {
  id: string;
  ownerId: string;
  title: string;
  lastMode: ChatMode;
  lastMessagePreview: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: string;
  end: string;
  source: 'google' | 'local';
  htmlLink?: string;
}

export interface TaskItem {
  id: string;
  listId?: string;
  title: string;
  notes?: string;
  due?: string;
  completed: boolean;
  source: 'google' | 'local';
}

export interface SheetTaskRow {
  rowNumber: number;
  date: string;
  task: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Pending' | 'Done';
  notes?: string;
  source: 'google_sheets' | 'local';
}

export interface GmailMessageItem {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  bodyText: string;
  isUnread: boolean;
  isStarred: boolean;
  labelIds: string[];
  source: 'gmail' | 'local';
}

export type WorkspaceMutationType =
  | 'create_event'
  | 'update_event'
  | 'delete_event'
  | 'create_task'
  | 'toggle_task'
  | 'delete_task'
  | 'create_sheet'
  | 'log_sheet_task'
  | 'update_sheet_task_status'
  | 'gmail_send'
  | 'gmail_toggle_read'
  | 'gmail_toggle_star'
  | 'gmail_archive'
  | 'gmail_trash';

export interface PendingWorkspaceMutation {
  id: string;
  type: WorkspaceMutationType;
  title: string;
  description: string;
  targetName: string;
  requiresGoogleAuth: boolean;
  payload: Record<string, unknown>;
}

export interface AdaptiveAnalysisResult {
  summary: string;
  dayPlan: Array<{
    timeWindow: string;
    focus: string;
    roomSuggestion: string;
  }>;
  suggestedRoutines: Array<{
    name: string;
    triggerPhrase: string;
    description: string;
    formation: HologramFormation;
    bulbColorHex: string;
    acTempC?: number;
    acOn?: boolean;
    projectorOn?: boolean;
    focusNote: string;
  }>;
  learnedInsights: Array<{
    key: string;
    value: string;
    category: 'room' | 'schedule' | 'vibe' | 'voice';
  }>;
}

export type AccountAuthProvider = 'google' | 'email';

export type AuthRedirectTarget =
  | 'assistant'
  | 'chat'
  | 'gmail'
  | 'sheets'
  | 'room'
  | 'explore'
  | 'brain'
  | 'sound';

export interface EonAccountUser {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: AccountAuthProvider;
  emailVerified?: boolean;
  preferredVoice?: EonVoiceName;
  createdAt: string;
}

export type LoginHistoryProvider = 'google' | 'email' | 'session_resume';
export type LoginHistoryEventType = 'sign_in' | 'sign_up' | 'session_resume' | 'sign_out';
export type LocationCaptureSource = 'login_capture' | 'manual_capture' | 'auto_checkin';

export interface LoginHistoryEntry {
  id: string;
  ownerId: string;
  email: string;
  displayName: string;
  provider: LoginHistoryProvider;
  eventType: LoginHistoryEventType;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  platform: string;
  userAgent: string;
  timezone: string;
  language: string;
  screenResolution: string;
  sequence: number;
  createdAt: string;
}

export interface LocationHistoryEntry {
  id: string;
  ownerId: string;
  email: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  altitudeMeters?: number;
  headingDegrees?: number;
  speedMps?: number;
  source: LocationCaptureSource;
  timezone: string;
  sequence: number;
  createdAt: string;
}

export interface AdminUserDirectoryItem {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  lastLoginAt?: string;
  lastLoginProvider?: LoginHistoryProvider;
  lastLatitude?: number;
  lastLongitude?: number;
  lastLocationAccuracy?: number;
  locationConsentEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ContextCaptureCategory =
  | 'job'
  | 'event'
  | 'task'
  | 'contact'
  | 'link'
  | 'note';

export type ContextActionIntent =
  | 'save_and_remind'
  | 'save_only'
  | 'remind_only'
  | 'send_webhook';

export interface ContextExtractionResult {
  category: ContextCaptureCategory;
  title: string;
  organization: string;
  url: string;
  summary: string;
  reminderIso: string;
  reminderLabel: string;
  actionIntent: ContextActionIntent;
  keyDetails: string[];
  whatsappMessage: string;
  suggestedSheetCategory: 'Work' | 'Personal' | 'General' | 'Daily';
  suggestedPriority: 'Low' | 'Medium' | 'High';
}

export interface ContextWebhookConfig {
  webhookUrl: string;
  providerLabel: 'n8n' | 'make' | 'custom';
  authHeaderName: 'authorization' | 'x-api-key' | 'x-webhook-secret';
  authToken: string;
  autoSendOnExtract: boolean;
  whatsappPhone: string;
}

export interface SavedContextCapture {
  id: string;
  command: string;
  platform: 'windows' | 'macos' | 'android' | 'ios' | 'web';
  captureSource: 'electron' | 'screen' | 'upload' | 'paste' | 'share' | 'text';
  windowTitle?: string;
  thumbnailDataUrl?: string;
  extracted: ContextExtractionResult;
  webhookStatus?: 'idle' | 'sent' | 'failed';
  webhookMessage?: string;
  createdAt: string;
}

