import * as THREE from 'three';
import type { AmbientTrackId, EonVisualMode, HologramFormation } from '../../types/eon';

export interface VisualModeDefinition {
  id: EonVisualMode;
  label: string;
  shortLabel: string;
  tagline: string;
  dataBasis: string;
  primaryHex: string;
  secondaryHex: string;
  recommendedFormation: HologramFormation;
  recommendedTrack: AmbientTrackId;
  colorWeights: {
    cyanWeight: number;
    ultravioletWeight: number;
    magentaWeight: number;
    limeWeight: number;
  };
}

export const VISUAL_MODES: VisualModeDefinition[] = [
  {
    id: 'ai_intelligence',
    label: 'AI Intelligence',
    shortLabel: 'AI Core',
    tagline: 'Synaptic lattice & multi-modal reasoning topology',
    dataBasis: 'Illustrative Neural Topology',
    primaryHex: '#22D3EE',
    secondaryHex: '#8B5CF6',
    recommendedFormation: 'eon_constellation',
    recommendedTrack: 'neural_cosmos',
    colorWeights: { cyanWeight: 1.0, ultravioletWeight: 0.85, magentaWeight: 0.45, limeWeight: 0.2 },
  },
  {
    id: 'scientific',
    label: 'Scientific Exploration',
    shortLabel: 'Science',
    tagline: 'Orbital harmonics, atomic shells & precision analytical frames',
    dataBasis: 'Illustrative Scientific Model',
    primaryHex: '#38BDF8',
    secondaryHex: '#B4F82A',
    recommendedFormation: 'helix',
    recommendedTrack: 'intelligence_core',
    colorWeights: { cyanWeight: 0.95, ultravioletWeight: 0.45, magentaWeight: 0.2, limeWeight: 0.72 },
  },
  {
    id: 'cosmic',
    label: 'Cosmic Exploration',
    shortLabel: 'Cosmic',
    tagline: 'Galactic accretion spirals & deep astral navigation grid',
    dataBasis: 'Illustrative Cosmic Field',
    primaryHex: '#8B5CF6',
    secondaryHex: '#E040A0',
    recommendedFormation: 'nebula',
    recommendedTrack: 'celestial_realm',
    colorWeights: { cyanWeight: 0.65, ultravioletWeight: 1.0, magentaWeight: 0.78, limeWeight: 0.12 },
  },
  {
    id: 'financial',
    label: 'Financial Intelligence',
    shortLabel: 'Finance',
    tagline: 'Radial market depth columns & quantitative flow vectors',
    dataBasis: 'Illustrative Spatial Model (Non-Market Data)',
    primaryHex: '#B4F82A',
    secondaryHex: '#22D3EE',
    recommendedFormation: 'matrix',
    recommendedTrack: 'cybernetic_intelligence',
    colorWeights: { cyanWeight: 0.82, ultravioletWeight: 0.35, magentaWeight: 0.25, limeWeight: 0.88 },
  },
  {
    id: 'architectural',
    label: 'Architectural Intelligence',
    shortLabel: 'Architect',
    tagline: 'Wireframe blueprint planes & volumetric structural ratios',
    dataBasis: 'Illustrative Spatial Blueprint',
    primaryHex: '#67E8F9',
    secondaryHex: '#E040A0',
    recommendedFormation: 'torus',
    recommendedTrack: 'spatial_architecture',
    colorWeights: { cyanWeight: 0.92, ultravioletWeight: 0.68, magentaWeight: 0.58, limeWeight: 0.28 },
  },
];

interface ModeLayer {
  group: THREE.Group;
  materials: Array<{ mat: THREE.Material; baseOpacity: number }>;
  weight: number;
}

/**
 * Manages the 5 content-aware spatial overlays inside the single Three.js scene.
 * Smoothly cross-fades structures around EON while preserving her central identity.
 */
export class VisualModeController {
  readonly group = new THREE.Group();

