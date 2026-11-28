import * as THREE from 'three';

export interface PeerBeaconUpdate {
  peerId: string;
  handle: string;
  accentColor: string;
  x: number;
  y: number;
  z: number;
  updatedAt: number;
}

interface PeerBeaconVisual {
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  targetPos: THREE.Vector3;
  lastUpdatedAt: number;
}

/**
 * Renders subtle, real-time 3D spatial presence beacons for remote collaborative
 * peers sharing the same /ws/room Neural Space.
 */
export class PeerBeaconsManager {
  readonly group = new THREE.Group();

  private beacons = new Map<string, PeerBeaconVisual>();
  private coreGeo: THREE.OctahedronGeometry;
  private ringGeo: THREE.RingGeometry;

  constructor() {
    this.coreGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.ringGeo = new THREE.RingGeometry(0.17, 0.21, 24);
  }

  upsertBeacon(update: PeerBeaconUpdate) {
    let entry = this.beacons.get(update.peerId);
    if (!entry) {
      const col = new THREE.Color(update.accentColor || '#22D3EE');
      const coreMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const g = new THREE.Group();
      const core = new THREE.Mesh(this.coreGeo, coreMat);
      const ring = new THREE.Mesh(this.ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      g.add(core, ring);
      g.position.set(update.x, update.y, update.z);
      this.group.add(g);

      entry = {
        group: g,
        core,
        ring,
        coreMat,
        ringMat,
        targetPos: new THREE.Vector3(update.x, update.y, update.z),
        lastUpdatedAt: update.updatedAt || Date.now(),
      };
      this.beacons.set(update.peerId, entry);
    } else {
      entry.targetPos.set(update.x, update.y, update.z);
      entry.lastUpdatedAt = update.updatedAt || Date.now();
      entry.coreMat.color.set(update.accentColor || '#22D3EE');
      entry.ringMat.color.set(update.accentColor || '#22D3EE');
    }
  }

  pruneToParticipants(activeParticipantIds: Set<string>) {
    for (const [peerId, entry] of this.beacons) {
      if (!activeParticipantIds.has(peerId)) {
        this.group.remove(entry.group);
        entry.coreMat.dispose();
        entry.ringMat.dispose();
        this.beacons.delete(peerId);
      }
    }
  }

  update(dt: number, elapsed: number) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const now = Date.now();
    const alpha = 1 - Math.exp(-8.5 * safeDt);

    for (const [peerId, entry] of this.beacons) {
      const ageSec = (now - entry.lastUpdatedAt) / 1000;
      if (ageSec > 18) {
        this.group.remove(entry.group);
        entry.coreMat.dispose();
        entry.ringMat.dispose();
        this.beacons.delete(peerId);
        continue;
      }

      entry.group.position.lerp(entry.targetPos, alpha);
      entry.core.rotation.y += safeDt * 1.4;
      entry.ring.rotation.z -= safeDt * 0.8;

      const fade = ageSec > 12 ? Math.max(0, 1 - (ageSec - 12) / 6) : 1;
      const pulse = 0.85 + Math.sin(elapsed * 3.0) * 0.15;
      entry.coreMat.opacity = 0.88 * fade * pulse;
      entry.ringMat.opacity = 0.52 * fade;
    }
  }

  dispose() {
    for (const entry of this.beacons.values()) {
      this.group.remove(entry.group);
      entry.coreMat.dispose();
      entry.ringMat.dispose();
    }
    this.beacons.clear();
    this.coreGeo.dispose();
    this.ringGeo.dispose();
  }
}
