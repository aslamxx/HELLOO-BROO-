import 'dotenv/config';
import { execFile } from 'child_process';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import { promises as dns } from 'dns';
import http from 'http';
import net from 'net';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { WebSocketServer, WebSocket } from 'ws';
import { type LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import {
  buildHelloEonSystemInstruction,
  createGeminiClient,
  generateContentWithFallback,
  HELLO_EON_TOOLS,
  isQuotaExhaustedError,
  runAdaptiveHighThinking,
  runContextVisionExtraction,
  runMapsGrounding,
  runPulseFormat,
  runSearchGrounding,
  synthesizeEonSpeech,
  transcribeAudioClip,
} from './server/gemini.ts';
import { store } from './server/store.ts';
import type {
  AdaptivePreference,
  AeonPedestalMode,
  CalendarEventItem,
  ConversationToneMode,
  EonVoiceName,
  HologramPreset,
  LearnedRoutine,
  Participant,
  PulseFormatResult,
  SmartRoomState,
  TaskItem,
} from './src/types/eon.ts';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const PARTICIPANT_COLORS = ['#22D3EE', '#8B5CF6', '#E040A0', '#B4F82A', '#38BDF8'];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // --- Health ---
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'AEON' });
  });

  // --- Zero-404 Default 3D Avatar Model Discovery (aeon-bust-textured.glb / aeon-avatar.glb) ---
  app.get('/api/models/avatar', (_req, res) => {
    const modelsRoot = path.resolve(process.cwd(), 'public', 'models');
    const relCandidates = [
      'aeon-avatar.glb',
      'aeon-bust-textured.glb',
      'aeon-avatar.gltf',
      'aeon-bust-textured.gltf',
    ];

    for (const rel of relCandidates) {
      const fullPath = path.join(modelsRoot, rel);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        const encodedUrl = `/models/${rel.split('/').map(encodeURIComponent).join('/')}`;
        res.json({
          available: true,
          url: encodedUrl,
          filename: path.basename(rel),
          modelName: path.basename(rel, path.extname(rel)),
        });
        return;
      }
    }

    // Also scan public/models/ (1 level deep) for any matching AEON or avatar .glb/.gltf model
    try {
      if (fs.existsSync(modelsRoot)) {
        const entries = fs.readdirSync(modelsRoot, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isFile() && /\.(glb|gltf)$/i.test(entry.name)) {
            res.json({
              available: true,
              url: `/models/${encodeURIComponent(entry.name)}`,
              filename: entry.name,
              modelName: path.basename(entry.name, path.extname(entry.name)),
            });
            return;
          }
          if (entry.isDirectory() && /aeon|avatar/i.test(entry.name)) {
            const subDir = path.join(modelsRoot, entry.name);
            const subFiles = fs.readdirSync(subDir, { withFileTypes: true });
            const match = subFiles.find((f) => f.isFile() && /\.(glb|gltf)$/i.test(f.name));
            if (match) {
              res.json({
                available: true,
                url: `/models/${encodeURIComponent(entry.name)}/${encodeURIComponent(match.name)}`,
                filename: match.name,
                modelName: entry.name,
              });
              return;
            }
          }
        }
      }
    } catch {
      // Ignore directory scan errors and return unavailable cleanly
    }

    res.json({
      available: false,
      url: null,
      filename: null,
      modelName: 'aeon-bust-textured',
    });
  });

  // --- Custom .GLB 52-ARKit + Chest/Neck/Head Auto-Rigger (Session Preview + Download) ---
  const execFileAsync = promisify(execFile);
  app.post(
    '/api/models/auto-rig',
    express.raw({
      type: ['application/octet-stream', 'model/gltf-binary', '*/*'],
      limit: '35mb',
    }),
    async (req, res) => {
      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length < 20) {
        res.status(400).json({ error: 'Upload a valid binary .glb file (minimum 20 bytes).' });
        return;
      }
      if (body.length > 35 * 1024 * 1024) {
        res.status(413).json({ error: 'GLB upload exceeds 35 MB limit.' });
        return;
      }

      // Verify glTF 2.0 binary magic header ("glTF", version 2)
      const magic = body.subarray(0, 4).toString('ascii');
      const version = body.readUInt32LE(4);
      if (magic !== 'glTF' || version !== 2) {
        res.status(400).json({ error: 'Invalid glTF 2.0 binary (.glb) header.' });
        return;
      }

      // Inspect embedded JSON chunk to check existing morph target count
      const jsonLen = body.readUInt32LE(12);
      const jsonType = body.subarray(16, 20).toString('ascii');
      if (jsonType !== 'JSON' || jsonLen === 0 || jsonLen > 8 * 1024 * 1024 || 20 + jsonLen > body.length) {
        res.status(400).json({ error: 'Malformed glTF 2.0 JSON chunk.' });
        return;
      }

      let existingMorphCount = 0;
      let hasSkin = false;
      try {
        const gltfJson = JSON.parse(body.subarray(20, 20 + jsonLen).toString('utf8')) as {
          meshes?: Array<{ primitives?: Array<{ targets?: unknown[] }> }>;
          skins?: unknown[];
        };
        const firstPrim = gltfJson.meshes?.[0]?.primitives?.[0];
        existingMorphCount = Array.isArray(firstPrim?.targets) ? firstPrim.targets.length : 0;
        hasSkin = Array.isArray(gltfJson.skins) && gltfJson.skins.length > 0;
      } catch {
        res.status(400).json({ error: 'Could not parse embedded glTF JSON metadata.' });
        return;
      }

      // Already has >= 52 morph targets and a skin — return untouched
      if (existingMorphCount >= 52 && hasSkin) {
        res.setHeader('Content-Type', 'model/gltf-binary');
        res.setHeader('X-AEON-Auto-Rigged', 'false');
        res.setHeader('X-AEON-Morph-Count', String(existingMorphCount));
        res.send(body);
        return;
      }

      const scriptPath = path.resolve(process.cwd(), 'scripts', 'rig_aeon_avatar.py');
      if (!fs.existsSync(scriptPath)) {
        res.status(500).json({ error: 'Auto-rigger script is unavailable on the server.' });
        return;
      }

      const tmpRoot = path.resolve(os.tmpdir());
      const token = crypto.randomBytes(12).toString('hex');
      const inPath = path.resolve(tmpRoot, `aeon-in-${token}.glb`);
      const outPath = path.resolve(tmpRoot, `aeon-out-${token}.glb`);
      if (
        !inPath.startsWith(tmpRoot + path.sep) ||
        !outPath.startsWith(tmpRoot + path.sep)
      ) {
        res.status(500).json({ error: 'Temporary file path validation failed.' });
        return;
      }

      try {
        await fs.promises.writeFile(inPath, body);
        await execFileAsync(
          'python3',
          [scriptPath, '--input', inPath, '--output', outPath, '--verify'],
          {
            timeout: 30_000,
            maxBuffer: 4 * 1024 * 1024,
          }
        );
        const riggedBuffer = await fs.promises.readFile(outPath);
        res.setHeader('Content-Type', 'model/gltf-binary');
        res.setHeader('X-AEON-Auto-Rigged', 'true');
        res.setHeader('X-AEON-Morph-Count', '52');
        res.send(riggedBuffer);
      } catch (err) {
        console.error('[AEON Auto-Rig] Failed to rig custom GLB:', err);
        res.status(500).json({
          error: 'Auto-rigging failed for this GLB model.',
        });
      } finally {
        void fs.promises.unlink(inPath).catch(() => {});
        void fs.promises.unlink(outPath).catch(() => {});
      }
    }
  );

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
        creator: String(body.creator || 'Explorer').slice(0, 32),
        formation: body.formation,
        cyanWeight: Number(body.cyanWeight ?? 0.9),
        ultravioletWeight: Number(body.ultravioletWeight ?? 0.8),
        magentaWeight: Number(body.magentaWeight ?? 0.45),
        limeWeight: Number(body.limeWeight ?? 0.25),
        turbulence: Number(body.turbulence ?? 0.36),
        audioGain: Number(body.audioGain ?? 1.3),
        speed: Number(body.speed ?? 1.0),
        cameraPreset: body.cameraPreset || 'hero',
        bulbColorHex: body.bulbColorHex,
      });
      store.logHabit(`Saved preset "${saved.name}"`, 'hologram', `Formation: ${saved.formation}`);
      res.status(201).json({ preset: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save preset.' });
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

  // --- Smart Home Webhook Bridge Relay (SSRF-hardened HTTPS-only outbound dispatch) ---
  const isPrivateOrReservedIp = (ip: string): boolean => {
    const normalized = ip.toLowerCase().trim();
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(normalized.slice(7));
    }
    if (net.isIPv4(normalized)) {
      const parts = normalized.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true; // link-local & cloud metadata
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
      if (a >= 224) return true; // multicast/reserved
      return false;
    }
    if (net.isIPv6(normalized)) {
      if (normalized === '::1' || normalized === '::') return true;
      if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local
      if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
        return true; // link-local
      }
      return false;
    }
    return true;
  };

  const ALLOWED_BRIDGE_AUTH_HEADERS = new Set([
    'authorization',
    'x-api-key',
    'x-webhook-secret',
    'x-ha-token',
  ]);

  app.post('/api/smart-bridge/trigger', async (req, res) => {
    try {
      const { webhookUrl, authHeaderName, authToken, payload } = (req.body || {}) as {
        webhookUrl?: string;
        authHeaderName?: string;
        authToken?: string;
        payload?: Record<string, unknown>;
      };

      if (typeof webhookUrl !== 'string' || webhookUrl.trim().length < 10 || webhookUrl.length > 512) {
        res.status(400).json({ error: 'Provide a valid HTTPS webhook URL.' });
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(webhookUrl.trim());
      } catch {
        res.status(400).json({ error: 'Invalid webhook URL format.' });
        return;
      }

      if (parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Only secure https:// webhook endpoints are permitted.' });
        return;
      }
      if (parsed.username || parsed.password) {
        res.status(400).json({ error: 'Webhook URLs must not contain embedded credentials.' });
        return;
      }

      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        host.endsWith('.localhost') ||
        (net.isIP(host) && isPrivateOrReservedIp(host))
      ) {
        res.status(403).json({ error: 'Private or local network webhook targets are blocked.' });
        return;
      }

      // Resolve DNS and verify every resolved address is strictly public (prevents DNS rebinding)
      let resolved: Array<{ address: string }>;
      try {
        resolved = await dns.lookup(host, { all: true, verbatim: true });
      } catch {
        res.status(400).json({ error: 'Could not resolve webhook hostname.' });
        return;
      }
      if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
        res.status(403).json({ error: 'Webhook hostname resolves to a restricted network address.' });
        return;
      }

      const serializedBody = JSON.stringify({
        source: 'hello-eon',
        timestamp: new Date().toISOString(),
        ...(payload && typeof payload === 'object' ? payload : {}),
      });
      if (serializedBody.length > 16_384) {
        res.status(413).json({ error: 'Webhook payload exceeds size limit.' });
        return;
      }

      const outboundHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'HELLO-EON-SmartBridge/1.0',
      };
      if (typeof authToken === 'string' && authToken.trim().length > 0 && authToken.length <= 512) {
        const headerKey = (typeof authHeaderName === 'string' ? authHeaderName.trim().toLowerCase() : 'authorization');
        if (ALLOWED_BRIDGE_AUTH_HEADERS.has(headerKey)) {
          outboundHeaders[headerKey] = authToken.trim();
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const upstream = await fetch(parsed.toString(), {
          method: 'POST',
          headers: outboundHeaders,
          body: serializedBody,
          redirect: 'error',
          signal: controller.signal,
        });
        res.status(upstream.ok ? 200 : 502).json({
          ok: upstream.ok,
          statusCode: upstream.status,
          message: upstream.ok
            ? `Delivered to ${host} (${upstream.status}).`
            : `Endpoint returned status ${upstream.status}.`,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? 'Smart Bridge timed out after 5 seconds.'
          : 'Smart Bridge could not reach the remote webhook endpoint.',
      });
    }
  });

  // --- AEON Cross-Platform Context Engine: Instant Screenshot + Gemini Vision Extraction ---
  const ALLOWED_VISION_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

  app.post('/api/context-capture/analyze', async (req, res) => {
    try {
      const {
        command = '',
        imageBase64,
        mimeType,
        windowTitle,
        activeUrl,
        currentIsoTime,
        timezone,
      } = (req.body || {}) as {
        command?: string;
        imageBase64?: string;
        mimeType?: string;
        windowTitle?: string;
        activeUrl?: string;
        currentIsoTime?: string;
        timezone?: string;
      };

      const trimmedCommand = typeof command === 'string' ? command.trim().slice(0, 1000) : '';
      let cleanBase64: string | undefined;
      let cleanMime: string | undefined;

      if (typeof imageBase64 === 'string' && imageBase64.trim().length > 0) {
        let rawB64 = imageBase64.trim();
        let resolvedMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : 'image/jpeg';
        const dataUriMatch = rawB64.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/i);
        if (dataUriMatch) {
          resolvedMime = dataUriMatch[1].toLowerCase();
          rawB64 = dataUriMatch[2];
        }
        if (!ALLOWED_VISION_MIMES.has(resolvedMime)) {
          res.status(400).json({ error: 'Only PNG, JPEG, and WebP screenshots are supported.' });
          return;
        }
        if (rawB64.length > 10_500_000) {
          res.status(413).json({ error: 'Screenshot payload is too large (max ~8MB).' });
          return;
        }
        cleanBase64 = rawB64;
        cleanMime = resolvedMime;
      }

      if (!cleanBase64 && !trimmedCommand && !activeUrl?.trim()) {
        res.status(400).json({ error: 'Capture a screenshot or enter a command to analyze.' });
        return;
      }

      const extracted = await runContextVisionExtraction({
        command: trimmedCommand,
        imageBase64: cleanBase64,
        mimeType: cleanMime,
        windowTitle: typeof windowTitle === 'string' ? windowTitle.slice(0, 240) : undefined,
        activeUrl: typeof activeUrl === 'string' ? activeUrl.slice(0, 512) : undefined,
        currentIsoTime:
          typeof currentIsoTime === 'string' && !Number.isNaN(Date.parse(currentIsoTime))
            ? currentIsoTime
            : new Date().toISOString(),
        timezone:
          typeof timezone === 'string' && timezone.trim().length > 0
            ? timezone.trim().slice(0, 64)
            : 'UTC',
      });

      res.json({ extracted });
    } catch (err) {
      if (isQuotaExhaustedError(err)) {
        res.status(429).json({
          error:
            'Gemini daily quota reached. Upgrade or select a billing-enabled API key in Settings > Secrets.',
        });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Failed to extract context from screen capture.';
      res.status(502).json({ error: message });
    }
  });

  // --- AEON Context Action Executor: SSRF-Hardened n8n / Make / Custom Webhook Relay ---
  app.post('/api/context-capture/webhook', async (req, res) => {
    try {
      const { webhookUrl, authHeaderName, authToken, payload } = (req.body || {}) as {
        webhookUrl?: string;
        authHeaderName?: string;
        authToken?: string;
        payload?: Record<string, unknown>;
      };

      if (typeof webhookUrl !== 'string' || webhookUrl.trim().length < 10 || webhookUrl.length > 512) {
        res.status(400).json({ error: 'Provide a valid HTTPS n8n / Make webhook URL.' });
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(webhookUrl.trim());
      } catch {
        res.status(400).json({ error: 'Invalid webhook URL format.' });
        return;
      }

      if (parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Only secure https:// webhook endpoints are permitted.' });
        return;
      }
      if (parsed.username || parsed.password) {
        res.status(400).json({ error: 'Webhook URLs must not contain embedded credentials.' });
        return;
      }

      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        host.endsWith('.localhost') ||
        (net.isIP(host) && isPrivateOrReservedIp(host))
      ) {
        res.status(403).json({ error: 'Private or local network webhook targets are blocked.' });
        return;
      }

      let resolved: Array<{ address: string }>;
      try {
        resolved = await dns.lookup(host, { all: true, verbatim: true });
      } catch {
        res.status(400).json({ error: 'Could not resolve webhook hostname.' });
        return;
      }
      if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
        res.status(403).json({ error: 'Webhook hostname resolves to a restricted network address.' });
        return;
      }

      const serializedBody = JSON.stringify({
        source: 'aeon-context-engine',
        sentAt: new Date().toISOString(),
        ...(payload && typeof payload === 'object' ? payload : {}),
      });
      if (serializedBody.length > 24_576) {
        res.status(413).json({ error: 'Webhook payload exceeds 24KB limit.' });
        return;
      }

      const outboundHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'AEON-ContextEngine/1.0',
      };
      if (typeof authToken === 'string' && authToken.trim().length > 0 && authToken.length <= 512) {
        const headerKey =
          typeof authHeaderName === 'string' ? authHeaderName.trim().toLowerCase() : 'authorization';
        if (ALLOWED_BRIDGE_AUTH_HEADERS.has(headerKey)) {
          outboundHeaders[headerKey] = authToken.trim();
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      try {
        const upstream = await fetch(parsed.toString(), {
          method: 'POST',
          headers: outboundHeaders,
          body: serializedBody,
          redirect: 'error',
          signal: controller.signal,
        });
        res.status(upstream.ok ? 200 : 502).json({
          ok: upstream.ok,
          statusCode: upstream.status,
          message: upstream.ok
            ? `Delivered to ${host} (${upstream.status}).`
            : `Webhook returned HTTP ${upstream.status}.`,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? 'Webhook request timed out after 6.5 seconds.'
          : 'Could not reach the remote n8n / Make webhook endpoint.',
      });
    }
  });

  // --- EON Speech Synthesis (gemini-3.8-flash-lite-tts with flash-tts fallback & cache) ---
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, voiceName = 'Kore' } = req.body as {
        text?: string;
        voiceName?: EonVoiceName;
      };
      if (!text?.trim()) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }
      const clip = await synthesizeEonSpeech(text.trim().slice(0, 800), voiceName);
      res.json(clip);
    } catch (err) {
      if (isQuotaExhaustedError(err)) {
        console.warn('TTS quota exhausted (429); signaling client browser-voice fallback.');
        res.status(429).json({
          code: 'QUOTA_EXHAUSTED',
          error:
            'Gemini TTS daily quota reached. Using browser voice fallback — add a billing-enabled API key in Settings > Secrets for higher quota.',
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'EON speech synthesis failed.';
      console.warn('TTS synthesis unavailable:', message);
      res.status(502).json({
        code: 'TTS_UNAVAILABLE',
        error: message,
      });
    }
  });

  // --- Gemini Multi-Turn Chat & Low-Latency Command Endpoint ---
  app.post('/api/chat', async (req, res) => {
    const startedAt = Date.now();
    try {
      const {
        messages,
        mode = 'companion',
        tone = 'adaptive',
        smartRoom,
        activePreset,
      } = req.body as {
        messages: Array<{ role: 'user' | 'assistant'; text: string }>;
        mode?: 'companion' | 'fast' | 'think';
        tone?: ConversationToneMode;
        smartRoom: SmartRoomState;
        activePreset: HologramPreset;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'At least one message is required.' });
        return;
      }

      const ai = createGeminiClient();
      const memory = store.getMemory();
      const allowedTones = new Set<ConversationToneMode>(['adaptive', 'funny', 'genz', 'serious']);
      const safeTone: ConversationToneMode = allowedTones.has(tone) ? tone : 'adaptive';
      const systemInstruction = buildHelloEonSystemInstruction({
        smartRoom,
        activePreset,
        preferences: memory.preferences,
        routines: memory.routines,
        mode: mode === 'fast' ? 'fast' : 'chat',
        tone: safeTone,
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

      const firstResponse = await generateContentWithFallback(ai, {
        model,
        contents,
        config: {
          systemInstruction,
          ...(thinkingConfig ? { thinkingConfig } : {}),
          tools: [{ functionDeclarations: HELLO_EON_TOOLS }],
        },
      });

      const functionCalls = firstResponse.functionCalls ?? [];
      const toolResults: Array<{
        id?: string;
        name: string;
        args: Record<string, unknown>;
      }> = [];
      let pulseFormatResult: PulseFormatResult | undefined;

      if (functionCalls.length > 0) {
        const responseParts = await Promise.all(
          functionCalls.map(async (call) => {
            const args = (call.args || {}) as Record<string, unknown>;

            if (call.name === 'pulse_format_text' && typeof args.text === 'string' && args.text.trim()) {
              const formatted = await runPulseFormat(args.text);
              pulseFormatResult = formatted;
              store.logHabit('Used Pulse Format via EON Chat', 'voice', `${formatted.stats.totalFixes} fixes`);
              toolResults.push({
                id: call.id,
                name: call.name,
                args: {
                  ...args,
                  totalFixes: formatted.stats.totalFixes,
                },
              });
              return {
                functionResponse: {
                  id: call.id,
                  name: call.name,
                  response: {
                    status: 'ok',
                    formattedText: formatted.formattedText,
                    summary: formatted.summary,
                    fixes: formatted.stats,
                  },
                },
              };
            }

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
                      ? 'Confirmation modal staged for user approval.'
                      : 'Executed across EON room and Neural Cosmos.',
                },
              },
            };
          })
        );

        const modelContent = firstResponse.candidates?.[0]?.content;
        const followUpContents = [
          ...contents,
          ...(modelContent ? [modelContent] : []),
          { role: 'user', parts: responseParts },
        ];

        const secondResponse = await generateContentWithFallback(ai, {
          model,
          contents: followUpContents,
          config: {
            systemInstruction,
            ...(mode === 'fast' ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
          },
        });

        res.json({
          text:
            pulseFormatResult?.formattedText ||
            secondResponse.text?.trim() ||
            'Understood. Your environment has been updated.',
          toolCalls: toolResults,
          ...(pulseFormatResult ? { pulseFormat: pulseFormatResult } : {}),
          model,
          latencyMs: Date.now() - startedAt,
        });
        return;
      }

      res.json({
        text: firstResponse.text?.trim() || "I'm here. What shall we explore?",
        toolCalls: [],
        model,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      console.error('Chat API error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate EON response.',
      });
    }
  });

  // --- EON Pulse Format (Instant Text Polisher — preserves every word) ---
  app.post('/api/pulse-format', async (req, res) => {
    const startedAt = Date.now();
    try {
      const { text } = req.body as { text?: string };
      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Please provide text to polish with Pulse Format.' });
        return;
      }
      const result = await runPulseFormat(text);
      store.logHabit(
        'Polished text with Pulse Format',
        'voice',
        `${result.stats.totalFixes} fixes across ${result.stats.wordCount} words`
      );
      res.json({
        result,
        model: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
      });
    } catch (err) {
      console.error('Pulse Format API error:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Pulse Format requires an active AI connection. Please try again.',
      });
    }
  });

  // --- High Thinking Adaptive Brain Endpoint ---
  app.post('/api/think', async (req, res) => {
    try {
      const { prompt, goal, tasks = [], events = [] } = req.body as {
        prompt?: string;
        goal?: string;
        tasks?: TaskItem[];
        events?: CalendarEventItem[];
      };
      const memory = store.getMemory();
      const analysis = await runAdaptiveHighThinking({
        prompt: prompt || goal,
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
    // HMR is disabled in AI Studio; default to zero-WebSocket Vite client unless explicitly enabled
    const hmrDisabled = process.env.DISABLE_HMR !== 'false';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server },
        ...(hmrDisabled ? { ws: false as const } : {}),
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      // Vite 8 still injects /@vite/client in SPA middleware mode to power CSS style updates.
      // Serve a compatible zero-WebSocket client shim so browsers never open a doomed HMR socket.
      const noWsViteClient = `
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (typeof document === 'undefined' || linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
const hotDataMap = new Map();
export function createHotContext(ownerPath) {
  if (!hotDataMap.has(ownerPath)) hotDataMap.set(ownerPath, {});
  return {
    get data() { return hotDataMap.get(ownerPath); },
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {
  close() { this.remove(); }
}
`;
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(noWsViteClient);
      });
    }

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
    const roomIdParam = reqUrl.searchParams.get('room') || 'neural-cosmos';
    const presetParam = reqUrl.searchParams.get('preset') || undefined;
    const handleParam = (
      reqUrl.searchParams.get('handle') || `Explorer-${Math.floor(100 + Math.random() * 899)}`
    ).slice(0, 24);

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

    ws.send(
      JSON.stringify({
        type: 'room:init',
        selfId: participantId,
        state: store.serializeRoom(room),
      })
    );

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
          cursor?: {
            x: number;
            y: number;
            z: number;
          };
          handle?: string;
        };

        if (msg.type === 'preset:update' && msg.preset) {
          room.activePreset = { ...msg.preset };
          broadcastToRoom(
            room.roomId,
            {
              type: 'preset:update',
              preset: room.activePreset,
              senderId: participantId,
            },
            ws
          );
        } else if (msg.type === 'room:device_update' && msg.smartRoom) {
          room.smartRoom = msg.smartRoom;
          broadcastToRoom(
            room.roomId,
            {
              type: 'room:device_update',
              smartRoom: room.smartRoom,
              senderId: participantId,
            },
            ws
          );
        } else if (msg.type === 'ripple:spawn' && msg.ripple) {
          broadcastToRoom(
            room.roomId,
            {
              type: 'ripple:spawn',
              ripple: {
                ...msg.ripple,
                senderHandle: participant.handle,
                createdAt: Date.now(),
              },
            },
            ws
          );
        } else if (
          msg.type === 'cursor:move' &&
          msg.cursor &&
          Number.isFinite(msg.cursor.x) &&
          Number.isFinite(msg.cursor.y) &&
          Number.isFinite(msg.cursor.z)
        ) {
          const clampCoord = (v: number) => Math.max(-14, Math.min(14, Number(v)));
          broadcastToRoom(
            room.roomId,
            {
              type: 'cursor:move',
              beacon: {
                peerId: participantId,
                handle: participant.handle,
                accentColor: participant.accentColor,
                x: clampCoord(msg.cursor.x),
                y: clampCoord(msg.cursor.y),
                z: clampCoord(msg.cursor.z),
                updatedAt: Date.now(),
              },
            },
            ws
          );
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
    const roomId = reqUrl.searchParams.get('room') || 'neural-cosmos';
    const voiceName = reqUrl.searchParams.get('voice') || 'Kore';
    const allowedVoices = new Set(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);
    const safeVoice = allowedVoices.has(voiceName) ? voiceName : 'Kore';
    const rawTone = (reqUrl.searchParams.get('tone') || 'adaptive') as ConversationToneMode;
    const allowedTones = new Set<ConversationToneMode>(['adaptive', 'funny', 'genz', 'serious']);
    const safeTone: ConversationToneMode = allowedTones.has(rawTone) ? rawTone : 'adaptive';
    const rawPedestalMode = (reqUrl.searchParams.get('pedestalMode') || 'unknot') as AeonPedestalMode;
    const allowedPedestalModes = new Set<AeonPedestalMode>(['pulse', 'unknot', 'spark']);
    const safePedestalMode: AeonPedestalMode = allowedPedestalModes.has(rawPedestalMode)
      ? rawPedestalMode
      : 'unknot';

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

      const systemInstruction = buildHelloEonSystemInstruction({
        smartRoom: room.smartRoom,
        activePreset: room.activePreset,
        preferences: memory.preferences,
        routines: memory.routines,
        mode: 'voice',
        tone: safeTone,
        pedestalMode: safePedestalMode,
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
          tools: [{ functionDeclarations: HELLO_EON_TOOLS }],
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
              const activeSession = session;
              void (async () => {
                const responses = await Promise.all(
                  calls.map(async (call) => {
                    const args = (call.args || {}) as Record<string, unknown>;
                    if (call.name === 'learn_preference' && args.key && args.value) {
                      store.upsertPreference(
                        String(args.key),
                        String(args.value),
                        (args.category as AdaptivePreference['category']) || 'vibe',
                        0.9
                      );
                    }
                    if (
                      call.name === 'pulse_format_text' &&
                      typeof args.text === 'string' &&
                      args.text.trim()
                    ) {
                      try {
                        const formatted = await runPulseFormat(args.text);
                        if (clientWs.readyState === WebSocket.OPEN) {
                          clientWs.send(
                            JSON.stringify({
                              type: 'tool_call',
                              call: {
                                id: call.id,
                                name: call.name,
                                args: {
                                  ...args,
                                  pulseFormatResult: formatted,
                                },
                              },
                            })
                          );
                        }
                        return {
                          id: call.id,
                          name: call.name,
                          response: {
                            status: 'ok',
                            formattedText: formatted.formattedText,
                            summary: formatted.summary,
                          },
                        };
                      } catch (err) {
                        return {
                          id: call.id,
                          name: call.name,
                          response: {
                            status: 'error',
                            error: err instanceof Error ? err.message : 'Pulse Format failed.',
                          },
                        };
                      }
                    }

                    if (clientWs.readyState === WebSocket.OPEN) {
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
                    }
                    return {
                      id: call.id,
                      name: call.name || 'unknown',
                      response: {
                        result:
                          call.name === 'propose_task' || call.name === 'propose_calendar_event'
                            ? 'Confirmation modal displayed for user approval.'
                            : 'Applied across EON room and Neural Cosmos.',
                      },
                    };
                  })
                );

                activeSession.sendToolResponse({
                  functionResponses: responses,
                });
              })();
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
                : 'Could not initialize EON Live Voice.',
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
    const parsedUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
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
    console.log(`EON server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
