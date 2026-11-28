import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { ChatMessage, ChatMode } from '../types/eon';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';

interface ChatDrawerProps {
  open: boolean;
  messages: ChatMessage[];
  mode: ChatMode;
  busy: boolean;
  speakingMessageId: string | null;
  onModeChange: (mode: ChatMode) => void;
  onSendMessage: (text: string) => Promise<void>;
  onSpeakMessage: (messageId: string, text: string) => void;
  onClose: () => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  messages,
  mode,
  busy,
  speakingMessageId,
  onModeChange,
  onSendMessage,
  onSpeakMessage,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const { recording, transcribing, toggleRecording } = useVoiceRecorder({
    onTranscript: (transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    },
  });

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

  return (
    <div className="absolute top-4 bottom-28 left-4 z-30 w-[calc(100%-2rem)] max-w-[420px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/30 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#F2F5FA] tracking-wide">
            EON Dialogue
          </h3>
          <p className="text-[11px] text-[#8E9BB2]">
            Neural intelligence · Controls cosmos, room & schedule
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Chat"
          className="p-1.5 rounded-md text-[#8E9BB2] hover:text-[#F2F5FA]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Model Speed / Thinking Mode Switcher */}
      <div className="px-4 py-2 border-b border-white/10 bg-[#101424]">
        <div className="flex items-center gap-1 bg-[#0C0E18] p-1 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => onModeChange('companion')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded flex items-center justify-center gap-1 transition-colors ${
              mode === 'companion'
                ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Core
          </button>
          <button
            type="button"
            onClick={() => onModeChange('fast')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded flex items-center justify-center gap-1 transition-colors ${
              mode === 'fast'
                ? 'bg-[#B4F82A] text-[#05060B]'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            <Zap className="w-3 h-3" />
            Fast Lite
          </button>
          <button
            type="button"
            onClick={() => onModeChange('think')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded flex items-center justify-center gap-1 transition-colors ${
              mode === 'think'
                ? 'bg-[#8B5CF6] text-white'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            <Brain className="w-3 h-3" />
            High Think
          </button>
        </div>
      </div>

      {/* Scrollable Thread */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scroll p-4 space-y-3">
        {messages.map((msg) => {
          const isSpeakingThis = speakingMessageId === msg.id;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#1D2B45] border border-[#22D3EE]/35 text-[#F2F5FA]'
                    : 'bg-[#141827] border border-white/10 text-[#F2F5FA]'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.text}</div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
                    {msg.actions.map((act, idx) => (
                      <div key={idx} className="text-[11px] text-[#22D3EE] font-mono-tabular">
                        ✓ {act.summary}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[10px] text-[#8E9BB2] font-mono-tabular">
                <span>
                  {msg.role === 'assistant' ? 'EON' : 'You'}
                  {msg.latencyMs ? ` · ${msg.latencyMs}ms` : ''}
                </span>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => onSpeakMessage(msg.id, msg.text)}
                    disabled={isSpeakingThis}
                    className={`inline-flex items-center gap-1 transition-colors ${
                      isSpeakingThis
                        ? 'text-[#22D3EE]'
                        : 'text-[#8E9BB2] hover:text-[#22D3EE]'
                    }`}
                  >
                    <Volume2 className="w-3 h-3" />
                    {isSpeakingThis ? 'Speaking...' : 'Speak'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {busy && (
          <div className="text-xs text-[#22D3EE] font-mono-tabular">
            EON is synthesizing response...
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-white/10 bg-[#101424] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={toggleRecording}
          disabled={transcribing}
          title="Transcribe voice into chat"
          className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 ${
            recording
              ? 'bg-[#E040A0] border-[#E040A0] text-white'
              : 'bg-[#0C0E18] border-white/12 text-[#22D3EE] hover:border-[#22D3EE]'
          }`}
        >
          {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={transcribing ? 'Transcribing audio...' : 'Speak or write to EON...'}
          className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="h-9 px-3 rounded-lg bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-50 text-[#05060B] text-xs font-semibold flex items-center justify-center shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
