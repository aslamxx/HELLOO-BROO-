import * as THREE from 'three';
import type {
  AudioSpectrumFrame,
  AvatarMorphSyncInfo,
  CameraLodTier,
} from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { AvatarIntroReveal } from '../intro/awakeningIntroController';

export interface EonAvatarHandle {
  group: THREE.Group;
  hitProxy: THREE.Object3D;
  isCustomGlb: boolean;
  morphSyncInfo?: AvatarMorphSyncInfo;
  addManualRotation: (deltaYaw: number, deltaPitch?: number) => void;
  resetPose: () => void;
  getNeuralAnchors?: (out: THREE.Vector3[]) => number;
  getAvatarBounds?: (out: THREE.Box3) => THREE.Box3;
  update: (
    dt: number,
    elapsed: number,
    expr: AvatarExpressionOutput,
    spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    accentHex: string,
    reducedMotion: boolean,
    introReveal?: AvatarIntroReveal,
    cameraPos?: THREE.Vector3,
    syncMouthToVoice?: boolean
  ) => void;
  dispose: () => void;
}

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  xOff?: number;
  zOff?: number;
  /** Optional polar shape modulation fn(angleRad) -> radius multiplier */
  mod?: (theta: number) => number;
}

/**
 * Builds a smooth, continuous, UV-mapped 3D anatomical loft BufferGeometry from ordered
 * cross-section rings with optional polar sculpting modifiers (sternum groove, spine furrow,
 * cheekbone/nose contour, gastrocnemius calf taper, etc.).
 */
