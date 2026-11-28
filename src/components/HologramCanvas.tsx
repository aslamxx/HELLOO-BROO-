import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AudioSpectrumFrame,
  AvatarBehaviorState,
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
import {
  createEonProceduralAvatar,
  type EonAvatarHandle,
} from '../engine/avatar/eonProceduralAvatar';
import { loadCustomGlbAvatar } from '../engine/avatar/glbAvatarLoader';
import { buildFormationPositions, SPATIAL_NODES } from '../engine/cosmos/formations';
import { NeuralCosmosManager } from '../engine/cosmos/neuralCosmosManager';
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
import { SelectiveBloomPipeline } from '../engine/postProcessing';
import {
  createEonParticleMaterial,
  MAX_GPU_RIPPLES,
} from '../engine/shaders/particleShaders';

export interface HologramCameraActions {
  applyPreset: (preset: CameraPreset) => void;
  focusNode: (nodeId: string, distance?: number) => void;
  resetCamera: () => void;
  triggerCosmicEvent: (type?: CosmicEventType) => string;
}

interface HologramCanvasProps {
  preset: HologramPreset;
  smartRoom: SmartRoomState;
  audioSpectrumRef: React.MutableRefObject<AudioSpectrumFrame>;
  avatarStateRef: React.MutableRefObject<AvatarBehaviorState>;
  incomingRipple: ParticleRipple | null;
  incomingPeerBeacon: PeerBeaconUpdate | null;
  participants: Participant[];
  visualMode: EonVisualMode;
  settings: EonSettings;
  customGlbUrl: string | null;
  selectedNodeId: string | null;
  introActive: boolean;
  skipIntroNonce: number;
  replayIntroNonce: number;
  cameraActionRef: React.MutableRefObject<HologramCameraActions | null>;
  onSelectNode: (node: SpatialNode | null) => void;
  onLodChange?: (tier: CameraLodTier) => void;
  onIdleOrbitInterrupted?: () => void;
  onGlbError?: (message: string) => void;
  onSpawnRipple: (coords: { x: number; y: number; z: number; colorHex: string }) => void;
  onLocalCursorMove?: (coords: { x: number; y: number; z: number }) => void;
  onIntroProgress?: (progress: number, phaseLabel: string) => void;
  onIntroGreetingCue?: () => void;
  onIntroComplete?: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(renderer)) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

