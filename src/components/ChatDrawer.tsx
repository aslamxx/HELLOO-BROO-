import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Check,
  Copy,
  Mail,
  Mic,
  Send,
  Sparkles,
  Square,
  Table2,
  Volume2,
  Wand2,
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
  onOpenGmail?: () => void;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  'Log a daily task to my Google Sheet: Finish client proposal (High priority)',
  'Pulse format this: hey i just got out of the call we need to send the slides to alex by 4pm also dont forget to confirm mondays meeting',
  'Organize my top 3 priorities for today',
];

const PULSE_FORMAT_SAMPLE =
  'hey i just got out of the meeting we need to send the report to sarah by 5pm also dont forget to book the flight for monday morning i think we should double check the budget first';

export const PULSE_FORMAT_STATUS_NOTE =
  'One-tap cleanup for fast mobile typing — fixes commas, run-ons, and capitalization without changing words. Requires active AI connection.';

const MODE_LABELS: Record<ChatMode, string> = {
  companion: 'Balanced',
  fast: 'Quick',
  think: 'Deep Solve',
  pulse_format: 'Pulse Format',
};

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
  onOpenGmail,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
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
  }, [messages, open, mode]);

  if (!open) return null;

  const isPulseMode = mode === 'pulse_format';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      // Clipboard may be blocked in restricted iframe contexts
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <section className="absolute inset-0 z-20 bg-[#060609] overflow-hidden flex flex-col uai-page-enter">
      {/* Animated Pink-Orchid Atmospheric Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-24 left-1/4 h-[440px] w-[440px] rounded-full uai-orb-float"
          style={{
            background:
              'radial-gradient(circle, rgba(236, 72, 153, 0.22) 0%, rgba(168, 85, 247, 0.08) 48%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-28 right-1/5 h-[480px] w-[480px] rounded-full uai-orb-float-delayed"
          style={{
            background:
              'radial-gradient(circle, rgba(217, 70, 239, 0.2) 0%, rgba(76, 29, 149, 0.08) 50%, transparent 74%)',
          }}
        />
        <div className="absolute inset-0 uai-grid-overlay opacity-70" />
      </div>

      {/* Full-Viewport Two-Column Editorial Studio */}
      <div className="relative z-10 flex-1 min-h-0 max-w-7xl w-full mx-auto px-4 sm:px-8 py-5 flex flex-col gap-4">
        {/* Top Page Banner */}
        <div className="rounded-2xl uai-panel-strong px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 opacity-25 hidden lg:block"
          >
            <svg width="116" height="116" viewBox="0 0 116 116" fill="none">
              <g className="uai-orbit-spin" style={{ transformOrigin: '58px 58px' }}>
                <circle cx="58" cy="58" r="46" stroke="#F472B6" strokeWidth="1" strokeDasharray="10 8" />
                <circle cx="104" cy="58" r="3" fill="#F472B6" />
              </g>
              <g className="uai-orbit-spin-reverse" style={{ transformOrigin: '58px 58px' }}>
                <ellipse cx="58" cy="58" rx="38" ry="18" stroke="#E879F9" strokeWidth="1" strokeDasharray="16 10" />
              </g>
            </svg>
          </div>

          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to 3D Assistant Stage"
              title="Back to 3D Stage"
              className="h-10 w-10 rounded-xl bg-[#0B0912] border border-[rgba(244,114,182,0.3)] text-[#F8E7FA] hover:border-[#F472B6] hover:text-[#F472B6] flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#F472B6] tracking-[0.16em] uppercase">
                <span>{isPulseMode ? 'Pulse Format Studio' : 'Live Dialogue Studio'}</span>
                <span className="text-[#9B95B3]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#C7C3D8]">EON Intelligence</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#FFF5FC] tracking-tight truncate">
                {isPulseMode ? 'Instant Text Polish' : 'Conversational Intelligence'}
              </h1>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-2 shrink-0">
            {onOpenGmail && (
              <button
                type="button"
                onClick={onOpenGmail}
                className="h-9 px-3 rounded-lg bg-[#0B0912] border border-[rgba(244,114,182,0.28)] text-xs font-medium text-[#F5F3FF] hover:border-[#F472B6] hover:text-[#F9A8D4] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5 text-[#F472B6]" />
                <span>Gmail</span>
              </button>
            )}
            {onOpenSheets && (
              <button
                type="button"
                onClick={onOpenSheets}
                className="h-9 px-3 rounded-lg bg-[#0B0912] border border-[rgba(244,114,182,0.28)] text-xs font-medium text-[#F5F3FF] hover:border-[#F472B6] hover:text-[#F9A8D4] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Table2 className="w-3.5 h-3.5 text-[#F472B6]" />
                <span>Sheets</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Workspace Split */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Rail: Mode Controls, Pulse Format & Prompts */}
          <aside className="lg:col-span-4 rounded-2xl uai-panel-strong p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto custom-scroll">
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F472B6]">
                Response Mode
              </div>
              <div className="grid grid-cols-2 gap-1.5 bg-[#08070F] p-1.5 rounded-xl border border-white/8">
                <button
                  type="button"
                  onClick={() => onModeChange('companion')}
                  className={`py-2 px-2.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    mode === 'companion'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/28 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#C7C3D8] hover:text-[#F9A8D4] border border-transparent'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Balanced</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('fast')}
                  className={`py-2 px-2.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    mode === 'fast'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/28 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#C7C3D8] hover:text-[#F9A8D4] border border-transparent'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>Quick</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('think')}
                  className={`py-2 px-2.5 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    mode === 'think'
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/28 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#C7C3D8] hover:text-[#F9A8D4] border border-transparent'
                  }`}
                >
                  <Brain className="w-3.5 h-3.5 shrink-0" />
                  <span>Deep Solve</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('pulse_format')}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    mode === 'pulse_format'
                      ? 'uai-btn-primary'
                      : 'text-[#F472B6] hover:text-[#FFF5FC] border border-transparent hover:border-[#F472B6]/35'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Pulse Format</span>
                </button>
              </div>
            </div>

            {/* Dedicated Pulse Format Card */}
            <div className="rounded-xl border border-[rgba(244,114,182,0.28)] bg-[#140D20]/90 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#F472B6]">
                  Pulse Format Power
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onModeChange('pulse_format');
                    void onSendMessage(PULSE_FORMAT_SAMPLE);
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#060609]/90 border border-[rgba(244,114,182,0.34)] hover:border-[#F472B6] text-[11px] font-medium text-[#F5F3FF] hover:text-[#F9A8D4] transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  Try Sample
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#D8D2EC]">
                {PULSE_FORMAT_STATUS_NOTE}
              </p>
            </div>

            {/* Starter Prompts */}
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9B95B3]">
                Quick Prompts
              </div>
              <div className="flex flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={busy}
                    onClick={() => void onSendMessage(prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl bg-[#0A0912] hover:bg-[#1B112B] border border-[rgba(244,114,182,0.18)] hover:border-[#F472B6] text-xs leading-relaxed text-[#E4DFF2] transition-colors disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Right Stage: Full Editorial Conversation Thread + Composer */}
          <div className="lg:col-span-8 rounded-2xl uai-panel-strong flex flex-col min-h-0 overflow-hidden">
            <div ref={scrollRef} className="flex-1 overflow-y-auto custom-scroll px-5 sm:px-7 py-5 space-y-5">
              {messages.map((msg) => {
                const isSpeakingThis = speakingMessageId === msg.id;
                const isUser = msg.role === 'user';
                const pf = msg.pulseFormat;
                const displayCopyText = pf ? pf.formattedText : msg.text;
                const timeLabel = formatTime(msg.timestamp);

                return (
                  <article
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    {/* Clean Unboxed Speaker & Telemetry Line */}
                    <div
                      className={`mb-1.5 flex items-center gap-2 text-[11px] font-mono tabular-nums ${
                        isUser ? 'justify-end text-[#B8B0CE]' : 'justify-start text-[#9B95B3]'
                      }`}
                    >
                      <span
                        className={
                          isUser
                            ? 'font-medium text-[#D8D2EC]'
                            : 'font-semibold tracking-[0.08em] text-[#F472B6]'
                        }
                      >
                        {isUser ? 'You' : 'EON'}
                      </span>
                      {!isUser && msg.mode !== 'companion' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C7C3D8]">{MODE_LABELS[msg.mode]}</span>
                        </>
                      )}
                      {timeLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{timeLabel}</span>
                        </>
                      )}
                      {msg.latencyMs && !isUser && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{msg.latencyMs}ms</span>
                        </>
                      )}
                    </div>

                    {/* High-Craft Message Surface */}
                    <div
                      className={`rounded-2xl px-4 sm:px-5 py-3.5 text-[14px] leading-[1.7] tracking-[0.01em] ${
                        isUser
                          ? 'max-w-[85%] bg-gradient-to-br from-[#351447] to-[#201133] border border-[rgba(244,114,182,0.36)] text-[#FFF5FC]'
                          : pf
                            ? 'w-full bg-[#120E1D] border border-[rgba(244,114,182,0.36)] text-[#F5F3FF]'
                            : 'w-full bg-[#12111C] border border-white/10 text-[#F5F3FF]'
                      }`}
                    >
                      {pf ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[rgba(244,114,182,0.18)]">
                            <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-[#F472B6]">
                              <Wand2 className="w-3.5 h-3.5" />
                              <span>Pulse Format</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopyText(msg.id, pf.formattedText)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#060609]/85 border border-[rgba(244,114,182,0.3)] hover:border-[#F472B6] text-[11px] font-medium text-[#F5F3FF] hover:text-[#F9A8D4] transition-colors whitespace-nowrap"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-[#10B981]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy Clean</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            <div className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#9B95B3]">
                              Highlighted Fixes
                            </div>
                            <div className="rounded-xl bg-[#07070D] border border-white/8 px-3.5 py-2.5 text-[14px] leading-[1.75] text-[#E4DFF2]">
                              {pf.segments.map((seg, idx) => {
                                const sep = idx === 0 ? '' : ' ';
                                if (seg.kind === 'unchanged') {
                                  return (
                                    <React.Fragment key={idx}>
                                      {sep}
                                      <span>{seg.text}</span>
                                    </React.Fragment>
                                  );
                                }
                                const highlightClass =
                                  seg.kind === 'both'
                                    ? 'bg-gradient-to-r from-[#EC4899]/35 to-[#22D3EE]/30 text-[#FFFFFF] border-b border-[#F472B6] px-0.5 rounded-[3px]'
                                    : seg.kind === 'capitalization'
                                      ? 'bg-[#EC4899]/30 text-[#FCE7F3] border-b border-[#F472B6] px-0.5 rounded-[3px]'
                                      : 'bg-[#22D3EE]/22 text-[#A5F3FC] border-b border-[#22D3EE] px-0.5 rounded-[3px]';
                                return (
                                  <React.Fragment key={idx}>
                                    {sep}
                                    <span
                                      className={highlightClass}
                                      title={`Original: "${seg.original}" → Fixed: "${seg.text}"`}
                                    >
                                      {seg.text}
                                    </span>
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                            <div className="flex items-center gap-3 text-[#B8B0CE]">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-[2px] bg-[#F472B6]" />
                                Caps {pf.stats.capitalizationFixes}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-[2px] bg-[#22D3EE]" />
                                Punct {pf.stats.punctuationFixes}
                              </span>
                            </div>
                            <span className="text-[#10B981]">
                              {pf.stats.wordCount} words · 0 altered
                            </span>
                          </div>

                          <div className="space-y-1 pt-2 border-t border-white/8">
                            <div className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#9B95B3]">
                              Clean Output
                            </div>
                            <div className="text-[14.5px] leading-[1.7] text-[#FFFFFF] select-all whitespace-pre-wrap font-normal">
                              {pf.formattedText}
                            </div>
                          </div>

                          <div className="text-xs text-[#C7C3D8] leading-snug">{pf.summary}</div>
                        </div>
                      ) : (
                        <div className="whitespace-pre-wrap">{msg.text}</div>
                      )}

                      {msg.actions && msg.actions.length > 0 && !pf && (
                        <div className="mt-3 pt-2.5 border-t border-[rgba(244,114,182,0.16)] space-y-1">
                          {msg.actions.map((act, idx) => (
                            <div key={idx} className="text-xs text-[#F472B6] font-medium">
                              {act.summary}
                            </div>
                          ))}
                        </div>
                      )}

                      {!isUser && (
                        <div className="mt-3 pt-2 border-t border-white/6 flex items-center gap-4 text-[11px] font-medium text-[#9B95B3]">
                          <button
                            type="button"
                            onClick={() => onSpeakMessage(msg.id, displayCopyText)}
                            disabled={isSpeakingThis}
                            className={`inline-flex items-center gap-1.5 transition-colors ${
                              isSpeakingThis ? 'text-[#F472B6]' : 'hover:text-[#F472B6]'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{isSpeakingThis ? 'Speaking' : 'Listen'}</span>
                          </button>
                          {!pf && (
                            <button
                              type="button"
                              onClick={() => void handleCopyText(msg.id, displayCopyText)}
                              className="inline-flex items-center gap-1.5 hover:text-[#FFF5FC] transition-colors"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#10B981]" />
                                  <span className="text-[#10B981]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}

              {busy && (
                <div className="flex items-center gap-3 py-1">
                  <div className="flex items-end gap-1 h-4">
                    {[0, 1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className="w-1 h-full rounded-full bg-gradient-to-t from-[#A855F7] to-[#F472B6] uai-eq-bar"
                        style={{ animationDelay: `${bar * 140}ms` }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-xs tracking-[0.14em] uppercase text-[#F472B6]">
                    {isPulseMode ? 'Polishing text...' : 'EON is composing...'}
                  </span>
                </div>
              )}
            </div>

            {/* Elevated Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-4 border-t border-[rgba(244,114,182,0.2)] bg-[#0A0912] flex items-center gap-2.5"
            >
              <button
                type="button"
                onClick={toggleRecording}
                disabled={transcribing}
                title={recording ? 'Stop voice dictation' : 'Dictate your message by voice'}
                aria-label={recording ? 'Stop voice dictation' : 'Dictate message'}
                className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                  recording
                    ? 'bg-[#F43F5E] border-[#F43F5E] text-white'
                    : 'bg-[#060609] border-[rgba(244,114,182,0.3)] text-[#F472B6] hover:border-[#F472B6]'
                }`}
              >
                {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  transcribing
                    ? 'Transcribing speech...'
                    : isPulseMode
                      ? 'Paste or speed-type messy text to polish...'
                      : 'Message EON, draft a Gmail reply, Pulse Format text, or log a task...'
                }
                className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#060609] border border-[rgba(244,114,182,0.24)] text-sm text-[#FFF5FC] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#F472B6]"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                title={isPulseMode ? 'Pulse Format text' : 'Send message'}
                aria-label={isPulseMode ? 'Pulse Format text' : 'Send message'}
                className="h-11 px-5 rounded-xl uai-btn-primary disabled:opacity-45 text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                {isPulseMode ? (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>Polish</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
