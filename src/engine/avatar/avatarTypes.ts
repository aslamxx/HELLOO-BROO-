import * as THREE from 'three';
import type {
  AudioSpectrumFrame,
  AvatarMorphSyncInfo,
  CameraLodTier,
} from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';

export interface AvatarIntroReveal {
  /** 0..1 vertical/optical materialization reveal */
  materialize: number;
  /** 0..1 glass/aura opacity multiplier */
  glassOpacityMul: number;
  /** Scale multiplier during awakening */
  scaleEase: number;
}

export interface CustomAvatarAsset {
  /** Primary .glb or .gltf object URL */
  url: string;
  /** Display filename */
  name: string;
  /** Optional map of external .bin / texture relative filenames to blob URLs for multi-file .gltf uploads */
  resourceMap?: Record<string, string>;
}

export interface EonAvatarHandle {
  group: THREE.Group;
  /** Invisible interaction proxy covering the avatar for direct click-drag rotation */
  hitProxy: THREE.Object3D;
  /** True when rendering a loaded .glb/.gltf model (default Meriel or uploaded custom model) */
  isCustomGlb: boolean;
  /** Metadata describing discovered mouth morph targets / jaw rig for Settings feedback */
  morphSyncInfo?: AvatarMorphSyncInfo;
  /** Accumulates manual click-drag rotation delta (radians) */
  addManualRotation: (deltaYaw: number, deltaPitch?: number) => void;
  /** Smoothly returns manual rotation to neutral front-facing pose */
  resetPose: () => void;
  /** Populates pre-allocated world-space neural anchor vectors (zero GC) */
  getNeuralAnchors?: (out: THREE.Vector3[]) => number;
  /** Copies world-space bounding box of the avatar into `out` for dynamic camera framing */
  getAvatarBounds?: (out: THREE.Box3) => THREE.Box3;
  update: (
    dt: number,
    elapsed: number,
    expr: AvatarExpressionOutput,
    spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    accentHex: string,
    reducedMotion: boolean,
    introReveal?: AvatarIntroReveal,
    cameraPos?: THREE.Vector3,
    syncMouthToVoice?: boolean
  ) => void;
  dispose: () => void;
}
