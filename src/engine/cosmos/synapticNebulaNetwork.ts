import * as THREE from 'three';
import type { AvatarBehaviorState, SpatialNode } from '../../types/eon';

interface SynapticNodeSpec {
  node: SpatialNode;
  anchorIndex: number;
  arcLift: number;
  arcSpread: number;
  pulseSpeed: number;
  phase: number;
}

export const SYNAPTIC_NEBULA_NODES: SpatialNode[] = [
  {
    id: 'nebula-ai-stream',
    label: 'PULSE FORMAT',
    cluster: 'Nebula Power · Text Polish',
    category: 'neural',
    summary:
      'Instant text polish fixing speed-typing capitalization, missing commas, and run-on sentences without changing a single word.',
    statusNote:
      'One-tap cleanup for fast mobile typing — fixes commas, run-ons, and capitalization without changing words. Requires active AI connection.',
    dataType: 'factual',
    position: [-7.2, 5.1, -8.4],
    radius: 0.16,
    colorHex: '#E879F9',
    connections: ['nebula-sheets-stream', 'nebula-tasks-stream'],
    metrics: [
      { label: 'Power', value: 'Instant Text Polish' },
      { label: 'Word Lock', value: '100% Preserved' },
    ],
    actionLabel: 'Launch Pulse Format',
    actionTarget: 'pulse_format',
  },
  {
    id: 'nebula-sheets-stream',
    label: 'NEURAL PLANNER',
    cluster: 'Nebula Power · Sheets',
    category: 'memory',
    summary: 'Smart schedule, daily task log, and automated routines flowing into Google Sheets.',
    dataType: 'factual',
    position: [7.2, 5.1, -8.4],
    radius: 0.16,
    colorHex: '#10B981',
    connections: ['nebula-ai-stream', 'nebula-calendar-stream'],
    metrics: [
      { label: 'Link Type', value: 'Google Sheets' },
      { label: 'Status', value: 'Ready to Log' },
    ],
    actionLabel: 'Open Neural Planner',
    actionTarget: 'sheets',
  },
  {
    id: 'nebula-tasks-stream',
    label: 'LIVE RADAR',
    cluster: 'Nebula Power · Search',
    category: 'memory',
    summary: 'Real-time web search, local places discovery, and grounded deep reasoning.',
    dataType: 'factual',
    position: [-8.8, 2.9, -6.2],
    radius: 0.15,
    colorHex: '#38BDF8',
    connections: ['nebula-ai-stream', 'nebula-voice-stream'],
    metrics: [
      { label: 'Grounding', value: 'Web & Maps' },
      { label: 'Status', value: 'Live Radar' },
    ],
    actionLabel: 'Open Live Radar',
    actionTarget: 'radar',
  },
  {
    id: 'nebula-calendar-stream',
    label: 'NEURAL PLANNER',
    cluster: 'Nebula Power · Calendar',
    category: 'architecture',
    summary: 'Time-blocked meetings, schedule adjustments, and automated routines in Google Calendar.',
    dataType: 'factual',
    position: [8.8, 2.9, -6.2],
    radius: 0.15,
    colorHex: '#8B5CF6',
    connections: ['nebula-sheets-stream', 'nebula-sound-stream'],
    metrics: [
      { label: 'Link Type', value: 'Google Calendar' },
      { label: 'Status', value: 'Synced' },
    ],
    actionLabel: 'Open Calendar',
    actionTarget: 'calendar',
  },
  {
    id: 'nebula-voice-stream',
    label: 'VOCAL FLOW',
    cluster: 'Nebula Power · Voice',
    category: 'core',
    summary: 'Adaptive live voice dialogue and hands-free commands pulsing with real-time audio.',
    dataType: 'factual',
    position: [-4.6, 4.4, -11.4],
    radius: 0.16,
    colorHex: '#22D3EE',
    connections: ['nebula-tasks-stream', 'nebula-sound-stream'],
    metrics: [
      { label: 'Link Type', value: 'Live Duplex Voice' },
      { label: 'Status', value: 'Audio Synced' },
    ],
    actionLabel: 'Start Vocal Flow',
    actionTarget: 'voice',
  },
  {
    id: 'nebula-sound-stream',
    label: 'AMBIENT CORE',
    cluster: 'Nebula Power · Smart Room',
    category: 'cosmos',
    summary: 'Smart room hardware control, spatial lighting sync, and adaptive focus soundscapes.',
    dataType: 'factual',
    position: [4.6, 4.4, -11.4],
    radius: 0.16,
    colorHex: '#D946EF',
    connections: ['nebula-calendar-stream', 'nebula-voice-stream'],
    metrics: [
      { label: 'Hardware', value: 'Room & Lighting' },
      { label: 'Status', value: 'Synced' },
    ],
    actionLabel: 'Open Ambient Core',
    actionTarget: 'room',
  },
];

