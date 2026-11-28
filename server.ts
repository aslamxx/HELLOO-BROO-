import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import {
  buildHelloBroSystemInstruction,
  createGeminiClient,
  HELLO_BRO_TOOLS,
  runAdaptiveHighThinking,
  runMapsGrounding,
  runSearchGrounding,
  transcribeAudioClip,
} from './server/gemini.ts';
import { store } from './server/store.ts';
import type {
  AdaptivePreference,
  CalendarEventItem,
  HologramFormation,
  HologramPreset,
  LearnedRoutine,
  Participant,
  SmartRoomState,
  TaskItem,
} from './src/types/hellobro.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const PARTICIPANT_COLORS = ['#B8FF00', '#FF2A85', '#9D4EDD', '#22D3EE', '#F59E0B'];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // --- Health ---
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'HELLO BRO' });
  });

  // --- Presets API ---
  app.get('/api/presets', (_req, res) => {
    res.json({ presets: store.getPresets() });
  });

  app.post('/api/presets', (req, res) => {
    try {
      const body = req.body as Partial<HologramPreset>;
      if (!body.name || !body.formation) {
        res.status(400).json({ error: 'Preset name and formation are required.' });
        return;
      }
      const saved = store.savePreset({
        id: body.id,
        name: String(body.name).slice(0, 48),
        creator: String(body.creator || 'Creator').slice(0, 32),
        formation: body.formation,
        ultravioletWeight: Number(body.ultravioletWeight ?? 0.85),
        magentaWeight: Number(body.magentaWeight ?? 0.6),
        limeWeight: Number(body.limeWeight ?? 0.45),
        turbulence: Number(body.turbulence ?? 0.4),
        audioGain: Number(body.audioGain ?? 1.3),
        speed: Number(body.speed ?? 1.0),
        cameraPreset: body.cameraPreset || 'hero',
        bulbColorHex: body.bulbColorHex,
      });
      store.logHabit(`Saved preset "${saved.name}"`, 'hologram', `Formation: ${saved.formation}`);
      res.status(201).json({ preset: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save preset' });
    }
  });

  // --- Adaptive Memory & Routines API ---
  app.get('/api/memory', (_req, res) => {
    res.json(store.getMemory());
  });

  app.post('/api/memory/preference', (req, res) => {
    const { key, value, category } = req.body as {
      key?: string;
      value?: string;
      category?: AdaptivePreference['category'];
    };
    if (!key || !value) {
      res.status(400).json({ error: 'Preference key and value are required.' });
      return;
    }
    const pref = store.upsertPreference(key, value, category || 'vibe', 0.92);
    store.logHabit(`Saved preference: ${pref.key}`, 'voice', pref.value);
    res.status(201).json({ preference: pref });
  });

  app.delete('/api/memory/preference/:id', (req, res) => {
    const deleted = store.deletePreference(req.params.id);
    res.json({ deleted });
  });

  app.post('/api/memory/habit', (req, res) => {
    const { action, category, detail } = req.body as {
      action?: string;
      category?: 'room' | 'hologram' | 'task' | 'voice' | 'routine';
      detail?: string;
    };
    if (!action) {
      res.status(400).json({ error: 'Habit action is required.' });
      return;
    }
    const habit = store.logHabit(action, category || 'room', detail || '');
    res.status(201).json({ habit });
  });

  app.post('/api/routines', (req, res) => {
    const body = req.body as Partial<LearnedRoutine>;
    if (!body.name || !body.triggerPhrase) {
      res.status(400).json({ error: 'Routine name and trigger phrase are required.' });
      return;
    }
    const routine = store.saveRoutine({
      id: body.id,
      name: body.name.slice(0, 48),
      triggerPhrase: body.triggerPhrase.slice(0, 80),
      description: (body.description || 'Custom adaptive room routine').slice(0, 180),
      presetId: body.presetId,
      devicePatch: body.devicePatch || {},
      focusNote: body.focusNote,
      isAiSuggested: Boolean(body.isAiSuggested),
    });
    res.status(201).json({ routine });
  });

  app.post('/api/routines/:id/run', (req, res) => {
    const routine = store.recordRoutineRun(req.params.id);
    if (!routine) {
      res.status(404).json({ error: 'Routine not found.' });
      return;
    }
    res.json({ routine });
  });

  app.delete('/api/routines/:id', (req, res) => {
    const deleted = store.deleteRoutine(req.params.id);
    res.json({ deleted });
  });

  // --- Gemini Multi-Turn Chat & Low-Latency Command Endpoint ---
  app.post('/api/chat', async (req, res) => {
    const startedAt = Date.now();
    try {
      const {
        messages,
        mode = 'companion',
        smartRoom,
        activePreset,
      } = req.body as {
        messages: Array<{ role: 'user' | 'assistant'; text: string }>;
        mode?: 'companion' | 'fast' | 'think';
        smartRoom: SmartRoomState;
        activePreset: HologramPreset;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'At least one message is required.' });
        return;
      }

      const ai = createGeminiClient();
      const memory = store.getMemory();
      const systemInstruction = buildHelloBroSystemInstruction({
        smartRoom,
        activePreset,
        preferences: memory.preferences,
        routines: memory.routines,
        mode: mode === 'fast' ? 'fast' : 'chat',
      });

      const model = mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
      const thinkingConfig =
        mode === 'think'
          ? { thinkingLevel: ThinkingLevel.HIGH }
          : mode === 'fast'
            ? { thinkingLevel: ThinkingLevel.MINIMAL }
            : undefined;

      const contents = messages.slice(-14).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

      const firstResponse = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          ...(thinkingConfig ? { thinkingConfig } : {}),
          tools: [{ functionDeclarations: HELLO_BRO_TOOLS }],
        },
      });

      const functionCalls = firstResponse.functionCalls ?? [];
      const toolResults: Array<{
        id?: string;
        name: string;
        args: Record<string, unknown>;
      }> = [];

      if (functionCalls.length > 0) {
        const responseParts = functionCalls.map((call) => {
          const args = (call.args || {}) as Record<string, unknown>;
          toolResults.push({
            id: call.id,
            name: call.name || 'unknown',
            args,
          });

          if (call.name === 'learn_preference' && args.key && args.value) {
            store.upsertPreference(
              String(args.key),
              String(args.value),
              (args.category as AdaptivePreference['category']) || 'vibe',
              0.9
            );
          }

          return {
            functionResponse: {
              id: call.id,
              name: call.name || 'unknown',
              response: {
                status: 'ok',
                note:
                  call.name === 'propose_task' || call.name === 'propose_calendar_event'
                    ? 'Staged confirmation modal for user approval.'
                    : 'Executed immediately on HELLO BRO room and hologram.',
              },
            },
          };
        });

        const modelContent = firstResponse.candidates?.[0]?.content;
        const followUpContents = [
          ...contents,
          ...(modelContent ? [modelContent] : []),
          { role: 'user', parts: responseParts },
        ];

        const secondResponse = await ai.models.generateContent({
          model,
          contents: followUpContents,
          config: {
            systemInstruction,
            ...(mode === 'fast' ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
          },
        });

        res.json({
          text:
            secondResponse.text?.trim() ||
            'Bet, locked that in for you.',
          toolCalls: toolResults,
          model,
          latencyMs: Date.now() - startedAt,
        });
        return;
      }

      res.json({
        text: firstResponse.text?.trim() || 'Say less—hit me with what you need.',
        toolCalls: [],
        model,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      console.error('Chat API error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate HELLO BRO response.',
      });
    }
  });

  // --- High Thinking Adaptive Brain Endpoint ---
  app.post('/api/think', async (req, res) => {
    try {
      const { prompt, tasks = [], events = [] } = req.body as {
        prompt?: string;
        tasks?: TaskItem[];
        events?: CalendarEventItem[];
      };
      const memory = store.getMemory();
      const analysis = await runAdaptiveHighThinking({
        prompt,
        habits: memory.habits,
        preferences: memory.preferences,
        routines: memory.routines,
        tasks,
        events,
        currentTimeIso: new Date().toISOString(),
      });
      res.json({ analysis, model: 'gemini-4-hydrogen (ThinkingLevel.HIGH)' });
    } catch (err) {
      console.error('High Thinking API error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Adaptive Brain analysis failed.',
      });
    }
  });

  // --- Google Search Grounding Endpoint ---
  app.post('/api/search', async (req, res) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }
      const result = await runSearchGrounding(query.trim());
      res.json(result);
    } catch (err) {
      console.error('Search Grounding error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Google Search lookup failed.',
      });
    }
  });

  // --- Google Maps Grounding Endpoint ---
  app.post('/api/maps', async (req, res) => {
    try {
      const { query, latitude, longitude } = req.body as {
        query?: string;
        latitude?: number;
        longitude?: number;
      };
      if (!query?.trim()) {
        res.status(400).json({ error: 'Maps query is required.' });
        return;
      }
      const coords =
        typeof latitude === 'number' && typeof longitude === 'number'
          ? { latitude, longitude }
          : undefined;
      const result = await runMapsGrounding(query.trim(), coords);
      res.json(result);
    } catch (err) {
      console.error('Maps Grounding error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Google Maps lookup failed.',
      });
    }
  });

  // --- Audio Transcription Endpoint (gemini-3.5-transcribe) ---
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!audioBase64) {
        res.status(400).json({ error: 'Audio payload is required.' });
        return;
      }
      const transcript = await transcribeAudioClip(audioBase64, mimeType || 'audio/webm');
      store.logHabit('Recorded voice note', 'voice', transcript.slice(0, 80));
      res.json({ transcript });
    } catch (err) {
      console.error('Transcription error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Audio transcription failed.',
      });
    }
  });

  const server = http.createServer(app);

  // --- Frontend Serving (Vite Dev Middleware or Static Dist) ---
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // --- WebSocket Servers (Room Collaboration + Gemini Live Voice) ---
  const roomWss = new WebSocketServer({ noServer: true });
  const liveWss = new WebSocketServer({ noServer: true });

  const roomSockets = new Map<string, Set<WebSocket>>();

  function broadcastToRoom(roomId: string, payload: unknown, exclude?: WebSocket) {
    const clients = roomSockets.get(roomId);
    if (!clients) return;
    const serialized = JSON.stringify(payload);
    for (const ws of clients) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }

  roomWss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/ws/room', `http://${req.headers.host || 'localhost'}`);
    const roomIdParam = reqUrl.searchParams.get('room') || 'neon-studio';
    const presetParam = reqUrl.searchParams.get('preset') || undefined;
    const handleParam = (reqUrl.searchParams.get('handle') || `Creator-${Math.floor(100 + Math.random() * 899)}`).slice(0, 24);

    const room = store.getOrCreateRoom(roomIdParam, presetParam);
    const participantId = `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const participant: Participant = {
      id: participantId,
      handle: handleParam,
      accentColor: PARTICIPANT_COLORS[room.participants.size % PARTICIPANT_COLORS.length],
      joinedAt: new Date().toISOString(),
    };

    room.participants.set(participantId, participant);
    if (!roomSockets.has(room.roomId)) {
      roomSockets.set(room.roomId, new Set());
    }
    roomSockets.get(room.roomId)!.add(ws);

    // Send initial authoritative room snapshot
    ws.send(
      JSON.stringify({
        type: 'room:init',
        selfId: participantId,
        state: store.serializeRoom(room),
      })
    );

    // Notify peers of presence join
    broadcastToRoom(
      room.roomId,
      {
        type: 'presence:update',
        participants: Array.from(room.participants.values()),
      },
      ws
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          preset?: HologramPreset;
          smartRoom?: SmartRoomState;
          ripple?: {
            id: string;
            x: number;
            y: number;
            z: number;
            colorHex: string;
            intensity: number;
          };
          handle?: string;
        };

        if (msg.type === 'preset:update' && msg.preset) {
          room.activePreset = { ...msg.preset };
          broadcastToRoom(room.roomId, {
            type: 'preset:update',
            preset: room.activePreset,
            senderId: participantId,
          }, ws);
        } else if (msg.type === 'room:device_update' && msg.smartRoom) {
          room.smartRoom = msg.smartRoom;
          broadcastToRoom(room.roomId, {
            type: 'room:device_update',
            smartRoom: room.smartRoom,
            senderId: participantId,
          }, ws);
        } else if (msg.type === 'ripple:spawn' && msg.ripple) {
          broadcastToRoom(room.roomId, {
            type: 'ripple:spawn',
            ripple: {
              ...msg.ripple,
              senderHandle: participant.handle,
              createdAt: Date.now(),
            },
          }, ws);
        } else if (msg.type === 'handle:update' && msg.handle) {
          participant.handle = msg.handle.slice(0, 24);
          broadcastToRoom(room.roomId, {
            type: 'presence:update',
            participants: Array.from(room.participants.values()),
          });
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      room.participants.delete(participantId);
      const set = roomSockets.get(room.roomId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          roomSockets.delete(room.roomId);
        }
      }
      broadcastToRoom(room.roomId, {
        type: 'presence:update',
        participants: Array.from(room.participants.values()),
      });
    });
  });

  // --- Gemini Live API WebSocket Bridge (/ws/live) ---
  liveWss.on('connection', async (clientWs, req) => {
    const reqUrl = new URL(req.url || '/ws/live', `http://${req.headers.host || 'localhost'}`);
    const roomId = reqUrl.searchParams.get('room') || 'neon-studio';
    const voiceName = reqUrl.searchParams.get('voice') || 'Puck';
    const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const safeVoice = allowedVoices.has(voiceName) ? voiceName : 'Puck';

    let session: Awaited<ReturnType<ReturnType<typeof createGeminiClient>['live']['connect']>> | null = null;
    let isClosing = false;
    let sentReady = false;

    const emitReady = () => {
      if (!sentReady && !isClosing && clientWs.readyState === WebSocket.OPEN) {
        sentReady = true;
        clientWs.send(JSON.stringify({ type: 'ready', voice: safeVoice }));
      }
    };

    clientWs.on('close', () => {
      isClosing = true;
      if (session) {
        try {
          session.close();
        } catch {
          // ignore
        }
        session = null;
      }
    });

    try {
      const ai = createGeminiClient();
      const room = store.getOrCreateRoom(roomId);
      const memory = store.getMemory();

      const systemInstruction = buildHelloBroSystemInstruction({
        smartRoom: room.smartRoom,
        activePreset: room.activePreset,
        preferences: memory.preferences,
        routines: memory.routines,
        mode: 'voice',
      });

      const connectedSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: HELLO_BRO_TOOLS }],
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            emitReady();
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'input_transcript',
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'output_transcript',
                  text: content.outputTranscription.text,
                })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: 'audio',
                    audio: part.inlineData.data,
                  })
                );
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turn_complete' }));
            }

            const calls = message.toolCall?.functionCalls ?? [];
            if (calls.length > 0 && session) {
              const responses = calls.map((call) => {
                const args = (call.args || {}) as Record<string, unknown>;
                if (call.name === 'learn_preference' && args.key && args.value) {
                  store.upsertPreference(
                    String(args.key),
                    String(args.value),
                    (args.category as AdaptivePreference['category']) || 'vibe',
                    0.9
                  );
                }
                clientWs.send(
                  JSON.stringify({
                    type: 'tool_call',
                    call: {
                      id: call.id,
                      name: call.name,
                      args,
                    },
                  })
                );
                return {
                  id: call.id,
                  name: call.name || 'unknown',
                  response: {
                    result:
                      call.name === 'propose_task' || call.name === 'propose_calendar_event'
                        ? 'Confirmation card displayed to user for approval.'
                        : 'Done and synced across the room.',
                  },
                };
              });

              session.sendToolResponse({
                functionResponses: responses,
              });
            }
          },
          onerror: (err) => {
            console.error('Gemini Live session error:', err);
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  error: 'Live voice session encountered a connection error.',
                })
              );
            }
          },
          onclose: () => {
            if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'closed' }));
            }
          },
        },
      });

      if (isClosing || clientWs.readyState !== WebSocket.OPEN) {
        try {
          connectedSession.close();
        } catch {
          // ignore
        }
        return;
      }

      session = connectedSession;
      emitReady();
    } catch (err) {
      console.error('Failed to connect Gemini Live:', err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            error:
              err instanceof Error
                ? err.message
                : 'Could not initialize HELLO BRO Live Voice.',
          })
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          audio?: string;
          text?: string;
        };
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.text) {
          session.sendRealtimeInput({
            text: msg.text,
          });
        }
      } catch {
        // Ignore malformed frame
      }
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/ws/room') {
      roomWss.handleUpgrade(request, socket, head, (ws) => {
        roomWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/live') {
      liveWss.handleUpgrade(request, socket, head, (ws) => {
        liveWss.emit('connection', ws, request);
      });
    }
    // Leave other upgrade paths (such as Vite HMR) untouched
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HELLO BRO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
