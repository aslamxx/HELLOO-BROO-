import fs from 'fs';
import path from 'path';
import type {
  AdaptivePreference,
  HabitEvent,
  HologramPreset,
  LearnedRoutine,
  Participant,
  SmartRoomState,
} from '../src/types/hellobro.ts';

const DATA_FILE = path.resolve(process.cwd(), '.hellobro-store.json');

export const DEFAULT_SMART_ROOM: SmartRoomState = {
  ac: { on: true, tempC: 22, mode: 'cool' },
  projector: { on: false, source: 'HDMI 1', ambientSync: true },
  bulbs: { on: true, brightness: 78, colorHex: '#9D4EDD', sceneName: 'Ultraviolet' },
  plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 45 },
};

export const DEFAULT_PRESETS: HologramPreset[] = [
  {
    id: 'ultraviolet-pulse',
    name: 'Ultraviolet Pulse',
    creator: 'HELLO BRO',
    formation: 'nebula',
    ultravioletWeight: 0.9,
    magentaWeight: 0.65,
    limeWeight: 0.45,
    turbulence: 0.45,
    audioGain: 1.35,
    speed: 1.0,
    cameraPreset: 'hero',
    bulbColorHex: '#9D4EDD',
    createdAt: '2026-11-27T08:00:00.000Z',
  },
  {
    id: 'acid-helix',
    name: 'Acid Helix',
    creator: 'HELLO BRO',
    formation: 'helix',
    ultravioletWeight: 0.55,
    magentaWeight: 0.35,
    limeWeight: 1.0,
    turbulence: 0.32,
    audioGain: 1.5,
    speed: 1.25,
    cameraPreset: 'hero',
    bulbColorHex: '#B8FF00',
    createdAt: '2026-11-27T08:05:00.000Z',
  },
  {
    id: 'magenta-vortex',
    name: 'Magenta Vortex',
    creator: 'HELLO BRO',
    formation: 'vortex',
    ultravioletWeight: 0.6,
    magentaWeight: 1.0,
    limeWeight: 0.3,
    turbulence: 0.72,
    audioGain: 1.65,
    speed: 1.4,
    cameraPreset: 'top',
    bulbColorHex: '#FF2A85',
    createdAt: '2026-11-27T08:10:00.000Z',
  },
  {
    id: 'neural-torus',
    name: 'Neural Torus',
    creator: 'HELLO BRO',
    formation: 'torus',
    ultravioletWeight: 0.85,
    magentaWeight: 0.75,
    limeWeight: 0.65,
    turbulence: 0.28,
    audioGain: 1.2,
    speed: 0.9,
    cameraPreset: 'closeup',
    bulbColorHex: '#9D4EDD',
    createdAt: '2026-11-27T08:15:00.000Z',
  },
  {
    id: 'pulse-matrix',
    name: 'Pulse Matrix',
    creator: 'HELLO BRO',
    formation: 'matrix',
    ultravioletWeight: 0.7,
    magentaWeight: 0.45,
    limeWeight: 0.95,
    turbulence: 0.18,
    audioGain: 1.4,
    speed: 0.85,
    cameraPreset: 'orbit',
    bulbColorHex: '#22D3EE',
    createdAt: '2026-11-27T08:20:00.000Z',
  },
];

export const DEFAULT_PREFERENCES: AdaptivePreference[] = [
  {
    id: 'pref-1',
    key: 'Deep Work AC Temp',
    value: '21°C Cool mode',
    category: 'room',
    confidence: 0.88,
    updatedAt: '2026-11-27T18:00:00.000Z',
  },
  {
    id: 'pref-2',
    key: 'Voice Vibe',
    value: 'Chill Gen Z hype — concise & witty',
    category: 'voice',
    confidence: 0.95,
    updatedAt: '2026-11-27T18:00:00.000Z',
  },
  {
    id: 'pref-3',
    key: 'Peak Creative Hours',
    value: '8:00 PM – 11:30 PM',
    category: 'schedule',
    confidence: 0.82,
    updatedAt: '2026-11-27T18:00:00.000Z',
  },
];