const NODE_SPECS: SynapticNodeSpec[] = [
  { node: SYNAPTIC_NEBULA_NODES[0], anchorIndex: 1, arcLift: 1.4, arcSpread: -0.9, pulseSpeed: 0.36, phase: 0.05 },
  { node: SYNAPTIC_NEBULA_NODES[1], anchorIndex: 2, arcLift: 1.4, arcSpread: 0.9, pulseSpeed: 0.38, phase: 0.22 },
  { node: SYNAPTIC_NEBULA_NODES[2], anchorIndex: 6, arcLift: 0.45, arcSpread: -1.1, pulseSpeed: 0.42, phase: 0.39 },
  { node: SYNAPTIC_NEBULA_NODES[3], anchorIndex: 7, arcLift: 0.45, arcSpread: 1.1, pulseSpeed: 0.44, phase: 0.56 },
  { node: SYNAPTIC_NEBULA_NODES[4], anchorIndex: 4, arcLift: 1.15, arcSpread: -0.75, pulseSpeed: 0.34, phase: 0.73 },
  { node: SYNAPTIC_NEBULA_NODES[5], anchorIndex: 4, arcLift: 1.15, arcSpread: 0.75, pulseSpeed: 0.35, phase: 0.89 },
];

/**
 * Shared unit-tube geometry whose vertex attributes store:
 *  position.x = t along curve [0..1]
 *  position.y = cos(angle) around cross-section
 *  position.z = sin(angle) around cross-section
 * The vertex shader extrudes the exact quadratic Bézier 3D fiber conduit on the GPU!
 */
function createBezierUnitTubeGeometry(tubularSegments = 30, radialSegments = 6): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      positions.push(t, Math.cos(a), Math.sin(a));
      uvs.push(t, j / radialSegments);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Generous bounding sphere so GPU-displaced conduits never frustum-cull prematurely
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.0, -4.0), 18);
  return geo;
}

