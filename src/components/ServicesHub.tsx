import React from 'react';
import {
  ArrowLeft,
  Brain,
  ChevronRight,
  Compass,
  MessageSquare,
} from 'lucide-react';

export type ServiceSubView = 'overview' | 'chat' | 'search' | 'memory';

interface ServicesHubProps {
  activeView: ServiceSubView;
  onSelectView: (view: ServiceSubView) => void;
  messageCount: number;
  memoryCount: number;
  incognitoMode: boolean;
  chatSlot: React.ReactNode;
  searchSlot: React.ReactNode;
  memorySlot: React.ReactNode;
}

export const ServicesHub: React.FC<ServicesHubProps> = ({
  activeView,
  onSelectView,
  messageCount,
  memoryCount,
  incognitoMode,
  chatSlot,
  searchSlot,
  memorySlot,
}) => {
  if (activeView !== 'overview') {
    const title =
      activeView === 'chat'
        ? 'AI Chat & Pulse Format'
        : activeView === 'search'
          ? 'Web & Places Search'
          : 'Living Memory';

    return (
      <div className="h-full w-full flex flex-col bg-[#08080A]/86 backdrop-blur-md">
        <div className="shrink-0 px-4 sm:px-6 pt-3 pb-2 border-b border-white/[0.06] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="h-8 px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors touch-manipulation"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#A855F7]" />
            <span>Services</span>
          </button>
          <span className="text-xs font-medium text-[#A1A1AA]">{title}</span>
          <div className="w-20 shrink-0" aria-hidden="true" />
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          {activeView === 'chat'
            ? chatSlot
            : activeView === 'search'
              ? searchSlot
              : memorySlot}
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
              Services
            </h2>
            <p className="text-[13px] text-[#71717A]">
              Focused AI tools for writing, live discovery, and living memory.
            </p>
          </header>

          {/* 3 Scannable Quick AI Tool Cards */}
          <div className="space-y-4">
            {/* 1. AI Chat & Pulse Format */}
            <button
              type="button"
              onClick={() => onSelectView('chat')}
              className="tab-scroll-item w-full text-left obsidian-card rounded-2xl p-5 sm:p-6 hover:border-white/[0.16] transition-colors flex items-center justify-between gap-4 group touch-manipulation"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#A855F7] shrink-0" />
                  <h3 className="text-[15px] font-medium text-[#F4F4F6]">
                    AI Chat &amp; Pulse Format
                  </h3>
                </div>
                <p className="text-xs text-[#71717A]">
                  Type directly with AEON, polish rough thoughts into crisp prompts, or review{' '}
                  <span className="font-mono tabular-nums text-[#A1A1AA]">{messageCount}</span>{' '}
                  {incognitoMode ? 'ephemeral turns.' : 'conversation turns.'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#71717A] group-hover:text-[#F4F4F6] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            {/* 2. Web & Places Search */}
            <button
              type="button"
              onClick={() => onSelectView('search')}
              className="tab-scroll-item w-full text-left obsidian-card rounded-2xl p-5 sm:p-6 hover:border-white/[0.16] transition-colors flex items-center justify-between gap-4 group touch-manipulation"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-[#A855F7] shrink-0" />
                  <h3 className="text-[15px] font-medium text-[#F4F4F6]">
                    Web &amp; Places Search
                  </h3>
                </div>
                <p className="text-xs text-[#71717A]">
                  Real-time grounded answers with verified sources and nearby place discovery.
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#71717A] group-hover:text-[#F4F4F6] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            {/* 3. Living Memory & Day Optimizer */}
            <button
              type="button"
              onClick={() => onSelectView('memory')}
              className="tab-scroll-item w-full text-left obsidian-card rounded-2xl p-5 sm:p-6 hover:border-white/[0.16] transition-colors flex items-center justify-between gap-4 group touch-manipulation"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2.5">
                  <Brain className="w-4 h-4 text-[#A855F7] shrink-0" />
                  <h3 className="text-[15px] font-medium text-[#F4F4F6]">
                    Living Memory &amp; Routines
                  </h3>
                </div>
                <p className="text-xs text-[#71717A]">
                  {incognitoMode
                    ? 'Incognito active — new memory writes paused until toggled off.'
                    : `${memoryCount} active preferences and learned routines guiding AEON.`}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#71717A] group-hover:text-[#F4F4F6] group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
