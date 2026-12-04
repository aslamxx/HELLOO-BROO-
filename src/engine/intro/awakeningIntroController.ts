import * as THREE from 'three';

export interface AvatarIntroReveal {
  glassOpacityMul: number;
  wireOpacityMul: number;
  eyeGlowMul: number;
  /** 0..1 smooth holographic materialization sweep (1.0 = fully solid, zero scan glow) */
  materialize: number;
  /** 0.94..1.0 grounded spatial scale ease anchored at avatar base */
  scaleEase: number;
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

function easeOutQuart(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k * k;
}

/**
 * Deterministic live Three.js EON Spatial Reveal choreography running inside the
 * single WebGLRenderer loop.
 *
 * Pre-warmed guarantee:
 * - Holds cleanly at frame 0 while the avatar mesh, textures, and PBR shaders
 *   finish compiling on the GPU (no invisible-to-pop-in glitch).
 * - Immediately visible on frame 1 with a smooth camera dolly-in, upward
 *   holographic materialization scanline sweep, and grounded scale ease
 *   arriving seamlessly at calibrated hero framing with zero handoff jump.
 */
export class AwakeningIntroController {
  private active = false;
  private elapsed = 0;
  private duration = 4.2;
  private greetingDispatched = false;
  private waitForAvatarElapsed = 0;

  // Defaults match VEXARIA's normalized 4.48u full-body proportions until calibrated by live Box3
  private readonly startCamPos = new THREE.Vector3(0.32, 4.02, 6.4);
  private readonly midCamPos = new THREE.Vector3(-0.24, 3.9, 4.25);
  private readonly heroCamPos = new THREE.Vector3(0, 3.86, 2.94);

  private readonly startTarget = new THREE.Vector3(0, 3.55, 0);
  private readonly heroTarget = new THREE.Vector3(0, 3.84, 0);

  private readonly camPosOut = new THREE.Vector3(0, 3.86, 2.94);
  private readonly camTargetOut = new THREE.Vector3(0, 3.84, 0);

  // Pre-allocated scratch vectors for zero-GC Box3 calibration
  private readonly boundsSize = new THREE.Vector3();
  private readonly boundsCenter = new THREE.Vector3();

  calibrateFromAvatarBounds(box: THREE.Box3, fovDeg = 46, aspect = 16 / 9) {
    if (box.isEmpty()) return;
    box.getSize(this.boundsSize);
    box.getCenter(this.boundsCenter);

    const h = Math.max(0.5, this.boundsSize.y);
    const w = Math.max(0.4, this.boundsSize.x);
    const d = Math.max(0.3, this.boundsSize.z);

    // Lock lookAt target precisely onto upper chest / face height (~82% of total bounding height)
    const focusY = box.min.y + h * 0.82;
    const cx = this.boundsCenter.x;
    const cz = this.boundsCenter.z;

    const halfTanV = Math.tan(THREE.MathUtils.degToRad(Math.max(20, Math.min(85, fovDeg)) * 0.5));
    const safeAspect = Math.max(0.5, Math.min(2.6, aspect || 16 / 9));
    const halfTanH = halfTanV * safeAspect;

    const distForHeight = (h * 0.275) / Math.max(0.15, halfTanV);
    const distForWidth = Math.max(w * 0.58, h * 0.175) / Math.max(0.15, halfTanH);
    const minSafeClearance = d * 0.5 + Math.max(1.48, h * 0.34);
    const safePortraitDist = Math.max(distForHeight, distForWidth, minSafeClearance);

    const maxSafeStartY = Math.min(box.max.y - h * 0.04, focusY + h * 0.06);

    this.heroTarget.set(cx, focusY, cz);
    this.startTarget.set(cx, box.min.y + h * 0.74, cz);

    this.heroCamPos.set(cx, focusY + h * 0.006, cz + safePortraitDist);
    this.midCamPos.set(
      cx - Math.min(0.28, w * 0.18),
      Math.min(maxSafeStartY, focusY + h * 0.018),
      cz + safePortraitDist + Math.max(1.35, h * 0.34)
    );
    this.startCamPos.set(
      cx + Math.min(0.26, w * 0.16),
      maxSafeStartY,
      cz + safePortraitDist + Math.max(3.2, h * 0.78)
    );

    if (!this.active) {
      this.camPosOut.copy(this.heroCamPos);
      this.camTargetOut.copy(this.heroTarget);
    }
  }

