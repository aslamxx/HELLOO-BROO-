import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  AssistantChoreographyState,
  CameraLodTier,
  CameraPreset,
} from '../../types/eon';

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const DEFAULT_PRESET_VIEWS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0, 4.35, 11.2], target: [0, 2.05, 0] },
  hero: { pos: [0, 1.98, 5.95], target: [0, 1.24, 0] },
  closeup: { pos: [0, 3.25, 2.94], target: [0, 3.1, 0] },
  top: { pos: [0.01, 10.8, 3.4], target: [0, 2.0, 0] },
  orbit: { pos: [3.2, 2.35, 6.0], target: [0, 1.45, 0] },
};

export class HybridCameraController {
  readonly controls: OrbitControls;
  private camera: THREE.PerspectiveCamera;
  private goal: CameraGoal | null = null;
  private idleOrbit = false;
  private locked = false;
  private manualActive = false;
  private lastLodTier: CameraLodTier = 'inspection';
  private onLodChange?: (tier: CameraLodTier) => void;
  private onManualOverride?: () => void;
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly orbitOffset = new THREE.Vector3();
  private readonly boundsSize = new THREE.Vector3();
  private readonly boundsCenter = new THREE.Vector3();
  private isSoftwareGl: boolean;
  private touchGestureActive = false;
  private touchGoalActive = false;
  private readonly touchGoalPos = new THREE.Vector3();
  private readonly touchGoalTarget = new THREE.Vector3();
  private readonly panLookOffset = new THREE.Vector3();
  private readonly panCamForward = new THREE.Vector3();
  private readonly panCamRight = new THREE.Vector3();
  private readonly panCamUp = new THREE.Vector3();
  private readonly panDeltaVec = new THREE.Vector3();
  private userHasInteracted = false;
  private parallaxTargetX = 0;
  private parallaxTargetY = 0;
  private readonly appliedParallax = new THREE.Vector3();
  private readonly desiredParallax = new THREE.Vector3();
  private assistantState: AssistantChoreographyState = 'IDLE_LANDING';
  private dollyTargetMul = 1.0;
  private dollyCurrentMul = 1.0;
  private readonly dollyScratchOffset = new THREE.Vector3();
  private readonly presetViews: Record<
    CameraPreset,
    { pos: [number, number, number]; target: [number, number, number] }
  > = {
    overview: { pos: [...DEFAULT_PRESET_VIEWS.overview.pos], target: [...DEFAULT_PRESET_VIEWS.overview.target] },
    hero: { pos: [...DEFAULT_PRESET_VIEWS.hero.pos], target: [...DEFAULT_PRESET_VIEWS.hero.target] },
    closeup: { pos: [...DEFAULT_PRESET_VIEWS.closeup.pos], target: [...DEFAULT_PRESET_VIEWS.closeup.target] },
    top: { pos: [...DEFAULT_PRESET_VIEWS.top.pos], target: [...DEFAULT_PRESET_VIEWS.top.target] },
    orbit: { pos: [...DEFAULT_PRESET_VIEWS.orbit.pos], target: [...DEFAULT_PRESET_VIEWS.orbit.target] },
  };

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    isSoftwareGl: boolean,
    opts?: {
      onLodChange?: (tier: CameraLodTier) => void;
      onManualOverride?: () => void;
    }
  ) {
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    this.onLodChange = opts?.onLodChange;
    this.onManualOverride = opts?.onManualOverride;

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 1.55;
    this.controls.maxDistance = 18.5;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.minPolarAngle = 0.14;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.65;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    // Strict manual-priority override: user interaction immediately cancels automated transitions & idle orbit
    this.controls.addEventListener('start', () => {
      this.manualActive = true;
      this.userHasInteracted = true;
      this.goal = null;
      this.touchGoalActive = false;
      if (this.idleOrbit) {
        this.idleOrbit = false;
        this.onManualOverride?.();
      }
    });
    this.controls.addEventListener('end', () => {
      this.manualActive = false;
    });

    const initial = this.presetViews.hero;
    this.camera.position.set(...initial.pos);
    this.controls.target.set(...initial.target);
    this.controls.update();
  }

  private syncControlsSilently() {
    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = prevDamping;
  }

  /**
   * Take temporary camera ownership for a 2-finger pinch-to-zoom & pan gesture.
   * Cancels scripted transitions/idle orbit and pauses OrbitControls so two-finger
   * gestures never double-apply or fight single-finger damping.
   */
  beginTouchGesture() {
    if (this.locked) return;
    this.touchGestureActive = true;
    this.touchGoalActive = true;
    this.manualActive = true;
    this.goal = null;
    if (this.idleOrbit) {
      this.idleOrbit = false;
      this.onManualOverride?.();
    }
    this.syncControlsSilently();
    this.touchGoalPos.copy(this.camera.position);
    this.touchGoalTarget.copy(this.controls.target);
    this.controls.enabled = false;
  }

  /**
   * Apply simultaneous pinch-to-zoom and screen-space camera panning within the
   * 3D Neural Cosmos bounds. Zero allocations per event.
   */
  applyTouchPinchPan(
    zoomScale: number,
    panDeltaX: number,
    panDeltaY: number,
    viewportHeight: number
  ) {
    if (this.locked) return;
    if (!this.touchGestureActive) {
      this.beginTouchGesture();
    }

    // Offset vector from target -> camera
    this.panLookOffset.copy(this.touchGoalPos).sub(this.touchGoalTarget);
    const currentDist = Math.max(0.01, this.panLookOffset.length());

    // Orthonormal screen-space camera basis derived from current goal pose
    this.panCamForward.copy(this.panLookOffset).divideScalar(-currentDist);
    this.panCamRight.crossVectors(this.panCamForward, this.upAxis);
    if (this.panCamRight.lengthSq() < 1e-6) {
      this.panCamRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
    }
    this.panCamRight.normalize();
    this.panCamUp.crossVectors(this.panCamRight, this.panCamForward).normalize();

    // 1. Screen-space pan scaled proportionally to distance & vertical FOV
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const worldPerPx =
      (2 * currentDist * Math.tan(fovRad * 0.5)) / Math.max(1, viewportHeight);

    this.panDeltaVec
      .set(0, 0, 0)
      .addScaledVector(this.panCamRight, -panDeltaX * worldPerPx * 1.05)
      .addScaledVector(this.panCamUp, panDeltaY * worldPerPx * 1.05);

    this.touchGoalTarget.add(this.panDeltaVec);

    // Softly bound camera target within the 3D Neural Cosmos scene volume
    this.touchGoalTarget.x = THREE.MathUtils.clamp(this.touchGoalTarget.x, -7.5, 7.5);
    this.touchGoalTarget.y = THREE.MathUtils.clamp(this.touchGoalTarget.y, 0.6, 6.2);
    this.touchGoalTarget.z = THREE.MathUtils.clamp(this.touchGoalTarget.z, -6.5, 6.5);

    // 2. Pinch-to-zoom along camera look axis clamped to OrbitControls min/max distance
    const safeScale = Math.max(0.5, Math.min(2.0, zoomScale || 1));
    const nextDist = THREE.MathUtils.clamp(
      currentDist / safeScale,
      this.controls.minDistance,
      this.controls.maxDistance
    );

    this.panLookOffset.divideScalar(currentDist).multiplyScalar(nextDist);
    this.touchGoalPos.copy(this.touchGoalTarget).add(this.panLookOffset);
    this.touchGoalActive = true;
  }

  /** Release 2-finger gesture ownership and hand control cleanly back to OrbitControls. */
  endTouchGesture() {
    if (!this.touchGestureActive) return;
    this.touchGestureActive = false;
    this.manualActive = false;
    this.syncControlsSilently();
    this.controls.enabled = !this.locked;
  }

  calibrateFromAvatarBounds(box: THREE.Box3, fovDeg = 46, aspect = 16 / 9) {
    if (box.isEmpty()) return;
    box.getSize(this.boundsSize);
    box.getCenter(this.boundsCenter);

    const h = Math.max(0.5, this.boundsSize.y);
    const w = Math.max(0.4, this.boundsSize.x);
    const d = Math.max(0.3, this.boundsSize.z);
    const cx = this.boundsCenter.x;
    const cz = this.boundsCenter.z;

    const halfTanV = Math.tan(THREE.MathUtils.degToRad(Math.max(20, Math.min(85, fovDeg)) * 0.5));
    const safeAspect = Math.max(0.5, Math.min(2.6, aspect || 16 / 9));
    const halfTanH = halfTanV * safeAspect;

    // Close-up framing: lock onto ~82% height (upper chest / face) at safe distance with clean headroom
    const focusY = box.min.y + h * 0.82;
    const distForHeight = (h * 0.275) / Math.max(0.15, halfTanV);
    const distForWidth = Math.max(w * 0.58, h * 0.175) / Math.max(0.15, halfTanH);
    const minSafeClearance = d * 0.5 + Math.max(1.48, h * 0.34);
    const safePortraitDist = Math.max(distForHeight, distForWidth, minSafeClearance);

    this.presetViews.closeup = {
      pos: [cx, focusY + h * 0.006, cz + safePortraitDist],
      target: [cx, focusY, cz],
    };

    // Upper-center stage framing: aim lower along the torso/emitter pedestal so the entire bust
    // sits cleanly in the upper two-thirds with the lower-third glass dock 100% unobstructed
    const heroTargetY = box.min.y + h * 0.28;
    const heroCamY = box.min.y + h * 0.50;
    const heroDist = Math.max(5.85, (h * 0.68) / Math.max(0.15, halfTanV));
    this.presetViews.hero = {
      pos: [cx, heroCamY, cz + heroDist],
      target: [cx, heroTargetY, cz],
    };

    // Prevent manual OrbitControls zoom from clipping through the avatar mesh
    this.controls.minDistance = Math.max(1.45, d * 0.5 + 0.92);
  }

  /** Applies calibrated upper-center hero framing once on initial model mount if user hasn't orbited */
  applyCalibratedHeroIfIdle() {
    if (this.userHasInteracted || this.manualActive || this.touchGestureActive) return;
    const view = this.presetViews.hero;
    this.camera.position.sub(this.appliedParallax);
    this.appliedParallax.set(0, 0, 0);
    this.camera.position.set(...view.pos);
    this.controls.target.set(...view.target);
    this.syncControlsSilently();
  }

  /** Feed normalized pointer coordinates (-1..1) for subtle, drift-free camera parallax */
  setPointerParallax(nx: number, ny: number, active: boolean) {
    if (!active) {
      this.parallaxTargetX = 0;
      this.parallaxTargetY = 0;
      return;
    }
    this.parallaxTargetX = THREE.MathUtils.clamp(nx, -1, 1);
    this.parallaxTargetY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  applyPreset(preset: CameraPreset) {
    const view = this.presetViews[preset] ?? this.presetViews.hero;
    this.touchGoalActive = false;
    this.goal = {
      position: new THREE.Vector3(...view.pos),
      target: new THREE.Vector3(...view.target),
    };
    this.idleOrbit = preset === 'orbit';
  }

  focusOnPoint(point: [number, number, number], distance = 2.65) {
    const target = new THREE.Vector3(point[0], point[1], point[2]);
    // Compute a clean viewing offset radially outward from origin so EON stays in peripheral frame
    const radial = new THREE.Vector3(point[0], 0, point[2]);
    if (radial.lengthSq() < 0.05) {
      radial.set(0.3, 0, 1);
    }
    radial.normalize();
    const pos = target
      .clone()
      .addScaledVector(radial, distance)
      .add(new THREE.Vector3(0, 0.42, 0));

    this.idleOrbit = false;
    this.touchGoalActive = false;
    this.goal = { position: pos, target };
  }

  private buildScaledHeroGoal(mul: number): CameraGoal {
    const view = this.presetViews.hero;
    const baseTarget = new THREE.Vector3(...view.target);
    const basePos = new THREE.Vector3(...view.pos);
    const offset = basePos.sub(baseTarget).multiplyScalar(mul);
    // Subtle vertical lift when dollying in 12% so portrait framing centers cleanly above the Live Audio Capsule
    const portraitLift = Math.max(0, 1 - mul) * 1.15;
    baseTarget.y += portraitLift;
    const scaledPos = baseTarget.clone().add(offset);
    return { position: scaledPos, target: baseTarget };
  }

  /**
   * 4-state portrait dolly choreography:
   * Moves ~12% closer (0.88x relative zoom multiplier) in active voice states,
   * pauses auto-damping while the user is dragging/orbiting, and gently recenters
   * on IDLE_LANDING <-> active session transitions or double-click reset.
   */
  setAssistantChoreographyState(state: AssistantChoreographyState) {
    if (state === this.assistantState) return;
    const wasIdle = this.assistantState === 'IDLE_LANDING';
    const isIdle = state === 'IDLE_LANDING';
    this.assistantState = state;
    this.dollyTargetMul = isIdle ? 1.0 : 0.88;

    if (wasIdle !== isIdle && !this.manualActive && !this.touchGestureActive && !this.locked) {
      this.touchGoalActive = false;
      this.idleOrbit = false;
      this.goal = this.buildScaledHeroGoal(this.dollyTargetMul);
      this.dollyCurrentMul = this.dollyTargetMul;
    }
  }

  reset() {
    this.touchGoalActive = false;
    this.idleOrbit = false;
    this.goal = this.buildScaledHeroGoal(this.dollyTargetMul);
    this.dollyCurrentMul = this.dollyTargetMul;
  }

  setImmediatePose(pos: THREE.Vector3, target: THREE.Vector3) {
    this.goal = null;
    this.touchGoalActive = false;
    this.camera.position.copy(pos);
    this.controls.target.copy(target);
    this.controls.update();
  }

  setIdleOrbit(enabled: boolean) {
    this.idleOrbit = enabled;
    if (enabled) {
      this.goal = null;
      this.touchGoalActive = false;
    }
  }

  setLocked(locked: boolean) {
    this.locked = locked;
    if (locked) {
      this.touchGestureActive = false;
      this.touchGoalActive = false;
    }
    this.controls.enabled = !locked && !this.touchGestureActive;
  }

  getLodTier(): CameraLodTier {
    const dist = this.camera.position.distanceTo(this.controls.target);
    if (dist > 9.2) return 'overview';
    if (dist < 4.1) return 'micro_topology';
    return 'inspection';
  }

  update(dt: number, reducedMotion: boolean): CameraLodTier {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Remove previous frame's parallax offset cleanly before OrbitControls / goal interpolation
    if (this.appliedParallax.lengthSq() > 1e-10) {
      this.camera.position.sub(this.appliedParallax);
    }

    if (this.touchGoalActive) {
      if (reducedMotion || this.isSoftwareGl) {
        this.camera.position.copy(this.touchGoalPos);
        this.controls.target.copy(this.touchGoalTarget);
      } else {
        const alpha = 1 - Math.exp(-18 * safeDt);
        this.camera.position.lerp(this.touchGoalPos, alpha);
        this.controls.target.lerp(this.touchGoalTarget, alpha);
      }

      this.camera.lookAt(this.controls.target);

      if (
        !this.touchGestureActive &&
        this.camera.position.distanceToSquared(this.touchGoalPos) < 0.00015 &&
        this.controls.target.distanceToSquared(this.touchGoalTarget) < 0.00015
      ) {
        this.camera.position.copy(this.touchGoalPos);
        this.controls.target.copy(this.touchGoalTarget);
        this.touchGoalActive = false;
        this.syncControlsSilently();
      }
    } else if (this.goal && !this.manualActive) {
      const alpha = reducedMotion ? 0.35 : 1 - Math.exp(-4.8 * safeDt);
      this.camera.position.lerp(this.goal.position, alpha);
      this.controls.target.lerp(this.goal.target, alpha);

      if (
        this.camera.position.distanceTo(this.goal.position) < 0.035 &&
        this.controls.target.distanceTo(this.goal.target) < 0.025
      ) {
        this.camera.position.copy(this.goal.position);
        this.controls.target.copy(this.goal.target);
        this.goal = null;
      }
    } else if (this.idleOrbit && !this.manualActive && !this.locked && !reducedMotion) {
      this.orbitOffset.copy(this.camera.position).sub(this.controls.target);
      this.orbitOffset.applyAxisAngle(this.upAxis, safeDt * 0.16);
      this.camera.position.copy(this.controls.target).add(this.orbitOffset);
    }

    if (!this.touchGestureActive && !this.touchGoalActive) {
      // Apply relative zoom multiplier around OrbitControls if state changed while user was dragging
      if (
        !this.manualActive &&
        !this.goal &&
        !this.locked &&
        Math.abs(this.dollyCurrentMul - this.dollyTargetMul) > 0.0005
      ) {
        const prevMul = this.dollyCurrentMul;
        this.dollyCurrentMul = reducedMotion
          ? this.dollyTargetMul
          : THREE.MathUtils.damp(this.dollyCurrentMul, this.dollyTargetMul, 3.6, safeDt);
        const ratio = this.dollyCurrentMul / Math.max(0.2, prevMul);
        this.dollyScratchOffset.copy(this.camera.position).sub(this.controls.target);
        const curDist = this.dollyScratchOffset.length();
        const nextDist = THREE.MathUtils.clamp(
          curDist * ratio,
          this.controls.minDistance,
          this.controls.maxDistance
        );
        if (curDist > 1e-4) {
          this.dollyScratchOffset.multiplyScalar(nextDist / curDist);
          this.camera.position.copy(this.controls.target).add(this.dollyScratchOffset);
        }
      }
      this.controls.update();
    }

    // Subtle damped mouse-tracking camera parallax (zero drift, automatically paused during drags)
    const allowParallax =
      !this.manualActive && !this.touchGestureActive && !this.touchGoalActive && !this.locked && !reducedMotion;
    this.desiredParallax.set(
      allowParallax ? this.parallaxTargetX * 0.24 : 0,
      allowParallax ? this.parallaxTargetY * 0.11 : 0,
      0
    );
    const parallaxAlpha = 1 - Math.exp(-4.2 * safeDt);
    this.appliedParallax.lerp(this.desiredParallax, parallaxAlpha);
    if (this.appliedParallax.lengthSq() > 1e-10) {
      this.camera.position.add(this.appliedParallax);
      this.camera.lookAt(this.controls.target);
    }

    const tier = this.getLodTier();
    if (tier !== this.lastLodTier) {
      this.lastLodTier = tier;
      this.onLodChange?.(tier);
    }
    return tier;
  }

  dispose() {
    this.controls.dispose();
  }
}
