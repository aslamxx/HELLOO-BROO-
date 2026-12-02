import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import type {
  AdaptivePreference,
  EonAccountUser,
  EonVoiceName,
  HabitEvent,
  HologramPreset,
  LearnedRoutine,
  Participant,
  SmartRoomState,
} from '../src/types/eon.ts';

const EON_DATA_FILE = path.resolve(process.cwd(), '.helloeon-store.json');
const LEGACY_DATA_FILE = path.resolve(process.cwd(), '.hellobro-store.json');

export const DEFAULT_SMART_ROOM: SmartRoomState = {
  ac: { on: true, tempC: 22, mode: 'cool' },
  projector: { on: false, source: 'HDMI 1', ambientSync: true },
  bulbs: { on: true, brightness: 76, colorHex: '#22D3EE', sceneName: 'Electric Cyan' },
  plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 45 },
};

export const DEFAULT_PRESETS: HologramPreset[] = [
  {
    id: 'eon-neural-cosmos',
    name: 'Neural Cosmos',
    creator: 'EON',
    formation: 'eon_constellation',
    cyanWeight: 1.0,
    ultravioletWeight: 0.86,
    magentaWeight: 0.42,
    limeWeight: 0.25,
    turbulence: 0.36,
    audioGain: 1.35,
    speed: 0.95,
    cameraPreset: 'hero',
    bulbColorHex: '#22D3EE',
    createdAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'ultraviolet-pulse',
    name: 'Ultraviolet Nebula',
    creator: 'EON',
    formation: 'nebula',
    cyanWeight: 0.72,
    ultravioletWeight: 0.95,
    magentaWeight: 0.55,
    limeWeight: 0.28,
    turbulence: 0.44,
    audioGain: 1.35,
    speed: 1.0,
    cameraPreset: 'hero',
    bulbColorHex: '#8B5CF6',
    createdAt: '2026-11-28T00:02:00.000Z',
  },
  {
    id: 'neural-torus',
    name: 'Neural Torus',
    creator: 'EON',
    formation: 'torus',
    cyanWeight: 0.88,
    ultravioletWeight: 0.82,
    magentaWeight: 0.58,
    limeWeight: 0.35,
    turbulence: 0.28,
    audioGain: 1.25,
    speed: 0.9,
    cameraPreset: 'closeup',
    bulbColorHex: '#8B5CF6',
    createdAt: '2026-11-28T00:05:00.000Z',
  },
  {
    id: 'synaptic-helix',
    name: 'Synaptic Helix',
    creator: 'EON',
    formation: 'helix',
    cyanWeight: 0.92,
    ultravioletWeight: 0.6,
    magentaWeight: 0.35,
    limeWeight: 0.75,
    turbulence: 0.3,
    audioGain: 1.45,
    speed: 1.15,
    cameraPreset: 'hero',
    bulbColorHex: '#B4F82A',
    createdAt: '2026-11-28T00:08:00.000Z',
  },
  {
    id: 'magenta-vortex',
    name: 'Event Horizon Vortex',
    creator: 'EON',
    formation: 'vortex',
    cyanWeight: 0.65,
    ultravioletWeight: 0.75,
    magentaWeight: 0.95,
    limeWeight: 0.22,
    turbulence: 0.68,
    audioGain: 1.55,
    speed: 1.3,
    cameraPreset: 'top',
    bulbColorHex: '#E040A0',
    createdAt: '2026-11-28T00:10:00.000Z',
  },
  {
    id: 'pulse-matrix',
    name: 'Spatial Lattice',
    creator: 'EON',
    formation: 'matrix',
    cyanWeight: 0.95,
    ultravioletWeight: 0.68,
    magentaWeight: 0.32,
    limeWeight: 0.62,
    turbulence: 0.18,
    audioGain: 1.35,
    speed: 0.85,
    cameraPreset: 'overview',
    bulbColorHex: '#22D3EE',
    createdAt: '2026-11-28T00:12:00.000Z',
  },
];

