import * as THREE from 'three';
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

interface GeometricNebulaEntry {
  node: SpatialNode;
  group: THREE.Group;
  spinGroup: THREE.Group;
  innerSpinGroup: THREE.Group | null;
  facetMat: THREE.MeshStandardMaterial;
  outerWireMat: THREE.LineBasicMaterial;
  innerWireMat: THREE.LineBasicMaterial | null;
  vertexPointsMat: THREE.PointsMaterial;
  targetRingsGroup: THREE.Group;
  targetRingMeshes: THREE.Mesh[];
  targetRingMats: THREE.MeshBasicMaterial[];
  pinHeadMats: THREE.MeshBasicMaterial[];
  pinStemMats: THREE.LineBasicMaterial[];
  hitSphere: THREE.Mesh;
  homePos: THREE.Vector3;
  isPrimaryFocal: boolean;
  spinSpeed: THREE.Vector3;
  phase: number;
}

export const COSMOS_CANOPY_NODES: SpatialNode[] = [
  {
    id: 'nebula-canopy-focal',
    label: 'PULSE FORMAT',
    cluster: 'Instant Text Polish',
    category: 'core',
    summary:
      'Fixes speed-typing capitalization, missing commas, and run-on sentences without changing, adding, or removing a single word.',
    statusNote:
      'One-tap cleanup for fast mobile typing — fixes commas, run-ons, and capitalization without changing words. Requires active AI connection.',
    dataType: 'factual',
    position: [3.75, 4.95, -4.15],
    radius: 1.82,
    colorHex: '#E040A0',
    connections: ['nebula-canopy-left', 'nebula-canopy-right', 'nebula-canopy-upper-center', 'ambient-core'],
    metrics: [
      { label: 'Word Integrity', value: '100% Preserved' },
      { label: 'Speed Fixes', value: 'Caps · Commas · Breaks' },
    ],
    actionLabel: 'Launch Pulse Format',
    actionTarget: 'pulse_format',
  },
  {
    id: 'nebula-canopy-left',
    label: 'VOCAL FLOW',
    cluster: 'Adaptive Live Voice',
    category: 'neural',
    summary:
      'Hands-free live voice dialogue with real-time audio reactivity, dictation, and instant spoken commands across EON.',
    dataType: 'factual',
    position: [-5.15, 3.55, -3.65],
    radius: 1.15,
    colorHex: '#22D3EE',
    connections: ['nebula-canopy-focal', 'nebula-canopy-upper-center', 'ambient-core'],
    metrics: [
      { label: 'Channel', value: 'Live Duplex Voice' },
      { label: 'Wake Cue', value: '"EON"' },
    ],
    actionLabel: 'Start Vocal Flow',
    actionTarget: 'voice',
  },
  {
    id: 'nebula-canopy-right',
    label: 'NEURAL PLANNER',
    cluster: 'Schedule & Routines',
    category: 'architecture',
    summary:
      'Smart daily schedule, checklist tasks, Google Sheets task logging, and automated routines synchronized in one deck.',
    dataType: 'factual',
    position: [5.35, 2.85, -2.95],
    radius: 1.08,
    colorHex: '#A855F7',
    connections: ['nebula-canopy-focal', 'ambient-core', 'nebula-canopy-upper-center'],
    metrics: [
      { label: 'Workspace', value: 'Sheets · Tasks · Cal' },
      { label: 'Automation', value: 'One-Tap Routines' },
    ],
    actionLabel: 'Open Neural Planner',
    actionTarget: 'sheets',
  },
  {
    id: 'nebula-canopy-upper-center',
    label: 'LIVE RADAR',
    cluster: 'Search & Deep Reasoning',
    category: 'cosmos',
    summary:
      'Real-time web search, local Google Maps discovery, and structured deep reasoning grounded in live sources.',
    dataType: 'factual',
    position: [-0.55, 6.25, -5.25],
    radius: 1.16,
    colorHex: '#38BDF8',
    connections: ['nebula-canopy-focal', 'nebula-canopy-left', 'nebula-canopy-right'],
    metrics: [
      { label: 'Grounding', value: 'Live Web & Maps' },
      { label: 'Output', value: 'Cited Intelligence' },
    ],
    actionLabel: 'Open Live Radar',
    actionTarget: 'radar',
  },
];

// ============================================================================
// SHADERS: Base Layer (Holographic 3D Earth + Atmosphere), Spatial Orbs, Bridges,
// and Outer Layer (Crisp Twinkling Milky Way Galaxy Starfield)
// ============================================================================

const EARTH_SURFACE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = normalize(position);
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const EARTH_SURFACE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uContinentMap;
  uniform float uTime;
  uniform float uEnergy;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Sample procedural Google-Earth-style continent & coastline map (R = land fill, G = crisp coastline, B = micro city nodes)
    vec4 earthTex = texture2D(uContinentMap, vUv);
    float landMask = earthTex.r;
    float coastGlow = earthTex.g;
    float cityGlow = earthTex.b;

    // Crisp spherical latitude/longitude holographic graticule lines (15 deg minor, 30 deg major)
    float latDeg = asin(clamp(vLocalPos.y, -1.0, 1.0)) * 57.2957795;
    float lonDeg = atan(vLocalPos.z, vLocalPos.x) * 57.2957795;

    float latMinor = 1.0 - smoothstep(0.0, 0.36, abs(fract(latDeg / 15.0 + 0.5) - 0.5) * 15.0);
    float lonMinor = 1.0 - smoothstep(0.0, 0.36, abs(fract(lonDeg / 15.0 + 0.5) - 0.5) * 15.0);
    float latMajor = 1.0 - smoothstep(0.0, 0.42, abs(fract(latDeg / 30.0 + 0.5) - 0.5) * 30.0);
    float lonMajor = 1.0 - smoothstep(0.0, 0.42, abs(fract(lonDeg / 30.0 + 0.5) - 0.5) * 30.0);

    float poleFade = smoothstep(0.992, 0.91, abs(vLocalPos.y));
    float gridMinor = max(latMinor, lonMinor * poleFade) * 0.48;
    float gridMajor = max(latMajor, lonMajor * poleFade) * 0.85;
    float gridTotal = max(gridMinor, gridMajor);

    // Atmospheric Fresnel horizon rim
    float fresnel = pow(1.0 - ndotv, 2.7);
    float horizonPeak = pow(1.0 - ndotv, 5.0);

    // Subtle orbital holographic scan sweep
    float scanBand = exp(-pow(fract(vUv.y * 3.0 - uTime * 0.045) - 0.5, 2.0) * 65.0) * 0.14;

    // Sleek holographic Google Earth color palette: deep obsidian-cobalt ocean, luminous cyan continents & violet rim
    vec3 oceanCol = vec3(0.025, 0.07, 0.165);
    vec3 landFillCol = vec3(0.07, 0.34, 0.56);
    vec3 coastCol = vec3(0.16, 0.86, 0.98);
    vec3 rimCol = mix(vec3(0.14, 0.83, 0.95), vec3(0.76, 0.32, 0.96), 0.34);
    vec3 gridCol = mix(vec3(0.15, 0.78, 0.96), vec3(0.66, 0.36, 0.96), 0.28);
    vec3 cityCol = vec3(0.96, 0.56, 0.92);

    vec3 col = mix(oceanCol, landFillCol, landMask * 0.62);
    col += coastCol * coastGlow * (0.85 + uEnergy * 0.25);
    col += cityCol * cityGlow * (0.65 + 0.35 * sin(uTime * 1.9 + vUv.x * 40.0));
    col += gridCol * gridTotal * (0.52 + fresnel * 0.45);
    col += rimCol * (fresnel * 0.85 + horizonPeak * 1.25) * (1.0 + uEnergy * 0.22);
    col += vec3(0.18, 0.82, 0.96) * scanBand;

    // Semi-transparent low-opacity holographic surface (stronger along horizon & coastlines)
    float alpha = (0.16 + landMask * 0.14 + coastGlow * 0.32 + gridTotal * 0.22 + fresnel * 0.44 + horizonPeak * 0.26) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
  }
