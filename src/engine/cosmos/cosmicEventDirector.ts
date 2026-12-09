import * as THREE from 'three';

export type CosmicEventType =
  | 'meteor'
  | 'meteor_shower'
  | 'energy_wave'
  | 'particle_burst'
  | 'gravitational_vortex';

interface PooledMeteor {
  active: boolean;
  mesh: THREE.Group;
  trailMat: THREE.MeshBasicMaterial;
  headMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

interface PooledBurst {
  active: boolean;
  points: THREE.Points;
  mat: THREE.PointsMaterial;
  origin: THREE.Vector3;
  velocities: Float32Array;
  baseOffsets: Float32Array;
  age: number;
  maxAge: number;
}

interface OrbitalCraft {
  group: THREE.Group;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  trailSegments: number;
  trailArcSpan: number;
  beaconMat: THREE.MeshBasicMaterial;
  beaconFreq: number;
  angle: number;
  speed: number;
  radiusX: number;
  radiusZ: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  inclinationAmp: number;
  inclinationFreq: number;
  rollRate: number;
}

interface SatelliteMaterials {
  kaptonGold: THREE.MeshStandardMaterial;
  silverTruss: THREE.MeshStandardMaterial;
  solarBlue: THREE.MeshPhysicalMaterial;
  thermalWhite: THREE.MeshStandardMaterial;
  darkOptic: THREE.MeshStandardMaterial;
}

/**
 * Generates a procedural dark blue photovoltaic solar cell array texture with silver busbars & cell grid.
 */
function createSolarArrayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep photovoltaic silicon navy-blue base
    const grad = ctx.createLinearGradient(0, 0, 256, 128);
    grad.addColorStop(0, '#0a1f47');
    grad.addColorStop(0.5, '#12336e');
    grad.addColorStop(1, '#081a3c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Individual silicon wafers
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 256; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    for (let y = 0; y <= 128; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    // Metallic silver main busbars
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.lineWidth = 2.4;
    for (let x = 64; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(256, 64);
    ctx.stroke();

    // Outer silver aluminum perimeter frame
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.9)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, 251, 123);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates a procedural crinkled gold Kapton MLI thermal foil bump/albedo texture.
 */
function createKaptonFoilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d49b35';
    ctx.fillRect(0, 0, 128, 128);
    // Faceted crinkle triangles simulating multi-layer Kapton foil insulation
    for (let i = 0; i < 95; i++) {
      const s1 = Math.sin(i * 19.3 + 1.1) * 43758.5453;
      const s2 = Math.sin(i * 47.7 + 3.7) * 43758.5453;
      const s3 = Math.sin(i * 83.1 + 7.3) * 43758.5453;
      const x = (s1 - Math.floor(s1)) * 128;
      const y = (s2 - Math.floor(s2)) * 128;
      const r = 8 + (s3 - Math.floor(s3)) * 18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + r, y + r * 0.45);
      ctx.lineTo(x - r * 0.35, y + r * 0.9);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 130, 0.34)' : 'rgba(138, 86, 14, 0.28)';
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Computes a point along an orbital craft's inclined 3D elliptical trajectory.
 */
function evaluateOrbitPoint(craft: OrbitalCraft, theta: number, out: THREE.Vector3): THREE.Vector3 {
  const x = craft.centerX + Math.cos(theta) * craft.radiusX;
  const z = craft.centerZ + Math.sin(theta) * craft.radiusZ;
  const y = craft.centerY + Math.sin(theta * craft.inclinationFreq) * craft.inclinationAmp;
  return out.set(x, y, z);
}

/**
 * Object-pooled Dynamic Cosmic Events Director & Layer-3 Orbital Space Traffic Manager.
 * Renders:
 * - 3 distinct multi-part procedural satellites across 3 depth planes (foreground close-sight,
 *   mid-ground medium-sight, deep background long-sight) with gold Kapton foil, metallic silver
 *   trusses, and dark blue photovoltaic solar arrays.
 * - Deep-background ISS and Cargo Module silhouettes gliding smoothly with faint motion-trail arcs.
 * - Pooled meteors, meteor showers, volumetric energy waves, particle bursts, and vortices.
 */
export class CosmicEventDirector {
  readonly group = new THREE.Group();

  private disposables: Array<{ dispose: () => void }> = [];
  private meteors: PooledMeteor[] = [];
  private bursts: PooledBurst[] = [];
  private orbitalCrafts: OrbitalCraft[] = [];

  // Pre-allocated zero-GC scratch vectors for orbital kinematics & lookAt orientation
  private readonly orbitPosScratch = new THREE.Vector3();
  private readonly orbitAheadScratch = new THREE.Vector3();
  private readonly trailPtScratch = new THREE.Vector3();

  // Pooled volumetric energy wave
  private waveMesh: THREE.Mesh;
  private waveMat: THREE.MeshBasicMaterial;
  private waveActive = false;
  private waveAge = 0;
  private waveMaxAge = 3.2;

  // Pooled gravitational vortex
  private vortexGroup: THREE.Group;
  private vortexRingMats: THREE.MeshBasicMaterial[] = [];
  private vortexActive = false;
  private vortexAge = 0;
  private vortexMaxAge = 5.4;