const CONDUIT_VERTEX_SHADER = /* glsl */ `
  uniform vec3 uStart;
  uniform vec3 uControl;
  uniform vec3 uEnd;
  uniform float uRadius;
  uniform float uTime;
  uniform float uPhase;
  uniform float uReducedMotion;

  varying float vT;
  varying float vRadial;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    float t = position.x;
    float cs = position.y;
    float sn = position.z;
    vT = t;
    vRadial = uv.y;

    float inv = 1.0 - t;
    vec3 center = inv * inv * uStart + 2.0 * inv * t * uControl + t * t * uEnd;

    // Gentle living magnetic sway in the middle of the fiber link (pinned at both endpoints!)
    float midMask = sin(t * 3.14159265);
    float motion = mix(1.0, 0.12, uReducedMotion);
    center.y += sin(uTime * 1.15 + uPhase * 6.283 + t * 3.4) * 0.085 * midMask * motion;
    center.x += cos(uTime * 0.85 + uPhase * 6.283 + t * 2.8) * 0.06 * midMask * motion;

    // Analytic quadratic Bézier tangent
    vec3 tangent = normalize(2.0 * inv * (uControl - uStart) + 2.0 * t * (uEnd - uControl) + vec3(0.0001));
    vec3 upRef = abs(tangent.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 normalVec = normalize(cross(upRef, tangent));
    vec3 binormalVec = cross(tangent, normalVec);

    // Taper radius gently toward EON's anchor port and swell near midpoint/node
    float taper = 0.65 + 0.55 * smoothstep(0.0, 0.22, t) * (1.0 - 0.25 * smoothstep(0.85, 1.0, t));
    vec3 radialDir = normalVec * cs + binormalVec * sn;
    vec3 worldPos = center + radialDir * (uRadius * taper);

    vNormalView = normalize(normalMatrix * radialDir);
    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CONDUIT_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  uniform float uTime;
  uniform float uPhase;
  uniform float uSpeed;
  uniform float uActivity;
  uniform float uHighlight;
  uniform float uBurst;
  uniform float uOpacity;

  varying float vT;
  varying float vRadial;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    // Deep optical volumetric feathering across the plasma stream cross-section (zero hard tube edges!)
    vec3 V = normalize(vViewPos);
    float facing = clamp(abs(dot(normalize(vNormalView), V)), 0.0, 1.0);
    float coreFalloff = pow(facing, 2.35);
    float hotSpine = pow(facing, 5.0);

    // Subtle rhythmic bi-directional data-processing waves:
    // Pulse 1: Nebula (t=1) -> EON (t=0) streaming cosmic data into EON
    float p1Pos = fract(1.0 - (uTime * uSpeed + uPhase));
    float d1 = abs(vT - p1Pos);
    d1 = min(d1, 1.0 - d1);
    float pulseIn = exp(-pow(d1 * 7.2, 2.0));

    // Pulse 2: EON (t=0) -> Nebula (t=1) harmonic response ripple
    float p2Pos = fract(uTime * uSpeed * 0.68 + uPhase * 1.7 + 0.35);
    float d2 = abs(vT - p2Pos);
    d2 = min(d2, 1.0 - d2);
    float pulseOut = exp(-pow(d2 * 8.5, 2.0)) * (0.45 + uActivity * 0.78);

    // Interactive on-click high-energy burst wave shooting from Nebula Node -> EON
    float burstWave = 0.0;
    if (uBurst > 0.001 && uBurst < 1.0) {
      float burstHead = 1.0 - uBurst;
      float db = abs(vT - burstHead);
      burstWave = exp(-pow(db * 7.0, 2.0)) * (1.0 - uBurst * 0.4) * 1.45;
    }

    // Dissolve gracefully out of EON's aura (t=0) and melt naturally into the background nebula (t=1)
    float endSoft = smoothstep(0.0, 0.14, vT) * smoothstep(1.0, 0.78, vT);

    float pulseSum = clamp(pulseIn * (0.72 + uActivity * 0.6) + pulseOut + burstWave, 0.0, 1.85);
    vec3 col = mix(uBaseColor, uPulseColor, clamp(pulseSum * 0.72 + uHighlight * 0.35, 0.0, 1.0));
    // Luminous HDR core on active pulses triggers silky UnrealBloom halation
    col *= 0.88 + hotSpine * (0.55 + pulseSum * 0.55);
    col += vec3(0.95, 0.88, 0.80) * clamp(burstWave * 0.55 + pulseIn * hotSpine * 0.45, 0.0, 0.9);

    float baseAlpha = 0.065 + uHighlight * 0.22 + uActivity * 0.07;
    float alpha = (baseAlpha + pulseSum * (0.42 + uHighlight * 0.28)) * coreFalloff * endSoft * uOpacity;

    gl_FragColor = vec4(min(col, vec3(1.55)), clamp(alpha, 0.0, 0.88));
  }
`;

function createSoftHaloTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.24, 'rgba(255, 255, 255, 0.62)');
  g.addColorStop(0.58, 'rgba(255, 255, 255, 0.16)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ConduitEntry {
  spec: SynapticNodeSpec;
  mesh: THREE.Mesh;
  uniforms: {
    uStart: { value: THREE.Vector3 };
    uControl: { value: THREE.Vector3 };
    uEnd: { value: THREE.Vector3 };
    uRadius: { value: number };
    uTime: { value: number };
    uPhase: { value: number };
    uSpeed: { value: number };
    uActivity: { value: number };
    uHighlight: { value: number };
    uBurst: { value: number };
    uOpacity: { value: number };
    uReducedMotion: { value: number };
    uBaseColor: { value: THREE.Color };
    uPulseColor: { value: THREE.Color };
  };
  burstProgress: number; // -1 = idle, 0..1 = active wave
  highlightSmoothed: number;
}

interface NodeVisual {
  node: SpatialNode;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshPhysicalMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  haloSprite: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
  pulseBoost: number;
}

interface SparkSpec {
  conduitIdx: number;
  direction: 1 | -1;
  offset: number;
  speedMul: number;
  size: number;
}

export class SynapticNebulaNetwork {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Object3D[] = [];

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly nodeVisuals: NodeVisual[] = [];
  private readonly nodeById = new Map<string, NodeVisual>();
  private readonly conduits: ConduitEntry[] = [];
  private readonly crossWisps: Array<{
    mesh: THREE.Mesh;
    uniforms: ConduitEntry['uniforms'];
  }> = [];

