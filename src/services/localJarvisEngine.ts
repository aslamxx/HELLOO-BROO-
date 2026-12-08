import type {
  AdaptivePreference,
  CalendarEventItem,
  ChatMessage,
  ConversationToneMode,
  HologramFormation,
  HologramPreset,
  LearnedRoutine,
  SmartRoomState,
  TaskItem,
} from '../types/eon';

export interface LocalJarvisResponse {
  text: string;
  toolCalls: Array<{ id?: string; name: string; args: Record<string, unknown> }>;
  source: 'local_llm' | 'offline_jarvis';
  latencyMs: number;
}

export function isSafeLocalLlmUrl(rawUrl: string): { valid: boolean; normalized?: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a local AI endpoint URL (e.g. http://127.0.0.1:11434/v1/chat/completions).' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// or https:// local endpoints are supported.' };
  }
  const host = parsed.hostname.toLowerCase();
  const isLocalHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

  if (!isLocalHost) {
    return {
      valid: false,
      error: 'Air-Gapped Local AI only allows localhost (127.0.0.1) or private LAN addresses so data never leaves your network.',
    };
  }
  return { valid: true, normalized: parsed.toString() };
}

export async function testLocalLlmConnection(
  endpoint: string,
  model: string
): Promise<{ ok: boolean; message: string }> {
  const check = isSafeLocalLlmUrl(endpoint);
  if (!check.valid || !check.normalized) {
    return { ok: false, message: check.error || 'Invalid local endpoint.' };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(check.normalized, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model.trim() || 'llama3.2',
        messages: [{ role: 'user', content: 'Reply with: OK' }],
        max_tokens: 12,
        stream: false,
      }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      return {
        ok: false,
        message: `Local server responded with status ${resp.status}. Make sure Ollama/LM Studio has CORS enabled.`,
      };
    }
    return { ok: true, message: `Connected to local model "${model.trim() || 'llama3.2'}".` };
  } catch {
    return {
      ok: false,
      message:
        'Could not reach local AI server. Run Ollama locally (with OLLAMA_ORIGINS=*) or use built-in Offline JARVIS commands.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

function buildLocalSystemPrompt(context: {
  tone: ConversationToneMode;
  smartRoom: SmartRoomState;
  activePreset: HologramPreset;
  preferences: AdaptivePreference[];
  tasks: TaskItem[];
}): string {
  const toneLine =
    context.tone === 'funny'
      ? 'Use sharp wit and playful banter unless the topic is serious.'
      : context.tone === 'genz'
        ? 'Use natural, relaxed Gen-Z energy unless the topic is serious.'
        : context.tone === 'serious'
          ? 'Stay calm, direct, and executive with zero slang.'
          : 'Auto-adapt tone between witty/funny, Gen-Z casual, or serious/focused based on the user message.';

  const prefs = context.preferences.slice(0, 8).map((p) => `${p.key}: ${p.value}`).join('; ');
  const openTasks = context.tasks
    .filter((t) => !t.completed)
    .slice(0, 6)
    .map((t) => t.title)
    .join('; ');

  return [
    'You are AEON, running in 100% Air-Gapped Private JARVIS Mode on the user’s own machine. Zero data is shared outside.',
    toneLine,
    'STRICT ZERO-HALLUCINATION RULE: Never invent facts or guess missing details. If anything is unclear or missing, ask 1-2 short clarifying questions instead of bluffing.',
    `Active Scene: ${context.activePreset.name} (${context.activePreset.formation}). AC: ${context.smartRoom.ac.on ? `${context.smartRoom.ac.tempC}C` : 'off'}. Lights: ${context.smartRoom.bulbs.on ? `${context.smartRoom.bulbs.brightness}%` : 'off'}.`,
    prefs ? `Local Preferences: ${prefs}` : '',
    openTasks ? `Open Tasks: ${openTasks}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function runOfflineJarvisCommand(
  input: string,
  context: {
    tone: ConversationToneMode;
    smartRoom: SmartRoomState;
    activePreset: HologramPreset;
    preferences: AdaptivePreference[];
    routines: LearnedRoutine[];
    tasks: TaskItem[];
    events: CalendarEventItem[];
    history: ChatMessage[];
  }
): { text: string; toolCalls: Array<{ id?: string; name: string; args: Record<string, unknown> }> } {
  const lower = input.toLowerCase().trim();
  const toolCalls: Array<{ id?: string; name: string; args: Record<string, unknown> }> = [];

  // 1. Time / Date
  if (/\b(what time|current time|time is it|today'?s date|what day)\b/.test(lower)) {
    const now = new Date();
    const formatted = now.toLocaleString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    return {
      text: `It's ${formatted} locally on your device. Everything is running privately offline.`,
      toolCalls,
    };
  }

  // 2. Privacy / Vault Status
  if (/\b(privacy|private|air.?gap|vault|jarvis|data|sharing|security)\b/.test(lower)) {
    return {
      text: `Air-Gapped Private Mode is active. Your vault holds ${context.tasks.length} tasks, ${context.preferences.length} saved traits, and ${context.history.length} messages encrypted locally in your browser—zero cloud sync, zero room broadcast, and zero external data sharing.`,
      toolCalls,
    };
  }

  // 3. Smart Room Controls (AC, Bulbs, Projector, Desk Rig)
  if (/\b(ac|air conditioner|aircon|temperature|temp)\b/.test(lower)) {
    const tempMatch = lower.match(/\b(1[6-9]|2[0-9]|30)\b/);
    const turnOff = /\b(off|stop|shut|disable)\b/.test(lower);
    const turnOn = /\b(on|start|enable)\b/.test(lower) || Boolean(tempMatch);
    const args: Record<string, unknown> = { device: 'ac' };
    if (turnOff) args.on = false;
    else if (turnOn) args.on = true;
    if (tempMatch) args.tempC = Number(tempMatch[1]);
    if (/\beco\b/.test(lower)) args.acMode = 'eco';
    if (/\bturbo\b/.test(lower)) args.acMode = 'turbo';
    toolCalls.push({ name: 'control_room_device', args });
    return {
      text: turnOff
        ? 'AC switched off locally.'
        : `AC updated locally${tempMatch ? ` to ${tempMatch[1]}°C` : ''}.`,
      toolCalls,
    };
  }

  if (/\b(light|lights|bulb|bulbs|lamp)\b/.test(lower)) {
    const turnOff = /\b(off|dim out|shut)\b/.test(lower);
    const brightMatch = lower.match(/\b(\d{1,3})\s*%/);
    const colorMap: Array<[RegExp, string, string]> = [
      [/\bcyan|blue\b/, '#22D3EE', 'Electric Cyan'],
      [/\bpurple|violet|orchid\b/, '#A855F7', 'Ultraviolet'],
      [/\bpink|magenta\b/, '#D946EF', 'Orchid Magenta'],
      [/\bwarm|amber|orange|gold\b/, '#F59E0B', 'Warm Amber'],
      [/\bgreen|lime\b/, '#B4F82A', 'Neon Lime'],
    ];
    const matchedColor = colorMap.find(([re]) => re.test(lower));
    const args: Record<string, unknown> = {
      device: 'bulbs',
      on: !turnOff,
      ...(brightMatch ? { brightness: Math.max(5, Math.min(100, Number(brightMatch[1]))) } : {}),
      ...(matchedColor ? { colorHex: matchedColor[1], sceneName: matchedColor[2] } : {}),
    };
    toolCalls.push({ name: 'control_room_device', args });
    return {
      text: turnOff
        ? 'Room lights switched off.'
        : `Lights tuned locally${matchedColor ? ` to ${matchedColor[2]}` : ''}${brightMatch ? ` at ${brightMatch[1]}%` : ''}.`,
      toolCalls,
    };
  }

  if (/\b(projector|tv|screen)\b/.test(lower)) {
    const turnOff = /\b(off|close|stop)\b/.test(lower);
    toolCalls.push({ name: 'control_room_device', args: { device: 'projector', on: !turnOff } });
    return {
      text: turnOff ? 'Projector turned off.' : 'Projector powered on.',
      toolCalls,
    };
  }

  // 4. 3D Hologram Formations
  const formations: HologramFormation[] = ['nebula', 'torus', 'helix', 'matrix', 'vortex', 'eon_constellation'];
  const matchedFormation = formations.find((f) => lower.includes(f.replace('_', ' ')) || lower.includes(f));
  if (matchedFormation) {
    toolCalls.push({
      name: 'set_hologram_preset',
      args: { formation: matchedFormation, presetName: matchedFormation.toUpperCase() },
    });
    return {
      text: `Shifted the 3D Neural Cosmos locally into ${matchedFormation.replace('_', ' ')} formation.`,
      toolCalls,
    };
  }

  // 5. Add Task / Reminder locally
  const taskMatch = input.match(/(?:add task|remind me to|create task|todo|note to self)[:\s-]+(.+)/i);
  if (taskMatch && taskMatch[1].trim()) {
    const title = taskMatch[1].trim().slice(0, 120);
    toolCalls.push({
      name: 'propose_task',
      args: { title, notes: 'Captured offline in Private JARVIS Vault' },
    });
    return {
      text: `Staged "${title}" for your local private task list. Confirm it to save inside your encrypted vault.`,
      toolCalls,
    };
  }

  // 6. Search Local Vault Tasks / Memory
  if (/\b(my tasks|show tasks|what'?s on my list|schedule|calendar|events)\b/.test(lower)) {
    const open = context.tasks.filter((t) => !t.completed);
    const taskSummary =
      open.length > 0
        ? `Open local tasks (${open.length}): ${open.slice(0, 5).map((t) => t.title).join(' · ')}.`
        : 'You have no pending local tasks right now.';
    const eventSummary =
      context.events.length > 0
        ? ` Next event: ${context.events[0].summary}.`
        : '';
    return { text: `${taskSummary}${eventSummary}`, toolCalls };
  }

  // 7. Greeting / Wake
  if (/^(hey|hi|hello|yo|sup|aeon|eon|jarvis)\b/.test(lower) && lower.length < 36) {
    const reply =
      context.tone === 'genz'
        ? 'Yo, AEON is locked in locally—zero cloud, zero leaks. What are we tackling?'
        : context.tone === 'funny'
          ? 'At your service, strictly off the grid. No cloud spies, just you, me, and your encrypted vault—what do you need?'
          : 'AEON online in Air-Gapped Private Mode. How can I assist you locally?';
    return { text: reply, toolCalls };
  }

  // 8. Honest zero-hallucination offline boundary response
  return {
    text:
      'I am running in 100% Air-Gapped Offline Mode right now, so I will not send this prompt to the cloud or guess an answer. Locally I can control your Smart Room, shift 3D scenes, manage tasks, or search your encrypted vault—or connect a local Ollama server in the Privacy Shield drawer for full offline AI chat.',
    toolCalls,
  };
}

export async function runAirGappedLocalChat(input: {
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  endpoint: string;
  model: string;
  tone: ConversationToneMode;
  smartRoom: SmartRoomState;
  activePreset: HologramPreset;
  preferences: AdaptivePreference[];
  routines: LearnedRoutine[];
  tasks: TaskItem[];
  events: CalendarEventItem[];
  history: ChatMessage[];
}): Promise<LocalJarvisResponse> {
  const startedAt = Date.now();
  const latestUserText = [...input.messages].reverse().find((m) => m.role === 'user')?.text || '';

  // First check instant offline JARVIS device/vault/scene commands
  const offlineResult = runOfflineJarvisCommand(latestUserText, {
    tone: input.tone,
    smartRoom: input.smartRoom,
    activePreset: input.activePreset,
    preferences: input.preferences,
    routines: input.routines,
    tasks: input.tasks,
    events: input.events,
    history: input.history,
  });

  if (offlineResult.toolCalls.length > 0) {
    return {
      text: offlineResult.text,
      toolCalls: offlineResult.toolCalls,
      source: 'offline_jarvis',
      latencyMs: Date.now() - startedAt,
    };
  }

  // Try user's self-hosted local OpenAI-compatible/Ollama server if valid loopback/LAN URL
  const urlCheck = isSafeLocalLlmUrl(input.endpoint);
  if (urlCheck.valid && urlCheck.normalized) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const systemPrompt = buildLocalSystemPrompt({
        tone: input.tone,
        smartRoom: input.smartRoom,
        activePreset: input.activePreset,
        preferences: input.preferences,
        tasks: input.tasks,
      });

      const resp = await fetch(urlCheck.normalized, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: input.model.trim() || 'llama3.2',
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            ...input.messages.slice(-12).map((m) => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.text,
            })),
          ],
        }),
        signal: controller.signal,
      });

      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          message?: { content?: string };
          response?: string;
        };
        const content =
          data.choices?.[0]?.message?.content?.trim() ||
          data.message?.content?.trim() ||
          data.response?.trim();
        if (content) {
          return {
            text: content,
            toolCalls: [],
            source: 'local_llm',
            latencyMs: Date.now() - startedAt,
          };
        }
      }
    } catch {
      // Local LLM server not running — cleanly fall back to built-in offline router
    } finally {
      window.clearTimeout(timer);
    }
  }

  return {
    text: offlineResult.text,
    toolCalls: offlineResult.toolCalls,
    source: 'offline_jarvis',
    latencyMs: Date.now() - startedAt,
  };
}