  // Anti-overlap randomized scheduler state
  private nextEventCountdown = 2.8;
  private lastEventType: CosmicEventType | null = null;
  private isSoftwareGl: boolean;
  private lastEventLabel = '';

  constructor(isSoftwareGl: boolean, includeOrbitalTraffic = false) {
    this.isSoftwareGl = isSoftwareGl;

    // 1. Pooled Meteors (pool size 6 for single meteors + showers)
    const headGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const trailGeo = new THREE.ConeGeometry(0.042, 1.85, 6, 1, true);
    trailGeo.rotateX(Math.PI / 2);
    trailGeo.translate(0, 0, -0.92);
    this.disposables.push(headGeo, trailGeo);

    for (let i = 0; i < 6; i++) {
      const headMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xe0faff),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(i % 2 === 0 ? 0x22d3ee : 0xa78bfa),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(headMat, trailMat);

      const g = new THREE.Group();
      const head = new THREE.Mesh(headGeo, headMat);
      const trail = new THREE.Mesh(trailGeo, trailMat);
      g.add(head, trail);
      g.visible = false;
      this.group.add(g);

      this.meteors.push({
        active: false,
        mesh: g,
        trailMat,
        headMat,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 2.0,
      });
    }

    // 2. Optional Layer-3 orbital craft (disabled by default to keep the AEON stage free of cylindrical debris)
    if (includeOrbitalTraffic) {
      const solarTex = createSolarArrayTexture();
      const kaptonTex = createKaptonFoilTexture();

      const satMats: SatelliteMaterials = {
        kaptonGold: new THREE.MeshStandardMaterial({
          map: kaptonTex,
          color: new THREE.Color(0xf0b849),
          metalness: 0.92,
          roughness: 0.26,
          emissive: new THREE.Color(0x4a2e05),
          emissiveIntensity: 0.24,
        }),
        silverTruss: new THREE.MeshStandardMaterial({
          color: new THREE.Color(0xcbd5e1),
          metalness: 0.92,
          roughness: 0.28,
          emissive: new THREE.Color(0x1e293b),
          emissiveIntensity: 0.18,
        }),
        solarBlue: new THREE.MeshPhysicalMaterial({
          map: solarTex,
          color: new THREE.Color(0x1d4ed8),
          metalness: 0.58,
          roughness: 0.2,
          clearcoat: 0.85,
          clearcoatRoughness: 0.16,
          emissive: new THREE.Color(0x0c2859),
          emissiveIntensity: 0.42,
        }),
        thermalWhite: new THREE.MeshStandardMaterial({
          color: new THREE.Color(0xdbe4f0),
          metalness: 0.22,
          roughness: 0.54,
          emissive: new THREE.Color(0x1e293b),
          emissiveIntensity: 0.18,
        }),
        darkOptic: new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x0f172a),
          metalness: 0.85,
          roughness: 0.12,
          emissive: new THREE.Color(0x0e3a5c),
          emissiveIntensity: 0.35,
        }),
      };
      this.disposables.push(
        solarTex,
        kaptonTex,
        satMats.kaptonGold,
        satMats.silverTruss,
        satMats.solarBlue,
        satMats.thermalWhite,
        satMats.darkOptic
      );

      const satForeground = this.buildReconSatellite(satMats, 0x22d3ee);
      this.registerOrbitalCraft({
        group: satForeground.group,
        beaconMat: satForeground.beaconMat,
        beaconFreq: 3.4,
        angle: 0.42,
        speed: 0.088,
        radiusX: 6.2,
        radiusZ: 4.5,
        centerX: 0,
        centerY: 2.85,
        centerZ: 0.15,
        inclinationAmp: 1.15,
        inclinationFreq: 1.0,
        rollRate: 0.14,
        trailColorHex: 0x22d3ee,
        trailOpacity: 0.26,
        trailArcSpan: 0.55,
      });

      const satMidground = this.buildCommsRelaySatellite(satMats, 0xe040a0);
      this.registerOrbitalCraft({
        group: satMidground.group,
        beaconMat: satMidground.beaconMat,
        beaconFreq: 2.6,
        angle: 2.55,
        speed: -0.062,
        radiusX: 10.6,
        radiusZ: 6.4,
        centerX: 0.3,
        centerY: 4.95,
        centerZ: -5.4,
        inclinationAmp: 1.45,
        inclinationFreq: 1.0,
        rollRate: -0.1,
        trailColorHex: 0xa855f7,
        trailOpacity: 0.24,
        trailArcSpan: 0.65,
      });

      const satDeep = this.buildSarObservationProbe(satMats, 0x38bdf8);
      this.registerOrbitalCraft({
        group: satDeep.group,
        beaconMat: satDeep.beaconMat,
        beaconFreq: 4.1,
        angle: 4.35,
        speed: 0.048,
        radiusX: 15.8,
        radiusZ: 7.8,
        centerX: -0.4,
        centerY: 6.8,
        centerZ: -11.6,
        inclinationAmp: 1.75,
        inclinationFreq: 1.0,
        rollRate: 0.08,
        trailColorHex: 0x38bdf8,
        trailOpacity: 0.22,
        trailArcSpan: 0.72,
      });

      const iss = this.buildIssSilhouette(satMats);
      this.registerOrbitalCraft({
        group: iss.group,
        beaconMat: iss.beaconMat,
        beaconFreq: 1.9,
        angle: 3.72,
        speed: 0.036,
        radiusX: 19.2,
        radiusZ: 6.8,
        centerX: 0,
        centerY: 6.95,
        centerZ: -16.8,
        inclinationAmp: 2.1,
        inclinationFreq: 1.0,
        rollRate: 0.04,
        trailColorHex: 0x67e8f9,
        trailOpacity: 0.28,
        trailArcSpan: 0.92,
      });

      const cargo = this.buildCargoModuleSilhouette(satMats);
      this.registerOrbitalCraft({
        group: cargo.group,
        beaconMat: cargo.beaconMat,
        beaconFreq: 3.0,
        angle: 5.55,
        speed: -0.044,
        radiusX: 17.4,
        radiusZ: 5.9,
        centerX: 0.8,
        centerY: 3.65,
        centerZ: -15.2,
        inclinationAmp: 1.55,
        inclinationFreq: 1.0,
        rollRate: 0.12,
        trailColorHex: 0xe879f9,
        trailOpacity: 0.24,
        trailArcSpan: 0.82,
      });
    }

    // 3. Pooled Volumetric Energy Wave
    const waveGeo = new THREE.RingGeometry(0.92, 1.0, 64);
    waveGeo.rotateX(-Math.PI / 2);
    this.waveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(waveGeo, this.waveMat);
    this.waveMesh = new THREE.Mesh(waveGeo, this.waveMat);
    this.waveMesh.visible = false;
    this.group.add(this.waveMesh);

    // 4. Pooled Localized Particle Bursts (2 reusable burst clouds with zero-border soft radial sprites)
    const burstSpriteCanvas = document.createElement('canvas');
    burstSpriteCanvas.width = 64;
    burstSpriteCanvas.height = 64;
    const burstCtx = burstSpriteCanvas.getContext('2d');
    if (burstCtx) {
      const img = burstCtx.createImageData(64, 64);
      const half = 32;
      const cutoff = 0.86;
      for (let y = 0; y < 64; y++) {
        const dy = (y + 0.5 - half) / half;
        for (let x = 0; x < 64; x++) {
          const dx = (x + 0.5 - half) / half;
          const r = Math.hypot(dx, dy);
          const idx = (y * 64 + x) * 4;
          if (r >= cutoff) {
            img.data[idx] = 0;
            img.data[idx + 1] = 0;
            img.data[idx + 2] = 0;
            img.data[idx + 3] = 0;
          } else {
            const u = r / cutoff;
            const a = Math.max(0, Math.min(1, Math.exp(-u * u * 4.5) * (1 - u * u) * (1 - u * u)));
            const rgb = a <= 0.003 ? 0 : Math.round(Math.min(1, Math.pow(a, 0.35)) * 255);
            img.data[idx] = rgb;
            img.data[idx + 1] = rgb;
            img.data[idx + 2] = rgb;
            img.data[idx + 3] = a <= 0.003 ? 0 : Math.round(a * 255);
          }
        }
      }
      burstCtx.putImageData(img, 0, 0);
    }
    const burstSpriteTex = new THREE.CanvasTexture(burstSpriteCanvas);
    burstSpriteTex.colorSpace = THREE.NoColorSpace;
    burstSpriteTex.wrapS = THREE.ClampToEdgeWrapping;
    burstSpriteTex.wrapT = THREE.ClampToEdgeWrapping;
    burstSpriteTex.minFilter = THREE.LinearMipmapLinearFilter;
    burstSpriteTex.magFilter = THREE.LinearFilter;
    burstSpriteTex.premultiplyAlpha = false;
    burstSpriteTex.needsUpdate = true;
    this.disposables.push(burstSpriteTex);

    const burstPointsCount = isSoftwareGl ? 36 : 72;
    for (let b = 0; b < 2; b++) {
      const positions = new Float32Array(burstPointsCount * 3);
      const velocities = new Float32Array(burstPointsCount * 3);
      const baseOffsets = new Float32Array(burstPointsCount * 3);

      for (let i = 0; i < burstPointsCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 0.8 + Math.random() * 1.9;
        velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        velocities[i * 3 + 1] = Math.cos(phi) * speed;
        velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.16,
        map: burstSpriteTex,
        color: new THREE.Color(b === 0 ? 0x67e8f9 : 0xe040a0),
        transparent: true,
        opacity: 0,
        alphaTest: 0.004,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        sizeAttenuation: true,
        toneMapped: false,
        fog: false,
      });
      this.disposables.push(geo, mat);
      const pts = new THREE.Points(geo, mat);
      pts.visible = false;
      this.group.add(pts);

      this.bursts.push({
        active: false,
        points: pts,
        mat,
        origin: new THREE.Vector3(),
        velocities,
        baseOffsets,
        age: 0,
        maxAge: 2.2,
      });
    }

    // 5. Pooled Gravitational Vortex (layered spiral torus rings in deep background)
    this.vortexGroup = new THREE.Group();
    const vortexColors = [0x8b5cf6, 0x22d3ee, 0xe040a0];
    for (let i = 0; i < 3; i++) {
      const rGeo = new THREE.TorusGeometry(0.55 + i * 0.42, 0.015, 8, 56);
      const rMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(vortexColors[i]),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(rGeo, rMat);
      this.vortexRingMats.push(rMat);
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = Math.PI * 0.35 + i * 0.14;
      ring.rotation.y = i * 0.45;
      this.vortexGroup.add(ring);
    }
    this.vortexGroup.visible = false;
    this.group.add(this.vortexGroup);
  }

  /**
   * Type A — Foreground Close-Sight Reconnaissance & Optical Relay Satellite (12-part procedural assembly)
   * Features octagonal gold Kapton foil core, metallic silver quad trusses, dual dark blue photovoltaic wings,
   * optical telescope barrel, high-gain dish, aft thruster bell, and telemetry beacon.
   */
  private buildReconSatellite(
    mats: SatelliteMaterials,
    beaconColorHex: number
  ): { group: THREE.Group; beaconMat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();

    const busGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.24, 8);
    busGeo.rotateX(Math.PI / 2);
    const bus = new THREE.Mesh(busGeo, mats.kaptonGold);

    const nozzleGeo = new THREE.ConeGeometry(0.068, 0.1, 10, 1, true);
    nozzleGeo.rotateX(-Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeo, mats.silverTruss);
    nozzle.position.z = -0.17;

    const baffleGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12);
    baffleGeo.rotateX(Math.PI / 2);
    const baffle = new THREE.Mesh(baffleGeo, mats.silverTruss);
    baffle.position.z = 0.17;

    const lensGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.02, 12);
    lensGeo.rotateX(Math.PI / 2);
    const lens = new THREE.Mesh(lensGeo, mats.darkOptic);
    lens.position.z = 0.24;

    // Metallic silver structural truss arms supporting solar wings
    const boomGeo = new THREE.BoxGeometry(0.96, 0.018, 0.018);
    const boom = new THREE.Mesh(boomGeo, mats.silverTruss);

    // Dual twin-bay dark blue photovoltaic solar wings with metallic frames
    const panelGeo = new THREE.BoxGeometry(0.38, 0.012, 0.17);
    const wingL1 = new THREE.Mesh(panelGeo, mats.solarBlue);
    wingL1.position.set(-0.32, 0, 0);
    const wingL2 = new THREE.Mesh(panelGeo, mats.solarBlue);
    wingL2.position.set(-0.74, 0, 0);
    const wingR1 = new THREE.Mesh(panelGeo, mats.solarBlue);
    wingR1.position.set(0.32, 0, 0);
    const wingR2 = new THREE.Mesh(panelGeo, mats.solarBlue);
    wingR2.position.set(0.74, 0, 0);

    // Parabolic Ka-band dish + feed mast
    const dishGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.045, 0.012),
        new THREE.Vector2(0.095, 0.042),
      ],
      16
    );
    const dish = new THREE.Mesh(dishGeo, mats.thermalWhite);
    dish.position.set(0, -0.13, 0.03);
    dish.rotation.x = Math.PI * 0.85;

    const feedGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6);
    const feed = new THREE.Mesh(feedGeo, mats.silverTruss);
    feed.position.set(0, -0.16, 0.04);

    const beaconGeo = new THREE.SphereGeometry(0.026, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(beaconColorHex).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.145, 0);

    g.add(bus, nozzle, baffle, lens, boom, wingL1, wingL2, wingR1, wingR2, dish, feed, beacon);
    this.disposables.push(
      busGeo,
      nozzleGeo,
      baffleGeo,
      lensGeo,
      boomGeo,
      panelGeo,
      dishGeo,
      feedGeo,
      beaconGeo,
      beaconMat
    );
    return { group: g, beaconMat };
  }

  /**
   * Type B — Mid-Ground Medium-Sight Deep-Space Communications Relay Satellite (11-part assembly)
   * Features rectangular gold Kapton thermal bus, metallic silver lattice mast, twin offset dishes,
   * and extended dark blue photovoltaic wings.
   */
  private buildCommsRelaySatellite(
    mats: SatelliteMaterials,
    beaconColorHex: number
  ): { group: THREE.Group; beaconMat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();

    const busGeo = new THREE.BoxGeometry(0.24, 0.22, 0.28);
    const bus = new THREE.Mesh(busGeo, mats.kaptonGold);

    // Metallic silver dorsal truss spine & antenna mast
    const mastGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.34, 6);
    const mast = new THREE.Mesh(mastGeo, mats.silverTruss);
    mast.position.y = 0.24;

    const crossTrussGeo = new THREE.BoxGeometry(1.56, 0.02, 0.024);
    const crossTruss = new THREE.Mesh(crossTrussGeo, mats.silverTruss);

    // Twin offset parabolic dishes
    const dishGeo = new THREE.ConeGeometry(0.11, 0.045, 14, 1, true);
    const dishL = new THREE.Mesh(dishGeo, mats.thermalWhite);
    dishL.position.set(-0.18, 0.02, 0.14);
    dishL.rotation.set(Math.PI * 0.45, 0, 0.35);
    const dishR = new THREE.Mesh(dishGeo, mats.thermalWhite);
    dishR.position.set(0.18, 0.02, 0.14);
    dishR.rotation.set(Math.PI * 0.45, 0, -0.35);

    // Extended multi-bay dark blue photovoltaic solar wings
    const wingGeo = new THREE.BoxGeometry(0.68, 0.014, 0.22);
    const wingL = new THREE.Mesh(wingGeo, mats.solarBlue);
    wingL.position.set(-0.56, 0, 0);
    wingL.rotation.x = 0.22;
    const wingR = new THREE.Mesh(wingGeo, mats.solarBlue);
    wingR.position.set(0.56, 0, 0);
    wingR.rotation.x = 0.22;

    // Silver stabilizer radiator fins
    const finGeo = new THREE.BoxGeometry(0.02, 0.18, 0.2);
    const finL = new THREE.Mesh(finGeo, mats.thermalWhite);
    finL.position.set(-0.14, -0.14, -0.05);
    const finR = new THREE.Mesh(finGeo, mats.thermalWhite);
    finR.position.set(0.14, -0.14, -0.05);

    const beaconGeo = new THREE.SphereGeometry(0.03, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(beaconColorHex).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.43, 0);

    g.add(bus, mast, crossTruss, dishL, dishR, wingL, wingR, finL, finR, beacon);
    g.scale.setScalar(1.18);
    this.disposables.push(
      busGeo,
      mastGeo,
      crossTrussGeo,
      dishGeo,
      wingGeo,
      finGeo,
      beaconGeo,
      beaconMat
    );
    return { group: g, beaconMat };
  }

  /**
   * Type C — Deep Background Long-Sight Hexagonal SAR Earth-Observation Probe (10-part assembly)
   * Features hexagonal gold Kapton hull, deployable silver SAR truss radar frame, magnetometer boom,
   * and swept dark blue photovoltaic solar arrays.
   */
  private buildSarObservationProbe(
    mats: SatelliteMaterials,
    beaconColorHex: number
  ): { group: THREE.Group; beaconMat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();

    const hexBusGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.34, 6);
    hexBusGeo.rotateX(Math.PI / 2);
    const hexBus = new THREE.Mesh(hexBusGeo, mats.kaptonGold);

    // Metallic silver ventral SAR radar truss plank
    const sarTrussGeo = new THREE.BoxGeometry(0.84, 0.028, 0.14);
    const sarTruss = new THREE.Mesh(sarTrussGeo, mats.silverTruss);
    sarTruss.position.set(0, -0.18, 0);

    const strutGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6);
    const strutL = new THREE.Mesh(strutGeo, mats.silverTruss);
    strutL.position.set(-0.18, -0.1, 0);
    const strutR = new THREE.Mesh(strutGeo, mats.silverTruss);
    strutR.position.set(0.18, -0.1, 0);

    // Elongated magnetometer boom + sensor tip
    const boomGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.56, 6);
    boomGeo.rotateX(Math.PI / 2);
    const boom = new THREE.Mesh(boomGeo, mats.silverTruss);
    boom.position.set(0, 0.06, 0.42);
    const tipGeo = new THREE.OctahedronGeometry(0.042, 0);
    const tip = new THREE.Mesh(tipGeo, mats.kaptonGold);
    tip.position.set(0, 0.06, 0.72);

    // Angled twin dark blue photovoltaic solar wings
    const wingGeo = new THREE.BoxGeometry(0.72, 0.016, 0.24);
    const wingL = new THREE.Mesh(wingGeo, mats.solarBlue);
    wingL.position.set(-0.56, 0.1, -0.04);
    wingL.rotation.z = 0.26;
    const wingR = new THREE.Mesh(wingGeo, mats.solarBlue);
    wingR.position.set(0.56, 0.1, -0.04);
    wingR.rotation.z = -0.26;

    const beaconGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(beaconColorHex).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.2, 0);

    g.add(hexBus, sarTruss, strutL, strutR, boom, tip, wingL, wingR, beacon);
    g.scale.setScalar(1.38);
    this.disposables.push(
      hexBusGeo,
      sarTrussGeo,
      strutGeo,
      boomGeo,
      tipGeo,
      wingGeo,
      beaconGeo,
      beaconMat
    );
    return { group: g, beaconMat };
  }

  /**
   * Deep-Background International Space Station (ISS) Multi-Part Silhouette:
   * Long Integrated Truss backbone, 8 iconic dark blue photovoltaic solar array wings,
   * perpendicular pressurized lab/habitation core cylinders, and thermal radiator panels.
   */
  private buildIssSilhouette(
    mats: SatelliteMaterials
  ): { group: THREE.Group; beaconMat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();

    // Long central Integrated Truss Structure backbone
    const trussGeo = new THREE.BoxGeometry(3.35, 0.065, 0.075);
    const truss = new THREE.Mesh(trussGeo, mats.silverTruss);
    g.add(truss);

    // 4 symmetric pairs (8 wings) of iconic dual-wing dark blue photovoltaic arrays
    const solarWingGeo = new THREE.BoxGeometry(0.24, 0.015, 0.88);
    const wingXPositions = [-1.42, -1.04, 1.04, 1.42];
    for (const xPos of wingXPositions) {
      const wingFront = new THREE.Mesh(solarWingGeo, mats.solarBlue);
      wingFront.position.set(xPos, 0, 0.56);
      const wingBack = new THREE.Mesh(solarWingGeo, mats.solarBlue);
      wingBack.position.set(xPos, 0, -0.56);
      g.add(wingFront, wingBack);
    }

    // Pressurized central habitation & laboratory modules along perpendicular Z axis
    const mainHabGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.38, 12);
    mainHabGeo.rotateX(Math.PI / 2);
    const mainHab = new THREE.Mesh(mainHabGeo, mats.thermalWhite);
    mainHab.position.set(0, -0.06, 0.05);

    const crossLabGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.82, 10);
    crossLabGeo.rotateZ(Math.PI / 2);
    const crossLab = new THREE.Mesh(crossLabGeo, mats.silverTruss);
    crossLab.position.set(0, -0.08, 0.24);

    // Gold Kapton docking collar & thermal radiators
    const nodeGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.2, 10);
    nodeGeo.rotateX(Math.PI / 2);
    const node = new THREE.Mesh(nodeGeo, mats.kaptonGold);
    node.position.set(0, -0.06, 0.24);

    const radGeo = new THREE.BoxGeometry(0.16, 0.01, 0.44);
    const radL = new THREE.Mesh(radGeo, mats.thermalWhite);
    radL.position.set(-0.46, 0.05, -0.28);
    radL.rotation.x = 0.28;
    const radR = new THREE.Mesh(radGeo, mats.thermalWhite);
    radR.position.set(0.46, 0.05, -0.28);
    radR.rotation.x = 0.28;

    const beaconGeo = new THREE.SphereGeometry(0.048, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x67e8f9).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.16, 0);

    g.add(mainHab, crossLab, node, radL, radR, beacon);
    g.scale.setScalar(1.15);

    this.disposables.push(
      trussGeo,
      solarWingGeo,
      mainHabGeo,
      crossLabGeo,
      nodeGeo,
      radGeo,
      beaconGeo,
      beaconMat
    );
    return { group: g, beaconMat };
  }

  /**
   * Deep-Background Orbital Cargo Transfer Module Silhouette:
   * Pressurized cylindrical cargo bay, tapered docking adapter cone, gold Kapton service aft,
   * twin splayed dark blue photovoltaic solar wings, and rendezvous approach beacon.
   */
  private buildCargoModuleSilhouette(
    mats: SatelliteMaterials
  ): { group: THREE.Group; beaconMat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();

    const hullGeo = new THREE.CylinderGeometry(0.16, 0.17, 0.62, 14);
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, mats.thermalWhite);

    const noseGeo = new THREE.CylinderGeometry(0.075, 0.16, 0.22, 14);
    noseGeo.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, mats.silverTruss);
    nose.position.z = 0.42;

    const serviceGeo = new THREE.CylinderGeometry(0.175, 0.15, 0.28, 12);
    serviceGeo.rotateX(Math.PI / 2);
    const service = new THREE.Mesh(serviceGeo, mats.kaptonGold);
    service.position.z = -0.44;

    const collarGeo = new THREE.TorusGeometry(0.165, 0.018, 8, 18);
    const collar = new THREE.Mesh(collarGeo, mats.silverTruss);
    collar.position.z = -0.3;

    const wingGeo = new THREE.BoxGeometry(0.66, 0.015, 0.22);
    const wingL = new THREE.Mesh(wingGeo, mats.solarBlue);
    wingL.position.set(-0.48, 0, -0.4);
    const wingR = new THREE.Mesh(wingGeo, mats.solarBlue);
    wingR.position.set(0.48, 0, -0.4);

    const beaconGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe879f9).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 0.16, 0.45);

    g.add(hull, nose, service, collar, wingL, wingR, beacon);
    g.scale.setScalar(1.22);

    this.disposables.push(
      hullGeo,
      noseGeo,
      serviceGeo,
      collarGeo,
      wingGeo,
      beaconGeo,
      beaconMat
    );
    return { group: g, beaconMat };
  }

  /**
   * Registers an orbital spacecraft together with its faint vertex-faded curved motion-trail arc.
   */
  private registerOrbitalCraft(spec: {
    group: THREE.Group;
    beaconMat: THREE.MeshBasicMaterial;
    beaconFreq: number;
    angle: number;
    speed: number;
    radiusX: number;
    radiusZ: number;
    centerX: number;
    centerY: number;
    centerZ: number;
    inclinationAmp: number;
    inclinationFreq: number;
    rollRate: number;
    trailColorHex: number;
    trailOpacity: number;
    trailArcSpan: number;
  }) {
    const trailSegments = this.isSoftwareGl ? 18 : 30;
    const trailPositions = new Float32Array((trailSegments + 1) * 3);
    const trailColors = new Float32Array((trailSegments + 1) * 3);
    const baseCol = new THREE.Color(spec.trailColorHex);

    // Head of arc (i = 0) bright, tail (i = trailSegments) smoothly fades to 0
    for (let i = 0; i <= trailSegments; i++) {
      const fade = Math.pow(1 - i / trailSegments, 1.85);
      trailColors[i * 3] = baseCol.r * fade;
      trailColors[i * 3 + 1] = baseCol.g * fade;
      trailColors[i * 3 + 2] = baseCol.b * fade;
    }

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    const trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: spec.trailOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    trailLine.frustumCulled = false;

    this.disposables.push(trailGeo, trailMat);
    this.group.add(spec.group, trailLine);

    const craft: OrbitalCraft = {
      group: spec.group,
      trailLine,
      trailPositions,
      trailSegments,
      trailArcSpan: spec.trailArcSpan,
      beaconMat: spec.beaconMat,
      beaconFreq: spec.beaconFreq,
      angle: spec.angle,
      speed: spec.speed,
      radiusX: spec.radiusX,
      radiusZ: spec.radiusZ,
      centerX: spec.centerX,
      centerY: spec.centerY,
      centerZ: spec.centerZ,
      inclinationAmp: spec.inclinationAmp,
      inclinationFreq: spec.inclinationFreq,
      rollRate: spec.rollRate,
    };

    this.updateCraftKinematics(craft, 0);
    this.orbitalCrafts.push(craft);
  }

  private updateCraftKinematics(craft: OrbitalCraft, elapsed: number) {
    const dirSign = craft.speed >= 0 ? 1 : -1;
    evaluateOrbitPoint(craft, craft.angle, this.orbitPosScratch);
    evaluateOrbitPoint(craft, craft.angle + dirSign * 0.04, this.orbitAheadScratch);

    craft.group.position.copy(this.orbitPosScratch);
    craft.group.lookAt(this.orbitAheadScratch);
    craft.group.rotateZ(Math.sin(elapsed * craft.rollRate + craft.angle) * 0.14);

    // Update faint curved motion-trail arc smoothly trailing behind the craft's flight path
    const posAttr = craft.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= craft.trailSegments; i++) {
      const frac = i / craft.trailSegments;
      const sampleAngle = craft.angle - dirSign * frac * craft.trailArcSpan;
      evaluateOrbitPoint(craft, sampleAngle, this.trailPtScratch);
      craft.trailPositions[i * 3] = this.trailPtScratch.x;
      craft.trailPositions[i * 3 + 1] = this.trailPtScratch.y;
      craft.trailPositions[i * 3 + 2] = this.trailPtScratch.z;
    }
    posAttr.needsUpdate = true;
  }

  getLastEventLabel(): string {
    return this.lastEventLabel;
  }

  getActiveEventCount(): number {
    let count = 0;
    if (this.meteors.some((m) => m.active)) count++;
    if (this.waveActive) count++;
    if (this.bursts.some((b) => b.active)) count++;
    if (this.vortexActive) count++;
    return count;
  }

  private spawnSingleMeteor(offsetSpread = 0) {
    const slot = this.meteors.find((m) => !m.active);
    if (!slot) return;

    const side = Math.random() > 0.5 ? 1 : -1;
    const depth = -7.5 - Math.random() * 11.5;
    const startX = side * (9.5 + Math.random() * 5.0) + (Math.random() - 0.5) * offsetSpread;
    const startY = 6.2 + Math.random() * 5.5 + (Math.random() - 0.5) * offsetSpread;

    slot.pos.set(startX, startY, depth);
    slot.vel.set(
      -side * (8.5 + Math.random() * 5.5),
      -(3.2 + Math.random() * 2.8),
      (Math.random() - 0.5) * 2.4
    );
    slot.age = 0;
    slot.maxAge = 1.65 + Math.random() * 0.9;
    slot.active = true;
    slot.mesh.visible = true;
    slot.mesh.position.copy(slot.pos);
    this.orbitAheadScratch.copy(slot.pos).add(slot.vel);
    slot.mesh.lookAt(this.orbitAheadScratch);
  }

  triggerEvent(requestedType?: CosmicEventType) {
    const pool: CosmicEventType[] = [
      'meteor',
      'meteor_shower',
      'energy_wave',
      'particle_burst',
      'gravitational_vortex',
    ];
    let chosen = requestedType;
    if (!chosen) {
      const candidates = pool.filter((t) => t !== this.lastEventType);
      chosen = candidates[Math.floor(Math.random() * candidates.length)];
    }
    this.lastEventType = chosen;

    if (chosen === 'meteor') {
      this.spawnSingleMeteor(0);
      this.lastEventLabel = 'Deep-Space Meteor';
    } else if (chosen === 'meteor_shower') {
      const count = this.isSoftwareGl ? 2 : 4;
      for (let i = 0; i < count; i++) {
        this.spawnSingleMeteor(2.8);
      }
      this.lastEventLabel = 'Meteor Shower';
    } else if (chosen === 'energy_wave' && !this.waveActive) {
      this.waveActive = true;
      this.waveAge = 0;
      this.waveMesh.visible = true;
      this.waveMesh.position.set(0, 1.35 + Math.random() * 1.8, 0);
      this.waveMesh.scale.setScalar(0.5);
      this.waveMat.color.set(Math.random() > 0.4 ? 0x22d3ee : 0x8b5cf6);
      this.lastEventLabel = 'Volumetric Energy Wave';
    } else if (chosen === 'particle_burst') {
      const slot = this.bursts.find((b) => !b.active);
      if (slot) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 4.6 + Math.random() * 3.8;
        slot.origin.set(Math.cos(ang) * rad, 2.2 + Math.random() * 3.2, Math.sin(ang) * rad - 2.5);
        slot.age = 0;
        slot.maxAge = 2.2;
        slot.active = true;
        slot.points.visible = true;
        this.lastEventLabel = 'Particle Supernova Burst';
      }
    } else if (chosen === 'gravitational_vortex' && !this.vortexActive) {
      this.vortexActive = true;
      this.vortexAge = 0;
      const side = Math.random() > 0.5 ? 1 : -1;
      this.vortexGroup.position.set(
        side * (5.2 + Math.random() * 2.5),
        3.6 + Math.random() * 1.8,
        -6.5 - Math.random() * 3.5
      );
      this.vortexGroup.visible = true;
      this.lastEventLabel = 'Gravitational Vortex';
    }
  }

  update(dt: number, elapsed: number, enabled: boolean, reducedMotion: boolean) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.15 : 1.0;

    // 1. Update All 5 Orbital Craft (3 Depth-Plane Satellites + Deep-Orbit ISS & Cargo Module)
    for (let i = 0; i < this.orbitalCrafts.length; i++) {
      const craft = this.orbitalCrafts[i];
      craft.angle += safeDt * craft.speed * motion;
      this.updateCraftKinematics(craft, elapsed);
      craft.beaconMat.opacity = 0.35 + (Math.sin(elapsed * craft.beaconFreq + i * 1.7) * 0.5 + 0.5) * 0.65;
    }

    // 2. Randomized non-looping event scheduler with anti-overlap cap
    if (enabled && !reducedMotion) {
      this.nextEventCountdown -= safeDt;
      if (this.nextEventCountdown <= 0) {
        if (this.getActiveEventCount() < 2) {
          this.triggerEvent();
        }
        this.nextEventCountdown = 4.2 + Math.random() * 5.8;
      }
    }

    // 3. Update Meteors
    for (const m of this.meteors) {
      if (!m.active) continue;
      m.age += safeDt;
      if (m.age >= m.maxAge) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }
      m.pos.addScaledVector(m.vel, safeDt);
      m.mesh.position.copy(m.pos);
      const env = Math.sin((m.age / m.maxAge) * Math.PI);
      m.headMat.opacity = env * 0.95;
      m.trailMat.opacity = env * 0.58;
    }

    // 4. Update Volumetric Energy Wave
    if (this.waveActive) {
      this.waveAge += safeDt;
      const t = this.waveAge / this.waveMaxAge;
      if (t >= 1) {
        this.waveActive = false;
        this.waveMesh.visible = false;
      } else {
        const scale = 0.6 + t * 11.5;
        this.waveMesh.scale.setScalar(scale);
        this.waveMat.opacity = (1 - t) * Math.sin(Math.min(1, t * 4) * (Math.PI / 2)) * 0.42;
      }
    }

    // 5. Update Localized Particle Bursts
    for (const b of this.bursts) {
      if (!b.active) continue;
      b.age += safeDt;
      const t = b.age / b.maxAge;
      if (t >= 1) {
        b.active = false;
        b.points.visible = false;
        continue;
      }
      const posAttr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const count = arr.length / 3;
      const drag = 1 - t * 0.35;
      for (let i = 0; i < count; i++) {
        arr[i * 3] = b.origin.x + b.velocities[i * 3] * b.age * drag;
        arr[i * 3 + 1] = b.origin.y + b.velocities[i * 3 + 1] * b.age * drag;
        arr[i * 3 + 2] = b.origin.z + b.velocities[i * 3 + 2] * b.age * drag;
      }
      posAttr.needsUpdate = true;
      b.mat.opacity = (1 - t) * 0.85;
    }

    // 6. Update Gravitational Vortex
    if (this.vortexActive) {
      this.vortexAge += safeDt;
      const t = this.vortexAge / this.vortexMaxAge;
      if (t >= 1) {
        this.vortexActive = false;
        this.vortexGroup.visible = false;
      } else {
        const env = Math.sin(t * Math.PI);
        const s = 0.55 + env * 0.75;
        this.vortexGroup.scale.setScalar(s);
        this.vortexGroup.rotation.z += safeDt * 1.45 * motion;
        this.vortexGroup.rotation.y += safeDt * 0.65 * motion;
        this.vortexRingMats.forEach((mat, i) => {
          mat.opacity = env * (0.42 - i * 0.08);
        });
      }
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
