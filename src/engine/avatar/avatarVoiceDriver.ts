import type {
  AudioSpectrumFrame,
  AvatarBehaviorState,
  AvatarDebugEmotionMode,
  AvatarDebugVisemeId,
  AvatarSentiment,
} from '../../types/eon';

export interface AvatarExpressionOutput {
  // Multi-band formant lip-sync ARKit viseme weights
  jawOpen: number;
  mouthLowerDown: number;
  mouthUpperUp: number;
  mouthWide: number;
  mouthStretch: number;
  mouthFunnel: number;
  mouthPucker: number;
  mouthClose: number;
  mouthPress: number;
  visemeAA: number;
  visemeEE: number;
  visemeOO: number;

  // Expressive sentiment & emotion preset weights (0.6s cross-faded, non-clipping)
  eyeBlink: number;
  eyeWide: number;
  eyeSquint: number;
  browLift: number;
  browInnerUp: number;
  browOuterUp: number;
  browFurrow: number;
  cheekSquint: number;
  mouthFrown: number;
  smileSubtle: number;

  // Posture, breathing & ambient energy
  headPitch: number;
  headYaw: number;
  headRoll: number;
  breathOffset: number;
  breathPhase: number;
  energyIntensity: number;
  rimIntensity: number;
  scanSpeed: number;
  eyeIntensity: number;
  speechEnergy: number;
  syllablePulse: number;
  nodImpulse: number;
  torsoLean: number;
  bodySway: number;
  sentiment: AvatarSentiment;
  resolvedEmotion: string;
}

export interface AvatarDriverDebugInput {
  emotionOverride?: AvatarDebugEmotionMode;
  activeViseme?: { id: AvatarDebugVisemeId; weight: number } | null;
}

interface EmotionPreset {
  smile: number;
  cheekSquint: number;
  browInnerUp: number;
  browOuterUp: number;
  browDown: number;
  eyeWide: number;
  eyeSquint: number;
  mouthFrown: number;
  headRoll: number;
  headPitch: number;
}

/**
 * Balanced, photorealistic, non-clipping ARKit blendshape presets across all
 * conversation states (`neutral`, `happy`, `curious`, `empathetic`, `focused`,
 * `listening`, `speaking`, and `excited`).
 */
const EMOTION_PRESETS: Record<AvatarSentiment, EmotionPreset> = {
  neutral: {
    smile: 0.10,
    cheekSquint: 0.04,
    browInnerUp: 0.05,
    browOuterUp: 0.04,
    browDown: 0.0,
    eyeWide: 0.04,
    eyeSquint: 0.02,
    mouthFrown: 0.0,
    headRoll: 0.0,
    headPitch: 0.0,
  },
  happy: {
    smile: 0.44,
    cheekSquint: 0.34,
    browInnerUp: 0.10,
    browOuterUp: 0.16,
    browDown: 0.0,
    eyeWide: 0.06,
    eyeSquint: 0.22,
    mouthFrown: 0.0,
    headRoll: 0.022,
    headPitch: -0.008,
  },
  curious: {
    smile: 0.14,
    cheekSquint: 0.06,
    browInnerUp: 0.34,
    browOuterUp: 0.28,
    browDown: 0.0,
    eyeWide: 0.24,
    eyeSquint: 0.0,
    mouthFrown: 0.0,
    headRoll: 0.045,
    headPitch: -0.015,
  },
  empathetic: {
    smile: 0.12,
    cheekSquint: 0.08,
    browInnerUp: 0.40,
    browOuterUp: 0.06,
    browDown: 0.06,
    eyeWide: 0.06,
    eyeSquint: 0.14,
    mouthFrown: 0.16,
    headRoll: -0.038,
    headPitch: 0.020,
  },
  focused: {
    smile: 0.03,
    cheekSquint: 0.06,
    browInnerUp: 0.04,
    browOuterUp: 0.0,
    browDown: 0.36,
    eyeWide: 0.0,
    eyeSquint: 0.24,
    mouthFrown: 0.06,
    headRoll: -0.010,
    headPitch: 0.016,
  },
  listening: {
    smile: 0.18,
    cheekSquint: 0.10,
    browInnerUp: 0.22,
    browOuterUp: 0.18,
    browDown: 0.0,
    eyeWide: 0.16,
    eyeSquint: 0.05,
    mouthFrown: 0.0,
    headRoll: 0.030,
    headPitch: 0.018,
  },
  speaking: {
    smile: 0.16,
    cheekSquint: 0.12,
    browInnerUp: 0.18,
    browOuterUp: 0.16,
    browDown: 0.04,
    eyeWide: 0.12,
    eyeSquint: 0.08,
    mouthFrown: 0.0,
    headRoll: 0.012,
    headPitch: -0.008,
  },
  excited: {
    smile: 0.52,
    cheekSquint: 0.42,
    browInnerUp: 0.28,
    browOuterUp: 0.30,
    browDown: 0.0,
    eyeWide: 0.26,
    eyeSquint: 0.16,
    mouthFrown: 0.0,
    headRoll: 0.025,
    headPitch: -0.020,
  },
};