function createAnatomicalLoft(
  rings: LoftRing[],
  radialSegments = 36,
  capBottom = false,
  capTop = false
): THREE.BufferGeometry {
  const ringCount = rings.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const r = rings[i];
    const v = i / Math.max(1, ringCount - 1);
    const xOff = r.xOff ?? 0;
    const zOff = r.zOff ?? 0;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      // theta = 0 -> +Z (front), PI/2 -> +X (left), PI -> -Z (back), -PI/2 -> -X (right)
      const theta = u * Math.PI * 2;
      const m = r.mod ? r.mod(theta) : 1.0;
      const x = xOff + Math.sin(theta) * r.rx * m;
      const z = zOff + Math.cos(theta) * r.rz * m;
      positions.push(x, r.y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      // Outward CCW winding
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  if (capBottom && ringCount > 0) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, j, j + 1);
    }
  }

  if (capTop && ringCount > 0) {
    const last = rings[ringCount - 1];
    const base = (ringCount - 1) * cols;
    const centerIdx = positions.length / 3;
    positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    uvs.push(0.5, 1);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(centerIdx, base + j + 1, base + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a high-resolution sculpted 3D female cranium & face mesh with anatomical brow,
 * orbital recesses, nose bridge & tip, cheekbones, philtrum, upper lip contour, and soft jawline.
 * UVs are cleanly aligned so u = 0.5 faces +Z (front center of face).
 */
function createSculptedFemaleHeadGeometry(): THREE.BufferGeometry {
  const latSegs = 56;
  const lonSegs = 64;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const gauss = (x: number, mu: number, sigma: number) =>
    Math.exp(-Math.pow((x - mu) / sigma, 2));

  for (let iy = 0; iy <= latSegs; iy++) {
    const v = iy / latSegs; // 0 = bottom of chin/neck, 1 = top of crown
    const phi = (1 - v) * Math.PI; // PI at bottom -> 0 at top
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let ix = 0; ix <= lonSegs; ix++) {
      const u = ix / lonSegs; // u = 0.5 is dead front (+Z)
      const theta = (u - 0.5) * Math.PI * 2; // 0 = +Z front, +-PI = -Z back
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Base female head proportions (head height ~0.46 units, width ~0.30, depth ~0.36)
      let x = sinPhi * sinT * 0.148;
      let y = cosPhi * 0.215;
      let z = sinPhi * cosT * 0.175;

      // Narrow graceful jawline and pointed delicate chin below cheekbones
      if (y < 0.02) {
        const lowerT = THREE.MathUtils.clamp((-y + 0.02) / 0.23, 0, 1);
        const jawTaper = 1 - lowerT * lowerT * 0.34;
        x *= jawTaper;
        z *= 1 - lowerT * 0.12;
      }

      // Cranium fuller at upper back (occipital bone)
      const backWeight = Math.max(0, -cosT);
      z -= backWeight * gauss(y, 0.055, 0.13) * 0.028;
      x *= 1 + backWeight * gauss(y, 0.075, 0.12) * 0.05;

      // Sculpt facial features on the front hemisphere (cosT > 0)
      const front = Math.pow(Math.max(0, cosT), 1.35);
      if (front > 0.001) {
        // Forehead smoothness
        z += front * gauss(y, 0.115, 0.068) * gauss(theta, 0, 0.72) * 0.011;

        // Subtle brow ridge above eyes
        z += front * gauss(y, 0.052, 0.022) * gauss(Math.abs(theta), 0.36, 0.24) * 0.009;

        // Orbital eye socket recesses (gives natural shadow and seats 3D eyeballs cleanly)
        const eyeSocketL = gauss(theta, 0.34, 0.19) * gauss(y, 0.014, 0.028);
        const eyeSocketR = gauss(theta, -0.34, 0.19) * gauss(y, 0.014, 0.028);
        z -= front * (eyeSocketL + eyeSocketR) * 0.026;

        // Sculpted delicate female nose bridge, tip & nostrils
        const noseBridge = gauss(theta, 0, 0.095) * gauss(y, -0.004, 0.038);
        const noseTip = gauss(theta, 0, 0.09) * gauss(y, -0.044, 0.02);
        const nostrils = gauss(Math.abs(theta), 0.115, 0.055) * gauss(y, -0.051, 0.014);
        z += front * (noseBridge * 0.026 + noseTip * 0.036 + nostrils * 0.011);
        y -= front * noseTip * 0.005;

        // High feminine cheekbones (zygomatic arch)
        const cheek = gauss(Math.abs(theta), 0.56, 0.25) * gauss(y, -0.036, 0.042);
        z += front * cheek * 0.016;
        x += Math.sign(sinT) * front * cheek * 0.012;

        // Soft cheek hollow below cheekbones
        const cheekHollow = gauss(Math.abs(theta), 0.62, 0.22) * gauss(y, -0.105, 0.044);
        x -= Math.sign(sinT) * front * cheekHollow * 0.009;

        // Sculpted upper lip bow & subtle philtrum
        const upperLip = gauss(theta, 0, 0.21) * gauss(y, -0.088, 0.013);
        const lowerLipBase = gauss(theta, 0, 0.185) * gauss(y, -0.112, 0.014);
        const mouthParting = gauss(theta, 0, 0.21) * gauss(y, -0.10, 0.006);
        z += front * (upperLip * 0.016 + lowerLipBase * 0.013 - mouthParting * 0.01);

        // Delicate sculpted chin prominence
        const chin = gauss(theta, 0, 0.24) * gauss(y, -0.168, 0.032);
        z += front * chin * 0.018;
        y -= front * chin * 0.008;
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = lonSegs + 1;
  for (let iy = 0; iy < latSegs; iy++) {
    for (let ix = 0; ix < lonSegs; ix++) {
      const a = iy * stride + ix;
      const b = (iy + 1) * stride + ix;
      const c = (iy + 1) * stride + (ix + 1);
      const d = iy * stride + (ix + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural 1024x1024 realistic skin albedo map aligned to createSculptedFemaleHeadGeometry
 * (u = 0.5 center front, v = 0 chin -> 1 crown). Adds subtle porcelain-warm complexion,
 * delicate copper-auburn arched eyebrows, soft warm eyeshadow, lash line, rosy cheek blush,
 * and refined natural rose lips.
 */
function createFemaleFaceTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Warm fair porcelain-peach base skin tone (calibrated below bloom threshold)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#c89b86');
  baseGrad.addColorStop(0.32, '#dcb4a0');
  baseGrad.addColorStop(0.68, '#d9af9a');
  baseGrad.addColorStop(1, '#c0927d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle forehead highlight & nose bridge illumination
  const centerGlow = ctx.createRadialGradient(w * 0.5, h * 0.44, 16, w * 0.5, h * 0.48, 220);
  centerGlow.addColorStop(0, 'rgba(244, 212, 196, 0.34)');
  centerGlow.addColorStop(0.6, 'rgba(232, 192, 174, 0.14)');
  centerGlow.addColorStop(1, 'rgba(216, 174, 154, 0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, w, h);

  // Soft warm rosy cheek blush on both sides
  [-1, 1].forEach((side) => {
    const cx = w * (0.5 + side * 0.088);
    const cy = h * 0.565;
    const blush = ctx.createRadialGradient(cx, cy, 8, cx, cy, 64);
    blush.addColorStop(0, 'rgba(205, 114, 102, 0.34)');
    blush.addColorStop(0.55, 'rgba(196, 112, 100, 0.14)');
    blush.addColorStop(1, 'rgba(196, 112, 100, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fill();
  });

  // Soft copper-taupe orbital eyeshadow & upper lash shading
  [-1, 1].forEach((side) => {
    const ex = w * (0.5 + side * 0.054);
    const ey = h * 0.486;
    const shadow = ctx.createRadialGradient(ex, ey, 4, ex, ey, 38);
    shadow.addColorStop(0, 'rgba(104, 58, 48, 0.44)');
    shadow.addColorStop(0.65, 'rgba(138, 82, 68, 0.18)');
    shadow.addColorStop(1, 'rgba(138, 82, 68, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fine dark upper lash line
    ctx.strokeStyle = 'rgba(46, 22, 18, 0.78)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * 22, ey + 2);
    ctx.quadraticCurveTo(ex, ey - 10, ex + side * 24, ey + 1);
    ctx.stroke();

    // Refined arched copper-auburn eyebrows
    ctx.strokeStyle = 'rgba(116, 52, 28, 0.84)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(ex - side * 26, ey - 26);
    ctx.quadraticCurveTo(ex + side * 4, ey - 37, ex + side * 32, ey - 21);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(84, 34, 18, 0.55)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(ex - side * 23, ey - 26);
    ctx.quadraticCurveTo(ex + side * 4, ey - 36, ex + side * 28, ey - 22);
    ctx.stroke();
  });

  // Delicate nose shadow under tip & subtle nostrils
  const noseShade = ctx.createRadialGradient(w * 0.5, h * 0.578, 2, w * 0.5, h * 0.578, 24);
  noseShade.addColorStop(0, 'rgba(148, 96, 80, 0.34)');
  noseShade.addColorStop(1, 'rgba(148, 96, 80, 0)');
  ctx.fillStyle = noseShade;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.578, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  [-1, 1].forEach((side) => {
    ctx.fillStyle = 'rgba(92, 52, 42, 0.48)';
    ctx.beginPath();
    ctx.ellipse(w * (0.5 + side * 0.015), h * 0.58, 7, 3.6, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
  });

  // Refined sculpted dusty-rose natural lips (centered around v ~ 0.36 -> canvas y ~ 0.645)
  const lipCx = w * 0.5;
  const lipCy = h * 0.646;
  const lipGrad = ctx.createLinearGradient(lipCx, lipCy - 14, lipCx, lipCy + 16);
  lipGrad.addColorStop(0, '#9f4f4a');
  lipGrad.addColorStop(0.45, '#b6615b');
  lipGrad.addColorStop(0.55, '#863c3a');
  lipGrad.addColorStop(1, '#ba6b64');

  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.moveTo(lipCx - 34, lipCy + 1);
  ctx.quadraticCurveTo(lipCx - 14, lipCy - 14, lipCx, lipCy - 7);
  ctx.quadraticCurveTo(lipCx + 14, lipCy - 14, lipCx + 34, lipCy + 1);
  ctx.quadraticCurveTo(lipCx + 15, lipCy + 16, lipCx, lipCy + 15);
  ctx.quadraticCurveTo(lipCx - 15, lipCy + 16, lipCx - 34, lipCy + 1);
  ctx.closePath();
  ctx.fill();

  // Subtle lip parting line
  ctx.strokeStyle = 'rgba(72, 26, 26, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(lipCx - 31, lipCy + 1);
  ctx.quadraticCurveTo(lipCx, lipCy + 3, lipCx + 31, lipCy + 1);
  ctx.stroke();

  // Subtle metallic rose-gold dermal micro-seam along lower temples/jawline tying head to cybernetic neck
  ctx.strokeStyle = 'rgba(186, 126, 98, 0.34)';
  ctx.lineWidth = 2.2;
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + side * 0.16), h * 0.62);
    ctx.quadraticCurveTo(w * (0.5 + side * 0.13), h * 0.76, w * (0.5 + side * 0.06), h * 0.86);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural radial iris texture (warm hazel-amber with delicate neural gold-cyan limbal ring).
 */
function createIrisTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Sclera off-white
  ctx.fillStyle = '#e7dfd8';
  ctx.fillRect(0, 0, s, s);

  const cx = s * 0.5;
  const cy = s * 0.5;
  const irisR = s * 0.25;

  // Limbal outer ring
  const irisGrad = ctx.createRadialGradient(cx, cy, irisR * 0.22, cx, cy, irisR);
  irisGrad.addColorStop(0, '#140c08');
  irisGrad.addColorStop(0.36, '#7a5a32');
  irisGrad.addColorStop(0.66, '#5c6e4e');
  irisGrad.addColorStop(0.88, '#2b3e3c');
  irisGrad.addColorStop(1, '#1a2024');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Fine radial iris fibers
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(196, 152, 88, 0.34)' : 'rgba(92, 165, 162, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * irisR * 0.36, cy + Math.sin(a) * irisR * 0.36);
    ctx.lineTo(cx + Math.cos(a) * irisR * 0.9, cy + Math.sin(a) * irisR * 0.9);
    ctx.stroke();
  }

  // Deep black pupil
  ctx.fillStyle = '#09090d';
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Crisp studio catchlight
  ctx.fillStyle = 'rgba(255, 248, 240, 0.88)';
  ctx.beginPath();
  ctx.arc(cx - irisR * 0.26, cy - irisR * 0.28, irisR * 0.14, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural fine copper-auburn hair strand texture for realistic silk-like highlights on the updo.
 */
function createHairStrandTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6c2714';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * h;
    const tone = i % 4 === 0 ? '#a84722' : i % 3 === 0 ? '#8a351a' : '#4d190b';
    ctx.strokeStyle = tone;
    ctx.lineWidth = 1.2 + (i % 3) * 0.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + Math.sin(i * 0.5) * 8, w * 0.66, y - Math.cos(i * 0.4) * 8, w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  return tex;
}

function createBootContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const wide = ctx.createRadialGradient(128, 128, 10, 128, 128, 118);
  wide.addColorStop(0, 'rgba(0, 0, 5, 0.72)');
  wide.addColorStop(0.55, 'rgba(0, 0, 8, 0.32)');
  wide.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wide;
  ctx.fillRect(0, 0, 256, 256);

  [-28, 28].forEach((dx) => {
    const g = ctx.createRadialGradient(128 + dx, 130, 4, 128 + dx, 130, 34);
    g.addColorStop(0, 'rgba(0, 0, 2, 0.94)');
    g.addColorStop(0.6, 'rgba(0, 0, 4, 0.48)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a solid, museum-grade sculpted 3D female humanoid model of EON:
 * - Warm glossy ivory-porcelain anatomical armor shells (zero white-bloom blowout)
 * - Brushed metallic rose-gold sternum corset, hip harness, dorsal spinal vertebrae & filigree
 * - Recessed dark-bronze cybernetic joints & flexible braided neural conduits
 * - Sculpted 3D female head/face with blinking 3D eyelids, luminous hazel eyes,
 *   articulated 3D moving jaw/lips for live speech, and volumetric copper-auburn chignon updo
 * - True 360° solid geometry with real shadows, real Reflector mirror reflection,
 *   and zero 2D image crossfade/dissolve artifacts during rotation.
 */
export function createEonProceduralAvatar(_isSoftwareGl: boolean): EonAvatarHandle {
  const root = new THREE.Group();
  root.position.set(0, 0.168, 0);

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // --- Calibrated PBR Materials (all below bloom threshold 0.94 so zero white washout) ---
  const porcelainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xd7cdc0),
      roughness: 0.17,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.9,
      envMapIntensity: 0.82,
    })
  );

  const porcelainInsetMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xc5b8a8),
      roughness: 0.24,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.78,
    })
  );

  const roseGoldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xc8896a),
      roughness: 0.2,
      metalness: 0.91,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.15,
    })
  );

  const darkBronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x2c201e),
      roughness: 0.34,
      metalness: 0.8,
      envMapIntensity: 0.92,
    })
  );

  const conduitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x3a2e2b),
      roughness: 0.4,
      metalness: 0.72,
      envMapIntensity: 0.85,
    })
  );

  const faceTex = createFemaleFaceTexture();
  const irisTex = createIrisTexture();
  const hairTex = createHairStrandTexture();
  disposables.push(faceTex, irisTex, hairTex);

  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: faceTex,
      color: new THREE.Color(0xf6e6dc),
      roughness: 0.44,
      metalness: 0.01,
      sheen: 0.34,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xf4c4ae),
      clearcoat: 0.06,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.55,
    })
  );

  const plainSkinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xd7ae9a),
      roughness: 0.45,
      metalness: 0.01,
      sheen: 0.32,
      sheenColor: new THREE.Color(0xf0bfa8),
      envMapIntensity: 0.52,
    })
  );

  const lipMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xb25f58),
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.45,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.65,
    })
  );

  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: irisTex,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.05,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: hairTex,
      color: new THREE.Color(0x9a3d1c),
      roughness: 0.42,
      metalness: 0.08,
      sheen: 0.82,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0xe0763e),
      envMapIntensity: 0.72,
    })
  );

  const neuralCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x22d3ee),
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.2,
    })
  );

  const addSolid = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: [number, number, number],
    rot?: [number, number, number],
    scale?: [number, number, number]
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addTube = (
    parent: THREE.Object3D,
    pts: Array<[number, number, number]>,
    radius: number,
    mat: THREE.Material,
    tubularSegs = 24,
    radialSegs = 8
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const geo = trackGeo(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false));
    return addSolid(parent, geo, mat);
  };

  // --- Root Articulated Hierarchy (Total sculpted height ~4.18 units) ---
  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  const bodyRoot = new THREE.Group();
  modelPivot.add(bodyRoot);

  // ============================================================================
  // 1. LOWER BODY: HIPS, PELVIS, GLUTES, SCULPTED LEGS & HIGH-HEELED BOOTS
  // ============================================================================
  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, 2.04, 0);
  bodyRoot.add(hipsGroup);

  // Continuous sculpted pelvis & lower abdomen porcelain armor
  const pelvisGeo = trackGeo(
    createAnatomicalLoft(
      [
        { y: -0.24, rx: 0.125, rz: 0.13, zOff: -0.005 },
        {
          y: -0.15,
          rx: 0.275,
          rz: 0.225,
          zOff: -0.02,
          mod: (t) => 1 + Math.max(0, -Math.cos(t)) * 0.12 * Math.pow(Math.sin(t), 2) - Math.pow(Math.max(0, -Math.cos(t)), 5) * 0.11,
        },
        {
          y: -0.03,
          rx: 0.345,
          rz: 0.245,
          zOff: -0.025,
          mod: (t) => 1 + Math.max(0, -Math.cos(t)) * 0.14 * (0.4 + 0.6 * Math.sin(t) * Math.sin(t)) - Math.pow(Math.max(0, -Math.cos(t)), 6) * 0.12,
        },
        {
          y: 0.10,
          rx: 0.325,
          rz: 0.215,
          zOff: -0.015,
          mod: (t) => 1 + Math.max(0, -Math.cos(t)) * 0.06,
        },
        { y: 0.24, rx: 0.245, rz: 0.175, zOff: -0.006 },
      ],
      40,
      true,
      false
    )
  );
  addSolid(hipsGroup, pelvisGeo, porcelainMat);

  // Sculpted paired porcelain gluteal armor shells on back (matches rear turnaround!)
  const gluteGeo = trackGeo(new THREE.SphereGeometry(0.175, 28, 22));
  ([-1, 1] as const).forEach((side) => {
    addSolid(hipsGroup, gluteGeo, porcelainMat, [side * 0.145, -0.075, -0.105], [0.12, 0, side * -0.08], [0.98, 1.05, 0.96]);
    // Rose-gold hip-crest & inguinal mechanical harness bands (front & back)
    addTube(
      hipsGroup,
      [
        [side * 0.02, -0.22, 0.14],
        [side * 0.15, -0.08, 0.205],
        [side * 0.285, 0.07, 0.145],
        [side * 0.345, 0.14, 0.0],
        [side * 0.305, 0.06, -0.165],
        [side * 0.17, -0.17, -0.225],
        [side * 0.02, -0.19, -0.16],
      ],
      0.019,
      roseGoldMat,
      36,
      10
    );
    // Dark recessed hip-joint trim line
    addTube(
      hipsGroup,
      [
        [side * 0.04, -0.2, 0.152],
        [side * 0.16, -0.06, 0.21],
        [side * 0.28, 0.08, 0.12],
      ],
      0.011,
      darkBronzeMat,
      18,
      8
    );
    // Lateral waist braided intake conduits
    addTube(
      hipsGroup,
      [
        [side * 0.225, 0.22, -0.08],
        [side * 0.315, 0.32, -0.12],
        [side * 0.24, 0.42, -0.06],
      ],
      0.013,
      conduitMat,
      18,
      8
    );
  });

  // --- Sculpted Legs (Left & Right, standing cleanly from y = 0 up to hip sockets at y = 1.98) ---
  const createLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.175, 1.98, 0);
    bodyRoot.add(legGroup);

    // Sculpted upper thigh (high-craft anatomical taper from hip down to knee)
    const thighGeo = trackGeo(
      createAnatomicalLoft(
        [
          { y: -0.92, rx: 0.095, rz: 0.098, xOff: side * -0.022, zOff: 0.006 },
          { y: -0.76, rx: 0.118, rz: 0.124, xOff: side * -0.018, zOff: 0.01 },
          { y: -0.52, rx: 0.148, rz: 0.158, xOff: side * -0.008, zOff: 0.014 },
          { y: -0.26, rx: 0.172, rz: 0.178, xOff: side * 0.01, zOff: 0.006 },
          { y: -0.06, rx: 0.176, rz: 0.184, xOff: side * 0.015, zOff: -0.008 },
          { y: 0.08, rx: 0.145, rz: 0.155, xOff: side * -0.01, zOff: -0.01 },
        ],
        34,
        true,
        true
      )
    );
    addSolid(legGroup, thighGeo, porcelainMat);

    // Sweeping outer-thigh rose-gold metallic blade strip & front seam
    addTube(
      legGroup,
      [
        [side * 0.175, -0.12, 0.03],
        [side * 0.158, -0.38, 0.045],
        [side * 0.118, -0.68, 0.03],
        [side * 0.075, -0.89, 0.045],
      ],
      0.017,
      roseGoldMat,
      24,
      8
    );
    addTube(
      legGroup,
      [
        [side * -0.015, -0.14, 0.168],
        [side * -0.02, -0.48, 0.156],
        [side * -0.022, -0.86, 0.104],
      ],
      0.007,
      roseGoldMat,
      18,
      6
    );
    // Rear thigh rose-gold seam
    addTube(
      legGroup,
      [
        [side * 0.01, -0.14, -0.172],
        [side * -0.01, -0.48, -0.146],
        [side * -0.022, -0.88, -0.095],
      ],
      0.008,
      roseGoldMat,
      18,
      6
    );

    // Articulated Knee Assembly (bronze inner hinge + rose-gold patella arch + ivory cap)
    const kneeY = -0.94;
    const kneeX = side * -0.022;
    addSolid(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.084, 0.082, 0.135, 22)),
      darkBronzeMat,
      [kneeX, kneeY, 0.005],
      [0, 0, Math.PI / 2]
    );
    addSolid(
      legGroup,
      trackGeo(new THREE.SphereGeometry(0.088, 22, 18)),
      porcelainMat,
      [kneeX, kneeY - 0.01, 0.048],
      undefined,
      [0.92, 1.05, 0.78]
    );
    // Upper & lower rose-gold knee guard collars
    addSolid(
      legGroup,
      trackGeo(new THREE.TorusGeometry(0.096, 0.014, 10, 28, Math.PI * 1.15)),
      roseGoldMat,
      [kneeX, kneeY + 0.06, 0.02],
      [Math.PI * 0.45, 0, -Math.PI * 0.08]
    );
    addSolid(
      legGroup,
      trackGeo(new THREE.TorusGeometry(0.088, 0.014, 10, 28, Math.PI * 1.15)),
      roseGoldMat,
      [kneeX, kneeY - 0.075, 0.018],
      [Math.PI * 0.55, 0, -Math.PI * 0.08]
    );

    // Sculpted Lower Leg / Calf (anatomical gastrocnemius silhouette down to slender ankle)
    const calfGeo = trackGeo(
      createAnatomicalLoft(
        [
          { y: -1.78, rx: 0.056, rz: 0.064, xOff: side * -0.025, zOff: -0.014 },
          { y: -1.62, rx: 0.068, rz: 0.08, xOff: side * -0.024, zOff: -0.022 },
          { y: -1.38, rx: 0.104, rz: 0.122, xOff: side * -0.018, zOff: -0.028 },
          { y: -1.16, rx: 0.112, rz: 0.126, xOff: side * -0.016, zOff: -0.018 },
          { y: -0.98, rx: 0.092, rz: 0.098, xOff: side * -0.022, zOff: 0.002 },
        ],
        32,
        true,
        true
      )
    );
    addSolid(legGroup, calfGeo, porcelainMat);

    // Rose-gold anterior shin crest & Achilles ridge
    addTube(
      legGroup,
      [
        [kneeX, -1.03, 0.098],
        [side * -0.018, -1.24, 0.104],
        [side * -0.022, -1.56, 0.064],
        [side * -0.025, -1.78, 0.052],
      ],
      0.013,
      roseGoldMat,
      20,
      8
    );
    addTube(
      legGroup,
      [
        [kneeX, -1.01, -0.092],
        [side * -0.018, -1.32, -0.148],
        [side * -0.025, -1.76, -0.082],
      ],
      0.009,
      roseGoldMat,
      18,
      6
    );

    // Sculpted High-Heeled Cybernetic Porcelain & Rose-Gold Boot (resting cleanly at y = -1.98 -> world y = 0!)
    const footX = side * -0.026;
    // Foot instep/vamp
    const bootUpperGeo = trackGeo(
      createAnatomicalLoft(
        [
          { y: -1.98, rx: 0.074, rz: 0.12, xOff: footX, zOff: 0.078 },
          { y: -1.93, rx: 0.072, rz: 0.135, xOff: footX, zOff: 0.068 },
          { y: -1.86, rx: 0.062, rz: 0.098, xOff: footX, zOff: 0.028 },
          { y: -1.77, rx: 0.06, rz: 0.072, xOff: footX, zOff: -0.01 },
        ],
        24,
        true,
        true
      )
    );
    addSolid(legGroup, bootUpperGeo, porcelainMat);

    // Sleek metallic rose-gold ankle collar & heel counter
    addSolid(
      legGroup,
      trackGeo(new THREE.TorusGeometry(0.064, 0.011, 10, 24)),
      roseGoldMat,
      [footX, -1.78, -0.008],
      [Math.PI / 2, 0, 0]
    );
    // Slender metallic stiletto heel resting cleanly on plinth (y = -1.98)
    addSolid(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.024, 0.011, 0.16, 14)),
      roseGoldMat,
      [footX, -1.9, -0.062],
      [0.1, 0, 0]
    );
    // Thin sole plate at y = -1.976
    addSolid(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.072, 0.074, 0.016, 20)),
      darkBronzeMat,
      [footX, -1.972, 0.088],
      undefined,
      [1.0, 1.0, 1.48]
    );

    return legGroup;
  };

  createLeg(-1);
  createLeg(1);

  // ============================================================================
  // 2. UPPER TORSO: HOURGLASS WAIST, RIBCAGE, BUST, ROSE-GOLD CORSET & DORSAL SPINE
  // ============================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.24, 0); // local to hipsGroup -> world y = 2.28
  hipsGroup.add(torsoGroup);

  // Continuous sculpted porcelain torso (waist -> ribcage -> upper chest -> clavicles)
  const torsoGeo = trackGeo(
    createAnatomicalLoft(
      [
        { y: -0.04, rx: 0.248, rz: 0.175, zOff: -0.006 },
        { y: 0.14, rx: 0.212, rz: 0.158, zOff: -0.004 }, // slender waist at world y ~ 2.42
        { y: 0.34, rx: 0.248, rz: 0.182, zOff: 0.004 },
        {
          y: 0.56,
          rx: 0.295,
          rz: 0.212,
          zOff: 0.012,
          // Subtle central sternal valley & spinal furrow
          mod: (t) => 1 - Math.pow(Math.max(0, Math.cos(t)), 8) * 0.08 - Math.pow(Math.max(0, -Math.cos(t)), 8) * 0.08,
        },
        {
          y: 0.78,
          rx: 0.335,
          rz: 0.215,
          zOff: 0.006,
          mod: (t) => 1 - Math.pow(Math.max(0, -Math.cos(t)), 8) * 0.09,
        },
        { y: 0.96, rx: 0.365, rz: 0.185, zOff: -0.008 }, // shoulders at world y ~ 3.24
        { y: 1.08, rx: 0.22, rz: 0.135, zOff: -0.014 },
        { y: 1.15, rx: 0.112, rz: 0.105, zOff: -0.012 }, // base of neck at world y ~ 3.43
      ],
      44,
      false,
      true
    )
  );
  addSolid(torsoGroup, torsoGeo, porcelainMat);

  // Sculpted paired glossy ivory porcelain bust shells seamlessly contoured into chest
  const bustGeo = trackGeo(new THREE.SphereGeometry(0.152, 32, 26));
  ([-1, 1] as const).forEach((side) => {
    addSolid(
      torsoGroup,
      bustGeo,
      porcelainMat,
      [side * 0.136, 0.68, 0.132],
      [0.14, side * 0.22, 0],
      [0.98, 0.95, 0.94]
    );
    // Delicate rose-gold under-bust & outer-ribcage corset arcs
    addTube(
      torsoGroup,
      [
        [side * 0.015, 0.62, 0.222],
        [side * 0.12, 0.53, 0.238],
        [side * 0.245, 0.57, 0.155],
        [side * 0.315, 0.72, 0.055],
        [side * 0.35, 0.92, 0.03],
      ],
      0.014,
      roseGoldMat,
      28,
      8
    );
    // Clavicle & upper-chest filigree arch sweeping from throat to shoulder
    addTube(
      torsoGroup,
      [
        [side * 0.015, 0.96, 0.155],
        [side * 0.125, 1.01, 0.138],
        [side * 0.265, 1.03, 0.088],
        [side * 0.38, 0.98, 0.01],
      ],
      0.015,
      roseGoldMat,
      24,
      8
    );
    // Waist hourglass rose-gold corset frame ribs
    addTube(
      torsoGroup,
      [
        [side * 0.02, -0.06, 0.188],
        [side * 0.135, 0.14, 0.168],
        [side * 0.185, 0.38, 0.188],
        [side * 0.095, 0.56, 0.232],
      ],
      0.016,
      roseGoldMat,
      24,
      8
    );
    // Sculpted rear porcelain scapula wing & rose-gold rim (back view craftsmanship!)
    addSolid(
      torsoGroup,
      trackGeo(new THREE.SphereGeometry(0.14, 24, 18)),
      porcelainInsetMat,
      [side * 0.175, 0.78, -0.128],
      [-0.12, side * -0.25, side * 0.18],
      [0.92, 1.24, 0.54]
    );
    addTube(
      torsoGroup,
      [
        [side * 0.05, 0.96, -0.165],
        [side * 0.195, 0.95, -0.178],
        [side * 0.285, 0.76, -0.165],
        [side * 0.17, 0.52, -0.195],
        [side * 0.06, 0.34, -0.18],
      ],
      0.014,
      roseGoldMat,
      28,
      8
    );
  });

  // Ornate central sternum rose-gold biomechanical spine/corset plate on front
  const sternumGeo = trackGeo(
    createAnatomicalLoft(
      [
        { y: -0.12, rx: 0.018, rz: 0.022, zOff: 0.178 },
        { y: 0.06, rx: 0.055, rz: 0.026, zOff: 0.166 },
        { y: 0.24, rx: 0.072, rz: 0.024, zOff: 0.165 },
        { y: 0.44, rx: 0.088, rz: 0.025, zOff: 0.182 },
        { y: 0.64, rx: 0.044, rz: 0.028, zOff: 0.205 },
        { y: 0.88, rx: 0.062, rz: 0.024, zOff: 0.175 },
        { y: 1.04, rx: 0.048, rz: 0.022, zOff: 0.132 },
      ],
      18,
      true,
      true
    )
  );
  addSolid(torsoGroup, sternumGeo, roseGoldMat);

  // Subtle recessed luminous neural sternum core gem (pulses gently when speaking/thinking)
  const sternumCore = addSolid(
    torsoGroup,
    trackGeo(new THREE.OctahedronGeometry(0.036, 1)),
    neuralCoreMat,
    [0, 0.78, 0.214],
    undefined,
    [0.75, 1.35, 0.45]
  );

  // Intricate 11-segment Sculpted Rose-Gold Dorsal Spinal Vertebrae Column on Back!
  const vertebraGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.056, 0.055));
  const vertebraPinGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.022, 0.062, 10));
  for (let i = 0; i < 11; i++) {
    const t = i / 10; // 0 = lower lumbar -> 1 = upper cervical nape
    const y = -0.02 + t * 1.18;
    const zCurve = -0.175 - Math.sin(t * Math.PI) * 0.048 + Math.sin(t * Math.PI * 2) * 0.018;
    const widthScale = 0.65 + Math.sin(t * Math.PI * 0.85) * 0.6;
    addSolid(
      torsoGroup,
      vertebraGeo,
      roseGoldMat,
      [0, y, zCurve],
      [0.24, 0, 0],
      [widthScale, 0.88, 0.82]
    );
    addSolid(
      torsoGroup,
      vertebraPinGeo,
      darkBronzeMat,
      [0, y, zCurve - 0.018],
      [Math.PI / 2, 0, 0],
      [0.8, 0.8, 0.8]
    );
  }

  // ============================================================================
  // 3. ARTICULATED ARMS, SHOULDERS, ELBOWS, HANDS & BRAIDED CONDUITS
  // ============================================================================
  interface ArmRig {
    shoulderGroup: THREE.Group;
    forearmGroup: THREE.Group;
    handGroup: THREE.Group;
  }

  const createArm = (side: -1 | 1): ArmRig => {
    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(side * 0.395, 0.96, -0.01);
    torsoGroup.add(shoulderGroup);

    // Sculpted glossy porcelain deltoid pauldron + rose-gold filigree cap + bronze socket
    addSolid(
      shoulderGroup,
      trackGeo(new THREE.SphereGeometry(0.118, 26, 20)),
      darkBronzeMat,
      [0, 0, 0]
    );
    addSolid(
      shoulderGroup,
      trackGeo(new THREE.SphereGeometry(0.132, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      porcelainMat,
      [side * 0.018, 0.015, 0],
      [0, 0, side * -0.45],
      [1.04, 1.08, 0.96]
    );
    addSolid(
      shoulderGroup,
      trackGeo(new THREE.TorusGeometry(0.118, 0.014, 10, 26)),
      roseGoldMat,
      [side * 0.025, -0.055, 0],
      [Math.PI * 0.5, side * 0.35, 0]
    );

    // Sculpted upper arm (bicep/tricep contour)
    const upperArmGeo = trackGeo(
      createAnatomicalLoft(
        [
          { y: -0.62, rx: 0.068, rz: 0.072 },
          { y: -0.42, rx: 0.082, rz: 0.088 },
          { y: -0.18, rx: 0.095, rz: 0.098 },
          { y: -0.03, rx: 0.102, rz: 0.104 },
        ],
        24,
        true,
        true
      )
    );
    addSolid(shoulderGroup, upperArmGeo, porcelainMat, [side * 0.035, 0, 0]);

    // Delicate hanging cybernetic shoulder-to-elbow conduit loop (signature silhouette detail!)
    addTube(
      shoulderGroup,
      [
        [side * 0.11, -0.06, -0.02],
        [side * 0.215, -0.28, -0.045],
        [side * 0.135, -0.56, -0.015],
      ],
      0.013,
      conduitMat,
      20,
      8
    );

    // Articulated Forearm Group pivoted at elbow
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(side * 0.035, -0.64, 0);
    shoulderGroup.add(forearmGroup);

    // Rose-gold + dark-bronze mechanical elbow joint
    addSolid(
      forearmGroup,
      trackGeo(new THREE.SphereGeometry(0.074, 20, 16)),
      darkBronzeMat
    );
    addSolid(
      forearmGroup,
      trackGeo(new THREE.TorusGeometry(0.076, 0.013, 10, 24)),
      roseGoldMat,
      [0, 0.02, 0.01],
      [Math.PI * 0.45, 0, 0]
    );

    // Sculpted tapered porcelain forearm
    const forearmGeo = trackGeo(
      createAnatomicalLoft(
        [
          { y: -0.58, rx: 0.044, rz: 0.048 },
          { y: -0.38, rx: 0.06, rz: 0.066 },
          { y: -0.16, rx: 0.076, rz: 0.08 },
          { y: -0.02, rx: 0.068, rz: 0.072 },
        ],
        24,
        true,
        true
      )
    );
    addSolid(forearmGroup, forearmGeo, porcelainMat);

    // Rose-gold dorsal forearm ridge & ornate wrist cuff
    addTube(
      forearmGroup,
      [
        [side * 0.055, -0.04, -0.025],
        [side * 0.058, -0.28, -0.028],
        [side * 0.042, -0.55, -0.015],
      ],
      0.011,
      roseGoldMat,
      16,
      8
    );
    addSolid(
      forearmGroup,
      trackGeo(new THREE.TorusGeometry(0.05, 0.011, 10, 22)),
      roseGoldMat,
      [0, -0.57, 0],
      [Math.PI / 2, 0, 0]
    );

    // Articulated Sculpted Hand & Curved Cybernetic Fingers
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.6, 0);
    forearmGroup.add(handGroup);

    // Sculpted palm
    addSolid(
      handGroup,
      trackGeo(new THREE.BoxGeometry(0.072, 0.115, 0.036)),
      porcelainMat,
      [0, -0.055, 0.004],
      undefined,
      [1.0, 1.0, 1.0]
    );
    addSolid(
      handGroup,
      trackGeo(new THREE.SphereGeometry(0.042, 16, 12)),
      roseGoldMat,
      [0, -0.01, 0],
      undefined,
      [0.95, 0.6, 0.72]
    );

    // 4 curved articulated fingers + opposable thumb
    const fingerSpecs = [
      { x: side * -0.028, len: 0.105, curl: 0.24 },
      { x: side * -0.01, len: 0.118, curl: 0.28 },
      { x: side * 0.009, len: 0.112, curl: 0.34 },
      { x: side * 0.027, len: 0.092, curl: 0.42 },
    ];
    for (const f of fingerSpecs) {
      addTube(
        handGroup,
        [
          [f.x, -0.105, 0.004],
          [f.x * 1.04, -0.105 - f.len * 0.55, 0.012 + f.curl * 0.02],
          [f.x * 0.92, -0.105 - f.len, 0.025 + f.curl * 0.055],
        ],
        0.0095,
        porcelainInsetMat,
        10,
        7
      );
      // Knuckle rose-gold ring
      addSolid(
        handGroup,
        trackGeo(new THREE.SphereGeometry(0.011, 8, 8)),
        roseGoldMat,
        [f.x, -0.108, 0.005]
      );
    }
    // Opposable thumb
    addTube(
      handGroup,
      [
        [side * -0.036, -0.042, 0.016],
        [side * -0.068, -0.088, 0.036],
        [side * -0.062, -0.132, 0.052],
      ],
      0.0115,
      porcelainInsetMat,
      10,
      7
    );

    return { shoulderGroup, forearmGroup, handGroup };
  };

  const leftArm = createArm(1);
  const rightArm = createArm(-1);
  // Natural relaxed A-pose rest stance matching the turnaround sheet
  leftArm.shoulderGroup.rotation.set(0.04, 0, 0.27);
  leftArm.forearmGroup.rotation.set(-0.14, 0, -0.06);
  rightArm.shoulderGroup.rotation.set(0.04, 0, -0.27);
  rightArm.forearmGroup.rotation.set(-0.14, 0, 0.06);

  // ============================================================================
  // 4. NECK, SCULPTED 3D FEMALE HEAD, EYES, BLINKING EYELIDS, SPEAKING JAW & HAIR
  // ============================================================================
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.13, -0.01); // world y ~ 3.41
  torsoGroup.add(neckGroup);

  // Ornate cybernetic neck column (porcelain inner core + vertical rose-gold tendon filigree)
  const neckGeo = trackGeo(
    createAnatomicalLoft(
      [
        { y: -0.03, rx: 0.114, rz: 0.106 },
        { y: 0.07, rx: 0.09, rz: 0.09 },
        { y: 0.19, rx: 0.084, rz: 0.086 },
        { y: 0.28, rx: 0.096, rz: 0.102 },
      ],
      28,
      false,
      false
    )
  );
  addSolid(neckGroup, neckGeo, porcelainMat);

  // Rose-gold vertical neck filigree tendons (6 sculpted ribs around throat & nape)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const s = Math.sin(a);
    const c = Math.cos(a);
    addTube(
      neckGroup,
      [
        [s * 0.115, -0.02, c * 0.108],
        [s * 0.091, 0.11, c * 0.092],
        [s * 0.094, 0.24, c * 0.098],
      ],
      0.009,
      roseGoldMat,
      14,
      6
    );
  }
  // Subtle throat vocal resonance ring
  const throatRing = addSolid(
    neckGroup,
    trackGeo(new THREE.TorusGeometry(0.089, 0.006, 8, 28)),
    neuralCoreMat,
    [0, 0.12, 0.004],
    [Math.PI / 2, 0, 0]
  );

  // Sculpted 3D Female Head Pivot (centered around world y ~ 3.84)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.42, 0.018);
  neckGroup.add(headGroup);

  const headGeo = trackGeo(createSculptedFemaleHeadGeometry());
  addSolid(headGroup, headGeo, skinMat);

  // Sculpted 3D Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.038, 16, 14));
  ([-1, 1] as const).forEach((side) => {
    addSolid(
      headGroup,
      earGeo,
      plainSkinMat,
      [side * 0.142, -0.015, -0.012],
      [0.08, side * 0.28, side * -0.14],
      [0.42, 1.25, 0.72]
    );
  });

  // Realistic 3D Eyes + Articulated 3D Blinking Eyelids
  const eyeBallGeo = trackGeo(new THREE.SphereGeometry(0.0235, 22, 18));
  const eyelidGeo = trackGeo(
    new THREE.SphereGeometry(0.0258, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)
  );
  const eyelids: THREE.Object3D[] = [];
  const eyes: THREE.Object3D[] = [];

  ([-1, 1] as const).forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.053, 0.012, 0.132);
    headGroup.add(eyeSocket);

    const eyeMesh = new THREE.Mesh(eyeBallGeo, eyeMat);
    // Orient iris texture center (+Z) directly forward
    eyeMesh.rotation.y = -Math.PI * 0.5;
    eyeSocket.add(eyeMesh);
    eyes.push(eyeMesh);

    // Upper eyelid pivot that rotates smoothly down to close over eye during blinks!
    const lidPivot = new THREE.Group();
    const lidMesh = new THREE.Mesh(eyelidGeo, plainSkinMat);
    lidMesh.rotation.x = -0.32;
    lidPivot.add(lidMesh);
    eyeSocket.add(lidPivot);
    eyelids.push(lidPivot);
  });

  // Articulated 3D Speaking Lower Jaw & Sculpted Rose Lip Assembly!
  // Rotates gently around the mandibular hinge when EON speaks so her 3D mouth genuinely moves!
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.072, 0.055);
  headGroup.add(jawGroup);

  // Subtle dark inner-mouth recess revealed cleanly when lower jaw opens
  const mouthCavity = addSolid(
    headGroup,
    trackGeo(new THREE.SphereGeometry(0.036, 16, 12)),
    darkBronzeMat,
    [0, -0.098, 0.128],
    undefined,
    [1.15, 0.42, 0.55]
  );

  // Sculpted 3D lower lip & chin cap moving with jawGroup
  const lowerLipGeo = trackGeo(new THREE.CapsuleGeometry(0.011, 0.044, 8, 16));
  addSolid(
    jawGroup,
    lowerLipGeo,
    lipMat,
    [0, -0.036, 0.096],
    [0, 0, Math.PI / 2],
    [1.0, 1.0, 0.78]
  );
  // Upper lip subtle 3D sculpted volume (fixed on headGroup)
  const upperLipGeo = trackGeo(new THREE.CapsuleGeometry(0.01, 0.046, 8, 16));
  addSolid(
    headGroup,
    upperLipGeo,
    lipMat,
    [0, -0.09, 0.153],
    [0, 0, Math.PI / 2],
    [1.0, 1.0, 0.72]
  );
  // Subtle sculpted chin-shell extension attached to jaw so lower chin tracks speech naturally
  addSolid(
    jawGroup,
    trackGeo(new THREE.SphereGeometry(0.058, 18, 14)),
    plainSkinMat,
    [0, -0.088, 0.072],
    undefined,
    [1.1, 0.85, 0.88]
  );

  // --- Volumetric Sculpted Copper-Auburn Hair Updo (Chignon Bun + Swept Waves + Face-Framing Curls) ---
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  // Base contoured scalp/crown hair cap
  const hairCapGeo = trackGeo(
    new THREE.SphereGeometry(0.168, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.62)
  );
  addSolid(hairGroup, hairCapGeo, hairMat, [0, 0.048, -0.022], [-0.28, 0, 0], [1.0, 1.04, 1.12]);

  // High volumetric braided chignon bun at crown/back (iconic turnaround silhouette!)
  addSolid(
    hairGroup,
    trackGeo(new THREE.SphereGeometry(0.118, 28, 22)),
    hairMat,
    [0, 0.185, -0.092],
    [-0.25, 0, 0],
    [1.14, 0.92, 1.05]
  );
  // Twisted chignon coil wraps around the bun
  addSolid(
    hairGroup,
    trackGeo(new THREE.TorusGeometry(0.098, 0.036, 12, 28)),
    hairMat,
    [0, 0.175, -0.095],
    [1.18, 0.14, 0.2]
  );
  addSolid(
    hairGroup,
    trackGeo(new THREE.TorusGeometry(0.076, 0.032, 12, 24)),
    hairMat,
    [0.012, 0.228, -0.086],
    [1.35, -0.18, 0.35]
  );

  // Sculpted sweeping crown & temple hair waves flowing gracefully back into the chignon
  const hairWavePaths: Array<{ pts: Array<[number, number, number]>; r: number }> = [
    // Front hairline soft swept crest
    {
      pts: [
        [-0.125, 0.085, 0.082],
        [-0.07, 0.178, 0.095],
        [0.02, 0.218, 0.052],
        [0.04, 0.215, -0.055],
      ],
      r: 0.038,
    },
    {
      pts: [
        [0.125, 0.085, 0.082],
        [0.078, 0.176, 0.092],
        [-0.015, 0.215, 0.048],
        [-0.04, 0.212, -0.06],
      ],
      r: 0.036,
    },
    // Swept temple-to-bun waves (both sides)
    {
      pts: [
        [-0.146, 0.045, 0.048],
        [-0.158, 0.115, -0.025],
        [-0.105, 0.182, -0.092],
        [-0.02, 0.195, -0.125],
      ],
      r: 0.034,
    },
    {
      pts: [
        [0.146, 0.045, 0.048],
        [0.158, 0.115, -0.025],
        [0.105, 0.182, -0.092],
        [0.02, 0.195, -0.125],
      ],
      r: 0.034,
    },
    // Nape-to-bun upward sweeps (clean rear neckline)
    {
      pts: [
        [-0.085, -0.075, -0.125],
        [-0.105, 0.035, -0.165],
        [-0.065, 0.145, -0.152],
        [0.0, 0.185, -0.115],
      ],
      r: 0.036,
    },
    {
      pts: [
        [0.085, -0.075, -0.125],
        [0.105, 0.035, -0.165],
        [0.065, 0.145, -0.152],
        [0.0, 0.185, -0.115],
      ],
      r: 0.036,
    },
    {
      pts: [
        [0.0, -0.088, -0.135],
        [0.0, 0.03, -0.182],
        [0.0, 0.15, -0.155],
      ],
      r: 0.042,
    },
    // Delicate loose face-framing auburn curls around temples & jawline
    {
      pts: [
        [-0.138, 0.055, 0.068],
        [-0.158, -0.015, 0.065],
        [-0.145, -0.088, 0.048],
        [-0.154, -0.142, 0.034],
      ],
      r: 0.012,
    },
    {
      pts: [
        [0.138, 0.055, 0.068],
        [0.158, -0.015, 0.065],
        [0.145, -0.088, 0.048],
        [0.154, -0.142, 0.034],
      ],
      r: 0.012,
    },
    // Soft wispy nape tendrils
    {
      pts: [
        [-0.095, -0.045, -0.115],
        [-0.112, -0.115, -0.095],
        [-0.098, -0.168, -0.08],
      ],
      r: 0.01,
    },
    {
      pts: [
        [0.095, -0.045, -0.115],
        [0.112, -0.115, -0.095],
        [0.098, -0.168, -0.08],
      ],
      r: 0.01,
    },
  ];

  for (const w of hairWavePaths) {
    addTube(hairGroup, w.pts, w.r, hairMat, 22, 10);
  }

  // ============================================================================
  // 5. LIVE 3D NEURAL ANCHOR SOCKETS (Tether Synaptic Nebula Network to EON's body!)
  // ============================================================================
  const neuralAnchors: THREE.Object3D[] = [];
  const registerAnchor = (parent: THREE.Object3D, pos: [number, number, number]) => {
    const socket = new THREE.Object3D();
    socket.position.set(pos[0], pos[1], pos[2]);
    parent.add(socket);
    neuralAnchors.push(socket);
  };

  registerAnchor(headGroup, [0, 0.28, -0.04]);       // 0: Crown Apex
  registerAnchor(torsoGroup, [-0.42, 0.98, -0.02]);  // 1: Right Shoulder Conduit
  registerAnchor(torsoGroup, [0.42, 0.98, -0.02]);   // 2: Left Shoulder Conduit
  registerAnchor(torsoGroup, [0, 0.78, 0.22]);       // 3: Sternum Neural Core
  registerAnchor(torsoGroup, [0, 0.88, -0.22]);      // 4: Upper Dorsal Spine
  registerAnchor(torsoGroup, [0, 0.42, -0.22]);      // 5: Mid Dorsal Spine
  registerAnchor(hipsGroup, [-0.33, 0.14, -0.06]);   // 6: Right Hip Conduit
  registerAnchor(hipsGroup, [0.33, 0.14, -0.06]);    // 7: Left Hip Conduit

  // ============================================================================
  // 6. RAYCAST PROXY, BOOT SHADOW, PLINTH RINGS, VITRUVIAN HALO & VOICE FX
  // ============================================================================
  const hitProxyGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.58, 4.18, 16));
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.set(0, 2.09, 0);
  hitProxy.userData = { isEonAvatar: true };
  root.add(hitProxy);

  // Grounded Dual-Boot Contact Shadow directly beneath her heels on the obsidian plinth
  const bootShadowTex = createBootContactShadowTexture();
  disposables.push(bootShadowTex);
  const bootShadowGeo = trackGeo(new THREE.PlaneGeometry(1.55, 1.25));
  const bootShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: bootShadowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  const bootShadow = new THREE.Mesh(bootShadowGeo, bootShadowMat);
  bootShadow.rotation.x = -Math.PI / 2;
  bootShadow.position.y = 0.004;
  modelPivot.add(bootShadow);

  // Precision rose-gold & electric-cyan holographic rings framing her boots
  const baseRingInnerGeo = trackGeo(new THREE.RingGeometry(0.56, 0.595, 72));
  const baseRingOuterGeo = trackGeo(new THREE.RingGeometry(0.9, 0.925, 72));
  const baseRingInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd29273),
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const baseRingOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x22d3ee),
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const baseRingInner = new THREE.Mesh(baseRingInnerGeo, baseRingInnerMat);
  baseRingInner.rotation.x = -Math.PI / 2;
  baseRingInner.position.y = 0.008;
  const baseRingOuter = new THREE.Mesh(baseRingOuterGeo, baseRingOuterMat);
  baseRingOuter.rotation.x = -Math.PI / 2;
  baseRingOuter.position.y = 0.014;
  root.add(baseRingInner, baseRingOuter);

  // Soft volumetric holographic back-aura unifying EON's silhouette with the glowing cosmic nebula
  const auraCanvas = document.createElement('canvas');
  auraCanvas.width = 256;
  auraCanvas.height = 256;
  const auraCtx = auraCanvas.getContext('2d');
  if (auraCtx) {
    const grad = auraCtx.createRadialGradient(128, 128, 10, 128, 128, 126);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
    grad.addColorStop(0.36, 'rgba(210, 146, 115, 0.20)');
    grad.addColorStop(0.68, 'rgba(139, 92, 246, 0.09)');
    grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
    auraCtx.fillStyle = grad;
    auraCtx.fillRect(0, 0, 256, 256);
  }
  const auraTex = new THREE.CanvasTexture(auraCanvas);
  auraTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(auraTex);
  const auraMat = trackMat(
    new THREE.SpriteMaterial({
      map: auraTex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const eonBackAura = new THREE.Sprite(auraMat);
  eonBackAura.position.set(0, 2.75, -0.58);
  eonBackAura.scale.set(5.4, 6.2, 1);
  modelPivot.add(eonBackAura);

  // Vitruvian holographic halo ring behind EON (HDR luminous so UnrealBloom creates an authentic light halo)
  const haloRingGeo = trackGeo(new THREE.TorusGeometry(1.86, 0.014, 12, 96));
  const haloRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xd29273).multiplyScalar(1.38),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const vitruvianHalo = new THREE.Mesh(haloRingGeo, haloRingMat);
  vitruvianHalo.position.set(0, 2.86, -0.44);
  modelPivot.add(vitruvianHalo);

  // 3 Concentric 3D Vocal Resonance Pulse Rings radiating from her voice when speaking
  const vocalRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number }> = [];
  const vocalRingGeo = trackGeo(new THREE.RingGeometry(0.28, 0.31, 64));
  for (let i = 0; i < 3; i++) {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(i === 1 ? 0xd29273 : 0x22d3ee).multiplyScalar(1.35),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    const mesh = new THREE.Mesh(vocalRingGeo, mat);
    mesh.position.set(0, 3.68, 0.05);
    modelPivot.add(mesh);
    vocalRings.push({ mesh, mat, phaseOffset: i / 3 });
  }

  // Lateral voice-reactive acoustic waveform ribbons flanking her shoulders
  const ribbonSegments = 36;
  const ribbonLines: Array<{
    line: THREE.Line;
    side: -1 | 1;
    strand: number;
    positions: Float32Array;
  }> = [];

  const ribbonColors = [0x22d3ee, 0xd29273];
  ([-1, 1] as const).forEach((side) => {
    for (let strand = 0; strand < 2; strand++) {
      const positions = new Float32Array((ribbonSegments + 1) * 3);
      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = trackMat(
        new THREE.LineBasicMaterial({
          color: new THREE.Color(ribbonColors[strand]),
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const line = new THREE.Line(geo, mat);
      modelPivot.add(line);
      ribbonLines.push({ line, side, strand, positions });
    }
  });

  // ============================================================================
  // 7. ANIMATION, REAL 3D ROTATION & ANCHOR PROJECTION
  // ============================================================================
  const accentColor = new THREE.Color('#22D3EE');
  let smoothedSpeak = 0;
  let smoothedJaw = 0;
  let targetManualYaw = 0;
  let currentManualYaw = 0;
  let targetManualPitch = 0;
  let currentManualPitch = 0;

  const addManualRotation = (deltaYaw: number, _deltaPitch = 0) => {
    targetManualYaw += deltaYaw;
    targetManualPitch = 0;
  };

  const resetPose = () => {
    let norm = ((currentManualYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    if (Number.isNaN(norm)) norm = 0;
    currentManualYaw = norm;
    targetManualYaw = 0;
    targetManualPitch = 0;
  };

  const getNeuralAnchors = (out: THREE.Vector3[]): number => {
    root.updateMatrixWorld(false);
    for (let i = 0; i < neuralAnchors.length; i++) {
      if (!out[i]) out[i] = new THREE.Vector3();
      neuralAnchors[i].getWorldPosition(out[i]);
    }
    return neuralAnchors.length;
  };

  const update = (
    dt: number,
    elapsed: number,
    expr: AvatarExpressionOutput,
    spectrum: AudioSpectrumFrame,
    _lodTier: CameraLodTier,
    accentHex: string,
    reducedMotion: boolean,
    introReveal?: AvatarIntroReveal,
    _cameraPos?: THREE.Vector3,
    syncMouthToVoice = true
  ) => {
    const motion = reducedMotion ? 0.18 : 1.0;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const agentEnergy = Math.min(1, spectrum.agent * 1.45 + spectrum.agentMid * 0.65);
    const audioEnergy = Math.min(1, Math.max(agentEnergy, spectrum.mic));

    const targetSpeak = expr.jawOpen > 0.04 || agentEnergy > 0.05 ? 1 : 0;
    smoothedSpeak += (targetSpeak - smoothedSpeak) * Math.min(1, safeDt * 7.5);

    const targetJaw = syncMouthToVoice
      ? Math.min(1, Math.max(expr.jawOpen * 1.32, agentEnergy * 1.15))
      : 0;
    smoothedJaw += (targetJaw - smoothedJaw) * Math.min(1, safeDt * 18);

    // Real 3D manual rotation (ZERO image dissolving!)
    const dampLambda = reducedMotion ? 18 : 10.5;
    currentManualYaw = THREE.MathUtils.damp(currentManualYaw, targetManualYaw, dampLambda, safeDt);
    currentManualPitch = THREE.MathUtils.damp(currentManualPitch, targetManualPitch, dampLambda, safeDt);

    modelPivot.rotation.y = currentManualYaw;
    modelPivot.rotation.x = currentManualPitch;

    // Awakening Intro grounded scale ease & reveal intensity (never hidden or abruptly popped in)
    const revealMul = introReveal
      ? Math.max(0.86, Math.min(1, introReveal.glassOpacityMul))
      : 1;
    const scaleEmergence = introReveal?.scaleEase ?? 1;
    bodyRoot.scale.setScalar(scaleEmergence);
    bodyRoot.visible = true;

    // 1. Living breathing & subtle organic contrapposto sway
    const breath = (Math.sin(elapsed * 1.48) * 0.5 + 0.5) * motion;
    const sway = (Math.sin(elapsed * 0.76) * 0.018 + Math.sin(elapsed * 0.34 + 1.1) * 0.01) * motion;

    hipsGroup.position.x = sway * 0.65;
    hipsGroup.position.y = 2.04 + (breath * 0.012 + expr.breathOffset * 0.28) * motion;
    hipsGroup.rotation.z = -sway * 0.55;
    hipsGroup.rotation.y = Math.sin(elapsed * 0.52) * 0.035 * motion;

    torsoGroup.rotation.z = sway * 0.95;
    torsoGroup.rotation.x = (-0.015 + breath * 0.022 + smoothedSpeak * 0.035) * motion;
    torsoGroup.scale.set(
      1 + (breath * 0.012 + audioEnergy * 0.015) * motion,
      1,
      1 + (breath * 0.022 + audioEnergy * 0.024) * motion
    );

    // 2. Expressive Head Look, Speaking Cadence Nod & Natural Curiosity Micro-Motion
    const idleHeadYaw = (Math.sin(elapsed * 0.58) * 0.085 + Math.sin(elapsed * 0.24 + 1.7) * 0.05) * motion;
    const idleHeadPitch = Math.sin(elapsed * 0.82 + 0.6) * 0.028 * motion;
    const speakNod = Math.sin(elapsed * 4.1) * 0.038 * smoothedSpeak * motion;

    neckGroup.rotation.y = (idleHeadYaw * 0.35 + expr.headYaw * 0.35) * motion;
    headGroup.rotation.y = (idleHeadYaw * 0.65 + expr.headYaw * 0.72) * motion;
    headGroup.rotation.x = (idleHeadPitch + expr.headPitch * 0.7 + speakNod) * motion;
    headGroup.rotation.z = (expr.headRoll * 0.75 + Math.sin(elapsed * 0.45) * 0.026) * motion;

    // 3. Real 3D Eyelid Blinking & Subtle Living Eye Micro-Saccades
    const blinkRot = THREE.MathUtils.clamp(expr.eyeBlink, 0, 1) * 0.92;
    const gazeYaw = Math.sin(elapsed * 0.65) * 0.08 * motion;
    for (const lid of eyelids) {
      lid.rotation.x = blinkRot;
    }
    for (const eye of eyes) {
      eye.rotation.y = -Math.PI * 0.5 + gazeYaw;
    }

    // 4. Real 3D Speaking Jaw Articulation
    jawGroup.rotation.x = smoothedJaw * 0.24 * motion;
    jawGroup.position.y = -0.072 - smoothedJaw * 0.012 * motion;
    mouthCavity.scale.y = 0.22 + smoothedJaw * 0.78;

    // 5. Living Expressive Arm & Hand Gestures (relaxed idle drift + graceful conversational gestures)
    const armIdleL = Math.sin(elapsed * 0.96) * 0.035 * motion;
    const armIdleR = Math.sin(elapsed * 0.96 + 1.4) * 0.035 * motion;
    const speakGesture = smoothedSpeak * motion;

    leftArm.shoulderGroup.rotation.z = 0.26 + armIdleL + speakGesture * 0.06;
    leftArm.shoulderGroup.rotation.x =
      0.04 + Math.cos(elapsed * 0.85) * 0.035 * motion - speakGesture * (0.28 + Math.sin(elapsed * 2.8) * 0.1);
    leftArm.forearmGroup.rotation.x =
      -0.14 - speakGesture * (0.48 + Math.sin(elapsed * 3.2 + 0.5) * 0.14);
    leftArm.handGroup.rotation.x = speakGesture * 0.18;
    leftArm.handGroup.rotation.y = -speakGesture * 0.35;

    rightArm.shoulderGroup.rotation.z = -0.26 - armIdleR - speakGesture * 0.05;
    rightArm.shoulderGroup.rotation.x =
      0.04 + Math.sin(elapsed * 0.85) * 0.035 * motion - speakGesture * (0.22 + Math.cos(elapsed * 2.5) * 0.09);
    rightArm.forearmGroup.rotation.x =
      -0.14 - speakGesture * (0.36 + Math.cos(elapsed * 2.9) * 0.12);
    rightArm.handGroup.rotation.x = speakGesture * 0.15;
    rightArm.handGroup.rotation.y = speakGesture * 0.32;

    // 6. Neural Core & Accent Telemetry Sync (HDR emissive radiance triggers selective UnrealBloom)
    accentColor.set(accentHex || '#22D3EE');
    neuralCoreMat.color.lerp(accentColor, 0.08);
    neuralCoreMat.emissive.lerp(accentColor, 0.08);
    neuralCoreMat.emissiveIntensity = (1.25 + smoothedSpeak * 0.95 + audioEnergy * 1.15) * revealMul;
    sternumCore.rotation.y = elapsed * 0.85;
    throatRing.scale.setScalar(1 + audioEnergy * 0.05);

    // 7. Grounding Shadow, Plinth Rings, Volumetric Aura, Vitruvian Halo & Voice Resonance Rings
    bootShadowMat.opacity = 0.86 * revealMul;
    baseRingInner.rotation.z += safeDt * 0.25 * motion;
    baseRingOuter.rotation.z -= safeDt * 0.18 * motion;
    baseRingOuterMat.color.lerp(accentColor, 0.08);
    baseRingInnerMat.opacity = (0.62 + audioEnergy * 0.28) * Math.max(0.2, revealMul);
    baseRingOuterMat.opacity = (0.48 + audioEnergy * 0.34) * Math.max(0.2, revealMul);

    auraMat.opacity = (0.54 + smoothedSpeak * 0.16 + audioEnergy * 0.22) * revealMul;
    const auraBreath = 1 + Math.sin(elapsed * 1.15) * 0.04 * motion + audioEnergy * 0.12;
    eonBackAura.scale.set(5.4 * auraBreath, 6.2 * auraBreath, 1);

    vitruvianHalo.rotation.z += safeDt * (0.09 + smoothedSpeak * 0.25) * motion;
    haloRingMat.opacity = (0.34 + audioEnergy * 0.34) * revealMul;

    for (const vr of vocalRings) {
      const cycle = (elapsed * 0.72 + vr.phaseOffset) % 1;
      const scale = 0.65 + cycle * (3.1 + smoothedJaw * 1.4);
      vr.mesh.scale.setScalar(scale);
      vr.mat.opacity = (1 - cycle) * smoothedSpeak * (0.28 + smoothedJaw * 0.44) * revealMul;
    }

    for (const r of ribbonLines) {
      const mat = r.line.material as THREE.LineBasicMaterial;
      mat.opacity = Math.min(0.28, (audioEnergy * 0.32 + smoothedSpeak * 0.08) * revealMul);
      const posAttr = r.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= ribbonSegments; i++) {
        const t = i / ribbonSegments;
        const binIdx = Math.min(15, Math.floor(t * 15));
        const binVal = spectrum.bins[binIdx] || 0;
        const envelope = Math.sin(t * Math.PI);

        const x = r.side * (0.76 + t * 1.85);
        const wave =
          Math.sin(t * (9.5 + r.strand * 2.4) - elapsed * (2.8 + r.strand * 0.7)) *
          (0.025 + binVal * 0.36 + audioEnergy * 0.2) *
          envelope *
          motion;
        const y = 3.28 - r.strand * 0.18 + wave + expr.breathOffset * 0.35;
        const z = -0.18 - t * 0.3;

        const idx = i * 3;
        r.positions[idx] = x;
        r.positions[idx + 1] = y;
        r.positions[idx + 2] = z;
      }
      posAttr.needsUpdate = true;
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group: root,
    hitProxy,
    isCustomGlb: false,
    morphSyncInfo: {
      source: 'procedural',
      boundMouthMorphCount: 0,
      totalMorphCount: 0,
      hasJawBone: true,
    },
    addManualRotation,
    resetPose,
    getNeuralAnchors,
    update,
    dispose,
  };
}
