import React from 'react';

interface EmblemProps {
  className?: string;
}

export const StageOrbEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.65" />
    <ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-28 12 12)" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="2.6" fill="currentColor" />
  </svg>
);

export const ChatPulseEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 6.5C5 5.12 6.12 4 7.5 4h9C17.88 4 19 5.12 19 6.5v7c0 1.38-1.12 2.5-2.5 2.5H11l-4 3.5V16H7.5C6.12 16 5 14.88 5 13.5v-7Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M8.5 10h2l1.2-2.2 1.6 4.4 1.2-2.2h1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const GmailEnvelopeEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M4.5 7l7.5 5.5L19.5 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PlannerGridEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="4.5" width="16" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M4 9.5h16M10 9.5v10" stroke="currentColor" strokeWidth="1.5" />
    <path d="M13 13.5h4M13 16.5h2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const RoomMatrixEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="16.75" cy="16.75" r="3.25" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

export const ExploreCompassEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M15.6 8.4l-2.2 5-5 2.2 2.2-5 5-2.2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
  </svg>
);

export const BrainLatticeEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="5.5" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="6" cy="12" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="18" cy="12" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="18.5" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    <path d="M12 7.5v2.9M12 13.6v2.9M8 12h2.4M13.6 12H16M7.4 10.6l3.2-3.7M16.6 10.6l-3.2-3.7M7.4 13.4l3.2 3.7M16.6 13.4l-3.2 3.7" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.82" />
  </svg>
);

export const SoundWaveEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 10v4M8.25 7.5v9M12 5v14M15.75 8v8M19.5 10.5v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const SkillsPortalEmblem: React.FC<EmblemProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M3.5 9h17" stroke="currentColor" strokeWidth="1.4" />
    <path d="M10 14l2-2 2 2m-2-2v4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
