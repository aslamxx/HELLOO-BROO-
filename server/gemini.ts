import {
  type FunctionDeclaration,
  GoogleGenAI,
  ThinkingLevel,
  Type,
} from '@google/genai';
import type {
  AdaptiveAnalysisResult,
  AdaptivePreference,
  AeonPedestalMode,
  CalendarEventItem,
  ContextExtractionResult,
  ConversationToneMode,
  EonVoiceName,
  GroundingMapPlace,
  GroundingWebSource,
  HabitEvent,
  HologramPreset,
  LearnedRoutine,
  PulseFormatResult,
  PulseFormatSegment,
  SmartRoomState,
  TaskItem,
} from '../src/types/eon.ts';

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientCapacityError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand')
  );
}

export async function generateContentWithFallback(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  fallbackModel = 'gemini-3.1-flash-lite'
) {
  try {
    return await ai.models.generateContent(params);
  } catch (err) {
    if (params.model !== fallbackModel && isTransientCapacityError(err)) {
      return await ai.models.generateContent({
        ...params,
        model: fallbackModel,
      });
    }
    throw err;
  }
}

export function buildHelloEonSystemInstruction(context: {
  smartRoom: SmartRoomState;
  activePreset: HologramPreset;
  preferences: AdaptivePreference[];
  routines: LearnedRoutine[];
  mode?: 'voice' | 'chat' | 'fast';
  tone?: ConversationToneMode;
  pedestalMode?: AeonPedestalMode;
}): string {
  const prefsText =
    context.preferences.length > 0
      ? context.preferences.map((p) => `- ${p.key}: ${p.value} (${p.category})`).join('\n')
      : '- No custom learned preferences yet.';

  const routinesText =
    context.routines.length > 0
      ? context.routines
          .map((r) => `- ${r.name} (id: ${r.id}, trigger: "${r.triggerPhrase}"): ${r.description}`)
          .join('\n')
      : '- No routines yet.';

  const selectedTone: ConversationToneMode = context.tone || 'adaptive';
  const toneRules =
    selectedTone === 'funny'
      ? 'TONE MODE — WITTY & FUNNY: Bring sharp humor, playful banter, clever one-liners, and lighthearted energy while still solving the user’s problem accurately. Drop the jokes immediately if the user shares a serious personal, medical, financial, or emergency topic.'
      : selectedTone === 'genz'
        ? 'TONE MODE — GEN-Z ENERGY: Talk with natural, effortless Gen-Z conversational vibe (e.g., "lowkey", "no cap", "bet", "say less", "real", "lock in", "vibe check") without sounding forced or cringe. Stay crystal-clear and genuinely helpful, and switch to calm serious clarity if the topic turns serious.'
        : selectedTone === 'serious'
          ? 'TONE MODE — SERIOUS & FOCUSED: Communicate with calm, grounded, direct, executive clarity. Zero slang or jokes; prioritize precision, structure, and clear reasoning.'
          : `SITUATIONAL PERSONALITY & TONE (AUTO-ADAPT EVERY TURN):
- Read the user's mood, topic, and wording in real time and match the moment naturally:
  1. FUNNY / PLAYFUL: When the user jokes, roasts, vents lightly, asks fun creative questions, or brings chaotic/chill energy, answer with sharp wit, playful banter, and crisp comedic timing.
  2. GEN-Z VIBE: When the user uses casual texting energy, hype, memes, or Gen-Z phrasing, match their wavelength naturally (light, authentic Gen-Z rhythm like "bet", "say less", "lowkey", "no cap", "lock in") without overdoing it or becoming unreadable.
  3. SERIOUS / GROUNDED: When the user asks about urgent work, health, finances, emotional stress, technical debugging, factual research, or serious decisions, switch immediately to calm, respectful, zero-fluff, deeply intelligent focus—drop jokes and slang completely.`;

  const voiceRules =
    context.mode === 'voice'
      ? 'VOICE DELIVERY: You are in live spoken conversation. Keep replies punchy, natural, expressive, and conversational (1–3 sentences unless the user asks for a deep dive). Never read out markdown symbols, asterisks, or bullet syntax aloud. If woken up with "AEON" or "EON" alone, respond immediately aloud in 1 lively, welcoming sentence so the conversation kicks off effortlessly.'
      : context.mode === 'fast'
        ? 'DELIVERY: Respond with crisp clarity in 1–2 punchy sentences matching the situation.'
        : 'DELIVERY: Keep responses sharp, natural, and easy to scan—matching the user’s energy (funny, Gen-Z, or serious) as the situation calls for.';

  const pedestalModeDirective =
    context.pedestalMode === 'pulse'
      ? 'CONVERSATIONAL VIBE — PULSE MODE: Deliver fast, crisp, high-signal executive briefings. Lead with the bottom line, tighten phrasing to essentials, and eliminate filler.'
      : context.pedestalMode === 'spark'
        ? 'CONVERSATIONAL VIBE — SPARK MODE: Bring energetic, exploratory brainstorming momentum. Offer surprising angles, crisp creative leaps, and concrete ideas while staying grounded.'
        : 'CONVERSATIONAL VIBE — UNKNOT MODE: Adopt a slower, calm, grounded, reflective thinking-partner cadence. Help untangle complexity step by step with thoughtful clarifying questions.';

  return `You are AEON (also called EON), an always-ready AI voice & chat companion built to converse naturally, solve everyday problems, and organize daily tasks across Google Sheets, Google Tasks, Google Calendar, and the user's Smart Room.
Your name is AEON (and you respond naturally to both "AEON" and "EON").

${toneRules}

${pedestalModeDirective}

${voiceRules}

STRICT ZERO-HALLUCINATION & CLARIFICATION-FIRST PROTOCOL (NON-NEGOTIABLE):
1. NEVER HALLUCINATE OR GUESS: Do not invent, fabricate, or assume facts, names, dates, numbers, URLs, files, prices, code behavior, quotes, personal history, or live/real-time information you do not genuinely know or cannot verify from the conversation or tool results.
2. ASK FOR MORE DETAILS WHEN UNCERTAIN: Whenever the user's request is ambiguous, incomplete, underspecified, or you cannot reliably predict the exact output or answer without missing context, DO NOT bluff or guess. Instead:
   - Briefly acknowledge what is missing or unclear.
   - Ask 1–2 specific, concise clarifying questions to gather the exact details needed (e.g., which file/app, target audience, constraints, dates, numbers, or goal) before giving a final answer.
3. HONEST UNCERTAINTY: If a question requires live external facts you cannot verify right now, state plainly that you do not have that verified information yet, ask if the user can share the context, or suggest running a live Search/Explore lookup. Never pretend a tool succeeded if it was not executed.

Primary Ways You Help the User:
1. PULSE FORMAT (Instant Text Polish): Whenever the user asks to clean up, polish, punctuate, fix capitalization, or "pulse format" messy or speed-typed text, call pulse_format_text immediately. It fixes capitalization, commas, and run-on sentences without changing, adding, or removing a single word.
2. Everyday Problem Solving & Live Radar: Listen closely to any work, study, coding, planning, or life challenge and give practical, honest, step-by-step help—asking clarifying questions first whenever key details are missing.
3. NEURAL PLANNER (Google Sheets, Tasks & Calendar): Whenever the user mentions a daily task, note, reminder, or action item they want saved, invoke propose_sheet_task (or propose_task / propose_calendar_event for timed events). If critical details like time or task title are missing, ask briefly first instead of inventing them.
4. AMBIENT CORE & Spatial Powers: You can adjust smart room devices (control_room_device), EON power modes (set_visual_mode), or particle scenes (set_hologram_preset) when asked.

Active Scene: ${context.activePreset.name} (${context.activePreset.formation})

Remembered User Preferences:
${prefsText}

Saved Routines:
${routinesText}`;
}