  // Instanced bioluminescent signal sparks gliding along the Bézier conduits (1 draw call!)
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly sparks: SparkSpec[] = [];
  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpAccent = new THREE.Color('#22D3EE');
  private readonly tmpRose = new THREE.Color('#D29273');
  private readonly tmpColor = new THREE.Color();

  // Fallback anchors when custom GLB lacks explicit sockets
  private readonly fallbackAnchors: THREE.Vector3[] = [
    new THREE.Vector3(0, 4.18, -0.04),
    new THREE.Vector3(-0.42, 3.26, -0.02),
    new THREE.Vector3(0.42, 3.26, -0.02),
    new THREE.Vector3(0, 3.06, 0.22),
    new THREE.Vector3(0, 3.16, -0.22),
    new THREE.Vector3(0, 2.70, -0.22),
    new THREE.Vector3(-0.33, 2.18, -0.06),
    new THREE.Vector3(0.33, 2.18, -0.06),
  ];

  private hoveredId: string | null = null;
  private selectedId: string | null = null;
  private smoothedActivity = 0;

  constructor(isSoftwareGl: boolean) {
    const sharedTubeGeo = createBezierUnitTubeGeometry(isSoftwareGl ? 18 : 30, isSoftwareGl ? 5 : 6);
    const sharedCoreGeo = new THREE.IcosahedronGeometry(1, 1);
    const sharedRingGeo = new THREE.TorusGeometry(1.75, 0.075, 8, 36);
    const sharedHitGeo = new THREE.SphereGeometry(0.68, 12, 10);
    const sharedHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const haloTex = createSoftHaloTexture();

    this.disposables.push(sharedTubeGeo, sharedCoreGeo, sharedRingGeo, sharedHitGeo, sharedHitMat, haloTex);

    // 1. Build 12 interactive Synaptic Nebula Nodes & their live GPU Bézier Conduits to EON
    NODE_SPECS.forEach((spec, idx) => {
      const n = spec.node;
      const basePos = new THREE.Vector3(n.position[0], n.position[1], n.position[2]);
      const nodeColor = new THREE.Color(n.colorHex);

      const nodeGroup = new THREE.Group();
      nodeGroup.position.copy(basePos);
      this.group.add(nodeGroup);

      // Glossy crystalline core
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: nodeColor,
        emissive: nodeColor,
        emissiveIntensity: 0.72,
        roughness: 0.16,
        metalness: 0.28,
        clearcoat: 1.0,
      });
      const coreMesh = new THREE.Mesh(sharedCoreGeo, coreMat);
      coreMesh.scale.setScalar(n.radius * 0.64);
      nodeGroup.add(coreMesh);

      // Fine orbital telemetry ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: nodeColor,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(sharedRingGeo, ringMat);
      ringMesh.scale.setScalar(n.radius * 0.85);
      ringMesh.rotation.set(0.6 + idx * 0.35, idx * 0.5, 0);
      nodeGroup.add(ringMesh);

      // Nebula bloom halo sprite
      const haloMat = new THREE.SpriteMaterial({
        map: haloTex,
        color: nodeColor,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.setScalar(n.radius * 5.6);
      nodeGroup.add(haloSprite);

      // Generous invisible raycast hit sphere for easy clicking & hovering
      const hitMesh = new THREE.Mesh(sharedHitGeo, sharedHitMat);
      hitMesh.userData = { synapticNodeId: n.id };
      nodeGroup.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      this.disposables.push(coreMat, ringMat, haloMat);

      const visual: NodeVisual = {
        node: n,
        group: nodeGroup,
        coreMesh,
        coreMat,
        ringMesh,
        ringMat,
        haloSprite,
        haloMat,
        hitMesh,
        basePos,
        phase: spec.phase * Math.PI * 2,
        pulseBoost: 0,
      };
      this.nodeVisuals.push(visual);
      this.nodeById.set(n.id, visual);

      // GPU-extruded curved 3D Bézier fiber conduit linking EON anchor -> Nebula node
      const startAnchor = this.fallbackAnchors[spec.anchorIndex % this.fallbackAnchors.length].clone();
      const ctrl = startAnchor
        .clone()
        .lerp(basePos, 0.5)
        .add(new THREE.Vector3(spec.arcSpread, spec.arcLift, 0.65));

      const uniforms = {
        uStart: { value: startAnchor },
        uControl: { value: ctrl },
        uEnd: { value: basePos.clone() },
        uRadius: { value: 0.056 },
        uTime: { value: 0 },
        uPhase: { value: spec.phase },
        uSpeed: { value: spec.pulseSpeed },
        uActivity: { value: 0 },
        uHighlight: { value: 0 },
        uBurst: { value: -1 },
        uOpacity: { value: 1 },
        uReducedMotion: { value: 0 },
        uBaseColor: { value: nodeColor.clone().multiplyScalar(0.75) },
        uPulseColor: { value: nodeColor.clone().lerp(new THREE.Color('#FFFFFF'), 0.4) },
      };

      const conduitMat = new THREE.ShaderMaterial({
        vertexShader: CONDUIT_VERTEX_SHADER,
        fragmentShader: CONDUIT_FRAGMENT_SHADER,
        uniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.disposables.push(conduitMat);

      const conduitMesh = new THREE.Mesh(sharedTubeGeo, conduitMat);
      conduitMesh.frustumCulled = false;
      this.group.add(conduitMesh);

      this.conduits.push({
        spec,
        mesh: conduitMesh,
        uniforms,
        burstProgress: -1,
        highlightSmoothed: 0,
      });
    });

    // 2. Soft Volumetric Nebula Aurora Wisps connecting distant nebula nodes (zero 1px sketch lines!)
    const seenPairs = new Set<string>();
    let wispIdx = 0;
    for (const v of this.nodeVisuals) {
      for (const targetId of v.node.connections) {
        const key = [v.node.id, targetId].sort().join('::');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);

        const target = this.nodeById.get(targetId);
        if (!target) continue;

        const mid = v.basePos.clone().lerp(target.basePos, 0.5);
        mid.y += 0.68;
        mid.z -= 0.55;
        const blendedCol = new THREE.Color(v.node.colorHex).lerp(new THREE.Color(target.node.colorHex), 0.5);

        const wispUniforms: ConduitEntry['uniforms'] = {
          uStart: { value: v.basePos.clone() },
          uControl: { value: mid },
          uEnd: { value: target.basePos.clone() },
          uRadius: { value: 0.088 },
          uTime: { value: 0 },
          uPhase: { value: (wispIdx * 0.21) % 1 },
          uSpeed: { value: 0.16 },
          uActivity: { value: 0 },
          uHighlight: { value: 0 },
          uBurst: { value: -1 },
          uOpacity: { value: 0.34 },
          uReducedMotion: { value: 0 },
          uBaseColor: { value: blendedCol.clone().multiplyScalar(0.58) },
          uPulseColor: { value: blendedCol.clone().lerp(new THREE.Color('#E0F2FE'), 0.35) },
        };

        const wispMat = new THREE.ShaderMaterial({
          vertexShader: CONDUIT_VERTEX_SHADER,
          fragmentShader: CONDUIT_FRAGMENT_SHADER,
          uniforms: wispUniforms,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        this.disposables.push(wispMat);
        const wispMesh = new THREE.Mesh(sharedTubeGeo, wispMat);
        wispMesh.frustumCulled = false;
        this.group.add(wispMesh);
        this.crossWisps.push({ mesh: wispMesh, uniforms: wispUniforms });
        wispIdx++;
      }
    }

    // 3. Instanced Bioluminescent Data-Packet Sparks gliding smoothly along the conduits (1 draw call)
    const sparksPerConduit = isSoftwareGl ? 1 : 3;
    const totalSparks = this.conduits.length * sparksPerConduit;
    const sparkGeo = new THREE.SphereGeometry(0.042, 8, 6);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(sparkGeo, this.sparkMat);

    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, this.sparkMat, totalSparks);
    this.sparkMesh.frustumCulled = false;

    for (let c = 0; c < this.conduits.length; c++) {
      const baseCol = new THREE.Color(this.conduits[c].spec.node.colorHex);
      for (let s = 0; s < sparksPerConduit; s++) {
        const idx = c * sparksPerConduit + s;
        const direction: 1 | -1 = s % 2 === 0 ? -1 : 1; // -1 streams Nebula -> EON, +1 EON -> Nebula
        this.sparks.push({
          conduitIdx: c,
          direction,
          offset: (c * 0.17 + s / sparksPerConduit) % 1,
          speedMul: 0.72 + s * 0.28,
          size: s === 0 ? 1.05 : 0.72,
        });
        this.sparkMesh.setColorAt(idx, baseCol.clone().lerp(new THREE.Color('#FFFFFF'), 0.42));
      }
    }
    if (this.sparkMesh.instanceColor) {
      this.sparkMesh.instanceColor.needsUpdate = true;
    }
    this.group.add(this.sparkMesh);
  }

  public setHoveredNode(id: string | null): void {
    this.hoveredId = id;
  }

  public setSelectedNode(id: string | null): void {
    this.selectedId = id;
  }

  public getNodeById(id: string | null): SpatialNode | null {
    if (!id) return null;
    return this.nodeById.get(id)?.node ?? null;
  }

  /**
   * Fires a bright synaptic burst pulse from the selected Nebula Node straight into EON's core!
   */
  public triggerNodePulse(id: string): void {
    const visual = this.nodeById.get(id);
    if (visual) {
      visual.pulseBoost = 1.0;
    }
    for (const c of this.conduits) {
      if (c.spec.node.id === id) {
        c.burstProgress = 0.001;
      }
    }
  }

  public update(
    dt: number,
    elapsed: number,
    anchors: THREE.Vector3[],
    anchorCount: number,
    avatarState: AvatarBehaviorState,
    audioEnergy: number,
    accentHex: string,
    reducedMotion: boolean,
    opacityMul: number
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.18 : 1.0;

    // Live data-processing intensity responds smoothly to EON's cognitive & voice state
    const stateBoost =
      avatarState === 'speaking'
        ? 0.92
        : avatarState === 'thinking'
          ? 0.85
          : avatarState === 'listening'
            ? 0.62
            : avatarState === 'high_energy'
              ? 1.0
              : 0.16;
    const targetActivity = Math.min(1, stateBoost * 0.72 + audioEnergy * 0.75);
    this.smoothedActivity += (targetActivity - this.smoothedActivity) * Math.min(1, safeDt * 5.5);

    this.tmpAccent.set(accentHex || '#22D3EE');
    const visOp = THREE.MathUtils.clamp(opacityMul, 0, 1);
    this.group.visible = visOp > 0.02;
    if (!this.group.visible) return;

    // 1. Update each Synaptic Nebula Node (gentle organic drift + rhythmic breathing + hover/select flare)
    for (let i = 0; i < this.nodeVisuals.length; i++) {
      const v = this.nodeVisuals[i];
      const isHovered = this.hoveredId === v.node.id;
      const isSelected = this.selectedId === v.node.id;
      const focusFactor = isSelected ? 1.0 : isHovered ? 0.78 : 0.0;

      if (v.pulseBoost > 0) {
        v.pulseBoost = Math.max(0, v.pulseBoost - safeDt * 1.4);
      }

      const driftY = Math.sin(elapsed * 0.62 + v.phase) * 0.16 * motion;
      const driftX = Math.cos(elapsed * 0.44 + v.phase * 1.3) * 0.11 * motion;
      v.group.position.set(v.basePos.x + driftX, v.basePos.y + driftY, v.basePos.z);

      // Rhythmic live data-processing node beat
      const rhythm =
        (Math.sin(elapsed * (1.85 + this.smoothedActivity * 2.2) + v.phase) * 0.5 + 0.5) *
        (0.28 + this.smoothedActivity * 0.55);

      v.coreMesh.rotation.y += safeDt * (0.45 + focusFactor * 1.4 + this.smoothedActivity * 0.8) * motion;
      v.coreMesh.rotation.x += safeDt * 0.28 * motion;
      const coreScale = v.node.radius * (0.62 + rhythm * 0.16 + focusFactor * 0.28 + v.pulseBoost * 0.35);
      v.coreMesh.scale.setScalar(coreScale);
      v.coreMat.emissiveIntensity = (0.55 + rhythm * 0.65 + focusFactor * 0.75 + v.pulseBoost * 1.1) * visOp;

      v.ringMesh.rotation.z += safeDt * (0.65 + focusFactor * 1.6) * motion;
      v.ringMesh.scale.setScalar(v.node.radius * (0.88 + focusFactor * 0.38 + v.pulseBoost * 0.55));
      v.ringMat.opacity = (0.32 + rhythm * 0.24 + focusFactor * 0.44 + v.pulseBoost * 0.35) * visOp;

      const haloScale = v.node.radius * (5.2 + rhythm * 1.6 + focusFactor * 2.4 + v.pulseBoost * 3.6);
      v.haloSprite.scale.setScalar(haloScale);
      v.haloMat.opacity = (0.42 + rhythm * 0.25 + focusFactor * 0.34 + v.pulseBoost * 0.32) * visOp;
    }

    // 2. Update GPU Bézier Fiber Conduits anchored live onto EON's 3D body sockets
    for (let i = 0; i < this.conduits.length; i++) {
      const c = this.conduits[i];
      const v = this.nodeVisuals[i];
      const isActive = this.hoveredId === v.node.id || this.selectedId === v.node.id;

      c.highlightSmoothed += ((isActive ? 1 : 0) - c.highlightSmoothed) * Math.min(1, safeDt * 8);

      if (c.burstProgress >= 0) {
        c.burstProgress += safeDt * 1.25;
        if (c.burstProgress >= 1) {
          c.burstProgress = -1;
        }
      }

      const anchor =
        anchorCount > 0
          ? anchors[c.spec.anchorIndex % anchorCount]
          : this.fallbackAnchors[c.spec.anchorIndex % this.fallbackAnchors.length];

      c.uniforms.uStart.value.copy(anchor);
      c.uniforms.uEnd.value.copy(v.group.position);

      // Compute arched control point halfway between EON's live anchor and the nebula node
      this.tmpMid.copy(anchor).lerp(v.group.position, 0.5);
      this.tmpMid.x += c.spec.arcSpread;
      this.tmpMid.y += c.spec.arcLift;
      this.tmpMid.z += 0.65;
      c.uniforms.uControl.value.copy(this.tmpMid);

      c.uniforms.uTime.value = elapsed;
      c.uniforms.uSpeed.value = c.spec.pulseSpeed * (0.72 + this.smoothedActivity * 1.25);
      c.uniforms.uActivity.value = this.smoothedActivity;
      c.uniforms.uHighlight.value = c.highlightSmoothed;
      c.uniforms.uBurst.value = c.burstProgress;
      c.uniforms.uRadius.value = 0.052 + c.highlightSmoothed * 0.024 + (c.burstProgress > 0 ? 0.02 : 0);
      c.uniforms.uOpacity.value = visOp;
      c.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;

      // Gently tint pulse color with active room/universe accent while keeping node identity
      this.tmpColor.set(v.node.colorHex).lerp(this.tmpAccent, 0.24).lerp(this.tmpRose, 0.1);
      c.uniforms.uPulseColor.value.copy(this.tmpColor);
    }

    // 3. Soft rhythmic modulation on volumetric inter-nebula aurora wisps
    for (let i = 0; i < this.crossWisps.length; i++) {
      const w = this.crossWisps[i];
      w.uniforms.uTime.value = elapsed;
      w.uniforms.uActivity.value = this.smoothedActivity;
      w.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
      w.uniforms.uOpacity.value = (0.28 + this.smoothedActivity * 0.18) * visOp;
    }

    // 4. Advance Instanced Bioluminescent Signal Sparks along the live Bézier paths (zero GC!)
    this.sparkMat.opacity = (0.68 + this.smoothedActivity * 0.25) * visOp;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      const c = this.conduits[s.conduitIdx];
      const speed = c.spec.pulseSpeed * s.speedMul * (0.65 + this.smoothedActivity * 1.25) * motion;
      let t = (elapsed * speed + s.offset) % 1;
      if (s.direction < 0) t = 1 - t;

      const inv = 1 - t;
      const p0 = c.uniforms.uStart.value;
      const p1 = c.uniforms.uControl.value;
      const p2 = c.uniforms.uEnd.value;

      // Evaluate exact quadratic Bézier B(t) without allocating a single Vector3
      this.tmpPos.set(
        inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
        inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
        inv * inv * p0.z + 2 * inv * t * p1.z + t * t * p2.z
      );

      // Taper spark size smoothly near both ends
      const env = Math.sin(t * Math.PI);
      const scale = s.size * (0.45 + env * 0.85) * (1 + c.highlightSmoothed * 0.65 + this.smoothedActivity * 0.35);

      this.dummyObj.position.copy(this.tmpPos);
      this.dummyObj.scale.setScalar(scale);
      this.dummyObj.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
