import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export interface MemoryFilamentEvent {
  id: number;
  summary: string;
}

interface MemoryFilamentOverlayProps {
  activeEvent: MemoryFilamentEvent | null;
}

/**
 * Return-Visit "Memory Absorbed" payoff when a voice session closes with saved memory.
 * Animates a luminous filament rising from the bottom Live Audio Capsule into the outer
 * hexagonal frame over ~1.1s (swapping to a gentle opacity pulse under prefers-reduced-motion)
 * alongside a minimal 2-second floating toast.
 */
export const MemoryFilamentOverlay: React.FC<MemoryFilamentOverlayProps> = ({
  activeEvent,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <AnimatePresence>
        {activeEvent && (
          <React.Fragment key={activeEvent.id}>
            {/* Rising light filament (or gentle stationary opacity pulse under reduced motion) */}
            {prefersReducedMotion ? (
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.72, 0.48, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.1, ease: 'easeInOut' }}
                className="fixed left-1/2 top-[31%] h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(217,70,239,0.28) 0%, rgba(168,85,247,0.14) 48%, transparent 74%)',
                }}
              />
            ) : (
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 1, 0.95, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.12, times: [0, 0.14, 0.78, 1] }}
                className="fixed inset-0"
              >
                {/* Vertical luminous thread from bottom capsule (88%) to outer hex frame (31%) */}
                <svg
                  viewBox="0 0 120 1000"
                  preserveAspectRatio="none"
                  className="fixed left-1/2 top-0 h-full w-[120px] -translate-x-1/2"
                >
                  <defs>
                    <linearGradient
                      id="aeonMemoryFilamentGrad"
                      x1="0"
                      y1="1"
                      x2="0"
                      y2="0"
                    >
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                      <stop offset="28%" stopColor="#A855F7" stopOpacity="0.88" />
                      <stop offset="76%" stopColor="#D946EF" stopOpacity="0.96" />
                      <stop offset="100%" stopColor="#F5D0FE" stopOpacity="0" />
                    </linearGradient>
                    <filter id="aeonFilamentGlow" x="-80%" y="-20%" width="260%" height="140%">
                      <feGaussianBlur stdDeviation="3.4" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <motion.path
                    d="M 60 885 C 53 735, 67 590, 60 315"
                    fill="none"
                    stroke="url(#aeonMemoryFilamentGrad)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    filter="url(#aeonFilamentGlow)"
                    initial={{ pathLength: 0, pathOffset: 0, opacity: 0.95 }}
                    animate={{
                      pathLength: [0, 0.42, 0.24, 0],
                      pathOffset: [0, 0.25, 0.76, 1],
                      opacity: [0.3, 1, 0.9, 0],
                    }}
                    transition={{
                      duration: 1.1,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </svg>

                {/* Rising bright spark node traveling along the filament */}
                <motion.div
                  initial={{ top: '87%', scale: 0.7, opacity: 0 }}
                  animate={{
                    top: ['87%', '58%', '31%'],
                    scale: [0.75, 1.25, 0.45],
                    opacity: [0, 1, 0],
                  }}
                  transition={{
                    duration: 1.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="fixed left-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full will-change-transform"
                  style={{
                    background:
                      'radial-gradient(circle, #FFFFFF 0%, #E879F9 42%, rgba(168,85,247,0) 76%)',
                    boxShadow:
                      '0 0 18px rgba(217,70,239,0.9), 0 0 34px rgba(168,85,247,0.65)',
                  }}
                />

                {/* Hex frame catch bloom when filament arrives (~0.74s) */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{
                    opacity: [0, 0, 0.72, 0],
                    scale: [0.7, 0.85, 1.32, 1.55],
                  }}
                  transition={{
                    duration: 1.12,
                    times: [0, 0.56, 0.78, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="fixed left-1/2 top-[31%] h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(217,70,239,0.34) 0%, rgba(168,85,247,0.16) 46%, transparent 72%)',
                  }}
                />
              </motion.div>
            )}

            {/* Minimal 2-second "Remembered: ..." floating toast */}
            <motion.div
              role="status"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -8, scale: 0.96 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -6, scale: 0.97 }
              }
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed left-1/2 top-[70px] -translate-x-1/2 inline-flex max-w-[min(92vw,420px)] items-center gap-2 rounded-full border border-[#A855F7]/35 bg-[#060609]/88 px-3.5 py-1.5 text-[11.5px] font-medium text-[#F4F4F6] shadow-[0_10px_30px_rgba(0,0,0,0.58),0_0_20px_rgba(168,85,247,0.18)] backdrop-blur-xl"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D946EF] shadow-[0_0_8px_rgba(217,70,239,0.95)]"
              />
              <span className="truncate">
                <span className="text-[#C084FC]">Remembered:</span>{' '}
                {activeEvent.summary}
              </span>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>
    </div>
  );
};