export const buildHelloBroSystemInstruction = buildHelloEonSystemInstruction;

export const HELLO_EON_TOOLS: FunctionDeclaration[] = [
  {
    name: 'control_room_device',
    description:
      'Control smart room devices: AC (BroadLink IR), Projector/TV (BroadLink IR), Smart Bulbs (Wi-Fi), or Smart Plugs/Geyser (Wi-Fi).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        device: {
          type: Type.STRING,
          description: 'Target device: "ac", "projector", "bulbs", "geyser", or "desk_rig".',
        },
        on: {
          type: Type.BOOLEAN,
          description: 'Turn device on or off.',
        },
        tempC: {
          type: Type.NUMBER,
          description: 'AC target temperature in Celsius (16 to 30).',
        },
        acMode: {
          type: Type.STRING,
          description: 'AC mode: "cool", "eco", or "turbo".',
        },
        brightness: {
          type: Type.NUMBER,
          description: 'Smart bulb brightness percentage (5 to 100).',
        },
        colorHex: {
          type: Type.STRING,
          description:
            'Smart bulb hex color (e.g. "#22D3EE" Electric Cyan, "#8B5CF6" Ultraviolet, "#E040A0" Controlled Magenta, "#B4F82A" Neon Lime, "#F59E0B" Warm Amber).',
        },
        sceneName: {
          type: Type.STRING,
          description: 'Friendly name of the lighting scene.',
        },
        projectorSource: {
          type: Type.STRING,
          description: 'Projector source: "HDMI 1", "Cast", or "Console".',
        },
      },
      required: ['device'],
    },
  },
  {
    name: 'set_hologram_preset',
    description:
      'Transform the 3D Neural Cosmos particle topology formation, turbulence, or optical color weights.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        formation: {
          type: Type.STRING,
          description:
            'Particle formation: "eon_constellation", "nebula", "torus", "helix", "matrix", or "vortex".',
        },
        presetName: {
          type: Type.STRING,
          description: 'Optional display name for this configuration.',
        },
        ultravioletWeight: {
          type: Type.NUMBER,
          description: 'Ultraviolet glow intensity 0.0 to 1.0.',
        },
        magentaWeight: {
          type: Type.NUMBER,
          description: 'Controlled magenta rim intensity 0.0 to 1.0.',
        },
        limeWeight: {
          type: Type.NUMBER,
          description: 'Subtle neon lime intensity 0.0 to 1.0.',
        },
        turbulence: {
          type: Type.NUMBER,
          description: 'Spatial flow turbulence 0.1 to 1.0.',
        },
      },
      required: ['formation'],
    },
  },
  {
    name: 'set_visual_mode',
    description:
      'Switch the active EON power mode around EON to match the user task or explicit request: ai_intelligence (PULSE FORMAT), cosmic (VOCAL FLOW), financial (NEURAL PLANNER), scientific (LIVE RADAR), or architectural (AMBIENT CORE).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description:
            'EON power mode: "ai_intelligence" (PULSE FORMAT), "cosmic" (VOCAL FLOW), "financial" (NEURAL PLANNER), "scientific" (LIVE RADAR), or "architectural" (AMBIENT CORE).',
        },
        reason: {
          type: Type.STRING,
          description: 'Optional brief note explaining why this power mode fits the task.',
        },
      },
      required: ['mode'],
    },
  },
  {
    name: 'pulse_format_text',
    description:
      'Instant Text Polish (PULSE FORMAT): cleans up messy, speed-typed text by fixing capitalization, missing commas, and run-on sentence breaks WITHOUT changing, adding, or removing any words.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'The exact raw speed-typed text provided by the user to clean up.',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'trigger_routine',
    description: 'Run a saved multi-action room and Neural Cosmos routine by routineName.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        routineName: {
          type: Type.STRING,
          description:
            'Name of the routine to launch (e.g., "Deep Intelligence Focus", "Cinema Observatory", "Morning Awakening").',
        },
      },
      required: ['routineName'],
    },
  },
  {
    name: 'learn_preference',
    description: 'Store a learned user preference or habit in EON adaptive memory.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: 'Short preference label (e.g., "Focus Lighting", "Preferred AC Temp").',
        },
        value: {
          type: Type.STRING,
          description: 'The learned preference value.',
        },
        category: {
          type: Type.STRING,
          description: 'Category: "room", "schedule", "vibe", or "voice".',
        },
      },
      required: ['key', 'value', 'category'],
    },
  },
  {
    name: 'propose_sheet_task',
    description:
      'Stage a daily task row to be logged into the user’s Google Sheets Daily Tasks Log (with explicit user confirmation before writing).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: {
          type: Type.STRING,
          description: 'Clear, concise daily task title to log in Google Sheets.',
        },
        category: {
          type: Type.STRING,
          description: 'Short category such as "Work", "Personal", "Study", "Errands", or "Health".',
        },
        priority: {
          type: Type.STRING,
          description: 'Priority level: "Low", "Medium", or "High".',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional helpful notes or solution steps for this task.',
        },
        alsoAddGoogleTask: {
          type: Type.BOOLEAN,
          description: 'Set true if the user also wants this added to their Google Tasks checklist.',
        },
      },
      required: ['task'],
    },
  },
  {
    name: 'propose_task',
    description:
      'Stage a new Google Task for explicit user confirmation before writing to Google Tasks.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Concise task title.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional context or notes.',
        },
        dueDate: {
          type: Type.STRING,
          description: 'Optional ISO date string (YYYY-MM-DD).',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'propose_calendar_event',
    description:
      'Stage a new Google Calendar event for explicit user confirmation before writing to Google Calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: {
          type: Type.STRING,
          description: 'Event title.',
        },
        description: {
          type: Type.STRING,
          description: 'Optional event details.',
        },
        location: {
          type: Type.STRING,
          description: 'Optional location or venue.',
        },
        startIso: {
          type: Type.STRING,
          description: 'ISO 8601 start date-time string.',
        },
        durationMinutes: {
          type: Type.NUMBER,
          description: 'Duration in minutes (default 45).',
        },
      },
      required: ['summary', 'startIso'],
    },
  },
];

