import * as THREE from 'three';
import type {
  AssistantChoreographySnapshot,
  AudioSpectrumFrame,
  CameraLodTier,
  ProjectedNodeAnchor,
  SpatialNode,
} from '../../types/eon';

interface AtmosphericDustCloudEntry {
  group: THREE.Group;
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  baseOpacity: number;
  rotSpeed: THREE.Vector3;
  basePos: THREE.Vector3;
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
    colorHex: '#8B5CF6',
    connections: ['nebula-canopy-left', 'nebula-canopy-right', 'nebula-canopy-upper-center'],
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
      'Hands-free live voice dialogue with real-time audio reactivity, dictation, and instant spoken commands across AEON.',
    dataType: 'factual',
    position: [-5.15, 3.55, -3.65],
    radius: 1.15,
    colorHex: '#38BDF8',
    connections: ['nebula-canopy-focal', 'nebula-canopy-upper-center'],
    metrics: [
      { label: 'Channel', value: 'Live Duplex Voice' },
      { label: 'Wake Cue', value: '"AEON"' },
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
    colorHex: '#8B5CF6',
    connections: ['nebula-canopy-focal', 'nebula-canopy-upper-center'],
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
// SHADERS: Holographic 3D Earth Horizon + Atmosphere & Twinkling Starfield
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

    vec4 earthTex = texture2D(uContinentMap, vUv);
    float landMask = earthTex.r;
    float coastGlow = earthTex.g;
    float cityGlow = earthTex.b;

    float latDeg = asin(clamp(vLocalPos.y, -1.0, 1.0)) * 57.2957795;
    float lonDeg = atan(vLocalPos.z, vLocalPos.x) * 57.2957795;

    float latMinor = 1.0 - smoothstep(0.0, 0.36, abs(fract(latDeg / 15.0 + 0.5) - 0.5) * 15.0);
    float lonMinor = 1.0 - smoothstep(0.0, 0.36, abs(fract(lonDeg / 15.0 + 0.5) - 0.5) * 15.0);
    float latMajor = 1.0 - smoothstep(0.0, 0.42, abs(fract(latDeg / 30.0 + 0.5) - 0.5) * 30.0);
    float lonMajor = 1.0 - smoothstep(0.0, 0.42, abs(fract(lonDeg / 30.0 + 0.5) - 0.5) * 30.0);

    float poleFade = smoothstep(0.992, 0.91, abs(vLocalPos.y));
    float gridMinor = max(latMinor, lonMinor * poleFade) * 0.42;
    float gridMajor = max(latMajor, lonMajor * poleFade) * 0.78;
    float gridTotal = max(gridMinor, gridMajor);

    float fresnel = pow(1.0 - ndotv, 2.75);
    float horizonPeak = pow(1.0 - ndotv, 5.1);

    float scanBand = exp(-pow(fract(vUv.y * 3.0 - uTime * 0.04) - 0.5, 2.0) * 65.0) * 0.12;

    // Refined obsidian-cobalt Earth with soft cyan (#38BDF8) and deep violet (#8B5CF6) horizon
    vec3 oceanCol = vec3(0.022, 0.048, 0.115);
    vec3 landFillCol = vec3(0.06, 0.28, 0.48);
    vec3 coastCol = vec3(0.22, 0.74, 0.97);
    vec3 rimCol = mix(vec3(0.22, 0.74, 0.97), vec3(0.55, 0.36, 0.96), 0.42);
    vec3 gridCol = mix(vec3(0.22, 0.74, 0.97), vec3(0.55, 0.36, 0.96), 0.36);
    vec3 cityCol = vec3(0.76, 0.54, 0.98);

    vec3 col = mix(oceanCol, landFillCol, landMask * 0.56);
    col += coastCol * coastGlow * (0.78 + uEnergy * 0.22);
    col += cityCol * cityGlow * (0.55 + 0.3 * sin(uTime * 1.8 + vUv.x * 40.0));
    col += gridCol * gridTotal * (0.44 + fresnel * 0.42);
    col += rimCol * (fresnel * 0.8 + horizonPeak * 1.18) * (1.0 + uEnergy * 0.2);
    col += vec3(0.22, 0.74, 0.97) * scanBand;

    float alpha = (0.15 + landMask * 0.13 + coastGlow * 0.28 + gridTotal * 0.18 + fresnel * 0.42 + horizonPeak * 0.25) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.8));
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

    vec3 col = mix(vec3(0.22, 0.74, 0.97), vec3(0.55, 0.36, 0.96), 0.42);
    col = col * (outerGlow * 0.78 + crispEdge * 1.05) * (1.0 + uEnergy * 0.22);
    float alpha = (outerGlow * 0.4 + crispEdge * 0.38) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.74));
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
    float twinkle = 0.74 + 0.26 * sin(uTime * (0.95 + fract(aPhase * 7.3) * 1.5) + aPhase * 6.28318);
    vTwinkle = twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float distScale = 230.0 / max(10.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * distScale * uPixelRatio, 1.1, 6.8);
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
    if (r >= 0.495) discard;

    // Smooth C2 radial window so halo and spikes hit exact 0.0 before sprite boundary (zero ring cutoff)
    float u = r / 0.495;
    float edgeWindow = 1.0 - u * u;
    edgeWindow = edgeWindow * edgeWindow;

    float core = exp(-r * r * 38.0);
    float halo = exp(-r * r * 14.0) * 0.28;
    float spikeH = exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 11.0);
    float spikeV = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 11.0);
    float spikes = (spikeH + spikeV) * smoothstep(0.86, 1.45, vStarSize) * 0.24;

    float intensity = (core + halo + spikes) * edgeWindow * vTwinkle;
    float alpha = clamp(intensity * uOpacity, 0.0, 1.0);
    if (alpha < 0.004) discard;
    vec3 col = vColor * (0.95 + core * 0.72);
    gl_FragColor = vec4(col, alpha);
  }
