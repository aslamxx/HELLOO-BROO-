import React, { useEffect, useMemo, useRef } from 'react';
import {
  motion,
  motionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import type { AudioSpectrumFrame } from '../types/eon';

interface AudioSpectrumBarProps {
  audioSpectrumRef: React.MutableRefObject<AudioSpectrumFrame>;
  active: boolean;
  speaking?: boolean;
}

const BAR_COUNT = 16;
const IDLE_FLOOR = 0.12;
const BAR_TRAVEL_PX = 20;

interface BarConfig {
  index: number;
  binIndex: number;
  centerWeight: number;
  band: 'bass' | 'mid' | 'treble';
  gradientClass: string;
  peakClass: string;
  spring: {
    stiffness: number;
    damping: number;
    mass: number;
  };
}

/**
 * Center-weighted symmetric bin mapping so vocal mid-formants bloom from the
 * core while bass warmth and treble/sibilance shimmer ripple outward.
 */
const SYMMETRIC_BIN_MAP = [0, 1, 2, 4, 6, 8, 9, 10, 11, 9, 7, 5, 3, 12, 14, 15];

const BAR_CONFIGS: BarConfig[] = Array.from({ length: BAR_COUNT }, (_, index) => {
  const norm = index / (BAR_COUNT - 1);
  const centerDist = Math.abs(norm - 0.5) * 2; // 0 at center, 1 at outer edges
  const centerWeight = 0.62 + 0.38 * Math.cos(centerDist * Math.PI * 0.5);

  const band: 'bass' | 'mid' | 'treble' =
    index < 4 ? 'bass' : index < 12 ? 'mid' : 'treble';

  const gradientClass =
    band === 'bass'
      ? 'bg-gradient-to-t from-[#7C3AED] via-[#A855F7] to-[#D946EF]'
      : band === 'mid'
        ? 'bg-gradient-to-t from-[#9333EA] via-[#D946EF] to-[#F0ABFC]'
        : 'bg-gradient-to-t from-[#C026D3] via-[#E879F9] to-[#67E8F9]';

  const peakClass =
    band === 'treble'
      ? 'bg-[#A5F3FC]'
      : band === 'mid'
        ? 'bg-[#F5D0FE]'
        : 'bg-[#DDD6FE]';

  const spring =
    band === 'bass'
      ? { stiffness: 260, damping: 24, mass: 0.36 }
      : band === 'mid'
        ? { stiffness: 340, damping: 23, mass: 0.27 }
        : { stiffness: 410, damping: 25, mass: 0.22 };

  return {
    index,
    binIndex: SYMMETRIC_BIN_MAP[index],
    centerWeight,
    band,
    gradientClass,
    peakClass,
    spring,
  };
});

interface SpectrumColumnProps {
  config: BarConfig;
  targetScale: MotionValue<number>;
  targetPeak: MotionValue<number>;
  active: boolean;
  reducedMotion: boolean;
}

const SpectrumColumn: React.FC<SpectrumColumnProps> = React.memo(
  ({ config, targetScale, targetPeak, active, reducedMotion }) => {
    const smoothScale = useSpring(
      targetScale,
      reducedMotion ? { stiffness: 90, damping: 24, mass: 0.6 } : config.spring
    );
    const smoothPeak = useSpring(
      targetPeak,
      reducedMotion
        ? { stiffness: 80, damping: 24, mass: 0.6 }
        : { stiffness: 185, damping: 24, mass: 0.32 }
    );

    const barOpacity = useTransform(
      smoothScale,
      [IDLE_FLOOR, 0.38, 0.95],
      active ? [0.46, 0.88, 1] : [0.24, 0.34, 0.42]
    );
    const peakY = useTransform(
      smoothPeak,
      (v) => -Math.max(0, Math.min(1, v)) * BAR_TRAVEL_PX
    );
    const peakOpacity = useTransform(
      smoothPeak,
      [0.18, 0.3, 0.85],
      active && !reducedMotion ? [0, 0.78, 0.98] : [0, 0, 0]
    );

    return (
      <div className="relative flex h-full flex-1 items-end justify-center">
        <motion.div
          className={`h-full w-[3px] origin-bottom rounded-full will-change-transform ${config.gradientClass}`}
          style={{
            scaleY: smoothScale,
            opacity: barOpacity,
          }}
        />
        <motion.div
          className={`pointer-events-none absolute bottom-0 h-[2px] w-[3px] rounded-full will-change-transform ${config.peakClass}`}
          style={{
            y: peakY,
            opacity: peakOpacity,
          }}
        />
      </div>
    );
  }
);

SpectrumColumn.displayName = 'SpectrumColumn';

/**
 * Real-time 16-band vocal amplitude spectrum powered by Framer Motion springs
 * (motion/react). Drives MotionValues directly inside rAF so bars react to
 * EON's live voice output with smooth spring inertia, peak-hold crests, and
 * zero per-frame React re-renders.
 */
export const AudioSpectrumBar: React.FC<AudioSpectrumBarProps> = ({
  audioSpectrumRef,
  active,
  speaking = false,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const targetScales = useMemo(
    () => Array.from({ length: BAR_COUNT }, () => motionValue(IDLE_FLOOR)),
    []
  );
  const targetPeaks = useMemo(
    () => Array.from({ length: BAR_COUNT }, () => motionValue(IDLE_FLOOR)),
    []
  );

  const energyTarget = useMotionValue(0);
  const smoothEnergy = useSpring(energyTarget, {
    stiffness: prefersReducedMotion ? 70 : 155,
    damping: 22,
    mass: 0.4,
  });
  const auraOpacity = useTransform(smoothEnergy, [0, 0.18, 0.85], [0.05, 0.28, 0.62]);
  const auraScaleX = useTransform(smoothEnergy, [0, 1], [0.58, 1.04]);

  const smoothedRef = useRef<Float32Array>(new Float32Array(BAR_COUNT).fill(IDLE_FLOOR));
  const rawBufferRef = useRef<Float32Array>(new Float32Array(BAR_COUNT));
  const peakValuesRef = useRef<Float32Array>(new Float32Array(BAR_COUNT).fill(IDLE_FLOOR));
  const peakHoldUntilRef = useRef<Float64Array>(new Float64Array(BAR_COUNT));
  const speakingRef = useRef(speaking);

  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  useEffect(() => {
    if (!active) {
      energyTarget.set(0);
      for (let i = 0; i < BAR_COUNT; i++) {
        smoothedRef.current[i] = IDLE_FLOOR;
        peakValuesRef.current[i] = IDLE_FLOOR;
        peakHoldUntilRef.current[i] = 0;
        targetScales[i].set(IDLE_FLOOR);
        targetPeaks[i].set(IDLE_FLOOR);
      }
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const frame = audioSpectrumRef.current;
      const bins = frame.bins;
      const agentLevel = frame.agent || 0;
      const micLevel = frame.mic || 0;
      const isAgentOutput = speakingRef.current || agentLevel > 0.02;

      // Primary amplitude signal prioritizes EON's voice output when speaking
      const primaryLevel = isAgentOutput
        ? Math.max(agentLevel, (frame.agentMid + frame.agentBass * 0.7 + frame.agentTreble * 0.6) * 0.52)
        : micLevel * 0.85;

      const rawBuf = rawBufferRef.current;
      const smoothed = smoothedRef.current;
      const peaks = peakValuesRef.current;
      const holdUntil = peakHoldUntilRef.current;
      const timeSec = now * 0.001;

      // Stage 1: Compute per-bar target amplitudes combining real FFT bins & EON vocal bands
      for (let i = 0; i < BAR_COUNT; i++) {
        const cfg = BAR_CONFIGS[i];
        const binVal = bins[cfg.binIndex] || 0;

        let bandEnergy = 0;
        if (isAgentOutput) {
          bandEnergy =
            cfg.band === 'bass'
              ? frame.agentBass * 0.92 + agentLevel * 0.35
              : cfg.band === 'mid'
                ? frame.agentMid * 1.1 + agentLevel * 0.42
                : frame.agentTreble * 0.95 + frame.sibilance * 0.72 + agentLevel * 0.25;
        } else {
          bandEnergy =
            cfg.band === 'bass'
              ? frame.micBass * 0.8 + micLevel * 0.22
              : cfg.band === 'mid'
                ? frame.micMid * 0.88 + micLevel * 0.28
                : frame.micTreble * 0.82 + micLevel * 0.2;
        }

        // Blend live FFT bin detail with structured band amplitude for organic voice fidelity
        const combined = binVal * 0.95 + bandEnergy * 0.65;
        const shaped = Math.pow(Math.min(1, combined), 0.86) * cfg.centerWeight;

        // Subtle calm idle breath when voice channel is open and quiet
        const idleBreath =
          !prefersReducedMotion && primaryLevel < 0.018
            ? 0.045 * (0.5 + 0.5 * Math.sin(timeSec * 2.4 - Math.abs(i - 7.5) * 0.42))
            : 0;

        const ceiling = isAgentOutput ? 1 : 0.82;
        const floor = IDLE_FLOOR + idleBreath;
        rawBuf[i] = Math.max(floor, Math.min(ceiling, shaped * (isAgentOutput ? 1.08 : 0.88) + floor));
      }

      // Stage 2: Spatial neighbor smoothing + asymmetric attack/release + peak-hold floaters
      const attackAlpha = 1 - Math.exp(-dt * (prefersReducedMotion ? 10 : 28));
      const releaseAlpha = 1 - Math.exp(-dt * (prefersReducedMotion ? 6 : 11));
      const peakFallRate = dt * 0.72;

      for (let i = 0; i < BAR_COUNT; i++) {
        const left = i > 0 ? rawBuf[i - 1] : rawBuf[i];
        const right = i < BAR_COUNT - 1 ? rawBuf[i + 1] : rawBuf[i];
        const spatial = left * 0.18 + rawBuf[i] * 0.64 + right * 0.18;

        const prev = smoothed[i];
        const alpha = spatial > prev ? attackAlpha : releaseAlpha;
        const nextVal = prev + (spatial - prev) * alpha;
        smoothed[i] = nextVal;
        targetScales[i].set(nextVal);

        if (nextVal >= peaks[i]) {
          peaks[i] = nextVal;
          holdUntil[i] = now + 135;
        } else if (now > holdUntil[i]) {
          peaks[i] = Math.max(nextVal, peaks[i] - peakFallRate);
        }
        targetPeaks[i].set(peaks[i]);
      }

      energyTarget.set(Math.min(1, primaryLevel * (isAgentOutput ? 1.55 : 1.05)));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, audioSpectrumRef, energyTarget, prefersReducedMotion, targetPeaks, targetScales]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: active ? 1 : 0.45, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex h-6 w-full items-end gap-[2.5px] px-1"
      aria-hidden="true"
    >
      {/* Subtle vocal energy underglow responding to overall voice amplitude */}
      <motion.div
        className="pointer-events-none absolute inset-x-1 bottom-0 h-3 rounded-full bg-gradient-to-r from-[#7C3AED]/60 via-[#E879F9]/80 to-[#22D3EE]/60 blur-[6px] will-change-transform"
        style={{
          opacity: auraOpacity,
          scaleX: auraScaleX,
        }}
      />

      {BAR_CONFIGS.map((config, idx) => (
        <SpectrumColumn
          key={config.index}
          config={config}
          targetScale={targetScales[idx]}
          targetPeak={targetPeaks[idx]}
          active={active}
          reducedMotion={prefersReducedMotion}
        />
      ))}
    </motion.div>
  );
};