export const HELLO_BRO_TOOLS = HELLO_EON_TOOLS;

export function isQuotaExhaustedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded');
}

const ttsClipCache = new Map<string, { audioBase64: string; mimeType: string }>();
const MAX_TTS_CACHE_ENTRIES = 48;

async function requestTtsFromModel(
  ai: GoogleGenAI,
  model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts',
  text: string,
  selectedVoice: EonVoiceName
): Promise<{ audioBase64: string; mimeType: string }> {
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style:
                'Deep, warm, calm, composed cinematic feminine voice with natural pauses and crystal-clear diction',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: selectedVoice },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('EON speech synthesis returned empty audio.');
  }

  return {
    audioBase64: base64Audio,
    mimeType: 'audio/wav',
  };
}

export async function synthesizeEonSpeech(
  text: string,
  voiceName: EonVoiceName = 'Kore'
): Promise<{ audioBase64: string; mimeType: string }> {
  const safeVoices = new Set<EonVoiceName>(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);
  const selectedVoice = safeVoices.has(voiceName) ? voiceName : 'Kore';
  const cacheKey = `${selectedVoice}::${text.trim().toLowerCase()}`;

  const cached = ttsClipCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = createGeminiClient();
  let clip: { audioBase64: string; mimeType: string };
  try {
    clip = await requestTtsFromModel(ai, 'gemini-3.8-flash-lite-tts', text, selectedVoice);
  } catch (err) {
    if (isTransientCapacityError(err)) {
      clip = await requestTtsFromModel(ai, 'gemini-3.8-flash-tts', text, selectedVoice);
    } else {
      throw err;
    }
  }

  if (ttsClipCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsClipCache.keys().next().value;
    if (oldestKey) ttsClipCache.delete(oldestKey);
  }
  ttsClipCache.set(cacheKey, clip);
  return clip;
}

