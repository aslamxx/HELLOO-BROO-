import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AeonPedestalMode,
  AssistantChoreographySnapshot,
  AssistantChoreographyState,
} from '../types/eon';

export const PEDESTAL_MODE_ORDER: readonly AeonPedestalMode[] = ['pulse', 'unknot', 'spark'];

export const PEDESTAL_MODE_META: Record<
  AeonPedestalMode,
  {
    label: string;
    accentHex: string;
    shortDesc: string;
    systemDirective: string;
  }
> = {
  pulse: {
    label: 'Pulse',
    accentHex: '#38BDF8',
    shortDesc: 'Fast, crisp executive briefings',
    systemDirective:
      'CONVERSATIONAL VIBE — PULSE MODE: Deliver fast, crisp, high-signal executive briefings. Lead with the bottom line, tighten phrasing to essentials, and eliminate filler.',
  },
  unknot: {
    label: 'Unknot',
    accentHex: '#A855F7',
    shortDesc: 'Calm, reflective thinking partner',
    systemDirective:
      'CONVERSATIONAL VIBE — UNKNOT MODE: Adopt a slower, calm, grounded, reflective thinking-partner cadence. Help untangle complexity step by step with thoughtful clarifying questions.',
  },
  spark: {
    label: 'Spark',
    accentHex: '#D946EF',
    shortDesc: 'Energetic, exploratory brainstorming',
    systemDirective:
      'CONVERSATIONAL VIBE — SPARK MODE: Bring energetic, exploratory brainstorming momentum. Offer surprising angles, crisp creative leaps, and vivid concrete ideas while staying grounded.',
  },
};

export interface AssistantSessionContextValue {
  assistantState: AssistantChoreographyState;
  pedestalMode: AeonPedestalMode;
  pedestalHovered: boolean;
  speakerMuted: boolean;
  audioReady: boolean;
  thinkingPulseNonce: number;
  bargeInNonce: number;
  sparkPulseNonce: number;
  memoryFilamentNonce: number;
  /** Mutable 60fps mirror consumed inside Three.js rAF without React re-renders */
  choreographyRef: React.MutableRefObject<AssistantChoreographySnapshot>;
  setAssistantState: (next: AssistantChoreographyState) => void;
  setPedestalMode: (mode: AeonPedestalMode) => void;
  cyclePedestalMode: () => AeonPedestalMode;
  setPedestalHovered: (hovered: boolean) => void;
  setSpeakerMuted: (muted: boolean) => void;
  toggleSpeakerMuted: () => void;
  setAudioReady: (ready: boolean) => void;
  triggerThinkingPulse: () => void;
  triggerSparkPulse: () => void;
  triggerMemoryFilament: () => void;
  notifyBargeIn: () => void;
}

const AssistantSessionContext = createContext<AssistantSessionContextValue | null>(null);

