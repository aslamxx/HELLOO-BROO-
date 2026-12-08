import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Maximize2,
  MessageSquare,
  Mic,
  Plus,
  Search,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatThread } from '../types/eon';
import { HelloEonMark } from './HelloEonLogo';

interface ChatOnlyOverlayWindowProps {
  open: boolean;
  messages: ChatMessage[];
  threads: ChatThread[];
  activeThreadId: string | null;
  busy: boolean;
  speakingMessageId: string | null;
  liveUserBuffer?: string;
  liveAgentBuffer?: string;
  isVoiceLive: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onSpeakMessage: (id: string, text: string) => void;
  onSelectThread: (threadId: string) => void;
  onNewThread: () => void;
  onOpenFullChatStudio: () => void;
  onClose: () => void;
}

export const ChatOnlyOverlayWindow: React.FC<ChatOnlyOverlayWindowProps> = ({
  open,
  messages,
  threads,
  activeThreadId,
  busy,
  speakingMessageId,
  liveUserBuffer = '',
  liveAgentBuffer = '',
  isVoiceLive,
  onSendMessage,
  onSpeakMessage,
  onSelectThread,
  onNewThread,
  onOpenFullChatStudio,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, messages.length, liveUserBuffer, liveAgentBuffer]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || busy) return;
    setDraft('');
    await onSendMessage(cleaned);
    inputRef.current?.focus();
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // Clipboard blocked in iframe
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
    <AnimatePresence>
      {open && (
        <motion.div
          key="chat-only-overlay-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#08080A]/82 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="EON Full Conversation History"
        >
          <motion.section
            key="chat-only-overlay-window"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl h-[84dvh] max-h-[820px] rounded-3xl eon-smoked-surface flex flex-col overflow-hidden"
          >
            {/* Smoked-Glass Header */}
            <header className="px-4 sm:px-6 py-3 sm:py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <HelloEonMark size={34} animated={false} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-base sm:text-lg font-semibold text-[#F4F4F6] truncate">
                      Conversation Archive
                    </h2>
                    {isVoiceLive && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#C084FC]">
                        <Mic className="w-3 h-3" />
                        Live Recording
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#71717A] truncate">
                    Complete saved voice &amp; text dialogue history ·{' '}
                    <span className="font-mono tabular-nums text-[#C084FC]">
                      {messages.length}
                    </span>{' '}
                    {messages.length === 1 ? 'entry' : 'entries'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {threads.length > 0 && (
                  <select
                    aria-label="Select conversation thread"
                    value={activeThreadId ?? ''}
                    onChange={(e) => {
                      if (e.target.value) onSelectThread(e.target.value);
                    }}
                    className="h-9 max-w-[160px] sm:max-w-[200px] px-2.5 rounded-xl bg-[#08080A] border border-white/[0.08] text-xs text-[#F4F4F6] focus:outline-none focus:border-[#A855F7]/60"
                  >
                    {!activeThreadId && <option value="">Current Session</option>}
                    {threads.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.messageCount})
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={onNewThread}
                  title="Start a fresh conversation thread"
                  className="h-9 px-2.5 sm:px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-[#A855F7]/50 text-xs font-medium text-[#E4E4E7] hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C084FC]" />
                  <span className="hidden sm:inline">New</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullChatStudio();
                  }}
                  title="Open full Chat Studio"
                  className="h-9 px-2.5 sm:px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-[#A855F7]/50 text-xs font-medium text-[#E4E4E7] hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#C084FC]" />
                  <span className="hidden sm:inline">Studio</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close conversation overlay"
                  className="h-9 w-9 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:border-white/[0.2] text-[#A1A1AA] hover:text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Search Filter Bar */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#0B0C0E]/85 flex items-center gap-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved voice transcripts and chat messages..."
                className="flex-1 bg-transparent text-xs sm:text-sm text-[#F4F4F6] placeholder:text-[#71717A] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[11px] font-medium text-[#A1A1AA] hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Saved Dialogue Feed */}
            <div className="flex-1 min-h-0 tab-scroll-container px-4 sm:px-6 py-5 space-y-3.5">
              {filteredMessages.length === 0 && !liveUserBuffer && !liveAgentBuffer ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2.5">
                  <MessageSquare className="w-8 h-8 text-[#A855F7]/65" />
                  <p className="text-sm font-medium text-[#F4F4F6]">
                    {searchQuery ? 'No matching messages found' : 'No saved messages yet'}
                  </p>
                  <p className="text-xs text-[#71717A] max-w-sm">
                    {searchQuery
                      ? 'Try another keyword or clear your search filter.'
                      : 'Speak with EON in Live Voice mode or type below — every turn saves automatically.'}
                  </p>
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isSpeaking = speakingMessageId === msg.id;
                  const isCopied = copiedId === msg.id;
                  const isVoiceLogged = msg.id.startsWith('voice-');

                  return (
                    <div
                      key={msg.id}
                      className={`tab-scroll-item flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 space-y-1.5 border ${
                          isUser
                            ? 'bg-[#A855F7]/[0.14] border-[#A855F7]/35 text-[#F4F4F6]'
                            : 'bg-[#121216]/90 border-white/[0.08] text-[#F4F4F6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 text-[10px] font-mono uppercase tracking-[0.14em]">
                          <span className={isUser ? 'text-[#D4D4D8]' : 'text-[#C084FC]'}>
                            {isUser ? 'You' : 'EON'}
                            {isVoiceLogged ? ' · Voice' : ''}
                          </span>
                          <span className="text-[#71717A] tabular-nums">
                            {formatTime(msg.timestamp)}
                          </span>
                        </div>

                        <p className="text-[13.5px] sm:text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#9B95B3] hover:text-[#FFF5FC] transition-colors"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3 h-3 text-[#67E8F9]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>

                          {!isUser && (
                            <button
                              type="button"
                              onClick={() => onSpeakMessage(msg.id, msg.text)}
                              className={`inline-flex items-center gap-1 text-[11px] transition-colors ${
                                isSpeaking
                                  ? 'text-[#E879F9]'
                                  : 'text-[#9B95B3] hover:text-[#E879F9]'
                              }`}
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{isSpeaking ? 'Speaking' : 'Listen'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live In-Progress Voice Turn Preview (before final turn commit) */}
              {liveUserBuffer.trim() && (
                <div className="tab-scroll-item flex flex-col items-end">
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 border border-white/[0.14] bg-[#121216] text-[#F4F4F6] space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A1A1AA]">
                      You · Speaking Now
                    </div>
                    <p className="text-[13.5px] sm:text-[14.5px] leading-relaxed whitespace-pre-wrap">
                      {liveUserBuffer.trim()}
                    </p>
                  </div>
                </div>
              )}

              {liveAgentBuffer.trim() && (
                <div className="tab-scroll-item flex flex-col items-start">
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 border border-[#A855F7]/40 bg-[#A855F7]/[0.12] text-[#F4F4F6] space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C084FC]">
                      EON · Responding Now
                    </div>
                    <p className="text-[13.5px] sm:text-[14.5px] leading-relaxed whitespace-pre-wrap">
                      {liveAgentBuffer.trim()}
                    </p>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Smoked-Glass Composer */}
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="p-3.5 sm:p-4 border-t border-white/[0.06] bg-[#0B0C0E]/85 flex items-center gap-2.5 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Continue the conversation with EON..."
                disabled={busy}
                className="flex-1 min-w-0 h-11 px-4 rounded-xl uai-watercolor-input text-sm text-[#F4F4F6] placeholder:text-[#71717A]"
              />
              <button
                type="submit"
                disabled={busy || !draft.trim()}
                className="h-11 px-4 sm:px-5 rounded-xl uai-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-45 disabled:pointer-events-none shrink-0"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{busy ? 'Sending' : 'Send'}</span>
              </button>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
