import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type {
  AudioSpectrumFrame,
  CameraLodTier,
  ProjectedNodeAnchor,
  SpatialNode,
} from '../../types/eon';
import { SPATIAL_NODES } from './formations';

interface NodeVisualEntry {
  node: SpatialNode;
  group: THREE.Group;
  outerShell: THREE.Mesh;
  outerShellUniforms: {
    uColor: { value: THREE.Color };
    uTime: { value: number };
    uOpacity: { value: number };
    uFocus: { value: number };
  };
  innerCore: THREE.Mesh;
  auraSprite: THREE.Sprite;
  hitSphere: THREE.Mesh;
  floorShadow: THREE.Mesh;
  baseScale: number;
}

interface PlasmaBridgeEntry {
  mesh: THREE.Mesh;
  uniforms: {
    uColorA: { value: THREE.Color };
    uColorB: { value: THREE.Color };
    uTime: { value: number };
    uPhase: { value: number };
    uEnergy: { value: number };
    uOpacity: { value: number };
  };
}

const ORB_FRESNEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ORB_FRESNEL_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFocus;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

    // Optical glass Fresnel rim + subtle caustic shimmer across sphere surface
    float fresnel = pow(1.0 - ndotv, 2.35);
    float shimmer = 0.5 + 0.5 * sin(vLocalPos.y * 7.5 + vLocalPos.x * 4.2 - uTime * 2.1);
    float coreGlow = pow(ndotv, 3.0) * 0.16;

    vec3 col = uColor * (0.9 + fresnel * (1.25 + uFocus * 0.65) + shimmer * 0.18);
    col += vec3(0.85, 0.94, 1.0) * pow(1.0 - ndotv, 4.5) * (0.45 + uFocus * 0.4);

    float alpha = (fresnel * (0.58 + uFocus * 0.28) + coreGlow) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
  }