export const DEFAULT_PREFERENCES: AdaptivePreference[] = [
  {
    id: 'pref-1',
    key: 'Deep Focus AC Temp',
    value: '21°C Cool mode',
    category: 'room',
    confidence: 0.88,
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'pref-2',
    key: 'Voice Presence',
    value: 'Calm, warm, deep cinematic feminine register (Kore)',
    category: 'voice',
    confidence: 0.96,
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'pref-3',
    key: 'Peak Focus Window',
    value: '8:00 PM – 11:30 PM',
    category: 'schedule',
    confidence: 0.84,
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

export const DEFAULT_ROUTINES: LearnedRoutine[] = [
  {
    id: 'routine-lock-in',
    name: 'Deep Intelligence Focus',
    triggerPhrase: 'Hello Eon, initiate focus mode',
    description: 'AC 21°C Cool, Desk Rig on, Electric Cyan lighting at 65%, Neural Cosmos core.',
    presetId: 'eon-neural-cosmos',
    devicePatch: {
      ac: { on: true, tempC: 21, mode: 'cool' },
      projector: { on: false, source: 'HDMI 1', ambientSync: false },
      bulbs: { on: true, brightness: 65, colorHex: '#22D3EE', sceneName: 'Electric Cyan' },
      plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 90 },
    },
    focusNote: 'Prioritize deep work blocks and silence visual clutter for 90 minutes.',
    isAiSuggested: false,
    runCount: 4,
  },
  {
    id: 'routine-movie',
    name: 'Cinema Observatory',
    triggerPhrase: 'Hello Eon, cinema atmosphere',
    description: 'Projector on Cast with ambient sync, dim Magenta glow at 22%, AC 22°C Eco.',
    presetId: 'magenta-vortex',
    devicePatch: {
      ac: { on: true, tempC: 22, mode: 'eco' },
      projector: { on: true, source: 'Cast', ambientSync: true },
      bulbs: { on: true, brightness: 22, colorHex: '#E040A0', sceneName: 'Controlled Magenta' },
    },
    focusNote: 'Wrap up open tasks and transition the room into low-glare cinema lighting.',
    isAiSuggested: false,
    runCount: 2,
  },
  {
    id: 'routine-morning',
    name: 'Morning Awakening',
    triggerPhrase: 'Hello Eon, morning briefing',
    description: 'Geyser on for 25 mins, crisp Cyan-Lime lighting at 88%, Synaptic Helix formation.',
    presetId: 'synaptic-helix',
    devicePatch: {
      ac: { on: false, tempC: 24, mode: 'eco' },
      projector: { on: false, source: 'HDMI 1', ambientSync: false },
      bulbs: { on: true, brightness: 88, colorHex: '#B4F82A', sceneName: 'Neon Lime' },
      plugs: { geyserOn: true, deskRigOn: true, autoOffMins: 25 },
    },
    focusNote: 'Review today’s Google Calendar events and top three Google Tasks.',
    isAiSuggested: true,
    runCount: 3,
  },
];

export interface StoredAccountRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  preferredVoice: EonVoiceName;
  createdAt: string;
  updatedAt: string;
}

interface PersistedData {
  presets: HologramPreset[];
  preferences: AdaptivePreference[];
  habits: HabitEvent[];
  routines: LearnedRoutine[];
  accounts: StoredAccountRecord[];
}

export interface ActiveRoomData {
  roomId: string;
  participants: Map<string, Participant>;
  activePreset: HologramPreset;
  smartRoom: SmartRoomState;
}

class HelloEonStore {
  private data: PersistedData;
  private rooms: Map<string, ActiveRoomData> = new Map();
  private persistTimer: NodeJS.Timeout | null = null;
  private writeInFlight = false;
  private writePending = false;

  constructor() {
    this.data = this.load();
  }

  private migrateLegacyTrigger(phrase: string): string {
    return phrase.replace(/(?:hey\s+)?hello\s+bro/gi, 'Hello Eon');
  }

