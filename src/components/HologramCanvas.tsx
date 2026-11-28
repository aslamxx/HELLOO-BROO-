import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraPreset,
  HologramFormation,
  HologramPreset,
  ParticleRipple,
  SmartRoomState,
} from '../types/hellobro';

interface HologramCanvasProps {
  preset: HologramPreset;
  smartRoom: SmartRoomState;
  audioLevelsRef: React.MutableRefObject<{ mic: number; agent: number }>;
  latestRippleRef: React.MutableRefObject<ParticleRipple | null>;
  onSpawnRipple: (coords: { x: number; y: number; z: number }) => void;
}

const PARTICLE_COUNT = 12000;
const SHARD_COUNT = 56;

// Pre-allocated scratch math helpers (zero GC in render loop)
const _dummyObj = new THREE.Object3D();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3(0, 2.35, 0);
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _bulbColor = new THREE.Color('#9D4EDD');
const _rippleColor = new THREE.Color('#B8FF00');

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function generateFormationBuffers(count: number): Record<HologramFormation, Float32Array> {
  const formations: Record<HologramFormation, Float32Array> = {
    nebula: new Float32Array(count * 3),
    torus: new Float32Array(count * 3),
    helix: new Float32Array(count * 3),
    matrix: new Float32Array(count * 3),
    vortex: new Float32Array(count * 3),
  };

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = (i / count) * Math.PI * 2;
    const rand1 = Math.sin(i * 12.9898) * 43758.5453;
    const r1 = rand1 - Math.floor(rand1);
    const rand2 = Math.sin(i * 78.233 + 1.3) * 43758.5453;
    const r2 = rand2 - Math.floor(rand2);
    const rand3 = Math.sin(i * 39.425 + 4.7) * 43758.5453;
    const r3 = rand3 - Math.floor(rand3);

    // 1. Nebula Core: layered spherical energy shell + inner nucleus
    const theta = r1 * Math.PI * 2;
    const phi = Math.acos(2 * r2 - 1);
    const shell = r3 < 0.28 ? 0.65 + r3 * 1.4 : 1.55 + Math.pow(r3, 0.7) * 1.15;
    formations.nebula[i3] = shell * Math.sin(phi) * Math.cos(theta);
    formations.nebula[i3 + 1] = 2.45 + shell * Math.cos(phi) * 0.92;
    formations.nebula[i3 + 2] = shell * Math.sin(phi) * Math.sin(theta);

    // 2. Neural Torus: interlocking futuristic torus knot ring
    const p = 3;
    const q = 5;
    const t = u * 4 + r1 * 0.35;
    const knotR = 1.55 + 0.55 * Math.cos(q * t);
    const tubeScatter = (r2 - 0.5) * 0.48;
    const tubeAngle = r3 * Math.PI * 2;
    formations.torus[i3] = (knotR + tubeScatter * Math.cos(tubeAngle)) * Math.cos(p * t);
    formations.torus[i3 + 1] = 2.45 + 0.65 * Math.sin(q * t) + tubeScatter * Math.sin(tubeAngle);
    formations.torus[i3 + 2] = (knotR + tubeScatter * Math.cos(tubeAngle)) * Math.sin(p * t);

    // 3. Cyber Helix: twin neon DNA strands with cross-rungs
    const strand = i % 3;
    const hY = (r1 - 0.5) * 3.8;
    const helixAngle = hY * 2.1 + (strand === 1 ? Math.PI : 0);
    if (strand === 2) {
      const bridge = (r2 - 0.5) * 2.4;
      formations.helix[i3] = Math.cos(helixAngle) * bridge;
      formations.helix[i3 + 1] = 2.45 + hY;
      formations.helix[i3 + 2] = Math.sin(helixAngle) * bridge;
    } else {
      const rad = 1.25 + (r2 - 0.5) * 0.25;
      formations.helix[i3] = Math.cos(helixAngle) * rad;
      formations.helix[i3 + 1] = 2.45 + hY;
      formations.helix[i3 + 2] = Math.sin(helixAngle) * rad;
    }

    // 4. Pulse Matrix: volumetric architectural cyber lattice
    const side = Math.cbrt(count);
    const gx = ((i % side) / side - 0.5) * 3.5;
    const gy = ((Math.floor(i / side) % side) / side - 0.5) * 3.0;
    const gz = ((Math.floor(i / (side * side)) % side) / side - 0.5) * 3.5;
    const snap = 0.85;
    formations.matrix[i3] = gx * snap + (r1 - 0.5) * 0.14;
    formations.matrix[i3 + 1] = 2.45 + gy * snap + (r2 - 0.5) * 0.14;
    formations.matrix[i3 + 2] = gz * snap + (r3 - 0.5) * 0.14;

    // 5. Vortex Bloom: swirling hyper-spiral galaxy funnel
    const arm = i % 4;
    const dist = 0.25 + Math.pow(r1, 0.72) * 2.65;
    const swirl = dist * 2.35 + (arm * Math.PI) / 2 + (r2 - 0.5) * 0.42;
    const funnelY = Math.sin(dist * 1.45) * 0.65 + (r3 - 0.5) * (0.25 + dist * 0.18);
    formations.vortex[i3] = Math.cos(swirl) * dist;
    formations.vortex[i3 + 1] = 2.45 + funnelY;
    formations.vortex[i3 + 2] = Math.sin(swirl) * dist;
  }

  return formations;
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 3, 12, 0.36)');
  grad.addColorStop(1, 'rgba(7, 6, 13, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCyberFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07060D';
  ctx.fillRect(0, 0, 1024, 1024);

  const cx = 512;
  const cy = 512;

  // Fine grid lines
  ctx.strokeStyle = 'rgba(157, 78, 221, 0.16)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let p = 0; p <= 1024; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  // Concentric holographic calibration rings
  const radii = [128, 220, 320, 430];
  radii.forEach((r, idx) => {
    ctx.strokeStyle = idx === 1 ? 'rgba(184, 255, 0, 0.25)' : 'rgba(255, 42, 133, 0.22)';
    ctx.lineWidth = idx === 1 ? 2 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Radial compass ticks
  ctx.strokeStyle = 'rgba(157, 78, 221, 0.35)';
  ctx.lineWidth = 1.5;
  for (let a = 0; a < 24; a++) {
    const rad = (a / 24) * Math.PI * 2;
    const inner = a % 3 === 0 ? 195 : 210;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * 232, cy + Math.sin(rad) * 232);
    ctx.stroke();
  }

  // Soft outer fade mask
  const fade = ctx.createRadialGradient(cx, cy, 180, cx, cy, 512);
  fade.addColorStop(0, 'rgba(7, 6, 13, 0)');
  fade.addColorStop(0.75, 'rgba(7, 6, 13, 0.45)');
  fade.addColorStop(1, 'rgba(7, 6, 13, 1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createEmitterPedestalGroup(isSoftwareGl: boolean) {
  const group = new THREE.Group();
  group.position.set(0, 0, 0);

  // Materials with calibrated roughness/metalness contrast (>= 0.25 delta)
  const matteObsidianMat = new THREE.MeshStandardMaterial({
    color: 0x151223,
    roughness: 0.78,
    metalness: 0.18,
  });

  const brushedTitaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x453e62,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.35,
    anisotropy: 0.7,
  });

  const gunmetalFinMat = new THREE.MeshStandardMaterial({
    color: 0x26213b,
    roughness: 0.48,
    metalness: 0.84,
  });

  const neonTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9d4edd,
    emissive: 0x9d4edd,
    emissiveIntensity: 1.65,
    roughness: 0.28,
    metalness: 0.65,
  });

  const acidAccentMat = new THREE.MeshStandardMaterial({
    color: 0xb8ff00,
    emissive: 0xb8ff00,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.4,
  });

  const opticalLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9a3ff,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.55,
    roughness: 0.08,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 0.98,
    ior: 1.56,
    thickness: 0.8,
    clearcoat: 1.0,
    depthWrite: false,
  });

  // 1. Octagonal Beveled Base Plinth (ExtrudeGeometry, seated at y = 0)
  const octShape = new THREE.Shape();
  const baseRadius = 1.65;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * baseRadius;
    const y = Math.sin(angle) * baseRadius;
    if (i === 0) octShape.moveTo(x, y);
    else octShape.lineTo(x, y);
  }
  octShape.closePath();

  const plinthGeo = new THREE.ExtrudeGeometry(octShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  plinthGeo.translate(0, 0.05, 0);
  const plinthMesh = new THREE.Mesh(plinthGeo, matteObsidianMat);
  plinthMesh.castShadow = !isSoftwareGl;
  plinthMesh.receiveShadow = !isSoftwareGl;
  group.add(plinthMesh);

  // 2. Stepped Lathe-Turned Titanium Emitter Housing (LatheGeometry)
  const lathePoints = [
    new THREE.Vector2(1.22, 0.23),
    new THREE.Vector2(1.14, 0.34),
    new THREE.Vector2(0.95, 0.38),
    new THREE.Vector2(0.88, 0.56),
    new THREE.Vector2(0.76, 0.64),
    new THREE.Vector2(0.72, 0.52),
    new THREE.Vector2(0.45, 0.48),
    new THREE.Vector2(0.0, 0.48),
  ];
  const housingGeo = new THREE.LatheGeometry(lathePoints, 40);
  housingGeo.computeVertexNormals();
  housingGeo.computeTangents();
  const housingMesh = new THREE.Mesh(housingGeo, brushedTitaniumMat);
  housingMesh.castShadow = !isSoftwareGl;
  housingMesh.receiveShadow = !isSoftwareGl;
  group.add(housingMesh);

  // 3. Four Radial Machined Cooling Fin Buttresses (ExtrudeGeometry)
  const finShape = new THREE.Shape();
  finShape.moveTo(0.78, 0.22);
  finShape.lineTo(1.48, 0.22);
  finShape.lineTo(1.36, 0.46);
  finShape.lineTo(0.86, 0.62);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  finGeo.translate(0, 0, -0.045);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, gunmetalFinMat);
    fin.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    fin.castShadow = !isSoftwareGl;
    fin.receiveShadow = !isSoftwareGl;
    group.add(fin);
  }

  // 4. Three Arched Harmonic Conduit Tubes (TubeGeometry)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 1.24, 0.28, Math.sin(a) * 1.24),
      new THREE.Vector3(Math.cos(a) * 1.1, 0.62, Math.sin(a) * 1.1),
      new THREE.Vector3(Math.cos(a) * 0.78, 0.66, Math.sin(a) * 0.78),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.026, 8, false);
    const tube = new THREE.Mesh(tubeGeo, neonTrimMat);
    group.add(tube);
  }

  // 5. Recessed Optical Emitter Lens
  const lensGeo = new THREE.SphereGeometry(0.66, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const lensMesh = new THREE.Mesh(lensGeo, opticalLensMat);
  lensMesh.position.y = 0.24;
  lensMesh.renderOrder = 5;
  group.add(lensMesh);

  // Inner Acid Lime Emitter Aperture Ring
  const apertureGeo = new THREE.TorusGeometry(0.75, 0.022, 12, 48);
  apertureGeo.rotateX(Math.PI / 2);
  const apertureMesh = new THREE.Mesh(apertureGeo, acidAccentMat);
  apertureMesh.position.y = 0.63;
  group.add(apertureMesh);

  // 6. Floating Counter-Rotating Gyroscopic Containment Rings (part of hero rig)
  const gyroGroup = new THREE.Group();
  gyroGroup.position.set(0, 2.45, 0);

  const outerRingGeo = new THREE.TorusGeometry(2.85, 0.024, 12, 72);
  const outerRing = new THREE.Mesh(outerRingGeo, neonTrimMat);
  outerRing.rotation.x = Math.PI * 0.38;
  gyroGroup.add(outerRing);

  const innerRingGeo = new THREE.TorusGeometry(2.38, 0.016, 10, 64);
  const innerRing = new THREE.Mesh(innerRingGeo, acidAccentMat);
  innerRing.rotation.y = Math.PI * 0.28;
  innerRing.rotation.x = Math.PI * 0.62;
  gyroGroup.add(innerRing);

  // Clamp nodes on outer ring for machined detail
  const clampGeo = new THREE.BoxGeometry(0.14, 0.08, 0.08);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const clamp = new THREE.Mesh(clampGeo, brushedTitaniumMat);
    clamp.position.set(Math.cos(angle) * 2.85, Math.sin(angle) * 2.85, 0);
    clamp.rotation.z = angle;
    outerRing.add(clamp);
  }

  group.add(gyroGroup);

  return {
    group,
    gyroGroup,
    outerRing,
    innerRing,
    neonTrimMat,
    acidAccentMat,
    opticalLensMat,
  };
}