`;

const EARTH_ATMO_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const EARTH_ATMO_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uOpacity;
  uniform float uEnergy;

  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float rim = clamp(1.0 - abs(dot(N, V)), 0.0, 1.0);
    float outerGlow = pow(rim, 3.6);
    float crispEdge = pow(rim, 7.2);

    vec3 col = mix(vec3(0.13, 0.83, 0.95), vec3(0.84, 0.29, 0.94), 0.32);
    col = col * (outerGlow * 0.85 + crispEdge * 1.1) * (1.0 + uEnergy * 0.24);
    float alpha = (outerGlow * 0.44 + crispEdge * 0.42) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

const MILKY_WAY_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vStarSize;

  void main() {
    vColor = aColor;
    vStarSize = aSize;
    float twinkle = 0.72 + 0.28 * sin(uTime * (1.1 + fract(aPhase * 7.3) * 1.8) + aPhase * 6.28318);
    vTwinkle = twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float distScale = 230.0 / max(10.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio, 1.15, 7.5);
  }
`;

const MILKY_WAY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uOpacity;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vStarSize;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p);
    if (r > 0.5) discard;

    // Razor-sharp pinpoint stellar core + delicate diffraction cross on brighter stars
    float core = exp(-r * r * 34.0);
    float halo = exp(-r * r * 11.0) * 0.34;
    float spikeH = exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 9.0);
    float spikeV = exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 9.0);
    float spikes = (spikeH + spikeV) * smoothstep(0.82, 1.45, vStarSize) * 0.32;

    float intensity = (core + halo + spikes) * vTwinkle;
    vec3 col = vColor * (0.95 + core * 0.75);
    gl_FragColor = vec4(col, clamp(intensity * uOpacity, 0.0, 1.0));
  }
