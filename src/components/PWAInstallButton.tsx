import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!canInstall && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (canInstall) {
      await promptInstall();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install HELLO EON App"
        title="Install HELLO EON"
        className={`h-9 ${
          compact ? 'px-2.5' : 'px-3'
        } rounded-lg bg-[rgba(54,18,64,0.68)] border border-[rgba(244,114,182,0.42)] text-[#FFF5FC] hover:bg-[rgba(217,70,239,0.24)] hover:border-[#F472B6] flex items-center justify-center gap-1.5 text-xs font-medium transition-all shrink-0 whitespace-nowrap touch-manipulation ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-[#F472B6]" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install HELLO EON on iOS"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/75"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl obsidian-card p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D946EF]/15 border border-[#F472B6]/35 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4 text-[#F472B6]" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#FFF5FC]">
                    Install HELLO EON
                  </h3>
                  <p className="text-xs text-[#C7C3D8]">Full-screen Home Screen app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-lg hover:bg-white/10 text-[#C7C3D8] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-[#E5E0F5]">
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-[#D946EF]/20 border border-[#F472B6]/35 text-[#F9A8D4] font-mono text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="flex items-center gap-1.5 flex-wrap">
                  Tap <Share className="w-3.5 h-3.5 text-[#F472B6] inline" /> <strong>Share</strong> in Safari
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-[#D946EF]/20 border border-[#F472B6]/35 text-[#F9A8D4] font-mono text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="flex items-center gap-1.5 flex-wrap">
                  Select <PlusSquare className="w-3.5 h-3.5 text-[#F472B6] inline" /> <strong>Add to Home Screen</strong>
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[40px] rounded-xl uai-btn-primary text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
