import * as THREE from 'three';
import type {
  AssistantChoreographySnapshot,
  AudioSpectrumFrame,
  AvatarDebugEmotionMode,
  AvatarDebugVisemeId,
  AvatarFacialTelemetry,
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

export interface AvatarGazeInput {
  /** Normalized screen X in [-1, 1] */
  x: number;
  /** Normalized screen Y in [-1, 1] */
  y: number;
  /** True while pointer/touch was active within the last 3.5 seconds */
  active: boolean;
}

export interface AvatarDebugControlsInput {
  emotionOverride: AvatarDebugEmotionMode;
  eyeTrackingEnabled: boolean;
  activeViseme: { id: AvatarDebugVisemeId; weight: number } | null;
}

export interface CustomAvatarAsset {
  /** Primary .glb or .gltf object URL or remote URL */
  url: string;
  /** Display filename or label */
  name: string;
  /** Source kind so remote URLs aren't revoked as blob URLs */
  source?: 'file' | 'url';
  /** True when the server auto-rigged this session upload with 52 ARKit blendshapes */
  autoRigged?: boolean;
  /** Suggested filename when downloading an auto-rigged session model */
  downloadName?: string;
  /** Optional map of external .bin / texture relative filenames to blob URLs for multi-file .gltf uploads */
  resourceMap?: Record<string, string>;
}

export interface EonAvatarHandle {
  group: THREE.Group;
  /** Invisible interaction proxy covering the avatar for direct click-drag rotation */
  hitProxy: THREE.Object3D;
  /** Invisible interaction ring covering the circular emitter pedestal for mode cycling */
  pedestalHitProxy?: THREE.Object3D;
  /** Writes the world-space pedestal base center into `out` for screen projection */
  getPedestalWorldCenter?: (out: THREE.Vector3) => THREE.Vector3;
  /** True when rendering a loaded .glb/.gltf model (default or uploaded/URL custom model) */
  isCustomGlb: boolean;
  /** Active model display filename */
  filename?: string;
  /** Metadata describing discovered mouth morph targets / jaw rig for Settings feedback */
  morphSyncInfo?: AvatarMorphSyncInfo;
  /** Accumulates manual click-drag rotation delta (radians) */
  addManualRotation: (deltaYaw: number, deltaPitch?: number) => void;
  /** Smoothly returns manual rotation to neutral front-facing pose */
  resetPose: () => void;
  /** Immediately triggers an asymmetric natural blink cycle (for Debug HUD) */
  triggerBlink?: () => void;
  /** Reads real-time top-3 active ARKit blendshape weights & morph count */
  getFacialTelemetry?: (activeEmotion: string) => AvatarFacialTelemetry;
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
    syncMouthToVoice?: boolean,
    gaze?: AvatarGazeInput,
    choreography?: AssistantChoreographySnapshot
  ) => void;
  dispose: () => void;
}
