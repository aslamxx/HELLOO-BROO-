import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AeonPedestalMode,
  AudioSpectrumFrame,
  AvatarBehaviorState,
  AvatarFacialTelemetry,
  AvatarMorphSyncInfo,
  AvatarSentiment,
  CameraLodTier,
  CameraPreset,
  EonSettings,
  EonVisualMode,
  HologramFormation,
  HologramPreset,
  Participant,
  ParticleRipple,
  SmartRoomState,
  SpatialNode,
} from '../types/eon';
import { AvatarVoiceDriver } from '../engine/avatar/avatarVoiceDriver';
import type {
  AvatarDebugControlsInput,
  CustomAvatarAsset,
  EonAvatarHandle,
} from '../engine/avatar/avatarTypes';
import {
  loadCustomGlbAvatar,
  loadDefaultGlbAvatar,
} from '../engine/avatar/glbAvatarLoader';
import { buildFormationPositions, SPATIAL_NODES } from '../engine/cosmos/formations';
import {
  COSMOS_CANOPY_NODES,
  NeuralCosmosManager,
} from '../engine/cosmos/neuralCosmosManager';
import {
  SynapticNebulaNetwork,
  SYNAPTIC_NEBULA_NODES,
} from '../engine/cosmos/synapticNebulaNetwork';
import { CinematicBackdropDome } from '../engine/cosmos/cinematicBackdropDome';
import {
  CosmicEventDirector,
  type CosmicEventType,
} from '../engine/cosmos/cosmicEventDirector';
import {
  PeerBeaconsManager,
  type PeerBeaconUpdate,
} from '../engine/cosmos/peerBeaconsManager';
import { VisualModeController } from '../engine/modes/visualModeController';
import { AwakeningIntroController } from '../engine/intro/awakeningIntroController';
import { HybridCameraController } from '../engine/camera/hybridCameraController';
import { TouchGestureHandler } from '../engine/camera/touchGestureHandler';
import { SelectiveBloomPipeline } from '../engine/postProcessing';
import {
  createEonParticleMaterial,
  MAX_GPU_RIPPLES,
} from '../engine/shaders/particleShaders';
import {
  PEDESTAL_MODE_META,
  useAssistantSession,
} from '../context/AssistantSessionContext';
import { aeonSoundEngine } from '../engine/audio/aeonSoundEngine';

export interface HologramCameraActions {
  applyPreset: (preset: CameraPreset) => void;
  focusNode: (nodeId: string, distance?: number) => void;
  resetCamera: () => void;
  triggerCosmicEvent: (type?: CosmicEventType) => string;
}

export interface AvatarScreenAnchor {
  x: number;
  y: number;
  visible: boolean;
}

interface HologramCanvasProps {
  preset: HologramPreset;
  smartRoom: SmartRoomState;
  audioSpectrumRef: React.MutableRefObject<AudioSpectrumFrame>;
  avatarStateRef: React.MutableRefObject<AvatarBehaviorState>;
  avatarSentimentRef?: React.MutableRefObject<AvatarSentiment>;
  avatarScreenPosRef?: React.MutableRefObject<AvatarScreenAnchor>;
  avatarDebugControlsRef?: React.MutableRefObject<AvatarDebugControlsInput>;
  triggerBlinkNonce?: number;
  facialDebugHudOpen?: boolean;
  activeStudioIndex?: number;
  incomingRipple: ParticleRipple | null;
  incomingPeerBeacon: PeerBeaconUpdate | null;
  participants: Participant[];
  visualMode: EonVisualMode;
  settings: EonSettings;
  customAvatarAsset: CustomAvatarAsset | null;
  selectedNodeId: string | null;
  introActive: boolean;
  skipIntroNonce: number;
  replayIntroNonce: number;
  cameraActionRef: React.MutableRefObject<HologramCameraActions | null>;
  onSelectNode: (node: SpatialNode | null) => void;
  onIdleOrbitInterrupted?: () => void;
  onGlbError?: (message: string) => void;
  onDefaultAvatarDetected?: (filename: string | null) => void;
  onAvatarMorphInfo?: (info: AvatarMorphSyncInfo) => void;
  onFacialTelemetry?: (telemetry: AvatarFacialTelemetry) => void;
  onSpawnRipple: (coords: { x: number; y: number; z: number; colorHex: string }) => void;
  onLocalCursorMove?: (coords: { x: number; y: number; z: number }) => void;
  onIntroProgress?: (progress: number, phaseLabel: string) => void;
  onIntroGreetingCue?: () => void;
  onIntroComplete?: () => void;
  onPedestalModeCycle?: (mode: AeonPedestalMode) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    // Always free probe context immediately so iOS Safari never hits WebGL context limits
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Mesa|Microsoft Basic/i.test(renderer);
  } catch {
    return true;
  }
}

function detectIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectMobileGpu(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    detectIOSDevice() ||
    /Android|Mobile|Silk/i.test(navigator.userAgent || '') ||
    (window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false)
  );
}

