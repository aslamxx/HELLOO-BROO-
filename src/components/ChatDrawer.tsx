import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Mic,
  Send,
  Sparkles,
  Square,
  Table2,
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
  onOpenSheets?: () => void;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  'Log a daily task to my Google Sheet: Finish client proposal (High priority)',
  'Help me solve a problem step by step',
  'Organize my top 3 priorities for today',
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  messages,
  mode,
  busy,
  speakingMessageId,
  onModeChange,
  onSendMessage,
  onSpeakMessage,
  onOpenSheets,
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
    <div className="absolute top-4 bottom-28 left-4 z-30 w-[calc(100%-2rem)] max-w-[430px] rounded-xl uai-panel-strong flex flex-col overflow-hidden">
      {/* Header */}
      <div
        className="px-4 py-3.5 border-b border-[rgba(217,70,239,0.2)] flex items-center justify-between gap-2"
        style={{
          background:
            'radial-gradient(65% 130% at 0% 0%, rgba(76, 29, 149, 0.32) 0%, rgba(17, 17, 24, 0) 72%)',
        }}
      >
        <div>
          <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#E879F9]">
            [ EON CHAT ]
          </div>
          <h3 className="font-display text-sm font-semibold text-[#F5F3FF] tracking-wide mt-0.5">
            AI Assistant
          </h3>
          <p className="text-[11px] text-[#C7C3D8]">
            Solve problems fast or log daily tasks to Sheets
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {onOpenSheets && (
            <button
              type="button"
              onClick={onOpenSheets}
              title="Open Google Sheets Task Log"
              className="px-2.5 py-1 rounded-md bg-[#060609]/80 border border-[rgba(217,70,239,0.28)] text-[11px] font-medium text-[#E879F9] hover:border-[#E879F9] hover:bg-[#A855F7]/15 flex items-center gap-1 transition-colors"
            >
              <Table2 className="w-3 h-3" />
              Sheets
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Chat"
            title="Close"
            className="p-1.5 rounded-md text-[#B8B0CE] hover:text-[#E879F9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="px-4 py-2 border-b border-[rgba(217,70,239,0.16)] bg-[#0B0B11]">
        <div className="flex items-center gap-1 bg-[#060609] p-1 rounded-lg border border-white/8">
          <button
            type="button"
            onClick={() => onModeChange('companion')}
            title="Best for everyday questions and task logging"
            className={`flex-1 py-1 text-[11px] font-semibold rounded-md flex items-center justify-center gap-1 transition-colors ${
              mode === 'companion'
                ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#D946EF]/30 text-[#F5F3FF] border border-[#E879F9]/45'
                : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Balanced
          </button>
          <button
            type="button"
            onClick={() => onModeChange('fast')}
            title="Instant short answers"
            className={`flex-1 py-1 text-[11px] font-semibold rounded-md flex items-center justify-center gap-1 transition-colors ${
              mode === 'fast'
                ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#D946EF]/30 text-[#F5F3FF] border border-[#E879F9]/45'
                : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
            }`}
          >
            <Zap className="w-3 h-3" />
            Quick
          </button>
          <button
            type="button"
            onClick={() => onModeChange('think')}
            title="Step-by-step deep problem solving"
            className={`flex-1 py-1 text-[11px] font-semibold rounded-md flex items-center justify-center gap-1 transition-colors ${
              mode === 'think'
                ? 'uai-btn-primary'
                : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
            }`}
          >
            <Brain className="w-3 h-3" />
            Deep Solve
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
                    ? 'bg-[#2A1542] border border-[rgba(217,70,239,0.38)] text-[#F5F3FF]'
                    : 'bg-[#14141E] border border-white/10 text-[#F5F3FF]'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.text}</div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[rgba(217,70,239,0.18)] space-y-1">
                    {msg.actions.map((act, idx) => (
                      <div key={idx} className="text-[11px] text-[#E879F9] font-medium">
                        ✓ {act.summary}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-[#9B95B3]">
                <span>{msg.role === 'assistant' ? 'EON' : 'YOU'}</span>
                {msg.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => onSpeakMessage(msg.id, msg.text)}
                    disabled={isSpeakingThis}
                    title="Hear EON read this answer aloud"
                    className={`inline-flex items-center gap-1 transition-colors ${
                      isSpeakingThis
                        ? 'text-[#E879F9]'
                        : 'text-[#B8B0CE] hover:text-[#E879F9]'
                    }`}
                  >
                    <Volume2 className="w-3 h-3" />
                    {isSpeakingThis ? 'Speaking' : 'Speak'}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* One-Click Helpful Starter Suggestions */}
        {messages.length <= 2 && !busy && (
          <div className="pt-1 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#9B95B3]">
              [ Quick Prompts ]
            </div>
            <div className="flex flex-col gap-1.5">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void onSendMessage(prompt)}
                  className="text-left px-3 py-2 rounded-lg bg-[#060609]/80 hover:bg-[#1B1329] border border-[rgba(217,70,239,0.18)] hover:border-[#E879F9] text-[11px] text-[#E4DFF2] transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {busy && (
          <div className="font-mono text-[11px] tracking-[0.12em] uppercase text-[#E879F9]">
            [ EON PROCESSING... ]
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[rgba(217,70,239,0.2)] bg-[#0B0B11] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={toggleRecording}
          disabled={transcribing}
          title={recording ? 'Stop voice dictation' : 'Dictate your message by voice'}
          aria-label={recording ? 'Stop voice dictation' : 'Dictate message'}
          className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
            recording
              ? 'bg-[#F43F5E] border-[#F43F5E] text-white'
              : 'bg-[#060609] border-[rgba(217,70,239,0.28)] text-[#E879F9] hover:border-[#E879F9]'
          }`}
        >
          {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            transcribing
              ? 'Transcribing speech...'
              : 'Ask EON or log a task to Sheets...'
          }
          className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          title="Send message"
          aria-label="Send message"
          className="h-9 px-3.5 rounded-lg uai-btn-primary disabled:opacity-45 text-xs font-semibold flex items-center justify-center shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
