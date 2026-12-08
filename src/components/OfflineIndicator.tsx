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
      className="fixed top-[calc(68px+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 eon-floating-capsule text-[#F4F4F6] text-xs flex items-center justify-center gap-2 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />
      <span>Offline mode · Cached workspace ready</span>
    </div>
  );
};
