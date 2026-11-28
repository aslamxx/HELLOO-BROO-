import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, SlidersHorizontal, Volume2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { HologramCanvas } from './components/HologramCanvas';
import { SmartRoomSidebar } from './components/SmartRoomSidebar';
import { BottomControlDock } from './components/BottomControlDock';
import { PlannerPanel } from './components/PlannerPanel';
import { AdaptiveBrainPanel } from './components/AdaptiveBrainPanel';
import { ExplorePanel } from './components/ExplorePanel';
import { ChatDrawer } from './components/ChatDrawer';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { LiveVoiceClient } from './services/liveVoiceClient';
import { RoomSocketClient } from './services/roomSocket';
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
} from './services/googleWorkspace';
import type {
  ActiveView,
  AdaptivePreference,
  CalendarEventItem,
  ChatMessage,
  ChatMode,
  ExecutedActionLog,
  HabitEvent,
  HologramFormation,
  HologramPreset,
  LearnedRoutine,
  Participant,
  ParticleRipple,
  PendingWorkspaceMutation,
  SmartRoomState,
  TaskItem,
  VoiceSessionStatus,
} from './types/hellobro';

const INITIAL_PRESET: HologramPreset = {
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
  createdAt: new Date().toISOString(),
};

const INITIAL_SMART_ROOM: SmartRoomState = {
  ac: { on: true, tempC: 22, mode: 'cool' },
  projector: { on: false, source: 'HDMI 1', ambientSync: true },
  bulbs: { on: true, brightness: 78, colorHex: '#9D4EDD', sceneName: 'Ultraviolet' },
  plugs: { geyserOn: false, deskRigOn: true, autoOffMins: 45 },
};

const INITIAL_LOCAL_TASKS: TaskItem[] = [
  {
    id: 'local-task-1',
    title: 'Dial in evening Lock In Mode routine',
    notes: 'Sync AC 21°C + Neural Torus hologram',
    completed: false,
    source: 'local',
  },
  {
    id: 'local-task-2',
    title: 'Share neon room preset link with the crew',
    notes: 'Test live collaborative particle ripples together',
    completed: false,
    source: 'local',
  },
];

const INITIAL_LOCAL_EVENTS: CalendarEventItem[] = [
  {
    id: 'local-ev-1',
    summary: 'Deep Focus Creative Sprint',
    location: 'Smart Room Studio',
    start: new Date(Date.now() + 3600_000).toISOString(),
    end: new Date(Date.now() + 3600_000 * 2).toISOString(),
    source: 'local',
  },
];

