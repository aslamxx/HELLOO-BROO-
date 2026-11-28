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
  outerWire: THREE.Mesh;
  innerCore: THREE.Mesh;
  microLattice: THREE.Mesh;
  hitSphere: THREE.Mesh;
  baseScale: number;
}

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

function createSanctuaryFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const cy = 256;

    // Subtle radial obsidian-cyan holographic floor glow
    const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 248);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
    grad.addColorStop(0.32, 'rgba(139, 92, 246, 0.14)');
    grad.addColorStop(0.72, 'rgba(12, 16, 32, 0.08)');
    grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Concentric precision emitter rings
    const rings = [58, 102, 154, 210, 244];
    rings.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx % 2 === 0 ? 'rgba(34, 211, 238, 0.42)' : 'rgba(139, 92, 246, 0.30)';
      ctx.lineWidth = idx === 0 || idx === 3 ? 1.8 : 1;
      if (idx === 2) ctx.setLineDash([6, 8]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Technical radial coordinate ticks
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const inner = i % 3 === 0 ? 196 : 204;
      const outer = 216;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(34, 211, 238, 0.5)' : 'rgba(142, 155, 178, 0.22)';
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
  private disposables: Array<{ dispose: () => void }> = [];
  private starField: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private nebulaSprites: THREE.Sprite[] = [];
  private lightShafts: THREE.Mesh[] = [];
  private synapticLines: THREE.LineSegments;
  private synapticLineMat: THREE.LineBasicMaterial;
  private emitterRingA: THREE.Mesh;
  private emitterRingB: THREE.Mesh;
  private centerHoloPad: THREE.Mesh;
  private holoBeamCone: THREE.Mesh;
  private hoveredNodeId: string | null = null;
  private selectedNodeId: string | null = null;
  private tempVec = new THREE.Vector3();

  constructor(isSoftwareGl: boolean) {
    // 1. Grounded Architectural Obsidian Sanctuary Plinth & Emitter Rings (y = 0)
    const plinthGeo = new THREE.CylinderGeometry(1.75, 2.25, 0.16, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x090c17),
      roughness: 0.28,
      metalness: 0.72,
      emissive: new THREE.Color(0x0d1a33),
      emissiveIntensity: 0.35,
    });
    this.disposables.push(plinthGeo, plinthMat);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.08;
    this.group.add(plinth);

    const floorTex = createSanctuaryFloorTexture();
    const floorGeo = new THREE.PlaneGeometry(16, 16);
    const floorMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.disposables.push(floorTex, floorGeo, floorMat);
    const floorDisc = new THREE.Mesh(floorGeo, floorMat);
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = 0.02;
    this.group.add(floorDisc);

    // Floating concentric holographic emitter rings framing EON's base
    const ringGeoA = new THREE.TorusGeometry(2.15, 0.012, 10, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringGeoB = new THREE.TorusGeometry(3.25, 0.008, 10, 112);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x8b5cf6),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(ringGeoA, ringMatA, ringGeoB, ringMatB);

    this.emitterRingA = new THREE.Mesh(ringGeoA, ringMatA);
    this.emitterRingA.rotation.x = Math.PI / 2;
    this.emitterRingA.position.y = 0.34;
    this.group.add(this.emitterRingA);

    this.emitterRingB = new THREE.Mesh(ringGeoB, ringMatB);
    this.emitterRingB.rotation.x = Math.PI / 2 + 0.08;
    this.emitterRingB.position.y = 0.72;
    this.group.add(this.emitterRingB);

    // Luminous Center Hologram Projection Pad sitting directly atop plinth (y = 0.168) under EON's feet
    const holoPadGeo = new THREE.CircleGeometry(1.68, 64);
    const holoPadMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      color: new THREE.Color(0x67e8f9),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const holoBeamGeo = new THREE.CylinderGeometry(1.08, 1.56, 1.45, 48, 1, true);
    const holoBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.085,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(holoPadGeo, holoPadMat, holoBeamGeo, holoBeamMat);

    this.centerHoloPad = new THREE.Mesh(holoPadGeo, holoPadMat);
    this.centerHoloPad.rotation.x = -Math.PI / 2;
    this.centerHoloPad.position.y = 0.168;
    this.group.add(this.centerHoloPad);

    this.holoBeamCone = new THREE.Mesh(holoBeamGeo, holoBeamMat);
    this.holoBeamCone.position.y = 0.89;
    this.group.add(this.holoBeamCone);

    // 2. Intersecting Volumetric Obsidian/Cyan/Ultraviolet Light Shafts (Plate 1)
    const shaftGeo = new THREE.CylinderGeometry(0.18, 2.35, 11.5, 24, 1, true);
    this.disposables.push(shaftGeo);
    const shaftConfigs = [
      { pos: [0, 5.2, 0] as const, rot: [0, 0, 0] as const, color: 0x22d3ee, op: 0.045 },
      { pos: [-2.2, 5.4, -1.6] as const, rot: [0.18, 0, -0.28] as const, color: 0x8b5cf6, op: 0.038 },
      { pos: [2.4, 5.4, -1.4] as const, rot: [0.14, 0, 0.26] as const, color: 0xe040a0, op: 0.028 },
    ];
    for (const cfg of shaftConfigs) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.color),
        transparent: true,
        opacity: cfg.op,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(shaftGeo, mat);
      mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      mesh.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      this.group.add(mesh);
      this.lightShafts.push(mesh);
    }

    // 3. Multi-Scale Plate-11 Geodesic Neural Topology Clusters & Clickable Nodes
    const outerGeo = new THREE.IcosahedronGeometry(1, 1);
    const microGeo = new THREE.IcosahedronGeometry(0.82, 2);
    const coreGeo = new THREE.OctahedronGeometry(0.32, 1);
    const hitGeo = new THREE.SphereGeometry(1.18, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.disposables.push(outerGeo, microGeo, coreGeo, hitGeo, hitMat);

    for (const node of SPATIAL_NODES) {
      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(node.position[0], node.position[1], node.position[2]);

      const col = new THREE.Color(node.colorHex);

      const outerMat = new THREE.MeshBasicMaterial({
        color: col,
        wireframe: true,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerWire = new THREE.Mesh(outerGeo, outerMat);
      outerWire.scale.setScalar(node.radius);

      const microMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x67e8f9),
        wireframe: true,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const microLattice = new THREE.Mesh(microGeo, microMat);
      microLattice.scale.setScalar(node.radius);

      const innerMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const innerCore = new THREE.Mesh(coreGeo, innerMat);
      innerCore.scale.setScalar(node.radius);

      const hitSphere = new THREE.Mesh(hitGeo, hitMat);
      hitSphere.scale.setScalar(Math.max(0.55, node.radius * 1.15));
      hitSphere.userData = { spatialNodeId: node.id };

      this.disposables.push(outerMat, microMat, innerMat);
      nodeGroup.add(outerWire, microLattice, innerCore, hitSphere);
      this.group.add(nodeGroup);
      this.hitMeshes.push(hitSphere);

      this.nodeEntries.set(node.id, {
        node,
        group: nodeGroup,
        outerWire,
        innerCore,
        microLattice,
        hitSphere,
        baseScale: node.radius,
      });
    }

    // 4. Interconnected Synaptic Edge Web connecting Spatial Nodes
    const edgeVerts: number[] = [];
    const seenPairs = new Set<string>();
    const nodeById = new Map(SPATIAL_NODES.map((n) => [n.id, n]));
    for (const node of SPATIAL_NODES) {
      for (const targetId of node.connections) {
        const key = [node.id, targetId].sort().join('::');
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);
        const target = nodeById.get(targetId);
        if (!target) continue;
        edgeVerts.push(
          node.position[0],
          node.position[1],
          node.position[2],
          target.position[0],
          target.position[1],
          target.position[2]
        );
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));
    this.synapticLineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0x38bdf8),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(lineGeo, this.synapticLineMat);
    this.synapticLines = new THREE.LineSegments(lineGeo, this.synapticLineMat);
    this.group.add(this.synapticLines);

    // 5. Deep Parallax Starfield & Procedural Nebula Clouds
    const starCount = isSoftwareGl ? 600 : 1600;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xf2f5fa),
      new THREE.Color(0x67e8f9),
      new THREE.Color(0xa78bfa),
      new THREE.Color(0xf472b6),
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
      const radius = 16 + r3 * 24;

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
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(starGeo, this.starMat);
    this.starField = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.starField);

    // Atmospheric volumetric nebula sprites in deep background
    const nebCyanTex = createRadialNebulaTexture(
      'rgba(34,211,238,0.22)',
      'rgba(139,92,246,0.10)',
      'rgba(5,6,11,0)'
    );
    const nebMagTex = createRadialNebulaTexture(
      'rgba(224,64,160,0.18)',
      'rgba(139,92,246,0.09)',
      'rgba(5,6,11,0)'
    );
    this.disposables.push(nebCyanTex, nebMagTex);

    const nebulaSpecs = [
      { pos: [-8.5, 6.2, -13.5] as const, scale: 14, tex: nebCyanTex },
      { pos: [9.5, 5.0, -14.0] as const, scale: 13, tex: nebMagTex },
      { pos: [0.5, 7.8, -16.5] as const, scale: 17, tex: nebCyanTex },
      { pos: [-5.5, 3.2, 13.0] as const, scale: 12, tex: nebMagTex },
    ];
    for (const spec of nebulaSpecs) {
      const mat = new THREE.SpriteMaterial({
        map: spec.tex,
        transparent: true,
        opacity: 0.65,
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

  projectNodeAnchor(
    nodeId: string,
    camera: THREE.Camera,
    width: number,
    height: number
  ): ProjectedNodeAnchor | null {
    const entry = this.nodeEntries.get(nodeId);
    if (!entry) return null;
    entry.group.getWorldPosition(this.tempVec);
    this.tempVec.project(camera);
    const visible = this.tempVec.z >= -1 && this.tempVec.z <= 1;
    return {
      node: entry.node,
      screenX: (this.tempVec.x * 0.5 + 0.5) * width,
      screenY: (-this.tempVec.y * 0.5 + 0.5) * height,
      visible,
    };
  }

  update(
    dt: number,
    elapsed: number,
    spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    reducedMotion: boolean,
    introCosmosMul = 1
  ) {
    const motion = reducedMotion ? 0.15 : 1.0;
    const energy = Math.max(spectrum.agent, spectrum.mic);
    const vis = Math.max(0.05, Math.min(1, introCosmosMul));

    // Slow cosmic parallax rotation
    this.starField.rotation.y += dt * 0.008 * motion;
    this.emitterRingA.rotation.z += dt * (0.14 + energy * 0.45) * motion;
    this.emitterRingB.rotation.z -= dt * (0.09 + energy * 0.3) * motion;
    this.centerHoloPad.rotation.z -= dt * (0.12 + energy * 0.25) * motion;
    (this.emitterRingA.material as THREE.MeshBasicMaterial).opacity = 0.58 * vis;
    (this.emitterRingB.material as THREE.MeshBasicMaterial).opacity = 0.42 * vis;
    (this.centerHoloPad.material as THREE.MeshBasicMaterial).opacity = (0.78 + energy * 0.2) * vis;
    (this.holoBeamCone.material as THREE.MeshBasicMaterial).opacity = (0.075 + energy * 0.045) * vis;

    // Synaptic lines breathe subtly with audio energy
    this.synapticLineMat.opacity =
      ((this.selectedNodeId ? 0.34 : 0.2) + energy * 0.18) * vis;

    // 3-tier LOD progressive micro-lattice reveal
    const microOpacityBase =
      lodTier === 'micro_topology' ? 0.42 : lodTier === 'inspection' ? 0.18 : 0.05;

    let idx = 0;
    for (const [id, entry] of this.nodeEntries) {
      idx++;
      const isSelected = id === this.selectedNodeId;
      const isHovered = id === this.hoveredNodeId;

      // Gentle orbital bob around home coordinate
      const bob = Math.sin(elapsed * (0.55 + idx * 0.07) + idx) * 0.08 * motion;
      entry.group.position.y = entry.node.position[1] + bob;

      entry.outerWire.rotation.y += dt * (0.22 + idx * 0.02) * motion;
      entry.outerWire.rotation.x += dt * 0.12 * motion;
      entry.innerCore.rotation.y -= dt * 0.45 * motion;
      entry.microLattice.rotation.z += dt * 0.18 * motion;

      const scaleBoost = isSelected ? 1.24 : isHovered ? 1.14 : 1.0 + energy * 0.08;
      entry.outerWire.scale.setScalar(entry.baseScale * scaleBoost);
      entry.microLattice.scale.setScalar(entry.baseScale * scaleBoost * 0.86);
      entry.innerCore.scale.setScalar(entry.baseScale * (isSelected ? 1.38 : 1.0 + energy * 0.22));

      const outerMat = entry.outerWire.material as THREE.MeshBasicMaterial;
      const microMat = entry.microLattice.material as THREE.MeshBasicMaterial;
      const innerMat = entry.innerCore.material as THREE.MeshBasicMaterial;

      outerMat.opacity = (isSelected ? 0.82 : isHovered ? 0.62 : 0.34 + energy * 0.18) * vis;
      microMat.opacity = (isSelected ? 0.56 : microOpacityBase + (isHovered ? 0.15 : 0)) * vis;
      innerMat.opacity = (isSelected ? 0.96 : isHovered ? 0.88 : 0.68 + energy * 0.22) * vis;
    }

    // Subtle light shaft shimmer
    for (let i = 0; i < this.lightShafts.length; i++) {
      const mat = this.lightShafts[i].material as THREE.MeshBasicMaterial;
      const baseOp = i === 0 ? 0.045 : i === 1 ? 0.036 : 0.026;
      mat.opacity = (baseOp + energy * 0.022) * vis;
    }

    // Modulate deep background nebula sprites smoothly with Awakening reveal
    for (let i = 0; i < this.nebulaSprites.length; i++) {
      (this.nebulaSprites[i].material as THREE.SpriteMaterial).opacity = 0.65 * vis;
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.nodeEntries.clear();
  }
}
