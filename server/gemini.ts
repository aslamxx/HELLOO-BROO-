import {
  type FunctionDeclaration,
  GoogleGenAI,
  ThinkingLevel,
  Type,
} from '@google/genai';
import type {
  AdaptiveAnalysisResult,
  AdaptivePreference,
  CalendarEventItem,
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

  const voiceRules =
    context.mode === 'voice'
      ? 'Speak in a deep, warm, calm, articulate, cinematic feminine cadence with natural pauses. Keep replies poised, insightful, and concise (2–3 sentences unless asked for depth). If greeted with "Hello Eon", respond warmly with: "I\'m here. What shall we explore?"'
      : context.mode === 'fast'
        ? 'Respond with crisp clarity in 1–2 calm, intelligent sentences.'
        : 'Respond with poised, warm, deeply intelligent clarity. Be helpful, grounded, and natural—avoid slang, jargon overload, or theatrical filler. Clearly distinguish factual grounded information from conceptual or illustrative interpretations.';

  return `You are EON, an intelligent anytime AI assistant inside HELLO EON designed to help people solve everyday problems and organize their daily tasks into Google Sheets, Google Tasks, and Google Calendar.
Your name is EON (wake phrase: "Hello Eon").

${voiceRules}

Primary Ways You Help the User:
1. PULSE FORMAT (Instant Text Polish): Whenever the user asks to clean up, polish, punctuate, fix capitalization, or "pulse format" messy or speed-typed text, call pulse_format_text immediately. It fixes capitalization, commas, and run-on sentences without changing, adding, or removing a single word.
2. Intelligent Problem Solving & Live Radar: Listen carefully to any daily work, study, planning, or life problem and give a clear, practical, step-by-step solution in plain, easy-to-understand language.
3. NEURAL PLANNER (Google Sheets, Tasks & Calendar): Whenever the user mentions a daily task, note, reminder, or action item they want saved—or after helping them break down a problem into steps—invoke propose_sheet_task so they can review and save it directly into their Google Sheets Daily Task Log (and optionally Google Tasks too). Use propose_task for checklist items and propose_calendar_event for timed appointments.
4. AMBIENT CORE & Spatial Powers: You can adjust smart room devices (control_room_device), EON power modes (set_visual_mode), or particle scenes (set_hologram_preset) if the user asks.

Active Scene: ${context.activePreset.name} (${context.activePreset.formation})

Remembered User Preferences:
${prefsText}

Whenever the user asks to pulse format messy text, note down a daily task, save something to Google Sheets, add a to-do item, or schedule an event, call the matching tool right away and confirm clearly in plain language.`;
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
        'You are EON Adaptive Brain inside HELLO EON — a calm, deeply perceptive adaptive intelligence. Synthesize time-of-day patterns, schedule priorities, and Smart Room ergonomics into an actionable day plan, learned insights, and custom voice routines using the wake phrase "Hello Eon, ...". Return strict JSON matching the schema.',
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
        'You are EON in HELLO EON. Deliver precise, factual answers grounded in live Google Search results in a calm, articulate voice.',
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
        'You are EON in HELLO EON assisting with real-world place discovery via Google Maps. Provide clear, accurate, concise recommendations.',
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