  private layers = new Map<EonVisualMode, ModeLayer>();
  private activeMode: EonVisualMode = 'ai_intelligence';
  private disposables: Array<{ dispose: () => void }> = [];
  private financialBars: THREE.Mesh[] = [];

  constructor() {
    this.buildAiLayer();
    this.buildScientificLayer();
    this.buildCosmicLayer();
    this.buildFinancialLayer();
    this.buildArchitecturalLayer();
  }

  private registerLayer(
    mode: EonVisualMode,
    layerGroup: THREE.Group,
    materials: Array<{ mat: THREE.Material; baseOpacity: number }>
  ) {
    layerGroup.visible = mode === this.activeMode;
    this.group.add(layerGroup);
    this.layers.set(mode, {
      group: layerGroup,
      materials,
      weight: mode === this.activeMode ? 1 : 0,
    });
  }

  private buildAiLayer() {
    const g = new THREE.Group();
    const mats: Array<{ mat: THREE.Material; baseOpacity: number }> = [];

    const hexGeo = new THREE.RingGeometry(2.65, 2.7, 6);
    const hexMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerGeo = new THREE.RingGeometry(3.4, 3.43, 6);
    const outerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x8b5cf6),
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(hexGeo, hexMat, outerGeo, outerMat);
    mats.push({ mat: hexMat, baseOpacity: 0.32 }, { mat: outerMat, baseOpacity: 0.26 });

    const hex1 = new THREE.Mesh(hexGeo, hexMat);
    hex1.position.set(0, 2.38, -1.65);
    const hex2 = new THREE.Mesh(outerGeo, outerMat);
    hex2.position.set(0, 2.38, -2.05);
    hex2.rotation.z = Math.PI / 6;