export const HologramCanvas: React.FC<HologramCanvasProps> = ({
  preset,
  smartRoom,
  audioSpectrumRef,
  avatarStateRef,
  avatarSentimentRef,
  avatarScreenPosRef,
  avatarDebugControlsRef,
  triggerBlinkNonce = 0,
  facialDebugHudOpen = false,
  activeStudioIndex = 0,
  incomingRipple,
  incomingPeerBeacon,
  participants,
  visualMode,
  settings,
  customAvatarAsset,
  selectedNodeId,
  introActive,
  skipIntroNonce,
  replayIntroNonce,
  cameraActionRef,
  onSelectNode,
  onIdleOrbitInterrupted,
  onGlbError,
  onDefaultAvatarDetected,
  onAvatarMorphInfo,
  onFacialTelemetry,
  onSpawnRipple,
  onLocalCursorMove,
  onIntroProgress,
  onIntroGreetingCue,
  onIntroComplete,
  onPedestalModeCycle,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const {
    choreographyRef,
    pedestalMode,
    pedestalHovered,
    cyclePedestalMode,
    setPedestalHovered,
  } = useAssistantSession();
  const [pedestalFlashMode, setPedestalFlashMode] = useState<AeonPedestalMode | null>(null);
  const pedestalFlashTimerRef = useRef<number | null>(null);
  const pedestalLabelElRef = useRef<HTMLDivElement | null>(null);

  // Latest reactive props read inside the single rAF loop without recreating WebGLRenderer
  const presetRef = useRef(preset);
  const smartRoomRef = useRef(smartRoom);
  const settingsRef = useRef(settings);
  const customAvatarAssetRef = useRef(customAvatarAsset);
  const activeStudioIndexRef = useRef(activeStudioIndex);
  const avatarSentimentPropRef = useRef(avatarSentimentRef);
  const avatarScreenRef = useRef(avatarScreenPosRef);
  const avatarDebugControlsPropRef = useRef(avatarDebugControlsRef);
  const facialDebugHudOpenRef = useRef(facialDebugHudOpen);
  const introActiveInitialRef = useRef(introActive);
  const onSelectNodeRef = useRef(onSelectNode);
  const onSpawnRippleRef = useRef(onSpawnRipple);
  const onLocalCursorMoveRef = useRef(onLocalCursorMove);
  const onIdleOrbitInterruptedRef = useRef(onIdleOrbitInterrupted);
  const onGlbErrorRef = useRef(onGlbError);
  const onDefaultAvatarDetectedRef = useRef(onDefaultAvatarDetected);
  const onAvatarMorphInfoRef = useRef(onAvatarMorphInfo);
  const onFacialTelemetryRef = useRef(onFacialTelemetry);
  const onIntroProgressRef = useRef(onIntroProgress);
  const onIntroGreetingCueRef = useRef(onIntroGreetingCue);
  const onIntroCompleteRef = useRef(onIntroComplete);
  const onPedestalModeCycleRef = useRef(onPedestalModeCycle);
  const cyclePedestalModeRef = useRef(cyclePedestalMode);
  const setPedestalHoveredRef = useRef(setPedestalHovered);

  presetRef.current = preset;
  smartRoomRef.current = smartRoom;
  settingsRef.current = settings;
  customAvatarAssetRef.current = customAvatarAsset;
  activeStudioIndexRef.current = activeStudioIndex;
  avatarSentimentPropRef.current = avatarSentimentRef;
  avatarScreenRef.current = avatarScreenPosRef;
  avatarDebugControlsPropRef.current = avatarDebugControlsRef;
  facialDebugHudOpenRef.current = facialDebugHudOpen;
  onSelectNodeRef.current = onSelectNode;
  onSpawnRippleRef.current = onSpawnRipple;
  onLocalCursorMoveRef.current = onLocalCursorMove;
  onIdleOrbitInterruptedRef.current = onIdleOrbitInterrupted;
  onGlbErrorRef.current = onGlbError;
  onDefaultAvatarDetectedRef.current = onDefaultAvatarDetected;
  onAvatarMorphInfoRef.current = onAvatarMorphInfo;
  onFacialTelemetryRef.current = onFacialTelemetry;
  onIntroProgressRef.current = onIntroProgress;
  onIntroGreetingCueRef.current = onIntroGreetingCue;
  onIntroCompleteRef.current = onIntroComplete;
  onPedestalModeCycleRef.current = onPedestalModeCycle;
  cyclePedestalModeRef.current = cyclePedestalMode;
  setPedestalHoveredRef.current = setPedestalHovered;
  const visualModeRef = useRef(visualMode);
  visualModeRef.current = visualMode;

  // Imperative handles exposed from the Three.js mount effect
  const cosmosRef = useRef<NeuralCosmosManager | null>(null);
  const synapticNetRef = useRef<SynapticNebulaNetwork | null>(null);
  const cosmicDirectorRef = useRef<CosmicEventDirector | null>(null);
  const backdropDomeRef = useRef<CinematicBackdropDome | null>(null);
  const visualModeCtrlRef = useRef<VisualModeController | null>(null);
  const peerBeaconsRef = useRef<PeerBeaconsManager | null>(null);
  const introCtrlRef = useRef<AwakeningIntroController | null>(null);
  const cameraCtrlRef = useRef<HybridCameraController | null>(null);
  const bloomRef = useRef<SelectiveBloomPipeline | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const avatarHandleRef = useRef<EonAvatarHandle | null>(null);
  const avatarPrewarmedRef = useRef<boolean>(false);
  const isSoftwareGlRef = useRef<boolean>(false);
  const triggerFormationMorphRef = useRef<((formation: HologramFormation) => void) | null>(null);
  const pushRippleRef = useRef<((x: number, y: number, z: number, colorHex: string) => void) | null>(
    null
  );

  // Sync selected node highlight into 3D Neural Cosmos & Synaptic Nebula Network
  useEffect(() => {
    cosmosRef.current?.setSelectedNode(selectedNodeId);
    synapticNetRef.current?.setSelectedNode(selectedNodeId);
  }, [selectedNodeId]);

  // Manual blink trigger from Avatar Facial Debug HUD
  useEffect(() => {
    if (triggerBlinkNonce > 0) {
      avatarHandleRef.current?.triggerBlink?.();
    }
  }, [triggerBlinkNonce]);

  // Sync camera idleOrbit & lock settings
  useEffect(() => {
    cameraCtrlRef.current?.setIdleOrbit(settings.idleOrbit);
    cameraCtrlRef.current?.setLocked(settings.cameraLocked);
  }, [settings.idleOrbit, settings.cameraLocked]);

  // Sync selective bloom, motion blur toggle, backdrop scene & graphics tier
  useEffect(() => {
    const enableBloom = settings.bloomEnabled && settings.graphicsTier !== 'low';
    const enableMotionBlur =
      settings.motionBlurEnabled && !settings.reducedMotion && settings.graphicsTier !== 'low';
    bloomRef.current?.setEnabled(enableBloom);
    bloomRef.current?.setMotionBlurEnabled(enableMotionBlur);
  }, [settings.bloomEnabled, settings.motionBlurEnabled, settings.reducedMotion, settings.graphicsTier]);

  useEffect(() => {
    backdropDomeRef.current?.setBackdropScene(settings.backdropScene);
  }, [settings.backdropScene]);

  // Trigger GPU formation morph when preset.formation changes
  const prevFormationRef = useRef<HologramFormation>(preset.formation);
  useEffect(() => {
    if (preset.formation !== prevFormationRef.current) {
      prevFormationRef.current = preset.formation;
      triggerFormationMorphRef.current?.(preset.formation);
    }
  }, [preset.formation]);

  // Apply camera preset when preset.cameraPreset changes
  const prevCameraPresetRef = useRef<CameraPreset>(preset.cameraPreset);
  useEffect(() => {
    if (preset.cameraPreset !== prevCameraPresetRef.current) {
      prevCameraPresetRef.current = preset.cameraPreset;
      cameraCtrlRef.current?.applyPreset(preset.cameraPreset);
    }
  }, [preset.cameraPreset]);

  // Push incoming collaborative ripples into GPU 6-slot buffer
  useEffect(() => {
    if (!incomingRipple) return;
    pushRippleRef.current?.(
      incomingRipple.x,
      incomingRipple.y,
      incomingRipple.z,
      incomingRipple.colorHex
    );
  }, [incomingRipple]);

  // Sync Content-Aware Visual Mode into 3D VisualModeController & Cinematic Motion Backdrop
  useEffect(() => {
    visualModeCtrlRef.current?.setMode(visualMode);
    backdropDomeRef.current?.setMode(visualMode);
  }, [visualMode]);

  // Upsert incoming 3D collaborative peer beacon
  useEffect(() => {
    if (!incomingPeerBeacon) return;
    peerBeaconsRef.current?.upsertBeacon(incomingPeerBeacon);
  }, [incomingPeerBeacon]);

  // Prune stale beacons when participants leave room
  useEffect(() => {
    const activeIds = new Set(participants.map((p) => p.id));
    peerBeaconsRef.current?.pruneToParticipants(activeIds);
  }, [participants]);

  // Skip Awakening Intro on demand with zero-jump handoff to HybridCameraController
  useEffect(() => {
    if (skipIntroNonce <= 0) return;
    const ctrl = introCtrlRef.current;
    if (!ctrl || !ctrl.isActive()) return;
    const pose = ctrl.skip();
    cameraCtrlRef.current?.setImmediatePose(pose.cameraPos, pose.cameraTarget);
  }, [skipIntroNonce]);

  // Replay Awakening Intro on demand from Settings
  useEffect(() => {
    if (replayIntroNonce <= 0) return;
    introCtrlRef.current?.start(settingsRef.current.reducedMotion);
  }, [replayIntroNonce]);

  // Load AEON 3D avatar (uploaded asset or aeon-bust-textured.glb / aeon-avatar.glb in /public/models/)
  const sceneReadyVersionRef = useRef(0);
  const avatarAbortRef = useRef<AbortController | null>(null);
  const loadActiveAvatarRef = useRef<((assetOverride: CustomAvatarAsset | null) => Promise<void>) | null>(null);

  useEffect(() => {
    const loadAvatar = loadActiveAvatarRef.current;
    if (!loadAvatar) return;
    void loadAvatar(customAvatarAsset);
  }, [customAvatarAsset]);

  // Primary single-WebGLRenderer lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isIOS = detectIOSDevice();
    const isMobileGpu = detectMobileGpu();
    isSoftwareGlRef.current = isSoftwareGl;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060609);
    scene.fog = new THREE.FogExp2(0x060609, 0.015);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(46, width / Math.max(1, height), 0.05, 90);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl || isIOS ? 'default' : 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      onIntroCompleteRef.current?.();
      return;
    }
    setWebglUnavailable(false);
    const dprCap =
      isSoftwareGl || settingsRef.current.graphicsTier === 'low'
        ? 1
        : isMobileGpu || settingsRef.current.graphicsTier === 'balanced'
          ? 1.5
          : 2;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl && !isIOS;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    // Procedural studio PBR environment for crisp alabaster, metal & skin reflections without glare
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.48;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      envRT = null;
    }

    // Three-Point + Dual-Tone Shoulder Rim Studio Lighting:
    // 1. Soft alabaster key light (#F4F4F6, 1.45)
    // 2. Left-rear cool violet rim spotlight (#A855F7) separating hair & shoulder from obsidian
    // 3. Right-rear cool cyan rim spotlight (#38BDF8) carving crisp silhouette separation
    // 4. Holographic emitter pedestal cyan uplight (#38BDF8, 1.15)
    const hemiLight = new THREE.HemisphereLight(0xf4f4f6, 0x0b0a14, 0.34);

    const shadowKeyLight = new THREE.DirectionalLight(0xf4f4f6, 1.45);
    shadowKeyLight.position.set(1.4, 4.1, 3.3);
    shadowKeyLight.target.position.set(0, 2.0, 0);
    shadowKeyLight.castShadow = !isSoftwareGl && !isIOS;
    shadowKeyLight.shadow.mapSize.set(isMobileGpu ? 512 : 1024, isMobileGpu ? 512 : 1024);
    shadowKeyLight.shadow.camera.near = 1;
    shadowKeyLight.shadow.camera.far = 22;
    shadowKeyLight.shadow.camera.left = -6;
    shadowKeyLight.shadow.camera.right = 6;
    shadowKeyLight.shadow.camera.top = 6;
    shadowKeyLight.shadow.camera.bottom = -6;
    shadowKeyLight.shadow.bias = -0.0005;
    shadowKeyLight.shadow.normalBias = 0.02;

    const rimSpotLight = new THREE.SpotLight(0xa855f7, 3.6, 16, 0.55, 0.85, 1.2);
    rimSpotLight.position.set(-2.35, 4.15, -2.4);
    rimSpotLight.target.position.set(0, 2.2, 0);

    const cyanRimSpotLight = new THREE.SpotLight(0x38bdf8, 2.8, 16, 0.55, 0.85, 1.2);
    cyanRimSpotLight.position.set(2.4, 3.85, -2.35);
    cyanRimSpotLight.target.position.set(0, 2.15, 0);

    const pedestalUpLight = new THREE.PointLight(0x38bdf8, 1.15, 6, 1.4);
    pedestalUpLight.position.set(0, 0.45, 0.75);

    scene.add(
      hemiLight,
      shadowKeyLight,
      shadowKeyLight.target,
      rimSpotLight,
      rimSpotLight.target,
      cyanRimSpotLight,
      cyanRimSpotLight.target,
      pedestalUpLight
    );

    // 360° Living Cinematic Photo + Volumetric Motion Backdrop Dome behind the Neural Cosmos
    const backdropDome = new CinematicBackdropDome(isSoftwareGl || isMobileGpu);
    backdropDome.setMode(visualModeRef.current);
    backdropDome.setBackdropScene(settingsRef.current.backdropScene);
    backdropDomeRef.current = backdropDome;
    scene.add(backdropDome.mesh);

    // Primary EON Avatar Loader: loads .glb model first, keeping procedural avatar strictly as silent fallback
    let disposed = false;
    const avatarBoundsScratch = new THREE.Box3();
    const calibrateCamerasFromAvatar = (handle: EonAvatarHandle | null) => {
      if (!handle) return;
      if (handle.getAvatarBounds) {
        handle.getAvatarBounds(avatarBoundsScratch);
      } else {
        handle.group.updateMatrixWorld(true);
        avatarBoundsScratch.setFromObject(handle.group);
      }
      if (!avatarBoundsScratch.isEmpty()) {
        introCtrlRef.current?.calibrateFromAvatarBounds(
          avatarBoundsScratch,
          camera.fov,
          camera.aspect
        );
        cameraCtrlRef.current?.calibrateFromAvatarBounds(
          avatarBoundsScratch,
          camera.fov,
          camera.aspect
        );
        if (!introCtrlRef.current?.isActive()) {
          cameraCtrlRef.current?.applyCalibratedHeroIfIdle();
        }
      }
    };

    const prewarmAvatarResources = (handle: EonAvatarHandle) => {
      // Upload all avatar PBR textures ahead of frame 1 to prevent mid-intro hitching
      const uploadedTextures = new Set<THREE.Texture>();
      const textureSlots = [
        'map',
        'normalMap',
        'roughnessMap',
        'metalnessMap',
        'emissiveMap',
        'aoMap',
        'alphaMap',
      ] as const;

      handle.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const matRecord = mat as unknown as Record<string, unknown>;
          for (const slot of textureSlots) {
            const tex = matRecord[slot];
            if (tex instanceof THREE.Texture && !uploadedTextures.has(tex)) {
              uploadedTextures.add(tex);
              try {
                renderer.initTexture(tex);
              } catch {
                // Ignore if context is currently lost or texture not yet ready
              }
            }
          }
        }
      });

      // Compile lighting, Fresnel, and materialization shaders off-frame on hardware WebGL
      // (skipped on software WebGL per performance safety guidelines)
      if (!isSoftwareGl) {
        try {
          renderer.compile(scene, camera);
        } catch {
          // Graceful fallback if shader compilation is deferred by driver
        }
      }
    };

    const mountAvatarHandle = (nextHandle: EonAvatarHandle) => {
      avatarPrewarmedRef.current = false;
      if (avatarHandleRef.current) {
        scene.remove(avatarHandleRef.current.group);
        avatarHandleRef.current.dispose();
      }
      nextHandle.group.visible = true;
      avatarHandleRef.current = nextHandle;
      scene.add(nextHandle.group);
      nextHandle.group.updateMatrixWorld(true);
      calibrateCamerasFromAvatar(nextHandle);
      prewarmAvatarResources(nextHandle);
      avatarPrewarmedRef.current = true;
      onAvatarMorphInfoRef.current?.(
        nextHandle.morphSyncInfo ?? {
          source: nextHandle.isCustomGlb ? 'glb' : 'procedural',
          boundMouthMorphCount: 0,
          totalMorphCount: 0,
          hasJawBone: !nextHandle.isCustomGlb,
        }
      );
    };

    const loadActiveAvatar = async (assetOverride: CustomAvatarAsset | null) => {
      avatarAbortRef.current?.abort();
      const controller = new AbortController();
      avatarAbortRef.current = controller;
      const loadVersion = ++sceneReadyVersionRef.current;

      const isStale = () =>
        disposed || controller.signal.aborted || loadVersion !== sceneReadyVersionRef.current;

      // 1. User-uploaded .glb / .gltf model asset override
      if (assetOverride) {
        try {
          const customHandle = await loadCustomGlbAvatar(
            assetOverride.url,
            isSoftwareGl,
            controller.signal,
            assetOverride.resourceMap
          );
          if (isStale()) {
            customHandle.dispose();
            return;
          }
          mountAvatarHandle(customHandle);
          return;
        } catch (err) {
          if (isStale()) return;
          onGlbErrorRef.current?.(
            err instanceof Error
              ? `Custom avatar could not be loaded: ${err.message}`
              : 'Custom GLB/GLTF avatar failed to load.'
          );
          if (avatarHandleRef.current) return;
        }
      }

      // 2. Primary default model: public/models/aeon-avatar.glb (built from aeon-bust-textured.glb with 52 ARKit morphs + rig)
      try {
        const loadedDefault = await loadDefaultGlbAvatar(isSoftwareGl, controller.signal);
        if (isStale()) {
          loadedDefault?.handle.dispose();
          return;
        }
        if (loadedDefault) {
          onDefaultAvatarDetectedRef.current?.(loadedDefault.filename);
          mountAvatarHandle(loadedDefault.handle);
          return;
        }
        onDefaultAvatarDetectedRef.current?.(null);
      } catch (err) {
        if (isStale()) return;
        console.error('[AEON Avatar] Failed to load default GLB avatar:', err);
        onDefaultAvatarDetectedRef.current?.(null);
        onGlbErrorRef.current?.(
          err instanceof Error
            ? `AEON avatar GLB failed to load: ${err.message}`
            : 'AEON avatar GLB failed to load.'
        );
      }
    };

    loadActiveAvatarRef.current = loadActiveAvatar;
    void loadActiveAvatar(customAvatarAssetRef.current);

    // Neural Cosmos Spatial FUI
    const cosmos = new NeuralCosmosManager(isSoftwareGl);
    cosmosRef.current = cosmos;
    scene.add(cosmos.group);

    // Keep legacy cylindrical synaptic conduits detached so the AEON stage stays serene & debris-free
    const synapticNet = new SynapticNebulaNetwork(isSoftwareGl);
    synapticNet.group.visible = false;
    synapticNetRef.current = synapticNet;

    // Dynamic Cosmic Events Director (pooled meteors/waves/bursts; orbital cylindrical craft disabled)
    const cosmicDirector = new CosmicEventDirector(isSoftwareGl, false);
    cosmicDirectorRef.current = cosmicDirector;
    scene.add(cosmicDirector.group);

    // 5 Content-Aware Spatial Visual Modes
    const visualModeCtrl = new VisualModeController();
    visualModeCtrl.setMode(visualModeRef.current);
    visualModeCtrlRef.current = visualModeCtrl;
    scene.add(visualModeCtrl.group);

    // Collaborative 3D Peer Beacons
    const peerBeacons = new PeerBeaconsManager();
    peerBeaconsRef.current = peerBeacons;
    scene.add(peerBeacons.group);

    // 7-Second Live Three.js EON Awakening Intro Choreography
    const introCtrl = new AwakeningIntroController();
    if (introActiveInitialRef.current) {
      introCtrl.start(settingsRef.current.reducedMotion);
    }
    introCtrlRef.current = introCtrl;

    // GPU-Morphed Neural Particle Cloud (zero per-frame CPU float looping)
    const particleCount =
      isSoftwareGl || settingsRef.current.graphicsTier === 'low'
        ? 4200
        : isMobileGpu
          ? 4800
          : settingsRef.current.graphicsTier === 'balanced'
            ? 8400
            : 12000;

    const formationCache = new Map<HologramFormation, Float32Array>();
    const getFormationBuffer = (formation: HologramFormation) => {
      let buf = formationCache.get(formation);
      if (!buf) {
        buf = buildFormationPositions(formation, particleCount);
        formationCache.set(formation, buf);
      }
      return buf;
    };

    const initialPositions = getFormationBuffer(presetRef.current.formation);
    const seeds = new Float32Array(particleCount);
    const bands = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const s = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      seeds[i] = s - Math.floor(s);
      bands[i] = (i % 3) / 3 + 0.12;
    }

    const particleGeo = new THREE.BufferGeometry();
    // Standard position attr required for Three.js frustum culling bounds
    particleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(initialPositions), 3));
    const attrFrom = new THREE.BufferAttribute(new Float32Array(initialPositions), 3);
    const attrTo = new THREE.BufferAttribute(new Float32Array(initialPositions), 3);
    particleGeo.setAttribute('aPosFrom', attrFrom);
    particleGeo.setAttribute('aPosTo', attrTo);
    particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    particleGeo.setAttribute('aBand', new THREE.BufferAttribute(bands, 1));
    particleGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.38, 0), 12);

    const { material: particleMat, uniforms: particleUniforms } =
      createEonParticleMaterial(pixelRatio);
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    particlePoints.frustumCulled = false;
    scene.add(particlePoints);

    let morphProgress = 1;
    let activeFormation = presetRef.current.formation;

    triggerFormationMorphRef.current = (nextFormation: HologramFormation) => {
      if (nextFormation === activeFormation) return;
      const currentTarget = attrTo.array as Float32Array;
      (attrFrom.array as Float32Array).set(currentTarget);
      attrFrom.needsUpdate = true;

      const nextBuf = getFormationBuffer(nextFormation);
      (attrTo.array as Float32Array).set(nextBuf);
      attrTo.needsUpdate = true;

      morphProgress = 0;
      particleUniforms.uMorphProgress.value = 0;
      activeFormation = nextFormation;
    };

    // 6-slot simultaneous ripple ring buffer
    let nextRippleSlot = 0;
    const rippleAges = new Float32Array(MAX_GPU_RIPPLES).fill(-1);
    pushRippleRef.current = (x: number, y: number, z: number, colorHex: string) => {
      const slot = nextRippleSlot % MAX_GPU_RIPPLES;
      nextRippleSlot++;
      rippleAges[slot] = 0;
      particleUniforms.uRipples.value[slot].set(x, y, z, 0);
      particleUniforms.uRippleColors.value[slot].set(colorHex || '#22D3EE');
    };

    // Hybrid Camera Controller
    const cameraCtrl = new HybridCameraController(camera, renderer.domElement, isSoftwareGl, {
      onManualOverride: () => onIdleOrbitInterruptedRef.current?.(),
    });
    if (!introActiveInitialRef.current) {
      cameraCtrl.applyPreset(presetRef.current.cameraPreset);
    }
    cameraCtrl.setIdleOrbit(settingsRef.current.idleOrbit);
    cameraCtrl.setLocked(settingsRef.current.cameraLocked);
    cameraCtrlRef.current = cameraCtrl;
    calibrateCamerasFromAvatar(avatarHandleRef.current);

    cameraActionRef.current = {
      applyPreset: (p) => cameraCtrl.applyPreset(p),
      focusNode: (nodeId, dist) => {
        const canopyNode = COSMOS_CANOPY_NODES.find((n) => n.id === nodeId);
        const node =
          canopyNode ??
          SPATIAL_NODES.find((n) => n.id === nodeId) ??
          SYNAPTIC_NEBULA_NODES.find((n) => n.id === nodeId);
        if (node) {
          const isSynaptic = !canopyNode && nodeId.startsWith('nebula-');
          if (isSynaptic) {
            synapticNet.triggerNodePulse(nodeId);
          }
          const defaultDist = canopyNode
            ? Math.max(3.6, canopyNode.radius * 2.55)
            : isSynaptic
              ? 4.8
              : 2.75;
          cameraCtrl.focusOnPoint(node.position, dist ?? defaultDist);
        }
      },
      resetCamera: () => {
        onSelectNodeRef.current(null);
        avatarHandleRef.current?.resetPose();
        cameraCtrl.reset();
      },
      triggerCosmicEvent: (type) => {
        cosmicDirector.triggerEvent(type);
        return cosmicDirector.getLastEventLabel();
      },
    };

    // GPU-gated Selective Bloom + Camera-Velocity Motion Blur pipeline
    // On iOS WebKit, bypass MSAA HalfFloat EffectComposer to avoid Metal FBO flicker & VRAM crashes
    const bloomPipeline = new SelectiveBloomPipeline(
      renderer,
      scene,
      camera,
      width,
      height,
      isSoftwareGl,
      settingsRef.current.bloomEnabled && settingsRef.current.graphicsTier !== 'low',
      settingsRef.current.motionBlurEnabled &&
        !settingsRef.current.reducedMotion &&
        settingsRef.current.graphicsTier !== 'low',
      isIOS
    );
    bloomRef.current = bloomPipeline;

    // Invisible interaction sphere for cosmic ripple spawning when tapping open space
    const rippleHitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 20, 16),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    rippleHitSphere.position.set(0, 2.38, 0);
    scene.add(rippleHitSphere);

    // Raycaster & pointer drag-vs-tap + direct EON avatar rotation arbitration
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pointerDownActive = false;
    let isDraggingAvatar = false;
    let avatarDragPointerId = -1;
    let lastAvatarDragX = 0;
    let lastAvatarDragY = 0;
    let avatarSpinBlurX = 0;
    let avatarSpinBlurY = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    let avatarDragExceededThreshold = false;
    const AVATAR_DRAG_DEADZONE_PX = 16;

    const endAvatarDrag = (pointerId?: number) => {
      if (!isDraggingAvatar) return;
      if (pointerId !== undefined && pointerId !== avatarDragPointerId) return;
      isDraggingAvatar = false;
      avatarDragExceededThreshold = false;
      if (
        avatarDragPointerId >= 0 &&
        renderer.domElement.hasPointerCapture?.(avatarDragPointerId)
      ) {
        try {
          renderer.domElement.releasePointerCapture(avatarDragPointerId);
        } catch {
          // ignore if capture was already released
        }
      }
      avatarDragPointerId = -1;
      // Smoothly return avatar to front-facing pose so accidental clicks or releases never leave her stuck at an odd angle
      avatarHandleRef.current?.resetPose();
      cameraCtrl.controls.enabled =
        !settingsRef.current.cameraLocked && !touchGestureHandler.isMultiTouchActive();
      renderer.domElement.style.cursor = settingsRef.current.cameraLocked ? 'default' : 'grab';
    };

    // Capture phase ensures dragging directly on EON takes priority cleanly over OrbitControls
    const onPointerDown = (e: PointerEvent) => {
      if (touchGestureHandler.isMultiTouchActive()) {
        pointerDownActive = false;
        return;
      }

      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerDownActive = true;

      if (introCtrl.isActive() || !e.isPrimary || e.button !== 0) return;

      const avatar = avatarHandleRef.current;
      if (!avatar?.hitProxy) return;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      // Clicking the emitter pedestal ring should allow a clean mode-cycle tap (or OrbitControls drag) without hijacking into avatar rotation
      if (avatar.pedestalHitProxy && raycaster.intersectObject(avatar.pedestalHitProxy, false).length > 0) {
        return;
      }
      const avatarHits = raycaster.intersectObject(avatar.hitProxy, false);
      if (avatarHits.length > 0) {
        isDraggingAvatar = true;
        avatarDragExceededThreshold = false;
        avatarDragPointerId = e.pointerId;
        lastAvatarDragX = e.clientX;
        lastAvatarDragY = e.clientY;
        cameraCtrl.controls.enabled = false;
        renderer.domElement.style.cursor = 'grabbing';
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // ignore synthetic pointer events
        }
        e.stopImmediatePropagation();
      }
    };

    let lastBeaconEmitMs = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (introCtrl.isActive() || touchGestureHandler.isMultiTouchActive()) return;

      // Active manual EON avatar rotation drag (only engages after intentional horizontal drag deadzone)
      if (isDraggingAvatar && e.pointerId === avatarDragPointerId) {
        const totalDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        if (!avatarDragExceededThreshold) {
          if (totalDist < AVATAR_DRAG_DEADZONE_PX) {
            lastAvatarDragX = e.clientX;
            lastAvatarDragY = e.clientY;
            return;
          }
          avatarDragExceededThreshold = true;
        }
        const dx = e.clientX - lastAvatarDragX;
        lastAvatarDragX = e.clientX;
        lastAvatarDragY = e.clientY;

        avatarHandleRef.current?.addManualRotation(dx * 0.0085, 0);
        avatarSpinBlurX = THREE.MathUtils.clamp(dx * 0.00045, -0.014, 0.014);
        avatarSpinBlurY = 0;
        return;
      }

      if (isSoftwareGl) return;
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      // Affordance cursor when hovering clickable Pedestal Mode Ring, AEON body, or Cosmos nodes
      const avatar = avatarHandleRef.current;
      const hittingPedestal = Boolean(
        avatar?.pedestalHitProxy &&
          raycaster.intersectObject(avatar.pedestalHitProxy, false).length > 0
      );
      setPedestalHoveredRef.current(hittingPedestal);

      if (hittingPedestal) {
        cosmos.setHoveredNode(null);
        renderer.domElement.style.cursor = 'pointer';
      } else if (avatar?.hitProxy && raycaster.intersectObject(avatar.hitProxy, false).length > 0) {
        cosmos.setHoveredNode(null);
        renderer.domElement.style.cursor = 'grab';
      } else {
        const hits = raycaster.intersectObjects(cosmos.hitMeshes, false);
        if (hits.length > 0) {
          const nodeId = hits[0].object.userData?.spatialNodeId as string | undefined;
          cosmos.setHoveredNode(nodeId ?? null);
          renderer.domElement.style.cursor = 'pointer';
        } else {
          cosmos.setHoveredNode(null);
          renderer.domElement.style.cursor = settingsRef.current.cameraLocked ? 'default' : 'grab';
        }
      }

      // Throttled 3D spatial presence beacon emission for collaborative room peers
      const nowMs = performance.now();
      if (onLocalCursorMoveRef.current && nowMs - lastBeaconEmitMs > 140) {
        const sphereHits = raycaster.intersectObject(rippleHitSphere, false);
        if (sphereHits.length > 0) {
          lastBeaconEmitMs = nowMs;
          const pt = sphereHits[0].point;
          onLocalCursorMoveRef.current({ x: pt.x, y: pt.y, z: pt.z });
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasDraggingAvatar = isDraggingAvatar && e.pointerId === avatarDragPointerId;
      endAvatarDrag(e.pointerId);

      if (!pointerDownActive) return;
      pointerDownActive = false;
      if (introCtrl.isActive() || touchGestureHandler.isMultiTouchActive()) return;
      const distMoved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (distMoved > 8) return; // User was rotating EON or orbiting/panning camera

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      // Layer 0 priority: Clickable Pedestal Mode Ring -> cycles Pulse / Unknot / Spark
      const avatar = avatarHandleRef.current;
      if (
        avatar?.pedestalHitProxy &&
        raycaster.intersectObject(avatar.pedestalHitProxy, false).length > 0
      ) {
        const nextMode = cyclePedestalModeRef.current();
        const meta = PEDESTAL_MODE_META[nextMode];
        aeonSoundEngine.playMoodTick(nextMode);
        pushRippleRef.current?.(0, 0.35, 0, meta.accentHex);
        setPedestalFlashMode(nextMode);
        if (pedestalFlashTimerRef.current !== null) {
          window.clearTimeout(pedestalFlashTimerRef.current);
        }
        pedestalFlashTimerRef.current = window.setTimeout(() => {
          pedestalFlashTimerRef.current = null;
          setPedestalFlashMode(null);
        }, 1500);
        onPedestalModeCycleRef.current?.(nextMode);
        return;
      }

      if (wasDraggingAvatar) return; // Simple tap directly on EON keeps pose calm without spawning behind-her ripple

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);

      // Layer 1 priority: Spatial Node selection & smooth focus
      const nodeHits = raycaster.intersectObjects(cosmos.hitMeshes, false);
      if (nodeHits.length > 0) {
        const nodeId = nodeHits[0].object.userData?.spatialNodeId as string | undefined;
        const node = cosmos.getNodeById(nodeId ?? null);
        if (node) {
          onSelectNodeRef.current(node);
          cameraCtrl.focusOnPoint(node.position, 2.85);
          pushRippleRef.current?.(node.position[0], node.position[1], node.position[2], node.colorHex);
          return;
        }
      }

      // Layer 2: Collaborative energy ripple in Neural Cosmos
      const sphereHits = raycaster.intersectObject(rippleHitSphere, false);
      if (sphereHits.length > 0) {
        const pt = sphereHits[0].point;
        const colorHex = smartRoomRef.current.bulbs.on
          ? smartRoomRef.current.bulbs.colorHex
          : '#22D3EE';
        pushRippleRef.current?.(pt.x, pt.y, pt.z, colorHex);
        onSpawnRippleRef.current({ x: pt.x, y: pt.y, z: pt.z, colorHex });
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      endAvatarDrag(e.pointerId);
      pointerDownActive = false;
    };

    // Double-click smoothly resets EON avatar rotation & default hero camera pose
    const onDoubleClick = () => {
      if (introCtrl.isActive()) return;
      avatarHandleRef.current?.resetPose();
      onSelectNodeRef.current(null);
      cameraCtrl.reset();
      const colorHex = smartRoomRef.current.bulbs.on
        ? smartRoomRef.current.bulbs.colorHex
        : '#22D3EE';
      pushRippleRef.current?.(0, 2.38, 0, colorHex);
    };

    // Passive scroll/wheel-linked spatial parallax & orbital tilt for holographic Earth horizon
    let wheelParallaxOffset = 0;
    let wheelOrbitalTilt = 0;
    const onStageWheel = (e: WheelEvent) => {
      if (introCtrl.isActive()) return;
      const dy = THREE.MathUtils.clamp(e.deltaY, -140, 140) / 140;
      const dx = THREE.MathUtils.clamp(e.deltaX, -140, 140) / 140;
      wheelParallaxOffset = THREE.MathUtils.clamp(wheelParallaxOffset + dy * 0.28, -1.25, 1.25);
      wheelOrbitalTilt = THREE.MathUtils.clamp(
        wheelOrbitalTilt + (dx * 0.065 + dy * 0.042),
        -0.22,
        0.22
      );
      cosmos.setScrollParallax(
        wheelParallaxOffset,
        wheelOrbitalTilt,
        dy * 0.14 + dx * 0.12
      );
    };

    // Dedicated touch-gesture handler for 2-finger pinch-to-zoom, camera panning, and double-tap reset
    const touchGestureHandler = new TouchGestureHandler(renderer.domElement, {
      canHandle: () => !introCtrl.isActive() && !settingsRef.current.cameraLocked,
      onGestureStart: () => {
        endAvatarDrag();
        pointerDownActive = false;
        cameraCtrl.beginTouchGesture();
      },
      onPinchPan: (zoomScale, panDeltaX, panDeltaY, viewportHeight) => {
        cameraCtrl.applyTouchPinchPan(zoomScale, panDeltaX, panDeltaY, viewportHeight);
        // Couple touch pan/pinch subtly with holographic Earth horizon parallax
        const normX = THREE.MathUtils.clamp(panDeltaX / Math.max(1, viewportHeight), -0.25, 0.25);
        const normY = THREE.MathUtils.clamp(panDeltaY / Math.max(1, viewportHeight), -0.25, 0.25);
        const zoomDelta = THREE.MathUtils.clamp(zoomScale - 1, -0.2, 0.2);
        wheelParallaxOffset = THREE.MathUtils.clamp(
          wheelParallaxOffset - normY * 1.4 - zoomDelta * 0.9,
          -1.25,
          1.25
        );
        wheelOrbitalTilt = THREE.MathUtils.clamp(
          wheelOrbitalTilt + normX * 0.45,
          -0.22,
          0.22
        );
        cosmos.setScrollParallax(
          wheelParallaxOffset,
          wheelOrbitalTilt,
          normX * 0.65
        );
      },
      onGestureEnd: () => {
        cameraCtrl.endTouchGesture();
      },
      onDoubleTap: () => {
        onDoubleClick();
      },
    });

    // Global passive pointer & touch gaze tracking so AEON's Neck (35%) + Head (65%) gently follow cursor/touch
    const gazeState = { x: 0, y: 0, lastActiveMs: 0 };
    const gazeScratch = { x: 0, y: 0, active: false };
    const updateGlobalGaze = (clientX: number, clientY: number) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      gazeState.x = THREE.MathUtils.clamp((clientX / vw) * 2 - 1, -1, 1);
      gazeState.y = THREE.MathUtils.clamp(-((clientY / vh) * 2 - 1), -1, 1);
      gazeState.lastActiveMs = performance.now();
    };
    const onGlobalPointerMove = (e: PointerEvent) => {
      updateGlobalGaze(e.clientX, e.clientY);
    };
    const onGlobalTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) {
        updateGlobalGaze(touch.clientX, touch.clientY);
      }
    };
    window.addEventListener('pointermove', onGlobalPointerMove, { passive: true });
    window.addEventListener('touchmove', onGlobalTouchMove, { passive: true });

    renderer.domElement.addEventListener('pointerdown', onPointerDown, { capture: true });
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.addEventListener('wheel', onStageWheel, { passive: true });

    // ResizeObserver for crisp responsive viewport adaptation (guarded against iOS Safari URL-bar jitter)
    let lastWidth = width;
    let lastHeight = height;
    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      if (w === lastWidth && h === lastHeight) return;
      const significantLayoutChange = Math.abs(w - lastWidth) > 2 || Math.abs(h - lastHeight) > 84;
      lastWidth = w;
      lastHeight = h;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      bloomPipeline.setSize(w, h);
      if (significantLayoutChange) {
        calibrateCamerasFromAvatar(avatarHandleRef.current);
      }
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Graceful WebGL context loss/restore recovery for iPhone Safari memory pressure & tab switches
    let contextLost = false;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      lastTime = performance.now();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    // Software WebGL fenceSync pacing helper
    const gl = renderer.getContext() as WebGL2RenderingContext;
    let rafId = 0;
    let timerId = 0;

    const scheduleNext = (fn: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(fn);
        return;
      }
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED;
          if (status === gl.TIMEOUT_EXPIRED) {
            timerId = window.setTimeout(poll, 24);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(fn, 80);
          }
        };
        timerId = window.setTimeout(poll, 32);
      } else {
        timerId = window.setTimeout(fn, 110);
      }
    };

    const voiceDriver = new AvatarVoiceDriver();
    const bulbColor = new THREE.Color(0x22d3ee);
    const lightColorViolet = new THREE.Color(0xa855f7);
    const lightColorCyan = new THREE.Color(0x38bdf8);
    const lightColorMagenta = new THREE.Color(0xd946ef);
    const targetRimColorA = new THREE.Color(0xa855f7);
    const targetRimColorB = new THREE.Color(0xd946ef);
    const targetPedestalColor = new THREE.Color(0xa855f7);
    let smoothSpeakingLift = 0;
    let lastBargeInNonce = choreographyRef.current.bargeInNonce;
    // Pre-allocated zero-GC vectors for per-frame camera-velocity motion blur computation
    const prevCamPos = camera.position.clone();
    const prevCamDir = new THREE.Vector3();
    const currCamDir = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    const camUp = new THREE.Vector3();
    const camDelta = new THREE.Vector3();
    const dirDelta = new THREE.Vector3();
    const avatarProjVec = new THREE.Vector3();
    const pedestalProjVec = new THREE.Vector3();
    camera.getWorldDirection(prevCamDir);
    let smoothBlurVx = 0;
    let smoothBlurVy = 0;
    let smoothBlurZoom = 0;
    let lastStudioIdx = activeStudioIndexRef.current;

    let lastTime = performance.now();
    let elapsed = 0;
    let lastIntroUiReport = 0;
    let lastTelemetryReport = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (document.hidden || contextLost) {
        scheduleNext(tick);
        return;
      }

      elapsed += dt;

      const curPreset = presetRef.current;
      const curRoom = smartRoomRef.current;
      const curSettings = settingsRef.current;
      const spectrum = audioSpectrumRef.current;
      const avatarState = avatarStateRef.current;
      const choreo = choreographyRef.current;
      const debugCtrls = avatarDebugControlsPropRef.current?.current;
      const eyeTrackingEnabled = debugCtrls?.eyeTrackingEnabled ?? true;

      // Immediately relax mouth blendshapes when a barge-in interrupt occurs
      if (choreo.bargeInNonce !== lastBargeInNonce) {
        lastBargeInNonce = choreo.bargeInNonce;
        voiceDriver.resetMouthWeights();
      }

      // 0. Advance pre-warmed Awakening Intro spatial reveal (holds cleanly until avatar mesh + shaders are compiled)
      const introState = introCtrl.update(
        dt,
        Boolean(avatarHandleRef.current) && avatarPrewarmedRef.current
      );
      let lodTier: CameraLodTier = 'inspection';
      if (introState.active) {
        cameraCtrl.setImmediatePose(introState.cameraPos, introState.cameraTarget);
        particlePoints.scale.setScalar(introState.particleSpreadMul);
        if (now - lastIntroUiReport > 65) {
          lastIntroUiReport = now;
          onIntroProgressRef.current?.(introState.progress, introState.phaseLabel);
        }
        if (introState.shouldTriggerGreeting) {
          onIntroGreetingCueRef.current?.();
        }
      } else {
        if (introState.justCompleted) {
          cameraCtrl.setImmediatePose(introState.cameraPos, introState.cameraTarget);
          particlePoints.scale.setScalar(1);
          onIntroProgressRef.current?.(1, 'Universe Ready');
          onIntroCompleteRef.current?.();
        }
        // 1. Update Hybrid Camera with relative 12% portrait dolly & subtle mouse-tracking parallax
        cameraCtrl.setAssistantChoreographyState(choreo.state);
        const parallaxActive =
          eyeTrackingEnabled && gazeState.lastActiveMs > 0 && now - gazeState.lastActiveMs < 4000;
        cameraCtrl.setPointerParallax(gazeState.x, gazeState.y, parallaxActive);
        lodTier = cameraCtrl.update(dt, curSettings.reducedMotion);
      }

      // 2. Sync Smart Room bulb color gently into particle field & uplight tint (keeping alabaster key light crisp)
      if (curRoom.bulbs.on) {
        bulbColor.set(curRoom.bulbs.colorHex || '#38BDF8');
        const bFactor = Math.max(0.25, curRoom.bulbs.brightness / 100);
        particleUniforms.uBulbTint.value.lerp(bulbColor, 0.08);
        particleUniforms.uBulbMix.value = 0.22 * bFactor;
      } else {
        particleUniforms.uBulbMix.value = 0.0;
      }

      // 3. Advance GPU formation morph smoothly
      if (morphProgress < 1) {
        morphProgress = Math.min(1, morphProgress + dt * (curSettings.reducedMotion ? 2.5 : 1.15));
        particleUniforms.uMorphProgress.value = morphProgress;
      }

      // 4. Advance 6-slot GPU ripple ring buffer ages
      for (let i = 0; i < MAX_GPU_RIPPLES; i++) {
        if (rippleAges[i] >= 0) {
          rippleAges[i] += dt;
          if (rippleAges[i] > 2.9) {
            rippleAges[i] = -1;
          }
          particleUniforms.uRipples.value[i].w = rippleAges[i];
        }
      }

      // 5. Update GPU particle shader uniforms from real multi-band FFT
      particleUniforms.uTime.value = elapsed;
      particleUniforms.uTurbulence.value = curPreset.turbulence;
      particleUniforms.uSpeed.value = curPreset.speed;
      particleUniforms.uAudioGain.value = curPreset.audioGain * curSettings.fftSensitivity;
      particleUniforms.uMicBass.value = spectrum.micBass;
      particleUniforms.uMicMid.value = spectrum.micMid;
      particleUniforms.uMicTreble.value = spectrum.micTreble;
      particleUniforms.uAgentBass.value = spectrum.agentBass;
      particleUniforms.uAgentMid.value = spectrum.agentMid;
      particleUniforms.uAgentTreble.value = spectrum.agentTreble;
      particleUniforms.uCyanWeight.value = curPreset.cyanWeight ?? 0.95;
      particleUniforms.uUvWeight.value = curPreset.ultravioletWeight;
      particleUniforms.uMagWeight.value = curPreset.magentaWeight;
      particleUniforms.uLimeWeight.value = curPreset.limeWeight;
      particleUniforms.uReducedMotion.value = curSettings.reducedMotion ? 1 : 0;

      // 6. Drive AEON Avatar expressions strictly from real audio, state, sentiment & optional Debug HUD overrides
      const expr = voiceDriver.update(
        dt,
        elapsed,
        avatarState,
        spectrum,
        curSettings.fftSensitivity,
        curSettings.reducedMotion,
        curSettings.syncMouthToVoice,
        avatarSentimentPropRef.current?.current ?? 'neutral',
        debugCtrls
      );
      const activeAccentHex = curRoom.bulbs.on ? curRoom.bulbs.colorHex : '#A855F7';
      const activeAvatar = avatarHandleRef.current;
      gazeScratch.x = gazeState.x;
      gazeScratch.y = gazeState.y;
      gazeScratch.active =
        eyeTrackingEnabled && gazeState.lastActiveMs > 0 && now - gazeState.lastActiveMs < 3500;
      activeAvatar?.update(
        dt,
        elapsed,
        expr,
        spectrum,
        lodTier,
        activeAccentHex,
        curSettings.reducedMotion,
        introState.reveal,
        camera.position,
        curSettings.syncMouthToVoice,
        gazeScratch,
        choreo
      );

      // Publish throttled (~10 Hz) ARKit facial telemetry only while the Debug HUD is open
      if (
        facialDebugHudOpenRef.current &&
        activeAvatar?.getFacialTelemetry &&
        now - lastTelemetryReport >= 100
      ) {
        lastTelemetryReport = now;
        const snapshot = activeAvatar.getFacialTelemetry(expr.resolvedEmotion);
        const customName = customAvatarAssetRef.current?.name;
        if (customName) {
          snapshot.filename = customName;
        }
        onFacialTelemetryRef.current?.(snapshot);
      }

      // 7. Scroll/wheel & studio-index spatial parallax for holographic Earth horizon + Neural Cosmos update
      const curStudioIdx = activeStudioIndexRef.current;
      const studioNormalized = (curStudioIdx - 3.5) / 3.5; // -1..1 across 8 studios
      let studioSpinKick = 0;
      if (curStudioIdx !== lastStudioIdx) {
        studioSpinKick = (curStudioIdx - lastStudioIdx) * 0.08;
        lastStudioIdx = curStudioIdx;
      }
      // Gently relax wheel offset back toward studio orbital posture when idle
      wheelParallaxOffset = THREE.MathUtils.damp(wheelParallaxOffset, 0, 0.75, dt);
      wheelOrbitalTilt = THREE.MathUtils.damp(wheelOrbitalTilt, 0, 0.75, dt);
      cosmos.setScrollParallax(
        wheelParallaxOffset + studioNormalized * 0.32,
        wheelOrbitalTilt + studioNormalized * 0.095,
        studioSpinKick
      );

      cosmos.update(
        dt,
        elapsed,
        spectrum,
        lodTier,
        curSettings.reducedMotion,
        introState.cosmosOpacityMul,
        choreo
      );

      // 8. Update Interactive Synaptic Nebula Network, Cinematic Backdrop, Cosmic Events, Visual Modes & Peer Beacons
      const audioEnergy = Math.max(spectrum.agent, spectrum.mic);

      // 4-state + Pedestal Mode choreographed shoulder rim spotlights & pedestal uplight (heavily damped, never strobing)
      const modePrimaryLight =
        choreo.pedestalMode === 'pulse'
          ? lightColorCyan
          : choreo.pedestalMode === 'spark'
            ? lightColorMagenta
            : lightColorViolet;
      const modeSecondaryLight =
        choreo.pedestalMode === 'pulse'
          ? lightColorViolet
          : choreo.pedestalMode === 'spark'
            ? lightColorViolet
            : lightColorMagenta;

      if (choreo.state === 'LISTENING') {
        targetRimColorA.copy(lightColorViolet).lerp(modePrimaryLight, 0.28);
        targetRimColorB.copy(lightColorCyan).lerp(modeSecondaryLight, 0.25);
        targetPedestalColor.copy(lightColorCyan).lerp(modePrimaryLight, 0.28);
      } else if (choreo.state === 'SPEAKING') {
        targetRimColorA.copy(lightColorMagenta).lerp(modePrimaryLight, 0.28);
        targetRimColorB.copy(lightColorViolet).lerp(modeSecondaryLight, 0.25);
        targetPedestalColor.copy(lightColorMagenta).lerp(modePrimaryLight, 0.28);
      } else {
        targetRimColorA.copy(modePrimaryLight);
        targetRimColorB.copy(modeSecondaryLight);
        targetPedestalColor.copy(modePrimaryLight);
      }

      const colorDampLambda = 3.4;
      rimSpotLight.color.r = THREE.MathUtils.damp(rimSpotLight.color.r, targetRimColorA.r, colorDampLambda, dt);
      rimSpotLight.color.g = THREE.MathUtils.damp(rimSpotLight.color.g, targetRimColorA.g, colorDampLambda, dt);
      rimSpotLight.color.b = THREE.MathUtils.damp(rimSpotLight.color.b, targetRimColorA.b, colorDampLambda, dt);
      cyanRimSpotLight.color.r = THREE.MathUtils.damp(cyanRimSpotLight.color.r, targetRimColorB.r, colorDampLambda, dt);
      cyanRimSpotLight.color.g = THREE.MathUtils.damp(cyanRimSpotLight.color.g, targetRimColorB.g, colorDampLambda, dt);
      cyanRimSpotLight.color.b = THREE.MathUtils.damp(cyanRimSpotLight.color.b, targetRimColorB.b, colorDampLambda, dt);
      pedestalUpLight.color.r = THREE.MathUtils.damp(pedestalUpLight.color.r, targetPedestalColor.r, colorDampLambda, dt);
      pedestalUpLight.color.g = THREE.MathUtils.damp(pedestalUpLight.color.g, targetPedestalColor.g, colorDampLambda, dt);
      pedestalUpLight.color.b = THREE.MathUtils.damp(pedestalUpLight.color.b, targetPedestalColor.b, colorDampLambda, dt);

      const rawLift =
        choreo.state === 'SPEAKING'
          ? Math.min(0.85, spectrum.agent * 1.05 + spectrum.agentMid * 0.3)
          : choreo.state === 'LISTENING'
            ? Math.min(0.65, spectrum.mic * 0.9)
            : 0.08 * (0.5 + 0.5 * Math.sin(elapsed * 1.15));
      smoothSpeakingLift = THREE.MathUtils.damp(smoothSpeakingLift, rawLift, 3.2, dt);

      const targetRimA = 3.55 + smoothSpeakingLift * 1.05;
      const targetRimB =
        choreo.state === 'LISTENING' ? 3.15 + smoothSpeakingLift * 0.9 : 2.75 + smoothSpeakingLift * 0.85;
      const targetPedestalInt = 1.05 + smoothSpeakingLift * 0.55 + (choreo.pedestalHovered ? 0.25 : 0);

      rimSpotLight.intensity = THREE.MathUtils.damp(rimSpotLight.intensity, targetRimA, 3.8, dt);
      cyanRimSpotLight.intensity = THREE.MathUtils.damp(cyanRimSpotLight.intensity, targetRimB, 3.8, dt);
      pedestalUpLight.intensity = THREE.MathUtils.damp(pedestalUpLight.intensity, targetPedestalInt, 3.8, dt);

      // Project pedestal base to screen coordinates for the minimal hover label, 1.5s mode flash pill, and Memory Spark pulse target (zero React re-renders)
      const pedEl = pedestalLabelElRef.current;
      if (activeAvatar?.getPedestalWorldCenter) {
        activeAvatar.getPedestalWorldCenter(pedestalProjVec);
        pedestalProjVec.project(camera);
        if (pedestalProjVec.z >= -1 && pedestalProjVec.z <= 1) {
          const rect = renderer.domElement.getBoundingClientRect();
          const px = (pedestalProjVec.x * 0.5 + 0.5) * rect.width;
          const py = (-pedestalProjVec.y * 0.5 + 0.5) * rect.height;
          choreo.pedestalScreenX = rect.left + px;
          choreo.pedestalScreenY = rect.top + py;
          if (pedEl) {
            pedEl.style.transform = `translate3d(${px.toFixed(1)}px, ${(py + 10).toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        }
      }

      // Project AEON's 3D torso/core anchor to screen coordinates (zero GC) for magnetic Mic drop ring
      const screenTargetRef = avatarScreenRef.current;
      if (screenTargetRef) {
        const rect = renderer.domElement.getBoundingClientRect();
        avatarProjVec.set(0, 2.55, 0).project(camera);
        const inView =
          avatarProjVec.z >= -1 &&
          avatarProjVec.z <= 1 &&
          avatarProjVec.x >= -1.1 &&
          avatarProjVec.x <= 1.1 &&
          avatarProjVec.y >= -1.1 &&
          avatarProjVec.y <= 1.1;
        screenTargetRef.current.x = rect.left + (avatarProjVec.x * 0.5 + 0.5) * rect.width;
        screenTargetRef.current.y = rect.top + (-avatarProjVec.y * 0.5 + 0.5) * rect.height;
        screenTargetRef.current.visible = inView;
      }

      backdropDome.update(dt, elapsed, audioEnergy, activeAccentHex, curSettings.reducedMotion);
      // Keep auto-scheduled background cosmic events paused so the quiet-luxury canvas stays calm (manual triggers still run)
      cosmicDirector.update(dt, elapsed, false, curSettings.reducedMotion);
      visualModeCtrl.update(dt, elapsed, audioEnergy, curSettings.reducedMotion);
      peerBeacons.update(dt, elapsed);

      // 9. Compute real-time screen-space camera velocity for cinema Motion Blur pass (zero GC)
      camera.getWorldDirection(currCamDir);
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
      camDelta.copy(camera.position).sub(prevCamPos);
      dirDelta.copy(currCamDir).sub(prevCamDir);

      const invDt = 1 / Math.max(0.008, dt);
      const panX = camDelta.dot(camRight) * invDt;
      const panY = camDelta.dot(camUp) * invDt;
      const dollyZ = camDelta.dot(currCamDir) * invDt;
      const rotX = dirDelta.dot(camRight) * invDt;
      const rotY = dirDelta.dot(camUp) * invDt;

      // Project angular & translational camera motion + manual avatar spin into screen-space blur vector
      const targetVx = -rotX * 0.0155 + panX * 0.0022 + avatarSpinBlurX;
      const targetVy = -rotY * 0.0155 + panY * 0.0022 + avatarSpinBlurY;
      const targetZoom = dollyZ * 0.0038;

      avatarSpinBlurX *= Math.exp(-16 * dt);
      avatarSpinBlurY *= Math.exp(-16 * dt);

      const blurDecay = Math.min(1, dt * 14);
      smoothBlurVx += (targetVx - smoothBlurVx) * blurDecay;
      smoothBlurVy += (targetVy - smoothBlurVy) * blurDecay;
      smoothBlurZoom += (targetZoom - smoothBlurZoom) * blurDecay;

      prevCamPos.copy(camera.position);
      prevCamDir.copy(currCamDir);

      bloomPipeline.setBloomEnergy(audioEnergy, dt);
      bloomPipeline.setMotionBlurVelocity(
        smoothBlurVx,
        smoothBlurVy,
        smoothBlurZoom,
        curSettings.reducedMotion ? 0 : 1.0
      );

      // 10. Render frame (HDR Selective Bloom + Camera Motion Blur on GPU, direct render on software WebGL)
      bloomPipeline.render();

      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      if (pedestalFlashTimerRef.current !== null) {
        window.clearTimeout(pedestalFlashTimerRef.current);
        pedestalFlashTimerRef.current = null;
      }
      setPedestalHoveredRef.current(false);
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();

      touchGestureHandler.dispose();
      window.removeEventListener('pointermove', onGlobalPointerMove);
      window.removeEventListener('touchmove', onGlobalTouchMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown, { capture: true });
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('wheel', onStageWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored, false);

      cameraActionRef.current = null;
      triggerFormationMorphRef.current = null;
      pushRippleRef.current = null;
      cosmosRef.current = null;
      synapticNetRef.current = null;
      cosmicDirectorRef.current = null;
      backdropDomeRef.current = null;
      visualModeCtrlRef.current = null;
      peerBeaconsRef.current = null;
      introCtrlRef.current = null;
      cameraCtrlRef.current = null;
      bloomRef.current = null;
      sceneRef.current = null;

      avatarAbortRef.current?.abort();
      avatarAbortRef.current = null;
      loadActiveAvatarRef.current = null;
      sceneReadyVersionRef.current++;

      if (avatarHandleRef.current) {
        scene.remove(avatarHandleRef.current.group);
        avatarHandleRef.current.dispose();
        avatarHandleRef.current = null;
      }
      backdropDome.dispose();
      cosmos.dispose();
      synapticNet.dispose();
      cosmicDirector.dispose();
      visualModeCtrl.dispose();
      peerBeacons.dispose();
      cameraCtrl.dispose();
      bloomPipeline.dispose();

      particleGeo.dispose();
      particleMat.dispose();
      rippleHitSphere.geometry.dispose();
      (rippleHitSphere.material as THREE.Material).dispose();
      envRT?.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [audioSpectrumRef, avatarStateRef, cameraActionRef, choreographyRef, retryNonce]);

  const displayMode = pedestalFlashMode ?? pedestalMode;
  const displayModeMeta = PEDESTAL_MODE_META[displayMode];
  const showPedestalPill = !introActive && (Boolean(pedestalFlashMode) || pedestalHovered);

  return (
    <div ref={mountRef} className="w-full h-full relative select-none touch-none">
      {/* Minimal Pedestal Mode Ring Hover Label / 1.5s Mode Flash Pill */}
      <div
        ref={pedestalLabelElRef}
        aria-live="polite"
        className={`pointer-events-none absolute top-0 left-0 z-10 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          showPedestalPill ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ transform: 'translate3d(50vw, 62vh, 0) translate(-50%, -50%)' }}
      >
        <div
          className="inline-flex items-center gap-2 rounded-full bg-[#060609]/80 backdrop-blur-xl px-3 py-1 text-[11px] font-medium tracking-[0.02em] text-[#F4F4F6] whitespace-nowrap"
          style={{
            border: `1px solid ${displayModeMeta.accentHex}55`,
            boxShadow: `0 0 20px ${displayModeMeta.accentHex}24`,
          }}
        >
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: displayModeMeta.accentHex }}
          />
          <span>Mode · {displayModeMeta.label}</span>
          {pedestalHovered && !pedestalFlashMode && (
            <span className="text-[10px] text-[#A1A1AA] pl-1 border-l border-white/[0.1]">
              Click to cycle
            </span>
          )}
        </div>
      </div>

      {webglUnavailable && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center bg-[radial-gradient(circle_at_50%_38%,rgba(168,85,247,0.22),rgba(6,6,9,0.96)_70%)]">
          <div className="max-w-sm rounded-2xl uai-panel-strong px-6 py-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#F5F3FF]">
              3D Stage Unavailable on This Browser
            </h2>
            <p className="text-xs sm:text-sm text-[#C7C3D8] leading-relaxed">
              WebGL hardware acceleration is disabled or busy. Voice, AI Chat, Gmail, Sheets, and Sound remain fully ready below.
            </p>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="uai-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold touch-manipulation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry 3D Stage
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
