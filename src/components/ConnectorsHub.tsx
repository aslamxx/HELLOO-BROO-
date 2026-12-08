import React from 'react';
import {
  ArrowLeft,
  Calendar,
  Cpu,
  Database,
  EyeOff,
  Home,
  Mail,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { EonAccountUser, SmartRoomState } from '../types/eon';

export type ConnectorSubView = 'overview' | 'gmail' | 'planner' | 'room';

interface ConnectorsHubProps {
  activeView: ConnectorSubView;
  onSelectView: (view: ConnectorSubView) => void;
  googleConnected: boolean;
  googleEmail?: string;
  authLoading: boolean;
  syncingWorkspace: boolean;
  unreadMailCount: number;
  upcomingEventCount: number;
  openTaskCount: number;
  smartRoom: SmartRoomState;
  bridgeEnabled: boolean;
  accountUser: EonAccountUser | null;
  cloudSyncActive: boolean;
  incognitoMode: boolean;
  historyCount: number;
  onConnectGoogle: () => void;
  onSyncWorkspace: () => void;
  onToggleIncognito: () => void;
  onOpenDataHistory: () => void;
  onOpenPreferences: () => void;
  gmailSlot: React.ReactNode;
  plannerSlot: React.ReactNode;
  smartRoomSlot: React.ReactNode;
}

export const ConnectorsHub: React.FC<ConnectorsHubProps> = ({
  activeView,
  onSelectView,
  googleConnected,
  googleEmail,
  authLoading,
  syncingWorkspace,
  unreadMailCount,
  upcomingEventCount,
  openTaskCount,
  smartRoom,
  bridgeEnabled,
  accountUser,
  cloudSyncActive,
  incognitoMode,
  historyCount,
  onConnectGoogle,
  onSyncWorkspace,
  onToggleIncognito,
  onOpenDataHistory,
  onOpenPreferences,
  gmailSlot,
  plannerSlot,
  smartRoomSlot,
}) => {
  if (activeView !== 'overview') {
    const title =
      activeView === 'gmail'
        ? 'Mail Inbox'
        : activeView === 'planner'
          ? 'Day Planner'
          : 'Smart Home & Bridge';

    return (
      <div className="h-full w-full flex flex-col bg-[#08080A]/86 backdrop-blur-md">
        <div className="shrink-0 px-4 sm:px-6 pt-3 pb-2 border-b border-white/[0.06] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="h-8 px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors touch-manipulation"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#A855F7]" />
            <span>Connectors</span>
          </button>
          <span className="text-xs font-medium text-[#A1A1AA]">{title}</span>
          <div className="w-20 shrink-0" aria-hidden="true" />
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          {activeView === 'gmail'
            ? gmailSlot
            : activeView === 'planner'
              ? plannerSlot
              : smartRoomSlot}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-[#08080A]/84 backdrop-blur-md">
      <div className="tab-scroll-container px-5 sm:px-8 pt-8 pb-16">
        <div className="mx-auto max-w-3xl space-y-8">
          {/* Calm Header */}
          <header className="tab-scroll-item space-y-1.5">
            <h2 className="font-display text-2xl font-light tracking-[-0.02em] text-[#F4F4F6]">
              Connectors
            </h2>
            <p className="text-[13px] text-[#71717A]">
              Accounts, workspace channels, and hardware bridges linked to AEON.
            </p>
          </header>

          {/* 3 Scannable Single-Elevation Smoked-Glass Cards */}
          <div className="space-y-4">
            {/* 1. Google Workspace */}
            <section className="tab-scroll-item obsidian-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#A855F7] shrink-0" />
                    <h3 className="text-[15px] font-medium text-[#F4F4F6]">Google Workspace</h3>
                    <span
                      className={`text-[11px] font-mono ${
                        googleConnected ? 'text-[#A855F7]' : 'text-[#71717A]'
                      }`}
                    >
                      {googleConnected ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>
                  <p className="text-xs text-[#71717A] truncate">
                    {googleConnected && googleEmail
                      ? googleEmail
                      : 'Link Gmail, Calendar, Tasks, and Sheets for live voice actions.'}
                  </p>
                </div>

                {googleConnected ? (
                  <button
                    type="button"
                    onClick={onSyncWorkspace}
                    disabled={syncingWorkspace}
                    className="h-9 px-3.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap touch-manipulation"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[#A855F7] ${syncingWorkspace ? 'animate-spin' : ''}`}
                    />
                    <span>{syncingWorkspace ? 'Syncing' : 'Sync'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onConnectGoogle}
                    disabled={authLoading}
                    className="h-9 px-4 rounded-full bg-[#A855F7]/18 hover:bg-[#A855F7]/28 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] transition-colors disabled:opacity-50 whitespace-nowrap touch-manipulation"
                  >
                    {authLoading ? 'Connecting...' : 'Connect Google'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectView('gmail')}
                  className="h-11 px-4 rounded-xl bg-[#0B0C0E] hover:bg-white/[0.04] border border-white/[0.06] hover:border-white/[0.14] flex items-center justify-between text-xs text-[#F4F4F6] transition-colors touch-manipulation"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Mail className="w-3.5 h-3.5 text-[#A855F7]" />
                    <span>Mail Inbox</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                    {unreadMailCount > 0 ? `${unreadMailCount} unread` : 'Open'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectView('planner')}
                  className="h-11 px-4 rounded-xl bg-[#0B0C0E] hover:bg-white/[0.04] border border-white/[0.06] hover:border-white/[0.14] flex items-center justify-between text-xs text-[#F4F4F6] transition-colors touch-manipulation"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Calendar className="w-3.5 h-3.5 text-[#A855F7]" />
                    <span>Day Planner</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                    {upcomingEventCount + openTaskCount} items
                  </span>
                </button>
              </div>
            </section>

            {/* 2. Smart Home & Device Bridge */}
            <section className="tab-scroll-item obsidian-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5">
                  <Home className="w-4 h-4 text-[#A855F7] shrink-0" />
                  <h3 className="text-[15px] font-medium text-[#F4F4F6]">
                    Smart Home &amp; Device Bridge
                  </h3>
                </div>
                <p className="text-xs text-[#71717A]">
                  Lighting {smartRoom.bulbs.on ? `${smartRoom.bulbs.brightness}%` : 'Off'} · Climate{' '}
                  <span className="font-mono tabular-nums">{smartRoom.ac.tempC}°C</span> ·{' '}
                  {bridgeEnabled ? 'Webhook Bridge Active' : 'Local Room State'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onSelectView('room')}
                className="h-9 px-4 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-2 transition-colors whitespace-nowrap touch-manipulation"
              >
                <Cpu className="w-3.5 h-3.5 text-[#A855F7]" />
                <span>Open Controls</span>
              </button>
            </section>

            {/* 3. Account & Cloud Vault */}
            <section className="tab-scroll-item obsidian-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5">
                    {incognitoMode ? (
                      <EyeOff className="w-4 h-4 text-[#A855F7] shrink-0" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-[#A855F7] shrink-0" />
                    )}
                    <h3 className="text-[15px] font-medium text-[#F4F4F6]">
                      Cloud Sync &amp; Privacy
                    </h3>
                  </div>
                  <p className="text-xs text-[#71717A]">
                    {incognitoMode
                      ? 'Incognito active — chats and memories are paused from saving to cloud.'
                      : cloudSyncActive && accountUser
                        ? `Syncing living memory as ${accountUser.email}`
                        : 'Session running locally.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onToggleIncognito}
                  className={`h-9 px-4 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap touch-manipulation ${
                    incognitoMode
                      ? 'bg-[#A855F7]/20 border-[#A855F7]/45 text-[#F4F4F6]'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F6]'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>{incognitoMode ? 'Incognito On' : 'Pause Cloud Save'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenDataHistory}
                  className="h-9 px-3.5 rounded-xl bg-[#0B0C0E] hover:bg-white/[0.04] border border-white/[0.06] text-xs text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center gap-2 transition-colors touch-manipulation"
                >
                  <Database className="w-3.5 h-3.5 text-[#A855F7]" />
                  <span>Activity &amp; Location</span>
                  {historyCount > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                      {historyCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenPreferences}
                  className="h-9 px-3.5 rounded-xl bg-[#0B0C0E] hover:bg-white/[0.04] border border-white/[0.06] text-xs text-[#A1A1AA] hover:text-[#F4F4F6] inline-flex items-center gap-2 transition-colors touch-manipulation"
                >
                  <Settings className="w-3.5 h-3.5 text-[#A855F7]" />
                  <span>Voice &amp; Preferences</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
