import type {
  AudioSpectrumFrame,
  AvatarBehaviorState,
  AvatarSentiment,
} from '../../types/eon';

export interface AvatarExpressionOutput {
  jawOpen: number;
  mouthWide: number;
  mouthFunnel: number;
  mouthClose: number;
  visemeAA: number;
  visemeEE: number;
  visemeOO: number;
  eyeBlink: number;
  browLift: number;
  browFurrow: number;
  cheekSquint: number;
  mouthFrown: number;
  smileSubtle: number;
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
}

/**
 * Lightweight deterministic sentiment classifier for AEON voice transcripts & chat replies,
 * driving natural facial expressions (smile, brow lift/furrow, cheek squint, head tilt, aura tint).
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
  if (state === 'listening') return 'curious';
  if (state === 'high_energy') return 'excited';
  return 'neutral';
}

function expDamp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export class AvatarVoiceDriver {
  private current: AvatarExpressionOutput = {
    jawOpen: 0,
    mouthWide: 0,
    mouthFunnel: 0,
    mouthClose: 0,
    visemeAA: 0,
    visemeEE: 0,
    visemeOO: 0,
    eyeBlink: 0,
    browLift: 0,
    browFurrow: 0,
    cheekSquint: 0,
    mouthFrown: 0,
    smileSubtle: 0.08,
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
  };

  private nextBlinkAt = 3.2;
  private blinkTimer = 0;
  private prevVocalEnv = 0;
  private cadencePhase = 0;

  update(
    dt: number,
    elapsed: number,
    state: AvatarBehaviorState,
    spectrum: AudioSpectrumFrame,
    fftSensitivity: number,
    reducedMotion: boolean,
    syncMouthToVoice = true,
    sentiment: AvatarSentiment = 'neutral'
  ): AvatarExpressionOutput {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const gain = Math.max(0.4, Math.min(2.2, fftSensitivity));

    // Organic procedural eye blink cycle (3.0s - 5.0s natural interval, 150ms curve)
    let blinkTarget = 0;
    if (!reducedMotion) {
      if (elapsed >= this.nextBlinkAt) {
        this.blinkTimer = 0.15;
        const interval = 3.0 + Math.random() * 2.0;
        this.nextBlinkAt = elapsed + interval;
      }
      if (this.blinkTimer > 0) {
        this.blinkTimer = Math.max(0, this.blinkTimer - safeDt);
        const phase = 1 - this.blinkTimer / 0.15;
        blinkTarget = Math.sin(phase * Math.PI);
      }
    }

    // Real Web Audio API FFT-driven speech envelope & frequency-band visemes
    const hasAgentAudio = spectrum.agent > 0.015;
    const isSpeaking =
      state === 'speaking' ||
      (state === 'high_energy' && spectrum.agent > 0.025) ||
      hasAgentAudio;
    const agentEnergy = Math.min(1, spectrum.agent * gain);
    const micEnergy = Math.min(1, spectrum.mic * gain);

    // Zero-GC band averages across the 16-bin real-time FFT amplitude spectrum from LiveVoiceClient
    let binsLow = 0;
    let binsMid = 0;
    let binsHigh = 0;
    const bins = spectrum.bins;
    const binLen = bins.length;
    if (binLen >= 16) {
      binsLow = (bins[0] + bins[1] + bins[2] + bins[3]) * 0.25;
      binsMid = (bins[4] + bins[5] + bins[6] + bins[7] + bins[8] + bins[9]) / 6;
      binsHigh = (bins[10] + bins[11] + bins[12] + bins[13] + bins[14] + bins[15]) / 6;
    }

    const rawVocalEnv = isSpeaking
      ? Math.min(
          1,
          (spectrum.agentMid * 0.64 +
            spectrum.agentBass * 0.36 +
            spectrum.agentTreble * 0.24 +
            binsMid * 0.22) *
            gain *
            1.38
        )
      : 0;

    // Real FFT syllable peak transient detector for rhythmic nods & vocal rim pulses
    const vocalDelta = Math.max(0, rawVocalEnv - this.prevVocalEnv);
    this.prevVocalEnv = expDamp(this.prevVocalEnv, rawVocalEnv, 12, safeDt);
    const rawSyllablePulse = isSpeaking
      ? Math.min(1, vocalDelta * 5.2 + rawVocalEnv * 0.42)
      : state === 'listening'
        ? Math.min(0.45, micEnergy * 0.45)
        : 0;

    const mouthActive = syncMouthToVoice && isSpeaking;
    const lowBand = spectrum.agentBass * 0.72 + binsLow * 0.28;
    const midBand = spectrum.agentMid * 0.7 + binsMid * 0.3;
    const highBand = spectrum.agentTreble * 0.68 + binsHigh * 0.32;

    const rawJaw = mouthActive
      ? Math.min(1, (midBand * 0.85 + lowBand * 0.55 + spectrum.agent * 0.18) * gain * 1.45)
      : 0;
    const rawWide = mouthActive
      ? Math.min(1, (spectrum.sibilance * 0.92 + highBand * 0.48) * gain * 1.35)
      : 0;
    const rawFunnel = mouthActive
      ? Math.min(
          1,
          Math.max(0, lowBand * 0.95 - spectrum.sibilance * 0.35 + midBand * 0.25) *
            gain *
            1.25
        )
      : 0;
    const rawVisemeAA = mouthActive
      ? Math.min(1, (midBand * 0.92 + lowBand * 0.38) * gain * 1.35)
      : 0;
    const rawVisemeEE = mouthActive
      ? Math.min(1, (highBand * 0.72 + spectrum.sibilance * 0.65) * gain * 1.25)
      : 0;
    const rawVisemeOO = mouthActive
      ? Math.min(1, (lowBand * 0.95 + midBand * 0.22) * gain * 1.2)
      : 0;
    // Brief bilabial closure between spoken syllables when agent voice drops low while active
    const rawMouthClose =
      mouthActive && rawJaw < 0.09 && agentEnergy > 0.02
        ? Math.min(0.45, (0.09 - rawJaw) * 4.5)
        : 0;

    const motionScale = reducedMotion ? 0.18 : 1.0;

    // Advance expressive phrasing cadence smoothly according to real speaking energy
    this.cadencePhase += safeDt * (isSpeaking ? 1.65 + rawVocalEnv * 4.4 : 0.72) * motionScale;

    let targetBrow = 0.06;
    let targetBrowFurrow = 0;
    let targetCheekSquint = 0.04;
    let targetMouthFrown = 0;
    let targetSmile = 0.12;
    let targetPitch = 0;
    let targetYaw = 0;
    let targetRoll = 0;
    let targetEnergy = 0.24;
    let targetRim = 0.58;
    let targetScan = 0.45;
    let targetEye = 1.05;
    let targetNod = 0;
    let targetTorsoLean = 0;
    let targetBodySway = Math.sin(elapsed * 0.56) * 0.011 * motionScale;

    if (state === 'idle') {
      targetPitch = Math.sin(elapsed * 0.42) * 0.028 * motionScale;
      targetYaw = Math.sin(elapsed * 0.27) * 0.052 * motionScale;
      targetRoll = Math.cos(elapsed * 0.31) * 0.016 * motionScale;
      targetBrow = 0.06 + Math.sin(elapsed * 0.5) * 0.02 * motionScale;
      targetSmile = 0.14;
      targetEnergy = 0.24;
      targetRim = 0.58 + (Math.sin(elapsed * 1.15) * 0.5 + 0.5) * 0.14;
      targetScan = 0.42;
      targetEye = 1.05;
      targetNod = Math.sin(elapsed * 0.48) * 0.006 * motionScale;
      targetTorsoLean = Math.sin(elapsed * 0.38) * 0.005 * motionScale;
    } else if (state === 'listening') {
      targetPitch = (0.036 + micEnergy * 0.028) * motionScale;
      targetYaw = Math.sin(elapsed * 0.52) * 0.034 * motionScale;
      targetRoll = (0.026 + micEnergy * 0.016) * motionScale;
      targetBrow = Math.min(0.75, 0.22 + micEnergy * 0.48);
      targetSmile = 0.18;
      targetEnergy = 0.48 + micEnergy * 0.52;
      targetRim = 0.88 + micEnergy * 0.65;
      targetScan = 0.72 + micEnergy * 0.5;
      targetEye = 1.25 + micEnergy * 0.45;
      targetNod = (0.008 + micEnergy * 0.016) * motionScale;
      targetTorsoLean = (0.014 + micEnergy * 0.012) * motionScale;
      targetBodySway = (Math.sin(elapsed * 0.64) * 0.009 + micEnergy * 0.008) * motionScale;
    } else if (state === 'thinking') {
      targetPitch = -0.044 * motionScale;
      targetYaw = Math.sin(elapsed * 0.62) * 0.075 * motionScale;
      targetRoll = -0.022 * motionScale;
      targetBrow = 0.32;
      targetBrowFurrow = 0.24;
      targetSmile = 0.05;
      targetEnergy = 0.72;
      targetRim = 1.08 + Math.sin(elapsed * 3.1) * 0.16;
      targetScan = 1.35;
      targetEye = 1.45;
      targetNod = -0.012 * motionScale;
      targetTorsoLean = -0.009 * motionScale;
      targetBodySway = Math.sin(elapsed * 0.46) * 0.013 * motionScale;
    } else if (state === 'speaking') {
      const cadenceNod = Math.sin(this.cadencePhase) * 0.015 * (0.35 + rawVocalEnv * 0.65);
      const trebleChinLift = -Math.min(1, spectrum.agentTreble * gain * 1.2) * 0.014;
      targetPitch = (Math.sin(elapsed * 0.95) * 0.016 + trebleChinLift) * motionScale;
      targetYaw =
        (Math.sin(elapsed * 0.68) * 0.048 + Math.sin(this.cadencePhase * 0.52) * 0.032 * rawVocalEnv) *
        motionScale;
      targetRoll =
        (Math.cos(elapsed * 0.78) * 0.018 + Math.cos(this.cadencePhase * 0.62) * 0.015 * rawVocalEnv) *
        motionScale;
      targetBrow = Math.min(0.85, 0.14 + spectrum.agentTreble * gain * 0.65);
      targetSmile = Math.min(0.65, 0.16 + spectrum.agentMid * gain * 0.28);
      targetEnergy = 0.58 + agentEnergy * 0.55;
      targetRim = 0.96 + agentEnergy * 0.85 + rawSyllablePulse * 0.28;
      targetScan = 0.9 + agentEnergy * 0.65;
      targetEye = 1.35 + agentEnergy * 0.55;
      targetNod = (cadenceNod + rawSyllablePulse * 0.024 + trebleChinLift * 0.5) * motionScale;
      targetTorsoLean = (0.014 + rawVocalEnv * 0.02 + rawSyllablePulse * 0.014) * motionScale;
      targetBodySway =
        (Math.sin(elapsed * 0.66) * 0.011 + Math.cos(this.cadencePhase * 0.58) * 0.014 * rawVocalEnv) *
        motionScale;
    } else if (state === 'high_energy') {
      const peak = Math.max(agentEnergy, micEnergy, 0.72);
      targetPitch = (-0.016 + Math.sin(elapsed * 1.45) * 0.028) * motionScale;
      targetYaw = Math.sin(elapsed * 0.92) * 0.072 * motionScale;
      targetRoll = Math.cos(elapsed * 1.05) * 0.028 * motionScale;
      targetBrow = Math.min(1, 0.35 + peak * 0.5);
      targetSmile = 0.28;
      targetEnergy = 0.92 + peak * 0.35;
      targetRim = 1.35 + peak * 0.55;
      targetScan = 1.65;
      targetEye = 1.75;
      targetNod = (Math.sin(this.cadencePhase * 1.15) * 0.02 + rawSyllablePulse * 0.026) * motionScale;
      targetTorsoLean = (0.018 + peak * 0.018) * motionScale;
      targetBodySway = Math.sin(elapsed * 0.88) * 0.018 * motionScale;
    }

    // Layer sentiment-based facial expressions cleanly over active conversation state
    if (sentiment === 'happy') {
      targetSmile = Math.min(0.85, targetSmile + 0.36);
      targetCheekSquint = 0.34;
      targetBrow = Math.min(0.85, targetBrow + 0.14);
      targetRoll += 0.018 * motionScale;
    } else if (sentiment === 'excited') {
      targetSmile = Math.min(0.95, targetSmile + 0.48);
      targetCheekSquint = 0.46;
      targetBrow = Math.min(0.95, targetBrow + 0.28);
      targetRim += 0.24;
      targetPitch -= 0.016 * motionScale;
    } else if (sentiment === 'curious') {
      targetBrow = Math.min(0.9, targetBrow + 0.26);
      targetRoll += 0.036 * motionScale;
      targetPitch -= 0.01 * motionScale;
    } else if (sentiment === 'focused') {
      targetBrowFurrow = Math.min(0.75, targetBrowFurrow + 0.38);
      targetSmile = Math.max(0.02, targetSmile * 0.35);
      targetPitch += 0.012 * motionScale;
    } else if (sentiment === 'empathetic') {
      targetBrow = Math.min(0.85, targetBrow + 0.24);
      targetMouthFrown = 0.22;
      targetSmile = Math.max(0.06, targetSmile * 0.55);
      targetRoll -= 0.034 * motionScale;
      targetPitch += 0.02 * motionScale;
    }

    // Fast attack for speech articulation, natural decay
    const jawLambda = rawJaw > this.current.jawOpen ? 26 : 15;
    const wideLambda = rawWide > this.current.mouthWide ? 22 : 13;
    const funnelLambda = rawFunnel > this.current.mouthFunnel ? 20 : 12;
    const pulseLambda = rawSyllablePulse > this.current.syllablePulse ? 24 : 9.5;
    const speechLambda = rawVocalEnv > this.current.speechEnergy ? 16 : 7.5;

    this.current.jawOpen = expDamp(this.current.jawOpen, rawJaw, jawLambda, safeDt);
    this.current.mouthWide = expDamp(this.current.mouthWide, rawWide, wideLambda, safeDt);
    this.current.mouthFunnel = expDamp(this.current.mouthFunnel, rawFunnel, funnelLambda, safeDt);
    this.current.mouthClose = expDamp(this.current.mouthClose, rawMouthClose, 24, safeDt);
    this.current.visemeAA = expDamp(this.current.visemeAA, rawVisemeAA, jawLambda, safeDt);
    this.current.visemeEE = expDamp(this.current.visemeEE, rawVisemeEE, wideLambda, safeDt);
    this.current.visemeOO = expDamp(this.current.visemeOO, rawVisemeOO, funnelLambda, safeDt);
    this.current.eyeBlink = expDamp(this.current.eyeBlink, blinkTarget, 34, safeDt);
    this.current.browLift = expDamp(this.current.browLift, targetBrow, 7.5, safeDt);
    this.current.browFurrow = expDamp(this.current.browFurrow, targetBrowFurrow, 7.0, safeDt);
    this.current.cheekSquint = expDamp(this.current.cheekSquint, targetCheekSquint, 7.0, safeDt);
    this.current.mouthFrown = expDamp(this.current.mouthFrown, targetMouthFrown, 6.5, safeDt);
    this.current.smileSubtle = expDamp(this.current.smileSubtle, targetSmile, 6.5, safeDt);
    this.current.headPitch = expDamp(this.current.headPitch, targetPitch, 5.5, safeDt);
    this.current.headYaw = expDamp(this.current.headYaw, targetYaw, 4.5, safeDt);
    this.current.headRoll = expDamp(this.current.headRoll, targetRoll, 5.0, safeDt);
    const breathWave = Math.sin((elapsed * Math.PI * 2) / 4.0);
    this.current.breathOffset = breathWave * 0.026 * motionScale;
    this.current.breathPhase = (breathWave * 0.5 + 0.5) * motionScale;
    this.current.energyIntensity = expDamp(this.current.energyIntensity, targetEnergy, 6.5, safeDt);
    this.current.rimIntensity = expDamp(this.current.rimIntensity, targetRim, 7.5, safeDt);
    this.current.scanSpeed = expDamp(this.current.scanSpeed, targetScan, 6.0, safeDt);
    this.current.eyeIntensity = expDamp(this.current.eyeIntensity, targetEye, 8.0, safeDt);

    this.current.speechEnergy = expDamp(this.current.speechEnergy, rawVocalEnv, speechLambda, safeDt);
    this.current.syllablePulse = expDamp(
      this.current.syllablePulse,
      rawSyllablePulse,
      pulseLambda,
      safeDt
    );
    this.current.nodImpulse = expDamp(this.current.nodImpulse, targetNod, 9.5, safeDt);
    this.current.torsoLean = expDamp(this.current.torsoLean, targetTorsoLean, 6.2, safeDt);
    this.current.bodySway = expDamp(this.current.bodySway, targetBodySway, 4.8, safeDt);
    this.current.sentiment = sentiment;

    return this.current;
  }
}

