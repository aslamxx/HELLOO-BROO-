import React, { useId } from 'react';

interface HelloEonLogoProps {
  variant?: 'header' | 'hero';
  className?: string;
}

/**
 * Luminous HELLO EON futuristic UAI vector SVG logo:
 * - Left emblem: glowing pinkish-violet orbital ring enclosing three sharp horizontal
 *   light-bars forming a futuristic geometric E with a glowing magenta core node.
 * - Right wordmark: crisp wide-tracked silver-white uppercase HELLO (Space Grotesk 500, 0.28em)
 *   paired with bold metallic white-to-lavender gradient EON (800, 0.2em) + subtle neon violet glow.
 */
export const HelloEonLogo: React.FC<HelloEonLogoProps> = ({
  variant = 'header',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const ringGradId = `eon-ring-${uid}`;
  const barGradId = `eon-bar-${uid}`;
  const coreGradId = `eon-core-${uid}`;
  const glowFilterId = `eon-glow-${uid}`;

  const isHero = variant === 'hero';
  const emblemSize = isHero ? 56 : 36;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap select-none max-w-full ${
        isHero ? 'gap-2.5 sm:gap-5' : 'gap-2 sm:gap-3'
      } ${className}`}
    >
      {/* Left Emblem: Pinkish-Violet Orbital Ring + Geometric 3-Bar Light E + Magenta Core Node */}
      <svg
        width={emblemSize}
        height={emblemSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`shrink-0 overflow-visible ${
          isHero ? 'w-10 h-10 sm:w-14 sm:h-14' : 'w-8 h-8 sm:w-9 sm:h-9'
        }`}
        style={{
          filter: isHero
            ? 'drop-shadow(0 0 14px rgba(217, 70, 239, 0.58))'
            : 'drop-shadow(0 0 8px rgba(217, 70, 239, 0.45))',
        }}
      >
        <defs>
          <linearGradient id={ringGradId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E879F9" />
            <stop offset="52%" stopColor="#D946EF" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>

          <linearGradient id={barGradId} x1="18" y1="18" x2="48" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#F5D0FE" />
            <stop offset="100%" stopColor="#E879F9" />
          </linearGradient>

          <radialGradient id={coreGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#F0ABFC" />
            <stop offset="78%" stopColor="#D946EF" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
          </radialGradient>

          <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle Dark Obsidian Core Backing for High Contrast on Bright 3D Moments */}
        <circle cx="32" cy="32" r="25" fill="#060609" fillOpacity="0.82" />

        {/* Outer Technical Orbital Ring */}
        <circle
          cx="32"
          cy="32"
          r="26"
          stroke={`url(#${ringGradId})`}
          strokeWidth="1.9"
          strokeOpacity="0.92"
        />

        {/* Tilted Futuristic Orbital Arc */}
        <ellipse
          cx="32"
          cy="32"
          rx="29.5"
          ry="11.5"
          transform="rotate(-24 32 32)"
          stroke={`url(#${ringGradId})`}
          strokeWidth="1.35"
          strokeDasharray="48 16 14 14"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />

        {/* Cardinal Micro-Notches */}
        <line x1="32" y1="2.5" x2="32" y2="7.5" stroke="#E879F9" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="32" y1="56.5" x2="32" y2="61.5" stroke="#A855F7" strokeWidth="1.5" strokeLinecap="round" />

        {/* Three Sharp Horizontal Light-Bars Forming a Geometric E */}
        <g filter={`url(#${glowFilterId})`}>
          {/* Top Bar */}
          <polygon
            points="20,20 45,20 42.5,24.2 20,24.2"
            fill={`url(#${barGradId})`}
          />
          {/* Middle Bar (split by glowing magenta core node) */}
          <polygon
            points="20,29.9 40.5,29.9 38.4,34.1 20,34.1"
            fill={`url(#${barGradId})`}
          />
          {/* Bottom Bar */}
          <polygon
            points="20,39.8 45,39.8 42.5,44 20,44"
            fill={`url(#${barGradId})`}
          />
          {/* Precision Left Spine Accent */}
          <rect x="18.2" y="20" width="2.6" height="24" rx="1" fill="#E879F9" fillOpacity="0.82" />
        </g>

        {/* Glowing Magenta Core Node */}
        <circle cx="43.5" cy="32" r="7.5" fill={`url(#${coreGradId})`} opacity="0.82" />
        <circle cx="43.5" cy="32" r="3.1" fill="#FFFFFF" />
        <circle cx="43.5" cy="32" r="4.5" stroke="#E879F9" strokeWidth="1.1" strokeOpacity="0.9" />
      </svg>

      {/* Right Wordmark: HELLO (Space Grotesk 500, wide tracked) + EON (800, metallic white-to-lavender) */}
      <span
        className={`inline-flex items-baseline leading-none ${
          isHero ? 'gap-2 sm:gap-4' : 'gap-1.5 sm:gap-2.5'
        }`}
      >
        <span
          className={`uppercase text-[#E9E6F7] ${
            isHero ? 'text-xl sm:text-4xl' : 'text-[16px] sm:text-[21px]'
          }`}
          style={{
            fontFamily: '"Space Grotesk", "Plus Jakarta Sans", sans-serif',
            fontWeight: 500,
            letterSpacing: isHero ? '0.22em' : '0.24em',
            textShadow: '0 0 12px rgba(168, 85, 247, 0.28)',
          }}
        >
          HELLO
        </span>
        {/* Separate glow wrapper from background-clip:text to prevent iOS Safari WebKit invisible-text clipping bugs */}
        <span
          className="inline-block"
          style={{
            filter: isHero
              ? 'drop-shadow(0 0 14px rgba(217, 70, 239, 0.58))'
              : 'drop-shadow(0 0 10px rgba(217, 70, 239, 0.48))',
          }}
        >
          <span
            className={`inline-block uppercase pr-[0.06em] ${
              isHero ? 'text-2xl sm:text-5xl' : 'text-[19px] sm:text-[25px]'
            }`}
            style={{
              fontFamily: '"Space Grotesk", "Plus Jakarta Sans", sans-serif',
              fontWeight: 800,
              letterSpacing: '0.18em',
              backgroundImage:
                'linear-gradient(135deg, #FFFFFF 0%, #FAF5FF 36%, #F0ABFC 70%, #D946EF 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              color: 'transparent',
            }}
          >
            EON
          </span>
        </span>
      </span>
    </span>
  );
};