/**
 * Deterministic sentiment classifier for AEON voice transcripts & chat replies,
 * mapping conversation state into balanced ARKit facial expressions.
 */
export function detectAvatarSentiment(
  text: string,
  state: AvatarBehaviorState
): AvatarSentiment {
  const clean = (text || '').trim().toLowerCase();
  if (clean.length > 0) {
    if (
      /\b(awesome|amazing|fantastic|brilliant|congrats|congratulations|woohoo|celebrate|love it|incredible|exciting|excited|yay)\b|!{2,}/.test(
        clean
      )
    ) {
      return 'excited';
    }
    if (
      /\b(sorry|apologize|unfortunately|tough|difficult|stressful|worried|hang in there|i understand|here for you|take care|hope you feel|frustrating)\b/.test(
        clean
      )
    ) {
      return 'empathetic';
    }
    if (
      /\b(happy|glad|great|wonderful|welcome|pleasure|delighted|good morning|good evening|hello|hi there|nice|thank you|thanks|done|ready|scheduled|saved)\b/.test(
        clean
      )
    ) {
      return 'happy';
    }
    if (
      /\?|\b(curious|interesting|wonder|let me check|what if|would you like|shall i|how about|which one|tell me more)\b/.test(
        clean
      )
    ) {
      return 'curious';
    }
    if (
      /\b(analyzing|calculating|summary|schedule|deadline|priority|important|focus|plan|strategy|warning|error|alert|failed)\b/.test(
        clean
      )
    ) {
      return 'focused';
    }
  }

  if (state === 'thinking') return 'focused';
  if (state === 'listening') return 'listening';
  if (state === 'speaking') return 'speaking';
  if (state === 'high_energy') return 'excited';
  return 'neutral';
}

function expDamp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Frame-rate independent asymmetric spring/lerp smoothing:
 * - Fast attack (0.45 lerp at 60Hz) on syllable onset
 * - Smooth release (0.20 lerp at 60Hz) on decay
 */
function asymmetricVisemeLerp(current: number, target: number, dt: number): number {
  const k = target > current ? 0.45 : 0.20;
  const alpha = 1 - Math.pow(1 - k, dt * 60);
  return current + (target - current) * Math.min(1, Math.max(0, alpha));
}

export class AvatarVoiceDriver {
  private current: AvatarExpressionOutput = {
    jawOpen: 0,
    mouthLowerDown: 0,
    mouthUpperUp: 0,
    mouthWide: 0,
    mouthStretch: 0,
    mouthFunnel: 0,
    mouthPucker: 0,
    mouthClose: 0,
    mouthPress: 0,
    visemeAA: 0,
    visemeEE: 0,
    visemeOO: 0,
    eyeBlink: 0,
    eyeWide: 0.04,
    eyeSquint: 0.02,
    browLift: 0.05,
    browInnerUp: 0.05,
    browOuterUp: 0.04,
    browFurrow: 0,
    cheekSquint: 0.04,
    mouthFrown: 0,
    smileSubtle: 0.10,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    breathOffset: 0,
    breathPhase: 0.5,
    energyIntensity: 0.25,
    rimIntensity: 0.58,
    scanSpeed: 0.5,
    eyeIntensity: 1.0,
    speechEnergy: 0,
    syllablePulse: 0,
    nodImpulse: 0,
    torsoLean: 0,
    bodySway: 0,
    sentiment: 'neutral',
    resolvedEmotion: 'neutral',
  };