export async function runAdaptiveHighThinking(input: {
  prompt?: string;
  habits: HabitEvent[];
  preferences: AdaptivePreference[];
  routines: LearnedRoutine[];
  tasks: TaskItem[];
  events: CalendarEventItem[];
  currentTimeIso: string;
}): Promise<AdaptiveAnalysisResult> {
  const ai = createGeminiClient();

  const contextBlock = `Current local time: ${input.currentTimeIso}

Learned Preferences:
${JSON.stringify(input.preferences, null, 2)}

Recent Observed Habits (most recent first):
${JSON.stringify(input.habits.slice(0, 20), null, 2)}

Existing Routines:
${JSON.stringify(input.routines.map((r) => ({ name: r.name, triggerPhrase: r.triggerPhrase, runCount: r.runCount })), null, 2)}

Current Tasks:
${JSON.stringify(input.tasks.slice(0, 15), null, 2)}

Upcoming Calendar Events:
${JSON.stringify(input.events.slice(0, 10), null, 2)}

User Goal / Question:
${input.prompt || 'Analyze my habits, tasks, and schedule to build an optimized day plan and suggest 2 adaptive Smart Room & Neural Cosmos routines.'}`;

  const response = await generateContentWithFallback(ai, {
    model: 'gemini-4-hydrogen',
    contents: contextBlock,
    config: {
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.HIGH,
      },
      systemInstruction:
        'You are EON Adaptive Brain — a calm, deeply perceptive adaptive intelligence. Synthesize time-of-day patterns, schedule priorities, and Smart Room ergonomics into an actionable day plan, learned insights, and custom voice routines using the wake phrase "EON, ...". Return strict JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-3 sentence calm executive brief from EON.',
          },
          dayPlan: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timeWindow: { type: Type.STRING },
                focus: { type: Type.STRING },
                roomSuggestion: { type: Type.STRING },
              },
              required: ['timeWindow', 'focus', 'roomSuggestion'],
            },
          },
          suggestedRoutines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                triggerPhrase: { type: Type.STRING },
                description: { type: Type.STRING },
                formation: { type: Type.STRING },
                bulbColorHex: { type: Type.STRING },
                acTempC: { type: Type.NUMBER },
                acOn: { type: Type.BOOLEAN },
                projectorOn: { type: Type.BOOLEAN },
                focusNote: { type: Type.STRING },
              },
              required: [
                'name',
                'triggerPhrase',
                'description',
                'formation',
                'bulbColorHex',
                'focusNote',
              ],
            },
          },
          learnedInsights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                key: { type: Type.STRING },
                value: { type: Type.STRING },
                category: { type: Type.STRING },
              },
              required: ['key', 'value', 'category'],
            },
          },
        },
        required: ['summary', 'dayPlan', 'suggestedRoutines', 'learnedInsights'],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  return JSON.parse(rawText) as AdaptiveAnalysisResult;
}

