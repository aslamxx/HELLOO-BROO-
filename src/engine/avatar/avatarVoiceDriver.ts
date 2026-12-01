import type { AudioSpectrumFrame, AvatarBehaviorState } from '../../types/eon';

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
  };

  private nextBlinkAt = 2.6;
  private blinkTimer = 0;

  update(
    dt: number,
    elapsed: number,
    state: AvatarBehaviorState,
    spectrum: AudioSpectrumFrame,
    fftSensitivity: number,
    reducedMotion: boolean
  ): AvatarExpressionOutput {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const gain = Math.max(0.4, Math.min(2.2, fftSensitivity));

    // Organic blink cycle (non-periodic interval 2.8s - 6.1s)
    let blinkTarget = 0;
    if (!reducedMotion) {
      if (elapsed >= this.nextBlinkAt) {
        this.blinkTimer = 0.16;
        const jitter = 2.8 + (Math.sin(elapsed * 13.37) * 0.5 + 0.5) * 3.3;
        this.nextBlinkAt = elapsed + jitter;
      }
      if (this.blinkTimer > 0) {
        this.blinkTimer = Math.max(0, this.blinkTimer - safeDt);
        const phase = 1 - this.blinkTimer / 0.16;
        blinkTarget = Math.sin(phase * Math.PI);
      }
    }

    // Real audio FFT-driven viseme approximations (strictly zero fake lip timers)
    const isSpeaking = state === 'speaking' || (state === 'high_energy' && spectrum.agent > 0.025);
    const agentEnergy = Math.min(1, spectrum.agent * gain);
    const micEnergy = Math.min(1, spectrum.mic * gain);

    const rawJaw = isSpeaking
      ? Math.min(1, (spectrum.agentMid * 0.85 + spectrum.agentBass * 0.55) * gain * 1.45)
      : 0;
    const rawWide = isSpeaking
      ? Math.min(1, (spectrum.sibilance * 0.95 + spectrum.agentTreble * 0.45) * gain * 1.35)
      : 0;
    const rawFunnel = isSpeaking
      ? Math.min(
          1,
          Math.max(0, spectrum.agentBass * 0.95 - spectrum.sibilance * 0.35 + spectrum.agentMid * 0.25) *
            gain *
            1.25
        )
      : 0;
    const rawVisemeAA = isSpeaking
      ? Math.min(1, (spectrum.agentMid * 0.92 + spectrum.agentBass * 0.38) * gain * 1.35)
      : 0;
    const rawVisemeEE = isSpeaking
      ? Math.min(1, (spectrum.agentTreble * 0.72 + spectrum.sibilance * 0.65) * gain * 1.25)
      : 0;
    const rawVisemeOO = isSpeaking
      ? Math.min(1, (spectrum.agentBass * 0.95 + spectrum.agentMid * 0.22) * gain * 1.2)
      : 0;
    // Brief bilabial closure between spoken syllables when agent voice drops low while active
    const rawMouthClose =
      isSpeaking && rawJaw < 0.09 && agentEnergy > 0.02
        ? Math.min(0.45, (0.09 - rawJaw) * 4.5)
        : 0;

    let targetBrow = 0.06;
    let targetSmile = 0.12;
    let targetPitch = 0;
    let targetYaw = 0;
    let targetRoll = 0;
    let targetEnergy = 0.24;
    let targetRim = 0.58;
    let targetScan = 0.45;
    let targetEye = 1.05;

    const motionScale = reducedMotion ? 0.18 : 1.0;

    if (state === 'idle') {
      targetPitch = Math.sin(elapsed * 0.42) * 0.032 * motionScale;
      targetYaw = Math.sin(elapsed * 0.27) * 0.055 * motionScale;
      targetRoll = Math.cos(elapsed * 0.31) * 0.018 * motionScale;
      targetBrow = 0.06 + Math.sin(elapsed * 0.5) * 0.02 * motionScale;
      targetSmile = 0.14;
      targetEnergy = 0.24;
      targetRim = 0.58 + (Math.sin(elapsed * 1.15) * 0.5 + 0.5) * 0.14;
      targetScan = 0.42;
      targetEye = 1.05;
    } else if (state === 'listening') {
      // Attentive slight forward tilt & heightened acoustic responsiveness
      targetPitch = (0.045 + micEnergy * 0.035) * motionScale;
      targetYaw = Math.sin(elapsed * 0.55) * 0.035 * motionScale;
      targetRoll = (0.032 + micEnergy * 0.02) * motionScale;
      targetBrow = Math.min(0.75, 0.22 + micEnergy * 0.48);
      targetSmile = 0.18;
      targetEnergy = 0.48 + micEnergy * 0.52;
      targetRim = 0.88 + micEnergy * 0.65;
      targetScan = 0.72 + micEnergy * 0.5;
      targetEye = 1.25 + micEnergy * 0.45;
    } else if (state === 'thinking') {
      // Contemplative upward gaze + rapid internal neural pathway current
      targetPitch = -0.055 * motionScale;
      targetYaw = Math.sin(elapsed * 0.65) * 0.085 * motionScale;
      targetRoll = -0.025 * motionScale;
      targetBrow = 0.32;
      targetSmile = 0.05;
      targetEnergy = 0.72;
      targetRim = 1.08 + Math.sin(elapsed * 3.1) * 0.16;
      targetScan = 1.35;
      targetEye = 1.45;
    } else if (state === 'speaking') {
      targetPitch = (Math.sin(elapsed * 1.15) * 0.025 - rawJaw * 0.03) * motionScale;
      targetYaw = Math.sin(elapsed * 0.72) * 0.06 * motionScale;
      targetRoll = Math.cos(elapsed * 0.85) * 0.025 * motionScale;
      targetBrow = Math.min(0.85, 0.14 + spectrum.agentTreble * gain * 0.65);
      targetSmile = Math.min(0.65, 0.16 + spectrum.agentMid * gain * 0.28);
      targetEnergy = 0.58 + agentEnergy * 0.55;
      targetRim = 0.96 + agentEnergy * 0.82;
      targetScan = 0.9 + agentEnergy * 0.65;
      targetEye = 1.35 + agentEnergy * 0.55;
    } else if (state === 'high_energy') {
      const peak = Math.max(agentEnergy, micEnergy, 0.72);
      targetPitch = (-0.02 + Math.sin(elapsed * 1.6) * 0.04) * motionScale;
      targetYaw = Math.sin(elapsed * 0.95) * 0.08 * motionScale;
      targetRoll = Math.cos(elapsed * 1.1) * 0.035 * motionScale;
      targetBrow = Math.min(1, 0.35 + peak * 0.5);
      targetSmile = 0.28;
      targetEnergy = 0.92 + peak * 0.35;
      targetRim = 1.35 + peak * 0.55;
      targetScan = 1.65;
      targetEye = 1.75;
    }

    // Fast attack for speech articulation, natural decay
    const jawLambda = rawJaw > this.current.jawOpen ? 26 : 15;
    const wideLambda = rawWide > this.current.mouthWide ? 22 : 13;
    const funnelLambda = rawFunnel > this.current.mouthFunnel ? 20 : 12;

    this.current.jawOpen = expDamp(this.current.jawOpen, rawJaw, jawLambda, safeDt);
    this.current.mouthWide = expDamp(this.current.mouthWide, rawWide, wideLambda, safeDt);
    this.current.mouthFunnel = expDamp(this.current.mouthFunnel, rawFunnel, funnelLambda, safeDt);
    this.current.mouthClose = expDamp(this.current.mouthClose, rawMouthClose, 24, safeDt);
    this.current.visemeAA = expDamp(this.current.visemeAA, rawVisemeAA, jawLambda, safeDt);
    this.current.visemeEE = expDamp(this.current.visemeEE, rawVisemeEE, wideLambda, safeDt);
    this.current.visemeOO = expDamp(this.current.visemeOO, rawVisemeOO, funnelLambda, safeDt);
    this.current.eyeBlink = expDamp(this.current.eyeBlink, blinkTarget, 34, safeDt);
    this.current.browLift = expDamp(this.current.browLift, targetBrow, 9, safeDt);
    this.current.smileSubtle = expDamp(this.current.smileSubtle, targetSmile, 7, safeDt);
    this.current.headPitch = expDamp(this.current.headPitch, targetPitch, 5.5, safeDt);
    this.current.headYaw = expDamp(this.current.headYaw, targetYaw, 4.5, safeDt);
    this.current.headRoll = expDamp(this.current.headRoll, targetRoll, 5.0, safeDt);
    const breathWave = Math.sin(elapsed * 1.15);
    this.current.breathOffset = breathWave * 0.026 * motionScale;
    this.current.breathPhase = (breathWave * 0.5 + 0.5) * motionScale;
    this.current.energyIntensity = expDamp(this.current.energyIntensity, targetEnergy, 6.5, safeDt);
    this.current.rimIntensity = expDamp(this.current.rimIntensity, targetRim, 7.5, safeDt);
    this.current.scanSpeed = expDamp(this.current.scanSpeed, targetScan, 6.0, safeDt);
    this.current.eyeIntensity = expDamp(this.current.eyeIntensity, targetEye, 8.0, safeDt);

    return this.current;
  }
}
