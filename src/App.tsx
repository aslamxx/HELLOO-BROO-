import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Settings, SlidersHorizontal, Volume2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  HologramCanvas,
  type HologramCameraActions,
} from './components/HologramCanvas';
import { SmartRoomSidebar } from './components/SmartRoomSidebar';
import { BottomControlDock } from './components/BottomControlDock';
import { PlannerPanel } from './components/PlannerPanel';
import { AdaptiveBrainPanel } from './components/AdaptiveBrainPanel';
import { ExplorePanel } from './components/ExplorePanel';
import { ChatDrawer } from './components/ChatDrawer';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { NodeInspectorHud } from './components/NodeInspectorHud';
import { SettingsModal } from './components/SettingsModal';
import { AudioSpectrumBar } from './components/AudioSpectrumBar';
import { AwakeningOverlay } from './components/AwakeningOverlay';
import { LiveVoiceClient } from './services/liveVoiceClient';
import { RoomSocketClient } from './services/roomSocket';
import { AmbientMusicController } from './services/audio/ambientMusicController';
import { VISUAL_MODES } from './engine/modes/visualModeController';
import type { CosmicEventType } from './engine/cosmos/cosmicEventDirector';
import type { PeerBeaconUpdate } from './engine/cosmos/peerBeaconsManager';
import {
  createGoogleCalendarEvent,
  createGoogleTask,
  deleteGoogleCalendarEvent,
  deleteGoogleTask,
  fetchGoogleCalendarEvents,
  fetchGoogleTasks,
  initGoogleAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  toggleGoogleTask,
  updateGoogleCalendarEvent,
} from './services/googleWorkspace';
import type {
  ActiveView,
  AdaptivePreference,
  AmbientTrackId,
  AudioSpectrumFrame,
  AvatarBehaviorState,
  CalendarEventItem,
  CameraLodTier,
  ChatMessage,
  ChatMode,
  EonSettings,
  EonVisualMode,
  EonVoiceName,
  ExecutedActionLog,
  HabitEvent,
  HologramFormation,
  HologramPreset,
  LearnedRoutine,
  Participant,
  ParticleRipple,
  PendingWorkspaceMutation,
  SmartRoomState,
  SpatialNode,
  TaskItem,
  VoiceSessionStatus,
} from './types/eon';

const SETTINGS_STORAGE_KEY = 'hello-eon-settings-v1';

const INITIAL_PRESET: HologramPreset = {
  id: 'eon-neural-cosmos',
  name: 'Neural Cosmos',
  creator: 'HELLO EON',
  formation: 'eon_constellation',
  cyanWeight: 0.95,
  ultravioletWeight: 0.85,
  magentaWeight: 0.55,
  limeWeight: 0.2,
  turbulence: 0.42,
  audioGain: 1.35,
  speed: 1.0,
  cameraPreset: 'hero',
  bulbColorHex: '#22D3EE',
  createdAt: new Date().toISOString(),
};

const INITIAL_SMART_ROOM: SmartRoomState = {
  ac: { on: true, tempC: 22, mode: 'cool' },
  projector: { on: false, source: 'HDMI 1', ambientSync: true },
  bulbs: { on: true, brightness: 76, colorHex: '#22D3EE', sceneName: 'Electric Cyan' },
  plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 45 },
};

const INITIAL_LOCAL_TASKS: TaskItem[] = [
  {
    id: 'local-task-1',
    title: 'Refine evening Deep Focus routine with EON',
    notes: 'Sync AC 21°C + Neural Cosmos lighting',
    completed: false,
    source: 'local',
  },
  {
    id: 'local-task-2',
    title: 'Explore Neural Cosmos spatial topology nodes',
    notes: 'Zoom in to inspect micro-topology mesh and synaptic links',
    completed: false,
    source: 'local',
  },
];

