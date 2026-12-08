import React, { useEffect, useId, useRef } from 'react';
import type { AudioSpectrumFrame } from '../types/eon';

export interface HelloEonMarkProps {
  size?: number;
  className?: string;
  animated?: boolean;
  pulse?: boolean;
  audioSpectrumRef?: React.MutableRefObject<AudioSpectrumFrame>;
  voiceActive?: boolean;
}

export interface HelloEonLogoProps {
  variant?: 'header' | 'modal' | 'hero';
  pulse?: boolean;
  animated?: boolean;
  className?: string;
  audioSpectrumRef?: React.MutableRefObject<AudioSpectrumFrame>;
  voiceActive?: boolean;
}

interface WaveformTick {
  angle: number;
  innerR: number;
  outerR: number;
  width: number;
  tone: 'violet' | 'magenta' | 'cyan';
  group: 'a' | 'b' | 'c';
}

// 16 radially balanced voice-frequency ticks around the cybernetic core
const WAVEFORM_TICKS: WaveformTick[] = [
  { angle: 0, innerR: 13.8, outerR: 20.6, width: 1.65, tone: 'magenta', group: 'a' },
  { angle: 22.5, innerR: 14.4, outerR: 18.6, width: 1.25, tone: 'violet', group: 'b' },
  { angle: 45, innerR: 13.8, outerR: 19.8, width: 1.45, tone: 'cyan', group: 'c' },
  { angle: 67.5, innerR: 14.6, outerR: 18.0, width: 1.15, tone: 'violet', group: 'a' },
  { angle: 90, innerR: 13.6, outerR: 20.2, width: 1.55, tone: 'magenta', group: 'b' },
  { angle: 112.5, innerR: 14.6, outerR: 18.0, width: 1.15, tone: 'violet', group: 'c' },
  { angle: 135, innerR: 13.8, outerR: 19.8, width: 1.45, tone: 'cyan', group: 'a' },
  { angle: 157.5, innerR: 14.4, outerR: 18.6, width: 1.25, tone: 'violet', group: 'b' },
  { angle: 180, innerR: 13.8, outerR: 20.6, width: 1.65, tone: 'magenta', group: 'c' },
  { angle: 202.5, innerR: 14.4, outerR: 18.6, width: 1.25, tone: 'violet', group: 'a' },
  { angle: 225, innerR: 13.8, outerR: 19.8, width: 1.45, tone: 'cyan', group: 'b' },
  { angle: 247.5, innerR: 14.6, outerR: 18.0, width: 1.15, tone: 'violet', group: 'c' },
  { angle: 270, innerR: 13.6, outerR: 20.2, width: 1.55, tone: 'magenta', group: 'a' },
  { angle: 292.5, innerR: 14.6, outerR: 18.0, width: 1.15, tone: 'violet', group: 'b' },
  { angle: 315, innerR: 13.8, outerR: 19.8, width: 1.45, tone: 'cyan', group: 'c' },
  { angle: 337.5, innerR: 14.4, outerR: 18.6, width: 1.25, tone: 'violet', group: 'a' },
];

/**
 * Bespoke animated SVG brand mark for HELLO EON:
 * - Matte obsidian medallion (#060609) with specular orchid-violet rim
 * - Dual counter-rotating cosmic orbital rings in pinkish-violet (#A855F7 -> #D946EF)
 *   with subtle cyan-iridescent (#22D3EE / #67E8F9) harmonic accents
 * - 16-element radial voice waveform ring breathing in staggered acoustic cadence
 * - Faceted cybernetic prism core with luminous violet-magenta heart & cyan refraction
 */
