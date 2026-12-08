import type { WelcomeGreetingStyle } from '../types/eon';

export interface WelcomeGreetingPreset {
  id: WelcomeGreetingStyle;
  label: string;
  description: string;
  previewLine: string;
}

export const WELCOME_GREETING_PRESETS: readonly WelcomeGreetingPreset[] = [
  {
    id: 'classic',
    label: 'Classic AEON',
    description: 'Signature calm AEON welcome',
    previewLine: 'Welcome back. I am AEON. Unlimited voice, living memory.',
  },
  {
    id: 'personal',
    label: 'Warm & Personal',
    description: 'Friendly greeting using your handle',
    previewLine: 'Welcome back, {name}. Everything is tuned and ready whenever you are.',
  },
  {
    id: 'executive',
    label: 'Executive Command',
    description: 'Crisp executive status briefing',
    previewLine: 'Welcome back, {name}. All systems are online and standing by for your command.',
  },
  {
    id: 'genz',
    label: 'Chill Gen-Z',
    description: 'Relaxed modern energy, zero cringe',
    previewLine: 'Welcome back, {name}. AEON is locked in. What are we building today?',
  },
  {
    id: 'funny',
    label: 'Witty & Playful',
    description: 'Lighthearted humor on arrival',
    previewLine: 'Welcome back. I kept the universe from imploding while you were gone. Mostly.',
  },
  {
    id: 'minimal',
    label: 'Minimal & Crisp',
    description: 'Ultra-short instant ready chime',
    previewLine: 'Welcome back. AEON online.',
  },
];

export const VALID_WELCOME_GREETING_STYLES: readonly WelcomeGreetingStyle[] =
  WELCOME_GREETING_PRESETS.map((p) => p.id);

function extractSpokenName(userHandle?: string): string | null {
  if (!userHandle) return null;
  const cleaned = userHandle.trim().slice(0, 24);
  if (!cleaned || /^explorer(?:-\d+)?$/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function resolveWelcomeGreetingMessage(
  style: WelcomeGreetingStyle | undefined,
  userHandle?: string
): string {
  const safeStyle: WelcomeGreetingStyle =
    style && VALID_WELCOME_GREETING_STYLES.includes(style) ? style : 'classic';
  const spokenName = extractSpokenName(userHandle);

  switch (safeStyle) {
    case 'personal':
      return spokenName
        ? `Welcome back, ${spokenName}. Everything is tuned and ready whenever you are.`
        : 'Welcome back. Everything is tuned and ready whenever you are.';
    case 'executive':
      return spokenName
        ? `Welcome back, ${spokenName}. All systems are online and standing by for your command.`
        : 'Welcome back. All systems are online and standing by for your command.';
    case 'genz':
      return spokenName
        ? `Welcome back, ${spokenName}. AEON is locked in. What are we building today?`
        : 'Welcome back. AEON is locked in. What are we building today?';
    case 'funny':
      return 'Welcome back. I kept the universe from imploding while you were gone. Mostly.';
    case 'minimal':
      return 'Welcome back. AEON online.';
    case 'classic':
    default:
      return 'Welcome back. I am AEON. Unlimited voice, living memory.';
  }
}