`;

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
    float softCore = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 2.3);

    float t = vUv.x;
    float endFade = smoothstep(0.0, 0.16, t) * smoothstep(1.0, 0.84, t);

    float p1 = fract(uTime * 0.24 + uPhase);
    float d1 = min(abs(t - p1), 1.0 - abs(t - p1));
    float waveA = exp(-pow(d1 * 7.5, 2.0));

    float p2 = fract(1.0 - (uTime * 0.17 + uPhase * 1.6));
    float d2 = min(abs(t - p2), 1.0 - abs(t - p2));
    float waveB = exp(-pow(d2 * 9.0, 2.0)) * 0.72;

    float pulse = waveA + waveB;
    vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.15, 0.85, t));
    vec3 col = baseCol * (0.72 + pulse * (0.85 + uEnergy * 0.45)) + vec3(0.45, 0.65, 0.82) * pulse * 0.35;

    float alpha = (0.09 + pulse * (0.34 + uEnergy * 0.18)) * softCore * endFade * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

// ============================================================================
// PROCEDURAL TEXTURE & GEOMETRY HELPERS (100% Zero-404 Procedural Assets)
// ============================================================================

/**
 * Generates an equirectangular holographic Google Earth continent silhouette map:
 * - Red channel: crisp stylized continent landmass fill
 * - Green channel: bright coastline edge contour
 * - Blue channel: subtle orbital city-cluster micro-nodes
 */
function createHolographicEarthTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    // Helper: map (lon in [-180..180], lat in [-90..90]) -> equirectangular canvas (x, y)
    const toPx = (lon: number, lat: number): [number, number] => [
      ((lon + 180) / 360) * width,
      ((90 - lat) / 180) * height,
    ];

    // Stylized recognizable world continent polygons (lon, lat)
    const continents: Array<Array<[number, number]>> = [
      // North America
      [
        [-166, 65], [-145, 70], [-124, 69], [-102, 71], [-83, 66], [-62, 58],
        [-54, 48], [-68, 43], [-76, 35], [-81, 25], [-88, 21], [-97, 25],
        [-105, 19], [-115, 29], [-124, 40], [-132, 54], [-152, 60],
      ],
      // Greenland
      [
        [-52, 60], [-42, 65], [-22, 72], [-18, 81], [-45, 83], [-62, 76], [-56, 67],
      ],
      // South America
      [
        [-80, 9], [-66, 11], [-50, 2], [-35, -6], [-39, -18], [-48, -28],
        [-57, -38], [-67, -54], [-74, -50], [-72, -32], [-76, -15], [-81, -4],
      ],
      // Europe + Scandinavia
      [
        [-9, 37], [3, 42], [12, 45], [22, 40], [32, 46], [42, 54], [52, 66],
        [30, 70], [18, 69], [6, 61], [9, 55], [2, 51], [-5, 48], [-9, 43],
      ],
      // Africa
      [
        [-16, 15], [-6, 35], [10, 37], [25, 32], [33, 31], [43, 12], [51, 11],
        [41, -4], [39, -16], [33, -27], [20, -35], [14, -22], [9, -4], [5, 5], [-8, 5],
      ],
      // Asia + India + SE Asia
      [
        [34, 42], [52, 50], [64, 66], [90, 74], [126, 72], [164, 66], [172, 60],
        [148, 56], [136, 44], [128, 36], [121, 24], [108, 16], [104, 2], [98, 16],
        [88, 22], [78, 8], [68, 24], [58, 26], [44, 15], [35, 31],
      ],
      // Japan / Maritime Islands
      [
        [130, 31], [139, 35], [144, 43], [140, 42], [135, 34],
      ],
      // Indonesia / Maritime Continent
      [
        [96, 4], [106, -6], [116, -8], [126, -6], [124, 1], [114, 4], [104, 0],
      ],
      // Australia
      [
        [114, -22], [129, -14], [142, -12], [153, -26], [149, -37], [137, -36],
        [124, -34], [114, -33],
      ],
      // Antarctica rim
      [
        [-180, -72], [-120, -74], [-60, -65], [0, -70], [70, -68], [140, -67], [180, -72],
        [180, -89], [-180, -89],
      ],
    ];

    const drawContinentPath = (pts: Array<[number, number]>) => {
      ctx.beginPath();
      pts.forEach(([lon, lat], i) => {
        const [x, y] = toPx(lon, lat);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    };

    // Pass 1: Red channel landmass fill
    ctx.fillStyle = 'rgb(215, 0, 0)';
    for (const poly of continents) {
      drawContinentPath(poly);
      ctx.fill();
    }

    // Pass 2: Crisp glowing coastline contour in Green channel (additive composite)
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgb(0, 120, 0)';
    ctx.lineWidth = 6.5;
    for (const poly of continents) {
      drawContinentPath(poly);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgb(0, 230, 0)';
    ctx.lineWidth = 2.0;
    for (const poly of continents) {
      drawContinentPath(poly);
      ctx.stroke();
    }

    // Pass 3: Subtle orbital metropolitan data nodes in Blue channel
    const cityCoords: Array<[number, number]> = [
      [-74, 40.7], [-118, 34], [-87, 41.8], [-99, 19.4], [-46, -23.5], [-58, -34.6],
      [0, 51.5], [2.3, 48.8], [13.4, 52.5], [37.6, 55.7], [31.2, 30], [55.3, 25.2],
      [72.8, 19], [77.2, 28.6], [103.8, 1.3], [116.4, 39.9], [121.5, 31.2], [139.7, 35.7],
      [127, 37.5], [151.2, -33.8], [18.4, -33.9], [3.4, 6.5],
    ];
    for (const [lon, lat] of cityCoords) {
      const [x, y] = toPx(lon, lat);
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, 7.5);
      g.addColorStop(0, 'rgba(0, 0, 255, 0.95)');
      g.addColorStop(0.5, 'rgba(0, 0, 200, 0.38)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 8, y - 8, 16, 16);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a crisp 3D spherical latitude/longitude graticule wireframe hovering just above Earth's surface.
 */
function createEarthGraticuleGeometry(radius: number, isSoftwareGl: boolean): THREE.BufferGeometry {
  const positions: number[] = [];
  const segsLon = isSoftwareGl ? 60 : 96;
  const segsLat = isSoftwareGl ? 40 : 64;

  // Latitude parallels every 15 deg from -60 to +75
  for (let latDeg = -60; latDeg <= 75; latDeg += 15) {
    const phi = THREE.MathUtils.degToRad(90 - latDeg);
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let i = 0; i < segsLon; i++) {
      const t0 = (i / segsLon) * Math.PI * 2;
      const t1 = ((i + 1) / segsLon) * Math.PI * 2;
      positions.push(
        radius * sinPhi * Math.cos(t0),
        radius * cosPhi,
        radius * sinPhi * Math.sin(t0),
        radius * sinPhi * Math.cos(t1),
        radius * cosPhi,
        radius * sinPhi * Math.sin(t1)
      );
    }
  }

  // Longitude meridians every 20 deg
  for (let lonDeg = 0; lonDeg < 360; lonDeg += 20) {
    const theta = THREE.MathUtils.degToRad(lonDeg);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    for (let i = 0; i < segsLat; i++) {
      const p0 = THREE.MathUtils.degToRad(8 + (i / segsLat) * 164);
      const p1 = THREE.MathUtils.degToRad(8 + ((i + 1) / segsLat) * 164);
      positions.push(
        radius * Math.sin(p0) * cosT,
        radius * Math.cos(p0),
        radius * Math.sin(p0) * sinT,
        radius * Math.sin(p1) * cosT,
        radius * Math.cos(p1),
        radius * Math.sin(p1) * sinT
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Creates an organic yet razor-crisp triangulated polyhedral BufferGeometry for a 3D Geometric Nebula.
 * Returns faceted non-indexed triangle geometry (solid 3D geometric projection, zero blurry smoke),
 * crisp triangulated wireframe LineSegments geometry, and deduplicated vertex positions for glowing nodes.
 */
function createGeometricNebulaTopology(
  radius: number,
  detail: number,
  seed: number,
  aspect: [number, number, number]
): {
  facetedGeo: THREE.BufferGeometry;
  wireGeo: THREE.WireframeGeometry;
  vertexPositions: Float32Array;
} {
  const baseGeo = new THREE.IcosahedronGeometry(radius, detail);
  const posAttr = baseGeo.getAttribute('position') as THREE.BufferAttribute;

  const uniqueKeys = new Set<string>();
  const uniqueVerts: number[] = [];

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const len = Math.max(0.0001, Math.hypot(vx, vy, vz));
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;

    // Sculpted faceted crystalline nebula lobes using harmonic spherical waves
    const harmonicA = Math.sin(nx * 3.1 + seed) * Math.cos(ny * 2.7 - seed * 0.7);
    const harmonicB = Math.sin((ny + nz) * 4.2 + seed * 1.4) * 0.55;
    const harmonicC = Math.cos((nx - nz) * 5.1 + seed * 2.1) * 0.28;
    const disp = 1.0 + (harmonicA * 0.24 + harmonicB * 0.16 + harmonicC * 0.11);

    const sx = vx * disp * aspect[0];
    const sy = vy * disp * aspect[1];
    const sz = vz * disp * aspect[2];
    posAttr.setXYZ(i, sx, sy, sz);

    const key = `${Math.round(sx * 100)}_${Math.round(sy * 100)}_${Math.round(sz * 100)}`;
    if (!uniqueKeys.has(key)) {
      uniqueKeys.add(key);
      uniqueVerts.push(sx, sy, sz);
    }
  }

  posAttr.needsUpdate = true;
  baseGeo.computeVertexNormals();
  const wireGeo = new THREE.WireframeGeometry(baseGeo);

  return {
    facetedGeo: baseGeo,
    wireGeo,
    vertexPositions: new Float32Array(uniqueVerts),
  };
}

function createCrispNodeSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    // Sharp diamond crystal core
    ctx.fillStyle = 'rgba(255, 255, 255, 1)';
    ctx.beginPath();
    ctx.moveTo(32, 18);
    ctx.lineTo(46, 32);
    ctx.lineTo(32, 46);
    ctx.lineTo(18, 32);
    ctx.closePath();
    ctx.fill();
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

function createPlinthReticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;

    const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 248);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
    grad.addColorStop(0.38, 'rgba(168, 85, 247, 0.14)');
    grad.addColorStop(0.75, 'rgba(12, 16, 32, 0.05)');
    grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const rings = [58, 108, 162, 214, 244];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx % 2 === 0 ? 'rgba(34, 211, 238, 0.42)' : 'rgba(217, 70, 239, 0.30)';
      ctx.lineWidth = idx === 0 || idx === 3 ? 1.8 : 1;
      if (idx === 2) ctx.setLineDash([6, 8]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const inner = i % 3 === 0 ? 196 : 204;
      const outer = 218;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(34, 211, 238, 0.48)' : 'rgba(217, 70, 239, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a crisp segmented target HUD ring texture for the interactive geometric nebulas.
 */
function createTargetReticleTexture(isPrimaryFocal: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const c = size / 2;

    // 4 precision HUD target brackets around the perimeter
    const segments = isPrimaryFocal ? 4 : 3;
    const arcSpan = isPrimaryFocal ? Math.PI * 0.34 : Math.PI * 0.42;
    for (let i = 0; i < segments; i++) {
      const start = (i / segments) * Math.PI * 2 + 0.14;
      ctx.beginPath();
      ctx.arc(c, c, 108, start, start + arcSpan);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.95)' : 'rgba(224, 64, 160, 0.95)';
      ctx.lineWidth = isPrimaryFocal ? 4.5 : 3.2;
      ctx.stroke();
    }

    // Inner precision dashed ring
    ctx.beginPath();
    ctx.arc(c, c, 84, 0, Math.PI * 2);
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Cardinal tick markers
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const major = i % 3 === 0;
      const r0 = major ? 92 : 99;
      const r1 = major ? 120 : 112;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
      ctx.strokeStyle = major ? 'rgba(255, 255, 255, 0.92)' : 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = major ? 2.4 : 1.2;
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
  private canopyEntries = new Map<string, GeometricNebulaEntry>();
  private canopyGroup = new THREE.Group();
  private canopyLinkLines: Array<{ line: THREE.Line; mat: THREE.LineBasicMaterial; phase: number }> = [];
  private plasmaBridges: PlasmaBridgeEntry[] = [];
  private disposables: Array<{ dispose: () => void }> = [];

  // Layer 1: Base Layer (Holographic 3D Earth Globe)
  private earthGroup = new THREE.Group();
  private earthSurfaceUniforms: {
    uContinentMap: { value: THREE.Texture };
    uTime: { value: number };
    uEnergy: { value: number };
    uOpacity: { value: number };
  };
  private earthAtmoUniforms: {
    uOpacity: { value: number };
    uEnergy: { value: number };
  };
  private earthGraticuleMat: THREE.LineBasicMaterial;

  // Layer 4: Outer Layer (Deep Crisp Milky Way Galaxy Starfield)
  private milkyWayGroup = new THREE.Group();
  private milkyWayUniforms: {
    uTime: { value: number };
    uPixelRatio: { value: number };
    uOpacity: { value: number };
  };
  private galacticDustMat: THREE.PointsMaterial;

  // Compact central avatar plinth rings (keeping EON grounded over Earth's curved horizon)
  private emitterRingA: THREE.Mesh;
  private emitterRingB: THREE.Mesh;
  private centerHoloPad: THREE.Mesh;
  private plinthBevelRing: THREE.Mesh;

  private hoveredNodeId: string | null = null;
  private selectedNodeId: string | null = null;
  private tempVec = new THREE.Vector3();

  // Scroll/wheel-linked spatial parallax & orbital tilt state (zero-GC damped values)
  private targetScrollParallax = 0;
  private currentScrollParallax = 0;
  private targetOrbitalTilt = 0;
  private currentOrbitalTilt = 0;
  private scrollSpinImpulse = 0;
  private earthBaseY = -24.48;
  private earthBaseZ = -1.6;
  private earthBaseTiltZ = 0.16;

  constructor(isSoftwareGl: boolean) {
    // =========================================================================
    // LAYER 1 — BASE LAYER: Curved Upper Horizon of Semi-Transparent 3D Holographic Earth
    // =========================================================================
    const earthRadius = 24.5;
    this.earthGroup.position.set(0, -24.48, -1.6);
    this.earthGroup.rotation.z = 0.16; // Realistic axial tilt
    this.group.add(this.earthGroup);

    const earthTex = createHolographicEarthTexture();
    const earthGeo = new THREE.SphereGeometry(
      earthRadius,
      isSoftwareGl ? 48 : 72,
      isSoftwareGl ? 32 : 48
    );
    this.earthSurfaceUniforms = {
      uContinentMap: { value: earthTex },
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uOpacity: { value: 0.92 },
    };
    const earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_SURFACE_VERTEX_SHADER,
      fragmentShader: EARTH_SURFACE_FRAGMENT_SHADER,
      uniforms: this.earthSurfaceUniforms,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.renderOrder = -4;
    // Rotate initial longitude so rich Northern Hemisphere continents sweep gracefully across the horizon
    earthMesh.rotation.y = -1.15;
    this.earthGroup.add(earthMesh);

    // Atmospheric Fresnel rim glow shell hugging the curved horizon
    const atmoGeo = new THREE.SphereGeometry(
      earthRadius + 0.85,
      isSoftwareGl ? 40 : 64,
      isSoftwareGl ? 28 : 42
    );
    this.earthAtmoUniforms = {
      uOpacity: { value: 0.88 },
      uEnergy: { value: 0 },
    };
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_ATMO_VERTEX_SHADER,
      fragmentShader: EARTH_ATMO_FRAGMENT_SHADER,
      uniforms: this.earthAtmoUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    atmoMesh.renderOrder = -3;
    this.earthGroup.add(atmoMesh);

    // Crisp 3D Latitude/Longitude Graticule Wireframe orbiting just above Earth's surface
    const graticuleGeo = createEarthGraticuleGeometry(earthRadius + 0.14, isSoftwareGl);
    this.earthGraticuleMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const graticuleLines = new THREE.LineSegments(graticuleGeo, this.earthGraticuleMat);
    graticuleLines.renderOrder = -3;
    this.earthGroup.add(graticuleLines);

    this.disposables.push(
      earthTex,
      earthGeo,
      earthMat,
      atmoGeo,
      atmoMat,
      graticuleGeo,
      this.earthGraticuleMat
    );

    // Compact Polished Obsidian Sanctuary Plinth directly beneath EON's boots (replaces flat floor plane)
    const plinthGeo = new THREE.CylinderGeometry(1.88, 2.26, 0.16, 64);
    const plinthMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x06060b),
      roughness: 0.12,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: new THREE.Color(0x160926),
      emissiveIntensity: 0.24,
    });
    this.disposables.push(plinthGeo, plinthMat);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.08;
    plinth.receiveShadow = true;
    plinth.castShadow = !isSoftwareGl;
    this.group.add(plinth);

    const plinthTex = createPlinthReticleTexture();
    const holoPadGeo = new THREE.CircleGeometry(1.82, 64);
    const holoPadMat = new THREE.MeshBasicMaterial({
      map: plinthTex,
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.15),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const bevelGeo = new THREE.RingGeometry(1.84, 1.9, 64);
    const bevelMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd946ef).multiplyScalar(1.25),
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ringGeoA = new THREE.TorusGeometry(2.28, 0.013, 12, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee).multiplyScalar(1.3),
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ringGeoB = new THREE.TorusGeometry(3.25, 0.01, 12, 112);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xa855f7).multiplyScalar(1.2),
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.disposables.push(
      plinthTex,
      holoPadGeo,
      holoPadMat,
      bevelGeo,
      bevelMat,
      ringGeoA,
      ringMatA,
      ringGeoB,
      ringMatB
    );

    this.centerHoloPad = new THREE.Mesh(holoPadGeo, holoPadMat);
    this.centerHoloPad.rotation.x = -Math.PI / 2;
    this.centerHoloPad.position.y = 0.164;
    this.group.add(this.centerHoloPad);

    this.plinthBevelRing = new THREE.Mesh(bevelGeo, bevelMat);
    this.plinthBevelRing.rotation.x = -Math.PI / 2;
    this.plinthBevelRing.position.y = 0.166;
    this.group.add(this.plinthBevelRing);

    this.emitterRingA = new THREE.Mesh(ringGeoA, ringMatA);
    this.emitterRingA.rotation.x = Math.PI / 2;
    this.emitterRingA.position.y = 0.3;
    this.group.add(this.emitterRingA);

    this.emitterRingB = new THREE.Mesh(ringGeoB, ringMatB);
    this.emitterRingB.rotation.x = Math.PI / 2 + 0.06;
    this.emitterRingB.position.y = 0.64;
    this.group.add(this.emitterRingB);

    // =========================================================================
    // LAYER 2 — MID-LAYER: 4-Nebula Geometric Canopy (Triangulated Wireframe Topology,
    // Polygonal Facets, Luminous Vertex Nodes, Glowing UI Pins & Interactive Target Rings)
    // =========================================================================
    this.group.add(this.canopyGroup);

    const vertexSpriteTex = createCrispNodeSpriteTexture();
    const focalReticleTex = createTargetReticleTexture(true);
    const subReticleTex = createTargetReticleTexture(false);
    const pinHeadGeo = new THREE.OctahedronGeometry(0.085, 0);
    const pinHaloGeo = new THREE.RingGeometry(0.11, 0.135, 24);
    const hitGeo = new THREE.SphereGeometry(1, 14, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(
      vertexSpriteTex,
      focalReticleTex,
      subReticleTex,
      pinHeadGeo,
      pinHaloGeo,
      hitGeo,
      hitMat
    );

    const canopySpecs: Array<{
      node: SpatialNode;
      detail: number;
      seed: number;
      aspect: [number, number, number];
      primaryHex: number;
      secondaryHex: number;
      isPrimaryFocal: boolean;
      spin: [number, number, number];
    }> = [
      {
        node: COSMOS_CANOPY_NODES[0], // Top-Right Primary Oversized Focal Nebula
        detail: isSoftwareGl ? 2 : 3,
        seed: 1.7,
        aspect: [1.14, 0.96, 1.06],
        primaryHex: 0x22d3ee,
        secondaryHex: 0xe040a0,
        isPrimaryFocal: true,
        spin: [0.065, 0.11, 0.035],
      },
      {
        node: COSMOS_CANOPY_NODES[1], // Left Geometric Nebula
        detail: 2,
        seed: 4.3,
        aspect: [1.22, 0.88, 0.96],
        primaryHex: 0x22d3ee,
        secondaryHex: 0xa855f7,
        isPrimaryFocal: false,
        spin: [0.04, 0.09, -0.03],
      },
      {
        node: COSMOS_CANOPY_NODES[2], // Right Geometric Nebula
        detail: 2,
        seed: 7.9,
        aspect: [1.12, 0.92, 1.04],
        primaryHex: 0xd946ef,
        secondaryHex: 0x22d3ee,
        isPrimaryFocal: false,
        spin: [-0.045, -0.085, 0.028],
      },
      {
        node: COSMOS_CANOPY_NODES[3], // Upper-Center Geometric Nebula
        detail: 2,
        seed: 11.2,
        aspect: [1.38, 0.72, 0.92],
        primaryHex: 0x38bdf8,
        secondaryHex: 0xc084fc,
        isPrimaryFocal: false,
        spin: [0.03, 0.075, 0.04],
      },
    ];

    canopySpecs.forEach((spec, idx) => {
      const nodeGroup = new THREE.Group();
      const homePos = new THREE.Vector3(
        spec.node.position[0],
        spec.node.position[1],
        spec.node.position[2]
      );
      nodeGroup.position.copy(homePos);

      const spinGroup = new THREE.Group();
      nodeGroup.add(spinGroup);

      // Outer triangulated geometric nebula topology
      const outerTopo = createGeometricNebulaTopology(
        spec.node.radius,
        spec.isPrimaryFocal ? 2 : spec.detail,
        spec.seed,
        spec.aspect
      );

      // Solid low-opacity polygonal crystal facets (crisp 3D geometric projection, NOT blurry smoke)
      const facetMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.primaryHex).lerp(new THREE.Color(0x0b1024), 0.52),
        emissive: new THREE.Color(spec.isPrimaryFocal ? spec.secondaryHex : spec.primaryHex),
        emissiveIntensity: spec.isPrimaryFocal ? 0.32 : 0.2,
        metalness: 0.68,
        roughness: 0.24,
        flatShading: true,
        transparent: true,
        opacity: spec.isPrimaryFocal ? 0.24 : 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const facetMesh = new THREE.Mesh(outerTopo.facetedGeo, facetMat);
      spinGroup.add(facetMesh);

      // Crisp bright outer triangulated wireframe lattice
      const outerWireMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(spec.primaryHex).multiplyScalar(spec.isPrimaryFocal ? 1.35 : 1.15),
        transparent: true,
        opacity: spec.isPrimaryFocal ? 0.78 : 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const outerWire = new THREE.LineSegments(outerTopo.wireGeo, outerWireMat);
      spinGroup.add(outerWire);

      this.disposables.push(outerTopo.facetedGeo, outerTopo.wireGeo, facetMat, outerWireMat);

      // Dense intersecting inner magenta/cyan triangulated wireframe lattice on the Primary Focal Nebula
      let innerSpinGroup: THREE.Group | null = null;
      let innerWireMat: THREE.LineBasicMaterial | null = null;
      const allVertexPositions: number[] = Array.from(outerTopo.vertexPositions);

      if (spec.isPrimaryFocal) {
        innerSpinGroup = new THREE.Group();
        nodeGroup.add(innerSpinGroup);

        const innerTopo = createGeometricNebulaTopology(
          spec.node.radius * 0.76,
          spec.detail,
          spec.seed + 3.4,
          [1.06, 1.1, 0.94]
        );
        innerWireMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(spec.secondaryHex).multiplyScalar(1.45),
          transparent: true,
          opacity: 0.74,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const innerWire = new THREE.LineSegments(innerTopo.wireGeo, innerWireMat);
        innerSpinGroup.add(innerWire);

        // Inner crystalline core prism for focal density
        const coreFacetMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x1f0a2e),
          emissive: new THREE.Color(0xe040a0),
          emissiveIntensity: 0.55,
          metalness: 0.75,
          roughness: 0.2,
          flatShading: true,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        });
        const innerCoreMesh = new THREE.Mesh(innerTopo.facetedGeo, coreFacetMat);
        innerSpinGroup.add(innerCoreMesh);

        for (let i = 0; i < innerTopo.vertexPositions.length; i++) {
          allVertexPositions.push(innerTopo.vertexPositions[i]);
        }
        this.disposables.push(innerTopo.facetedGeo, innerTopo.wireGeo, innerWireMat, coreFacetMat);
      }

      // Luminous Vertex Nodes positioned at every triangulated intersection
      const vertGeo = new THREE.BufferGeometry();
      const vCount = allVertexPositions.length / 3;
      const vertColors = new Float32Array(vCount * 3);
      const colA = new THREE.Color(spec.primaryHex).multiplyScalar(1.3);
      const colB = new THREE.Color(spec.secondaryHex).multiplyScalar(1.3);
      for (let i = 0; i < vCount; i++) {
        const c = i % 2 === 0 ? colA : colB;
        vertColors[i * 3] = c.r;
        vertColors[i * 3 + 1] = c.g;
        vertColors[i * 3 + 2] = c.b;
      }
      vertGeo.setAttribute('position', new THREE.Float32BufferAttribute(allVertexPositions, 3));
      vertGeo.setAttribute('color', new THREE.BufferAttribute(vertColors, 3));
      const vertexPointsMat = new THREE.PointsMaterial({
        size: spec.isPrimaryFocal ? 0.16 : 0.115,
        map: vertexSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: spec.isPrimaryFocal ? 0.92 : 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const vertexPoints = new THREE.Points(vertGeo, vertexPointsMat);
      spinGroup.add(vertexPoints);
      this.disposables.push(vertGeo, vertexPointsMat);

      // Glowing 3D UI Telemetry Pins protruding cleanly from focal vertices
      const pinHeadMats: THREE.MeshBasicMaterial[] = [];
      const pinStemMats: THREE.LineBasicMaterial[] = [];
      const pinDirs: Array<[number, number, number]> = spec.isPrimaryFocal
        ? [
            [0.62, 0.72, 0.32],
            [-0.68, 0.54, 0.48],
            [0.36, -0.74, 0.56],
          ]
        : [[idx % 2 === 0 ? -0.45 : 0.45, 0.82, 0.35]];

      pinDirs.forEach((dirTuple, pIdx) => {
        const dir = new THREE.Vector3(dirTuple[0], dirTuple[1], dirTuple[2]).normalize();
        const startPt = dir.clone().multiplyScalar(spec.node.radius * 0.88);
        const endPt = dir.clone().multiplyScalar(spec.node.radius * (spec.isPrimaryFocal ? 1.46 : 1.36));

        const stemGeo = new THREE.BufferGeometry().setFromPoints([startPt, endPt]);
        const pinColor = pIdx % 2 === 0 ? spec.primaryHex : spec.secondaryHex;
        const stemMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(pinColor).multiplyScalar(1.3),
          transparent: true,
          opacity: spec.isPrimaryFocal ? 0.84 : 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const stemLine = new THREE.Line(stemGeo, stemMat);

        const headMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(pinColor).multiplyScalar(1.5),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        const headMesh = new THREE.Mesh(pinHeadGeo, headMat);
        headMesh.position.copy(endPt);

        const haloMesh = new THREE.Mesh(pinHaloGeo, headMat);
        haloMesh.position.copy(endPt);
        haloMesh.lookAt(0, endPt.y, 10);

        nodeGroup.add(stemLine, headMesh, haloMesh);
        pinHeadMats.push(headMat);
        pinStemMats.push(stemMat);
        this.disposables.push(stemGeo, stemMat, headMat);
      });

      // Pulsing Interactive Target Rings (3 concentric HUD rings on Primary Focal, 1 sleek ring on secondary nebulas)
      const targetRingsGroup = new THREE.Group();
      nodeGroup.add(targetRingsGroup);
      const targetRingMeshes: THREE.Mesh[] = [];
      const targetRingMats: THREE.MeshBasicMaterial[] = [];

      const ringCount = spec.isPrimaryFocal ? 3 : 1;
      for (let r = 0; r < ringCount; r++) {
        const planeSize = spec.node.radius * (2.25 + r * 0.42);
        const ringGeo = new THREE.PlaneGeometry(planeSize, planeSize);
        const ringMat = new THREE.MeshBasicMaterial({
          map: spec.isPrimaryFocal ? focalReticleTex : subReticleTex,
          color: new THREE.Color(r === 1 ? spec.secondaryHex : spec.primaryHex).multiplyScalar(
            spec.isPrimaryFocal ? 1.35 : 1.1
          ),
          transparent: true,
          opacity: spec.isPrimaryFocal ? 0.68 - r * 0.14 : 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        // Subtle 3D tilt difference between concentric rings for genuine depth
        ringMesh.rotation.set(
          (r - 1) * 0.18,
          (r === 0 ? -0.18 : 0.14) + (homePos.x > 0 ? -0.24 : 0.24),
          r * 0.55
        );
        targetRingsGroup.add(ringMesh);
        targetRingMeshes.push(ringMesh);
        targetRingMats.push(ringMat);
        this.disposables.push(ringGeo, ringMat);
      }

      // Layer-1 clickable hit proxy sphere triggering NodeInspectorHud
      const hitSphere = new THREE.Mesh(hitGeo, hitMat);
      hitSphere.scale.setScalar(spec.node.radius * (spec.isPrimaryFocal ? 1.24 : 1.14));
      hitSphere.userData = { spatialNodeId: spec.node.id };
      nodeGroup.add(hitSphere);
      this.hitMeshes.push(hitSphere);

      this.canopyGroup.add(nodeGroup);
      this.canopyEntries.set(spec.node.id, {
        node: spec.node,
        group: nodeGroup,
        spinGroup,
        innerSpinGroup,
        facetMat,
        outerWireMat,
        innerWireMat,
        vertexPointsMat,
        targetRingsGroup,
        targetRingMeshes,
        targetRingMats,
        pinHeadMats,
        pinStemMats,
        hitSphere,
        homePos,
        isPrimaryFocal: spec.isPrimaryFocal,
        spinSpeed: new THREE.Vector3(spec.spin[0], spec.spin[1], spec.spin[2]),
        phase: idx * 1.45,
      });
    });

    // Interconnecting Geometric Geodesic Filaments uniting the 4 Canopy Nebulas
    const canopyPairs: Array<[number, number, number]> = [
      [1, 3, 0x22d3ee], // Left <-> Upper-Center
      [3, 0, 0xe040a0], // Upper-Center <-> Primary Focal (Top-Right)
      [0, 2, 0xd946ef], // Primary Focal <-> Right
      [1, 0, 0x38bdf8], // Left <-> Primary Focal (long canopy chord)
      [2, 3, 0xa855f7], // Right <-> Upper-Center
    ];
    canopyPairs.forEach(([idxA, idxB, colorHex], pIdx) => {
      const a = COSMOS_CANOPY_NODES[idxA].position;
      const b = COSMOS_CANOPY_NODES[idxB].position;
      const pA = new THREE.Vector3(a[0], a[1], a[2]);
      const pB = new THREE.Vector3(b[0], b[1], b[2]);
      const mid = pA.clone().lerp(pB, 0.5);
      // Arch cleanly behind EON so connecting filaments never cross in front of her face
      mid.z -= 1.25;
      mid.y += 0.45;
      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const pts = curve.getPoints(isSoftwareGl ? 18 : 30);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(1.2),
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      this.canopyGroup.add(line);
      this.canopyLinkLines.push({ line, mat: lineMat, phase: pIdx * 1.15 });
      this.disposables.push(lineGeo, lineMat);
    });

    // =========================================================================
    // INTERACTIVE SPATIAL FEATURE ORBS & VOLUMETRIC PLASMA BRIDGES (Preserved)
    // =========================================================================
    const shellGeo = new THREE.SphereGeometry(1, isSoftwareGl ? 16 : 28, isSoftwareGl ? 14 : 22);
    const coreGeo = new THREE.SphereGeometry(0.42, 20, 16);
    const orbAuraTex = createOrbAuraTexture();
    this.disposables.push(shellGeo, coreGeo, orbAuraTex);

    for (const node of SPATIAL_NODES) {
      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(node.position[0], node.position[1], node.position[2]);

      const col = new THREE.Color(node.colorHex);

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
      innerCore.castShadow = !isSoftwareGl;

      const auraMat = new THREE.SpriteMaterial({
        map: orbAuraTex,
        color: col,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const auraSprite = new THREE.Sprite(auraMat);
      auraSprite.scale.setScalar(node.radius * 4.2);

      const hitSphere = new THREE.Mesh(hitGeo, hitMat);
      hitSphere.scale.setScalar(Math.max(0.55, node.radius * 1.18));
      hitSphere.userData = { spatialNodeId: node.id };

      this.disposables.push(outerMat, innerMat, auraMat);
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
        baseScale: node.radius,
      });
    }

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
        const mid = pA.clone().lerp(pB, 0.5);
        const outward = new THREE.Vector3(mid.x, 0, mid.z);
        if (outward.lengthSq() > 0.001) {
          outward.normalize().multiplyScalar(0.55);
        }
        mid.add(outward);
        mid.y += 0.32;

        const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
        const tubeGeo = new THREE.TubeGeometry(
          curve,
          isSoftwareGl ? 18 : 34,
          0.044,
          isSoftwareGl ? 6 : 8,
          false
        );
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

    // =========================================================================
    // LAYER 4 — OUTER LAYER: Deep, Crisp Milky Way Galaxy Starfield
    // =========================================================================
    this.group.add(this.milkyWayGroup);
    // Tilt galactic plane dramatically across the sky behind EON & the 4 geometric nebulas
    this.milkyWayGroup.rotation.set(0.32, 0.24, -0.52);

    const starCount = isSoftwareGl ? 1600 : 3800;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starPhases = new Float32Array(starCount);

    const spectralPalette = [
      new THREE.Color(0xf8fafc), // Crisp A-type pure white
      new THREE.Color(0xbae6fd), // Blue-white B-type giant
      new THREE.Color(0x67e8f9), // Luminous cyan star
      new THREE.Color(0xe9d5ff), // Faint lavender-white
      new THREE.Color(0xfde68a), // Warm G-type gold star
      new THREE.Color(0xf0abfc), // Subtle ionized H-II orchid fleck
    ];

    const hash = (s: number) => {
      const x = Math.sin(s * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    };

    for (let i = 0; i < starCount; i++) {
      const r1 = hash(i * 1.17 + 0.31);
      const r2 = hash(i * 2.53 + 1.93);
      const r3 = hash(i * 3.89 + 4.17);
      const r4 = hash(i * 5.21 + 7.43);

      const isMilkyWayBand = i < starCount * 0.66;
      const radius = 34 + r3 * 16.5;
      const lon = r1 * Math.PI * 2;
      let lat: number;

      if (isMilkyWayBand) {
        // Box-Muller-like peaked concentration along the Milky Way galactic equator
        const spread = (r2 - 0.5) + (r4 - 0.5); // triangular [-1..1] concentrated near 0
        const spiralWave = Math.sin(lon * 2.0) * 0.08;
        lat = spread * 0.26 + spiralWave;
      } else {
        // Isotropic deep-space celestial sphere
        lat = Math.asin(2 * r2 - 1);
      }

      const cosLat = Math.cos(lat);
      starPos[i * 3] = radius * cosLat * Math.cos(lon);
      starPos[i * 3 + 1] = radius * Math.sin(lat);
      starPos[i * 3 + 2] = radius * cosLat * Math.sin(lon);

      const c = spectralPalette[Math.floor(hash(i * 7.13) * spectralPalette.length)];
      const brightness = isMilkyWayBand ? 0.72 + r4 * 0.35 : 0.65 + r4 * 0.35;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;

      // Power-law star magnitude distribution (mostly crisp pinpoints + rare bright hero stars)
      starSizes[i] = 0.42 + Math.pow(r4, 4.2) * 1.35;
      starPhases[i] = r1;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

    this.milkyWayUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2) },
      uOpacity: { value: 0.94 },
    };
    const milkyWayMat = new THREE.ShaderMaterial({
      vertexShader: MILKY_WAY_VERTEX_SHADER,
      fragmentShader: MILKY_WAY_FRAGMENT_SHADER,
      uniforms: this.milkyWayUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const milkyWayStars = new THREE.Points(starGeo, milkyWayMat);
    milkyWayStars.renderOrder = -6;
    milkyWayStars.frustumCulled = false;
    this.milkyWayGroup.add(milkyWayStars);

    // Subtle fine Milky Way galactic core dust-band shimmer unifying the far starfield
    const dustCount = isSoftwareGl ? 320 : 840;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);
    const dustCyan = new THREE.Color(0x38bdf8);
    const dustOrchid = new THREE.Color(0xc084fc);
    const dustGold = new THREE.Color(0xf5d0fe);
    for (let i = 0; i < dustCount; i++) {
      const a = hash(i * 4.11 + 9.2) * Math.PI * 2;
      const b = (hash(i * 6.37 + 1.4) - 0.5) + (hash(i * 8.19 + 3.1) - 0.5);
      const r = 42 + hash(i * 2.91 + 5.7) * 7.5;
      const lat = b * 0.16 + Math.sin(a * 2.0) * 0.06;
      const cosL = Math.cos(lat);
      dustPos[i * 3] = r * cosL * Math.cos(a);
      dustPos[i * 3 + 1] = r * Math.sin(lat);
      dustPos[i * 3 + 2] = r * cosL * Math.sin(a);

      const c = i % 3 === 0 ? dustCyan : i % 3 === 1 ? dustOrchid : dustGold;
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    this.galacticDustMat = new THREE.PointsMaterial({
      size: 0.48,
      map: orbAuraTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const galacticDust = new THREE.Points(dustGeo, this.galacticDustMat);
    galacticDust.renderOrder = -7;
    galacticDust.frustumCulled = false;
    this.milkyWayGroup.add(galacticDust);

    this.disposables.push(starGeo, milkyWayMat, dustGeo, this.galacticDustMat);
  }

  getNodeById(id: string | null): SpatialNode | null {
    if (!id) return null;
    const canopy = this.canopyEntries.get(id);
    if (canopy) return canopy.node;
    return this.nodeEntries.get(id)?.node ?? null;
  }

  setHoveredNode(id: string | null) {
    this.hoveredNodeId = id;
  }

  setSelectedNode(id: string | null) {
    this.selectedNodeId = id;
  }

  /**
   * Drives smooth spatial parallax and orbital tilt on the holographic Earth horizon
   * from stage wheel gestures and studio navigation index shifts.
   */
  setScrollParallax(parallaxOffset: number, orbitalTilt: number, wheelSpinDelta = 0) {
    this.targetScrollParallax = THREE.MathUtils.clamp(parallaxOffset, -1.6, 1.6);
    this.targetOrbitalTilt = THREE.MathUtils.clamp(orbitalTilt, -0.26, 0.26);
    if (wheelSpinDelta !== 0) {
      this.scrollSpinImpulse = THREE.MathUtils.clamp(
        this.scrollSpinImpulse + wheelSpinDelta,
        -0.42,
        0.42
      );
    }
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
    for (const entry of this.canopyEntries.values()) {
      entry.group.getWorldPosition(this.tempVec);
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

    // 1. Update Base Layer: Slowly revolving Holographic 3D Earth with scroll/wheel spatial parallax & orbital tilt
    const parallaxDamp = reducedMotion ? 10 : 4.8;
    this.currentScrollParallax = THREE.MathUtils.damp(
      this.currentScrollParallax,
      this.targetScrollParallax,
      parallaxDamp,
      dt
    );
    this.currentOrbitalTilt = THREE.MathUtils.damp(
      this.currentOrbitalTilt,
      this.targetOrbitalTilt,
      parallaxDamp,
      dt
    );
    this.scrollSpinImpulse = THREE.MathUtils.damp(this.scrollSpinImpulse, 0, 3.4, dt);

    this.earthGroup.rotation.y += dt * (0.022 + this.scrollSpinImpulse * 0.45) * motion;
    this.earthGroup.rotation.z = this.earthBaseTiltZ + this.currentOrbitalTilt * motion;
    this.earthGroup.rotation.x = this.currentScrollParallax * 0.055 * motion;
    this.earthGroup.position.y = this.earthBaseY + this.currentScrollParallax * 0.34 * motion;
    this.earthGroup.position.z = this.earthBaseZ - Math.abs(this.currentOrbitalTilt) * 0.65 * motion;

    this.earthSurfaceUniforms.uTime.value = elapsed * motion;
    this.earthSurfaceUniforms.uEnergy.value = energy;
    this.earthSurfaceUniforms.uOpacity.value = 0.92 * Math.max(0.25, vis);
    this.earthAtmoUniforms.uOpacity.value = 0.88 * Math.max(0.25, vis);
    this.earthAtmoUniforms.uEnergy.value = energy;
    this.earthGraticuleMat.opacity = (0.14 + energy * 0.06) * Math.max(0.2, vis);

    // Compact plinth rings beneath EON
    this.emitterRingA.rotation.z += dt * 0.24 * motion;
    this.emitterRingB.rotation.z -= dt * 0.14 * motion;
    this.centerHoloPad.rotation.z += dt * 0.34 * motion;
    this.plinthBevelRing.rotation.z -= dt * 0.2 * motion;
    (this.centerHoloPad.material as THREE.MeshBasicMaterial).opacity = (0.38 + energy * 0.24) * vis;
    (this.plinthBevelRing.material as THREE.MeshBasicMaterial).opacity = (0.52 + energy * 0.26) * vis;
    (this.emitterRingA.material as THREE.MeshBasicMaterial).opacity = (0.44 + energy * 0.24) * vis;
    (this.emitterRingB.material as THREE.MeshBasicMaterial).opacity = (0.32 + energy * 0.2) * vis;

    // 2. Update Outer Layer: Crisp Twinkling Milky Way Galaxy Starfield with counter-parallax depth
    this.milkyWayGroup.rotation.y += dt * (0.0045 + this.scrollSpinImpulse * 0.06) * motion;
    this.milkyWayGroup.rotation.x = 0.32 - this.currentScrollParallax * 0.028 * motion;
    this.milkyWayGroup.rotation.z = -0.52 - this.currentOrbitalTilt * 0.18 * motion;
    this.milkyWayUniforms.uTime.value = elapsed * motion;
    this.milkyWayUniforms.uOpacity.value = 0.95 * Math.max(0.45, vis);
    this.galacticDustMat.opacity = (0.15 + energy * 0.05) * Math.max(0.35, vis);

    // 3. Update Mid-Layer: 4-Nebula Geometric Canopy slowly hovering & revolving above Earth's atmosphere
    this.canopyGroup.rotation.y =
      (Math.sin(elapsed * 0.095) * 0.14 + this.currentOrbitalTilt * 0.32) * motion;
    this.canopyGroup.rotation.x = this.currentScrollParallax * 0.025 * motion;
    this.canopyGroup.updateMatrixWorld(false);

    for (const entry of this.canopyEntries.values()) {
      const isSelected = entry.node.id === this.selectedNodeId;
      const isHovered = entry.node.id === this.hoveredNodeId;
      const focusBoost = isSelected ? 1.0 : isHovered ? 0.65 : 0.0;

      // Gentle vertical hover above Earth's atmospheric limb
      const hoverY = Math.sin(elapsed * 0.62 + entry.phase) * 0.16 * motion;
      entry.group.position.set(entry.homePos.x, entry.homePos.y + hoverY, entry.homePos.z);

      // Sync live world coordinates into SpatialNode so focusOnPoint aims accurately on click
      entry.group.getWorldPosition(this.tempVec);
      entry.node.position[0] = this.tempVec.x;
      entry.node.position[1] = this.tempVec.y;
      entry.node.position[2] = this.tempVec.z;

      // Continuous multi-axis geometric lattice revolution
      const speedMul = (isSelected ? 1.85 : isHovered ? 1.4 : 1.0) * motion;
      entry.spinGroup.rotation.x += dt * entry.spinSpeed.x * speedMul;
      entry.spinGroup.rotation.y += dt * entry.spinSpeed.y * speedMul;
      entry.spinGroup.rotation.z += dt * entry.spinSpeed.z * speedMul;

      if (entry.innerSpinGroup) {
        entry.innerSpinGroup.rotation.x -= dt * entry.spinSpeed.x * 1.35 * speedMul;
        entry.innerSpinGroup.rotation.y -= dt * entry.spinSpeed.y * 1.25 * speedMul;
        entry.innerSpinGroup.rotation.z += dt * entry.spinSpeed.z * 1.15 * speedMul;
      }

      const scaleBoost = 1 + focusBoost * 0.09 + energy * (entry.isPrimaryFocal ? 0.08 : 0.05);
      entry.spinGroup.scale.setScalar(scaleBoost);
      if (entry.innerSpinGroup) {
        entry.innerSpinGroup.scale.setScalar(scaleBoost * (1 + Math.sin(elapsed * 2.2) * 0.025 * motion));
      }

      entry.facetMat.opacity = (entry.isPrimaryFocal ? 0.24 : 0.18) * (1 + focusBoost * 0.45) * vis;
      entry.facetMat.emissiveIntensity =
        (entry.isPrimaryFocal ? 0.34 : 0.2) + focusBoost * 0.35 + energy * 0.24;
      entry.outerWireMat.opacity =
        Math.min(1, (entry.isPrimaryFocal ? 0.78 : 0.56) + focusBoost * 0.22 + energy * 0.18) * vis;
      if (entry.innerWireMat) {
        entry.innerWireMat.opacity =
          Math.min(1, 0.74 + focusBoost * 0.24 + energy * 0.2) * vis;
      }
      entry.vertexPointsMat.opacity =
        Math.min(1, (entry.isPrimaryFocal ? 0.92 : 0.76) + focusBoost * 0.12) * vis;

      // Pulsing Interactive Target Rings & Glowing UI Pins
      entry.targetRingMeshes.forEach((ring, rIdx) => {
        const dir = rIdx % 2 === 0 ? 1 : -1;
        ring.rotation.z += dt * (0.22 + rIdx * 0.14 + focusBoost * 0.45) * dir * motion;
        const pulse =
          1 +
          Math.sin(elapsed * (2.1 + rIdx * 0.7) + entry.phase) * (entry.isPrimaryFocal ? 0.055 : 0.035) * motion +
          energy * 0.08 +
          focusBoost * 0.1;
        ring.scale.setScalar(pulse);
        const rMat = entry.targetRingMats[rIdx];
        const baseOp = entry.isPrimaryFocal ? 0.68 - rIdx * 0.12 : 0.42;
        rMat.opacity = Math.min(1, (baseOp + focusBoost * 0.32 + energy * 0.22)) * vis;
      });

      entry.pinHeadMats.forEach((pMat, pIdx) => {
        const blink = 0.72 + 0.28 * Math.sin(elapsed * 3.1 + entry.phase + pIdx * 1.9);
        pMat.opacity = Math.min(1, (0.78 + focusBoost * 0.22) * blink) * vis;
      });
      entry.pinStemMats.forEach((sMat) => {
        sMat.opacity = ((entry.isPrimaryFocal ? 0.78 : 0.56) + focusBoost * 0.2) * vis;
      });
    }

    // Pulse interconnecting canopy geodesic chords
    for (const link of this.canopyLinkLines) {
      const shimmer = 0.75 + 0.25 * Math.sin(elapsed * 1.4 + link.phase);
      link.mat.opacity = (0.28 + energy * 0.22) * shimmer * vis;
    }

    // 4. Update Preserved Interactive Spatial Nodes & Plasma Bridges
    let idx = 0;
    for (const entry of this.nodeEntries.values()) {
      idx++;
      const isSelected = entry.node.id === this.selectedNodeId;
      const isHovered = entry.node.id === this.hoveredNodeId;
      const focusVal = isSelected ? 1.0 : isHovered ? 0.7 : 0.0;

      const bob = Math.sin(elapsed * 1.15 + idx * 1.37) * 0.1 * motion;
      entry.group.position.y = entry.node.position[1] + bob;
      entry.outerShell.rotation.y += dt * (isSelected ? 0.7 : 0.22) * motion;
      entry.innerCore.rotation.y -= dt * 0.45 * motion;

      const pulseScale =
        entry.baseScale *
        (isSelected ? 1.24 : isHovered ? 1.14 : 1.0) *
        (1 + energy * 0.12);
      entry.outerShell.scale.setScalar(pulseScale);
      entry.innerCore.scale.setScalar(pulseScale * (0.95 + energy * 0.22));
      entry.auraSprite.scale.setScalar(pulseScale * (4.2 + focusVal * 1.3 + energy * 0.8));

      entry.outerShellUniforms.uTime.value = elapsed;
      entry.outerShellUniforms.uFocus.value = focusVal;
      entry.outerShellUniforms.uOpacity.value = (0.82 + energy * 0.18) * vis;

      const innerMat = entry.innerCore.material as THREE.MeshPhysicalMaterial;
      innerMat.opacity = (isSelected ? 0.98 : 0.9) * vis;
      innerMat.emissiveIntensity = (isSelected ? 1.65 : 1.0 + energy * 0.65) * vis;

      const auraMat = entry.auraSprite.material as THREE.SpriteMaterial;
      auraMat.opacity = (0.34 + focusVal * 0.24 + energy * 0.16) * vis;
    }

    const bridgeVis = (lodTier === 'overview' ? 0.8 : 1.0) * vis;
    for (let i = 0; i < this.plasmaBridges.length; i++) {
      const b = this.plasmaBridges[i];
      b.uniforms.uTime.value = elapsed * motion;
      b.uniforms.uEnergy.value = energy;
      b.uniforms.uOpacity.value = bridgeVis;
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
