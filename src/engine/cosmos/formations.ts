import type { HologramFormation, SpatialNode } from '../../types/eon';

/**
 * 6 cleanly balanced orbital spheres framing EON — each with a unique, non-repeating color
 * and plain-language description linked directly to a core daily assistant feature.
 */
export const SPATIAL_NODES: SpatialNode[] = [
  {
    id: 'ai-problem-solver',
    label: 'AI Problem Solver',
    cluster: 'Anytime Assistant',
    category: 'core',
    summary:
      'Ask any question or share a daily problem in chat to get clear, practical step-by-step solutions anytime.',
    dataType: 'factual',
    position: [-2.85, 3.55, -0.55],
    radius: 0.48,
    colorHex: '#22D3EE', // Electric Cyan
    connections: ['google-sheets-log', 'daily-tasks', 'voice-assistant'],
    metrics: [
      { label: 'What It Does', value: 'Answers & Solutions' },
      { label: 'Availability', value: 'Anytime Chat' },
    ],
    actionLabel: 'Open AI Chat',
    actionTarget: 'chat',
  },
  {
    id: 'google-sheets-log',
    label: 'Google Sheets Log',
    cluster: 'Daily Task Sheet',
    category: 'memory',
    summary:
      'Note down your daily tasks, priorities, and notes directly into your own Google Sheets tracker with one confirmation.',
    dataType: 'factual',
    position: [2.85, 3.55, -0.55],
    radius: 0.48,
    colorHex: '#10B981', // Emerald Green
    connections: ['ai-problem-solver', 'daily-tasks', 'schedule-calendar'],
    metrics: [
      { label: 'Destination', value: 'Google Sheets' },
      { label: 'Columns', value: 'Task · Priority · Status' },
    ],
    actionLabel: 'Open Google Sheets',
    actionTarget: 'sheets',
  },
  {
    id: 'daily-tasks',
    label: 'Daily Tasks Checklist',
    cluster: 'To-Do Board',
    category: 'architecture',
    summary:
      'Keep track of everything you need to finish today and sync your checklist directly with Google Tasks.',
    dataType: 'factual',
    position: [-3.65, 1.85, 0.95],
    radius: 0.46,
    colorHex: '#F59E0B', // Warm Amber Gold
    connections: ['ai-problem-solver', 'google-sheets-log', 'voice-assistant'],
    metrics: [
      { label: 'Syncs With', value: 'Google Tasks' },
      { label: 'Quick Action', value: 'Add & Check Off' },
    ],
    actionLabel: 'Open Daily Tasks',
    actionTarget: 'tasks',
  },
  {
    id: 'schedule-calendar',
    label: 'Calendar & Schedule',
    cluster: 'Time Planner',
    category: 'architecture',
    summary:
      'Review upcoming meetings, add time blocks, and edit appointments in your Google Calendar.',
    dataType: 'factual',
    position: [3.65, 1.85, 0.95],
    radius: 0.46,
    colorHex: '#8B5CF6', // Vivid Violet
    connections: ['google-sheets-log', 'daily-tasks', 'sound-atmosphere'],
    metrics: [
      { label: 'Syncs With', value: 'Google Calendar' },
      { label: 'Editing', value: 'Inline Quick Edit' },
    ],
    actionLabel: 'Open Calendar',
    actionTarget: 'calendar',
  },
  {
    id: 'voice-assistant',
    label: 'Live Voice Companion',
    cluster: 'Hands-Free Talk',
    category: 'neural',
    summary:
      'Talk naturally to EON using your microphone to brainstorm solutions or dictate tasks hands-free.',
    dataType: 'factual',
    position: [-2.15, 2.75, -2.95],
    radius: 0.44,
    colorHex: '#F43F5E', // Coral Rose
    connections: ['ai-problem-solver', 'daily-tasks', 'sound-atmosphere'],
    metrics: [
      { label: 'Interaction', value: 'Live Mic + Voice' },
      { label: 'Wake Word', value: '"Hello Eon"' },
    ],
    actionLabel: 'Start Live Voice',
    actionTarget: 'voice',
  },
  {
    id: 'sound-atmosphere',
    label: 'Sound & Atmosphere',
    cluster: 'Focus Environment',
    category: 'cosmos',
    summary:
      'Choose calm background music and adjust the visual scene around EON while you work or plan your day.',
    dataType: 'illustrative',
    position: [2.15, 2.75, -2.95],
    radius: 0.44,
    colorHex: '#FB923C', // Warm Tangerine
    connections: ['schedule-calendar', 'voice-assistant', 'google-sheets-log'],
    metrics: [
      { label: 'Audio', value: '5 Focus Soundscapes' },
      { label: 'Voice Clarity', value: 'Auto-Ducking On' },
    ],
    actionLabel: 'Open Sound & Look',
    actionTarget: 'sound',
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
  const centerY = 2.08;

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