export default function App() {
  // Parse room & preset from URL for shareable room presets
  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room') || 'neon-studio';
  const initialPresetParam = urlParams.get('preset') || undefined;

  const [activeView, setActiveView] = useState<ActiveView>('hologram');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // 3D Hologram & Collaboration State
  const [roomId, setRoomId] = useState(initialRoomId);
  const [roomConnected, setRoomConnected] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [presets, setPresets] = useState<HologramPreset[]>([INITIAL_PRESET]);
  const [activePreset, setActivePreset] = useState<HologramPreset>(INITIAL_PRESET);
  const [smartRoom, setSmartRoom] = useState<SmartRoomState>(INITIAL_SMART_ROOM);

  // Adaptive Memory & Alexa-style Routines
  const [preferences, setPreferences] = useState<AdaptivePreference[]>([]);
  const [habits, setHabits] = useState<HabitEvent[]>([]);
  const [routines, setRoutines] = useState<LearnedRoutine[]>([]);

  // Live Voice Agent State (gemini-3.8-live)
  const [voiceStatus, setVoiceStatus] = useState<VoiceSessionStatus>('idle');
  const [voiceStatusText, setVoiceStatusText] = useState<string>('');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voicePersona, setVoicePersona] = useState<'Puck' | 'Zephyr'>('Puck');
  const [liveUserLine, setLiveUserLine] = useState('');
  const [liveAgentLine, setLiveAgentLine] = useState('');

  // Multi-Turn Chat State
  const [chatMode, setChatMode] = useState<ChatMode>('companion');
  const [chatBusy, setChatBusy] = useState(false);
  const [fastBusy, setFastBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'Yo, HELLO BRO is online. Click Initialize Voice and say "Hello Bro", tap the 3D hologram to ripple particles with your crew, or hit me up here to control your room and lock in your Google Calendar & Tasks.',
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

  // Mutable refs for 60fps 3D canvas without React re-renders
  const audioLevelsRef = useRef<{ mic: number; agent: number }>({ mic: 0, agent: 0 });
  const latestRippleRef = useRef<ParticleRipple | null>(null);
  const roomSocketRef = useRef<RoomSocketClient | null>(null);
  const liveVoiceRef = useRef<LiveVoiceClient | null>(null);
  const smartRoomRef = useRef(smartRoom);
  const activePresetRef = useRef(activePreset);
  const routinesRef = useRef(routines);
  const presetsRef = useRef(presets);
  const googleConnectedRef = useRef(googleConnected);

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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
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
      // ignore network error on background refresh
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

  // Load initial presets & adaptive memory
  useEffect(() => {
    void refreshPresets();
    void refreshMemory();
  }, [refreshPresets, refreshMemory]);

  // Keyboard shortcut 'H' for Zen / Cinema dock collapse
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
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
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to sync Google Workspace.');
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
      void logHabitEvent(`Switched hologram to ${nextPreset.name}`, 'hologram', nextPreset.formation);
    },
    [roomId, logHabitEvent]
  );

  const handlePatchPreset = useCallback(
    (patch: Partial<HologramPreset>) => {
      const next: HologramPreset = { ...activePresetRef.current, ...patch };
      setActivePreset(next);
      roomSocketRef.current?.emitPreset(next);
    },
    []
  );

  const handleSavePreset = async (name: string): Promise<HologramPreset | null> => {
    try {
      const resp = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activePreset,
          id: undefined,
          name,
          creator: googleUser?.displayName || 'Creator',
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

  // Run an Alexa-style Learned Routine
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

      // Spawn celebration holographic ripple
      latestRippleRef.current = {
        id: `rip-${Date.now()}`,
        x: 0,
        y: 2.45,
        z: 0,
        colorHex: merged.bulbs.colorHex || '#B8FF00',
        intensity: 1.2,
        senderHandle: 'HELLO BRO',
        createdAt: Date.now(),
      };

      void fetch(`/api/routines/${encodeURIComponent(routine.id)}/run`, { method: 'POST' }).then(
        () => refreshMemory()
      );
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

  // Unified AI Tool Call Executor (shared between Live Voice & Chat/Fast commands)
  const applyAiToolCalls = useCallback(
    (calls: Array<{ id?: string; name: string; args: Record<string, unknown> }>): ExecutedActionLog[] => {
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
            next.plugs.geyserOn = typeof args.on === 'boolean' ? args.on : !next.plugs.geyserOn;
            logs.push({
              type: 'room',
              summary: `Geyser Plug ${next.plugs.geyserOn ? 'On' : 'Off'}`,
            });
          } else if (device === 'desk_rig') {
            next.plugs.deskRigOn = typeof args.on === 'boolean' ? args.on : !next.plugs.deskRigOn;
            logs.push({
              type: 'room',
              summary: `Desk Rig ${next.plugs.deskRigOn ? 'On' : 'Off'}`,
            });
          }

          handleUpdateSmartRoom(next, `Voice/AI controlled ${device}`, logs[logs.length - 1]?.summary);
        } else if (call.name === 'set_hologram_preset') {
          const validFormations: HologramFormation[] = ['nebula', 'torus', 'helix', 'matrix', 'vortex'];
          const rawFormation = String(args.formation || 'nebula').toLowerCase() as HologramFormation;
          const formation = validFormations.includes(rawFormation) ? rawFormation : 'nebula';
          const patch: Partial<HologramPreset> = {
            formation,
            ...(typeof args.presetName === 'string' ? { name: args.presetName } : {}),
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
          latestRippleRef.current = {
            id: `rip-ai-${Date.now()}`,
            x: 0,
            y: 2.45,
            z: 0,
            colorHex: '#FF2A85',
            intensity: 1.15,
            senderHandle: 'HELLO BRO',
            createdAt: Date.now(),
          };
          logs.push({
            type: 'hologram',
            summary: `Morphed hologram to ${formation}`,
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
            title: isGoogle ? 'Add Google Task from HELLO BRO?' : 'Add Task from HELLO BRO?',
            targetName: title,
            description: isGoogle
              ? `HELLO BRO prepared "${title}" for your Google Tasks list${due ? ` (due ${due})` : ''}.`
              : `HELLO BRO prepared "${title}" for your local task board.`,
            requiresGoogleAuth: isGoogle,
            payload: { title, notes, due },
          });
          logs.push({ type: 'proposal', summary: `Staged task confirmation: "${title}"` });
        } else if (call.name === 'propose_calendar_event') {
          const summary = String(args.summary || 'HELLO BRO Event');
          const startDate = new Date(String(args.startIso || new Date(Date.now() + 3600_000).toISOString()));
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
          logs.push({ type: 'proposal', summary: `Staged calendar confirmation: "${summary}"` });
        }
      }

      return logs;
    },
    [handlePatchPreset, handleRunRoutine, handleStageMutation, handleUpdateSmartRoom, refreshMemory]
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
        latestRippleRef.current = ripple;
      },
      onConnectionChange: (connected) => setRoomConnected(connected),
    });

    roomSocketRef.current = client;
    client.connect(roomId, `Bro-${Math.floor(100 + Math.random() * 899)}`, initialPresetParam);

    return () => {
      client.disconnect();
      roomSocketRef.current = null;
    };
  }, [roomId, initialPresetParam]);

  // Live Voice Client Lifecycle (gemini-3.8-live)
  useEffect(() => {
    const voice = new LiveVoiceClient({
      onStatusChange: (status, detail) => {
        setVoiceStatus(status);
        if (detail !== undefined) setVoiceStatusText(detail);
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
          showToast(`HELLO BRO: ${logs[0].summary}`);
        }
      },
      onAudioLevels: (levels) => {
        audioLevelsRef.current = levels;
      },
    });
    liveVoiceRef.current = voice;

    return () => {
      voice.disconnect();
      liveVoiceRef.current = null;
    };
  }, [applyAiToolCalls, showToast]);

  const handleToggleVoice = async () => {
    if (voiceStatus === 'listening' || voiceStatus === 'speaking' || voiceStatus === 'connecting') {
      liveVoiceRef.current?.disconnect();
      setLiveUserLine('');
      setLiveAgentLine('');
      return;
    }
    setLiveUserLine('');
    setLiveAgentLine('');
    await liveVoiceRef.current?.connect(roomId, voicePersona);
  };

  const handleToggleMute = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    liveVoiceRef.current?.setMuted(next);
  };

  // Pointer click on 3D hologram -> local optimistic ripple + WebSocket room broadcast
  const handleSpawnRipple = useCallback(
    (coords: { x: number; y: number; z: number }) => {
      const ripple: ParticleRipple = {
        id: `rip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        ...coords,
        colorHex: smartRoomRef.current.bulbs.on ? smartRoomRef.current.bulbs.colorHex : '#B8FF00',
        intensity: 1.0,
        senderHandle: 'You',
        createdAt: Date.now(),
      };
      latestRippleRef.current = ripple;
      roomSocketRef.current?.emitRipple(ripple);
    },
    []
  );

  // Send message to Multi-Turn Chat or Low-Latency Command Bar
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
      if (!resp.ok) throw new Error(data.error || 'HELLO BRO request failed.');

      const executedLogs = data.toolCalls?.length ? applyAiToolCalls(data.toolCalls) : [];
      const replyMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.text || 'Bet, all set.',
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
    const clean = newRoom.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'neon-studio';
    setRoomId(clean);
    const url = new URL(window.location.href);
    url.searchParams.set('room', clean);
    window.history.replaceState({}, '', url.toString());
    showToast(`Joined collaborative room "${clean}"`);
  };

  const isVoiceLive = voiceStatus === 'listening' || voiceStatus === 'speaking';

  return (
    <div className="h-screen w-screen flex flex-col bg-[#07060D] text-[#F4F3FA] overflow-hidden">
      {/* Top Bar: Clean 3-Zone Contract */}
      <header className="h-14 shrink-0 px-5 border-b border-[#9D4EDD]/25 bg-[#100E1B] flex items-center justify-between gap-8 z-30">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('hologram')}
          className="font-display text-lg font-bold tracking-wider text-[#F4F3FA] hover:text-[#B8FF00] transition-colors whitespace-nowrap shrink-0"
        >
          HELLO BRO
        </button>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav aria-label="Primary views" className="hidden md:flex items-center gap-7 text-sm font-medium">
          {(
            [
              { id: 'hologram', label: 'Hologram' },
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
                  ? 'border-[#B8FF00] text-[#F4F3FA]'
                  : 'border-transparent text-[#9A94B8] hover:text-[#F4F3FA]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Open Smart Room Deck"
            className="lg:hidden h-9 px-2.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/30 text-xs font-medium text-[#F4F3FA] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#B8FF00]" />
            Room
          </button>

          <button
            type="button"
            onClick={handleToggleVoice}
            className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              isVoiceLive
                ? 'bg-[#FF2A85] hover:bg-[#e11d74] text-white'
                : voiceStatus === 'connecting'
                  ? 'bg-[#9D4EDD] text-white'
                  : 'bg-[#B8FF00] hover:bg-[#ccff33] text-[#07060D]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            {voiceStatus === 'connecting'
              ? 'Connecting...'
              : isVoiceLive
                ? 'End Voice'
                : 'Initialize Voice'}
          </button>
        </div>
      </header>

      {/* Mobile Compact View Bar */}
      <div className="md:hidden flex items-center justify-around px-3 py-1.5 bg-[#100E1B] border-b border-[#9D4EDD]/20 text-xs">
        {(
          [
            { id: 'hologram', label: 'Hologram' },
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
              activeView === item.id ? 'text-[#B8FF00]' : 'text-[#9A94B8]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Split Workspace: Full-Bleed 3D Hologram Stage + Always-Visible Smart Room Sidebar */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Center 3D Holographic Viewport */}
        <main className="flex-1 min-w-0 relative h-full">
          <HologramCanvas
            preset={activePreset}
            smartRoom={smartRoom}
            audioLevelsRef={audioLevelsRef}
            latestRippleRef={latestRippleRef}
            onSpawnRipple={handleSpawnRipple}
          />

          {/* Quiet Minimal Top-Left Scene Meta & Live Voice Caption Overlay */}
          <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-sm space-y-2">
            <div className="text-xs text-[#9A94B8] font-mono-tabular">
              <span className="text-[#F4F3FA] font-medium">{activePreset.name}</span>
              {' · '}
              <span className="capitalize">{activePreset.formation}</span>
              {' · '}
              <span>Room {roomId}</span>
            </div>

            {(isVoiceLive || voiceStatus === 'error') && (
              <div className="pointer-events-auto rounded-lg bg-[#100E1B] border border-[#9D4EDD]/35 px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#B8FF00] flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5" />
                    {voiceStatus === 'speaking'
                      ? 'HELLO BRO Speaking'
                      : voiceStatus === 'listening'
                        ? 'Listening — Say "Hello Bro"'
                        : 'Voice Connection Issue'}
                  </span>
                  {isVoiceLive && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        className="px-2 py-0.5 rounded bg-[#181529] border border-[#9D4EDD]/25 text-[11px] text-[#F4F3FA] flex items-center gap-1"
                      >
                        {voiceMuted ? <MicOff className="w-3 h-3 text-[#FF2A85]" /> : <Mic className="w-3 h-3 text-[#B8FF00]" />}
                        {voiceMuted ? 'Muted' : 'Mic On'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = voicePersona === 'Puck' ? 'Zephyr' : 'Puck';
                          setVoicePersona(next);
                          if (isVoiceLive) {
                            void liveVoiceRef.current?.connect(roomId, next);
                          }
                        }}
                        className="px-2 py-0.5 rounded bg-[#181529] border border-[#9D4EDD]/25 text-[11px] text-[#9A94B8] hover:text-[#F4F3FA]"
                      >
                        Voice: {voicePersona}
                      </button>
                    </div>
                  )}
                </div>

                {voiceStatus === 'error' && voiceStatusText && (
                  <p className="text-xs text-[#FF2A85]">{voiceStatusText}</p>
                )}
                {liveUserLine && (
                  <p className="text-xs text-[#9A94B8] leading-snug">You: {liveUserLine}</p>
                )}
                {liveAgentLine && (
                  <p className="text-xs text-[#F4F3FA] leading-snug">HELLO BRO: {liveAgentLine}</p>
                )}
              </div>
            )}
          </div>

          {/* Feedback Toast */}
          {toast && (
            <div
              role="status"
              className="pointer-events-none absolute top-4 right-4 z-30 max-w-xs rounded-lg bg-[#181529] border border-[#B8FF00]/50 px-3.5 py-2 text-xs text-[#F4F3FA] shadow-xl"
            >
              {toast}
            </div>
          )}

          {/* Contextual Left Panels (Hologram stays live underneath) */}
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
            onModeChange={setChatMode}
            onSendMessage={(txt) => sendChatRequest(txt)}
            onClose={() => setChatOpen(false)}
          />

          {/* Unified Collapsible Bottom Control Dock */}
          <BottomControlDock
            activePreset={activePreset}
            presets={presets}
            roomId={roomId}
            participants={participants}
            roomConnected={roomConnected}
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((v) => !v)}
            onSelectPreset={handleSelectPreset}
            onPatchPreset={handlePatchPreset}
            onSavePreset={handleSavePreset}
            onSwitchRoom={handleSwitchRoom}
            onFastCommand={(cmd) => sendChatRequest(cmd, 'fast')}
            onTranscribedText={(tr) => showToast(`Transcribed: "${tr.slice(0, 64)}"`)}
            onToggleChat={() => {
              setActiveView('hologram');
              setChatOpen((v) => !v);
            }}
            chatOpen={chatOpen && activeView === 'hologram'}
            fastBusy={fastBusy}
          />
        </main>

        {/* Always-Visible Smart Room Sidebar */}
        <SmartRoomSidebar
          smartRoom={smartRoom}
          routines={routines}
          onUpdateSmartRoom={handleUpdateSmartRoom}
          onRunRoutine={handleRunRoutine}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      </div>

      {/* Explicit Confirmation Modal for Google Calendar & Tasks Mutations */}
      <ConfirmMutationModal
        mutation={pendingMutation}
        busy={mutationBusy}
        onConfirm={executeConfirmedMutation}
        onCancel={() => setPendingMutation(null)}
      />
    </div>
  );
}
