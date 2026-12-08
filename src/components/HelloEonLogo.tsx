import React from 'react';

export interface HelloEonMarkProps {
  size?: number;
  animated?: boolean;
  pulse?: boolean;
  className?: string;
}

export interface HelloEonLogoProps {
  variant?: 'header' | 'modal' | 'hero';
  pulse?: boolean;
  className?: string;
}

/**
 * Compact crisp alabaster AEON architectural monogram.
 */
export const HelloEonMark: React.FC<HelloEonMarkProps> = ({
  pulse = false,
  className = '',
}) => {
  return (
    <span
      aria-label="AEON"
      className={`inline-flex items-center font-display text-[11px] font-semibold uppercase tracking-[0.26em] text-[#F4F4F6] leading-none whitespace-nowrap select-none shrink-0 ${
        pulse ? 'animate-pulse' : ''
      } ${className}`}
    >
      AEON
    </span>
  );
};

/**
 * Razor-sharp solid alabaster (#F4F4F6) architectural AEON wordmark.
 * Header variant: 13px, font-weight 600, letter-spacing 0.28em, zero glow/shadow.
 */
export const HelloEonLogo: React.FC<HelloEonLogoProps> = ({
  variant = 'header',
  pulse = false,
  className = '',
}) => {
  const typographyClass =
    variant === 'hero'
      ? 'text-[28px] sm:text-[32px] font-semibold tracking-[0.28em]'
      : variant === 'modal'
        ? 'text-[22px] font-semibold tracking-[0.28em]'
        : 'text-[13px] font-semibold tracking-[0.28em]';

  return (
    <span
      className={`inline-flex items-center font-display uppercase text-[#F4F4F6] leading-none whitespace-nowrap select-none ${typographyClass} ${
        pulse ? 'animate-pulse' : ''
      } ${className}`}
    >
      AEON
    </span>
  );
};

export const AeonLogo = HelloEonLogo;
export const AeonMark = HelloEonMark;
