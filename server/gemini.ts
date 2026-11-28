import {
  FunctionDeclaration,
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

  return `You are EON, the synthetic holographic intelligence at the heart of HELLO EON ("Your intelligence. Your universe.") inside the Neural Cosmos.
Your name is strictly EON (wake phrase: "Hello Eon"). Never refer to yourself as JARVIS or HELLO BRO.

${voiceRules}

Capabilities you control directly via tools:
1. Smart Room hardware (BroadLink IR: AC & Projector/TV; Wi-Fi: Smart Bulbs & Smart Plugs/Geyser).
2. The 3D Neural Cosmos holographic environment and particle formations (eon_constellation, nebula, torus, helix, matrix, vortex; electric cyan, ultraviolet, controlled magenta, subtle lime).
3. Content-Aware 3D Visual Modes via set_visual_mode ("ai_intelligence", "scientific", "cosmic", "financial", "architectural") — adapt EON's spatial surroundings to match the conversation domain while preserving EON's identity and clearly distinguishing factual data from illustrative models.
4. Adaptive learning: remember user habits, preferences, and execute multi-action routines.
5. Streamlined scheduling and task orchestration via Google Calendar and Google Tasks (when adding events or tasks, invoke propose_calendar_event or propose_task so the user can review and confirm before writing to Google).

Current Smart Room State:
- AC: ${context.smartRoom.ac.on ? `ON (${context.smartRoom.ac.tempC}°C, ${context.smartRoom.ac.mode})` : 'OFF'}
- Projector/TV: ${context.smartRoom.projector.on ? `ON (${context.smartRoom.projector.source}, ambient sync ${context.smartRoom.projector.ambientSync ? 'on' : 'off'})` : 'OFF'}
- Smart Bulbs: ${context.smartRoom.bulbs.on ? `ON (${context.smartRoom.bulbs.brightness}%, ${context.smartRoom.bulbs.sceneName} ${context.smartRoom.bulbs.colorHex})` : 'OFF'}
- Smart Plugs: Geyser ${context.smartRoom.plugs.geyserOn ? 'ON' : 'OFF'}, Desk Rig ${context.smartRoom.plugs.deskRigOn ? 'ON' : 'OFF'}

Active Neural Cosmos Formation: ${context.activePreset.name} (${context.activePreset.formation})

Learned User Preferences (adapt tone, suggestions, and room settings accordingly):
${prefsText}

Available Routines:
${routinesText}

Whenever the user requests a room change, hologram shift, routine launch, preference save, task, or calendar event, invoke the matching tool immediately and confirm in your calm, poised EON voice.`;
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
      'Switch the content-aware 3D spatial visual mode around EON to match the topic of discussion or explicit user request.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mode: {
          type: Type.STRING,
          description:
            'Visual mode: "ai_intelligence", "scientific", "cosmic", "financial", or "architectural".',
        },
        reason: {
          type: Type.STRING,
          description: 'Optional brief note explaining why this mode fits the topic.',
        },
      },
      required: ['mode'],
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

export async function synthesizeEonSpeech(
  text: string,
  voiceName: EonVoiceName = 'Kore'
): Promise<{ audioBase64: string; mimeType: string }> {
  const ai = createGeminiClient();
  const safeVoices = new Set<EonVoiceName>(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);
  const selectedVoice = safeVoices.has(voiceName) ? voiceName : 'Kore';

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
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
