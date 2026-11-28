import type { HologramFormation, SpatialNode } from '../../types/eon';

/**
 * Curated Neural Cosmos spatial nodes arranged in multi-scale Plate-11 geodesic clusters
 * around EON's central hologram (center at 0, 2.38, 0) without obscuring her frontal silhouette.
 */
export const SPATIAL_NODES: SpatialNode[] = [
  {
    id: 'eon-cognitive-core',
    label: 'EON Cognitive Core',
    cluster: 'Central Cortex',
    category: 'core',
    summary:
      'Primary holographic intelligence nexus synthesizing live voice acoustics, multi-turn reasoning, and spatial state.',
    dataType: 'factual',
    position: [0, 3.85, -0.55],
    radius: 0.42,
    colorHex: '#22D3EE',
    connections: ['synaptic-memory', 'adaptive-cortex', 'acoustic-bus', 'grounding-array'],
    metrics: [
      { label: 'Voice Engine', value: 'Gemini Live + TTS' },
      { label: 'Topology', value: 'Synced Morph Mesh' },
    ],
  },
  {
    id: 'synaptic-memory',
    label: 'Synaptic Memory Lattice',
    cluster: 'Adaptive Cortex',
    category: 'memory',
    summary:
      'Persistent habit telemetry, learned preferences, and voice-triggered routines persisted across sessions.',
    dataType: 'factual',
    position: [-3.35, 3.35, -0.85],
    radius: 0.56,
    colorHex: '#8B5CF6',
    connections: ['eon-cognitive-core', 'adaptive-cortex', 'temporal-planner', 'smart-room-bridge'],
    metrics: [
      { label: 'Store', value: 'Persistent JSON' },
      { label: 'Recall', value: 'Live Tool Sync' },
    ],
  },
  {
    id: 'adaptive-cortex',
    label: 'Adaptive Reasoning Node',
    cluster: 'Adaptive Cortex',
    category: 'neural',
    summary:
      'High-thinking behavioral synthesis cluster analyzing daily focus windows and room ergonomics.',
    dataType: 'factual',
    position: [-4.65, 1.85, 1.35],
    radius: 0.48,
    colorHex: '#A78BFA',
    connections: ['synaptic-memory', 'eon-cognitive-core', 'temporal-planner'],
    metrics: [
      { label: 'Mode', value: 'High Thinking' },
      { label: 'Output', value: 'Routine Synthesis' },
    ],
  },
  {
    id: 'temporal-planner',
    label: 'Temporal Planner Orbit',
    cluster: 'Workspace Orbit',
    category: 'architecture',
    summary:
      'Google Calendar and Google Tasks integration hub with staged confirmation gates for every schedule mutation.',
    dataType: 'factual',
    position: [-2.75, 1.15, 2.75],
    radius: 0.44,
    colorHex: '#22D3EE',
    connections: ['synaptic-memory', 'adaptive-cortex', 'grounding-array'],
    metrics: [
      { label: 'Auth', value: 'Google OAuth 2.0' },
      { label: 'Safety', value: 'Staged Confirmation' },
    ],
  },
  {
    id: 'grounding-array',
    label: 'Live Grounding Array',
    cluster: 'Planetary Horizon',
    category: 'cosmos',
    summary:
      'Real-time Google Search and Google Maps grounding node delivering verified web citations and nearby places.',
    dataType: 'factual',
    position: [3.45, 3.25, -0.75],
    radius: 0.54,
    colorHex: '#22D3EE',
    connections: ['eon-cognitive-core', 'temporal-planner', 'cosmic-horizon', 'collab-mesh'],
    metrics: [
      { label: 'Sources', value: 'Search + Maps' },
      { label: 'Mode', value: 'Factual Grounded' },
    ],
  },
  {
    id: 'acoustic-bus',
    label: 'Spatial Acoustics Bus',
    cluster: 'Voice Telemetry',
    category: 'neural',
    summary:
      'Dual-channel 16kHz AudioWorklet capture and 24kHz multi-band FFT spectrum pipeline driving EON lip and nebula response.',
    dataType: 'factual',
    position: [2.75, 1.45, 2.55],
    radius: 0.45,
    colorHex: '#E040A0',
    connections: ['eon-cognitive-core', 'smart-room-bridge', 'collab-mesh'],
    metrics: [
      { label: 'Capture', value: 'AudioWorklet 16kHz' },
      { label: 'Analysis', value: '4-Band + Sibilance' },
    ],
  },
  {
    id: 'smart-room-bridge',
    label: 'Smart Room Bridge',
    cluster: 'Spatial Deck',
    category: 'architecture',
    summary:
      'Bi-directional IoT telemetry synchronizing BroadLink IR, AC, projector, bulbs, and plugs with the 3D hologram atmosphere.',
    dataType: 'factual',
    position: [4.55, 1.75, -1.65],
    radius: 0.5,
    colorHex: '#B4F82A',
    connections: ['acoustic-bus', 'synaptic-memory', 'collab-mesh'],
    metrics: [
      { label: 'Sync', value: '3D Lighting + Room' },
      { label: 'Control', value: 'Voice + Deck' },
    ],
  },
  {
    id: 'collab-mesh',
    label: 'Collaborative Mesh Hub',
    cluster: 'Multi-User Space',
    category: 'cosmos',
    summary:
      'Low-latency WebSocket broadcast channel syncing room presets, smart devices, and 3D particle ripples across peers.',
    dataType: 'factual',
    position: [1.45, 3.75, -3.55],
    radius: 0.46,
    colorHex: '#E040A0',
    connections: ['grounding-array', 'acoustic-bus', 'smart-room-bridge', 'cosmic-horizon'],
    metrics: [
      { label: 'Transport', value: 'WebSocket Live' },
      { label: 'Ripples', value: '6-Slot GPU Buffer' },
    ],
  },
  {
    id: 'cosmic-horizon',
    label: 'Deep Nebula Topology',
    cluster: 'Neural Cosmos',
    category: 'cosmos',
    summary:
      'Illustrative volumetric manifold visualizing multi-scale cosmic data pathways and orbital intelligence structures.',
    dataType: 'illustrative',
    position: [-1.85, 3.65, -3.85],
    radius: 0.58,
    colorHex: '#8B5CF6',
    connections: ['collab-mesh', 'grounding-array', 'synaptic-memory'],
    metrics: [
      { label: 'Visual', value: 'Illustrative Field' },
      { label: 'LOD', value: '3-Tier Progressive' },
    ],
  },
];

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates deterministic Float32Array positions for GPU particle morphing.
 * Keeps a graceful central clearing around EON's holographic face (0, 2.38, 0)
 * so particles frame rather than occlude her features.
 */