`;

const BRIDGE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BRIDGE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uTime;
  uniform float uPhase;
  uniform float uEnergy;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    // Deep radial feathering so plasma stream has zero hard geometric edge
    float softCore = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 2.3);

    float t = vUv.x;
    float endFade = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.82, t);

    // Smooth dual-direction harmonic light waves drifting between connected orbs
    float p1 = fract(uTime * 0.24 + uPhase);
    float d1 = min(abs(t - p1), 1.0 - abs(t - p1));
    float waveA = exp(-pow(d1 * 7.5, 2.0));

    float p2 = fract(1.0 - (uTime * 0.17 + uPhase * 1.6));
    float d2 = min(abs(t - p2), 1.0 - abs(t - p2));
    float waveB = exp(-pow(d2 * 9.0, 2.0)) * 0.72;

    float pulse = waveA + waveB;
    vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.15, 0.85, t));
    // Softly exceed 1.0 at pulse crests so UnrealBloom wraps the stream in real light halation
    vec3 col = baseCol * (0.72 + pulse * (0.85 + uEnergy * 0.45)) + vec3(0.45, 0.65, 0.82) * pulse * 0.35;

    float alpha = (0.09 + pulse * (0.34 + uEnergy * 0.18)) * softCore * endFade * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

function createRadialNebulaTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, outerRgba);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOrbAuraTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.46)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.12)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 4, 0.78)');
    grad.addColorStop(0.42, 'rgba(0, 0, 6, 0.42)');
    grad.addColorStop(0.75, 'rgba(0, 0, 8, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createObsidianGlazeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Center stays clear so real-time mirror reflections shine through; edges dissolve into cosmic indigo mist
    const grad = ctx.createRadialGradient(256, 256, 36, 256, 256, 254);
    grad.addColorStop(0, 'rgba(5, 8, 18, 0.30)');
    grad.addColorStop(0.46, 'rgba(6, 9, 20, 0.54)');
    grad.addColorStop(0.8, 'rgba(6, 10, 22, 0.86)');
    grad.addColorStop(1, 'rgba(7, 11, 24, 1.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSanctuaryFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;

    const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 248);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.26)');
    grad.addColorStop(0.32, 'rgba(139, 92, 246, 0.14)');
    grad.addColorStop(0.72, 'rgba(12, 16, 32, 0.06)');
    grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const rings = [58, 102, 154, 210, 244];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx % 2 === 0 ? 'rgba(34, 211, 238, 0.38)' : 'rgba(210, 146, 115, 0.26)';
      ctx.lineWidth = idx === 0 || idx === 3 ? 1.8 : 1;
      if (idx === 2) ctx.setLineDash([6, 8]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const inner = i % 3 === 0 ? 196 : 204;
      const outer = 216;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(34, 211, 238, 0.42)' : 'rgba(142, 155, 178, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class NeuralCosmosManager {
  readonly group = new THREE.Group();
  readonly hitMeshes: THREE.Object3D[] = [];

  private nodeEntries = new Map<string, NodeVisualEntry>();
  private plasmaBridges: PlasmaBridgeEntry[] = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private mirrorFloor: Reflector | null = null;
  private starField: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private nebulaSprites: THREE.Sprite[] = [];
  private emitterRingA: THREE.Mesh;
  private emitterRingB: THREE.Mesh;
  private centerHoloPad: THREE.Mesh;
  private plinthBevelRing: THREE.Mesh;
  private hoveredNodeId: string | null = null;
  private selectedNodeId: string | null = null;
  private tempVec = new THREE.Vector3();

  constructor(isSoftwareGl: boolean) {
    // 1. Real-Time Planar Mirror Reflection Stage Floor (reflects EON, every orb, rings, & cosmic backdrop!)
    if (!isSoftwareGl) {
      const mirrorGeo = new THREE.CircleGeometry(15.5, 64);
      const mirror = new Reflector(mirrorGeo, {
        clipBias: 0.003,
        textureWidth: 1024,
        textureHeight: 1024,
        color: 0x5d6b85,
      });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.y = 0.005;
      mirror.renderOrder = -2;
      this.mirrorFloor = mirror;
      this.disposables.push(mirrorGeo);
      this.group.add(mirror);

      // Dark obsidian smoked-glass Fresnel glaze over the live mirror so reflections blend seamlessly into deep space
      const glazeTex = createObsidianGlazeTexture();
      const glazeGeo = new THREE.CircleGeometry(15.8, 64);
      const glazeMat = new THREE.MeshStandardMaterial({
        map: glazeTex,
        transparent: true,
        opacity: 0.96,
        roughness: 0.16,
        metalness: 0.45,
        depthWrite: false,
      });
      this.disposables.push(glazeTex, glazeGeo, glazeMat);
      const glazeMesh = new THREE.Mesh(glazeGeo, glazeMat);
      glazeMesh.rotation.x = -Math.PI / 2;
      glazeMesh.position.y = 0.015;
      glazeMesh.receiveShadow = true;
      glazeMesh.renderOrder = -1;
      this.group.add(glazeMesh);
    }

    // 2. Grounded Polished Dark-Obsidian Reflective Sanctuary Plinth & Soft Cast Shadow
    const plinthGeo = new THREE.CylinderGeometry(1.92, 2.42, 0.16, 64);
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x060812),
      roughness: 0.09,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissive: new THREE.Color(0x091326),
      emissiveIntensity: 0.22,
    });
    this.disposables.push(plinthGeo, plinthMat);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.08;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    this.group.add(plinth);

    // Soft grounded ambient occlusion shadow around the plinth base on the mirror floor
    const shadowTex = createSoftShadowTexture();
    const plinthShadowGeo = new THREE.PlaneGeometry(6.4, 6.4);
    const plinthShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.disposables.push(shadowTex, plinthShadowGeo, plinthShadowMat);
    const plinthShadow = new THREE.Mesh(plinthShadowGeo, plinthShadowMat);
    plinthShadow.rotation.x = -Math.PI / 2;
    plinthShadow.position.y = 0.022;
    this.group.add(plinthShadow);

    const floorTex = createSanctuaryFloorTexture();
    const floorGeo = new THREE.PlaneGeometry(16.5, 16.5);
    const floorMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.disposables.push(floorTex, floorGeo, floorMat);
    const floorDisc = new THREE.Mesh(floorGeo, floorMat);
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = 0.028;
    this.group.add(floorDisc);

    // Floating concentric holographic emitter rings framing EON's base (HDR tinted for silky bloom)
    const ringGeoA = new THREE.TorusGeometry(2.35, 0.015, 12, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ringGeoB = new THREE.TorusGeometry(3.45, 0.011, 12, 112);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x8b5cf6).multiplyScalar(1.25),
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.disposables.push(ringGeoA, ringMatA, ringGeoB, ringMatB);

    this.emitterRingA = new THREE.Mesh(ringGeoA, ringMatA);
    this.emitterRingA.rotation.x = Math.PI / 2;
    this.emitterRingA.position.y = 0.34;
    this.group.add(this.emitterRingA);

    this.emitterRingB = new THREE.Mesh(ringGeoB, ringMatB);
    this.emitterRingB.rotation.x = Math.PI / 2 + 0.06;
    this.emitterRingB.position.y = 0.72;
    this.group.add(this.emitterRingB);

    // Crisp Center Hologram Reticle sitting atop the dark obsidian plinth under EON's boots
    const holoPadGeo = new THREE.CircleGeometry(1.85, 64);
    const holoPadMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.2),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const bevelGeo = new THREE.RingGeometry(1.86, 1.915, 64);
    const bevelMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd29273).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.disposables.push(holoPadGeo, holoPadMat, bevelGeo, bevelMat);

    this.centerHoloPad = new THREE.Mesh(holoPadGeo, holoPadMat);
    this.centerHoloPad.rotation.x = -Math.PI / 2;
    this.centerHoloPad.position.y = 0.164;
    this.group.add(this.centerHoloPad);

    this.plinthBevelRing = new THREE.Mesh(bevelGeo, bevelMat);
    this.plinthBevelRing.rotation.x = -Math.PI / 2;
    this.plinthBevelRing.position.y = 0.166;
    this.group.add(this.plinthBevelRing);

    // 3. 6 Distinct Optical Crystal Orbs (replaces wireframe cages with luminous Fresnel glass + bloom cores!)
    const shellGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 16 : 28, isSoftwareGl ? 14 : 22);
    const coreGeo = new THREE.SphereGeometry(0.42, 20, 16);
    const hitGeo = new THREE.SphereGeometry(1.18, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const nodeShadowGeo = new THREE.PlaneGeometry(1.85, 1.85);
    const orbAuraTex = createOrbAuraTexture();
    this.disposables.push(shellGeo, coreGeo, hitGeo, hitMat, nodeShadowGeo, orbAuraTex);

    for (const node of SPATIAL_NODES) {
      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(node.position[0], node.position[1], node.position[2]);

      const col = new THREE.Color(node.colorHex);

      // Luminous Fresnel optical crystal shell (soft glowing rim, zero wireframe sketchiness)
      const outerShellUniforms = {
        uColor: { value: col.clone() },
        uTime: { value: 0 },
        uOpacity: { value: 0.85 },
        uFocus: { value: 0 },
      };
      const outerMat = new THREE.ShaderMaterial({
        vertexShader: ORB_FRESNEL_VERTEX_SHADER,
        fragmentShader: ORB_FRESNEL_FRAGMENT_SHADER,
        uniforms: outerShellUniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerShell = new THREE.Mesh(shellGeo, outerMat);
      outerShell.scale.setScalar(node.radius);

      // Glossy physical reflective energy core (HDR emissive so it blooms smoothly into the nebula)
      const innerMat = new THREE.MeshPhysicalMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.05,
        roughness: 0.12,
        metalness: 0.65,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.94,
      });
      const innerCore = new THREE.Mesh(coreGeo, innerMat);
      innerCore.scale.setScalar(node.radius);
      innerCore.castShadow = true;

      // Soft atmospheric nebula aura sprite fusing each orb seamlessly into the surrounding space
      const auraMat = new THREE.SpriteMaterial({
        map: orbAuraTex,
        color: col,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const auraSprite = new THREE.Sprite(auraMat);
      auraSprite.scale.setScalar(node.radius * 4.4);

      const hitSphere = new THREE.Mesh(hitGeo, hitMat);
      hitSphere.scale.setScalar(Math.max(0.55, node.radius * 1.15));
      hitSphere.userData = { spatialNodeId: node.id };

      // Dynamic grounded soft contact shadow projected on the obsidian stage floor below each orb
      const nodeShadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const floorShadow = new THREE.Mesh(nodeShadowGeo, nodeShadowMat);
      floorShadow.rotation.x = -Math.PI / 2;
      floorShadow.position.set(node.position[0], 0.024, node.position[2]);
      const baseShadowSize = Math.max(0.65, node.radius * 2.1);
      floorShadow.scale.set(baseShadowSize, baseShadowSize, 1);
      this.group.add(floorShadow);

      this.disposables.push(outerMat, innerMat, auraMat, nodeShadowMat);
      nodeGroup.add(auraSprite, outerShell, innerCore, hitSphere);
      this.group.add(nodeGroup);
      this.hitMeshes.push(hitSphere);

      this.nodeEntries.set(node.id, {
        node,
        group: nodeGroup,
        outerShell,
        outerShellUniforms,
        innerCore,
        auraSprite,
        hitSphere,
        floorShadow,
        baseScale: node.radius,
      });
    }

    // 4. Organic Curved Volumetric Plasma Light-Bridges (replaces hard 1px sketch lines!)
    const seenPairs = new Set<string>();
    const nodeById = new Map(SPATIAL_NODES.map((n) => [n.id, n]));
    let bridgeIdx = 0;
    for (const node of SPATIAL_NODES) {
      for (const targetId of node.connections) {
        const key = [node.id, targetId].sort().join('::');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const target = nodeById.get(targetId);
        if (!target) continue;

        const pA = new THREE.Vector3(node.position[0], node.position[1], node.position[2]);
        const pB = new THREE.Vector3(target.position[0], target.position[1], target.position[2]);
        // Graceful outward bow around EON so light streams curve naturally through 3D space
        const mid = pA.clone().lerp(pB, 0.5);
        const outward = new THREE.Vector3(mid.x, 0, mid.z);
        if (outward.lengthSq() > 0.001) {
          outward.normalize().multiplyScalar(0.55);
        }
        mid.add(outward);
        mid.y += 0.32;

        const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
        const tubeGeo = new THREE.TubeGeometry(curve, isSoftwareGl ? 18 : 34, 0.048, isSoftwareGl ? 6 : 8, false);
        const uniforms = {
          uColorA: { value: new THREE.Color(node.colorHex) },
          uColorB: { value: new THREE.Color(target.colorHex) },
          uTime: { value: 0 },
          uPhase: { value: (bridgeIdx * 0.23) % 1 },
          uEnergy: { value: 0 },
          uOpacity: { value: 1 },
        };
        const tubeMat = new THREE.ShaderMaterial({
          vertexShader: BRIDGE_VERTEX_SHADER,
          fragmentShader: BRIDGE_FRAGMENT_SHADER,
          uniforms,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        this.disposables.push(tubeGeo, tubeMat);

        const mesh = new THREE.Mesh(tubeGeo, tubeMat);
        this.group.add(mesh);
        this.plasmaBridges.push({ mesh, uniforms });
        bridgeIdx++;
      }
    }

    // 5. Deep Parallax Starfield & Atmospheric Nebula Accents bridging foreground to backdrop
    const starCount = isSoftwareGl ? 600 : 1600;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xf2f5fa),
      new THREE.Color(0x67e8f9),
      new THREE.Color(0xa78bfa),
      new THREE.Color(0xfdba74),
    ];

    for (let i = 0; i < starCount; i++) {
      const u = Math.sin(i * 91.7 + 1.1) * 43758.5453;
      const v = Math.sin(i * 47.3 + 2.7) * 43758.5453;
      const w = Math.sin(i * 19.9 + 5.3) * 43758.5453;
      const r1 = u - Math.floor(u);
      const r2 = v - Math.floor(v);
      const r3 = w - Math.floor(w);

      const theta = r1 * Math.PI * 2;
      const phi = Math.acos(2 * r2 - 1);
      const radius = 15 + r3 * 24;

      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
      starPos[i * 3 + 1] = Math.max(-2, Math.cos(phi) * radius + 4);
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

      const c = palette[i % palette.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    this.starMat = new THREE.PointsMaterial({
      size: 0.14,
      map: orbAuraTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(starGeo, this.starMat);
    this.starField = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.starField);

    const nebCyanTex = createRadialNebulaTexture(
      'rgba(34,211,238,0.18)',
      'rgba(139,92,246,0.09)',
      'rgba(5,6,11,0)'
    );
    const nebWarmTex = createRadialNebulaTexture(
      'rgba(210,146,115,0.15)',
      'rgba(139,92,246,0.08)',
      'rgba(5,6,11,0)'
    );
    this.disposables.push(nebCyanTex, nebWarmTex);

    const nebulaSpecs = [
      { pos: [-7.8, 5.8, -12.5] as const, scale: 15, tex: nebCyanTex },
      { pos: [8.4, 4.8, -13.0] as const, scale: 14, tex: nebWarmTex },
      { pos: [0.0, 3.6, -9.8] as const, scale: 11.5, tex: nebCyanTex },
    ];
    for (const spec of nebulaSpecs) {
      const mat = new THREE.SpriteMaterial({
        map: spec.tex,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      sprite.scale.set(spec.scale, spec.scale, 1);
      this.group.add(sprite);
      this.nebulaSprites.push(sprite);
    }
  }

  getNodeById(id: string | null): SpatialNode | null {
    if (!id) return null;
    return this.nodeEntries.get(id)?.node ?? null;
  }

  setHoveredNode(id: string | null) {
    this.hoveredNodeId = id;
  }

  setSelectedNode(id: string | null) {
    this.selectedNodeId = id;
  }

  projectNodes(camera: THREE.Camera, width: number, height: number): ProjectedNodeAnchor[] {
    const out: ProjectedNodeAnchor[] = [];
    for (const entry of this.nodeEntries.values()) {
      this.tempVec.copy(entry.group.position);
      this.tempVec.project(camera);
      const visible =
        this.tempVec.z >= -1 &&
        this.tempVec.z <= 1 &&
        this.tempVec.x >= -1.05 &&
        this.tempVec.x <= 1.05 &&
        this.tempVec.y >= -1.05 &&
        this.tempVec.y <= 1.05;
      out.push({
        node: entry.node,
        screenX: (this.tempVec.x * 0.5 + 0.5) * width,
        screenY: (-this.tempVec.y * 0.5 + 0.5) * height,
        visible,
      });
    }
    return out;
  }

  update(
    dt: number,
    elapsed: number,
    spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    reducedMotion: boolean,
    visibilityMul = 1
  ) {
    const motion = reducedMotion ? 0.15 : 1.0;
    const vis = Math.max(0, Math.min(1, visibilityMul));
    const energy = Math.max(spectrum.agent, spectrum.mic);

    this.starField.rotation.y += dt * 0.012 * motion;
    this.emitterRingA.rotation.z += dt * 0.24 * motion;
    this.emitterRingB.rotation.z -= dt * 0.14 * motion;
    this.centerHoloPad.rotation.z += dt * 0.34 * motion;
    this.plinthBevelRing.rotation.z -= dt * 0.2 * motion;
    (this.centerHoloPad.material as THREE.MeshBasicMaterial).opacity = (0.38 + energy * 0.24) * vis;
    (this.plinthBevelRing.material as THREE.MeshBasicMaterial).opacity = (0.54 + energy * 0.26) * vis;
    (this.emitterRingA.material as THREE.MeshBasicMaterial).opacity = (0.48 + energy * 0.24) * vis;
    (this.emitterRingB.material as THREE.MeshBasicMaterial).opacity = (0.34 + energy * 0.2) * vis;
    this.starMat.opacity = 0.72 * Math.max(0.35, vis);

    let idx = 0;
    for (const entry of this.nodeEntries.values()) {
      idx++;
      const isSelected = entry.node.id === this.selectedNodeId;
      const isHovered = entry.node.id === this.hoveredNodeId;
      const focusVal = isSelected ? 1.0 : isHovered ? 0.7 : 0.0;

      const bob = Math.sin(elapsed * 1.15 + idx * 1.37) * 0.1 * motion;
      const currentY = entry.node.position[1] + bob;
      entry.group.position.y = currentY;
      entry.outerShell.rotation.y += dt * (isSelected ? 0.7 : 0.22) * motion;
      entry.innerCore.rotation.y -= dt * 0.45 * motion;

      const pulseScale =
        entry.baseScale *
        (isSelected ? 1.24 : isHovered ? 1.14 : 1.0) *
        (1 + energy * 0.12);
      entry.outerShell.scale.setScalar(pulseScale);
      entry.innerCore.scale.setScalar(pulseScale * (0.95 + energy * 0.22));
      entry.auraSprite.scale.setScalar(pulseScale * (4.4 + focusVal * 1.4 + energy * 0.9));

      entry.outerShellUniforms.uTime.value = elapsed;
      entry.outerShellUniforms.uFocus.value = focusVal;
      entry.outerShellUniforms.uOpacity.value = (0.82 + energy * 0.18) * vis;

      const innerMat = entry.innerCore.material as THREE.MeshPhysicalMaterial;
      innerMat.opacity = (isSelected ? 0.98 : 0.9) * vis;
      innerMat.emissiveIntensity = (isSelected ? 1.65 : 1.0 + energy * 0.65) * vis;

      const auraMat = entry.auraSprite.material as THREE.SpriteMaterial;
      auraMat.opacity = (0.36 + focusVal * 0.26 + energy * 0.18) * vis;

      // Update floor contact shadow size & opacity dynamically based on floating orb height
      const heightFactor = Math.max(0.28, 1 - currentY / 8.5);
      const shadowScale = Math.max(0.65, entry.baseScale * 2.15) * (1.25 - heightFactor * 0.35);
      entry.floorShadow.scale.set(shadowScale, shadowScale, 1);
      (entry.floorShadow.material as THREE.MeshBasicMaterial).opacity =
        0.52 * heightFactor * vis;
    }

    const bridgeVis = (lodTier === 'overview' ? 0.8 : 1.0) * vis;
    for (let i = 0; i < this.plasmaBridges.length; i++) {
      const b = this.plasmaBridges[i];
      b.uniforms.uTime.value = elapsed * motion;
      b.uniforms.uEnergy.value = energy;
      b.uniforms.uOpacity.value = bridgeVis;
    }

    this.nebulaSprites.forEach((sp, i) => {
      sp.material.opacity = (0.42 + Math.sin(elapsed * 0.4 + i * 2) * 0.08 + energy * 0.12) * vis;
    });
  }

  dispose() {
    if (this.mirrorFloor) {
      this.mirrorFloor.dispose();
      this.mirrorFloor = null;
    }
    this.disposables.forEach((d) => d.dispose());
  }
}
