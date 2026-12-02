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
 * the single WebGLRenderer loop — dynamically calibrates its pan-in from the
 * mounted avatar's world Box3 so the lookAt target locks onto ~82% of her total
 * bounding height (upper chest / face) and stops at a safe framing distance
 * where her head, shoulders, and upper torso stay clearly centered with zero
 * clipping and zero visual jump on handoff to HybridCameraController.
 */
export class AwakeningIntroController {
  private active = false;
  private elapsed = 0;
  private duration = 7.0;
  private greetingDispatched = false;

  // Defaults match VEXARIA's normalized 4.48u full-body proportions until calibrated by live Box3
  private readonly startCamPos = new THREE.Vector3(0.45, 4.18, 9.8);
  private readonly midCamPos = new THREE.Vector3(-0.48, 3.92, 5.55);
  private readonly heroCamPos = new THREE.Vector3(0, 3.86, 2.94);

  private readonly startTarget = new THREE.Vector3(0, 3.22, 0);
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

    // Compute safe portrait framing distance so head (100% height + clean headroom),
    // shoulders, and upper torso stay centered and never clip the front of the mesh
    const halfTanV = Math.tan(THREE.MathUtils.degToRad(Math.max(20, Math.min(85, fovDeg)) * 0.5));
    const safeAspect = Math.max(0.5, Math.min(2.6, aspect || 16 / 9));
    const halfTanH = halfTanV * safeAspect;

    // 0.275 * h above & below focusY cleanly frames crown (0.18 * h above) with headroom + upper torso below
    const distForHeight = (h * 0.275) / Math.max(0.15, halfTanV);
    const distForWidth = Math.max(w * 0.58, h * 0.175) / Math.max(0.15, halfTanH);
    const minSafeClearance = d * 0.5 + Math.max(1.48, h * 0.34);
    const safePortraitDist = Math.max(distForHeight, distForWidth, minSafeClearance);

    // Keep camera height gently aligned with focusY and strictly below the crown (never panning above her head)
    const maxSafeStartY = Math.min(box.max.y - h * 0.04, focusY + h * 0.085);

    this.heroTarget.set(cx, focusY, cz);
    this.startTarget.set(cx, box.min.y + h * 0.68, cz);

    this.heroCamPos.set(cx, focusY + h * 0.006, cz + safePortraitDist);
    this.midCamPos.set(
      cx - Math.min(0.52, w * 0.34),
      Math.min(maxSafeStartY, focusY + h * 0.025),
      cz + safePortraitDist + Math.max(2.4, h * 0.58)
    );
    this.startCamPos.set(
      cx + Math.min(0.46, w * 0.3),
      maxSafeStartY,
      cz + safePortraitDist + Math.max(6.2, h * 1.52)
    );

    if (!this.active) {
      this.camPosOut.copy(this.heroCamPos);
      this.camTargetOut.copy(this.heroTarget);
    }
  }

  private waitForAvatarElapsed = 0;

  start(reducedMotion: boolean) {
    this.active = true;
    this.elapsed = 0;
    this.waitForAvatarElapsed = 0;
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

  update(dt: number, avatarReady = true): AwakeningFrameState {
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
    const waitingOnModel = !avatarReady && this.waitForAvatarElapsed < 5.0;
    if (waitingOnModel) {
      this.waitForAvatarElapsed += safeDt;
      // Gently advance up to 16% while GLB decodes so the camera never rushes past an empty stage
      const holdCeiling = this.duration * 0.16;
      if (this.elapsed < holdCeiling) {
        this.elapsed = Math.min(holdCeiling, this.elapsed + safeDt * 0.65);
      }
    } else {
      this.elapsed = Math.min(this.duration, this.elapsed + safeDt);
    }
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
    if (waitingOnModel && p >= 0.12) phaseLabel = 'Loading EON Avatar';
    else if (p < 0.21) phaseLabel = 'Neural Particle Convergence';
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
