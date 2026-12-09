import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy, X } from 'lucide-react';
import type { ProjectionCardPayload } from '../types/eon';

interface LiveProjectionCardProps {
  card: ProjectionCardPayload | null;
  onDismiss: () => void;
}

/**
 * Translucent matte-obsidian pedestal projection card floating cleanly above
 * the Live Audio Capsule. Stops pointer/click propagation so Copy and Dismiss
 * never interrupt audio playback or trigger 3D canvas orbit drags.
 */
export const LiveProjectionCard: React.FC<LiveProjectionCardProps> = ({
  card,
  onDismiss,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, [card?.id]);

  const stopAllPointerEvents = useCallback(
    (e: React.SyntheticEvent) => {
      e.stopPropagation();
    },
    []
  );

  const handleCopy = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (!card) return;
      const textToCopy =
        card.copyText ||
        [card.title, card.body, ...(card.bullets ?? []).map((b) => `• ${b}`)]
          .filter(Boolean)
          .join('\n');
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(textToCopy);
        } else {
          const el = document.createElement('textarea');
          el.value = textToCopy;
          el.style.position = 'fixed';
          el.style.opacity = '0';
          document.body.appendChild(el);
          el.select();
          document.execCommand('copy');
          document.body.removeChild(el);
        }
        setCopied(true);
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current);
        }
        copiedTimerRef.current = window.setTimeout(() => {
          setCopied(false);
        }, 1800);
      } catch {
        // Ignore clipboard permission failure
      }
    },
    [card]
  );

  const handleDismiss = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onDismiss();
    },
    [onDismiss]
  );

  return (
    <AnimatePresence>
      {card && (
        <motion.section
          key={card.id}
          role="region"
          aria-label={`Live projection: ${card.title}`}
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 12, scale: 0.975 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 8, scale: 0.98 }
          }
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          onPointerDown={stopAllPointerEvents}
          onPointerMove={stopAllPointerEvents}
          onMouseDown={stopAllPointerEvents}
          onTouchStart={stopAllPointerEvents}
          onClick={stopAllPointerEvents}
          className="pointer-events-auto relative w-full max-w-[496px] overflow-hidden rounded-2xl border border-[#A855F7]/30 bg-[#060609]/80 shadow-[0_18px_48px_rgba(0,0,0,0.62),0_0_26px_rgba(168,85,247,0.12)] backdrop-blur-xl"
        >
          {/* Subtle violet-cyan top specular hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-[#38BDF8]/35 via-[#A855F7]/55 to-[#D946EF]/40"
          />

          {/* Compact Card Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#A855F7] shadow-[0_0_8px_rgba(168,85,247,0.9)]"
              />
              <h3 className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-[#F4F4F6]">
                {card.title}
              </h3>
              {card.badge && (
                <span className="shrink-0 rounded-full border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#BAE6FD]">
                  {card.badge}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onPointerDown={stopAllPointerEvents}
                onClick={handleCopy}
                aria-label="Copy projection card content"
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                  copied
                    ? 'border-[#38BDF8]/55 bg-[#38BDF8]/18 text-[#E0F2FE]'
                    : 'border-white/[0.1] bg-white/[0.04] text-[#D4D4D8] hover:border-[#A855F7]/45 hover:bg-white/[0.08] hover:text-[#F4F4F6]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-[#38BDF8]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-[#C084FC]" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onPointerDown={stopAllPointerEvents}
                onClick={handleDismiss}
                aria-label="Dismiss projection card"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.09] bg-white/[0.03] text-[#A1A1AA] transition-colors hover:border-white/[0.2] hover:bg-white/[0.08] hover:text-[#F4F4F6]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Scannable Body / Bullets */}
          <div className="custom-scroll max-h-[158px] overflow-y-auto px-3.5 py-2.5 text-left">
            {card.body && (
              <p className="text-[12.5px] leading-relaxed text-[#E4E4E7]/90">
                {card.body}
              </p>
            )}

            {card.bullets && card.bullets.length > 0 && (
              <ul
                className={`space-y-1.5 ${card.body ? 'mt-2' : ''}`}
              >
                {card.bullets.map((item, idx) => (
                  <li
                    key={`${card.id}-b-${idx}`}
                    className="flex items-start gap-2 text-[12px] leading-snug text-[#D4D4D8]"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#D946EF]"
                    />
                    <span className="min-w-0 flex-1">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};