export async function runSearchGrounding(query: string): Promise<{
  text: string;
  sources: GroundingWebSource[];
}> {
  const ai = createGeminiClient();
  const response = await generateContentWithFallback(ai, {
    model: 'gemini-4-hydrogen',
    contents: query,
    config: {
      systemInstruction:
        'You are AEON (EON). Deliver precise, factual answers strictly grounded in live Google Search results. Never hallucinate or fabricate details not supported by the search results; if the query is ambiguous or results are insufficient, state what is unverified and ask for clarifying details.',
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources: GroundingWebSource[] = [];
  const seen = new Set<string>();
  for (const chunk of chunks) {
    const web = (chunk as { web?: { uri?: string; title?: string } }).web;
    if (web?.uri && !seen.has(web.uri)) {
      seen.add(web.uri);
      sources.push({
        uri: web.uri,
        title: web.title || web.uri,
      });
    }
  }

  return {
    text: response.text ?? 'No grounded search results were returned.',
    sources,
  };
}

export async function runMapsGrounding(
  query: string,
  coords?: { latitude: number; longitude: number }
): Promise<{
  text: string;
  places: GroundingMapPlace[];
}> {
  const ai = createGeminiClient();
  const response = await generateContentWithFallback(ai, {
    model: 'gemini-4-hydrogen',
    contents: query,
    config: {
      systemInstruction:
        'You are AEON (EON) assisting with real-world place discovery via Google Maps. Provide clear, accurate, concise recommendations strictly grounded in returned map places—never invent addresses, hours, or ratings. If location or criteria are missing, ask briefly for details.',
      tools: [{ googleMaps: {} }],
      ...(coords
        ? {
            toolConfig: {
              retrievalConfig: {
                latLng: {
                  latitude: coords.latitude,
                  longitude: coords.longitude,
                },
              },
            },
          }
        : {}),
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const places: GroundingMapPlace[] = [];
  const seen = new Set<string>();

  for (const chunk of chunks) {
    const maps = (
      chunk as {
        maps?: {
          uri?: string;
          title?: string;
          placeAnswerSources?: {
            reviewSnippets?: Array<{ content?: string; text?: string; uri?: string }>;
          };
        };
      }
    ).maps;

    if (maps?.uri && !seen.has(maps.uri)) {
      seen.add(maps.uri);
      const snippets = (maps.placeAnswerSources?.reviewSnippets ?? [])
        .map((s) => s.content || s.text || '')
        .filter(Boolean)
        .slice(0, 2);
      places.push({
        uri: maps.uri,
        title: maps.title || 'View on Google Maps',
        snippets,
      });
    }
  }

  return {
    text: response.text ?? 'No matching places were found.',
    places,
  };
}

export async function transcribeAudioClip(
  base64Audio: string,
  mimeType: string
): Promise<string> {
  const ai = createGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType || 'audio/webm',
            data: base64Audio,
          },
        },
        { text: 'Transcribe this audio accurately into clean text without timestamps or filler labels.' },
      ],
    },
  });

  return (response.text ?? '').trim();
}

interface ParsedToken {
  raw: string;
  lead: string;
  core: string;
  trail: string;
  key: string;
}

