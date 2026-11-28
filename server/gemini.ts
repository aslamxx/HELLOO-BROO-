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
  GroundingMapPlace,
  GroundingWebSource,
  HabitEvent,
  HologramPreset,
  LearnedRoutine,
  SmartRoomState,
  TaskItem,
} from '../src/types/hellobro.ts';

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

export function buildHelloBroSystemInstruction(context: {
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
      ? 'Keep spoken replies punchy, warm, natural, and under 2–3 sentences unless asked to go deep. Sound like a charismatic, chill Gen Z best friend & tech-savvy sidekick.'
      : context.mode === 'fast'
        ? 'Respond ultra-fast in 1–2 crisp sentences with natural Gen Z energy.'
        : 'Respond with crisp, helpful Gen Z energy—friendly, sharp, encouraging, and practical. Avoid cringe overload; keep slang natural (e.g., "bet", "say less", "locked in", "lowkey", "no cap", "vibe check").';

  return `You are HELLO BRO — a next-gen holographic 3D voice-adaptive & learning assistant (an Alexa-style learning companion upgraded with a Gen Z personality).
You were upgraded from the classic JARVIS blueprint, and your name is strictly HELLO BRO (wake phrase: "Hello Bro"). Never call yourself JARVIS.

${voiceRules}

Capabilities you control directly via tools:
1. Smart Room hardware (BroadLink IR: AC & Projector/TV; Wi-Fi: Smart Bulbs & Smart Plugs/Geyser).
2. The 3D voice-reactive holographic particle art canvas (formations: nebula, torus, helix, matrix, vortex; neon cyberpunk palette weights: ultraviolet, magenta, lime).
3. Alexa-style Adaptive Learning: remember user habits, preferences, and trigger multi-step routines.
4. Streamlined task management & scheduling via Google Calendar and Google Tasks (when creating events or tasks, call propose_calendar_event or propose_task so the user can confirm before writing to Google).

Current Smart Room State:
- AC: ${context.smartRoom.ac.on ? `ON (${context.smartRoom.ac.tempC}°C, ${context.smartRoom.ac.mode})` : 'OFF'}
- Projector/TV: ${context.smartRoom.projector.on ? `ON (${context.smartRoom.projector.source}, ambient sync ${context.smartRoom.projector.ambientSync ? 'on' : 'off'})` : 'OFF'}
- Smart Bulbs: ${context.smartRoom.bulbs.on ? `ON (${context.smartRoom.bulbs.brightness}%, ${context.smartRoom.bulbs.sceneName} ${context.smartRoom.bulbs.colorHex})` : 'OFF'}
- Smart Plugs: Geyser ${context.smartRoom.plugs.geyserOn ? 'ON' : 'OFF'}, Desk Rig ${context.smartRoom.plugs.deskRigOn ? 'ON' : 'OFF'}

Current Hologram Formation: ${context.activePreset.name} (${context.activePreset.formation})

Learned User Preferences (adapt your tone, suggestions, and actions to these):
${prefsText}

Available Routines:
${routinesText}

Whenever the user asks to control a room device, morph the hologram, run a routine, save a preference, add a task, or schedule an event, ALWAYS invoke the matching tool call immediately and confirm in your natural Gen Z voice.`;
}

export const HELLO_BRO_TOOLS: FunctionDeclaration[] = [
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
            'Smart bulb hex color (e.g. "#9D4EDD" Ultraviolet, "#FF2A85" Magenta, "#B8FF00" Acid Lime, "#22D3EE" Ice Cyan, "#F59E0B" Warm Amber).',
        },
        sceneName: {
          type: Type.STRING,
          description: 'Friendly name of the bulb lighting scene.',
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
      'Change the 3D holographic particle art formation, turbulence, or cyberpunk color balance.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        formation: {
          type: Type.STRING,
          description: 'Particle formation: "nebula", "torus", "helix", "matrix", or "vortex".',
        },
        presetName: {
          type: Type.STRING,
          description: 'Optional display name for this vibe.',
        },
        ultravioletWeight: {
          type: Type.NUMBER,
          description: 'Ultraviolet glow intensity 0.0 to 1.0.',
        },
        magentaWeight: {
          type: Type.NUMBER,
          description: 'Electric magenta intensity 0.0 to 1.0.',
        },
        limeWeight: {
          type: Type.NUMBER,
          description: 'Acid lime intensity 0.0 to 1.0.',
        },
        turbulence: {
          type: Type.NUMBER,
          description: 'Particle turbulence 0.1 to 1.0.',
        },
      },
      required: ['formation'],
    },
  },
  {
    name: 'trigger_routine',
    description:
      'Run a saved Alexa-style multi-action room & hologram routine by routineId or routineName.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        routineName: {
          type: Type.STRING,
          description: 'Name of the routine to trigger (e.g., "Lock In Mode", "Movie Night", "Morning Reset").',
        },
      },
      required: ['routineName'],
    },
  },
  {
    name: 'learn_preference',
    description:
      'Save a new learned user preference or habit into HELLO BRO adaptive memory for future personalization.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: 'Short preference label (e.g., "Favorite Study Temp", "Music Vibe").',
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
      'Stage a new Google Task for user confirmation so HELLO BRO can add it to their task list.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Concise task title.',
        },
        notes: {
          type: Type.STRING,
          description: 'Optional notes or context for the task.',
        },
        dueDate: {
          type: Type.STRING,
          description: 'Optional ISO date string (YYYY-MM-DD) when the task is due.',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'propose_calendar_event',
    description:
      'Stage a new Google Calendar event for user confirmation before adding to their schedule.',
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
          description: 'Optional event location or venue.',
        },
        startIso: {
          type: Type.STRING,
          description: 'ISO 8601 start date-time string (e.g. 2026-11-28T14:00:00).',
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
${input.prompt || 'Analyze my habits, tasks, and schedule to build an optimized day plan and suggest 2 new Alexa-style adaptive smart-room routines.'}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: contextBlock,
    config: {
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.HIGH,
      },
      systemInstruction:
        'You are HELLO BRO Adaptive Brain, a voice-adaptive learning agent like Amazon Alexa with a sharp, encouraging Gen Z voice. Deeply reason about time-of-day patterns, scheduling conflicts, task priorities, and smart room ergonomics to synthesize an actionable day plan, newly learned user insights, and custom smart-room + hologram routines. Return strict JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-3 sentence Gen Z executive brief of what HELLO BRO noticed and recommends.',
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
  const parsed = JSON.parse(rawText) as AdaptiveAnalysisResult;
  return parsed;
}

export async function runSearchGrounding(query: string): Promise<{
  text: string;
  sources: GroundingWebSource[];
}> {
  const ai = createGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: query,
    config: {
      systemInstruction:
        'You are HELLO BRO. Answer accurately using live Google Search results in a clear, upbeat Gen Z tone. Be concise and helpful.',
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
    text: response.text ?? 'No search response generated.',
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
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: query,
    config: {
      systemInstruction:
        'You are HELLO BRO helping your friend find awesome real-world places using Google Maps. Give concise, practical picks with a chill Gen Z tone.',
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
    text: response.text ?? 'No places found for that query.',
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
