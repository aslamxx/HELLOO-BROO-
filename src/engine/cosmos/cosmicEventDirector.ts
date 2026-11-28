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

/**
 * Object-pooled Dynamic Cosmic Events Director running inside the single WebGLRenderer.
 * Schedules randomized, non-looping meteors, meteor showers, an orbiting multi-part satellite,
 * volumetric energy waves, localized particle bursts, and gravitational vortices with
 * anti-overlap concurrency guards and complete resource disposal.
 */
export class CosmicEventDirector {
  readonly group = new THREE.Group();

  private disposables: Array<{ dispose: () => void }> = [];
  private meteors: PooledMeteor[] = [];
  private bursts: PooledBurst[] = [];

  // Detailed multi-part orbital satellite (always gracefully cruising deep orbit)
  private satelliteGroup: THREE.Group;
  private satelliteBeaconMat: THREE.MeshBasicMaterial;
  private satOrbitAngle = 0.85;
  private satOrbitSpeed = 0.085;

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

  constructor(isSoftwareGl: boolean) {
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

    // 2. Detailed Multi-Part Orbital Satellite (chassis + solar wings + dish + telemetry beacon)
    this.satelliteGroup = new THREE.Group();
    const chassisGeo = new THREE.BoxGeometry(0.18, 0.14, 0.24);
    const chassisMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x94a3b8),
      metalness: 0.85,
      roughness: 0.25,
      emissive: new THREE.Color(0x1e293b),
      emissiveIntensity: 0.4,
    });
    const wingGeo = new THREE.BoxGeometry(0.68, 0.014, 0.16);
    const wingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.62,
      wireframe: false,
    });
    const wingWireMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x67e8f9),
      wireframe: true,
      transparent: true,
      opacity: 0.7,
    });
    const dishGeo = new THREE.ConeGeometry(0.08, 0.06, 12, 1, true);
    const dishMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x8b5cf6),
      wireframe: true,
      transparent: true,
      opacity: 0.78,
    });
    const beaconGeo = new THREE.SphereGeometry(0.032, 8, 8);
    this.satelliteBeaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xe040a0),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.disposables.push(
      chassisGeo,
      chassisMat,
      wingGeo,
      wingMat,
      wingWireMat,
      dishGeo,
      dishMat,
      beaconGeo,
      this.satelliteBeaconMat
    );

    const chassis = new THREE.Mesh(chassisGeo, chassisMat);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.x = -0.48;
    const wingLWire = new THREE.Mesh(wingGeo, wingWireMat);
    wingLWire.position.x = -0.48;
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.x = 0.48;
    const wingRWire = new THREE.Mesh(wingGeo, wingWireMat);
    wingRWire.position.x = 0.48;
    const dish = new THREE.Mesh(dishGeo, dishMat);
    dish.position.set(0, -0.1, 0.08);
    dish.rotation.x = Math.PI;
    const beacon = new THREE.Mesh(beaconGeo, this.satelliteBeaconMat);
    beacon.position.set(0, 0.12, 0);

    this.satelliteGroup.add(chassis, wingL, wingLWire, wingR, wingRWire, dish, beacon);
    this.group.add(this.satelliteGroup);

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

    // 4. Pooled Localized Particle Bursts (2 reusable burst clouds)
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
        size: 0.085,
        color: new THREE.Color(b === 0 ? 0x67e8f9 : 0xe040a0),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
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
    const lookTarget = slot.pos.clone().add(slot.vel);
    slot.mesh.lookAt(lookTarget);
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
      this.vortexGroup.position.set(side * (5.2 + Math.random() * 2.5), 3.6 + Math.random() * 1.8, -6.5 - Math.random() * 3.5);
      this.vortexGroup.visible = true;
      this.lastEventLabel = 'Gravitational Vortex';
    }
  }

  update(dt: number, elapsed: number, enabled: boolean, reducedMotion: boolean) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.15 : 1.0;

    // 1. Update Orbital Satellite along an inclined deep-space trajectory
    this.satOrbitAngle += safeDt * this.satOrbitSpeed * motion;
    const satRadiusX = 7.8;
    const satRadiusZ = 6.2;
    const sx = Math.cos(this.satOrbitAngle) * satRadiusX;
    const sz = Math.sin(this.satOrbitAngle) * satRadiusZ - 1.5;
    const sy = 4.65 + Math.sin(this.satOrbitAngle * 2.0) * 1.15;
    this.satelliteGroup.position.set(sx, sy, sz);
    this.satelliteGroup.rotation.y = -this.satOrbitAngle;
    this.satelliteGroup.rotation.z = Math.sin(elapsed * 0.4) * 0.15;
    this.satelliteBeaconMat.opacity = 0.35 + (Math.sin(elapsed * 3.8) * 0.5 + 0.5) * 0.65;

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