const INITIAL_LOCAL_EVENTS: CalendarEventItem[] = [
  {
    id: 'local-ev-1',
    summary: 'Deep Focus Exploration Block',
    location: 'Neural Sanctuary',
    start: new Date(Date.now() + 3600_000).toISOString(),
    end: new Date(Date.now() + 3600_000 * 2).toISOString(),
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
    graphicsTier: 'auto',
    bloomEnabled: true,
    fftSensitivity: 1.0,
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

  const [activeView, setActiveView] = useState<ActiveView>('hologram');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<EonSettings>(loadInitialSettings);

  // Awakening Intro, Ambient Soundscape, Visual Modes & Cosmic Events State
  const [introActive, setIntroActive] = useState<boolean>(() => !settings.skipIntroOnLaunch);
  const [introProgress, setIntroProgress] = useState(0);
  const [introPhaseLabel, setIntroPhaseLabel] = useState('Neural Particle Convergence');
  const [skipIntroNonce, setSkipIntroNonce] = useState(0);
  const [replayIntroNonce, setReplayIntroNonce] = useState(0);
  const [musicAutoplayBlocked, setMusicAutoplayBlocked] = useState(false);
  const [visualMode, setVisualMode] = useState<EonVisualMode>('ai_intelligence');
  const [lastCosmicEvent, setLastCosmicEvent] = useState<string | null>(null);

  // Spatial Inspection & Custom GLB Avatar State
  const [selectedNode, setSelectedNode] = useState<SpatialNode | null>(null);
  const [lodTier, setLodTier] = useState<CameraLodTier>('inspection');
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);

  // 3D Cosmos & Collaboration State
  const [roomId, setRoomId] = useState(initialRoomId);
  const [roomConnected, setRoomConnected] = useState(false);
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

  // Live Voice & TTS State (gemini-3.8-live + gemini-3.8-flash-lite-tts)
  const [voiceStatus, setVoiceStatus] = useState<VoiceSessionStatus>('idle');
  const [voiceStatusText, setVoiceStatusText] = useState<string>('');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [liveUserLine, setLiveUserLine] = useState('');
  const [liveAgentLine, setLiveAgentLine] = useState('');
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [testingVoice, setTestingVoice] = useState(false);

  // Multi-Turn Chat State
  const [chatMode, setChatMode] = useState<ChatMode>('companion');
  const [chatBusy, setChatBusy] = useState(false);
  const [fastBusy, setFastBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'Welcome back. I am EON. Your universe is ready. Initialize Voice and say "Hello Eon", click any Neural Cosmos node to inspect its pathways, or converse with me here to orchestrate your room, calendar, and tasks.',
      mode: 'companion',
      timestamp: new Date().toISOString(),
    },
  ]);

  // Google Workspace (Calendar + Tasks) State
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [workspaceSyncing, setWorkspaceSyncing] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [taskListId, setTaskListId] = useState<string>('@default');
  const [events, setEvents] = useState<CalendarEventItem[]>(INITIAL_LOCAL_EVENTS);
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_LOCAL_TASKS);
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
  const cameraActionRef = useRef<HologramCameraActions | null>(null);

  const roomSocketRef = useRef<RoomSocketClient | null>(null);
  const liveVoiceRef = useRef<LiveVoiceClient | null>(null);
  const musicCtrlRef = useRef<AmbientMusicController | null>(null);
  const introActiveRef = useRef(introActive);
  const introGreetingSpokenRef = useRef(false);
  const musicAutoplayBlockedRef = useRef(false);
  const smartRoomRef = useRef(smartRoom);
  const activePresetRef = useRef(activePreset);
  const routinesRef = useRef(routines);
  const presetsRef = useRef(presets);
  const googleConnectedRef = useRef(googleConnected);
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
    introActiveRef.current = introActive;
  }, [introActive]);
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
  }, [settings]);

  // Single shared Web Audio Ambient Music Engine lifecycle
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

    if (introActiveRef.current) {
      void music.startIntroTheme();
    } else if (settingsRef.current.musicEnabled) {
      void music.setTrack(settingsRef.current.ambientTrack, true);
    }

    return () => {
      music.dispose();
      musicCtrlRef.current = null;
    };
  }, []);

  // Sync environment track & play/pause toggles when outside the Awakening intro
  const prevTrackRef = useRef<AmbientTrackId>(settings.ambientTrack);
  const prevMusicEnabledRef = useRef<boolean>(settings.musicEnabled);
  useEffect(() => {
    const music = musicCtrlRef.current;
    if (!music) return;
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
  }, [settings.ambientTrack, settings.musicEnabled]);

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

  // Cleanup custom GLB blob URL on unmount or swap
  useEffect(() => {
    return () => {
      if (customGlbUrl) {
        URL.revokeObjectURL(customGlbUrl);
      }
    };
  }, [customGlbUrl]);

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

  const refreshMemory = useCallback(async () => {
    try {
      const resp = await fetch('/api/memory');
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        preferences: AdaptivePreference[];
        habits: HabitEvent[];
        routines: LearnedRoutine[];
      };
      setPreferences(data.preferences || []);
      setHabits(data.habits || []);
      setRoutines(data.routines || []);
    } catch {
      // ignore background error
    }
  }, []);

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

  // Keyboard shortcut 'H' for Zen / Cinema dock collapse
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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

  // Sync Google Calendar & Tasks
  const syncGoogleWorkspaceData = useCallback(async () => {
    setWorkspaceSyncing(true);
    setWorkspaceError(null);
    try {
      const [calEvents, taskData] = await Promise.all([
        fetchGoogleCalendarEvents(),
        fetchGoogleTasks(),
      ]);
      setEvents(calEvents);
      setTasks(taskData.tasks);
      setTaskListId(taskData.listId);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Failed to sync Google Workspace.'
      );
    } finally {
      setWorkspaceSyncing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setGoogleConnected(true);
        void syncGoogleWorkspaceData();
      },
      () => {
        setGoogleUser(null);
        setGoogleConnected(false);
      }
    );
    return () => unsubscribe();
  }, [syncGoogleWorkspaceData]);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setWorkspaceError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setGoogleUser(res.user);
      setGoogleConnected(true);
      await syncGoogleWorkspaceData();
      showToast('Connected Google Calendar & Google Tasks');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setGoogleConnected(false);
    setEvents(INITIAL_LOCAL_EVENTS);
    setTasks(INITIAL_LOCAL_TASKS);
    showToast('Signed out of Google Workspace');
  };

  // Update Smart Room + broadcast over collaborative WebSocket
  const handleUpdateSmartRoom = useCallback(
    (next: SmartRoomState, logAction?: string, logDetail?: string) => {
      setSmartRoom(next);
      roomSocketRef.current?.emitSmartRoom(next);
      if (logAction) {
        void logHabitEvent(logAction, 'room', logDetail || '');
      }
    },
    [logHabitEvent]
  );

  // Update Hologram Preset + broadcast over collaborative WebSocket
  const handleSelectPreset = useCallback(
    (nextPreset: HologramPreset) => {
      setActivePreset(nextPreset);
      roomSocketRef.current?.emitPreset(nextPreset);
      if (nextPreset.bulbColorHex) {
        const nextRoom: SmartRoomState = {
          ...smartRoomRef.current,
          bulbs: {
            ...smartRoomRef.current.bulbs,
            on: true,
            colorHex: nextPreset.bulbColorHex,
            sceneName: nextPreset.name,
          },
        };
        setSmartRoom(nextRoom);
        roomSocketRef.current?.emitSmartRoom(nextRoom);
      }
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomId);
      url.searchParams.set('preset', nextPreset.id);
      window.history.replaceState({}, '', url.toString());
      void logHabitEvent(
        `Switched Neural Cosmos to ${nextPreset.name}`,
        'hologram',
        nextPreset.formation
      );
    },
    [roomId, logHabitEvent]
  );

  const handlePatchPreset = useCallback((patch: Partial<HologramPreset>) => {
    const next: HologramPreset = { ...activePresetRef.current, ...patch };
    setActivePreset(next);
    roomSocketRef.current?.emitPreset(next);
    if (patch.cameraPreset) {
      cameraActionRef.current?.applyPreset(patch.cameraPreset);
    }
  }, []);

  const handleSavePreset = async (name: string): Promise<HologramPreset | null> => {
    try {
      const resp = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activePreset,
          id: undefined,
          name,
          creator: googleUser?.displayName || settings.userHandle || 'Explorer',
          bulbColorHex: smartRoom.bulbs.colorHex,
        }),
      });
      const data = (await resp.json()) as { preset?: HologramPreset };
      if (!resp.ok || !data.preset) return null;
      await refreshPresets();
      handleSelectPreset(data.preset);
      showToast(`Saved shareable preset "${data.preset.name}"`);
      return data.preset;
    } catch {
      return null;
    }
  };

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
        colorHex: merged.bulbs.colorHex || '#22D3EE',
        intensity: 1.2,
        senderHandle: 'EON',
        createdAt: Date.now(),
      });

      void fetch(`/api/routines/${encodeURIComponent(routine.id)}/run`, {
        method: 'POST',
      }).then(() => refreshMemory());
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

  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    setMutationBusy(true);
    setWorkspaceError(null);
    const { type, payload, requiresGoogleAuth } = pendingMutation;

    try {
      if (type === 'create_task') {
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
          void refreshMemory();
          logs.push({
            type: 'memory',
            summary: `Learned: ${String(args.key)} = ${String(args.value)}`,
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
      onConnectionChange: (connected) => setRoomConnected(connected),
    });

    roomSocketRef.current = client;
    client.connect(roomId, settingsRef.current.userHandle || 'Explorer', initialPresetParam);

    return () => {
      client.disconnect();
      roomSocketRef.current = null;
    };
  }, [roomId, initialPresetParam]);

  // Live Voice Client Lifecycle (gemini-3.8-live + shared TTS audio bus)
  useEffect(() => {
    const voice = new LiveVoiceClient({
      onStatusChange: (status, detail) => {
        setVoiceStatus(status);
        if (detail !== undefined) setVoiceStatusText(detail);
        if (status === 'idle') {
          setSpeakingMessageId(null);
          setTestingVoice(false);
        }
      },
      onInputTranscript: (text) => {
        setLiveUserLine((prev) => `${prev}${text}`.slice(-180));
      },
      onOutputTranscript: (text) => {
        setLiveAgentLine((prev) => `${prev}${text}`.slice(-240));
      },
      onToolCall: (call) => {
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
  }, [applyAiToolCalls, showToast]);

  const handleToggleVoice = async () => {
    if (
      voiceStatus === 'listening' ||
      voiceStatus === 'speaking' ||
      voiceStatus === 'connecting'
    ) {
      liveVoiceRef.current?.disconnect();
      setLiveUserLine('');
      setLiveAgentLine('');
      return;
    }
    setLiveUserLine('');
    setLiveAgentLine('');
    await liveVoiceRef.current?.connect(
      roomId,
      settings.voiceName,
      settings.micDeviceId || undefined
    );
  };

  const handleToggleMute = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    liveVoiceRef.current?.setMuted(next);
  };

  // Synthesize EON speech via /api/tts (gemini-3.8-flash-lite-tts) & play through shared avatar audio pipeline
  const synthesizeAndPlaySpeech = useCallback(
    async (text: string, voiceOverride?: EonVoiceName, messageId?: string) => {
      try {
        // Unlock Web Audio output synchronously inside user gesture before awaiting network TTS
        void liveVoiceRef.current?.unlockOutputAudio();
        if (messageId) setSpeakingMessageId(messageId);
        else setTestingVoice(true);

        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            voiceName: voiceOverride || settingsRef.current.voiceName,
          }),
        });
        const data = (await resp.json()) as { audioBase64?: string; error?: string };
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || 'Voice synthesis failed.');
        }
        const started = await liveVoiceRef.current?.playTtsWav(data.audioBase64);
        if (!started) {
          setSpeakingMessageId(null);
          setTestingVoice(false);
        }
      } catch (err) {
        setSpeakingMessageId(null);
        setTestingVoice(false);
        showToast(err instanceof Error ? err.message : 'Unable to synthesize EON voice.');
      }
    },
    [showToast]
  );

  // Pointer click on open space in 3D cosmos -> local ripple + WebSocket room broadcast
  const handleSpawnRipple = useCallback(
    (coords: { x: number; y: number; z: number; colorHex: string }) => {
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
    roomSocketRef.current?.emitCursor(coords.x, coords.y, coords.z);
  }, []);

  // Awakening Intro callbacks & handlers
  const handleIntroProgress = useCallback((progress: number, phaseLabel: string) => {
    setIntroProgress(progress);
    setIntroPhaseLabel(phaseLabel);
  }, []);

  const handleIntroGreetingCue = useCallback(() => {
    if (introGreetingSpokenRef.current || musicAutoplayBlockedRef.current) return;
    introGreetingSpokenRef.current = true;
    void synthesizeAndPlaySpeech(
      'Welcome back. I am EON. Your universe is ready.',
      settingsRef.current.voiceName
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
    setActiveView('hologram');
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
      void synthesizeAndPlaySpeech(
        'Welcome back. I am EON. Your universe is ready.',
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

  // Send message to Multi-Turn Chat or Quick Command Bar
  const sendChatRequest = async (text: string, modeOverride?: ChatMode) => {
    const effectiveMode = modeOverride || chatMode;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      mode: effectiveMode,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

    if (modeOverride === 'fast') setFastBusy(true);
    else setChatBusy(true);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          mode: effectiveMode,
          smartRoom: smartRoomRef.current,
          activePreset: activePresetRef.current,
        }),
      });
      const data = (await resp.json()) as {
        text?: string;
        toolCalls?: Array<{ id?: string; name: string; args: Record<string, unknown> }>;
        latencyMs?: number;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'EON request failed.');

      const executedLogs = data.toolCalls?.length ? applyAiToolCalls(data.toolCalls) : [];
      const replyMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.text || 'Done. Your space is updated.',
        mode: effectiveMode,
        timestamp: new Date().toISOString(),
        latencyMs: data.latencyMs,
        actions: executedLogs,
      };
      setMessages((prev) => [...prev, replyMsg]);
      if (modeOverride === 'fast') {
        showToast(replyMsg.text.slice(0, 96));
      }
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Something went wrong.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: errText,
          mode: effectiveMode,
          timestamp: new Date().toISOString(),
        },
      ]);
      showToast(errText);
    } finally {
      setFastBusy(false);
      setChatBusy(false);
    }
  };

  // Adaptive Memory Handlers
  const handleAddPreference = async (
    key: string,
    value: string,
    category: AdaptivePreference['category']
  ) => {
    await fetch('/api/memory/preference', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value, category }),
    });
    await refreshMemory();
    showToast(`Remembered preference: ${key}`);
  };

  const handleDeletePreference = async (id: string) => {
    await fetch(`/api/memory/preference/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshMemory();
  };

  const handleSaveRoutine = async (routine: Omit<LearnedRoutine, 'id' | 'runCount'>) => {
    await fetch('/api/routines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(routine),
    });
    await refreshMemory();
    showToast(`Saved routine "${routine.name}" to Smart Room Deck`);
  };

  const handleSwitchRoom = (newRoom: string) => {
    const clean =
      newRoom.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'neural-cosmos';
    setRoomId(clean);
    const url = new URL(window.location.href);
    url.searchParams.set('room', clean);
    window.history.replaceState({}, '', url.toString());
    showToast(`Joined collaborative space "${clean}"`);
  };

  const handleUploadGlb = (file: File) => {
    setGlbError(null);
    const nextUrl = URL.createObjectURL(file);
    setCustomGlbUrl(nextUrl);
    setCustomGlbName(file.name);
    showToast(`Loading custom avatar: ${file.name}`);
  };

  const handleResetGlb = () => {
    setGlbError(null);
    setCustomGlbUrl(null);
    setCustomGlbName(null);
    showToast('Restored built-in EON Synthetic Holographic Avatar');
  };

  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';
  const lodLabel =
    lodTier === 'micro_topology'
      ? 'Micro Topology'
      : lodTier === 'overview'
        ? 'Universe Overview'
        : 'Avatar Inspection';

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#05060B] text-[#F2F5FA] overflow-hidden">
      {/* Top Bar: Clean 3-Zone Contract */}
      <header className="h-14 shrink-0 px-5 border-b border-[#22D3EE]/20 bg-[#0C0E18] flex items-center justify-between gap-6 z-30">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('hologram')}
          className="font-display text-lg font-bold tracking-[0.14em] text-[#F2F5FA] hover:text-[#22D3EE] transition-colors whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <span className="h-2 w-2 rounded-full bg-[#22D3EE]" aria-hidden="true" />
          HELLO EON
        </button>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav
          aria-label="Primary views"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {(
            [
              { id: 'hologram', label: 'Cosmos' },
              { id: 'planner', label: 'Planner' },
              { id: 'brain', label: 'Adaptive Brain' },
              { id: 'explore', label: 'Explore' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeView === item.id
                  ? 'border-[#22D3EE] text-[#F2F5FA]'
                  : 'border-transparent text-[#8E9BB2] hover:text-[#F2F5FA]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Settings + Primary Voice Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open HELLO EON Settings"
            title="Settings (Voice, Avatar GLB, Graphics)"
            className="h-9 w-9 rounded-lg bg-[#141827] border border-white/12 text-[#8E9BB2] hover:border-[#22D3EE]/50 hover:text-[#22D3EE] flex items-center justify-center transition-colors shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open Smart Room Deck"
            className="lg:hidden h-9 px-2.5 rounded-lg bg-[#141827] border border-white/12 text-xs font-medium text-[#F2F5FA] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#22D3EE]" />
            Room
          </button>

          <button
            type="button"
            onClick={handleToggleVoice}
            className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              isVoiceLive
                ? 'bg-[#E040A0] hover:bg-[#c8328b] text-white'
                : voiceStatus === 'connecting'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#22D3EE] hover:bg-[#67E8F9] text-[#05060B]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            {voiceStatus === 'connecting'
              ? 'Awakening...'
              : isVoiceLive
                ? 'End Voice'
                : 'Initialize Voice'}
          </button>
        </div>
      </header>

      {/* Mobile Compact View Bar */}
      <div className="md:hidden flex items-center justify-around px-3 py-1.5 bg-[#0C0E18] border-b border-white/10 text-xs">
        {(
          [
            { id: 'hologram', label: 'Cosmos' },
            { id: 'planner', label: 'Planner' },
            { id: 'brain', label: 'Brain' },
            { id: 'explore', label: 'Explore' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
            className={`px-2 py-1 font-medium whitespace-nowrap ${
              activeView === item.id ? 'text-[#22D3EE]' : 'text-[#8E9BB2]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Split Workspace: Full-Bleed 3D Neural Cosmos + Always-Visible Smart Room Sidebar */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Center 3D Neural Cosmos Viewport */}
        <main className="flex-1 min-w-0 relative h-full">
          <HologramCanvas
            preset={activePreset}
            smartRoom={smartRoom}
            audioSpectrumRef={audioSpectrumRef}
            avatarStateRef={avatarStateRef}
            incomingRipple={incomingRipple}
            incomingPeerBeacon={incomingPeerBeacon}
            participants={participants}
            visualMode={visualMode}
            settings={settings}
            customGlbUrl={customGlbUrl}
            selectedNodeId={selectedNode?.id ?? null}
            introActive={introActive}
            skipIntroNonce={skipIntroNonce}
            replayIntroNonce={replayIntroNonce}
            cameraActionRef={cameraActionRef}
            onSelectNode={setSelectedNode}
            onLodChange={setLodTier}
            onIdleOrbitInterrupted={() => updateSettings({ idleOrbit: false })}
            onGlbError={(msg) => {
              setGlbError(msg);
              showToast(msg);
            }}
            onSpawnRipple={handleSpawnRipple}
            onLocalCursorMove={handleLocalCursorMove}
            onIntroProgress={handleIntroProgress}
            onIntroGreetingCue={handleIntroGreetingCue}
            onIntroComplete={handleIntroComplete}
          />

          {/* 7-Second Live Three.js EON Awakening Intro Overlay */}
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

          {/* Quiet Minimal Top-Left Scene Meta & Live Voice Caption HUD */}
          {!introActive && (
            <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-sm space-y-2">
              <div className="text-xs text-[#8E9BB2] font-mono-tabular">
                <span className="text-[#F2F5FA] font-medium">{activePreset.name}</span>
                {' · '}
                <span className="text-[#22D3EE]">{lodLabel}</span>
                {' · '}
                <span className="text-[#DDD6FE]">
                  {VISUAL_MODES.find((m) => m.id === visualMode)?.shortLabel || 'AI Core'}
                </span>
                {' · '}
                <span>Space {roomId}</span>
              </div>

            {(isVoiceLive || voiceStatus === 'error') && (
              <div className="pointer-events-auto rounded-lg bg-[#0C0E18]/94 border border-[#22D3EE]/35 px-3.5 py-2.5 space-y-2 shadow-xl">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#22D3EE] flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5" />
                    {voiceStatus === 'speaking'
                      ? 'EON Speaking'
                      : voiceStatus === 'listening'
                        ? 'Listening — Say "Hello Eon"'
                        : 'Voice Connection Issue'}
                  </span>

                  {isVoiceLive && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        className="px-2 py-0.5 rounded bg-[#141827] border border-white/12 text-[11px] text-[#F2F5FA] flex items-center gap-1"
                      >
                        {voiceMuted ? (
                          <MicOff className="w-3 h-3 text-[#E040A0]" />
                        ) : (
                          <Mic className="w-3 h-3 text-[#22D3EE]" />
                        )}
                        {voiceMuted ? 'Muted' : 'Mic On'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="px-2 py-0.5 rounded bg-[#141827] border border-white/12 text-[11px] text-[#8E9BB2] hover:text-[#F2F5FA]"
                      >
                        Voice: {settings.voiceName}
                      </button>
                    </div>
                  )}
                </div>

                {isVoiceLive && (
                  <AudioSpectrumBar audioSpectrumRef={audioSpectrumRef} active={isVoiceLive} />
                )}

                {voiceStatus === 'error' && voiceStatusText && (
                  <p className="text-xs text-[#E040A0]">{voiceStatusText}</p>
                )}
                {liveUserLine && (
                  <p className="text-xs text-[#8E9BB2] leading-snug">You: {liveUserLine}</p>
                )}
                {liveAgentLine && (
                  <p className="text-xs text-[#F2F5FA] leading-snug">EON: {liveAgentLine}</p>
                )}
              </div>
            )}
            </div>
          )}

          {/* Contextual 3D Node Inspector HUD (top-right inside stage) */}
          {selectedNode && activeView === 'hologram' && (
            <div className="pointer-events-none absolute top-4 right-4 z-20">
              <NodeInspectorHud
                node={selectedNode}
                onFocusCloser={(nodeId) => cameraActionRef.current?.focusNode(nodeId, 1.85)}
                onSelectConnected={(nextNode) => {
                  setSelectedNode(nextNode);
                  cameraActionRef.current?.focusNode(nextNode.id, 2.75);
                }}
                onReturnOverview={() => {
                  setSelectedNode(null);
                  cameraActionRef.current?.applyPreset('overview');
                }}
                onClose={() => setSelectedNode(null)}
              />
            </div>
          )}

          {/* Feedback Toast */}
          {toast && (
            <div
              role="status"
              className="pointer-events-none absolute top-14 right-4 z-30 max-w-xs rounded-lg bg-[#141827] border border-[#22D3EE]/45 px-3.5 py-2 text-xs text-[#F2F5FA] shadow-xl"
            >
              {toast}
            </div>
          )}

          {/* Contextual Left Panels (Neural Cosmos stays live underneath) */}
          {activeView === 'planner' && (
            <PlannerPanel
              user={googleUser}
              googleConnected={googleConnected}
              authLoading={authLoading}
              syncing={workspaceSyncing}
              error={workspaceError}
              events={events}
              tasks={tasks}
              onSignIn={handleGoogleSignIn}
              onSignOut={handleGoogleSignOut}
              onRefresh={syncGoogleWorkspaceData}
              onStageMutation={handleStageMutation}
              onClose={() => setActiveView('hologram')}
            />
          )}

          {activeView === 'brain' && (
            <AdaptiveBrainPanel
              preferences={preferences}
              habits={habits}
              routines={routines}
              tasks={tasks}
              events={events}
              onAddPreference={handleAddPreference}
              onDeletePreference={handleDeletePreference}
              onSaveRoutine={handleSaveRoutine}
              onClose={() => setActiveView('hologram')}
            />
          )}

          {activeView === 'explore' && (
            <ExplorePanel
              googleConnected={googleConnected}
              onStageMutation={handleStageMutation}
              onClose={() => setActiveView('hologram')}
            />
          )}

          {/* Multi-Turn Chat Drawer */}
          <ChatDrawer
            open={chatOpen && activeView === 'hologram'}
            messages={messages}
            mode={chatMode}
            busy={chatBusy}
            speakingMessageId={speakingMessageId}
            onModeChange={setChatMode}
            onSendMessage={(txt) => sendChatRequest(txt)}
            onSpeakMessage={(id, txt) => void synthesizeAndPlaySpeech(txt, undefined, id)}
            onClose={() => setChatOpen(false)}
          />

          {/* Unified Bottom Control Dock */}
          {!introActive && (
            <BottomControlDock
              activePreset={activePreset}
              presets={presets}
              roomId={roomId}
              participants={participants}
              roomConnected={roomConnected}
              collapsed={dockCollapsed}
              cameraLocked={settings.cameraLocked}
              idleOrbit={settings.idleOrbit}
              activeVisualMode={visualMode}
              lastCosmicEvent={lastCosmicEvent}
              ambientTrack={settings.ambientTrack}
              musicEnabled={settings.musicEnabled}
              musicMuted={settings.musicMuted}
              musicVolume={settings.musicVolume}
              voiceVolume={settings.voiceVolume}
              musicDuckMode={settings.musicDuckMode}
              musicAutoplayBlocked={musicAutoplayBlocked}
              onToggleCollapse={() => setDockCollapsed((v) => !v)}
              onSelectPreset={handleSelectPreset}
              onPatchPreset={handlePatchPreset}
              onSavePreset={handleSavePreset}
              onSwitchRoom={handleSwitchRoom}
              onFastCommand={(cmd) => sendChatRequest(cmd, 'fast')}
              onTranscribedText={(txt) => showToast(`Transcribed: "${txt.slice(0, 60)}"`)}
              onToggleChat={() => {
                setActiveView('hologram');
                setChatOpen((v) => !v);
              }}
              onToggleCameraLock={() =>
                updateSettings({ cameraLocked: !settings.cameraLocked })
              }
              onToggleIdleOrbit={() =>
                updateSettings({ idleOrbit: !settings.idleOrbit })
              }
              onResetCamera={() => cameraActionRef.current?.resetCamera()}
              onSelectVisualMode={(mode) => handleSelectVisualMode(mode)}
              onTriggerCosmicEvent={handleTriggerCosmicEvent}
              onSelectAmbientTrack={(trackId) => {
                updateSettings({ ambientTrack: trackId, musicEnabled: true, musicMuted: false });
                void musicCtrlRef.current?.setTrack(trackId, true);
              }}
              onToggleMusicPlay={() => {
                const next = !settings.musicEnabled;
                updateSettings({ musicEnabled: next });
                void musicCtrlRef.current?.setPlaying(next);
              }}
              onToggleMusicMute={() =>
                updateSettings({ musicMuted: !settings.musicMuted })
              }
              onChangeMusicVolume={(v) => updateSettings({ musicVolume: v })}
              onChangeVoiceVolume={(v) => updateSettings({ voiceVolume: v })}
              onChangeMusicDuckMode={(mode) => updateSettings({ musicDuckMode: mode })}
              onUnlockMusicAudio={() => void handleUnlockAudio()}
              chatOpen={chatOpen}
              fastBusy={fastBusy}
            />
          )}
        </main>

        {/* Always-Visible Smart Room IoT Sidebar (desktop) / Drawer (mobile) */}
        <SmartRoomSidebar
          smartRoom={smartRoom}
          routines={routines}
          onUpdateSmartRoom={handleUpdateSmartRoom}
          onRunRoutine={handleRunRoutine}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      </div>

      {/* Explicit Confirmation Modal for Every Calendar / Task Mutation */}
      <ConfirmMutationModal
        mutation={pendingMutation}
        busy={mutationBusy}
        onConfirm={executeConfirmedMutation}
        onCancel={() => setPendingMutation(null)}
      />

      {/* Centralized HELLO EON Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        customGlbName={customGlbName}
        glbError={glbError}
        isTestingVoice={testingVoice}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onTestVoice={(voiceName) =>
          void synthesizeAndPlaySpeech(
            'Welcome back. I am EON. Your universe is ready.',
            voiceName
          )
        }
        onReplayIntro={handleReplayIntro}
        onUploadGlb={handleUploadGlb}
        onResetGlb={handleResetGlb}
      />
    </div>
  );
}
