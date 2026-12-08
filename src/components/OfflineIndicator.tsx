import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[var(--eon-header-height,50px)] inset-x-0 z-40 px-4 py-1.5 bg-[#1C0E24]/95 backdrop-blur-md border-b border-[#F472B6]/40 text-[#FCE7F3] text-xs flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />
      <span>Offline mode · Local stage and cached workspace ready</span>
    </div>
  );
};
