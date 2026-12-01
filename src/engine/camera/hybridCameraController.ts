import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraLodTier, CameraPreset } from '../../types/eon';

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const PRESET_VIEWS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [0, 4.35, 11.2], target: [0, 2.32, 0] },
  hero: { pos: [0, 2.46, 5.72], target: [0, 2.34, 0] },
  closeup: { pos: [0.14, 3.88, 2.18], target: [0, 3.82, 0.04] },
  top: { pos: [0.01, 10.8, 3.4], target: [0, 2.2, 0] },
  orbit: { pos: [3.2, 2.65, 5.85], target: [0, 2.34, 0] },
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
    this.onLodChange = opts?.onLodChange;
    this.onManualOverride = opts?.onManualOverride;

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 1.42;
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
      this.goal = null;
      if (this.idleOrbit) {
        this.idleOrbit = false;
        this.onManualOverride?.();
      }
    });
    this.controls.addEventListener('end', () => {
      this.manualActive = false;
    });

    const initial = PRESET_VIEWS.hero;
    this.camera.position.set(...initial.pos);
    this.controls.target.set(...initial.target);
    this.controls.update();
  }

  applyPreset(preset: CameraPreset) {
    const view = PRESET_VIEWS[preset] ?? PRESET_VIEWS.hero;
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
    this.goal = { position: pos, target };
  }

  reset() {
    this.applyPreset('hero');
  }

  setImmediatePose(pos: THREE.Vector3, target: THREE.Vector3) {
    this.goal = null;
    this.camera.position.copy(pos);
    this.controls.target.copy(target);
    this.controls.update();
  }

  setIdleOrbit(enabled: boolean) {
    this.idleOrbit = enabled;
    if (enabled) {
      this.goal = null;
    }
  }

  setLocked(locked: boolean) {
    this.locked = locked;
    this.controls.enabled = !locked;
  }

  getLodTier(): CameraLodTier {
    const dist = this.camera.position.distanceTo(this.controls.target);
    if (dist > 9.2) return 'overview';
    if (dist < 4.1) return 'micro_topology';
    return 'inspection';
  }

  update(dt: number, reducedMotion: boolean): CameraLodTier {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    if (this.goal && !this.manualActive) {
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

    this.controls.update();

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