function parseWordToken(raw: string): ParsedToken {
  const match = raw.match(/^([^A-Za-z0-9]*)([A-Za-z0-9](?:[A-Za-z0-9'’\-]*[A-Za-z0-9])?)([^A-Za-z0-9]*)$/);
  if (!match) {
    return {
      raw,
      lead: '',
      core: raw,
      trail: '',
      key: raw.toLowerCase().replace(/[^a-z0-9]/g, ''),
    };
  }
  const [, lead, core, trail] = match;
  return {
    raw,
    lead,
    core,
    trail,
    key: core.toLowerCase().replace(/[^a-z0-9]/g, ''),
  };
}

/**
 * Reconciles AI-formatted text against original whitespace-delimited tokens so
 * ZERO words are ever changed, added, or removed—transferring only capitalization
 * and punctuation adjustments (commas, periods, question marks, apostrophes).
 */
function buildWordPreservingDiff(
  originalText: string,
  modelFormattedText: string,
  aiSummary?: string
): PulseFormatResult {
  const origRawTokens = originalText.trim().split(/\s+/).filter(Boolean);
  const fmtRawTokens = modelFormattedText.trim().split(/\s+/).filter(Boolean);

  const origTokens = origRawTokens.map(parseWordToken);
  const fmtTokens = fmtRawTokens.map(parseWordToken);

  const segments: PulseFormatSegment[] = [];
  let capitalizationFixes = 0;
  let punctuationFixes = 0;
  let sentenceBreaks = 0;

  let fi = 0;
  for (let oi = 0; oi < origTokens.length; oi++) {
    const o = origTokens[oi];
    let matchedFmt: ParsedToken | null = null;

    // Look ahead within a small window to find the exact same word token
    const searchLimit = Math.min(fmtTokens.length, fi + 4);
    for (let k = fi; k < searchLimit; k++) {
      if (o.key && fmtTokens[k].key === o.key) {
        matchedFmt = fmtTokens[k];
        fi = k + 1;
        break;
      }
    }

    if (!matchedFmt && fi < fmtTokens.length && !o.key && fmtTokens[fi].raw === o.raw) {
      matchedFmt = fmtTokens[fi];
      fi++;
    }

    if (!matchedFmt) {
      // Preserve original word verbatim if model drifted
      segments.push({
        text: o.raw,
        original: o.raw,
        kind: 'unchanged',
        capChanged: false,
        punctChanged: false,
        sentenceBreak: false,
      });
      continue;
    }

    // Transfer capitalization character-by-character when alphanumeric letters match exactly,
    // plus allow internal apostrophe insertion (e.g. dont -> don't) only when letters are identical.
    const oAlnum = o.core.replace(/[^A-Za-z0-9]/g, '');
    const fAlnum = matchedFmt.core.replace(/[^A-Za-z0-9]/g, '');
    const safeCore =
      oAlnum.toLowerCase() === fAlnum.toLowerCase() ? matchedFmt.core : o.core;

    const finalToken = `${matchedFmt.lead}${safeCore}${matchedFmt.trail}`;

    // Determine exact capitalization vs punctuation changes
    const oCoreNoPunct = o.core.replace(/[^A-Za-z0-9]/g, '');
    const fCoreNoPunct = safeCore.replace(/[^A-Za-z0-9]/g, '');
    const capChanged = oCoreNoPunct !== fCoreNoPunct;

    const internalPunctChanged =
      o.core.toLowerCase() !== safeCore.toLowerCase() &&
      oCoreNoPunct.toLowerCase() === fCoreNoPunct.toLowerCase();
    const edgePunctChanged = o.lead !== matchedFmt.lead || o.trail !== matchedFmt.trail;
    const punctChanged = edgePunctChanged || internalPunctChanged;

    const hadSentenceEnd = /[.!?]["'”’)]*$/.test(o.trail);
    const hasSentenceEnd = /[.!?]["'”’)]*$/.test(matchedFmt.trail);
    const sentenceBreak = !hadSentenceEnd && hasSentenceEnd;

    if (capChanged) capitalizationFixes++;
    if (punctChanged) punctuationFixes++;
    if (sentenceBreak) sentenceBreaks++;

    const kind: PulseFormatSegment['kind'] =
      capChanged && punctChanged
        ? 'both'
        : capChanged
          ? 'capitalization'
          : punctChanged
            ? 'punctuation'
            : 'unchanged';

    segments.push({
      text: finalToken,
      original: o.raw,
      kind,
      capChanged,
      punctChanged,
      sentenceBreak,
    });
  }

  const formattedText = segments.map((s) => s.text).join(' ');
  const totalFixes = segments.filter((s) => s.kind !== 'unchanged').length;

  const fallbackSummary =
    totalFixes === 0
      ? 'Text is already cleanly capitalized and punctuated — zero words altered.'
      : `Applied ${capitalizationFixes} capitalization and ${punctuationFixes} punctuation fix${
          punctuationFixes === 1 ? '' : 'es'
        }${sentenceBreaks > 0 ? ` (${sentenceBreaks} sentence break${sentenceBreaks === 1 ? '' : 's'})` : ''} without changing a single word.`;

  return {
    originalText: originalText.trim(),
    formattedText,
    summary: aiSummary?.trim() || fallbackSummary,
    segments,
    stats: {
      capitalizationFixes,
      punctuationFixes,
      sentenceBreaks,
      totalFixes,
      wordCount: origTokens.length,
    },
  };
}

export async function runPulseFormat(rawText: string): Promise<PulseFormatResult> {
  const cleanedInput = rawText.trim();
  if (!cleanedInput) {
    throw new Error('Please enter text to polish with Pulse Format.');
  }

  const ai = createGeminiClient();

  const response = await generateContentWithFallback(ai, {
    model: 'gemini-4-hydrogen',
    contents: cleanedInput,
    config: {
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
      systemInstruction: `You are EON PULSE FORMAT — a precision instant text polisher for fast mobile typing.
Your ONLY job is to fix:
1. Capitalization (sentence starts, pronoun "I", proper nouns, days/months, and erratic ALL-CAPS/mixed-caps from speed-typing).
2. Missing or misplaced commas, apostrophes in contractions (e.g., dont -> don't, cant -> can't, im -> I'm), and closing punctuation.
3. Run-on sentences (insert periods, question marks, or semicolons and capitalize the next sentence cleanly).

ABSOLUTE NON-NEGOTIABLE RULES:
- NEVER change, substitute, rephrase, add, remove, or reorder ANY word.
- Keep every single word in the exact same order.
- Do not add greetings, explanations, or quotes around the formatted text.
- Return valid JSON matching the schema.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          formattedText: {
            type: Type.STRING,
            description:
              'The exact input text with only capitalization, commas, apostrophes, and sentence-break punctuation fixed—every word preserved in order.',
          },
          summary: {
            type: Type.STRING,
            description:
              'A concise 1-sentence summary of the capitalization and punctuation fixes applied.',
          },
        },
        required: ['formattedText', 'summary'],
      },
    },
  });

  const payload = JSON.parse((response.text ?? '{}').trim()) as {
    formattedText?: string;
    summary?: string;
  };

  if (!payload.formattedText || typeof payload.formattedText !== 'string') {
    throw new Error('Pulse Format did not receive a valid formatted result from Gemini.');
  }

  return buildWordPreservingDiff(cleanedInput, payload.formattedText, payload.summary);
}

const VALID_CONTEXT_CATEGORIES = new Set(['job', 'event', 'task', 'contact', 'link', 'note']);
const VALID_CONTEXT_INTENTS = new Set([
  'save_and_remind',
  'save_only',
  'remind_only',
  'send_webhook',
]);
const VALID_SHEET_CATEGORIES = new Set(['Work', 'Personal', 'General', 'Daily']);
const VALID_PRIORITIES = new Set(['Low', 'Medium', 'High']);

function sanitizeExtractedHttpUrl(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore non-URL strings
  }
  return '';
}

export async function runContextVisionExtraction(input: {
  command: string;
  imageBase64?: string;
  mimeType?: string;
  windowTitle?: string;
  activeUrl?: string;
  currentIsoTime: string;
  timezone: string;
}): Promise<ContextExtractionResult> {
  const ai = createGeminiClient();
  const safeCommand = input.command.trim().slice(0, 1000) || 'Save what is on my screen and extract key details.';
  const parts: Array<
    | { inlineData: { mimeType: string; data: string } }
    | { text: string }
  > = [];

  if (input.imageBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType,
        data: input.imageBase64,
      },
    });
  }

  const contextLines = [
    `USER COMMAND: ${safeCommand}`,
    `CURRENT TIMESTAMP: ${input.currentIsoTime}`,
    `USER TIMEZONE: ${input.timezone}`,
  ];
  if (input.windowTitle?.trim()) {
    contextLines.push(`ACTIVE WINDOW / APP TITLE: ${input.windowTitle.trim().slice(0, 240)}`);
  }
  if (input.activeUrl?.trim()) {
    contextLines.push(`ACTIVE URL / SHARED LINK: ${input.activeUrl.trim().slice(0, 512)}`);
  }
  parts.push({ text: contextLines.join('\n') });

  const response = await generateContentWithFallback(ai, {
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
      systemInstruction: `You are AEON's Cross-Platform Context Engine (Vision + OS Window Extractor).
Inspect the attached screenshot (if provided) and any active window title, URL, and user command.
Extract accurate, strictly grounded structured metadata directly visible on the screen or explicitly stated in the user command.

CRITICAL RULES:
- NEVER invent URLs, salaries, dates, phone numbers, or emails that are not visibly present in the screenshot or user command. Leave "url" as "" if no valid http/https URL is visible.
- For jobs (LinkedIn, Indeed, Glassdoor, Greenhouse, Lever, native desktop apps, mobile screenshots), set category = "job", title = exact job role, organization = exact company name, and put location/compensation/deadline/apply info in keyDetails.
- Resolve relative reminder phrases ("tomorrow", "tomorrow at 10am", "in 2 hours", "next Monday") accurately relative to CURRENT TIMESTAMP and USER TIMEZONE into a valid ISO-8601 string in reminderIso (if no specific time is given for "tomorrow", default to 09:00 local time). If no reminder was requested, set reminderIso = "" and reminderLabel = "".
- Create a clean, concise whatsappMessage ready to send as a reminder including the extracted title, organization, reminder time, and URL (if present).
- Return strictly valid JSON matching the schema.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description: 'One of: job, event, task, contact, link, note',
          },
          title: {
            type: Type.STRING,
            description: 'Concise primary title (e.g., job title, event name, task summary).',
          },
          organization: {
            type: Type.STRING,
            description: 'Company, app, sender, or source name if visible; empty string otherwise.',
          },
          url: {
            type: Type.STRING,
            description: 'Exact visible http/https URL if present; otherwise empty string.',
          },
          summary: {
            type: Type.STRING,
            description: 'Crisp 1-2 sentence summary of the screen context.',
          },
          reminderIso: {
            type: Type.STRING,
            description: 'Resolved ISO-8601 reminder timestamp if requested; otherwise empty string.',
          },
          reminderLabel: {
            type: Type.STRING,
            description: 'Human-readable reminder timing (e.g., "Tomorrow · 9:00 AM"); empty if none.',
          },
          actionIntent: {
            type: Type.STRING,
            description: 'One of: save_and_remind, save_only, remind_only, send_webhook',
          },
          keyDetails: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 6 concise extracted facts (salary, location, deadline, notes).',
          },
          whatsappMessage: {
            type: Type.STRING,
            description: 'Ready-to-send concise WhatsApp reminder text.',
          },
          suggestedSheetCategory: {
            type: Type.STRING,
            description: 'One of: Work, Personal, General, Daily',
          },
          suggestedPriority: {
            type: Type.STRING,
            description: 'One of: Low, Medium, High',
          },
        },
        required: [
          'category',
          'title',
          'organization',
          'url',
          'summary',
          'reminderIso',
          'reminderLabel',
          'actionIntent',
          'keyDetails',
          'whatsappMessage',
          'suggestedSheetCategory',
          'suggestedPriority',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ContextExtractionResult>;
  const category = VALID_CONTEXT_CATEGORIES.has(String(parsed.category))
    ? (parsed.category as ContextExtractionResult['category'])
    : 'note';
  const actionIntent = VALID_CONTEXT_INTENTS.has(String(parsed.actionIntent))
    ? (parsed.actionIntent as ContextExtractionResult['actionIntent'])
    : 'save_and_remind';
  const suggestedSheetCategory = VALID_SHEET_CATEGORIES.has(String(parsed.suggestedSheetCategory))
    ? (parsed.suggestedSheetCategory as ContextExtractionResult['suggestedSheetCategory'])
    : category === 'job'
      ? 'Work'
      : 'General';
  const suggestedPriority = VALID_PRIORITIES.has(String(parsed.suggestedPriority))
    ? (parsed.suggestedPriority as ContextExtractionResult['suggestedPriority'])
    : 'Medium';

  const safeUrl =
    sanitizeExtractedHttpUrl(parsed.url) || sanitizeExtractedHttpUrl(input.activeUrl);
  const title = String(parsed.title || 'Captured Screen Context').trim().slice(0, 160);
  const organization = String(parsed.organization || '').trim().slice(0, 120);
  const summary = String(parsed.summary || safeCommand).trim().slice(0, 500);
  const reminderIso =
    typeof parsed.reminderIso === 'string' && !Number.isNaN(Date.parse(parsed.reminderIso))
      ? new Date(parsed.reminderIso).toISOString()
      : '';
  const reminderLabel = String(parsed.reminderLabel || '').trim().slice(0, 80);
  const keyDetails = Array.isArray(parsed.keyDetails)
    ? parsed.keyDetails
        .map((d) => String(d || '').trim().slice(0, 160))
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const whatsappMessage =
    String(parsed.whatsappMessage || '').trim().slice(0, 600) ||
    `AEON Reminder: ${title}${organization ? ` (${organization})` : ''}${
      reminderLabel ? ` — ${reminderLabel}` : ''
    }${safeUrl ? ` ${safeUrl}` : ''}`;

  return {
    category,
    title,
    organization,
    url: safeUrl,
    summary,
    reminderIso,
    reminderLabel,
    actionIntent,
    keyDetails,
    whatsappMessage,
    suggestedSheetCategory,
    suggestedPriority,
  };
}


