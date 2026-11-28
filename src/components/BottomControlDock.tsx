import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquare,
  Mic,
  Save,
  Send,
  Share2,
  Square,
  Users,
  Zap,
} from 'lucide-react';
import type {
  CameraPreset,
  HologramFormation,
  HologramPreset,
  Participant,
} from '../types/hellobro';

interface BottomControlDockProps {
  activePreset: HologramPreset;
  presets: HologramPreset[];
  roomId: string;
  participants: Participant[];
  roomConnected: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectPreset: (preset: HologramPreset) => void;
  onPatchPreset: (patch: Partial<HologramPreset>) => void;
  onSavePreset: (name: string) => Promise<HologramPreset | null>;
  onSwitchRoom: (newRoomId: string) => void;
  onFastCommand: (commandText: string) => Promise<void>;
  onTranscribedText: (transcript: string) => void;
  onToggleChat: () => void;
  chatOpen: boolean;
  fastBusy: boolean;
}

const FORMATIONS: Array<{ id: HologramFormation; label: string }> = [
  { id: 'nebula', label: 'Nebula' },
  { id: 'torus', label: 'Torus' },
  { id: 'helix', label: 'Helix' },
  { id: 'matrix', label: 'Matrix' },
  { id: 'vortex', label: 'Vortex' },
];