export const HelloEonMark: React.FC<HelloEonMarkProps> = ({
  size = 38,
  className = '',
  animated = true,
  pulse = false,
  audioSpectrumRef,
  voiceActive = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const obsidianBgId = `eon-obs-${uid}`;
  const violetRingId = `eon-vring-${uid}`;
  const cyanArcId = `eon-carc-${uid}`;
  const coreBloomId = `eon-bloom-${uid}`;
  const cyanHaloId = `eon-chalo-${uid}`;
  const prismGradId = `eon-prism-${uid}`;
  const glowFilterId = `eon-glow-${uid}`;

  // Zero-re-render refs for 60fps audio-reactive ring, waveform, and cybernetic core pulses
  const reactiveRingRef = useRef<SVGCircleElement | null>(null);
  const outerRingWrapRef = useRef<SVGGElement | null>(null);
  const waveARef = useRef<SVGGElement | null>(null);
  const waveBRef = useRef<SVGGElement | null>(null);
  const waveCRef = useRef<SVGGElement | null>(null);
  const coreReactiveRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    if (!audioSpectrumRef || !animated) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafId = 0;
    let smoothEnergy = 0;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothTreble = 0;

    const tick = () => {
      const frame = audioSpectrumRef.current;
      const rawAgent = frame.agent;
      const rawMic = frame.mic;
      const targetEnergy = Math.min(1, Math.max(rawAgent * 1.45, rawMic * 1.35));
      const targetBass = Math.min(1, Math.max(frame.agentBass * 1.5, frame.micBass * 1.4));
      const targetMid = Math.min(1, Math.max(frame.agentMid * 1.5, frame.micMid * 1.4));
      const targetTreble = Math.min(1, Math.max(frame.agentTreble * 1.5, frame.micTreble * 1.4));

      // Fast attack, silky release envelope
      const attack = 0.28;
      const release = 0.14;
      smoothEnergy += (targetEnergy - smoothEnergy) * (targetEnergy > smoothEnergy ? attack : release);
      smoothBass += (targetBass - smoothBass) * (targetBass > smoothBass ? attack : release);
      smoothMid += (targetMid - smoothMid) * (targetMid > smoothMid ? attack : release);
      smoothTreble += (targetTreble - smoothTreble) * (targetTreble > smoothTreble ? attack : release);

      const activeBaseline = voiceActive ? 0.12 : 0;
      const e = Math.min(1, smoothEnergy + activeBaseline);

      if (reactiveRingRef.current) {
        const ringScale = 1 + e * 0.22;
        const ringOpacity = voiceActive || smoothEnergy > 0.015 ? Math.min(0.95, 0.16 + e * 0.78) : 0;
        reactiveRingRef.current.style.transform = `scale(${ringScale.toFixed(3)})`;
        reactiveRingRef.current.style.opacity = ringOpacity.toFixed(3);
        reactiveRingRef.current.setAttribute(
          'stroke',
          rawAgent >= rawMic ? '#F0ABFC' : '#67E8F9'
        );
      }

      if (outerRingWrapRef.current) {
        const outerScale = 1 + e * 0.085;
        outerRingWrapRef.current.style.transform = `scale(${outerScale.toFixed(3)})`;
      }

      if (waveARef.current) {
        waveARef.current.style.transform = `scale(${(1 + smoothBass * 0.16).toFixed(3)})`;
      }
      if (waveBRef.current) {
        waveBRef.current.style.transform = `scale(${(1 + smoothMid * 0.18).toFixed(3)})`;
      }
      if (waveCRef.current) {
        waveCRef.current.style.transform = `scale(${(1 + smoothTreble * 0.16).toFixed(3)})`;
      }
      if (coreReactiveRef.current) {
        const coreScale = 1 + e * 0.14;
        coreReactiveRef.current.style.transform = `scale(${coreScale.toFixed(3)})`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (reactiveRingRef.current) {
        reactiveRingRef.current.style.opacity = '0';
        reactiveRingRef.current.style.transform = 'scale(1)';
      }
      if (outerRingWrapRef.current) outerRingWrapRef.current.style.transform = 'scale(1)';
      if (waveARef.current) waveARef.current.style.transform = 'scale(1)';
      if (waveBRef.current) waveBRef.current.style.transform = 'scale(1)';
      if (waveCRef.current) waveCRef.current.style.transform = 'scale(1)';
      if (coreReactiveRef.current) coreReactiveRef.current.style.transform = 'scale(1)';
    };
  }, [audioSpectrumRef, animated, voiceActive]);

  const renderWaveformGroup = (groupKey: 'a' | 'b' | 'c') => {
    const groupAnim = animated
      ? groupKey === 'a'
        ? 'eon-mark-wave-a'
        : groupKey === 'b'
          ? 'eon-mark-wave-b'
          : 'eon-mark-wave-c'
      : '';
    const refForGroup =
      groupKey === 'a' ? waveARef : groupKey === 'b' ? waveBRef : waveCRef;

    return (
      <g key={groupKey} ref={refForGroup} style={{ transformOrigin: '32px 32px' }}>
        <g className={groupAnim}>
          {WAVEFORM_TICKS.filter((t) => t.group === groupKey).map((tick) => {
            const rad = (tick.angle * Math.PI) / 180;
            const x1 = 32 + Math.cos(rad) * tick.innerR;
            const y1 = 32 + Math.sin(rad) * tick.innerR;
            const x2 = 32 + Math.cos(rad) * tick.outerR;
            const y2 = 32 + Math.sin(rad) * tick.outerR;
            const strokeColor =
              tick.tone === 'cyan'
                ? '#67E8F9'
                : tick.tone === 'magenta'
                  ? '#F0ABFC'
                  : '#A855F7';

            return (
              <line
                key={tick.angle}
                x1={x1.toFixed(2)}
                y1={y1.toFixed(2)}
                x2={x2.toFixed(2)}
                y2={y2.toFixed(2)}
                stroke={strokeColor}
                strokeWidth={tick.width}
                strokeLinecap="round"
                strokeOpacity={tick.tone === 'cyan' ? 0.86 : tick.tone === 'magenta' ? 0.94 : 0.78}
              />
            );
          })}
        </g>
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <radialGradient id={obsidianBgId} cx="46%" cy="38%" r="64%">
          <stop offset="0%" stopColor="#181028" />
          <stop offset="58%" stopColor="#0A0812" />
          <stop offset="100%" stopColor="#060609" />
        </radialGradient>

        <linearGradient id={violetRingId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0ABFC" />
          <stop offset="46%" stopColor="#D946EF" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>

        <linearGradient id={cyanArcId} x1="8" y1="54" x2="56" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" stopOpacity="0.25" />
          <stop offset="48%" stopColor="#22D3EE" stopOpacity="0.92" />
          <stop offset="76%" stopColor="#67E8F9" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#D946EF" stopOpacity="0.4" />
        </linearGradient>

        <radialGradient id={coreBloomId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="28%" stopColor="#F5D0FE" stopOpacity="0.88" />
          <stop offset="56%" stopColor="#D946EF" stopOpacity="0.54" />
          <stop offset="82%" stopColor="#A855F7" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={cyanHaloId} cx="50%" cy="50%" r="50%">
          <stop offset="52%" stopColor="#22D3EE" stopOpacity="0" />
          <stop offset="76%" stopColor="#67E8F9" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={prismGradId} x1="25" y1="23" x2="39" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="38%" stopColor="#F5D0FE" />
          <stop offset="72%" stopColor="#D946EF" />
          <stop offset="100%" stopColor="#A855F7" />
        </linearGradient>

        <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.9" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Optional Concentric Loader Sonar Pulse Rings (Awakening Intro & Auth Hydrating) */}
      {pulse && animated && (
        <g>
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke={`url(#${violetRingId})`}
            strokeWidth="1.25"
            className="eon-mark-sonar-1"
          />
          <circle
            cx="32"
            cy="32"
            r="26"
            stroke="#67E8F9"
            strokeWidth="0.95"
            strokeOpacity="0.72"
            className="eon-mark-sonar-2"
          />
        </g>
      )}

      {/* Live Voice Audio-Reactive Outer Aura Ring (driven at 60fps with zero React re-renders) */}
      <circle
        ref={reactiveRingRef}
        cx="32"
        cy="32"
        r="27.8"
        stroke="#F0ABFC"
        strokeWidth="1.65"
        opacity="0"
        style={{ transformOrigin: '32px 32px' }}
      />

      {/* Matte Obsidian Base Disc */}
      <circle cx="32" cy="32" r="27.5" fill={`url(#${obsidianBgId})`} />
      <circle
        cx="32"
        cy="32"
        r="27.2"
        stroke={`url(#${violetRingId})`}
        strokeWidth="0.9"
        strokeOpacity="0.34"
      />

      {/* Subtle Iridescent Cyan Inner Atmosphere */}
      <circle cx="32" cy="32" r="22" fill={`url(#${cyanHaloId})`} />

      {/* Outer Precision Cosmic Ring with Segmented Orbital Arcs */}
      <g ref={outerRingWrapRef} style={{ transformOrigin: '32px 32px' }}>
        <circle
          cx="32"
          cy="32"
          r="24.2"
          stroke={`url(#${violetRingId})`}
          strokeWidth="1.35"
          strokeDasharray="34 8 24 8 34 8 24 8"
          strokeLinecap="round"
          strokeOpacity="0.88"
          className={animated ? 'eon-mark-orbit-cw' : undefined}
        />
      </g>

      {/* Secondary Counter-Rotating Cyan-Iridescent Cosmic Orbit */}
      <g className={animated ? 'eon-mark-orbit-ccw' : undefined}>
        <ellipse
          cx="32"
          cy="32"
          rx="26.4"
          ry="9.6"
          transform="rotate(32 32 32)"
          stroke={`url(#${cyanArcId})`}
          strokeWidth="1.15"
          strokeDasharray="38 18 14 22"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
        {/* Iridescent Orbital Node */}
        <circle cx="53.6" cy="45.5" r="1.45" fill="#67E8F9" />
      </g>

      {/* Primary Tilted Pinkish-Violet Cosmic Orbit Ellipse */}
      <g className={animated ? 'eon-mark-orbit-cw' : undefined}>
        <ellipse
          cx="32"
          cy="32"
          rx="27.6"
          ry="10.4"
          transform="rotate(-28 32 32)"
          stroke={`url(#${violetRingId})`}
          strokeWidth="1.45"
          strokeDasharray="56 14 16 14"
          strokeLinecap="round"
          strokeOpacity="0.92"
        />
        {/* Luminous Orbital Spark */}
        <circle cx="55.8" cy="19.3" r="2.7" fill="#D946EF" fillOpacity="0.38" />
        <circle cx="55.8" cy="19.3" r="1.35" fill="#FFF5FC" />
      </g>

      {/* 16-Element Radial Voice Waveform Ring */}
      {renderWaveformGroup('a')}
      {renderWaveformGroup('b')}
      {renderWaveformGroup('c')}

      {/* Inner Cybernetic Aperture Ring */}
      <circle
        cx="32"
        cy="32"
        r="11.2"
        fill="#060609"
        fillOpacity="0.88"
        stroke={`url(#${violetRingId})`}
        strokeWidth="1.15"
        strokeOpacity="0.72"
      />
      <circle
        cx="32"
        cy="32"
        r="9.4"
        stroke="#67E8F9"
        strokeWidth="0.65"
        strokeDasharray="6 4"
        strokeOpacity="0.58"
      />

      {/* Glowing Cybernetic Core */}
      <g ref={coreReactiveRef} style={{ transformOrigin: '32px 32px' }}>
        <g className={animated ? 'eon-mark-core-breath' : undefined}>
          {/* Ambient Violet-Magenta Bloom */}
          <circle cx="32" cy="32" r="13.5" fill={`url(#${coreBloomId})`} />

          {/* Faceted Cybernetic Diamond Prism */}
          <g filter={`url(#${glowFilterId})`}>
            <path
              d="M32 22.8 L39.2 32 L32 41.2 L24.8 32 Z"
              fill={`url(#${prismGradId})`}
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="0.7"
            />
            {/* Subtle Horizontal Acoustic Axis Slit */}
            <path
              d="M27.6 32 H36.4"
              stroke="#67E8F9"
              strokeWidth="0.9"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />
          </g>

          {/* Pure Radiant Singularity Center */}
          <circle cx="32" cy="32" r="3.2" fill="#FFFFFF" fillOpacity="0.96" />
          <circle cx="32" cy="32" r="4.6" stroke="#67E8F9" strokeWidth="0.75" strokeOpacity="0.72" />
        </g>
      </g>
    </svg>
  );
};

/**
 * Unified HELLO EON brand lockup pairing the bespoke animated cosmic-waveform
 * cybernetic core mark with crisp wide-tracked typography.
 */
export const HelloEonLogo: React.FC<HelloEonLogoProps> = ({
  variant = 'header',
  pulse = false,
  animated = true,
  className = '',
  audioSpectrumRef,
  voiceActive = false,
}) => {
  const isHero = variant === 'hero';
  const isModal = variant === 'modal';

  const markSize = isHero ? 64 : isModal ? 50 : 30;
  const markSizeClasses = isHero
    ? 'w-12 h-12 sm:w-16 sm:h-16'
    : isModal
      ? 'w-11 h-11 sm:w-12 sm:h-12'
      : 'w-[26px] h-[26px] sm:w-[30px] sm:h-[30px]';

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap select-none max-w-full ${
        isHero
          ? 'gap-3 sm:gap-5'
          : isModal
            ? 'gap-2.5 sm:gap-3.5'
            : 'gap-1.5 sm:gap-2'
      } ${className}`}
    >
      <HelloEonMark
        size={markSize}
        animated={animated}
        pulse={pulse || isHero}
        audioSpectrumRef={audioSpectrumRef}
        voiceActive={voiceActive}
        className={`${markSizeClasses} ${
          isHero
            ? 'drop-shadow-[0_0_18px_rgba(217,70,239,0.58)]'
            : isModal
              ? 'drop-shadow-[0_0_14px_rgba(217,70,239,0.52)]'
              : voiceActive
                ? 'drop-shadow-[0_2px_12px_rgba(232,121,249,0.72)]'
                : 'drop-shadow-[0_2px_10px_rgba(217,70,239,0.48)]'
        }`}
      />

      <span className="inline-flex items-baseline leading-none">
        {/* Separate drop-shadow wrapper from background-clip:text to prevent WebKit text clipping */}
        <span
          className={`inline-block ${
            isHero
              ? 'drop-shadow-[0_2px_16px_rgba(217,70,239,0.62)]'
              : 'drop-shadow-[0_2px_10px_rgba(4,3,10,0.92)] drop-shadow-[0_0_12px_rgba(217,70,239,0.45)]'
          }`}
        >
          <span
            className={`inline-block uppercase font-display font-extrabold tracking-[0.24em] pr-[0.06em] bg-gradient-to-br from-[#FFFFFF] via-[#F5D0FE] via-60% to-[#D946EF] bg-clip-text text-transparent ${
              isHero
                ? 'text-2xl sm:text-5xl'
                : isModal
                  ? 'text-[22px] sm:text-[28px]'
                  : 'text-[15px] sm:text-[17px]'
            }`}
          >
            EON
          </span>
        </span>
      </span>
    </span>
  );
};