export const AssistantSessionProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [assistantState, setAssistantStateRaw] =
    useState<AssistantChoreographyState>('IDLE_LANDING');
  const [pedestalMode, setPedestalModeRaw] = useState<AeonPedestalMode>('unknot');
  const [pedestalHovered, setPedestalHoveredRaw] = useState(false);
  const [speakerMuted, setSpeakerMutedRaw] = useState(false);
  const [audioReady, setAudioReady] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext
    );
  });
  const [thinkingPulseNonce, setThinkingPulseNonce] = useState(0);
  const [bargeInNonce, setBargeInNonce] = useState(0);
  const [sparkPulseNonce, setSparkPulseNonce] = useState(0);
  const [memoryFilamentNonce, setMemoryFilamentNonce] = useState(0);

  const choreographyRef = useRef<AssistantChoreographySnapshot>({
    state: 'IDLE_LANDING',
    pedestalMode: 'unknot',
    pedestalModeChangedAtMs: -10_000,
    pedestalHovered: false,
    thinkingPulseAtMs: -10_000,
    sparkPulseAtMs: -10_000,
    memoryFilamentAtMs: -10_000,
    bargeInNonce: 0,
    speakerMuted: false,
    pedestalScreenX: 0,
    pedestalScreenY: 0,
  });

  const triggerThinkingPulse = useCallback(() => {
    choreographyRef.current.thinkingPulseAtMs = performance.now();
    setThinkingPulseNonce((n) => n + 1);
  }, []);

  const triggerSparkPulse = useCallback(() => {
    choreographyRef.current.sparkPulseAtMs = performance.now();
    setSparkPulseNonce((n) => n + 1);
  }, []);

  const triggerMemoryFilament = useCallback(() => {
    choreographyRef.current.memoryFilamentAtMs = performance.now();
    setMemoryFilamentNonce((n) => n + 1);
  }, []);

  const setAssistantState = useCallback((next: AssistantChoreographyState) => {
    const prev = choreographyRef.current.state;
    choreographyRef.current.state = next;
    if (next === 'THINKING' && prev !== 'THINKING') {
      choreographyRef.current.thinkingPulseAtMs = performance.now();
      setThinkingPulseNonce((n) => n + 1);
    }
    setAssistantStateRaw((curr) => (curr === next ? curr : next));
  }, []);

  const setPedestalMode = useCallback((mode: AeonPedestalMode) => {
    choreographyRef.current.pedestalMode = mode;
    choreographyRef.current.pedestalModeChangedAtMs = performance.now();
    setPedestalModeRaw(mode);
  }, []);

  const cyclePedestalMode = useCallback((): AeonPedestalMode => {
    const curr = choreographyRef.current.pedestalMode;
    const idx = PEDESTAL_MODE_ORDER.indexOf(curr);
    const next = PEDESTAL_MODE_ORDER[(idx + 1) % PEDESTAL_MODE_ORDER.length];
    choreographyRef.current.pedestalMode = next;
    choreographyRef.current.pedestalModeChangedAtMs = performance.now();
    setPedestalModeRaw(next);
    return next;
  }, []);

  const setPedestalHovered = useCallback((hovered: boolean) => {
    choreographyRef.current.pedestalHovered = hovered;
    setPedestalHoveredRaw((prev) => (prev === hovered ? prev : hovered));
  }, []);

  const setSpeakerMuted = useCallback((muted: boolean) => {
    choreographyRef.current.speakerMuted = muted;
    setSpeakerMutedRaw(muted);
  }, []);

  const toggleSpeakerMuted = useCallback(() => {
    setSpeakerMutedRaw((prev) => {
      const next = !prev;
      choreographyRef.current.speakerMuted = next;
      return next;
    });
  }, []);

  const notifyBargeIn = useCallback(() => {
    choreographyRef.current.bargeInNonce += 1;
    choreographyRef.current.state = 'LISTENING';
    setBargeInNonce((n) => n + 1);
    setAssistantStateRaw('LISTENING');
  }, []);

  const value = useMemo<AssistantSessionContextValue>(
    () => ({
      assistantState,
      pedestalMode,
      pedestalHovered,
      speakerMuted,
      audioReady,
      thinkingPulseNonce,
      bargeInNonce,
      sparkPulseNonce,
      memoryFilamentNonce,
      choreographyRef,
      setAssistantState,
      setPedestalMode,
      cyclePedestalMode,
      setPedestalHovered,
      setSpeakerMuted,
      toggleSpeakerMuted,
      setAudioReady,
      triggerThinkingPulse,
      triggerSparkPulse,
      triggerMemoryFilament,
      notifyBargeIn,
    }),
    [
      assistantState,
      pedestalMode,
      pedestalHovered,
      speakerMuted,
      audioReady,
      thinkingPulseNonce,
      bargeInNonce,
      sparkPulseNonce,
      memoryFilamentNonce,
      setAssistantState,
      setPedestalMode,
      cyclePedestalMode,
      setPedestalHovered,
      setSpeakerMuted,
      toggleSpeakerMuted,
      triggerThinkingPulse,
      triggerSparkPulse,
      triggerMemoryFilament,
      notifyBargeIn,
    ]
  );

  return (
    <AssistantSessionContext.Provider value={value}>
      {children}
    </AssistantSessionContext.Provider>
  );
};

export function useAssistantSession(): AssistantSessionContextValue {
  const ctx = useContext(AssistantSessionContext);
  if (!ctx) {
    throw new Error('useAssistantSession must be used inside AssistantSessionProvider');
  }
  return ctx;
}
