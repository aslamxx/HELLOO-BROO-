import * as THREE from 'three';

export interface AvatarIntroReveal {
  glassOpacityMul: number;
  wireOpacityMul: number;
  eyeGlowMul: number;
}

export interface AwakeningFrameState {
  active: boolean;
  progress: number;
  elapsedSec: number;
  durationSec: number;
  phaseLabel: string;
  reveal: AvatarIntroReveal;
  cosmosOpacityMul: number;
  particleSpreadMul: number;
  cameraPos: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  shouldTriggerGreeting: boolean;
  justCompleted: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

/**
 * Deterministic 7-second live Three.js EON Awakening choreography running inside
 * the single WebGLRenderer loop — transitions seamlessly into HybridCameraController
 * at hero framing (0, 2.68, 6.25) -> (0, 2.38, 0) with zero visual jump.
 */
export class AwakeningIntroController {
  private active = false;
  private elapsed = 0;
  private duration = 7.0;
  private greetingDispatched = false;

  private readonly startCamPos = new THREE.Vector3(0.45, 4.25, 13.4);
  private readonly midCamPos = new THREE.Vector3(-0.62, 2.95, 8.4);
  private readonly heroCamPos = new THREE.Vector3(0, 2.46, 5.72);

  private readonly startTarget = new THREE.Vector3(0, 2.45, -1.2);
  private readonly heroTarget = new THREE.Vector3(0, 2.34, 0);

  private readonly camPosOut = new THREE.Vector3(0, 2.46, 5.72);
  private readonly camTargetOut = new THREE.Vector3(0, 2.34, 0);

  start(reducedMotion: boolean) {
    this.active = true;
    this.elapsed = 0;
    this.duration = reducedMotion ? 1.8 : 7.0;
    this.greetingDispatched = false;
  }

  isActive(): boolean {
    return this.active;
  }

  skip(): { cameraPos: THREE.Vector3; cameraTarget: THREE.Vector3 } {
    this.active = false;
    this.elapsed = this.duration;
    this.camPosOut.copy(this.heroCamPos);
    this.camTargetOut.copy(this.heroTarget);
    return {
      cameraPos: this.camPosOut.clone(),
      cameraTarget: this.camTargetOut.clone(),
    };
  }

  update(dt: number): AwakeningFrameState {
    if (!this.active) {
      this.camPosOut.copy(this.heroCamPos);
      this.camTargetOut.copy(this.heroTarget);
      return {
        active: false,
        progress: 1,
        elapsedSec: this.duration,
        durationSec: this.duration,
        phaseLabel: 'Universe Ready',
        reveal: {
          glassOpacityMul: 1,
          wireOpacityMul: 1,
          eyeGlowMul: 1,
        },
        cosmosOpacityMul: 1,
        particleSpreadMul: 1,
        cameraPos: this.camPosOut,
        cameraTarget: this.camTargetOut,
        shouldTriggerGreeting: false,
        justCompleted: false,
      };
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsed = Math.min(this.duration, this.elapsed + safeDt);
    const p = clamp01(this.elapsed / this.duration);

    // Normalized timeline mapped across the 7.0s story beats (compressed cleanly on reducedMotion)
    // 0.00 - 0.21 (0.0-1.5s): Cosmic Darkness & Particle Convergence
    // 0.21 - 0.46 (1.5-3.2s): Wireframe Topology Assembly
    // 0.46 - 0.69 (3.2-4.8s): Smoked Glass Face Materialization & Eye Ignition
    // 0.69 - 0.89 (4.8-6.2s): Neural Pathway Surge & Cinematic Camera Approach
    // 0.89 - 1.00 (6.2-7.0s): Seamless Lock to Interactive Hero Framing

    const wireOpacityMul = smoothstep(0.18, 0.44, p);
    const glassOpacityMul = smoothstep(0.42, 0.68, p);

    // Eyes ignite brightly as the face materializes, then settle to calm luminous presence
    const eyeIgnition = smoothstep(0.48, 0.62, p);
    const eyeFlarePeak = Math.exp(-Math.pow((p - 0.6) * 11, 2)) * 0.75;
    const eyeGlowMul = eyeIgnition * (1.0 + eyeFlarePeak);

    // Neural cosmos structures fade in organically after topology forms
    const cosmosOpacityMul = 0.08 + 0.92 * smoothstep(0.28, 0.86, p);

    // Particles converge gently from expanded cosmic field into active formation
    const particleSpreadMul = 1.65 - 0.65 * easeOutCubic(smoothstep(0.0, 0.65, p));

    // Cinematic 2-stage quadratic Bezier camera glide arriving cleanly at exact hero pose
    const camT = easeOutCubic(smoothstep(0.04, 0.94, p));
    const inv = 1 - camT;
    this.camPosOut
      .set(0, 0, 0)
      .addScaledVector(this.startCamPos, inv * inv)
      .addScaledVector(this.midCamPos, 2 * inv * camT)
      .addScaledVector(this.heroCamPos, camT * camT);

    this.camTargetOut.lerpVectors(this.startTarget, this.heroTarget, easeOutCubic(smoothstep(0.0, 0.85, p)));

    let phaseLabel = 'Cosmic Awakening';
    if (p < 0.21) phaseLabel = 'Neural Particle Convergence';
    else if (p < 0.46) phaseLabel = 'Topology Assembly';
    else if (p < 0.69) phaseLabel = 'Face Materialization';
    else if (p < 0.9) phaseLabel = 'Neural Pathway Ignition';
    else phaseLabel = 'Universe Ready';

    let shouldTriggerGreeting = false;
    if (!this.greetingDispatched && p >= 0.48) {
      this.greetingDispatched = true;
      shouldTriggerGreeting = true;
    }

    const justCompleted = p >= 1;
    if (justCompleted) {
      this.active = false;
      this.camPosOut.copy(this.heroCamPos);
      this.camTargetOut.copy(this.heroTarget);
    }

    return {
      active: !justCompleted,
      progress: p,
      elapsedSec: this.elapsed,
      durationSec: this.duration,
      phaseLabel,
      reveal: {
        glassOpacityMul: justCompleted ? 1 : glassOpacityMul,
        wireOpacityMul: justCompleted ? 1 : wireOpacityMul,
        eyeGlowMul: justCompleted ? 1 : eyeGlowMul,
      },
      cosmosOpacityMul: justCompleted ? 1 : cosmosOpacityMul,
      particleSpreadMul: justCompleted ? 1 : particleSpreadMul,
      cameraPos: this.camPosOut,
      cameraTarget: this.camTargetOut,
      shouldTriggerGreeting,
      justCompleted,
    };
  }
}