export function buildFormationPositions(
  formation: HologramFormation,
  count: number
): Float32Array {
  const arr = new Float32Array(count * 3);
  const centerY = 2.38;

  for (let i = 0; i < count; i++) {
    const r1 = pseudoRand(i * 1.13 + 0.7);
    const r2 = pseudoRand(i * 2.71 + 1.9);
    const r3 = pseudoRand(i * 3.89 + 4.3);
    const idx = i * 3;

    let x = 0;
    let y = centerY;
    let z = 0;

    if (formation === 'eon_constellation') {
      // 45% clustered around Spatial Nodes, 55% sweeping Neural Cosmos halo & filaments
      if (r1 < 0.45) {
        const node = SPATIAL_NODES[i % SPATIAL_NODES.length];
        const theta = r2 * Math.PI * 2;
        const phi = Math.acos(2 * r3 - 1);
        const rad = node.radius * (1.25 + pseudoRand(i * 5.1) * 1.65);
        x = node.position[0] + rad * Math.sin(phi) * Math.cos(theta);
        y = node.position[1] + rad * Math.cos(phi);
        z = node.position[2] + rad * Math.sin(phi) * Math.sin(theta);
      } else {
        const arm = i % 4;
        const t = r2;
        const angle = t * Math.PI * 3.8 + (arm * Math.PI) / 2;
        const radius = 2.35 + t * 4.45 + (r3 - 0.5) * 0.9;
        x = Math.cos(angle) * radius;
        z = Math.sin(angle) * radius;
        y = centerY + Math.sin(angle * 1.5 + arm) * (1.25 * (1 - t * 0.3)) + (r3 - 0.5) * 1.4;
      }
    } else if (formation === 'nebula') {
      const theta = r1 * Math.PI * 2;
      const phi = Math.acos(2 * r2 - 1);
      const radius = 2.15 + Math.pow(r3, 0.72) * 4.35;
      x = Math.sin(phi) * Math.cos(theta) * radius * 1.15;
      y = centerY + Math.cos(phi) * radius * 0.68;
      z = Math.sin(phi) * Math.sin(theta) * radius * 1.15;
    } else if (formation === 'torus') {
      const u = r1 * Math.PI * 2;
      const v = r2 * Math.PI * 2;
      const majorR = 3.75;
      const minorR = 0.75 + r3 * 0.85;
      x = (majorR + minorR * Math.cos(v)) * Math.cos(u);
      y = centerY + minorR * Math.sin(v) * 1.15 + Math.sin(u * 2) * 0.35;
      z = (majorR + minorR * Math.cos(v)) * Math.sin(u);
    } else if (formation === 'helix') {
      const strand = i % 2 === 0 ? 1 : -1;
      const turns = 3.2;
      const t = r1;
      const angle = t * Math.PI * 2 * turns + (strand === -1 ? Math.PI : 0);
      const radius = 2.45 + (r2 - 0.5) * 0.85;
      x = Math.cos(angle) * radius;
      z = Math.sin(angle) * radius;
      y = 0.55 + t * 4.2 + (r3 - 0.5) * 0.45;
    } else if (formation === 'matrix') {
      const grid = 22;
      const gx = (i % grid) / (grid - 1) - 0.5;
      const gy = (Math.floor(i / grid) % 12) / 11 - 0.5;
      const gz = (Math.floor(i / (grid * 12)) % grid) / (grid - 1) - 0.5;
      x = gx * 9.6;
      y = centerY + gy * 4.2;
      z = gz * 9.6;
      // Gently clear immediate face sphere
      const dist = Math.hypot(x, y - centerY, z);
      if (dist < 1.95) {
        const push = 2.05 / Math.max(0.15, dist);
        x *= push;
        z *= push;
      }
    } else {
      // vortex
      const t = r1;
      const angle = t * Math.PI * 10 + r2 * 1.8;
      const radius = 2.05 + Math.pow(t, 0.85) * 4.6;
      x = Math.cos(angle) * radius;
      z = Math.sin(angle) * radius;
      y = 0.45 + t * 4.35 + (r3 - 0.5) * 0.7;
    }

    arr[idx] = x;
    arr[idx + 1] = Math.max(0.22, y);
    arr[idx + 2] = z;
  }

  return arr;
}