const CAMERAS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'hero', label: 'Hero' },
  { id: 'closeup', label: 'Close' },
  { id: 'top', label: 'Top' },
  { id: 'orbit', label: 'Orbit' },
];

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  activePreset,
  presets,
  roomId,
  participants,
  roomConnected,
  collapsed,
  onToggleCollapse,
  onSelectPreset,
  onPatchPreset,
  onSavePreset,
  onSwitchRoom,
  onFastCommand,
  onTranscribedText,
  onToggleChat,
  chatOpen,
  fastBusy,
}) => {
  const [quickInput, setQuickInput] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [roomInput, setRoomInput] = useState(roomId);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);

  // Voice Note Audio Transcription (gemini-3.5-transcribe)
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed || fastBusy) return;
    setQuickInput('');
    await onFastCommand(trimmed);
  };

  const handleCopyShareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId);
    url.searchParams.set('preset', activePreset.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleSaveNewPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetNameInput.trim() || savingPreset) return;
    setSavingPreset(true);
    try {
      const saved = await onSavePreset(presetNameInput.trim());
      if (saved) {
        setPresetNameInput('');
      }
    } finally {
      setSavingPreset(false);
    }
  };

  const toggleVoiceNoteRecording = async () => {
    setTranscribeError(null);
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = String(reader.result || '');
              resolve(res.split(',')[1] || '');
            };
            reader.onerror = () => reject(new Error('Failed to encode audio clip'));
            reader.readAsDataURL(blob);
          });

          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = (await resp.json()) as { transcript?: string; error?: string };
          if (!resp.ok) throw new Error(data.error || 'Transcription failed');
          if (data.transcript) {
            setQuickInput(data.transcript);
            onTranscribedText(data.transcript);
          }
        } catch (err) {
          setTranscribeError(err instanceof Error ? err.message : 'Transcription error');
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      setTranscribeError('Allow microphone permission to record voice notes.');
    }
  };

  return (
    <div className="pointer-events-none absolute bottom-4 inset-x-0 z-20 flex flex-col items-center px-3">
      {/* Share & Room Preset Popover */}
      {shareOpen && !collapsed && (
        <div className="pointer-events-auto mb-2.5 w-full max-w-[680px] rounded-xl bg-[#100E1B] border border-[#9D4EDD]/35 p-4 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#F4F3FA]">
                Collaborative Room & Shareable Presets
              </h3>
              <p className="text-xs text-[#9A94B8]">
                Room {roomId} · {participants.length} online · {roomConnected ? 'Synced' : 'Reconnecting'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="px-3 py-1.5 rounded-md bg-[#B8FF00] text-[#07060D] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy Room Preset Link'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Switch Collaborative Room */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (roomInput.trim()) onSwitchRoom(roomInput.trim());
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Room code (e.g. cyber-lounge)"
                className="flex-1 min-w-0 h-9 px-3 rounded-md bg-[#181529] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-md bg-[#181529] hover:bg-[#231F3A] border border-[#9D4EDD]/30 text-xs font-medium text-[#F4F3FA] whitespace-nowrap shrink-0"
              >
                Join Room
              </button>
            </form>

            {/* Save Current Visual as Shareable Preset */}
            <form onSubmit={handleSaveNewPreset} className="flex items-center gap-2">
              <input
                type="text"
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                placeholder="Save current preset name..."
                className="flex-1 min-w-0 h-9 px-3 rounded-md bg-[#181529] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
              />
              <button
                type="submit"
                disabled={savingPreset || !presetNameInput.trim()}
                className="h-9 px-3 rounded-md bg-[#9D4EDD] hover:bg-[#8B3FD4] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </button>
            </form>
          </div>

          {/* Saved Presets Strip */}
          <div className="flex items-center gap-2 overflow-x-auto custom-scroll pb-1">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  activePreset.id === p.id
                    ? 'bg-[#251E42] border-[#B8FF00] text-[#F4F3FA]'
                    : 'bg-[#181529] border-[#9D4EDD]/20 text-[#9A94B8] hover:text-[#F4F3FA]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Fine Particle Tuning */}
          <div className="grid grid-cols-3 gap-3 pt-1 border-t border-[#9D4EDD]/15 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between text-[#9A94B8]">
                <span>Turbulence</span>
                <span className="font-mono-tabular text-[#F4F3FA]">
                  {Math.round(activePreset.turbulence * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={activePreset.turbulence}
                onChange={(e) => onPatchPreset({ turbulence: Number(e.target.value) })}
                className="w-full cyber-slider"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[#9A94B8]">
                <span>Voice Gain</span>
                <span className="font-mono-tabular text-[#F4F3FA]">
                  {activePreset.audioGain.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.4}
                step={0.1}
                value={activePreset.audioGain}
                onChange={(e) => onPatchPreset({ audioGain: Number(e.target.value) })}
                className="w-full cyber-slider"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between text-[#9A94B8]">
                <span>Flow Speed</span>
                <span className="font-mono-tabular text-[#F4F3FA]">
                  {activePreset.speed.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.1}
                value={activePreset.speed}
                onChange={(e) => onPatchPreset({ speed: Number(e.target.value) })}
                className="w-full cyber-slider"
              />
            </label>
          </div>
        </div>
      )}

      {/* Collapse Toggle Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 px-3 py-1 rounded-md bg-[#100E1B] border border-[#9D4EDD]/30 text-[11px] font-medium text-[#9A94B8] hover:text-[#F4F3FA] flex items-center gap-1.5 transition-colors"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        {collapsed ? 'Show Controls' : 'Hide Controls'}
      </button>

      {/* Main Unified Bottom Dock (solid surface, zero backdrop-filter over WebGL) */}
      {!collapsed && (
        <div className="pointer-events-auto w-full max-w-[820px] rounded-xl bg-[#100E1B] border border-[#9D4EDD]/30 px-3.5 py-2.5 shadow-2xl space-y-2.5">
          {/* Row 1: Formations, Camera, Room Share, Chat Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Formation Switcher */}
            <div className="flex items-center gap-1 bg-[#181529] p-1 rounded-lg border border-[#9D4EDD]/20">
              {FORMATIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onPatchPreset({ formation: f.id })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activePreset.formation === f.id
                      ? 'bg-[#9D4EDD] text-white'
                      : 'text-[#9A94B8] hover:text-[#F4F3FA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Camera Angle Switcher */}
            <div className="hidden sm:flex items-center gap-1 bg-[#181529] p-1 rounded-lg border border-[#9D4EDD]/20">
              <Camera className="w-3.5 h-3.5 text-[#9A94B8] ml-1.5 mr-0.5" />
              {CAMERAS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onPatchPreset({ cameraPreset: c.id })}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activePreset.cameraPreset === c.id
                      ? 'bg-[#282147] text-[#B8FF00]'
                      : 'text-[#9A94B8] hover:text-[#F4F3FA]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Room Share & Chat Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShareOpen((v) => !v)}
                className={`h-8 px-3 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  shareOpen
                    ? 'bg-[#251E42] border-[#B8FF00] text-[#F4F3FA]'
                    : 'bg-[#181529] border-[#9D4EDD]/25 text-[#F4F3FA] hover:border-[#9D4EDD]'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#B8FF00]" />
                <span className="font-mono-tabular">{participants.length}</span>
                <Share2 className="w-3 h-3 text-[#9A94B8]" />
                <span>Presets</span>
              </button>

              <button
                type="button"
                onClick={onToggleChat}
                className={`h-8 px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  chatOpen
                    ? 'bg-[#FF2A85] border-[#FF2A85] text-white'
                    : 'bg-[#181529] border-[#9D4EDD]/25 text-[#F4F3FA] hover:border-[#FF2A85]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chat
              </button>
            </div>
          </div>

          {/* Row 2: Instant Low-Latency Command & Mic Transcribe Bar */}
          <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceNoteRecording}
              disabled={transcribing}
              title="Record & Transcribe Voice Note"
              className={`h-9 px-3 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                recording
                  ? 'bg-[#FF2A85] border-[#FF2A85] text-white'
                  : 'bg-[#181529] border-[#9D4EDD]/25 text-[#F4F3FA] hover:border-[#B8FF00]'
              }`}
            >
              {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#B8FF00]" />}
              {recording ? 'Stop Rec' : transcribing ? 'Transcribing...' : 'Transcribe'}
            </button>

            <div className="relative flex-1 min-w-0">
              <Zap className="w-3.5 h-3.5 text-[#B8FF00] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder='Quick command HELLO BRO (e.g. "Switch to Helix, set AC to 20, add task finish slides")...'
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#181529] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] placeholder:text-[#9A94B8]/70 focus:outline-none focus:border-[#B8FF00]"
              />
            </div>

            <button
              type="submit"
              disabled={fastBusy || !quickInput.trim()}
              className="h-9 px-4 rounded-lg bg-[#B8FF00] hover:bg-[#ccff33] disabled:opacity-50 text-[#07060D] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {fastBusy ? 'Running...' : 'Send'}
            </button>
          </form>

          {transcribeError && (
            <p className="text-xs text-[#FF2A85]">{transcribeError}</p>
          )}
        </div>
      )}
    </div>
  );
};