export const DEFAULT_ROUTINES: LearnedRoutine[] = [
  {
    id: 'routine-lock-in',
    name: 'Lock In Mode',
    triggerPhrase: 'Hello Bro, lock in',
    description: 'AC 21°C Cool, Desk Rig on, Ultraviolet lights at 65%, Neural Torus core.',
    presetId: 'neural-torus',
    devicePatch: {
      ac: { on: true, tempC: 21, mode: 'cool' },
      projector: { on: false, source: 'HDMI 1', ambientSync: false },
      bulbs: { on: true, brightness: 65, colorHex: '#9D4EDD', sceneName: 'Ultraviolet' },
      plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 90 },
    },
    focusNote: 'Queue high-priority tasks and silence distractions for 90 minutes.',
    isAiSuggested: false,
    runCount: 4,
  },
  {
    id: 'routine-movie',
    name: 'Movie Night',
    triggerPhrase: 'Hello Bro, cinema vibe',
    description: 'Projector on Cast with ambient sync, dim Magenta glow at 22%, AC 22°C Eco.',
    presetId: 'magenta-vortex',
    devicePatch: {
      ac: { on: true, tempC: 22, mode: 'eco' },
      projector: { on: true, source: 'Cast', ambientSync: true },
      bulbs: { on: true, brightness: 22, colorHex: '#FF2A85', sceneName: 'Magenta' },
    },
    focusNote: 'Wrap up pending tasks and switch room to low-glare cinema lighting.',
    isAiSuggested: false,
    runCount: 2,
  },
  {
    id: 'routine-morning',
    name: 'Morning Reset',
    triggerPhrase: 'Hello Bro, wake up the room',
    description: 'Geyser on for 25 mins, Acid Lime energy lights at 90%, Acid Helix formation.',
    presetId: 'acid-helix',
    devicePatch: {
      ac: { on: false, tempC: 24, mode: 'eco' },
      projector: { on: false, source: 'HDMI 1', ambientSync: false },
      bulbs: { on: true, brightness: 90, colorHex: '#B8FF00', sceneName: 'Acid Lime' },
      plugs: { geyserOn: true, deskRigOn: true, autoOffMins: 25 },
    },
    focusNote: 'Review today’s Google Calendar blocks and top 3 Google Tasks.',
    isAiSuggested: true,
    runCount: 3,
  },
];

interface PersistedData {
  presets: HologramPreset[];
  preferences: AdaptivePreference[];
  habits: HabitEvent[];
  routines: LearnedRoutine[];
}

export interface ActiveRoomData {
  roomId: string;
  participants: Map<string, Participant>;
  activePreset: HologramPreset;
  smartRoom: SmartRoomState;
}

class HelloBroStore {
  private data: PersistedData;
  private rooms: Map<string, ActiveRoomData> = new Map();

  constructor() {
    this.data = this.load();
  }