export const HologramCanvas: React.FC<HologramCanvasProps> = ({
  preset,
  smartRoom,
  audioSpectrumRef,
  avatarStateRef,
  incomingRipple,
  incomingPeerBeacon,
  participants,
  visualMode,
  settings,
  customGlbUrl,
  selectedNodeId,
  introActive,
  skipIntroNonce,
  replayIntroNonce,
  cameraActionRef,
  onSelectNode,
  onLodChange,
  onIdleOrbitInterrupted,
  onGlbError,
  onSpawnRipple,
  onLocalCursorMove,
  onIntroProgress,
  onIntroGreetingCue,
  onIntroComplete,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Latest reactive props read inside the single rAF loop without recreating WebGLRenderer
  const presetRef = useRef(preset);
  const smartRoomRef = useRef(smartRoom);
  const settingsRef = useRef(settings);
  const introActiveInitialRef = useRef(introActive);
  const onSelectNodeRef = useRef(onSelectNode);
  const onSpawnRippleRef = useRef(onSpawnRipple);
  const onLocalCursorMoveRef = useRef(onLocalCursorMove);
  const onLodChangeRef = useRef(onLodChange);
  const onIdleOrbitInterruptedRef = useRef(onIdleOrbitInterrupted);
  const onGlbErrorRef = useRef(onGlbError);
  const onIntroProgressRef = useRef(onIntroProgress);
  const onIntroGreetingCueRef = useRef(onIntroGreetingCue);
  const onIntroCompleteRef = useRef(onIntroComplete);

  presetRef.current = preset;
  smartRoomRef.current = smartRoom;
  settingsRef.current = settings;
  onSelectNodeRef.current = onSelectNode;
  onSpawnRippleRef.current = onSpawnRipple;
  onLocalCursorMoveRef.current = onLocalCursorMove;
  onLodChangeRef.current = onLodChange;
  onIdleOrbitInterruptedRef.current = onIdleOrbitInterrupted;
  onGlbErrorRef.current = onGlbError;
  onIntroProgressRef.current = onIntroProgress;
  onIntroGreetingCueRef.current = onIntroGreetingCue;
  onIntroCompleteRef.current = onIntroComplete;
  const visualModeRef = useRef(visualMode);
  visualModeRef.current = visualMode;

  // Imperative handles exposed from the Three.js mount effect
  const cosmosRef = useRef<NeuralCosmosManager | null>(null);
  const cosmicDirectorRef = useRef<CosmicEventDirector | null>(null);
  const visualModeCtrlRef = useRef<VisualModeController | null>(null);
  const peerBeaconsRef = useRef<PeerBeaconsManager | null>(null);
  const introCtrlRef = useRef<AwakeningIntroController | null>(null);
  const cameraCtrlRef = useRef<HybridCameraController | null>(null);
  const bloomRef = useRef<SelectiveBloomPipeline | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const avatarHandleRef = useRef<EonAvatarHandle | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);
  const triggerFormationMorphRef = useRef<((formation: HologramFormation) => void) | null>(null);
  const pushRippleRef = useRef<((x: number, y: number, z: number, colorHex: string) => void) | null>(
    null
  );

  // Sync selected node highlight into 3D Neural Cosmos
  useEffect(() => {
    cosmosRef.current?.setSelectedNode(selectedNodeId);
  }, [selectedNodeId]);

  // Sync camera idleOrbit & lock settings
  useEffect(() => {
    cameraCtrlRef.current?.setIdleOrbit(settings.idleOrbit);
    cameraCtrlRef.current?.setLocked(settings.cameraLocked);
  }, [settings.idleOrbit, settings.cameraLocked]);

  // Sync selective bloom toggle & graphics tier
  useEffect(() => {
    const enableBloom = settings.bloomEnabled && settings.graphicsTier !== 'low';
    bloomRef.current?.setEnabled(enableBloom);
  }, [settings.bloomEnabled, settings.graphicsTier]);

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

  // Sync Content-Aware Visual Mode into 3D VisualModeController
  useEffect(() => {
    visualModeCtrlRef.current?.setMode(visualMode);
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

  // Swap procedural EON avatar <-> custom GLB/GLTF avatar on demand without recreating renderer
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    let cancelled = false;

    const swapAvatar = async () => {
      if (customGlbUrl) {
        try {
          const glbHandle = await loadCustomGlbAvatar(customGlbUrl, isSoftwareGlRef.current);
          if (cancelled) {
            glbHandle.dispose();
            return;
          }
          if (avatarHandleRef.current) {
            scene.remove(avatarHandleRef.current.group);
            avatarHandleRef.current.dispose();
          }
          avatarHandleRef.current = glbHandle;
          scene.add(glbHandle.group);
        } catch (err) {
          if (!cancelled) {
            onGlbErrorRef.current?.(
              err instanceof Error
                ? `Custom avatar could not be loaded: ${err.message}`
                : 'Custom GLB/GLTF avatar failed to load.'
            );
          }
        }
      } else if (avatarHandleRef.current?.isCustomGlb) {
        scene.remove(avatarHandleRef.current.group);
        avatarHandleRef.current.dispose();
        const procedural = createEonProceduralAvatar(isSoftwareGlRef.current);
        avatarHandleRef.current = procedural;
        scene.add(procedural.group);
      }
    };

    void swapAvatar();
    return () => {
      cancelled = true;
    };
  }, [customGlbUrl]);

  // Primary single-WebGLRenderer lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    isSoftwareGlRef.current = isSoftwareGl;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05060b);
    scene.fog = new THREE.FogExp2(0x05060b, 0.032);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(46, width / Math.max(1, height), 0.1, 90);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      alpha: false,
    });
    const dprCap =
      isSoftwareGl || settingsRef.current.graphicsTier === 'low'
        ? 1
        : settingsRef.current.graphicsTier === 'balanced'
          ? 1.5
          : 2;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    // Procedural studio PBR environment for porcelain clearcoat & rose-gold chrome reflections (all devices)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT: THREE.WebGLRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced Studio Portrait + Obsidian-Cyan-Magenta Holographic Rig synced to Smart Room bulbs
    const hemiLight = new THREE.HemisphereLight(0xf6efe6, 0x1a1432, 0.85);
    const portraitKey = new THREE.DirectionalLight(0xfff4e8, 1.85);
    portraitKey.position.set(1.8, 5.2, 4.6);
    const portraitBackFill = new THREE.DirectionalLight(0xffe6d8, 0.72);
    portraitBackFill.position.set(-2.4, 3.8, -4.2);
    const holoUpLight = new THREE.PointLight(0x22d3ee, 2.4, 9, 1.5);
    holoUpLight.position.set(0, 0.52, 0.95);
    const keyLight = new THREE.PointLight(0x22d3ee, 2.0, 18, 1.5);
    keyLight.position.set(-2.8, 4.2, 3.6);
    const magentaRimLight = new THREE.PointLight(0xe040a0, 1.85, 16, 1.6);
    magentaRimLight.position.set(3.2, 3.1, -2.1);
    const crownFillLight = new THREE.PointLight(0x8b5cf6, 1.65, 16, 1.6);
    crownFillLight.position.set(0, 5.4, -1.8);
    scene.add(
      hemiLight,
      portraitKey,
      portraitBackFill,
      holoUpLight,
      keyLight,
      magentaRimLight,
      crownFillLight
    );

    // EON Procedural Synthetic Holographic Avatar
    const avatarHandle = createEonProceduralAvatar(isSoftwareGl);
    avatarHandleRef.current = avatarHandle;
    scene.add(avatarHandle.group);

    // Neural Cosmos Spatial FUI
    const cosmos = new NeuralCosmosManager(isSoftwareGl);
    cosmosRef.current = cosmos;
    scene.add(cosmos.group);

    // Dynamic Cosmic Events Director (meteors, satellite, energy waves, bursts, vortices)
    const cosmicDirector = new CosmicEventDirector(isSoftwareGl);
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
      onLodChange: (tier) => onLodChangeRef.current?.(tier),
      onManualOverride: () => onIdleOrbitInterruptedRef.current?.(),
    });
    cameraCtrl.applyPreset(presetRef.current.cameraPreset);
    cameraCtrl.setIdleOrbit(settingsRef.current.idleOrbit);
    cameraCtrl.setLocked(settingsRef.current.cameraLocked);
    cameraCtrlRef.current = cameraCtrl;

    cameraActionRef.current = {
      applyPreset: (p) => cameraCtrl.applyPreset(p),
      focusNode: (nodeId, dist) => {
        const node = SPATIAL_NODES.find((n) => n.id === nodeId);
        if (node) {
          cameraCtrl.focusOnPoint(node.position, dist ?? 2.75);
        }
      },
      resetCamera: () => {
        onSelectNodeRef.current(null);
        cameraCtrl.reset();
      },
      triggerCosmicEvent: (type) => {
        cosmicDirector.triggerEvent(type);
        return cosmicDirector.getLastEventLabel();
      },
    };

    // GPU-gated Selective Bloom pipeline
    const bloomPipeline = new SelectiveBloomPipeline(
      renderer,
      scene,
      camera,
      width,
      height,
      isSoftwareGl,
      settingsRef.current.bloomEnabled && settingsRef.current.graphicsTier !== 'low'
    );
    bloomRef.current = bloomPipeline;

    // Invisible interaction sphere for cosmic ripple spawning when tapping open space
    const rippleHitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 20, 16),
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    rippleHitSphere.position.set(0, 2.38, 0);
    scene.add(rippleHitSphere);

    // Raycaster & pointer drag-vs-tap arbitration
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;
    let pointerDownActive = false;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerDownActive = true;
    };

    let lastBeaconEmitMs = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (isSoftwareGl || introCtrl.isActive()) return;
      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(cosmos.hitMeshes, false);
      if (hits.length > 0) {
        const nodeId = hits[0].object.userData?.spatialNodeId as string | undefined;
        cosmos.setHoveredNode(nodeId ?? null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        cosmos.setHoveredNode(null);
        renderer.domElement.style.cursor = settingsRef.current.cameraLocked ? 'default' : 'grab';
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
      if (!pointerDownActive) return;
      pointerDownActive = false;
      if (introCtrl.isActive()) return;
      const distMoved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (distMoved > 8) return; // User was orbiting/panning camera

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

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive viewport adaptation
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      bloomPipeline.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Software WebGL fenceSync pacing helper
    const gl = renderer.getContext() as WebGL2RenderingContext;
    let disposed = false;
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
    let lastTime = performance.now();
    let elapsed = 0;
    let lastIntroUiReport = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (document.hidden) {
        scheduleNext(tick);
        return;
      }

      elapsed += dt;

      const curPreset = presetRef.current;
      const curRoom = smartRoomRef.current;
      const curSettings = settingsRef.current;
      const spectrum = audioSpectrumRef.current;
      const avatarState = avatarStateRef.current;

      // 0. Advance 7-second Awakening Intro Choreography if active
      const introState = introCtrl.update(dt);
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
        // 1. Update Hybrid Camera & detect 3-tier LOD
        lodTier = cameraCtrl.update(dt, curSettings.reducedMotion);
      }

      // 2. Sync Smart Room bulb color & brightness into 3D studio lighting
      if (curRoom.bulbs.on) {
        bulbColor.set(curRoom.bulbs.colorHex || '#22D3EE');
        const bFactor = Math.max(0.25, curRoom.bulbs.brightness / 100);
        keyLight.color.lerp(bulbColor, 0.08);
        keyLight.intensity = 1.6 + bFactor * 1.8;
        particleUniforms.uBulbTint.value.lerp(bulbColor, 0.08);
        particleUniforms.uBulbMix.value = 0.25 * bFactor;
      } else {
        keyLight.intensity = 1.1;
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

      // 6. Drive EON Avatar expressions strictly from real audio & state
      const expr = voiceDriver.update(
        dt,
        elapsed,
        avatarState,
        spectrum,
        curSettings.fftSensitivity,
        curSettings.reducedMotion
      );
      avatarHandleRef.current?.update(
        dt,
        elapsed,
        expr,
        spectrum,
        lodTier,
        curRoom.bulbs.on ? curRoom.bulbs.colorHex : '#22D3EE',
        curSettings.reducedMotion,
        introState.reveal
      );

      // 7. Update Neural Cosmos spatial nodes, synaptic web & floor emitter
      cosmos.update(
        dt,
        elapsed,
        spectrum,
        lodTier,
        curSettings.reducedMotion,
        introState.cosmosOpacityMul
      );

      // 8. Update Dynamic Cosmic Events, Content-Aware Visual Modes & Collaborative Peer Beacons
      const audioEnergy = Math.max(spectrum.agent, spectrum.mic);
      cosmicDirector.update(dt, elapsed, !introState.active, curSettings.reducedMotion);
      visualModeCtrl.update(dt, elapsed, audioEnergy, curSettings.reducedMotion);
      peerBeacons.update(dt, elapsed);

      // 9. Render frame (Selective Bloom on GPU, direct render on software WebGL)
      bloomPipeline.render();

      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();

      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      cameraActionRef.current = null;
      triggerFormationMorphRef.current = null;
      pushRippleRef.current = null;
      cosmosRef.current = null;
      cosmicDirectorRef.current = null;
      visualModeCtrlRef.current = null;
      peerBeaconsRef.current = null;
      introCtrlRef.current = null;
      cameraCtrlRef.current = null;
      bloomRef.current = null;
      sceneRef.current = null;

      avatarHandleRef.current?.dispose();
      avatarHandleRef.current = null;
      cosmos.dispose();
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
  }, [audioSpectrumRef, avatarStateRef, cameraActionRef]);

  return <div ref={mountRef} className="w-full h-full relative select-none touch-none" />;
};
