import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Mic,
  Pencil,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatMode, ChatThread } from '../types/eon';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';

interface ChatDrawerProps {
  open: boolean;
  messages: ChatMessage[];
  threads: ChatThread[];
  activeThreadId: string | null;
  threadsLoading: boolean;
  messagesLoading: boolean;
  syncState: 'synced' | 'unverified' | 'guest';
  mode: ChatMode;
  busy: boolean;
  speakingMessageId: string | null;
  onModeChange: (mode: ChatMode) => void;
  onSendMessage: (text: string) => Promise<void>;
  onSpeakMessage: (messageId: string, text: string) => void;
  onNewThread: () => void;
  onSelectThread: (threadId: string) => void;
  onRenameThread: (threadId: string, nextTitle: string) => Promise<void>;
  onDeleteThread: (threadId: string) => Promise<void>;
  onRequestSignIn: () => void;
  onRequestVerifyRefresh: () => void;
  onOpenSheets?: () => void;
  onOpenGmail?: () => void;
  onClose: () => void;
}

export const PULSE_FORMAT_STATUS_NOTE =
  'Fixes punctuation and capitalization without changing words.';

const MODES: Array<{ id: ChatMode; label: string }> = [
  { id: 'companion', label: 'Balanced' },
  { id: 'fast', label: 'Quick' },
  { id: 'think', label: 'Deep' },
  { id: 'pulse_format', label: 'Polish' },
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  messages,
  threads,
  activeThreadId,
  messagesLoading,
  syncState,
  mode,
  busy,
  speakingMessageId,
  onModeChange,
  onSendMessage,
  onSpeakMessage,
  onNewThread,
  onSelectThread,
  onRenameThread,
  onDeleteThread,
  onRequestSignIn,
  onRequestVerifyRefresh,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const { recording, transcribing, toggleRecording } = useVoiceRecorder({
    onTranscript: (transcript) => {
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    },
  });

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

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
      }, 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const commitRename = async (threadId: string) => {
    const cleaned = renameDraft.trim();
    setRenamingThreadId(null);
    if (!cleaned) return;
    await onRenameThread(threadId, cleaned);
  };

  return (
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 min-h-0 max-w-3xl w-full mx-auto px-4 sm:px-6 pt-[78px] pb-5 flex flex-col gap-4">
        {/* Element 1: Minimal Thread & Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="relative flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="h-9 px-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-2 max-w-[210px] sm:max-w-[260px] transition-colors"
            >
              <span className="truncate">{activeThread?.title || 'New Conversation'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setHistoryOpen(false);
                onNewThread();
              }}
              disabled={busy}
              aria-label="New conversation"
              title="New Chat"
              className="h-9 w-9 rounded-xl bg-[#A855F7]/18 border border-[#A855F7]/40 hover:bg-[#A855F7]/26 text-[#F4F4F6] inline-flex items-center justify-center transition-colors shrink-0 disabled:opacity-45"
            >
              <Plus className="w-4 h-4 text-[#C084FC]" />
            </button>

            {historyOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setHistoryOpen(false)}
                  className="fixed inset-0 z-20"
                />
                <div className="absolute left-0 top-11 z-30 w-72 rounded-2xl eon-smoked-surface p-2 space-y-1 max-h-72 overflow-y-auto">
                  {syncState !== 'synced' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryOpen(false);
                        if (syncState === 'unverified') onRequestVerifyRefresh();
                        else onRequestSignIn();
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-[#C084FC] hover:text-[#F4F4F6] rounded-xl hover:bg-white/[0.04]"
                    >
                      {syncState === 'unverified' ? 'Verify email to sync chats' : 'Sign in to sync chats'}
                    </button>
                  ) : threads.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-[#71717A]">No saved threads yet.</div>
                  ) : (
                    threads.map((thread) => {
                      const isActive = thread.id === activeThreadId;
                      const isRenaming = renamingThreadId === thread.id;
                      return (
                        <div
                          key={thread.id}
                          className={`group rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 ${
                            isActive ? 'bg-[#A855F7]/18 text-[#F4F4F6]' : 'hover:bg-white/[0.04] text-[#D4D4D8]'
                          }`}
                        >
                          {isRenaming ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void commitRename(thread.id);
                              }}
                              className="flex-1 flex items-center gap-1"
                            >
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                autoFocus
                                className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-[#08080A] border border-[#A855F7]/50 text-xs text-[#F4F4F6] focus:outline-none"
                              />
                              <button
                                type="submit"
                                aria-label="Save title"
                                className="h-7 w-7 rounded-lg text-[#C084FC] flex items-center justify-center"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingThreadId(null)}
                                aria-label="Cancel"
                                className="h-7 w-7 rounded-lg text-[#71717A] flex items-center justify-center"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectThread(thread.id);
                                  setHistoryOpen(false);
                                }}
                                className="flex-1 min-w-0 text-left text-xs font-medium truncate py-1"
                              >
                                {thread.title}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingThreadId(thread.id);
                                  setRenameDraft(thread.title);
                                }}
                                aria-label="Rename"
                                className="h-6 w-6 rounded-md text-[#71717A] hover:text-[#F4F4F6] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void onDeleteThread(thread.id)}
                                aria-label="Delete"
                                className="h-6 w-6 rounded-md text-[#71717A] hover:text-[#FDA4AF] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-white/[0.08]">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onModeChange(m.id)}
                  className={`h-7 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Element 2: Generous Scrollable Dialogue Stream */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 tab-scroll-container rounded-2xl eon-smoked-surface px-5 sm:px-7 py-6 space-y-6"
        >
          {messagesLoading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl bg-white/[0.03] border border-white/[0.06] animate-pulse ${
                    idx % 2 === 0 ? 'h-14 w-2/3 ml-auto' : 'h-20 w-5/6'
                  }`}
                />
              ))}
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSpeakingThis = speakingMessageId === msg.id;
              const pf = msg.pulseFormat;
              const copyPayload = pf ? pf.formattedText : msg.text;

              return (
                <article
                  key={msg.id}
                  className={`tab-scroll-item flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`rounded-2xl px-4 sm:px-5 py-3.5 text-[14.5px] leading-[1.7] ${
                      isUser
                        ? 'max-w-[82%] bg-[#A855F7]/[0.15] border border-[#A855F7]/35 text-[#F4F4F6]'
                        : 'w-full bg-[#0B0C0E]/90 border border-white/[0.08] text-[#F4F4F6]'
                    }`}
                  >
                    {pf ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                          <span className="text-xs font-medium text-[#C084FC] inline-flex items-center gap-1.5">
                            <Wand2 className="w-3.5 h-3.5" />
                            Polished Text
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(msg.id, pf.formattedText)}
                            className="text-xs text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center gap-1"
                          >
                            {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <div className="text-[14.5px] leading-[1.7] text-[#F4F4F6] select-all whitespace-pre-wrap">
                          {pf.formattedText}
                        </div>
                      </div>
                    ) : (
                      <div className="whitespace-pre-wrap">{msg.text}</div>
                    )}

                    {msg.actions && msg.actions.length > 0 && !pf && (
                      <div className="mt-3 pt-2.5 border-t border-white/[0.08] space-y-1">
                        {msg.actions.map((act, idx) => (
                          <div key={idx} className="text-xs text-[#C084FC]">
                            {act.summary}
                          </div>
                        ))}
                      </div>
                    )}

                    {!isUser && !pf && (
                      <div className="mt-3 pt-2 border-t border-white/[0.06] flex items-center gap-4 text-[11px] text-[#71717A]">
                        <button
                          type="button"
                          onClick={() => onSpeakMessage(msg.id, copyPayload)}
                          disabled={isSpeakingThis}
                          className={`inline-flex items-center gap-1.5 transition-colors ${
                            isSpeakingThis ? 'text-[#C084FC]' : 'hover:text-[#F4F4F6]'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>{isSpeakingThis ? 'Speaking' : 'Listen'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(msg.id, copyPayload)}
                          className="inline-flex items-center gap-1.5 hover:text-[#F4F4F6] transition-colors"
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
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}

          {busy && (
            <div className="flex items-center gap-2.5 py-1 text-xs text-[#C084FC]">
              <span className="h-2 w-2 rounded-full bg-[#A855F7] animate-pulse" />
              <span>{isPulseMode ? 'Polishing...' : 'Thinking...'}</span>
            </div>
          )}
        </div>

        {/* Element 3: Clean Message Composer */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl eon-smoked-surface p-2.5 flex items-center gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={toggleRecording}
            disabled={transcribing}
            aria-label={recording ? 'Stop dictation' : 'Dictate message'}
            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              recording
                ? 'bg-[#A855F7] text-[#F4F4F6]'
                : 'bg-white/[0.04] border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6]'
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
                ? 'Transcribing...'
                : isPulseMode
                  ? 'Paste text to polish...'
                  : 'Ask AEON anything...'
            }
            className="flex-1 min-w-0 h-10 px-3 bg-transparent text-sm text-[#F4F4F6] placeholder-[#71717A] focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={isPulseMode ? 'Polish text' : 'Send message'}
            className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-40 text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5 shrink-0 transition-colors whitespace-nowrap"
          >
            {isPulseMode ? <Wand2 className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
            <span>{isPulseMode ? 'Polish' : 'Send'}</span>
          </button>
        </form>
      </div>
    </section>
  );
};