  private load(): PersistedData {
    try {
      const sourceFile = fs.existsSync(EON_DATA_FILE)
        ? EON_DATA_FILE
        : fs.existsSync(LEGACY_DATA_FILE)
          ? LEGACY_DATA_FILE
          : null;

      if (sourceFile) {
        const raw = fs.readFileSync(sourceFile, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedData>;
        const isLegacyMigration = sourceFile === LEGACY_DATA_FILE;

        let presets = parsed.presets?.length
          ? parsed.presets.map((p) => ({
              ...p,
              creator: p.creator === 'HELLO BRO' ? 'EON' : p.creator,
              cyanWeight: typeof p.cyanWeight === 'number' ? p.cyanWeight : 0.85,
            }))
          : [...DEFAULT_PRESETS];

        if (!presets.some((p) => p.id === 'eon-neural-cosmos')) {
          presets = [DEFAULT_PRESETS[0], ...presets];
        }

        const preferences = parsed.preferences?.length
          ? parsed.preferences.map((pref) =>
              pref.id === 'pref-2' && /gen z/i.test(pref.value)
                ? { ...pref, key: 'Voice Presence', value: 'Calm, warm, deep cinematic feminine register (Kore)' }
                : pref
            )
          : [...DEFAULT_PREFERENCES];

        const routines = parsed.routines?.length
          ? parsed.routines.map((r) => ({
              ...r,
              triggerPhrase: this.migrateLegacyTrigger(r.triggerPhrase),
            }))
          : [...DEFAULT_ROUTINES];

        const loaded: PersistedData = {
          presets,
          preferences,
          habits: Array.isArray(parsed.habits) ? parsed.habits : [],
          routines,
          accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        };

        if (isLegacyMigration) {
          this.data = loaded;
          this.schedulePersist();
        }
        return loaded;
      }
    } catch (err) {
      console.warn('Could not read persisted HELLO EON store, initializing defaults:', err);
    }

    return {
      presets: [...DEFAULT_PRESETS],
      preferences: [...DEFAULT_PREFERENCES],
      habits: [
        {
          id: 'habit-seed-1',
          action: 'Set AC to 21°C Cool',
          category: 'room',
          detail: 'Evening focus session temperature preference',
          hourOfDay: 20,
          timestamp: new Date(Date.now() - 3600_000 * 3).toISOString(),
        },
        {
          id: 'habit-seed-2',
          action: 'Activated Neural Cosmos',
          category: 'hologram',
          detail: 'Spatial intelligence topology active during schedule review',
          hourOfDay: 21,
          timestamp: new Date(Date.now() - 3600_000).toISOString(),
        },
      ],
      routines: [...DEFAULT_ROUTINES],
      accounts: [],
    };
  }

  private schedulePersist(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      void this.flushPersist();
    }, 150);
  }

  private async flushPersist(): Promise<void> {
    if (this.writeInFlight) {
      this.writePending = true;
      return;
    }
    this.writeInFlight = true;
    try {
      const payload = JSON.stringify(this.data, null, 2);
      const tmpFile = `${EON_DATA_FILE}.tmp`;
      await fsp.writeFile(tmpFile, payload, 'utf-8');
      await fsp.rename(tmpFile, EON_DATA_FILE);
    } catch (err) {
      console.warn('Failed to persist HELLO EON store to disk:', err);
    } finally {
      this.writeInFlight = false;
      if (this.writePending) {
        this.writePending = false;
        void this.flushPersist();
      }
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
    this.schedulePersist();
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
      this.schedulePersist();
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
    this.schedulePersist();
    return created;
  }

  deletePreference(id: string): boolean {
    const before = this.data.preferences.length;
    this.data.preferences = this.data.preferences.filter((p) => p.id !== id);
    if (this.data.preferences.length !== before) {
      this.schedulePersist();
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
    this.schedulePersist();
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
      this.schedulePersist();
      return existing;
    }
    const created: LearnedRoutine = {
      ...routine,
      id,
      runCount: 0,
    };
    this.data.routines.unshift(created);
    this.schedulePersist();
    return created;
  }

  recordRoutineRun(id: string): LearnedRoutine | undefined {
    const routine = this.data.routines.find((r) => r.id === id);
    if (!routine) return undefined;
    routine.runCount += 1;
    routine.lastRunAt = new Date().toISOString();
    this.logHabit(`Ran routine: ${routine.name}`, 'routine', routine.description);
    this.schedulePersist();
    return routine;
  }

  deleteRoutine(id: string): boolean {
    const before = this.data.routines.length;
    this.data.routines = this.data.routines.filter((r) => r.id !== id);
    if (this.data.routines.length !== before) {
      this.schedulePersist();
      return true;
    }
    return false;
  }

  getOrCreateRoom(roomId: string, requestedPresetId?: string): ActiveRoomData {
    const safeId =
      (roomId || 'neural-cosmos').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'neural-cosmos';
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

  private toPublicAccount(record: StoredAccountRecord): EonAccountUser {
    return {
      id: record.id,
      email: record.email,
      displayName: record.displayName,
      provider: 'email',
      preferredVoice: record.preferredVoice,
      createdAt: record.createdAt,
    };
  }

  findAccountRecordByEmail(email: string): StoredAccountRecord | undefined {
    const target = email.trim().toLowerCase();
    return this.data.accounts.find((a) => a.email === target);
  }

  findPublicAccountById(id: string): EonAccountUser | undefined {
    const record = this.data.accounts.find((a) => a.id === id);
    return record ? this.toPublicAccount(record) : undefined;
  }

  createAccount(input: {
    email: string;
    displayName: string;
    passwordHash: string;
    passwordSalt: string;
    preferredVoice: EonVoiceName;
  }): EonAccountUser {
    const now = new Date().toISOString();
    const record: StoredAccountRecord = {
      id: `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      preferredVoice: input.preferredVoice,
      createdAt: now,
      updatedAt: now,
    };
    this.data.accounts.push(record);
    this.schedulePersist();
    return this.toPublicAccount(record);
  }

  updateAccountProfile(
    id: string,
    patch: { displayName?: string; preferredVoice?: EonVoiceName }
  ): EonAccountUser | undefined {
    const record = this.data.accounts.find((a) => a.id === id);
    if (!record) return undefined;
    if (patch.displayName) {
      record.displayName = patch.displayName.trim();
    }
    if (patch.preferredVoice) {
      record.preferredVoice = patch.preferredVoice;
    }
    record.updatedAt = new Date().toISOString();
    this.schedulePersist();
    return this.toPublicAccount(record);
  }
}

export const store = new HelloEonStore();