function getCameraTargetForPreset(preset: CameraPreset, elapsed: number): {
  pos: THREE.Vector3;
  look: THREE.Vector3;
} {
  if (preset === 'top') {
    _targetCamPos.set(0.1, 7.6, 3.2);
    _targetLookAt.set(0, 2.1, 0);
  } else if (preset === 'closeup') {
    _targetCamPos.set(0.4, 2.75, 4.35);
    _targetLookAt.set(0, 2.35, 0);
  } else if (preset === 'orbit') {
    const angle = elapsed * 0.28;
    _targetCamPos.set(Math.cos(angle) * 6.8, 3.15 + Math.sin(elapsed * 0.4) * 0.35, Math.sin(angle) * 6.8);
    _targetLookAt.set(0, 2.25, 0);
  } else {
    _targetCamPos.set(0, 3.15, 7.2);
    _targetLookAt.set(0, 2.2, 0);
  }
  return { pos: _targetCamPos, look: _targetLookAt };
}

export const HologramCanvas: React.FC<HologramCanvasProps> = ({
  preset,
  smartRoom,
  audioLevelsRef,
  latestRippleRef,
  onSpawnRipple,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const presetRef = useRef(preset);
  const smartRoomRef = useRef(smartRoom);
  const onSpawnRippleRef = useRef(onSpawnRipple);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    presetRef.current = preset;
  }, [preset]);

  useEffect(() => {
    smartRoomRef.current = smartRoom;
  }, [smartRoom]);

  useEffect(() => {
    onSpawnRippleRef.current = onSpawnRipple;
  }, [onSpawnRipple]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07060D');
    scene.fog = new THREE.FogExp2('#07060D', 0.042);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
    camera.position.set(0, 3.15, 7.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Mandatory RoomEnvironment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Studio 3-point warm/cool lighting rig
    const keyLight = new THREE.DirectionalLight('#FFE7C7', 1.85);
    keyLight.position.set(5.5, 8.5, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#8174FF', '#120C22', 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.PointLight('#9D4EDD', 6.5, 16, 1.5);
    rimLight.position.set(-4.2, 4.4, -3.5);
    scene.add(rimLight);

    const limeFillLight = new THREE.PointLight('#B8FF00', 2.4, 12, 1.8);
    limeFillLight.position.set(3.8, 1.6, 3.2);
    scene.add(limeFillLight);

    // Soft radial contact shadow & cybernetic floor grid (Y-offset to avoid Z-fighting)
    const shadowTex = createRadialShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);

    const floorTex = createCyberFloorTexture(renderer.capabilities.getMaxAnisotropy());
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = 0.02;
    floorPlane.receiveShadow = !isSoftwareGl;
    scene.add(floorPlane);

    // Composite 8-Part Procedural Emitter Pedestal
    const emitter = createEmitterPedestalGroup(isSoftwareGl);
    scene.add(emitter.group);

    // Instanced Floating Orbital Harmonic Shards
    const shardGeo = new THREE.OctahedronGeometry(0.055, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x9d4edd,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.85,
    });
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    shardMesh.frustumCulled = false;

    const shardOrbitMeta = Array.from({ length: SHARD_COUNT }, (_, idx) => {
      const radius = 2.65 + (idx % 7) * 0.28;
      const speed = (idx % 2 === 0 ? 1 : -1) * (0.22 + (idx % 5) * 0.08);
      const yOffset = 1.15 + ((idx * 17) % 100) / 36;
      const phase = (idx / SHARD_COUNT) * Math.PI * 2;
      const scale = 0.82 + ((idx * 13) % 10) * 0.045;
      const palette = [0x9d4edd, 0xff2a85, 0xb8ff00];
      shardMesh.setColorAt(idx, new THREE.Color(palette[idx % palette.length]));
      return { radius, speed, yOffset, phase, scale };
    });
    if (shardMesh.instanceColor) {
      shardMesh.instanceColor.needsUpdate = true;
    }
    scene.add(shardMesh);

    // Custom GLSL Voice-Reactive Particle Art Field
    const formationBuffers = generateFormationBuffers(PARTICLE_COUNT);
    const currentPositions = new Float32Array(formationBuffers[presetRef.current.formation]);
    const seeds = new Float32Array(PARTICLE_COUNT);
    const colorBands = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      seeds[i] = Math.random();
      colorBands[i] = (i % 3) / 2; // 0 = ultraviolet, 0.5 = magenta, 1.0 = lime
    }

    const particleGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(currentPositions, 3);
    particleGeo.setAttribute('position', posAttr);
    particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    particleGeo.setAttribute('aBand', new THREE.BufferAttribute(colorBands, 1));

    const particleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMicLevel: { value: 0 },
        uAgentLevel: { value: 0 },
        uTurbulence: { value: presetRef.current.turbulence },
        uUvWeight: { value: presetRef.current.ultravioletWeight },
        uMagWeight: { value: presetRef.current.magentaWeight },
        uLimeWeight: { value: presetRef.current.limeWeight },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uRippleOrigin: { value: new THREE.Vector3(0, 2.45, 0) },
        uRippleAge: { value: 10.0 },
        uRippleColor: { value: new THREE.Color('#B8FF00') },
      },
      vertexShader: `
        attribute float aSeed;
        attribute float aBand;
        uniform float uTime;
        uniform float uMicLevel;
        uniform float uAgentLevel;
        uniform float uTurbulence;
        uniform float uPixelRatio;
        uniform vec3 uRippleOrigin;
        uniform float uRippleAge;
        varying float vBand;
        varying float vEnergy;
        varying float vRippleGlow;

        void main() {
          vec3 p = position;
          float energy = clamp(uMicLevel * 1.15 + uAgentLevel * 1.35, 0.0, 1.6);

          // Harmonic voice-reactive breathing & curl-like displacement
          float phase = uTime * (1.2 + aSeed * 1.6) + aSeed * 6.2831;
          vec3 centerVec = p - vec3(0.0, 2.45, 0.0);
          float distFromCore = length(centerVec) + 0.001;
          vec3 radialDir = centerVec / distFromCore;

          float wave = sin(distFromCore * 3.4 - uTime * 2.8 + aSeed * 6.2831);
          p += radialDir * (wave * 0.08 * uTurbulence + energy * 0.34 * (0.4 + aSeed));
          p.x += sin(phase + p.y * 1.8) * 0.06 * uTurbulence;
          p.y += cos(phase + p.z * 1.5) * 0.06 * uTurbulence;
          p.z += sin(phase * 0.8 + p.x * 1.6) * 0.06 * uTurbulence;

          // Collaborative shockwave ripple
          float rippleGlow = 0.0;
          if (uRippleAge < 2.6) {
            float dRip = distance(p, uRippleOrigin);
            float waveRadius = uRippleAge * 2.7;
            float ring = exp(-pow((dRip - waveRadius) * 2.8, 2.0)) * (1.0 - uRippleAge / 2.6);
            vec3 ripDir = normalize(p - uRippleOrigin + vec3(0.0001));
            p += ripDir * ring * 0.45;
            rippleGlow = ring;
          }

          vBand = aBand;
          vEnergy = energy;
          vRippleGlow = rippleGlow;

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          float baseSize = mix(11.0, 23.0, aSeed) * (1.0 + energy * 0.48 + rippleGlow * 0.9);
          gl_PointSize = clamp((baseSize * uPixelRatio) / max(-mvPosition.z, 1.2), 1.8, 24.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uUvWeight;
        uniform float uMagWeight;
        uniform float uLimeWeight;
        uniform vec3 uRippleColor;
        varying float vBand;
        varying float vEnergy;
        varying float vRippleGlow;

        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r = length(c);
          if (r > 0.5) discard;

          float alpha = smoothstep(0.5, 0.04, r);
          alpha = pow(alpha, 1.45);

          vec3 colUv = vec3(0.616, 0.306, 0.867) * max(0.2, uUvWeight);
          vec3 colMag = vec3(1.0, 0.165, 0.522) * max(0.15, uMagWeight);
          vec3 colLime = vec3(0.722, 1.0, 0.0) * max(0.15, uLimeWeight);

          vec3 col = mix(colUv, colMag, smoothstep(0.0, 0.65, vBand));
          col = mix(col, colLime, smoothstep(0.55, 1.0, vBand));

          // Brighten core & voice energy peaks
          col += vec3(0.18, 0.12, 0.28) * vEnergy;
          col = mix(col, uRippleColor * 1.45, clamp(vRippleGlow * 1.2, 0.0, 1.0));

          gl_FragColor = vec4(col, alpha * (0.68 + vEnergy * 0.25 + vRippleGlow * 0.3));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Invisible interaction sphere for raycasted collaborative ripples (layer 1)
    const interactionSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.55, 24, 24),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    interactionSphere.position.set(0, 2.45, 0);
    interactionSphere.layers.set(1);
    scene.add(interactionSphere);
    _raycaster.layers.set(1);

    // OrbitControls with damped motion & manual override tracking
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.2, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.6;
    controls.maxDistance = 13.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.enablePan = false;

    let userInteracting = false;
    let lastCameraPreset: CameraPreset = presetRef.current.cameraPreset;
    let transitioningCamera = false;

    controls.addEventListener('start', () => {
      userInteracting = true;
      transitioningCamera = false;
    });
    controls.addEventListener('end', () => {
      userInteracting = false;
    });

    // Pointer click -> spawn collaborative particle ripple
    let pointerDownPos = { x: 0, y: 0 };
    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) return; // Ignore orbit drags

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObject(interactionSphere, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        onSpawnRippleRef.current({ x: pt.x, y: pt.y, z: pt.z });
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver so sidebar/viewport layout stays razor sharp
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let smoothedMic = 0;
    let smoothedAgent = 0;
    let lastAppliedRippleId = '';
    let rippleElapsed = 10.0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const activePreset = presetRef.current;
      const activeRoom = smartRoomRef.current;

      // Smooth audio levels
      const rawLevels = audioLevelsRef.current;
      const gain = activePreset.audioGain || 1.25;
      smoothedMic = THREE.MathUtils.damp(smoothedMic, rawLevels.mic * gain, 10, dt);
      smoothedAgent = THREE.MathUtils.damp(smoothedAgent, rawLevels.agent * gain, 12, dt);

      // Sync collaborative ripples
      const latestRipple = latestRippleRef.current;
      if (latestRipple && latestRipple.id !== lastAppliedRippleId) {
        lastAppliedRippleId = latestRipple.id;
        rippleElapsed = 0;
        particleMat.uniforms.uRippleOrigin.value.set(
          latestRipple.x,
          latestRipple.y,
          latestRipple.z
        );
        _rippleColor.set(latestRipple.colorHex || '#B8FF00');
        particleMat.uniforms.uRippleColor.value.copy(_rippleColor);
      }
      rippleElapsed = Math.min(10, rippleElapsed + dt);

      // Morph particle target formation smoothly
      const targetBuf = formationBuffers[activePreset.formation] || formationBuffers.nebula;
      const morphAlpha = 1 - Math.exp(-3.4 * dt);
      for (let i = 0; i < currentPositions.length; i++) {
        currentPositions[i] += (targetBuf[i] - currentPositions[i]) * morphAlpha;
      }
      posAttr.needsUpdate = true;

      // Update particle shader uniforms
      particleMat.uniforms.uTime.value = elapsed * (activePreset.speed || 1.0);
      particleMat.uniforms.uMicLevel.value = smoothedMic;
      particleMat.uniforms.uAgentLevel.value = smoothedAgent;
      particleMat.uniforms.uTurbulence.value = activePreset.turbulence;
      particleMat.uniforms.uUvWeight.value = activePreset.ultravioletWeight;
      particleMat.uniforms.uMagWeight.value = activePreset.magentaWeight;
      particleMat.uniforms.uLimeWeight.value = activePreset.limeWeight;
      particleMat.uniforms.uRippleAge.value = rippleElapsed;

      // Rotate particle cloud & gyroscopic rings with voice boost
      const energyBoost = 1 + smoothedMic * 1.4 + smoothedAgent * 1.8;
      particles.rotation.y += dt * 0.16 * (activePreset.speed || 1.0) * energyBoost;
      emitter.outerRing.rotation.z += dt * 0.35 * energyBoost;
      emitter.outerRing.rotation.y += dt * 0.18;
      emitter.innerRing.rotation.z -= dt * 0.55 * energyBoost;
      emitter.innerRing.rotation.x += dt * 0.24;

      // Sync Smart Room Bulb lighting directly into 3D studio rim light & emitter neon trim
      const bulbOn = activeRoom.bulbs.on;
      const bulbPower = bulbOn ? activeRoom.bulbs.brightness / 100 : 0.08;
      _bulbColor.set(activeRoom.bulbs.colorHex || '#9D4EDD');
      rimLight.color.lerp(_bulbColor, 1 - Math.exp(-6 * dt));
      rimLight.intensity = THREE.MathUtils.damp(
        rimLight.intensity,
        (3.5 + bulbPower * 7.0) * (1 + smoothedAgent * 0.45),
        8,
        dt
      );
      emitter.neonTrimMat.emissive.lerp(_bulbColor, 1 - Math.exp(-6 * dt));
      emitter.neonTrimMat.emissiveIntensity = 1.1 + bulbPower * 1.1 + smoothedAgent * 0.9;
      emitter.acidAccentMat.emissiveIntensity = 0.95 + smoothedMic * 1.5;

      // Update InstancedMesh orbital shards (zero GC)
      for (let i = 0; i < SHARD_COUNT; i++) {
        const m = shardOrbitMeta[i];
        const a = m.phase + elapsed * m.speed * (0.7 + energyBoost * 0.25);
        const r = m.radius + Math.sin(elapsed * 1.5 + m.phase) * 0.12 + smoothedAgent * 0.28;
        _dummyObj.position.set(
          Math.cos(a) * r,
          m.yOffset + Math.sin(elapsed * 1.1 + i) * 0.14,
          Math.sin(a) * r
        );
        _dummyObj.rotation.set(elapsed * 0.6 + i, elapsed * 0.9 + m.phase, 0);
        const s = m.scale * (1 + smoothedMic * 0.35);
        _dummyObj.scale.set(s, s * 1.4, s);
        _dummyObj.updateMatrix();
        shardMesh.setMatrixAt(i, _dummyObj.matrix);
      }
      shardMesh.instanceMatrix.needsUpdate = true;

      // Camera preset damping (cancels on user manual orbit)
      if (activePreset.cameraPreset !== lastCameraPreset) {
        lastCameraPreset = activePreset.cameraPreset;
        transitioningCamera = true;
      }
      if (!userInteracting && (transitioningCamera || activePreset.cameraPreset === 'orbit')) {
        const target = getCameraTargetForPreset(activePreset.cameraPreset, elapsed);
        const dampLambda = activePreset.cameraPreset === 'orbit' ? 3.5 : 5.2;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, target.pos.x, dampLambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, target.pos.y, dampLambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, target.pos.z, dampLambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, target.look.x, dampLambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, target.look.y, dampLambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, target.look.z, dampLambda, dt);
        if (
          activePreset.cameraPreset !== 'orbit' &&
          camera.position.distanceTo(target.pos) < 0.04
        ) {
          transitioningCamera = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      shadowTex.dispose();
      floorTex.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [audioLevelsRef, latestRippleRef]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#07060D]">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="HELLO BRO 3D Voice-Reactive Holographic Particle Canvas"
      />
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#07060D] text-center p-6">
          <div className="w-24 h-24 rounded-full border-2 border-[#9D4EDD] flex items-center justify-center mb-4">
            <div className="w-12 h-12 rounded-full border border-[#B8FF00]" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[#F4F3FA]">
            3D Viewport Paused
          </h2>
          <p className="text-sm text-[#9A94B8] max-w-sm mt-2">
            WebGL rendering is temporarily unavailable. Voice, Smart Room, and Google Calendar controls remain fully active.
          </p>
        </div>
      )}
    </div>
  );
};
