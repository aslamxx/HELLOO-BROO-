export type HologramFormation = 'nebula' | 'torus' | 'helix' | 'matrix' | 'vortex';

export type CameraPreset = 'hero' | 'top' | 'closeup' | 'orbit';

export type ActiveView = 'hologram' | 'planner' | 'brain' | 'explore';

export type VoiceSessionStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

export type ChatMode = 'companion' | 'fast' | 'think';

export interface HologramPreset {
  id: string;
  name: string;
  creator: string;
  formation: HologramFormation;
  ultravioletWeight: number;
  magentaWeight: number;
  limeWeight: number;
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

export interface ExecutedActionLog {
  type: 'room' | 'hologram' | 'routine' | 'memory' | 'proposal';
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: ChatMode;
  timestamp: string;
  latencyMs?: number;
  actions?: ExecutedActionLog[];
  webSources?: GroundingWebSource[];
  mapPlaces?: GroundingMapPlace[];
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

export type WorkspaceMutationType =
  | 'create_event'
  | 'update_event'
  | 'delete_event'
  | 'create_task'
  | 'toggle_task'
  | 'delete_task';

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