  private nextBlinkAt = 3.2;
  private blinkTimer = 0;
  private prevVocalEnv = 0;
  private cadencePhase = 0;

  /** Smoothly resets mouth/jaw viseme weights to closed neutral on barge-in interruption */
  resetMouthWeights() {
    this.current.jawOpen *= 0.25;
    this.current.mouthLowerDown *= 0.25;
    this.current.mouthUpperUp *= 0.25;
    this.current.mouthStretch *= 0.25;
    this.current.mouthWide *= 0.25;
    this.current.mouthFunnel *= 0.25;
    this.current.mouthPucker *= 0.25;
    this.current.mouthClose = 0;
    this.current.mouthPress = 0;
    this.current.visemeAA *= 0.25;
    this.current.visemeEE *= 0.25;
    this.current.visemeOO *= 0.25;
    this.current.speechEnergy = 0;
    this.current.syllablePulse = 0;
    this.prevVocalEnv = 0;
  }

  update(
    dt: number,
    elapsed: number,
    state: AvatarBehaviorState,
    spectrum: AudioSpectrumFrame,
    fftSensitivity: number,
    reducedMotion: boolean,
    syncMouthToVoice = true,
    sentiment: AvatarSentiment = 'neutral',
    debugInput?: AvatarDriverDebugInput
  ): AvatarExpressionOutput {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const gain = Math.max(0.4, Math.min(2.2, fftSensitivity));

    // Organic procedural eye blink cycle (3.0s - 5.0s natural interval, 150ms curve)
    let blinkTarget = 0;
    if (!reducedMotion) {
      if (elapsed >= this.nextBlinkAt) {
        this.blinkTimer = 0.15;
        this.nextBlinkAt = elapsed + 3.0 + Math.random() * 2.0;
      }
      if (this.blinkTimer > 0) {
        this.blinkTimer = Math.max(0, this.blinkTimer - safeDt);
        const phase = 1 - this.blinkTimer / 0.15;
        blinkTarget = Math.sin(phase * Math.PI);
      }
    }

    // ------------------------------------------------------------------
    // 1. MULTI-BAND FORMANT LIP-SYNC (AnalyserNode fftSize=512 bands)
    // ------------------------------------------------------------------
    const activeViseme = debugInput?.activeViseme ?? null;
    const hasAgentAudio = spectrum.agent > 0.015;
    const isSpeaking =
      state === 'speaking' ||
      (state === 'high_energy' && spectrum.agent > 0.025) ||
      hasAgentAudio ||
      Boolean(activeViseme && activeViseme.weight > 0.01);

    const agentEnergy = Math.min(1, spectrum.agent * gain);
    const micEnergy = Math.min(1, spectrum.mic * gain);

    // Formant energies (populated by MultiBandFftAnalyzer fftSize=512 or fallback)
    const fOpen = Math.min(
      1,
      (spectrum.openVowel ?? (spectrum.agentMid * 0.72 + spectrum.agentBass * 0.35)) * gain
    );
    const fRound = Math.min(
      1,
      (spectrum.roundVowel ??
        Math.max(0, spectrum.agentBass * 0.85 - spectrum.agentTreble * 0.45)) * gain
    );
    const fWide = Math.min(
      1,
      (spectrum.wideVowel ?? (spectrum.agentTreble * 0.65 + spectrum.sibilance * 0.45)) * gain
    );
    const fCons = Math.min(
      1,
      (spectrum.consonantBurst ?? spectrum.sibilance) * gain
    );

    const rawVocalEnv = isSpeaking
      ? Math.min(
          1,
          Math.max(
            activeViseme ? activeViseme.weight * 0.85 : 0,
            (fOpen * 0.52 + fRound * 0.24 + fWide * 0.24 + fCons * 0.16) * 1.15
          )
        )
      : 0;

    // Real FFT syllable peak transient detector for rhythmic nods & vocal rim pulses
    const vocalDelta = Math.max(0, rawVocalEnv - this.prevVocalEnv);
    this.prevVocalEnv = expDamp(this.prevVocalEnv, rawVocalEnv, 12, safeDt);
    const rawSyllablePulse = isSpeaking
      ? Math.min(1, vocalDelta * 5.0 + rawVocalEnv * 0.40)
      : state === 'listening'
        ? Math.min(0.45, micEnergy * 0.45)
        : 0;

    const mouthActive = (syncMouthToVoice && isSpeaking) || Boolean(activeViseme);

    // Distinct ARKit formant viseme targets (balanced photorealistic ranges)
    let rawJaw = 0;
    let rawLowerDown = 0;
    let rawUpperUp = 0;
    let rawFunnel = 0;
    let rawPucker = 0;
    let rawStretch = 0;
    let rawWideSmile = 0;
    let rawClose = 0;
    let rawPress = 0;

    if (mouthActive && hasAgentAudio) {
      // Open vowels (300-900 Hz): jawOpen capped strictly at 0.72 + mouthLowerDownLeft/Right
      rawJaw = Math.min(0.72, Math.max(0, fOpen * 0.82 - fCons * 0.24) * 0.92);
      rawLowerDown = Math.min(0.58, fOpen * 0.68);
      rawUpperUp = Math.min(0.26, fOpen * 0.28 + fWide * 0.16);

      // Rounded vowels "O / U" (400-800 Hz with low HF ratio): mouthFunnel + mouthPucker
      rawFunnel = Math.min(0.66, fRound * 0.74);
      rawPucker = Math.min(0.56, Math.max(0, fRound - fOpen * 0.25) * 0.72);

      // Wide vowels "E / I" (1.5-3.5 kHz): mouthStretchLeft/Right + subtle mouthSmileLeft/Right
      rawStretch = Math.min(0.58, fWide * 0.68);
      rawWideSmile = Math.min(0.24, fWide * 0.26);

      // Bilabial / sibilant consonants ("M / B / P / S", >3.5 kHz bursts): brief mouthClose + mouthPress
      const burstClose = fCons > 0.18 ? Math.min(0.62, (fCons - 0.14) * 0.88) : 0;
      const interSyllableClose =
        rawJaw < 0.08 && agentEnergy > 0.025 ? Math.min(0.38, (0.08 - rawJaw) * 4.2) : 0;
      rawClose = Math.max(burstClose, interSyllableClose);
      rawPress = Math.min(0.56, rawClose * 0.88 + (fCons > 0.24 ? (fCons - 0.24) * 0.45 : 0));

      // Suppress jaw opening briefly during crisp bilabial/sibilant consonant closure
      if (rawClose > 0.25) {
        rawJaw *= Math.max(0.18, 1 - rawClose * 0.85);
      }
    }

    // Layer explicit Debug HUD vowel/viseme trigger cleanly (if active)
    if (activeViseme && activeViseme.weight > 0.005) {
      const w = Math.min(1, Math.max(0, activeViseme.weight));
      if (activeViseme.id === 'AH') {
        rawJaw = Math.max(rawJaw, 0.66 * w);
        rawLowerDown = Math.max(rawLowerDown, 0.50 * w);
        rawUpperUp = Math.max(rawUpperUp, 0.20 * w);
      } else if (activeViseme.id === 'OH') {
        rawJaw = Math.max(rawJaw, 0.44 * w);
        rawFunnel = Math.max(rawFunnel, 0.64 * w);
        rawPucker = Math.max(rawPucker, 0.36 * w);
      } else if (activeViseme.id === 'OO') {
        rawJaw = Math.max(rawJaw, 0.22 * w);
        rawFunnel = Math.max(rawFunnel, 0.46 * w);
        rawPucker = Math.max(rawPucker, 0.68 * w);
      } else if (activeViseme.id === 'EE') {
        rawJaw = Math.max(rawJaw, 0.24 * w);
        rawStretch = Math.max(rawStretch, 0.62 * w);
        rawWideSmile = Math.max(rawWideSmile, 0.28 * w);
        rawUpperUp = Math.max(rawUpperUp, 0.16 * w);
      } else if (activeViseme.id === 'MBP') {
        rawJaw = Math.min(rawJaw, 0.04);
        rawClose = Math.max(rawClose, 0.62 * w);
        rawPress = Math.max(rawPress, 0.60 * w);
      }
    }

    // Strict physiological cap on jawOpen (<= 0.72)
    rawJaw = Math.min(0.72, Math.max(0, rawJaw));

    const motionScale = reducedMotion ? 0.18 : 1.0;
    this.cadencePhase += safeDt * (isSpeaking ? 1.65 + rawVocalEnv * 4.4 : 0.72) * motionScale;

    // ------------------------------------------------------------------
    // 2. EXPRESSIVE SENTIMENT & EMOTION BLENDING (0.6s smooth cross-fade)
    // ------------------------------------------------------------------
    const emotionOverride = debugInput?.emotionOverride ?? 'auto';
    const resolvedEmotion: AvatarSentiment =
      emotionOverride !== 'auto'
        ? emotionOverride
        : sentiment !== 'neutral'
          ? sentiment
          : state === 'listening'
            ? 'listening'
            : state === 'speaking'
              ? 'speaking'
              : state === 'thinking'
                ? 'focused'
                : state === 'high_energy'
                  ? 'excited'
                  : 'neutral';

    const preset = EMOTION_PRESETS[resolvedEmotion] ?? EMOTION_PRESETS.neutral;

    let targetPitch = preset.headPitch * motionScale;
    let targetYaw = 0;
    let targetRoll = preset.headRoll * motionScale;
    let targetEnergy = 0.24;
    let targetRim = 0.58;
    let targetScan = 0.45;
    let targetEye = 1.05;
    let targetNod = 0;
    let targetTorsoLean = 0;
    let targetBodySway = Math.sin(elapsed * 0.56) * 0.010 * motionScale;

    if (state === 'idle') {
      targetPitch += Math.sin(elapsed * 0.42) * 0.022 * motionScale;
      targetYaw = Math.sin(elapsed * 0.27) * 0.042 * motionScale;
      targetRoll += Math.cos(elapsed * 0.31) * 0.014 * motionScale;
      targetEnergy = 0.24;
      targetRim = 0.58 + (Math.sin(elapsed * 1.15) * 0.5 + 0.5) * 0.14;
      targetScan = 0.42;
      targetEye = 1.05;
      targetNod = Math.sin(elapsed * 0.48) * 0.005 * motionScale;
      targetTorsoLean = Math.sin(elapsed * 0.38) * 0.004 * motionScale;
    } else if (state === 'listening') {
      targetPitch += (0.018 + micEnergy * 0.016) * motionScale;
      targetYaw = Math.sin(elapsed * 0.52) * 0.026 * motionScale;
      // Subtle attentive 2.5° micro-head tilt (0.044 rad) while listening to the user
      targetRoll += (0.044 + micEnergy * 0.010) * motionScale;
      targetEnergy = 0.48 + micEnergy * 0.52;
      targetRim = 0.88 + micEnergy * 0.65;
      targetScan = 0.72 + micEnergy * 0.5;
      targetEye = 1.25 + micEnergy * 0.45;
      targetNod = (0.008 + micEnergy * 0.016) * motionScale;
      targetTorsoLean = (0.012 + micEnergy * 0.010) * motionScale;
      targetBodySway = (Math.sin(elapsed * 0.64) * 0.008 + micEnergy * 0.007) * motionScale;
    } else if (state === 'thinking') {
      targetPitch += -0.026 * motionScale;
      targetYaw = Math.sin(elapsed * 0.62) * 0.058 * motionScale;
      targetRoll += -0.016 * motionScale;
      targetEnergy = 0.72;
      targetRim = 1.08 + Math.sin(elapsed * 3.1) * 0.16;
      targetScan = 1.35;
      targetEye = 1.45;
      targetNod = -0.010 * motionScale;
      targetTorsoLean = -0.008 * motionScale;
      targetBodySway = Math.sin(elapsed * 0.46) * 0.011 * motionScale;
    } else if (state === 'speaking') {
      const cadenceNod = Math.sin(this.cadencePhase) * 0.013 * (0.35 + rawVocalEnv * 0.65);
      const trebleChinLift = -Math.min(1, spectrum.agentTreble * gain * 1.1) * 0.012;
      targetPitch += (Math.sin(elapsed * 0.95) * 0.014 + trebleChinLift) * motionScale;
      targetYaw =
        (Math.sin(elapsed * 0.68) * 0.040 + Math.sin(this.cadencePhase * 0.52) * 0.026 * rawVocalEnv) *
        motionScale;
      targetRoll +=
        (Math.cos(elapsed * 0.78) * 0.014 + Math.cos(this.cadencePhase * 0.62) * 0.012 * rawVocalEnv) *
        motionScale;
      targetEnergy = 0.58 + agentEnergy * 0.55;
      targetRim = 0.96 + agentEnergy * 0.85 + rawSyllablePulse * 0.28;
      targetScan = 0.9 + agentEnergy * 0.65;
      targetEye = 1.35 + agentEnergy * 0.55;
      targetNod = (cadenceNod + rawSyllablePulse * 0.022 + trebleChinLift * 0.4) * motionScale;
      targetTorsoLean = (0.012 + rawVocalEnv * 0.018 + rawSyllablePulse * 0.012) * motionScale;
      targetBodySway =
        (Math.sin(elapsed * 0.66) * 0.010 + Math.cos(this.cadencePhase * 0.58) * 0.012 * rawVocalEnv) *
        motionScale;
    } else if (state === 'high_energy') {
      const peak = Math.max(agentEnergy, micEnergy, 0.72);
      targetPitch += (-0.014 + Math.sin(elapsed * 1.45) * 0.022) * motionScale;
      targetYaw = Math.sin(elapsed * 0.92) * 0.060 * motionScale;
      targetRoll += Math.cos(elapsed * 1.05) * 0.022 * motionScale;
      targetEnergy = 0.92 + peak * 0.35;
      targetRim = 1.35 + peak * 0.55;
      targetScan = 1.65;
      targetEye = 1.75;
      targetNod = (Math.sin(this.cadencePhase * 1.15) * 0.018 + rawSyllablePulse * 0.022) * motionScale;
      targetTorsoLean = (0.016 + peak * 0.015) * motionScale;
      targetBodySway = Math.sin(elapsed * 0.88) * 0.016 * motionScale;
    }

    // Subtle live voice inflection layered onto brow & smile without over-stacking mouth weights
    const speechMouthLoad = Math.min(
      1,
      rawJaw * 0.75 + rawFunnel * 0.65 + rawPucker * 0.75 + rawClose * 0.55
    );
    // Reduce resting emotion smile proportionally when lips are forming O/U/AH/MBP so corners never clip
    const smileHeadroom = 1 - speechMouthLoad * 0.55;
    const targetSmile = Math.min(
      0.56,
      preset.smile * smileHeadroom + rawWideSmile * 0.65
    );
    const targetCheekSquint = Math.min(0.46, preset.cheekSquint + targetSmile * 0.14);
    const targetBrowInner = Math.min(
      0.52,
      preset.browInnerUp + (isSpeaking ? rawSyllablePulse * 0.12 : Math.sin(elapsed * 0.5) * 0.015 * motionScale)
    );
    const targetBrowOuter = Math.min(
      0.48,
      preset.browOuterUp + (isSpeaking ? spectrum.agentTreble * gain * 0.12 : 0)
    );
    const targetBrowDown = Math.min(0.46, preset.browDown);
    const targetEyeWide = Math.min(0.36, preset.eyeWide + (isSpeaking ? rawSyllablePulse * 0.06 : 0));
    const targetEyeSquint = Math.min(0.38, preset.eyeSquint);
    const targetMouthFrown = Math.min(0.24, preset.mouthFrown * (1 - speechMouthLoad * 0.7));

    // ------------------------------------------------------------------
    // 3. SMOOTHING: Asymmetric Spring Lip-Sync (0.45 / 0.20) & 0.6s Emotion Cross-Fade
    // ------------------------------------------------------------------
    this.current.jawOpen = asymmetricVisemeLerp(this.current.jawOpen, rawJaw, safeDt);
    this.current.mouthLowerDown = asymmetricVisemeLerp(this.current.mouthLowerDown, rawLowerDown, safeDt);
    this.current.mouthUpperUp = asymmetricVisemeLerp(this.current.mouthUpperUp, rawUpperUp, safeDt);
    this.current.mouthStretch = asymmetricVisemeLerp(this.current.mouthStretch, rawStretch, safeDt);
    this.current.mouthWide = this.current.mouthStretch;
    this.current.mouthFunnel = asymmetricVisemeLerp(this.current.mouthFunnel, rawFunnel, safeDt);
    this.current.mouthPucker = asymmetricVisemeLerp(this.current.mouthPucker, rawPucker, safeDt);
    this.current.mouthClose = asymmetricVisemeLerp(this.current.mouthClose, rawClose, safeDt);
    this.current.mouthPress = asymmetricVisemeLerp(this.current.mouthPress, rawPress, safeDt);

    this.current.visemeAA = this.current.jawOpen;
    this.current.visemeEE = this.current.mouthStretch;
    this.current.visemeOO = Math.max(this.current.mouthFunnel, this.current.mouthPucker);

    // 0.6s smooth cross-fade constant: lambda = 3.0 / 0.6 = 5.0 (~95% settled in 0.6s)
    const emotionLambda = 5.0;
    this.current.eyeBlink = expDamp(this.current.eyeBlink, blinkTarget, 34, safeDt);
    this.current.eyeWide = expDamp(this.current.eyeWide, targetEyeWide, emotionLambda, safeDt);
    this.current.eyeSquint = expDamp(this.current.eyeSquint, targetEyeSquint, emotionLambda, safeDt);
    this.current.browInnerUp = expDamp(this.current.browInnerUp, targetBrowInner, emotionLambda, safeDt);
    this.current.browOuterUp = expDamp(this.current.browOuterUp, targetBrowOuter, emotionLambda, safeDt);
    this.current.browLift = Math.max(this.current.browInnerUp, this.current.browOuterUp);
    this.current.browFurrow = expDamp(this.current.browFurrow, targetBrowDown, emotionLambda, safeDt);
    this.current.cheekSquint = expDamp(this.current.cheekSquint, targetCheekSquint, emotionLambda, safeDt);
    this.current.mouthFrown = expDamp(this.current.mouthFrown, targetMouthFrown, emotionLambda, safeDt);
    this.current.smileSubtle = expDamp(this.current.smileSubtle, targetSmile, emotionLambda, safeDt);

    this.current.headPitch = expDamp(this.current.headPitch, targetPitch, 5.2, safeDt);
    this.current.headYaw = expDamp(this.current.headYaw, targetYaw, 4.5, safeDt);
    this.current.headRoll = expDamp(this.current.headRoll, targetRoll, 4.8, safeDt);

    const breathWave = Math.sin((elapsed * Math.PI * 2) / 4.0);
    this.current.breathOffset = breathWave * 0.022 * motionScale;
    this.current.breathPhase = (breathWave * 0.5 + 0.5) * motionScale;
    this.current.energyIntensity = expDamp(this.current.energyIntensity, targetEnergy, 6.5, safeDt);
    this.current.rimIntensity = expDamp(this.current.rimIntensity, targetRim, 7.5, safeDt);
    this.current.scanSpeed = expDamp(this.current.scanSpeed, targetScan, 6.0, safeDt);
    this.current.eyeIntensity = expDamp(this.current.eyeIntensity, targetEye, 8.0, safeDt);

    const pulseLambda = rawSyllablePulse > this.current.syllablePulse ? 24 : 9.5;
    const speechLambda = rawVocalEnv > this.current.speechEnergy ? 16 : 7.5;
    this.current.speechEnergy = expDamp(this.current.speechEnergy, rawVocalEnv, speechLambda, safeDt);
    this.current.syllablePulse = expDamp(this.current.syllablePulse, rawSyllablePulse, pulseLambda, safeDt);
    this.current.nodImpulse = expDamp(this.current.nodImpulse, targetNod, 9.5, safeDt);
    this.current.torsoLean = expDamp(this.current.torsoLean, targetTorsoLean, 6.2, safeDt);
    this.current.bodySway = expDamp(this.current.bodySway, targetBodySway, 4.8, safeDt);
    this.current.sentiment = resolvedEmotion;
    this.current.resolvedEmotion = resolvedEmotion;

    return this.current;
  }
}
