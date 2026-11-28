import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Mic,
  Send,
  Sparkles,
  Square,
  X,
  Zap,
} from 'lucide-react';
import type { ChatMessage, ChatMode } from '../types/hellobro';

interface ChatDrawerProps {
  open: boolean;
  messages: ChatMessage[];
  mode: ChatMode;
  busy: boolean;
  onModeChange: (mode: ChatMode) => void;
  onSendMessage: (text: string) => Promise<void>;
  onClose: () => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  messages,
  mode,
  busy,
  onModeChange,
  onSendMessage,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const toggleMicTranscribe = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 200) return;
        setTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = () => reject(new Error('Audio read error'));
            reader.readAsDataURL(blob);
          });
          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = (await resp.json()) as { transcript?: string };
          if (data.transcript) {
            setInput((prev) => (prev ? `${prev} ${data.transcript}` : data.transcript!));
          }
        } finally {
          setTranscribing(false);
        }
      };

      recorder.start();
      setRecording(true);
    } catch {
      // Mic denied
    }
  };

  return (
    <div className="absolute top-4 bottom-28 left-4 z-30 w-[calc(100%-2rem)] max-w-[420px] rounded-xl bg-[#100E1B] border border-[#9D4EDD]/35 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#9D4EDD]/20 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#F4F3FA]">
            HELLO BRO Chat
          </h3>
          <p className="text-[11px] text-[#9A94B8]">
            Gen Z companion · Controls room, hologram & schedule
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Chat"
          className="p-1.5 rounded-md text-[#9A94B8] hover:text-[#F4F3FA]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Model Speed / Thinking Mode Switcher */}
      <div className="px-4 py-2 border-b border-[#9D4EDD]/15 bg-[#151226]">
        <div className="flex items-center gap-1 bg-[#100E1B] p-1 rounded-lg border border-[#9D4EDD]/20">
          <button
            type="button"
            onClick={() => onModeChange('companion')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded flex items-center justify-center gap-1 transition-colors ${
              mode === 'companion' ? 'bg-[#9D4EDD] text-white' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Companion
          </button>
          <button
            type="button"
            onClick={() => onModeChange('fast')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded flex items-center justify-center gap-1 transition-colors ${
              mode === 'fast' ? 'bg-[#B8FF00] text-[#07060D]' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
            }`}
          >
            <Zap className="w-3 h-3" />
            Fast Lite
          </button>
          <button
            type="button"
            onClick={() => onModeChange('think')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded flex items-center justify-center gap-1 transition-colors ${
              mode === 'think' ? 'bg-[#FF2A85] text-white' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
            }`}
          >
            <Brain className="w-3 h-3" />
            High Think
          </button>
        </div>
      </div>

      {/* Scrollable Thread */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scroll p-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#9D4EDD] text-white'
                  : 'bg-[#181529] border border-[#9D4EDD]/20 text-[#F4F3FA]'
              }`}
            >
              <div className="whitespace-pre-wrap">{msg.text}</div>

              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
                  {msg.actions.map((act, idx) => (
                    <div key={idx} className="text-[11px] text-[#B8FF00] font-mono-tabular">
                      ✓ {act.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="text-[10px] text-[#9A94B8] mt-1 font-mono-tabular">
              {msg.role === 'assistant' ? 'HELLO BRO' : 'You'}
              {msg.latencyMs ? ` · ${msg.latencyMs}ms` : ''}
            </div>
          </div>
        ))}
        {busy && (
          <div className="text-xs text-[#9A94B8] font-mono-tabular">
            HELLO BRO is cooking up a reply...
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[#9D4EDD]/20 bg-[#151226] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={toggleMicTranscribe}
          disabled={transcribing}
          title="Transcribe voice into chat"
          className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${
            recording
              ? 'bg-[#FF2A85] border-[#FF2A85] text-white'
              : 'bg-[#100E1B] border-[#9D4EDD]/25 text-[#B8FF00] hover:border-[#B8FF00]'
          }`}
        >
          {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={transcribing ? 'Transcribing audio...' : 'Talk to HELLO BRO...'}
          className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#100E1B] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="h-9 px-3 rounded-lg bg-[#B8FF00] hover:bg-[#ccff33] disabled:opacity-50 text-[#07060D] text-xs font-semibold flex items-center justify-center shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