  private load(): PersistedData {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedData>;
        return {
          presets: parsed.presets?.length ? parsed.presets : [...DEFAULT_PRESETS],
          preferences: parsed.preferences?.length ? parsed.preferences : [...DEFAULT_PREFERENCES],
          habits: Array.isArray(parsed.habits) ? parsed.habits : [],
          routines: parsed.routines?.length
            ? parsed.routines.map((r) => ({
                ...r,
                triggerPhrase: r.triggerPhrase.replace(/hey\s+hello\s+bro/gi, 'Hello Bro'),
              }))
            : [...DEFAULT_ROUTINES],
        };
      }
    } catch (err) {
      console.warn('Could not read persisted store, initializing defaults:', err);
    }
    return {
      presets: [...DEFAULT_PRESETS],
      preferences: [...DEFAULT_PREFERENCES],
      habits: [
        {
          id: 'habit-seed-1',
          action: 'Set AC to 21°C Cool',
          category: 'room',
          detail: 'Evening coding session temperature preference',
          hourOfDay: 20,
          timestamp: new Date(Date.now() - 3600_000 * 3).toISOString(),
        },
        {
          id: 'habit-seed-2',
          action: 'Activated Ultraviolet Pulse',
          category: 'hologram',
          detail: 'Voice-reactive nebula mode during task planning',
          hourOfDay: 21,
          timestamp: new Date(Date.now() - 3600_000).toISOString(),
        },
      ],
      routines: [...DEFAULT_ROUTINES],
    };
  }

  private persist(): void {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.warn('Failed to persist store to disk:', err);
    }
  }

  getPresets(): HologramPreset[] {
    return this.data.presets;
  }

  getPresetById(id: string): HologramPreset | undefined {
    return this.data.presets.find((p) => p.id === id);
  }

  savePreset(preset: Omit<HologramPreset, 'id' | 'createdAt'> & { id?: string }): HologramPreset {
    const id =
      preset.id ||
      `${preset.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')}-${Date.now().toString(36).slice(-4)}`;
    const full: HologramPreset = {
      ...preset,
      id,
      createdAt: new Date().toISOString(),
    };
    const existingIdx = this.data.presets.findIndex((p) => p.id === id);
    if (existingIdx >= 0) {
      this.data.presets[existingIdx] = full;
    } else {
      this.data.presets.unshift(full);
    }
    this.persist();
    return full;
  }

  getMemory() {
    return {
      preferences: this.data.preferences,
      habits: this.data.habits.slice(0, 40),
      routines: this.data.routines,
    };
  }

  upsertPreference(
    key: string,
    value: string,
    category: AdaptivePreference['category'] = 'vibe',
    confidence = 0.85
  ): AdaptivePreference {
    const normalized = key.trim().toLowerCase();
    const existing = this.data.preferences.find((p) => p.key.toLowerCase() === normalized);
    const now = new Date().toISOString();
    if (existing) {
      existing.value = value.trim();
      existing.category = category;
      existing.confidence = Math.min(0.99, Math.max(existing.confidence, confidence));
      existing.updatedAt = now;
      this.persist();
      return existing;
    }
    const created: AdaptivePreference = {
      id: `pref-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      key: key.trim(),
      value: value.trim(),
      category,
      confidence,
      updatedAt: now,
    };
    this.data.preferences.unshift(created);
    this.persist();
    return created;
  }

  deletePreference(id: string): boolean {
    const before = this.data.preferences.length;
    this.data.preferences = this.data.preferences.filter((p) => p.id !== id);
    if (this.data.preferences.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  logHabit(action: string, category: HabitEvent['category'], detail: string): HabitEvent {
    const now = new Date();
    const event: HabitEvent = {
      id: `habit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      action,
      category,
      detail,
      hourOfDay: now.getHours(),
      timestamp: now.toISOString(),
    };
    this.data.habits.unshift(event);
    if (this.data.habits.length > 60) {
      this.data.habits = this.data.habits.slice(0, 60);
    }
    this.persist();
    return event;
  }

  saveRoutine(routine: Omit<LearnedRoutine, 'id' | 'runCount'> & { id?: string }): LearnedRoutine {
    const id =
      routine.id ||
      `routine-${routine.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 24)}-${Date.now().toString(36).slice(-3)}`;
    const existing = this.data.routines.find((r) => r.id === id);
    if (existing) {
      Object.assign(existing, routine);
      this.persist();
      return existing;
    }
    const created: LearnedRoutine = {
      ...routine,
      id,
      runCount: 0,
    };
    this.data.routines.unshift(created);
    this.persist();
    return created;
  }

  recordRoutineRun(id: string): LearnedRoutine | undefined {
    const routine = this.data.routines.find((r) => r.id === id);
    if (!routine) return undefined;
    routine.runCount += 1;
    routine.lastRunAt = new Date().toISOString();
    this.logHabit(`Ran routine: ${routine.name}`, 'routine', routine.description);
    this.persist();
    return routine;
  }

  deleteRoutine(id: string): boolean {
    const before = this.data.routines.length;
    this.data.routines = this.data.routines.filter((r) => r.id !== id);
    if (this.data.routines.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  getOrCreateRoom(roomId: string, requestedPresetId?: string): ActiveRoomData {
    const safeId = (roomId || 'neon-studio').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'neon-studio';
    let room = this.rooms.get(safeId);
    if (!room) {
      const preset =
        (requestedPresetId && this.getPresetById(requestedPresetId)) ||
        this.data.presets[0] ||
        DEFAULT_PRESETS[0];
      room = {
        roomId: safeId,
        participants: new Map(),
        activePreset: { ...preset },
        smartRoom: JSON.parse(JSON.stringify(DEFAULT_SMART_ROOM)) as SmartRoomState,
      };
      this.rooms.set(safeId, room);
    } else if (requestedPresetId) {
      const preset = this.getPresetById(requestedPresetId);
      if (preset) {
        room.activePreset = { ...preset };
      }
    }
    return room;
  }

  serializeRoom(room: ActiveRoomData) {
    return {
      roomId: room.roomId,
      participants: Array.from(room.participants.values()),
      activePreset: room.activePreset,
      smartRoom: room.smartRoom,
    };
  }
}

export const store = new HelloBroStore();
