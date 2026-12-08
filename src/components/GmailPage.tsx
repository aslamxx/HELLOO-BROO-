import React, { useMemo, useState } from 'react';
import {
  Archive,
  Inbox,
  LogOut,
  Mail,
  MailOpen,
  PenSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { GmailMessageItem, PendingWorkspaceMutation } from '../types/eon';

export type GmailFolderId = 'inbox' | 'unread' | 'starred' | 'sent';

interface GmailPageProps {
  user: User | null;
  googleConnected: boolean;
  authLoading: boolean;
  syncing: boolean;
  error: string | null;
  messages: GmailMessageItem[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefresh: (query?: string) => Promise<void>;
  onStageMutation: (mutation: Omit<PendingWorkspaceMutation, 'id'>) => void;
  onAskEonAboutEmail: (prompt: string) => void;
  onBackToStage: () => void;
}

function formatSenderName(raw: string): string {
  const match = raw.match(/^([^<]+)</);
  if (match && match[1].trim()) {
    return match[1].trim().replace(/^["']|["']$/g, '');
  }
  return raw.replace(/[<>]/g, '').trim() || 'Unknown';
}

function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return match ? match[1].trim() : raw.trim();
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export const GmailPage: React.FC<GmailPageProps> = ({
  user,
  googleConnected,
  authLoading,
  syncing,
  error,
  messages,
  onSignIn,
  onSignOut,
  onRefresh,
  onStageMutation,
  onAskEonAboutEmail,
}) => {
  const [folder, setFolder] = useState<GmailFolderId>('inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id ?? null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [replyThreadId, setReplyThreadId] = useState<string | undefined>(undefined);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (folder === 'unread' && !msg.isUnread) return false;
      if (folder === 'starred' && !msg.isStarred) return false;
      if (folder === 'sent' && !msg.labelIds.includes('SENT')) return false;
      if (!q) return true;
      return (
        msg.subject.toLowerCase().includes(q) ||
        msg.from.toLowerCase().includes(q) ||
        msg.snippet.toLowerCase().includes(q) ||
        msg.bodyText.toLowerCase().includes(q)
      );
    });
  }, [messages, folder, searchQuery]);

  const selectedMessage = useMemo(() => {
    if (!filteredMessages.length) return null;
    return filteredMessages.find((m) => m.id === selectedId) || filteredMessages[0];
  }, [filteredMessages, selectedId]);

  const handleFolderChange = (nextFolder: GmailFolderId) => {
    setFolder(nextFolder);
    if (googleConnected) {
      const qMap: Record<GmailFolderId, string> = {
        inbox: 'in:inbox',
        unread: 'is:unread',
        starred: 'is:starred',
        sent: 'in:sent',
      };
      void onRefresh(qMap[nextFolder]);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (googleConnected) {
      void onRefresh(searchQuery.trim() || 'in:inbox');
    }
  };

  const openComposeNew = () => {
    setReplyThreadId(undefined);
    setComposeTo('');
    setComposeSubject('');
    setComposeBody('');
    setComposeOpen(true);
  };

  const openReply = (msg: GmailMessageItem) => {
    setReplyThreadId(msg.threadId);
    setComposeTo(extractEmailAddress(msg.from));
    setComposeSubject(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
    setComposeBody('');
    setComposeOpen(true);
  };

  const handleStageSend = (e: React.FormEvent) => {
    e.preventDefault();
    const to = composeTo.trim();
    const subject = composeSubject.trim();
    const body = composeBody.trim();
    if (!to || !subject || !body) return;

    onStageMutation({
      type: 'gmail_send',
      title: googleConnected ? 'Send Gmail Message?' : 'Save Preview Email?',
      targetName: `${subject} → ${to}`,
      description: googleConnected
        ? `Send from ${user?.email || 'Gmail'} to ${to}:\n\n${body.slice(0, 220)}${body.length > 220 ? '…' : ''}`
        : `Save locally. Connect Google to send real emails.`,
      requiresGoogleAuth: googleConnected,
      payload: { to, subject, body, threadId: replyThreadId },
    });
    setComposeOpen(false);
    setComposeTo('');
    setComposeSubject('');
    setComposeBody('');
    setReplyThreadId(undefined);
  };

  const handleToggleRead = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_toggle_read',
      title: msg.isUnread ? 'Mark as Read?' : 'Mark as Unread?',
      targetName: msg.subject,
      description: msg.isUnread ? `Mark "${msg.subject}" as read.` : `Mark "${msg.subject}" as unread.`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: { messageId: msg.id, markAsRead: msg.isUnread, source: msg.source },
    });
  };

  const handleToggleStar = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_toggle_star',
      title: msg.isStarred ? 'Remove Star?' : 'Star Email?',
      targetName: msg.subject,
      description: msg.isStarred ? `Remove star from "${msg.subject}".` : `Star "${msg.subject}".`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: { messageId: msg.id, star: !msg.isStarred, source: msg.source },
    });
  };

  const handleArchive = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_archive',
      title: 'Archive Email?',
      targetName: msg.subject,
      description: `Archive "${msg.subject}".`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: { messageId: msg.id, source: msg.source },
    });
  };

  const handleTrash = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_trash',
      title: 'Move to Trash?',
      targetName: msg.subject,
      description: `Move "${msg.subject}" to Trash.`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: { messageId: msg.id, source: msg.source },
    });
  };

  return (
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-[78px] pb-5 flex flex-col gap-4">
        {/* Element 1: Unified Toolbar (Folders + Search + Actions) */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-white/[0.08]">
            {(
              [
                { id: 'inbox', label: 'Inbox', icon: Inbox },
                { id: 'unread', label: 'Unread', icon: Mail },
                { id: 'starred', label: 'Starred', icon: Star },
                { id: 'sent', label: 'Sent', icon: Send },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = folder === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleFolderChange(id)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[160px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mail..."
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder-[#71717A] focus:border-[#A855F7]/60 focus:outline-none"
              />
            </form>

            {!googleConnected ? (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
              >
                {authLoading ? 'Connecting...' : 'Connect Gmail'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void onRefresh(searchQuery.trim() || 'in:inbox')}
                  disabled={syncing}
                  aria-label="Refresh inbox"
                  title="Refresh"
                  className="h-9 w-9 rounded-xl bg-[#0B0C0E] border border-white/[0.08] hover:border-[#A855F7]/50 text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center justify-center transition-colors shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Disconnect Gmail"
                  title="Sign out"
                  className="h-9 w-9 rounded-xl bg-[#0B0C0E] border border-white/[0.08] hover:border-[#F43F5E]/40 text-[#71717A] hover:text-[#FDA4AF] flex items-center justify-center transition-colors shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={openComposeNew}
              className="h-9 px-3.5 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <PenSquare className="w-3.5 h-3.5" />
              Compose
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#F43F5E]/12 border border-[#F43F5E]/35 px-4 py-2 text-xs text-[#FDA4AF] shrink-0">
            {error}
          </div>
        )}

        {/* Elements 2 & 3: Message List + Reader/Composer */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl eon-smoked-surface flex flex-col min-h-[240px] max-h-[40dvh] lg:max-h-none lg:min-h-0 overflow-hidden">
            <div className="flex-1 min-h-0 tab-scroll-container divide-y divide-white/[0.06] py-2">
              {filteredMessages.length === 0 ? (
                <div className="p-10 text-center text-xs text-[#71717A]">No messages.</div>
              ) : (
                filteredMessages.map((msg) => {
                  const isSelected = selectedMessage?.id === msg.id && !composeOpen;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(msg.id);
                        setComposeOpen(false);
                      }}
                      className={`tab-scroll-item w-full text-left px-4 py-3.5 transition-colors space-y-1 ${
                        isSelected ? 'bg-[#A855F7]/[0.14]' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            msg.isUnread ? 'font-semibold text-[#F4F4F6]' : 'font-medium text-[#A1A1AA]'
                          }`}
                        >
                          {formatSenderName(msg.from)}
                        </span>
                        <span className="font-mono text-[10px] text-[#71717A] shrink-0">
                          {formatShortDate(msg.date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {msg.isStarred && (
                          <Star className="w-3 h-3 text-[#A855F7] fill-[#A855F7] shrink-0" />
                        )}
                        <span
                          className={`text-[13px] truncate ${
                            msg.isUnread ? 'font-semibold text-[#F4F4F6]' : 'text-[#D4D4D8]'
                          }`}
                        >
                          {msg.subject}
                        </span>
                      </div>
                      <p className="text-xs text-[#71717A] line-clamp-1">{msg.snippet}</p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl eon-smoked-surface flex flex-col min-h-[340px] lg:min-h-0 overflow-hidden">
            {composeOpen ? (
              <form onSubmit={handleStageSend} className="flex-1 flex flex-col min-h-0">
                <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F4F4F6]">
                    {replyThreadId ? 'Reply' : 'New Message'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    aria-label="Cancel compose"
                    className="p-1 text-[#71717A] hover:text-[#F4F4F6]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="px-5 py-4 flex-1 min-h-0 flex flex-col gap-3 tab-scroll-container">
                  <input
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="To"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder-[#71717A] focus:border-[#A855F7]/60 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder="Subject"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder-[#71717A] focus:border-[#A855F7]/60 focus:outline-none"
                  />
                  <textarea
                    required
                    rows={8}
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    placeholder="Write your message..."
                    className="flex-1 w-full p-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder-[#71717A] leading-relaxed focus:border-[#A855F7]/60 focus:outline-none resize-none"
                  />
                </div>

                <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="h-9 px-4 rounded-xl border border-white/[0.08] text-xs text-[#A1A1AA] hover:text-[#F4F4F6]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </div>
              </form>
            ) : selectedMessage ? (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="px-5 py-4 border-b border-white/[0.08] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-base font-semibold text-[#F4F4F6] leading-snug">
                      {selectedMessage.subject}
                    </h2>
                    <span className="font-mono text-[11px] text-[#71717A] whitespace-nowrap shrink-0">
                      {formatShortDate(selectedMessage.date)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#A1A1AA] truncate">
                      {formatSenderName(selectedMessage.from)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openReply(selectedMessage)}
                        className="h-8 px-3 rounded-lg bg-[#A855F7] hover:bg-[#9333EA] text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        Reply
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAskEonAboutEmail(
                            `Summarize this email and draft a concise reply:\n\nFrom: ${selectedMessage.from}\nSubject: ${selectedMessage.subject}\n\n${selectedMessage.bodyText.slice(0, 1200)}`
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-[#A855F7]/18 border border-[#A855F7]/40 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#C084FC]" />
                        AI Draft
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStar(selectedMessage)}
                        aria-label="Toggle star"
                        className="h-8 w-8 rounded-lg bg-[#0B0C0E] border border-white/[0.08] hover:border-[#A855F7]/50 flex items-center justify-center text-[#A1A1AA]"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            selectedMessage.isStarred ? 'text-[#A855F7] fill-[#A855F7]' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleRead(selectedMessage)}
                        aria-label="Toggle read"
                        className="h-8 w-8 rounded-lg bg-[#0B0C0E] border border-white/[0.08] hover:border-[#A855F7]/50 flex items-center justify-center text-[#A1A1AA]"
                      >
                        {selectedMessage.isUnread ? (
                          <MailOpen className="w-3.5 h-3.5" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchive(selectedMessage)}
                        aria-label="Archive"
                        className="h-8 w-8 rounded-lg bg-[#0B0C0E] border border-white/[0.08] hover:border-[#A855F7]/50 flex items-center justify-center text-[#A1A1AA]"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTrash(selectedMessage)}
                        aria-label="Delete"
                        className="h-8 w-8 rounded-lg bg-[#0B0C0E] border border-white/[0.08] hover:border-[#F43F5E]/40 flex items-center justify-center text-[#A1A1AA] hover:text-[#FDA4AF]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-h-0 tab-scroll-container px-5 sm:px-6 py-6">
                  <div className="tab-scroll-item max-w-2xl text-[14.5px] text-[#E4E4E7] leading-[1.75] whitespace-pre-wrap break-words">
                    {selectedMessage.bodyText || selectedMessage.snippet}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#71717A]">
                Select a message to read.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