    g.add(hex1, hex2);
    this.registerLayer('ai_intelligence', g, mats);
  }

  private buildScientificLayer() {
    const g = new THREE.Group();
    g.position.set(0, 2.38, 0);
    const mats: Array<{ mat: THREE.Material; baseOpacity: number }> = [];

    const shellGeo = new THREE.TorusGeometry(2.85, 0.012, 8, 96);
    this.disposables.push(shellGeo);

    const tilts: Array<[number, number, number, number]> = [
      [Math.PI / 3, 0.25, 0, 0x38bdf8],
      [-Math.PI / 3, -0.25, 0.5, 0xb4f82a],
      [Math.PI / 2.2, 1.1, 0.2, 0x8b5cf6],
    ];
    tilts.forEach(([rx, ry, rz, col]) => {
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color(col),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(m);
      mats.push({ mat: m, baseOpacity: 0.44 });
      const ring = new THREE.Mesh(shellGeo, m);
      ring.rotation.set(rx, ry, rz);
      g.add(ring);
    });

    this.registerLayer('scientific', g, mats);
  }

  private buildCosmicLayer() {
    const g = new THREE.Group();
    g.position.set(0, 2.38, 0);
    const mats: Array<{ mat: THREE.Material; baseOpacity: number }> = [];

    const diskGeo = new THREE.RingGeometry(2.55, 5.4, 72, 4);
    const diskMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x8b5cf6),
      wireframe: true,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerRingGeo = new THREE.TorusGeometry(4.1, 0.015, 8, 96);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe040a0),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(diskGeo, diskMat, innerRingGeo, innerRingMat);
    mats.push({ mat: diskMat, baseOpacity: 0.2 }, { mat: innerRingMat, baseOpacity: 0.4 });

    const disk = new THREE.Mesh(diskGeo, diskMat);
    disk.rotation.x = Math.PI * 0.42;
    disk.rotation.y = 0.22;
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI * 0.42;
    innerRing.rotation.y = 0.22;

    g.add(disk, innerRing);
    this.registerLayer('cosmic', g, mats);
  }

  private buildFinancialLayer() {
    const g = new THREE.Group();
    const mats: Array<{ mat: THREE.Material; baseOpacity: number }> = [];

    const barGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
    barGeo.translate(0, 0.5, 0);
    const matCyan = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const matLime = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xb4f82a),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(barGeo, matCyan, matLime);
    mats.push({ mat: matCyan, baseOpacity: 0.42 }, { mat: matLime, baseOpacity: 0.46 });

    const barCount = 24;
    for (let i = 0; i < barCount; i++) {
      const ang = (i / barCount) * Math.PI * 2;
      const radius = 3.55;
      const bar = new THREE.Mesh(barGeo, i % 3 === 0 ? matLime : matCyan);
      bar.position.set(Math.cos(ang) * radius, 0.12, Math.sin(ang) * radius);
      bar.scale.y = 0.4 + ((i * 7) % 10) * 0.11;
      g.add(bar);
      this.financialBars.push(bar);
    }

    this.registerLayer('financial', g, mats);
  }

  private buildArchitecturalLayer() {
    const g = new THREE.Group();
    const mats: Array<{ mat: THREE.Material; baseOpacity: number }> = [];

    const boxGeo = new THREE.BoxGeometry(4.8, 3.6, 4.8, 4, 3, 4);
    const boxMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x67e8f9),
      wireframe: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerFrameGeo = new THREE.BoxGeometry(3.2, 2.6, 3.2, 2, 2, 2);
    const innerFrameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe040a0),
      wireframe: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(boxGeo, boxMat, innerFrameGeo, innerFrameMat);
    mats.push({ mat: boxMat, baseOpacity: 0.16 }, { mat: innerFrameMat, baseOpacity: 0.18 });

    const outer = new THREE.Mesh(boxGeo, boxMat);
    outer.position.set(0, 2.25, 0);
    const inner = new THREE.Mesh(innerFrameGeo, innerFrameMat);
    inner.position.set(0, 2.25, 0);
    inner.rotation.y = Math.PI / 4;

    g.add(outer, inner);
    this.registerLayer('architectural', g, mats);
  }

  setMode(mode: EonVisualMode) {
    this.activeMode = mode;
  }

  update(dt: number, elapsed: number, audioEnergy: number, reducedMotion: boolean) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.15 : 1.0;

    for (const [mode, layer] of this.layers) {
      const target = mode === this.activeMode ? 1 : 0;
      layer.weight += (target - layer.weight) * (1 - Math.exp(-5.5 * safeDt));

      if (layer.weight < 0.01 && target === 0) {
        layer.weight = 0;
        layer.group.visible = false;
        continue;
      }

      layer.group.visible = true;
      const scale = 0.88 + 0.12 * layer.weight;
      layer.group.scale.setScalar(scale);

      for (const entry of layer.materials) {
        entry.mat.opacity = entry.baseOpacity * layer.weight * (1 + audioEnergy * 0.25);
      }

      if (mode === 'ai_intelligence') {
        layer.group.children[0].rotation.z += safeDt * 0.08 * motion;
        layer.group.children[1].rotation.z -= safeDt * 0.05 * motion;
      } else if (mode === 'scientific') {
        layer.group.rotation.y += safeDt * 0.24 * motion;
        layer.group.rotation.x = Math.sin(elapsed * 0.35) * 0.12 * motion;
      } else if (mode === 'cosmic') {
        layer.group.rotation.y += safeDt * 0.09 * motion;
      } else if (mode === 'financial') {
        layer.group.rotation.y += safeDt * 0.05 * motion;
        for (let i = 0; i < this.financialBars.length; i++) {
          const base = 0.42 + Math.abs(Math.sin(elapsed * 0.85 * motion + i * 0.55)) * 1.15;
          this.financialBars[i].scale.y = base + audioEnergy * 0.65;
        }
      } else if (mode === 'architectural') {
        layer.group.rotation.y += safeDt * 0.04 * motion;
      }
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.layers.clear();
  }
}