  start(reducedMotion: boolean) {
    this.active = true;
    this.elapsed = 0;
    this.waitForAvatarElapsed = 0;
    this.duration = reducedMotion ? 1.35 : 4.2;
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

  update(dt: number, avatarPrewarmed = true): AwakeningFrameState {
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
          materialize: 1,
          scaleEase: 1,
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
    const waitingOnPrewarm = !avatarPrewarmed && this.waitForAvatarElapsed < 6.0;
    if (waitingOnPrewarm) {
      this.waitForAvatarElapsed += safeDt;
      // Hold camera poised at start frame until avatar mesh, textures, and shaders finish pre-warming
      this.elapsed = Math.min(this.duration * 0.04, this.elapsed + safeDt * 0.12);
    } else {
      this.elapsed = Math.min(this.duration, this.elapsed + safeDt);
    }

    const p = waitingOnPrewarm ? 0 : clamp01(this.elapsed / this.duration);

    // Frame-one crisp presence: never start invisible or pop in mid-intro
    const wireOpacityMul = 0.72 + 0.28 * easeOutCubic(smoothstep(0.0, 0.35, p));
    const glassOpacityMul = 0.88 + 0.12 * easeOutCubic(smoothstep(0.0, 0.42, p));

    // Hardware-accelerated upward holographic materialization wave (0 -> 1)
    const materialize = easeOutQuart(smoothstep(0.0, 0.72, p));

    // Subtle grounded spatial scale ease anchored at boots (0.94 -> 1.0)
    const scaleEase = 0.94 + 0.06 * easeOutQuart(smoothstep(0.0, 0.64, p));

    // Eyes ignite crisply from frame 1 and settle cleanly into luminous presence
    const eyeIgnition = 0.7 + 0.3 * smoothstep(0.0, 0.38, p);
    const eyeFlarePeak = Math.exp(-Math.pow((p - 0.32) * 8.5, 2)) * 0.45;
    const eyeGlowMul = eyeIgnition * (1.0 + eyeFlarePeak);

    // Neural cosmos structures bloom smoothly around the pre-warmed avatar
    const cosmosOpacityMul = 0.35 + 0.65 * easeOutCubic(smoothstep(0.0, 0.76, p));

    // Particles converge smoothly from expanded field into active formation
    const particleSpreadMul = 1.38 - 0.38 * easeOutCubic(smoothstep(0.0, 0.68, p));

    // Smooth quadratic Bezier camera dolly-in arriving cleanly at calibrated hero framing
    const camT = easeOutQuart(smoothstep(0.0, 0.96, p));
    const inv = 1 - camT;
    this.camPosOut
      .set(0, 0, 0)
      .addScaledVector(this.startCamPos, inv * inv)
      .addScaledVector(this.midCamPos, 2 * inv * camT)
      .addScaledVector(this.heroCamPos, camT * camT);

    this.camTargetOut.lerpVectors(
      this.startTarget,
      this.heroTarget,
      easeOutCubic(smoothstep(0.0, 0.86, p))
    );

    let phaseLabel = 'Calibrating EON Avatar';
    if (waitingOnPrewarm) phaseLabel = 'Pre-warming EON Shaders & Mesh';
    else if (p < 0.28) phaseLabel = 'Holographic Materialization';
    else if (p < 0.64) phaseLabel = 'Spatial Camera Dolly-In';
    else if (p < 0.9) phaseLabel = 'Neural Field Sync';
    else phaseLabel = 'Universe Ready';

    let shouldTriggerGreeting = false;
    if (!waitingOnPrewarm && !this.greetingDispatched && p >= 0.36) {
      this.greetingDispatched = true;
      shouldTriggerGreeting = true;
    }

    const justCompleted = !waitingOnPrewarm && p >= 1;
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
        materialize: justCompleted ? 1 : materialize,
        scaleEase: justCompleted ? 1 : scaleEase,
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