`;

const COSMIC_CLOUD_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;

  uniform float uPixelRatio;
  uniform float uSizeScale;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float distCam = max(0.5, -mvPosition.z);

    // Smooth near-camera & far-depth fade so cloud sprites never pop or clip sharply
    float nearFade = smoothstep(2.4, 6.8, distCam);
    float farFade = 1.0 - smoothstep(28.0, 56.0, distCam);
    vAlpha = aAlpha * nearFade * farFade;

    // Perspective-attenuated point size clamped safely within GPU point-size limits
    float rawSize = (aSize * uSizeScale * 300.0 * uPixelRatio) / distCam;
    gl_PointSize = clamp(rawSize, 4.0, 148.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const COSMIC_CLOUD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uAlphaTest;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float r = length(centered) * 2.0;
    if (r >= 0.94) discard;

    // Sample zero-border Gaussian cloud sprite and multiply by analytic C2 window
    // so additive stacking stays completely smooth with zero box edges or seams
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float u = clamp(r / 0.94, 0.0, 1.0);
    float edgeWindow = 1.0 - u * u;
    edgeWindow = edgeWindow * edgeWindow;

    float alpha = tex.a * edgeWindow * vAlpha * uOpacity;
    if (alpha < uAlphaTest) discard;

    gl_FragColor = vec4(vColor * tex.rgb, clamp(alpha, 0.0, 1.0));
  }
`;

// ============================================================================
// PROCEDURAL TEXTURE & GEOMETRY HELPERS (100% Zero-404 Procedural Assets)
// ============================================================================

/**
 * Generates a pixel-exact 128x128 radial Gaussian sprite with a C2 raised-cosine edge window
 * that hits exact 0 alpha at 86% radius (leaving a guaranteed 14% transparent border margin
 * so bilinear sampling, mipmaps, and additive overlap never create edge seams or rings).
 */
function createCosmicCloudSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const half = size * 0.5;
    const cutoffRadius = 0.86;

    for (let y = 0; y < size; y++) {
      const dy = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - half) / half;
        const r = Math.hypot(dx, dy);
        const idx = (y * size + x) * 4;

        if (r >= cutoffRadius) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 0;
        } else {
          const u = r / cutoffRadius;
          const gauss = Math.exp(-u * u * 4.5);
          const windowC2 = (1 - u * u) * (1 - u * u);
          const alpha = Math.max(0, Math.min(1, gauss * windowC2));
          const rgb = alpha <= 0.003 ? 0 : Math.round(Math.min(1, Math.pow(alpha, 0.35)) * 255);
          data[idx] = rgb;
          data[idx + 1] = rgb;
          data[idx + 2] = rgb;
          data[idx + 3] = alpha <= 0.003 ? 0 : Math.round(alpha * 255);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.premultiplyAlpha = false;
  tex.needsUpdate = true;
  return tex;
}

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

    const toPx = (lon: number, lat: number): [number, number] => [
      ((lon + 180) / 360) * width,
      ((90 - lat) / 180) * height,
    ];

    const continents: Array<Array<[number, number]>> = [
      [
        [-166, 65], [-145, 70], [-124, 69], [-102, 71], [-83, 66], [-62, 58],
        [-54, 48], [-68, 43], [-76, 35], [-81, 25], [-88, 21], [-97, 25],
        [-105, 19], [-115, 29], [-124, 40], [-132, 54], [-152, 60],
      ],
      [
        [-52, 60], [-42, 65], [-22, 72], [-18, 81], [-45, 83], [-62, 76], [-56, 67],
      ],
      [
        [-80, 9], [-66, 11], [-50, 2], [-35, -6], [-39, -18], [-48, -28],
        [-57, -38], [-67, -54], [-74, -50], [-72, -32], [-76, -15], [-81, -4],
      ],
      [
        [-9, 37], [3, 42], [12, 45], [22, 40], [32, 46], [42, 54], [52, 66],
        [30, 70], [18, 69], [6, 61], [9, 55], [2, 51], [-5, 48], [-9, 43],
      ],
      [
        [-16, 15], [-6, 35], [10, 37], [25, 32], [33, 31], [43, 12], [51, 11],
        [41, -4], [39, -16], [33, -27], [20, -35], [14, -22], [9, -4], [5, 5], [-8, 5],
      ],
      [
        [34, 42], [52, 50], [64, 66], [90, 74], [126, 72], [164, 66], [172, 60],
        [148, 56], [136, 44], [128, 36], [121, 24], [108, 16], [104, 2], [98, 16],
        [88, 22], [78, 8], [68, 24], [58, 26], [44, 15], [35, 31],
      ],
      [
        [130, 31], [139, 35], [144, 43], [140, 42], [135, 34],
      ],
      [
        [96, 4], [106, -6], [116, -8], [126, -6], [124, 1], [114, 4], [104, 0],
      ],
      [
        [114, -22], [129, -14], [142, -12], [153, -26], [149, -37], [137, -36],
        [124, -34], [114, -33],
      ],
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

    ctx.fillStyle = 'rgb(210, 0, 0)';
    for (const poly of continents) {
      drawContinentPath(poly);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgb(0, 115, 0)';
    ctx.lineWidth = 6.0;
    for (const poly of continents) {
      drawContinentPath(poly);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgb(0, 225, 0)';
    ctx.lineWidth = 2.0;
    for (const poly of continents) {
      drawContinentPath(poly);
      ctx.stroke();
    }

    const cityCoords: Array<[number, number]> = [
      [-74, 40.7], [-118, 34], [-87, 41.8], [-99, 19.4], [-46, -23.5], [-58, -34.6],
      [0, 51.5], [2.3, 48.8], [13.4, 52.5], [37.6, 55.7], [31.2, 30], [55.3, 25.2],
      [72.8, 19], [77.2, 28.6], [103.8, 1.3], [116.4, 39.9], [121.5, 31.2], [139.7, 35.7],
      [127, 37.5], [151.2, -33.8], [18.4, -33.9], [3.4, 6.5],
    ];
    for (const [lon, lat] of cityCoords) {
      const [x, y] = toPx(lon, lat);
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, 7.5);
      g.addColorStop(0, 'rgba(0, 0, 255, 0.92)');
      g.addColorStop(0.5, 'rgba(0, 0, 195, 0.35)');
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

function createEarthGraticuleGeometry(radius: number, isSoftwareGl: boolean): THREE.BufferGeometry {
  const positions: number[] = [];
  const segsLon = isSoftwareGl ? 60 : 96;
  const segsLat = isSoftwareGl ? 40 : 64;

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

function createPlinthReticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;

    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 246);
    grad.addColorStop(0, 'rgba(168, 85, 247, 0.24)');
    grad.addColorStop(0.36, 'rgba(217, 70, 239, 0.14)');
    grad.addColorStop(0.68, 'rgba(168, 85, 247, 0.04)');
    grad.addColorStop(1, 'rgba(6, 6, 9, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const rings = [72, 134, 192];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx % 2 === 0 ? 'rgba(168, 85, 247, 0.16)' : 'rgba(217, 70, 239, 0.12)';
      ctx.lineWidth = 1;
      if (idx === 1) ctx.setLineDash([4, 12]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class NeuralCosmosManager {
  readonly group = new THREE.Group();
  readonly hitMeshes: THREE.Object3D[] = [];

  private dustCloudsGroup = new THREE.Group();
  private dustClouds: AtmosphericDustCloudEntry[] = [];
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

  // Layer 3: Outer Layer (Deep Crisp Milky Way Galaxy Starfield)
  private milkyWayGroup = new THREE.Group();
  private milkyWayUniforms: {
    uTime: { value: number };
    uPixelRatio: { value: number };
    uOpacity: { value: number };
  };
  private galacticDustMat: THREE.PointsMaterial;

  // Compact central avatar plinth rings (keeping AEON grounded over Earth's curved horizon)
  private emitterRingA: THREE.Mesh;
  private emitterRingB: THREE.Mesh;
  private centerHoloPad: THREE.Mesh;
  private plinthBevelRing: THREE.Mesh;

  private targetScrollParallax = 0;
  private currentScrollParallax = 0;
  private targetOrbitalTilt = 0;
  private currentOrbitalTilt = 0;
  private scrollSpinImpulse = 0;
  private earthBaseY = -24.48;
  private earthBaseZ = -1.6;
  private earthBaseTiltZ = 0.16;

  // 4-state damped choreography state (zero GC allocations per frame)
  private globeDimMul = 1.0;
  private readonly dampedAccentA = new THREE.Color('#A855F7');
  private readonly dampedAccentB = new THREE.Color('#D946EF');
  private readonly targetAccentA = new THREE.Color('#A855F7');
  private readonly targetAccentB = new THREE.Color('#D946EF');
  private readonly colorViolet = new THREE.Color('#A855F7');
  private readonly colorMagenta = new THREE.Color('#D946EF');
  private readonly colorCyan = new THREE.Color('#38BDF8');

  constructor(isSoftwareGl: boolean) {
    const hash = (s: number) => {
      const x = Math.sin(s * 127.1 + 311.7) * 43758.5453123;
      return x - Math.floor(x);
    };

    // =========================================================================
    // LAYER 1 — BASE LAYER: Curved Upper Horizon of Semi-Transparent 3D Holographic Earth
    // =========================================================================
    const earthRadius = 24.5;
    this.earthGroup.position.set(0, -24.48, -1.6);
    this.earthGroup.rotation.z = 0.16;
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
      uOpacity: { value: 0.9 },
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
    earthMesh.rotation.y = -1.15;
    this.earthGroup.add(earthMesh);

    const atmoGeo = new THREE.SphereGeometry(
      earthRadius + 0.85,
      isSoftwareGl ? 40 : 64,
      isSoftwareGl ? 28 : 42
    );
    this.earthAtmoUniforms = {
      uOpacity: { value: 0.84 },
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

    const graticuleGeo = createEarthGraticuleGeometry(earthRadius + 0.14, isSoftwareGl);
    this.earthGraticuleMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0x38bdf8),
      transparent: true,
      opacity: 0.13,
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

    // Void-blended soft emitter shadow anchor (zero crisp silver/metallic edge separating bust from cosmic globe)
    const plinthGeo = new THREE.CylinderGeometry(1.75, 2.35, 0.08, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x060609),
      roughness: 0.96,
      metalness: 0.04,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    this.disposables.push(plinthGeo, plinthMat);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.04;
    plinth.receiveShadow = false;
    plinth.castShadow = false;
    this.group.add(plinth);

    const plinthTex = createPlinthReticleTexture();
    const holoPadGeo = new THREE.CircleGeometry(2.05, 64);
    const holoPadMat = new THREE.MeshBasicMaterial({
      map: plinthTex,
      color: new THREE.Color(0xa855f7),
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const bevelGeo = new THREE.RingGeometry(1.78, 1.84, 64);
    const bevelMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xa855f7),
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ringGeoA = new THREE.TorusGeometry(2.26, 0.006, 12, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd946ef),
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const ringGeoB = new THREE.TorusGeometry(3.22, 0.005, 12, 112);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xa855f7),
      transparent: true,
      opacity: 0.12,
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
    this.emitterRingA.position.y = 0.28;
    this.group.add(this.emitterRingA);

    this.emitterRingB = new THREE.Mesh(ringGeoB, ringMatB);
    this.emitterRingB.rotation.x = Math.PI / 2 + 0.05;
    this.emitterRingB.position.y = 0.56;
    this.group.add(this.emitterRingB);

    // =========================================================================
    // LAYER 2 — ATMOSPHERIC PARTICLE CLOUDS (Replaces Chunky Wireframe Nebulas
    // & Floating Cylindrical Debris with Soft Ethereal Cosmic Dust Clouds)
    // =========================================================================
    this.group.add(this.dustCloudsGroup);

    const cloudSpriteTex = createCosmicCloudSpriteTexture();
    this.disposables.push(cloudSpriteTex);

    const deepViolet = new THREE.Color('#8B5CF6');
    const softCyan = new THREE.Color('#38BDF8');
    const twilightMix = new THREE.Color();

    const cloudSpecs: Array<{
      pos: [number, number, number];
      spread: [number, number, number];
      count: number;
      spriteSize: number;
      opacity: number;
      violetWeight: number;
      rotSpeed: [number, number, number];
      seed: number;
    }> = [
      {
        // Upper-right ethereal deep violet & soft cyan nebula cloud
        pos: [5.4, 5.2, -9.8],
        spread: [6.8, 3.6, 4.4],
        count: isSoftwareGl ? 90 : 190,
        spriteSize: 3.1,
        opacity: 0.25,
        violetWeight: 0.72,
        rotSpeed: [0.008, 0.016, 0.005],
        seed: 1.7,
      },
      {
        // Upper-left atmospheric soft cyan & violet cosmic veil
        pos: [-5.8, 4.4, -9.2],
        spread: [6.4, 3.4, 4.2],
        count: isSoftwareGl ? 85 : 180,
        spriteSize: 2.95,
        opacity: 0.24,
        violetWeight: 0.36,
        rotSpeed: [-0.006, -0.014, 0.006],
        seed: 4.3,
      },
      {
        // High central canopy mist framing the character spotlight
        pos: [0.2, 6.8, -12.4],
        spread: [9.5, 3.2, 4.6],
        count: isSoftwareGl ? 95 : 210,
        spriteSize: 3.6,
        opacity: 0.23,
        violetWeight: 0.56,
        rotSpeed: [0.005, 0.011, -0.004],
        seed: 8.9,
      },
      {
        // Low horizon atmospheric dust band skimming above Earth's limb
        pos: [0.0, 1.8, -11.5],
        spread: [12.5, 2.4, 5.2],
        count: isSoftwareGl ? 80 : 170,
        spriteSize: 3.4,
        opacity: 0.22,
        violetWeight: 0.44,
        rotSpeed: [0.004, -0.009, 0.003],
        seed: 13.1,
      },
    ];

    const cloudPixelRatio = Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2);

    cloudSpecs.forEach((spec, cIdx) => {
      const cloudGroup = new THREE.Group();
      const basePos = new THREE.Vector3(spec.pos[0], spec.pos[1], spec.pos[2]);
      cloudGroup.position.copy(basePos);

      const positions = new Float32Array(spec.count * 3);
      const colors = new Float32Array(spec.count * 3);
      const sizes = new Float32Array(spec.count);
      const alphas = new Float32Array(spec.count);

      for (let i = 0; i < spec.count; i++) {
        const idxSeed = spec.seed * 100 + i * 3.17;
        // Soft Gaussian-like clustering (sum of 3 uniforms) so dust clouds feel plush and organic
        const gx =
          (hash(idxSeed + 0.1) + hash(idxSeed + 1.3) + hash(idxSeed + 2.7)) / 3 - 0.5;
        const gy =
          (hash(idxSeed + 3.9) + hash(idxSeed + 5.1) + hash(idxSeed + 6.3)) / 3 - 0.5;
        const gz =
          (hash(idxSeed + 7.5) + hash(idxSeed + 8.7) + hash(idxSeed + 9.9)) / 3 - 0.5;

        const swirlAngle = Math.atan2(gz, gx) + Math.hypot(gx, gz) * 1.4;
        const swirlR = Math.hypot(gx, gz);
        positions[i * 3] = Math.cos(swirlAngle) * swirlR * spec.spread[0] * 2.0;
        positions[i * 3 + 1] = gy * spec.spread[1] * 2.0;
        positions[i * 3 + 2] = Math.sin(swirlAngle) * swirlR * spec.spread[2] * 2.0;

        // Blend softly between deep violet (#8B5CF6) and soft cyan (#38BDF8)
        const mixT = THREE.MathUtils.clamp(
          spec.violetWeight + (hash(idxSeed + 11.3) - 0.5) * 0.65,
          0,
          1
        );
        twilightMix.copy(softCyan).lerp(deepViolet, mixT);
        const lum = 0.65 + hash(idxSeed + 13.7) * 0.35;
        colors[i * 3] = twilightMix.r * lum;
        colors[i * 3 + 1] = twilightMix.g * lum;
        colors[i * 3 + 2] = twilightMix.b * lum;

        // Natural per-wisp size & radial density tapering so cloud edges dissolve seamlessly into space
        const radialNorm = Math.min(1, Math.hypot(gx * 2.0, gy * 2.0, gz * 2.0));
        sizes[i] = spec.spriteSize * (0.68 + hash(idxSeed + 17.9) * 0.64);
        alphas[i] = (0.55 + hash(idxSeed + 21.1) * 0.45) * (1.0 - radialNorm * 0.48);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

      const mat = new THREE.ShaderMaterial({
        vertexShader: COSMIC_CLOUD_VERTEX_SHADER,
        fragmentShader: COSMIC_CLOUD_FRAGMENT_SHADER,
        uniforms: {
          uMap: { value: cloudSpriteTex },
          uOpacity: { value: spec.opacity },
          uAlphaTest: { value: 0.004 },
          uPixelRatio: { value: cloudPixelRatio },
          uSizeScale: { value: 1.0 },
        },
        vertexColors: true,
        transparent: true,
        alphaTest: 0.004,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        premultipliedAlpha: false,
        toneMapped: false,
        fog: false,
      });

      const points = new THREE.Points(geo, mat);
      points.renderOrder = -5;
      points.frustumCulled = false;
      cloudGroup.add(points);
      this.dustCloudsGroup.add(cloudGroup);

      this.disposables.push(geo, mat);
      this.dustClouds.push({
        group: cloudGroup,
        points,
        material: mat,
        baseOpacity: spec.opacity,
        rotSpeed: new THREE.Vector3(spec.rotSpeed[0], spec.rotSpeed[1], spec.rotSpeed[2]),
        basePos,
        phase: cIdx * 1.55,
      });
    });

    // =========================================================================
    // LAYER 3 — OUTER LAYER: Deep, Crisp Milky Way Galaxy Starfield
    // =========================================================================
    this.group.add(this.milkyWayGroup);
    this.milkyWayGroup.rotation.set(0.32, 0.24, -0.52);

    const starCount = isSoftwareGl ? 1500 : 3600;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starPhases = new Float32Array(starCount);

    const spectralPalette = [
      new THREE.Color(0xf4f4f6),
      new THREE.Color(0xbae6fd),
      new THREE.Color(0x38bdf8),
      new THREE.Color(0xd8b4fe),
      new THREE.Color(0x8b5cf6),
      new THREE.Color(0xe2e8f0),
    ];

    for (let i = 0; i < starCount; i++) {
      const r1 = hash(i * 1.17 + 0.31);
      const r2 = hash(i * 2.53 + 1.93);
      const r3 = hash(i * 3.89 + 4.17);
      const r4 = hash(i * 5.21 + 7.43);

      const isMilkyWayBand = i < starCount * 0.64;
      const radius = 34 + r3 * 16.5;
      const lon = r1 * Math.PI * 2;
      let lat: number;

      if (isMilkyWayBand) {
        const spread = (r2 - 0.5) + (r4 - 0.5);
        const spiralWave = Math.sin(lon * 2.0) * 0.08;
        lat = spread * 0.26 + spiralWave;
      } else {
        lat = Math.asin(2 * r2 - 1);
      }

      const cosLat = Math.cos(lat);
      starPos[i * 3] = radius * cosLat * Math.cos(lon);
      starPos[i * 3 + 1] = radius * Math.sin(lat);
      starPos[i * 3 + 2] = radius * cosLat * Math.sin(lon);

      const c = spectralPalette[Math.floor(hash(i * 7.13) * spectralPalette.length)];
      const brightness = isMilkyWayBand ? 0.68 + r4 * 0.35 : 0.6 + r4 * 0.35;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;

      starSizes[i] = 0.4 + Math.pow(r4, 4.2) * 1.3;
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
      uOpacity: { value: 0.92 },
    };
    const milkyWayMat = new THREE.ShaderMaterial({
      vertexShader: MILKY_WAY_VERTEX_SHADER,
      fragmentShader: MILKY_WAY_FRAGMENT_SHADER,
      uniforms: this.milkyWayUniforms,
      transparent: true,
      alphaTest: 0.004,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      fog: false,
    });
    const milkyWayStars = new THREE.Points(starGeo, milkyWayMat);
    milkyWayStars.renderOrder = -6;
    milkyWayStars.frustumCulled = false;
    this.milkyWayGroup.add(milkyWayStars);

    // Subtle fine Milky Way dust-band shimmer in soft cyan & deep violet
    const dustCount = isSoftwareGl ? 240 : 620;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = hash(i * 4.11 + 9.2) * Math.PI * 2;
      const b = (hash(i * 6.37 + 1.4) - 0.5) + (hash(i * 8.19 + 3.1) - 0.5);
      const r = 42 + hash(i * 2.91 + 5.7) * 7.5;
      const lat = b * 0.16 + Math.sin(a * 2.0) * 0.06;
      const cosL = Math.cos(lat);
      dustPos[i * 3] = r * cosL * Math.cos(a);
      dustPos[i * 3 + 1] = r * Math.sin(lat);
      dustPos[i * 3 + 2] = r * cosL * Math.sin(a);

      const c = i % 2 === 0 ? softCyan : deepViolet;
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    this.galacticDustMat = new THREE.PointsMaterial({
      size: 1.55,
      map: cloudSpriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.14,
      alphaTest: 0.004,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      sizeAttenuation: true,
      toneMapped: false,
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
    return COSMOS_CANOPY_NODES.find((n) => n.id === id) ?? null;
  }

  setHoveredNode(_id: string | null) {
    // Atmospheric dust clouds stay calm without jagged hover wireframes
  }

  setSelectedNode(_id: string | null) {
    // Atmospheric dust clouds stay calm without jagged selection rings
  }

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

  projectNodes(_camera: THREE.Camera, _width: number, _height: number): ProjectedNodeAnchor[] {
    return [];
  }

  update(
    dt: number,
    elapsed: number,
    spectrum: AudioSpectrumFrame,
    _lodTier: CameraLodTier,
    reducedMotion: boolean,
    visibilityMul = 1,
    choreography?: AssistantChoreographySnapshot
  ) {
    const motion = reducedMotion ? 0.15 : 1.0;
    const vis = Math.max(0, Math.min(1, visibilityMul));
    const energy = Math.max(spectrum.agent, spectrum.mic);
    const choreoState = choreography?.state ?? 'IDLE_LANDING';

    // Dim the outer cosmic wireframe globe ~30% during active voice states so AEON & her inner hex frame take focus
    const targetGlobeDim =
      choreoState === 'LISTENING' || choreoState === 'SPEAKING'
        ? 0.68
        : choreoState === 'THINKING'
          ? 0.78
          : 1.0;
    this.globeDimMul = THREE.MathUtils.damp(this.globeDimMul, targetGlobeDim, 3.2, dt);

    const pedestalMode = choreography?.pedestalMode ?? 'unknot';
    const modeColorA =
      pedestalMode === 'pulse'
        ? this.colorCyan
        : pedestalMode === 'spark'
          ? this.colorMagenta
          : this.colorViolet;
    const modeColorB =
      pedestalMode === 'pulse'
        ? this.colorViolet
        : pedestalMode === 'spark'
          ? this.colorViolet
          : this.colorMagenta;

    if (choreoState === 'LISTENING') {
      this.targetAccentA.copy(this.colorCyan).lerp(modeColorA, 0.25);
      this.targetAccentB.copy(this.colorViolet).lerp(modeColorB, 0.25);
    } else if (choreoState === 'SPEAKING') {
      this.targetAccentA.copy(this.colorMagenta).lerp(modeColorA, 0.25);
      this.targetAccentB.copy(this.colorViolet).lerp(modeColorB, 0.25);
    } else {
      this.targetAccentA.copy(modeColorA);
      this.targetAccentB.copy(modeColorB);
    }
    this.dampedAccentA.r = THREE.MathUtils.damp(this.dampedAccentA.r, this.targetAccentA.r, 3.6, dt);
    this.dampedAccentA.g = THREE.MathUtils.damp(this.dampedAccentA.g, this.targetAccentA.g, 3.6, dt);
    this.dampedAccentA.b = THREE.MathUtils.damp(this.dampedAccentA.b, this.targetAccentA.b, 3.6, dt);
    this.dampedAccentB.r = THREE.MathUtils.damp(this.dampedAccentB.r, this.targetAccentB.r, 3.6, dt);
    this.dampedAccentB.g = THREE.MathUtils.damp(this.dampedAccentB.g, this.targetAccentB.g, 3.6, dt);
    this.dampedAccentB.b = THREE.MathUtils.damp(this.dampedAccentB.b, this.targetAccentB.b, 3.6, dt);

    // 1. Update Base Layer: Slowly revolving Holographic 3D Earth with smooth spatial parallax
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

    this.earthGroup.rotation.y += dt * (0.02 + this.scrollSpinImpulse * 0.4) * motion;
    this.earthGroup.rotation.z = this.earthBaseTiltZ + this.currentOrbitalTilt * motion;
    this.earthGroup.rotation.x = this.currentScrollParallax * 0.05 * motion;
    this.earthGroup.position.y = this.earthBaseY + this.currentScrollParallax * 0.3 * motion;
    this.earthGroup.position.z = this.earthBaseZ - Math.abs(this.currentOrbitalTilt) * 0.6 * motion;

    this.earthSurfaceUniforms.uTime.value = elapsed * motion;
    this.earthSurfaceUniforms.uEnergy.value = energy * 0.65;
    this.earthSurfaceUniforms.uOpacity.value = 0.86 * Math.max(0.25, vis) * this.globeDimMul;
    this.earthAtmoUniforms.uOpacity.value = 0.78 * Math.max(0.25, vis) * this.globeDimMul;
    this.earthAtmoUniforms.uEnergy.value = energy * 0.6;
    this.earthGraticuleMat.opacity = (0.11 + energy * 0.03) * Math.max(0.2, vis) * this.globeDimMul;

    // Soft void-blended emitter halo rings beneath AEON's Avatar Stage
    this.emitterRingA.rotation.z += dt * 0.14 * motion;
    this.emitterRingB.rotation.z -= dt * 0.09 * motion;
    this.centerHoloPad.rotation.z += dt * 0.18 * motion;
    this.plinthBevelRing.rotation.z -= dt * 0.11 * motion;

    const padMat = this.centerHoloPad.material as THREE.MeshBasicMaterial;
    const bevelMat = this.plinthBevelRing.material as THREE.MeshBasicMaterial;
    const ringAMat = this.emitterRingA.material as THREE.MeshBasicMaterial;
    const ringBMat = this.emitterRingB.material as THREE.MeshBasicMaterial;

    padMat.color.copy(this.dampedAccentA);
    bevelMat.color.copy(this.dampedAccentB);
    ringAMat.color.copy(this.dampedAccentA);
    ringBMat.color.copy(this.dampedAccentB);

    const calmEnergy = Math.min(0.45, energy * 0.55);
    padMat.opacity = (0.3 + calmEnergy * 0.16) * vis;
    bevelMat.opacity = (0.12 + calmEnergy * 0.1) * vis;
    ringAMat.opacity = (0.15 + calmEnergy * 0.12) * vis;
    ringBMat.opacity = (0.1 + calmEnergy * 0.08) * vis;

    // 2. Update Outer Layer: Crisp Twinkling Milky Way Galaxy Starfield
    this.milkyWayGroup.rotation.y += dt * (0.004 + this.scrollSpinImpulse * 0.05) * motion;
    this.milkyWayGroup.rotation.x = 0.32 - this.currentScrollParallax * 0.025 * motion;
    this.milkyWayGroup.rotation.z = -0.52 - this.currentOrbitalTilt * 0.16 * motion;
    this.milkyWayUniforms.uTime.value = elapsed * motion;
    this.milkyWayUniforms.uOpacity.value = 0.9 * Math.max(0.45, vis) * (0.85 + 0.15 * this.globeDimMul);
    this.galacticDustMat.opacity = (0.12 + energy * 0.03) * Math.max(0.35, vis) * this.globeDimMul;

    // 3. Update Mid-Layer: Ethereal Atmospheric Cosmic Dust Clouds (gentle slow rotation)
    this.dustCloudsGroup.rotation.y =
      (Math.sin(elapsed * 0.055) * 0.12 + this.currentOrbitalTilt * 0.24) * motion;
    this.dustCloudsGroup.rotation.x = this.currentScrollParallax * 0.02 * motion;

    for (let i = 0; i < this.dustClouds.length; i++) {
      const cloud = this.dustClouds[i];
      cloud.points.rotation.x += dt * cloud.rotSpeed.x * motion;
      cloud.points.rotation.y += dt * cloud.rotSpeed.y * motion;
      cloud.points.rotation.z += dt * cloud.rotSpeed.z * motion;

      const driftY = Math.sin(elapsed * 0.24 + cloud.phase) * 0.22 * motion;
      cloud.group.position.set(cloud.basePos.x, cloud.basePos.y + driftY, cloud.basePos.z);

      const breath = 0.9 + 0.1 * Math.sin(elapsed * 0.42 + cloud.phase);
      cloud.material.uniforms.uOpacity.value = THREE.MathUtils.clamp(
        (cloud.baseOpacity * breath + energy * 0.04) * vis,
        0,
        0.32
      );
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
