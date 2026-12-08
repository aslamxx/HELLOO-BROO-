import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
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
  onBackToStage,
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

  const unreadCount = useMemo(
    () => messages.filter((m) => m.isUnread).length,
    [messages]
  );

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
        ? `Send this email from ${user?.email || 'your Gmail account'} to ${to}:\n\n${body.slice(0, 220)}${body.length > 220 ? '…' : ''}`
        : `Add this preview sent message to your local view. Sign in with Google to send real emails via Gmail.`,
      requiresGoogleAuth: googleConnected,
      payload: {
        to,
        subject,
        body,
        threadId: replyThreadId,
      },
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
      title: msg.isUnread ? 'Mark Email as Read?' : 'Mark Email as Unread?',
      targetName: msg.subject,
      description: msg.isUnread
        ? `Remove the Unread label from "${msg.subject}" (${formatSenderName(msg.from)}).`
        : `Mark "${msg.subject}" as unread in your inbox.`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: {
        messageId: msg.id,
        markAsRead: msg.isUnread,
        source: msg.source,
      },
    });
  };

  const handleToggleStar = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_toggle_star',
      title: msg.isStarred ? 'Remove Star?' : 'Star This Email?',
      targetName: msg.subject,
      description: msg.isStarred
        ? `Remove the star from "${msg.subject}".`
        : `Star "${msg.subject}" for quick follow-up.`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: {
        messageId: msg.id,
        star: !msg.isStarred,
        source: msg.source,
      },
    });
  };

  const handleArchive = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_archive',
      title: 'Archive Email?',
      targetName: msg.subject,
      description: `Archive "${msg.subject}" from ${formatSenderName(msg.from)} (removes from Inbox without deleting).`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: {
        messageId: msg.id,
        source: msg.source,
      },
    });
  };

  const handleTrash = (msg: GmailMessageItem) => {
    onStageMutation({
      type: 'gmail_trash',
      title: 'Move Email to Trash?',
      targetName: msg.subject,
      description: `Move "${msg.subject}" from ${formatSenderName(msg.from)} to your Gmail Trash.`,
      requiresGoogleAuth: msg.source === 'gmail',
      payload: {
        messageId: msg.id,
        source: msg.source,
      },
    });
  };

  return (
    <section className="relative w-full h-full bg-[#060609] overflow-hidden flex flex-col">
      {/* Animated Pink-Orchid Atmospheric Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-24 -left-24 h-[420px] w-[420px] rounded-full uai-orb-float"
          style={{
            background:
              'radial-gradient(circle, rgba(236, 72, 153, 0.24) 0%, rgba(168, 85, 247, 0.08) 46%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 -right-24 h-[480px] w-[480px] rounded-full uai-orb-float-delayed"
          style={{
            background:
              'radial-gradient(circle, rgba(217, 70, 239, 0.22) 0%, rgba(76, 29, 149, 0.08) 50%, transparent 74%)',
          }}
        />
        <div className="absolute inset-0 uai-grid-overlay opacity-70" />
      </div>

      {/* Main Page Container */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col max-w-7xl w-full mx-auto px-3 sm:px-8 pt-4 pb-10 lg:py-5 gap-4 overflow-y-auto overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:overflow-hidden">
        {/* Hero Page Banner with Animated Orbital Emblem */}
        <div className="rounded-2xl uai-panel-strong px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 opacity-25 hidden lg:block"
          >
            <svg width="128" height="128" viewBox="0 0 128 128" fill="none">
              <g className="uai-orbit-spin" style={{ transformOrigin: '64px 64px' }}>
                <circle
                  cx="64"
                  cy="64"
                  r="52"
                  stroke="#F472B6"
                  strokeWidth="1"
                  strokeDasharray="10 8"
                />
                <circle cx="116" cy="64" r="3" fill="#F472B6" />
              </g>
              <g className="uai-orbit-spin-reverse" style={{ transformOrigin: '64px 64px' }}>
                <ellipse
                  cx="64"
                  cy="64"
                  rx="42"
                  ry="20"
                  stroke="#E879F9"
                  strokeWidth="1"
                  strokeDasharray="18 10"
                />
              </g>
            </svg>
          </div>

          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onBackToStage}
              className="h-10 w-10 rounded-xl bg-[#0B0912] border border-[rgba(244,114,182,0.3)] text-[#F8E7FA] hover:border-[#F472B6] hover:text-[#F472B6] flex items-center justify-center transition-colors shrink-0"
              aria-label="Back to 3D Assistant Stage"
              title="Back to 3D Stage"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#F472B6]">
                <span>Gmail Command Center</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#C7C3D8]">
                  {googleConnected ? `${messages.length} loaded · ${unreadCount} unread` : 'Preview Mode'}
                </span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#FFF5FC] tracking-tight truncate">
                Inbox, Search &amp; AI-Assisted Mail
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!googleConnected ? (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="gsi-material-button shrink-0"
              >
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {authLoading ? 'Connecting...' : 'Sign in with Google'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void onRefresh(searchQuery.trim() || 'in:inbox')}
                  disabled={syncing}
                  className="h-9 px-3 rounded-lg bg-[#0B0912] border border-[rgba(244,114,182,0.28)] text-xs font-medium text-[#F5F3FF] hover:border-[#F472B6] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#F472B6] ${syncing ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="h-9 px-3 rounded-lg bg-[#0B0912] border border-white/10 text-xs font-medium text-[#C7C3D8] hover:text-[#FDA4AF] hover:border-[#F43F5E]/40 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </>
            )}

            <button
              type="button"
              onClick={openComposeNew}
              className="h-9 px-4 rounded-lg uai-btn-primary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <PenSquare className="w-3.5 h-3.5" />
              Compose
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#F43F5E]/12 border border-[#F43F5E]/35 px-4 py-2.5 text-xs text-[#FDA4AF]">
            {error}
          </div>
        )}

        {/* Toolbar: Folders + Live Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#0F0C18] p-1 rounded-xl border border-[rgba(244,114,182,0.22)]">
            {(
              [
                { id: 'inbox', label: 'Inbox', icon: <Inbox className="w-3.5 h-3.5" /> },
                { id: 'unread', label: 'Unread', icon: <Mail className="w-3.5 h-3.5" /> },
                { id: 'starred', label: 'Starred', icon: <Star className="w-3.5 h-3.5" /> },
                { id: 'sent', label: 'Sent', icon: <Send className="w-3.5 h-3.5" /> },
              ] as const
            ).map((f) => {
              const active = folder === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleFolderChange(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-[#A855F7]/30 to-[#EC4899]/30 text-[#FFF5FC] border border-[#F472B6]/45'
                      : 'text-[#C7C3D8] hover:text-[#F9A8D4] border border-transparent'
                  }`}
                >
                  {f.icon}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#C9A4DB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sender, subject, or keywords..."
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#0F0C18] border border-[rgba(244,114,182,0.24)] text-xs text-[#F5F3FF] placeholder-[#9B95B3] focus:border-[#F472B6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-3.5 rounded-xl bg-[#1A1124] border border-[rgba(244,114,182,0.3)] text-xs font-medium text-[#F8E7FA] hover:border-[#F472B6] transition-colors whitespace-nowrap"
            >
              Search
            </button>
          </form>
        </div>

        {/* Split-Pane Inbox + Reader / Composer */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column: Message List */}
          <div className="lg:col-span-5 rounded-2xl uai-panel-strong flex flex-col min-h-[280px] max-h-[45dvh] lg:max-h-none lg:min-h-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-[rgba(244,114,182,0.16)] flex items-center justify-between text-xs text-[#C7C3D8]">
              <span className="font-mono uppercase tracking-[0.14em] text-[10px] text-[#F472B6]">
                {folder} · {filteredMessages.length} messages
              </span>
              {user?.email && <span className="truncate max-w-[200px]">{user.email}</span>}
            </div>

            <div className="flex-1 min-h-0 eon-tab-panel-scroll divide-y divide-white/6 py-3">
              {filteredMessages.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Mail className="w-7 h-7 text-[#C9A4DB]/60 mx-auto" />
                  <p className="text-sm text-[#D8D2EC]">No messages found in this view.</p>
                  <p className="text-xs text-[#9B95B3]">
                    {googleConnected
                      ? 'Try another search query or click Refresh.'
                      : 'Sign in with Google above to load your real Gmail inbox.'}
                  </p>
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const isSelected = selectedMessage?.id === msg.id;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(msg.id);
                        setComposeOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors space-y-1 ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#EC4899]/18 via-[#A855F7]/14 to-transparent'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            msg.isUnread
                              ? 'font-semibold text-[#FFF5FC]'
                              : 'font-medium text-[#D8D2EC]'
                          }`}
                        >
                          {formatSenderName(msg.from)}
                        </span>
                        <span className="font-mono text-[10px] text-[#9B95B3] shrink-0">
                          {formatShortDate(msg.date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {msg.isStarred && (
                          <Star className="w-3 h-3 text-[#F472B6] fill-[#F472B6] shrink-0" />
                        )}
                        <span
                          className={`text-[13px] truncate ${
                            msg.isUnread
                              ? 'font-semibold text-[#F9A8D4]'
                              : 'text-[#E6DDF5]'
                          }`}
                        >
                          {msg.subject}
                        </span>
                      </div>
                      <p className="text-xs text-[#A99EC0] line-clamp-2 leading-relaxed">
                        {msg.snippet}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Full Email Reader OR Compose Workspace */}
          <div className="lg:col-span-7 rounded-2xl uai-panel-strong flex flex-col min-h-[380px] lg:min-h-0 overflow-hidden">
            {composeOpen ? (
              <form onSubmit={handleStageSend} className="flex-1 flex flex-col min-h-0">
                <div className="px-5 py-3.5 border-b border-[rgba(244,114,182,0.18)] flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F472B6]">
                      {replyThreadId ? 'Reply Thread' : 'New Message'}
                    </div>
                    <h2 className="font-display text-base font-semibold text-[#FFF5FC]">
                      Compose Email
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="p-1.5 rounded-lg text-[#C7C3D8] hover:text-[#F472B6]"
                    aria-label="Cancel compose"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="px-5 pt-5 pb-10 flex-1 min-h-0 flex flex-col gap-3 eon-tab-panel-scroll">
                  <label className="space-y-1 text-xs">
                    <span className="text-[#C7C3D8]">To</span>
                    <input
                      type="email"
                      required
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      placeholder="recipient@example.com"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#08070E] border border-[rgba(244,114,182,0.24)] text-sm text-[#FFF5FC] placeholder-[#9B95B3] focus:border-[#F472B6] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="text-[#C7C3D8]">Subject</span>
                    <input
                      type="text"
                      required
                      value={composeSubject}
                      onChange={(e) => setComposeSubject(e.target.value)}
                      placeholder="Email subject"
                      className="w-full h-10 px-3.5 rounded-xl bg-[#08070E] border border-[rgba(244,114,182,0.24)] text-sm text-[#FFF5FC] placeholder-[#9B95B3] focus:border-[#F472B6] focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1 text-xs flex-1 flex flex-col">
                    <span className="text-[#C7C3D8]">Message</span>
                    <textarea
                      required
                      rows={8}
                      value={composeBody}
                      onChange={(e) => setComposeBody(e.target.value)}
                      placeholder="Write your email message here..."
                      className="flex-1 w-full p-3.5 rounded-xl bg-[#08070E] border border-[rgba(244,114,182,0.24)] text-sm text-[#FFF5FC] placeholder-[#9B95B3] leading-relaxed focus:border-[#F472B6] focus:outline-none resize-none"
                    />
                  </label>
                </div>

                <div className="px-5 py-3.5 border-t border-[rgba(244,114,182,0.16)] flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#9B95B3]">
                    Confirmation dialog will appear before sending.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setComposeOpen(false)}
                      className="h-9 px-4 rounded-lg border border-white/12 text-xs text-[#D8D2EC] hover:border-[#F472B6]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-9 px-4 rounded-lg uai-btn-primary text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Review &amp; Send
                    </button>
                  </div>
                </div>
              </form>
            ) : selectedMessage ? (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="px-5 py-4 border-b border-[rgba(244,114,182,0.18)] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold text-[#FFF5FC] leading-snug">
                      {selectedMessage.subject}
                    </h2>
                    <span className="font-mono text-[11px] text-[#9B95B3] whitespace-nowrap shrink-0">
                      {new Date(selectedMessage.date).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C7C3D8]">
                    <div>
                      <span className="text-[#F9A8D4] font-medium">
                        {formatSenderName(selectedMessage.from)}
                      </span>
                      <span className="mx-1.5 text-white/30">·</span>
                      <span className="text-[#9B95B3]">{extractEmailAddress(selectedMessage.from)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openReply(selectedMessage)}
                        className="h-8 px-3 rounded-lg uai-btn-primary text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        Reply
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAskEonAboutEmail(
                            `Please summarize this email and draft a concise, polite reply:\n\nFrom: ${selectedMessage.from}\nSubject: ${selectedMessage.subject}\n\n${selectedMessage.bodyText.slice(0, 1200)}`
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-[#1C112B] border border-[rgba(244,114,182,0.34)] text-xs font-medium text-[#F9A8D4] hover:border-[#F472B6] inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Draft with EON
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStar(selectedMessage)}
                        title={selectedMessage.isStarred ? 'Remove Star' : 'Star Email'}
                        className="h-8 w-8 rounded-lg bg-[#0B0912] border border-white/10 hover:border-[#F472B6] flex items-center justify-center text-[#C7C3D8] hover:text-[#F472B6] transition-colors"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            selectedMessage.isStarred ? 'text-[#F472B6] fill-[#F472B6]' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleRead(selectedMessage)}
                        title={selectedMessage.isUnread ? 'Mark as Read' : 'Mark as Unread'}
                        className="h-8 w-8 rounded-lg bg-[#0B0912] border border-white/10 hover:border-[#F472B6] flex items-center justify-center text-[#C7C3D8] hover:text-[#F472B6] transition-colors"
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
                        title="Archive Email"
                        className="h-8 w-8 rounded-lg bg-[#0B0912] border border-white/10 hover:border-[#F472B6] flex items-center justify-center text-[#C7C3D8] hover:text-[#F472B6] transition-colors"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTrash(selectedMessage)}
                        title="Move to Trash"
                        className="h-8 w-8 rounded-lg bg-[#0B0912] border border-white/10 hover:border-[#F43F5E] flex items-center justify-center text-[#C7C3D8] hover:text-[#FDA4AF] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-h-0 eon-tab-panel-scroll px-5 sm:px-6 pt-6 pb-12">
                  <div className="max-w-2xl text-[14.5px] text-[#EDE7FA] leading-[1.75] whitespace-pre-wrap break-words">
                    {selectedMessage.bodyText || selectedMessage.snippet}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                <Mail className="w-10 h-10 text-[#F472B6]/60" />
                <div className="font-display text-base font-medium text-[#FFF5FC]">
                  Select an email to read
                </div>
                <p className="text-xs text-[#9B95B3] max-w-sm">
                  Browse your messages on the left, compose a new email, or ask EON to summarize and draft replies.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
