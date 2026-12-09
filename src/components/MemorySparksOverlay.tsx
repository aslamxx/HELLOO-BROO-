import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useAssistantSession } from '../context/AssistantSessionContext';
import { aeonSoundEngine } from '../engine/audio/aeonSoundEngine';
import type { MemorySparkItem } from '../types/eon';

interface MemorySparksOverlayProps {
  sparks: MemorySparkItem[];
  visible: boolean;
  onPulseDispatched?: () => void;
  onTriggerSpark: (spark: MemorySparkItem) => void;
}

interface TravelingPulse {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  accentHex: string;
}

/**
 * Anchors 2-3 ultra-minimal translucent clickable Memory Sparks around the outer
 * hexagonal shoulder frame during IDLE_LANDING. Auto-fades during active voice states.
 */
const SLOT_POSITIONS = [
  // Slot 0: upper-left outer hex frame
  'left-3 top-[17%] sm:top-[27%] sm:left-[calc(50%-clamp(176px,23vw,298px))] sm:-translate-x-1/2',
  // Slot 1: upper-right outer hex frame
  'right-3 top-[17%] sm:right-auto sm:top-[26%] sm:left-[calc(50%+clamp(176px,23vw,298px))] sm:-translate-x-1/2',
  // Slot 2: mid-right lower outer hex frame
  'right-3 top-[25%] sm:right-auto sm:top-[44%] sm:left-[calc(50%+clamp(196px,26vw,328px))] sm:-translate-x-1/2',
];

export const MemorySparksOverlay: React.FC<MemorySparksOverlayProps> = ({
  sparks,
  visible,
  onPulseDispatched,
  onTriggerSpark,
}) => {
  const { choreographyRef } = useAssistantSession();
  const prefersReducedMotion = useReducedMotion();
  const [pulses, setPulses] = useState<TravelingPulse[]>([]);
  const pulseTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of pulseTimersRef.current) {
        window.clearTimeout(timer);
      }
      pulseTimersRef.current = [];
    };
  }, []);

  const handleSparkHover = useCallback(() => {
    aeonSoundEngine.playMoodTick('pulse');
  }, []);

  const handleSparkClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, spark: MemorySparkItem) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const startX = rect.left + rect.width * 0.5;
      const startY = rect.top + rect.height * 0.5;
      const pedX = choreographyRef.current.pedestalScreenX;
      const pedY = choreographyRef.current.pedestalScreenY;
      const endX = pedX > 10 ? pedX : window.innerWidth * 0.5;
      const endY = pedY > 10 ? pedY : window.innerHeight * 0.56;
      const id = Date.now() + Math.floor(Math.random() * 1000);

      setPulses((prev) => [
        ...prev.slice(-2),
        { id, startX, startY, endX, endY, accentHex: spark.accentHex },
      ]);

      const clearTimer = window.setTimeout(() => {
        setPulses((prev) => prev.filter((p) => p.id !== id));
      }, 480);
      pulseTimersRef.current.push(clearTimer);

      const impactTimer = window.setTimeout(() => {
        onPulseDispatched?.();
      }, prefersReducedMotion ? 40 : 210);
      pulseTimersRef.current.push(impactTimer);

      aeonSoundEngine.playMicEngage();
      onTriggerSpark(spark);
    },
    [choreographyRef, onPulseDispatched, onTriggerSpark, prefersReducedMotion]
  );

  const visibleSparks = sparks.slice(0, 3);

  return (
    <>
      <div
        aria-label="Holographic Memory Sparks"
        aria-hidden={!visible}
        className={`pointer-events-none fixed inset-0 z-20 transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        {visibleSparks.map((spark, index) => {
          const slotClass = SLOT_POSITIONS[index] ?? SLOT_POSITIONS[2];
          return (
            <button
              key={spark.id}
              type="button"
              tabIndex={visible ? 0 : -1}
              disabled={!visible}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseEnter={handleSparkHover}
              onClick={(e) => handleSparkClick(e, spark)}
              style={{
                ['--spark-accent' as string]: spark.accentHex,
              }}
              className={`aeon-memory-spark group fixed ${slotClass} ${
                visible ? 'pointer-events-auto' : 'pointer-events-none'
              } inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#060609]/68 px-3 py-1.5 text-[11.5px] font-medium tracking-[0.01em] text-[#E4E4E7]/90 backdrop-blur-xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[color:var(--spark-accent)] hover:bg-[#0D0D14]/82 hover:text-[#F4F4F6] hover:shadow-[0_0_22px_rgba(168,85,247,0.22)] focus-visible:outline-none`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full transition-transform duration-300 group-hover:scale-125"
                style={{
                  backgroundColor: spark.accentHex,
                  boxShadow: `0 0 8px ${spark.accentHex}`,
                }}
              />
              <span className="whitespace-nowrap">{spark.label}</span>
              {spark.count !== undefined && spark.count !== '' && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[#D4D4D8]/85 group-hover:text-[#F4F4F6]">
                    {spark.count}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Traveling spark-to-pedestal pulse orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        <AnimatePresence>
          {pulses.map((pulse) =>
            prefersReducedMotion ? (
              <motion.div
                key={pulse.id}
                initial={{ opacity: 0.9, scale: 0.9 }}
                animate={{ opacity: 0, scale: 1.45 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
                style={{
                  left: pulse.endX - 18,
                  top: pulse.endY - 18,
                  background: `radial-gradient(circle, ${pulse.accentHex} 0%, rgba(168,85,247,0.18) 55%, transparent 72%)`,
                }}
                className="fixed h-9 w-9 rounded-full"
              />
            ) : (
              <motion.div
                key={pulse.id}
                initial={{
                  x: pulse.startX - 7,
                  y: pulse.startY - 7,
                  scale: 0.9,
                  opacity: 0.96,
                }}
                animate={{
                  x: [
                    pulse.startX - 7,
                    (pulse.startX + pulse.endX) * 0.5 - 7,
                    pulse.endX - 7,
                  ],
                  y: [
                    pulse.startY - 7,
                    Math.min(pulse.startY, pulse.endY) - 24,
                    pulse.endY - 7,
                  ],
                  scale: [0.95, 1.35, 0.35],
                  opacity: [0.95, 1, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.38,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  background: `radial-gradient(circle, #FFFFFF 0%, ${pulse.accentHex} 45%, transparent 74%)`,
                  boxShadow: `0 0 18px ${pulse.accentHex}, 0 0 32px rgba(168,85,247,0.55)`,
                }}
                className="fixed left-0 top-0 h-3.5 w-3.5 rounded-full will-change-transform"
              />
            )
          )}
        </AnimatePresence>
      </div>
    </>
  );
};
