import * as THREE from 'three';
import type { AudioSpectrumFrame, CameraLodTier } from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { AvatarIntroReveal } from '../intro/awakeningIntroController';

export interface EonAvatarHandle {
  group: THREE.Group;
  isCustomGlb: boolean;
  update: (
    dt: number,
    elapsed: number,
    expr: AvatarExpressionOutput,
    spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    accentHex: string,
    reducedMotion: boolean,
    introReveal?: AvatarIntroReveal
  ) => void;
  dispose: () => void;
}

const REFERENCE_CHARACTER_URL = '/assets/aistudio/0000_187a0539.webp';

function gaussian(dx: number, dy: number, sx: number, sy: number): number {
  return Math.exp(-((dx * dx) / (2 * sx * sx) + (dy * dy) / (2 * sy * sy)));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a seamless 1024x1024 porcelain skin + facial texture for the 360° head,
 * then loads the exact uploaded character image (/assets/aistudio/0000_187a0539.webp),
 * strips out its neutral grey studio background via chroma/luminance keying + feathered
 * oval face mask, and projects the cropped face cleanly onto the frontal 3D geometry.
 */
function createCroppedEonHeadTexture(): {
  texture: THREE.CanvasTexture;
  cancel: () => void;
} {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const drawPorcelainBase = (c: CanvasRenderingContext2D) => {
    // Warm natural porcelain skin gradient wrapping seamlessly 360° around head
    const bg = c.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#E4CFC4');
    bg.addColorStop(0.28, '#EEDCD2');
    bg.addColorStop(0.68, '#EAD5C9');
    bg.addColorStop(1, '#DFC4B6');
    c.fillStyle = bg;
    c.fillRect(0, 0, size, size);

    // Subtle soft rose-warm cheek & neck undertone shading
    const cheekL = c.createRadialGradient(size * 0.44, size * 0.56, 8, size * 0.44, size * 0.56, 72);
    cheekL.addColorStop(0, 'rgba(216, 154, 140, 0.28)');
    cheekL.addColorStop(1, 'rgba(216, 154, 140, 0)');
    c.fillStyle = cheekL;
    c.fillRect(0, 0, size, size);

    const cheekR = c.createRadialGradient(size * 0.56, size * 0.56, 8, size * 0.56, size * 0.56, 72);
    cheekR.addColorStop(0, 'rgba(216, 154, 140, 0.28)');
    cheekR.addColorStop(1, 'rgba(216, 154, 140, 0)');
    c.fillStyle = cheekR;
    c.fillRect(0, 0, size, size);

    // Subtle auburn hairline tint at crown & nape so hair roots blend naturally 360°
    const crownGrad = c.createLinearGradient(0, 0, 0, size * 0.25);
    crownGrad.addColorStop(0, 'rgba(132, 52, 28, 0.85)');
    crownGrad.addColorStop(0.55, 'rgba(132, 52, 28, 0.28)');
    crownGrad.addColorStop(1, 'rgba(132, 52, 28, 0)');
    c.fillStyle = crownGrad;
    c.fillRect(0, 0, size, size * 0.25);

    // Back-of-head hair shadow zone (left & right UV edges wrap to rear occiput)
    const backL = c.createLinearGradient(0, 0, size * 0.26, 0);
    backL.addColorStop(0, 'rgba(116, 44, 24, 0.92)');
    backL.addColorStop(0.7, 'rgba(132, 54, 30, 0.45)');
    backL.addColorStop(1, 'rgba(132, 54, 30, 0)');
    c.fillStyle = backL;
    c.fillRect(0, 0, size * 0.26, size * 0.78);

    const backR = c.createLinearGradient(size, 0, size * 0.74, 0);
    backR.addColorStop(0, 'rgba(116, 44, 24, 0.92)');
    backR.addColorStop(0.7, 'rgba(132, 54, 30, 0.45)');
    backR.addColorStop(1, 'rgba(132, 54, 30, 0)');
    c.fillStyle = backR;
    c.fillRect(size * 0.74, 0, size * 0.26, size * 0.78);

    // Instant refined fallback facial features before webp finishes decoding
    // Soft brows
    c.strokeStyle = 'rgba(120, 56, 36, 0.65)';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(size * 0.42, size * 0.42);
    c.quadraticCurveTo(size * 0.455, size * 0.402, size * 0.485, size * 0.422);
    c.moveTo(size * 0.58, size * 0.42);
    c.quadraticCurveTo(size * 0.545, size * 0.402, size * 0.515, size * 0.422);
    c.stroke();

    // Eyes
    [0.455, 0.545].forEach((ex) => {
      c.fillStyle = '#F7F2EE';
      c.beginPath();
      c.ellipse(size * ex, size * 0.465, 22, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#6B5848';
      c.beginPath();
      c.arc(size * ex, size * 0.465, 9.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1B1614';
      c.beginPath();
      c.arc(size * ex, size * 0.465, 4.8, 0, Math.PI * 2);
      c.fill();
    });

    // Subtle sculpted lips
    c.fillStyle = 'rgba(182, 116, 108, 0.75)';
    c.beginPath();
    c.ellipse(size * 0.5, size * 0.675, 28, 9, 0, 0, Math.PI * 2);
    c.fill();
  };

  if (ctx) {
    drawPorcelainBase(ctx);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;

  let cancelled = false;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (cancelled || !ctx) return;

    // Extract the exact face from the uploaded 437x1024 full-body portrait
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const cropX = Math.round(iw * 0.375);
    const cropY = Math.round(ih * 0.036);
    const cropW = Math.round(iw * 0.25);
    const cropH = Math.round(ih * 0.104);

    const scratch = document.createElement('canvas');
    scratch.width = 512;
    scratch.height = 512;
    const sctx = scratch.getContext('2d');
    if (!sctx) return;

    sctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, 512, 512);
    const imgData = sctx.getImageData(0, 0, 512, 512);
    const d = imgData.data;

    // Key out neutral studio grey background + apply soft elliptical skin-blend alpha mask
    for (let y = 0; y < 512; y++) {
      const ny = (y / 511) * 2 - 1; // -1..1
      for (let x = 0; x < 512; x++) {
        const nx = (x / 511) * 2 - 1; // -1..1
        const idx = (y * 512 + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];

        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC - minC;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        // Neutral grey studio background detector (high luma 160-220, very low saturation)
        const isGreyBg = sat < 18 && luma > 155 && luma < 225;
        // Soft anatomical face oval mask (preserves eyes, nose, lips, cheeks, jaw, forehead)
        const rx = nx / 0.72;
        const ry = (ny - 0.04) / 0.84;
        const rad = Math.hypot(rx, ry);
        const ovalAlpha = 1 - smoothstep(0.68, 1.0, rad);

        // Keep top forehead clean so volumetric 3D auburn hair sits seamlessly above it
        const topFeather = smoothstep(-0.92, -0.58, ny);
        const bottomFeather = 1 - smoothstep(0.68, 0.96, ny);

        let alpha = ovalAlpha * topFeather * bottomFeather;
        if (isGreyBg && rad > 0.45) {
          alpha *= 0.0;
        } else if (isGreyBg) {
          alpha *= 0.2;
        }
        d[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
      }
    }
    sctx.putImageData(imgData, 0, 0);

    // Repaint clean porcelain skin base and composite the background-cropped portrait onto the front UV
    drawPorcelainBase(ctx);
    // Align cropped face onto front (+Z) UV region of our sculpted head geometry (u: 0.345..0.655, v: 0.18..0.84)
    const destX = Math.round(size * 0.345);
    const destY = Math.round(size * 0.19);
    const destW = Math.round(size * 0.31);
    const destH = Math.round(size * 0.65);
    ctx.drawImage(scratch, 0, 0, 512, 512, destX, destY, destW, destH);

    // Subtle warm rose-gold cybernetic jaw-seam accents at very bottom edge of neck join
    const neckGrad = ctx.createLinearGradient(0, size * 0.87, 0, size);
    neckGrad.addColorStop(0, 'rgba(196, 134, 102, 0)');
    neckGrad.addColorStop(1, 'rgba(182, 114, 82, 0.55)');
    ctx.fillStyle = neckGrad;
    ctx.fillRect(0, size * 0.87, size, size * 0.13);

    texture.needsUpdate = true;
  };
  img.src = REFERENCE_CHARACTER_URL;

  return {
    texture,
    cancel: () => {
      cancelled = true;
    },
  };
}

/**
 * Generates high-resolution paired albedo + metalness + roughness maps for EON's
 * 360° porcelain ivory & rose-gold filigree armored torso (front V-corset sternum
 * + back dorsal spine & seam lines), matching the uploaded reference design.
 */
function createPorcelainCorsetTextures(): {
  map: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const actx = albedoCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = w;
  metalCanvas.height = h;
  const mctx = metalCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  // Base glossy porcelain ivory ceramic
  const ivoryGrad = actx.createLinearGradient(0, 0, 0, h);
  ivoryGrad.addColorStop(0, '#F5F0E6');
  ivoryGrad.addColorStop(0.5, '#EFE9DD');
  ivoryGrad.addColorStop(1, '#E7DFD2');
  actx.fillStyle = ivoryGrad;
  actx.fillRect(0, 0, w, h);

  // Base low metalness (porcelain) & glossy low roughness
  mctx.fillStyle = '#181818';
  mctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#2B2B2B';
  rctx.fillRect(0, 0, w, h);

  // Helper to paint rose-gold filigree simultaneously across albedo, metalness, and roughness
  const paintFiligree = (drawFn: (c: CanvasRenderingContext2D) => void, darkCore = false) => {
    actx.save();
    actx.fillStyle = darkCore ? '#2A2226' : '#C98A6B';
    actx.strokeStyle = darkCore ? '#3A2B2A' : '#BA7A5B';
    drawFn(actx);
    actx.restore();

    mctx.save();
    mctx.fillStyle = darkCore ? '#C8C8C8' : '#F2F2F2';
    mctx.strokeStyle = '#ECECEC';
    drawFn(mctx);
    mctx.restore();

    rctx.save();
    rctx.fillStyle = darkCore ? '#6A6A6A' : '#3C3C3C';
    rctx.strokeStyle = '#404040';
    drawFn(rctx);
    rctx.restore();
  };

  // NOTE: In our torso UV mapping, u = 0.5 is Front Center (+Z), u = 0 / 1 is Back Center (-Z),
  // v = 0 is top collarbone (y = 0 in canvas), v = 1 is pelvis base (y = h in canvas).

  // 1. Front Sternum & Hourglass Rose-Gold V-Corset Plate (iconic centerpiece of Image 1 & 2)
  paintFiligree((c) => {
    c.beginPath();
    c.moveTo(w * 0.44, h * 0.04);
    c.lineTo(w * 0.56, h * 0.04);
    c.bezierCurveTo(w * 0.55, h * 0.24, w * 0.58, h * 0.34, w * 0.555, h * 0.55);
    c.bezierCurveTo(w * 0.54, h * 0.72, w * 0.515, h * 0.86, w * 0.5, h * 0.95);
    c.bezierCurveTo(w * 0.485, h * 0.86, w * 0.46, h * 0.72, w * 0.445, h * 0.55);
    c.bezierCurveTo(w * 0.42, h * 0.34, w * 0.45, h * 0.24, w * 0.44, h * 0.04);
    c.closePath();
    c.fill();
  });

  // Sculpted champagne highlight spine inside front V-corset
  actx.save();
  const sheen = actx.createLinearGradient(w * 0.46, 0, w * 0.54, 0);
  sheen.addColorStop(0, 'rgba(128, 72, 48, 0.35)');
  sheen.addColorStop(0.5, 'rgba(255, 226, 204, 0.65)');
  sheen.addColorStop(1, 'rgba(128, 72, 48, 0.35)');
  actx.fillStyle = sheen;
  actx.fillRect(w * 0.475, h * 0.06, w * 0.05, h * 0.82);
  actx.restore();

  // 2. Sweeping Under-Bust & Ribcage Rose-Gold Filigree Arches
  paintFiligree((c) => {
    c.lineWidth = 18;
    c.lineCap = 'round';
    [-1, 1].forEach((side) => {
      c.beginPath();
      c.moveTo(w * 0.5, h * 0.14);
      c.bezierCurveTo(
        w * (0.5 + side * 0.09),
        h * 0.12,
        w * (0.5 + side * 0.16),
        h * 0.22,
        w * (0.5 + side * 0.14),
        h * 0.36
      );
      c.bezierCurveTo(
        w * (0.5 + side * 0.11),
        h * 0.45,
        w * (0.5 + side * 0.065),
        h * 0.52,
        w * (0.5 + side * 0.05),
        h * 0.68
      );
      c.stroke();

      // Secondary delicate waist rib filigree
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(w * (0.5 + side * 0.055), h * 0.54);
      c.quadraticCurveTo(
        w * (0.5 + side * 0.16),
        h * 0.58,
        w * (0.5 + side * 0.22),
        h * 0.46
      );
      c.stroke();
      c.lineWidth = 18;
    });
  });

  // 3. Exposed Mechanical Hip / Pelvic Cutouts (Dark Titanium Inner + Rose-Gold Frame)
  [-1, 1].forEach((side) => {
    paintFiligree((c) => {
      c.beginPath();
      c.moveTo(w * (0.5 + side * 0.04), h * 0.86);
      c.bezierCurveTo(
        w * (0.5 + side * 0.11),
        h * 0.74,
        w * (0.5 + side * 0.18),
        h * 0.68,
        w * (0.5 + side * 0.24),
        h * 0.76
      );
      c.bezierCurveTo(
        w * (0.5 + side * 0.2),
        h * 0.88,
        w * (0.5 + side * 0.12),
        h * 0.94,
        w * (0.5 + side * 0.04),
        h * 0.94
      );
      c.closePath();
      c.fill();
    });

    paintFiligree(
      (c) => {
        c.beginPath();
        c.ellipse(w * (0.5 + side * 0.135), h * 0.82, w * 0.055, h * 0.042, side * -0.45, 0, Math.PI * 2);
        c.fill();
      },
      true
    );
  });

  // 4. Collarbone Filigree Band across top shoulder line (360° wrap)
  paintFiligree((c) => {
    c.fillRect(0, 0, w, h * 0.065);
  });

  // 5. Rear 360° Dorsal Spine & Scapula Rose-Gold Filigree (u near 0 and u near 1)
  paintFiligree((c) => {
    c.fillRect(0, h * 0.04, w * 0.042, h * 0.9);
    c.fillRect(w * 0.958, h * 0.04, w * 0.042, h * 0.9);
    c.lineWidth = 12;
    // Left & right back scapula wing arches
    c.beginPath();
    c.moveTo(w * 0.03, h * 0.16);
    c.bezierCurveTo(w * 0.15, h * 0.2, w * 0.18, h * 0.36, w * 0.05, h * 0.52);
    c.moveTo(w * 0.97, h * 0.16);
    c.bezierCurveTo(w * 0.85, h * 0.2, w * 0.82, h * 0.36, w * 0.95, h * 0.52);
    c.stroke();
  });

  // Fine dark panel-line seams separating ceramic plates
  actx.strokeStyle = 'rgba(72, 48, 38, 0.45)';
  actx.lineWidth = 3;
  [0.24, 0.76].forEach((ux) => {
    actx.beginPath();
    actx.moveTo(w * ux, h * 0.08);
    actx.bezierCurveTo(w * (ux + (ux < 0.5 ? 0.03 : -0.03)), h * 0.45, w * ux, h * 0.72, w * ux, h * 0.96);
    actx.stroke();
  });

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.wrapS = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;

  return { map, metalnessMap, roughnessMap };
}

/**
 * Generates brushed auburn/copper hair strand texture for EON's 360° volumetric updo.
 */
function createAuburnHairTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#7B2B14');
  grad.addColorStop(0.45, '#A94422');
  grad.addColorStop(0.8, '#C4592F');
  grad.addColorStop(1, '#7D2F18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = (i / 420) * 512;
    const hueShift = Math.sin(i * 1.7) * 0.5 + 0.5;
    ctx.strokeStyle =
      hueShift > 0.65
        ? 'rgba(224, 118, 66, 0.32)'
        : hueShift < 0.3
          ? 'rgba(78, 24, 12, 0.38)'
          : 'rgba(176, 72, 34, 0.25)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 0.7) * 12,
      170,
      x - Math.cos(i * 0.5) * 12,
      340,
      x + Math.sin(i * 0.9) * 8,
      512
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds an anatomical 360° feminine cranium & face BufferGeometry with 5 real-time
 * audio-driven morph targets (jawOpen, mouthWide, eyeBlink, browLift, smileSubtle).
 * UV u = 0.5 faces +Z (front center), v = 1 is crown, v = 0 is chin/neck join.
 */
function buildSculptedHeadGeometry(): THREE.BufferGeometry {
  const radialSegs = 64;
  const heightSegs = 56;
  const vertCount = (radialSegs + 1) * (heightSegs + 1);

  const basePositions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const jawOpenPos = new Float32Array(vertCount * 3);
  const mouthWidePos = new Float32Array(vertCount * 3);
  const eyeBlinkPos = new Float32Array(vertCount * 3);
  const browLiftPos = new Float32Array(vertCount * 3);
  const smileSubtlePos = new Float32Array(vertCount * 3);

  const yMin = -0.21;
  const yMax = 0.255;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0 bottom chin -> 1 top crown
    const y = yMin + v * (yMax - yMin);

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs; // u=0.5 faces +Z front center
      const theta = (u - 0.5) * Math.PI * 2; // -PI..PI, 0 at front (+Z)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const frontMask = smoothstep(-0.15, 0.45, cosT);
      const frontAngle = theta;

      const spherePhase = Math.sin(Math.pow(Math.max(0.0001, Math.min(0.9999, v)), 0.78) * Math.PI);
      const jawTaper = smoothstep(0.0, 0.46, v);
      const templeFull = gaussian(v - 0.62, 0, 0.24, 1);

      let rx = (0.088 + 0.082 * jawTaper + 0.011 * templeFull) * Math.max(0.04, Math.pow(spherePhase, 0.56));
      let rz = (0.102 + 0.088 * jawTaper) * Math.max(0.04, Math.pow(spherePhase, 0.54));

      // Back of cranium (occiput)
      if (cosT < 0) {
        rz += Math.abs(cosT) * 0.024 * gaussian(v - 0.56, 0, 0.24, 1);
      }

      // Delicate chin taper
      const chinTighten = 1 - 0.34 * (1 - smoothstep(0.0, 0.26, v)) * Math.abs(sinT);
      rx *= chinTighten;

      let x = sinT * rx;
      let z = cosT * rz + 0.012 * gaussian(v - 0.42, 0, 0.28, 1);

      // Subtle anatomical facial landmarks aligned with the projected portrait UVs
      if (frontMask > 0.01) {
        const noseBridge =
          gaussian(frontAngle, v - 0.51, 0.1, 0.09) * 0.018 +
          gaussian(frontAngle, v - 0.43, 0.085, 0.045) * 0.022;
        const eyeSockL = gaussian(frontAngle + 0.34, v - 0.54, 0.14, 0.055);
        const eyeSockR = gaussian(frontAngle - 0.34, v - 0.54, 0.14, 0.055);
        const browL = gaussian(frontAngle + 0.33, v - 0.62, 0.18, 0.036);
        const browR = gaussian(frontAngle - 0.33, v - 0.62, 0.18, 0.036);
        const cheekL = gaussian(frontAngle + 0.52, v - 0.45, 0.2, 0.085);
        const cheekR = gaussian(frontAngle - 0.52, v - 0.45, 0.2, 0.085);
        const upperLip = gaussian(frontAngle, v - 0.31, 0.19, 0.024) * 0.011;
        const lowerLip = gaussian(frontAngle, v - 0.275, 0.16, 0.024) * 0.01;
        const chinTip = gaussian(frontAngle, v - 0.14, 0.16, 0.065) * 0.014;

        const dz =
          (noseBridge +
            (browL + browR) * 0.008 +
            (cheekL + cheekR) * 0.01 +
            upperLip +
            lowerLip +
            chinTip -
            (eyeSockL + eyeSockR) * 0.012) *
          frontMask;

        z += dz * Math.max(0.25, cosT);
        x += (cheekR - cheekL) * 0.008 * frontMask;
      }

      const idx = (iy * (radialSegs + 1) + ix) * 3;
      const uvIdx = (iy * (radialSegs + 1) + ix) * 2;
      basePositions[idx] = x;
      basePositions[idx + 1] = y;
      basePositions[idx + 2] = z;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = v;

      // Morph 0: jawOpen (lower lip & chin articulation)
      const jawMask = frontMask * (1 - smoothstep(0.24, 0.34, v)) * smoothstep(0.02, 0.18, v);
      const lowerLipMask = frontMask * gaussian(frontAngle, v - 0.27, 0.22, 0.045);
      jawOpenPos[idx] = x;
      jawOpenPos[idx + 1] = y - jawMask * 0.028 - lowerLipMask * 0.012;
      jawOpenPos[idx + 2] = z - jawMask * 0.008;

      // Morph 1: mouthWide (sibilance / speech width)
      const cornerMask = frontMask * gaussian(Math.abs(frontAngle) - 0.18, v - 0.295, 0.12, 0.042);
      mouthWidePos[idx] = x + Math.sign(frontAngle) * cornerMask * 0.012;
      mouthWidePos[idx + 1] = y + cornerMask * 0.003;
      mouthWidePos[idx + 2] = z - cornerMask * 0.004;

      // Morph 2: eyeBlink (upper eyelid closure)
      const upperLidL = frontMask * gaussian(frontAngle + 0.34, v - 0.56, 0.14, 0.028);
      const upperLidR = frontMask * gaussian(frontAngle - 0.34, v - 0.56, 0.14, 0.028);
      eyeBlinkPos[idx] = x;
      eyeBlinkPos[idx + 1] = y - (upperLidL + upperLidR) * 0.016;
      eyeBlinkPos[idx + 2] = z + (upperLidL + upperLidR) * 0.005;

      // Morph 3: browLift (attentive expression)
      const browMask =
        frontMask *
        (gaussian(frontAngle + 0.33, v - 0.62, 0.2, 0.045) +
          gaussian(frontAngle - 0.33, v - 0.62, 0.2, 0.045));
      browLiftPos[idx] = x;
      browLiftPos[idx + 1] = y + browMask * 0.011;
      browLiftPos[idx + 2] = z + browMask * 0.003;

      // Morph 4: smileSubtle
      const smileMask = frontMask * gaussian(Math.abs(frontAngle) - 0.2, v - 0.305, 0.14, 0.055);
      smileSubtlePos[idx] = x + Math.sign(frontAngle) * smileMask * 0.008;
      smileSubtlePos[idx + 1] = y + smileMask * 0.009;
      smileSubtlePos[idx + 2] = z + smileMask * 0.004;
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = (iy + 1) * (radialSegs + 1) + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(basePositions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  geo.morphAttributes.position = [
    new THREE.BufferAttribute(jawOpenPos, 3),
    new THREE.BufferAttribute(mouthWidePos, 3),
    new THREE.BufferAttribute(eyeBlinkPos, 3),
    new THREE.BufferAttribute(browLiftPos, 3),
    new THREE.BufferAttribute(smileSubtlePos, 3),
  ];

  return geo;
}

/**
 * Builds a continuous sculpted 360° anatomical feminine hourglass torso
 * from pelvis base (y = 0) through slender waist to upper chest/clavicle (y = 1.18).
 */
function buildSculptedTorsoGeometry(): THREE.BufferGeometry {
  const radialSegs = 56;
  const heightSegs = 44;
  const vertCount = (radialSegs + 1) * (heightSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  // Profile stations: [t (0=pelvis bottom..1=collar), halfWidthX, halfDepthZ, zCenterShift]
  const stations: Array<[number, number, number, number]> = [
    [0.0, 0.16, 0.145, -0.01], // pelvis base
    [0.14, 0.305, 0.195, -0.012], // widest hip curve
    [0.28, 0.285, 0.18, -0.006], // upper hip / iliac crest
    [0.46, 0.195, 0.142, 0.012], // slender hourglass waist
    [0.62, 0.232, 0.162, 0.018], // lower ribcage
    [0.78, 0.278, 0.175, 0.014], // upper chest / bust line
    [0.92, 0.315, 0.142, -0.004], // broad sculpted shoulders / clavicle
    [1.0, 0.135, 0.112, -0.012], // neck collar join
  ];

  const sampleStation = (t: number) => {
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i];
      const b = stations[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const local = smoothstep(a[0], b[0], t);
        return {
          rx: a[1] + (b[1] - a[1]) * local,
          rz: a[2] + (b[2] - a[2]) * local,
          zc: a[3] + (b[3] - a[3]) * local,
        };
      }
    }
    const last = stations[stations.length - 1];
    return { rx: last[1], rz: last[2], zc: last[3] };
  };

  const totalH = 1.18;
  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs;
    const y = t * totalH;
    const prof = sampleStation(t);

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs; // u=0.5 front center (+Z)
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let rx = prof.rx;
      let rz = prof.rz;
      let zShift = prof.zc;

      // Natural rear glute fullness at lower pelvis (cosT < 0)
      if (cosT < 0) {
        const glute = gaussian(t - 0.13, Math.abs(sinT) - 0.38, 0.14, 0.36);
        rz += Math.abs(cosT) * glute * 0.068;
        // Subtle spinal furrow down center back
        const spineDip = gaussian(sinT, 0, 0.14, 1) * smoothstep(0.18, 0.85, t);
        rz -= Math.abs(cosT) * spineDip * 0.018;
      }

      // Subtle front abdominal & sternum sculpting
      if (cosT > 0) {
        const sternumDip = gaussian(sinT, 0, 0.16, 1) * gaussian(t - 0.76, 0, 0.1, 1);
        rz -= cosT * sternumDip * 0.012;
      }

      const x = sinT * rx;
      const z = cosT * rz + zShift;

      const idx = (iy * (radialSegs + 1) + ix) * 3;
      const uvIdx = (iy * (radialSegs + 1) + ix) * 2;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = 1 - t; // v=0 top collar, v=1 pelvis base
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = (iy + 1) * (radialSegs + 1) + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to build a smooth organic tapered limb segment using LatheGeometry
 * with elliptical front-to-back anatomical flattening.
 */
function buildSculptedLimbGeometry(
  profile: Array<[number, number]>, // [y, radius]
  scaleX = 1.0,
  scaleZ = 1.0,
  radialSegs = 28
): THREE.LatheGeometry {
  const pts = profile.map(([y, r]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  if (scaleX !== 1.0 || scaleZ !== 1.0) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the full-body 360° EON Cybernetic Humanoid Avatar faithfully matching the
 * uploaded porcelain-ivory & rose-gold woman AI character, cleanly isolated from its
 * studio background and positioned standing directly over the center hologram plinth,
 * surrounded by the orbital Neural Cosmos globes.
 */
export function createEonProceduralAvatar(isSoftwareGl: boolean): EonAvatarHandle {
  const root = new THREE.Group();
  // Feet rest flush on the top surface of the glowing center hologram plinth (y = 0.17)
  root.position.set(0, 0.17, 0);

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Textures (exact background-cropped portrait face + porcelain/rose-gold corset + auburn hair)
  const { texture: headTex, cancel: cancelHeadLoad } = createCroppedEonHeadTexture();
  const corsetTextures = createPorcelainCorsetTextures();
  const hairTex = createAuburnHairTexture();
  disposables.push(
    headTex,
    corsetTextures.map,
    corsetTextures.metalnessMap,
    corsetTextures.roughnessMap,
    hairTex
  );

  // 2. Signature PBR Materials matching uploaded reference images
  const porcelainMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xf3eee4),
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: isSoftwareGl ? 0.45 : 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 1,
  });

  const torsoCorsetMat = new THREE.MeshPhysicalMaterial({
    map: corsetTextures.map,
    metalnessMap: corsetTextures.metalnessMap,
    roughnessMap: corsetTextures.roughnessMap,
    roughness: 1.0, // Driven by roughnessMap
    metalness: 1.0, // Driven by metalnessMap
    clearcoat: isSoftwareGl ? 0.4 : 0.88,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 1,
  });

  const roseGoldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xd29273),
    roughness: 0.21,
    metalness: 0.92,
    clearcoat: isSoftwareGl ? 0.25 : 0.55,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.55,
    transparent: true,
    opacity: 1,
  });

  const titaniumJointMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x28242c),
    roughness: 0.36,
    metalness: 0.85,
    envMapIntensity: 1.15,
    transparent: true,
    opacity: 1,
  });

  const conduitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3a373f),
    roughness: 0.46,
    metalness: 0.72,
    transparent: true,
    opacity: 1,
  });

  const headSkinMat = new THREE.MeshPhysicalMaterial({
    map: headTex,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.78,
    transparent: true,
    opacity: 1,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    color: new THREE.Color(0xdc9a7a),
    roughness: 0.58,
    metalness: 0.08,
    envMapIntensity: 0.72,
    transparent: true,
    opacity: 1,
  });

  // Subtle holographic cyan/rose-gold wireframe scan layer (drives Awakening intro & micro-LOD)
  const holoWireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee),
    wireframe: true,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const holoAccentRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const spineGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x38e8ff),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  disposables.push(
    porcelainMat,
    torsoCorsetMat,
    roseGoldMat,
    titaniumJointMat,
    conduitMat,
    headSkinMat,
    hairMat,
    holoWireMat,
    holoAccentRingMat,
    spineGlowMat
  );

  // Track all solid physical materials for smooth Awakening Intro materialization
  const bodySolidMaterials: THREE.Material[] = [
    porcelainMat,
    torsoCorsetMat,
    roseGoldMat,
    titaniumJointMat,
    conduitMat,
    headSkinMat,
    hairMat,
  ];

  // Master body container for subtle breathing/poise
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // =========================================================================
  // 3. LOWER BODY: BOOTS, CALVES, MECHANICAL KNEES, THIGHS (y = 0.00 .. 1.82)
  // =========================================================================
  const bootSoleGeo = new THREE.CylinderGeometry(0.068, 0.078, 0.04, 20);
  const bootForefootGeo = new THREE.SphereGeometry(0.074, 20, 14);
  const bootHeelGeo = new THREE.CylinderGeometry(0.032, 0.022, 0.11, 14);
  const ankleCollarGeo = new THREE.TorusGeometry(0.066, 0.013, 10, 24);
  const calfGeo = buildSculptedLimbGeometry(
    [
      [0.0, 0.062],
      [0.14, 0.068],
      [0.34, 0.098],
      [0.54, 0.112],
      [0.7, 0.096],
      [0.78, 0.088],
    ],
    0.92,
    1.08
  );
  const shinCrestGeo = new THREE.BoxGeometry(0.032, 0.42, 0.024);
  const kneeCoreGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.125, 20);
  const kneeCapGeo = new THREE.SphereGeometry(0.082, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const kneeRingGeo = new THREE.TorusGeometry(0.086, 0.012, 10, 24);
  const thighGeo = buildSculptedLimbGeometry(
    [
      [0.0, 0.09],
      [0.18, 0.118],
      [0.42, 0.146],
      [0.64, 0.162],
      [0.78, 0.158],
    ],
    0.94,
    1.04
  );

  disposables.push(
    bootSoleGeo,
    bootForefootGeo,
    bootHeelGeo,
    ankleCollarGeo,
    calfGeo,
    shinCrestGeo,
    kneeCoreGeo,
    kneeCapGeo,
    kneeRingGeo,
    thighGeo
  );

  ([-1, 1] as const).forEach((side) => {
    const legGroup = new THREE.Group();
    bodyGroup.add(legGroup);

    const footX = side * 0.155;
    const kneeX = side * 0.162;
    const hipX = side * 0.178;

    // Sleek armored porcelain & rose-gold boot planted at y = 0.00
    const bootGroup = new THREE.Group();
    bootGroup.position.set(footX, 0.02, 0.02);
    legGroup.add(bootGroup);

    const sole = new THREE.Mesh(bootSoleGeo, titaniumJointMat);
    sole.scale.set(0.88, 1, 1.85);
    sole.position.set(0, 0.0, 0.03);
    bootGroup.add(sole);

    const forefoot = new THREE.Mesh(bootForefootGeo, porcelainMat);
    forefoot.scale.set(0.92, 0.74, 1.85);
    forefoot.position.set(0, 0.048, 0.055);
    bootGroup.add(forefoot);

    const toeCap = new THREE.Mesh(bootForefootGeo, roseGoldMat);
    toeCap.scale.set(0.76, 0.56, 0.95);
    toeCap.position.set(0, 0.036, 0.125);
    bootGroup.add(toeCap);

    const heel = new THREE.Mesh(bootHeelGeo, roseGoldMat);
    heel.position.set(0, 0.055, -0.072);
    bootGroup.add(heel);

    const ankleCuff = new THREE.Mesh(ankleCollarGeo, roseGoldMat);
    ankleCuff.rotation.x = Math.PI / 2;
    ankleCuff.position.set(0, 0.16, -0.02);
    bootGroup.add(ankleCuff);

    // Sculpted Calf (y = 0.17 .. 0.95)
    const calf = new THREE.Mesh(calfGeo, porcelainMat);
    calf.position.set(footX, 0.17, -0.01);
    legGroup.add(calf);

    // Rose-gold anterior shin filigree plate & posterior seam
    const shinPlate = new THREE.Mesh(shinCrestGeo, roseGoldMat);
    shinPlate.position.set(footX, 0.62, 0.095);
    shinPlate.rotation.x = -0.04;
    legGroup.add(shinPlate);

    const calfWire = new THREE.Mesh(calfGeo, holoWireMat);
    calfWire.position.copy(calf.position);
    calfWire.scale.setScalar(1.015);
    legGroup.add(calfWire);

    // Mechanical Knee Joint (y = 0.97)
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(kneeX, 0.97, 0.01);
    legGroup.add(kneeGroup);

    const kneeHinge = new THREE.Mesh(kneeCoreGeo, titaniumJointMat);
    kneeHinge.rotation.z = Math.PI / 2;
    kneeGroup.add(kneeHinge);

    const kneeShield = new THREE.Mesh(kneeCapGeo, roseGoldMat);
    kneeShield.rotation.x = Math.PI / 2;
    kneeShield.position.set(0, 0.01, 0.032);
    kneeShield.scale.set(0.95, 1.0, 1.12);
    kneeGroup.add(kneeShield);

    const kneePatellaIvory = new THREE.Mesh(kneeCapGeo, porcelainMat);
    kneePatellaIvory.rotation.x = Math.PI / 2;
    kneePatellaIvory.position.set(0, -0.01, 0.048);
    kneePatellaIvory.scale.set(0.7, 0.65, 0.78);
    kneeGroup.add(kneePatellaIvory);

    const kneeTrimTop = new THREE.Mesh(kneeRingGeo, roseGoldMat);
    kneeTrimTop.rotation.x = Math.PI / 2 + 0.16;
    kneeTrimTop.position.set(0, 0.075, 0);
    kneeGroup.add(kneeTrimTop);

    // Sculpted Thigh (y = 1.02 .. 1.80)
    const thigh = new THREE.Mesh(thighGeo, porcelainMat);
    thigh.position.set((kneeX + hipX) * 0.5, 1.02, 0.0);
    thigh.rotation.z = -side * 0.032;
    legGroup.add(thigh);

    // Sweeping Diagonal Rose-Gold Thigh Filigree Band (exact detail from Image 1)
    const seamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hipX + side * 0.135, 1.72, 0.02),
      new THREE.Vector3(hipX + side * 0.115, 1.46, 0.095),
      new THREE.Vector3(kneeX + side * 0.04, 1.22, 0.105),
      new THREE.Vector3(kneeX, 1.05, 0.08),
    ]);
    const seamGeo = new THREE.TubeGeometry(seamCurve, 24, 0.013, 8, false);
    disposables.push(seamGeo);
    legGroup.add(new THREE.Mesh(seamGeo, roseGoldMat));

    // Rear Thigh Seam for 360° rear completeness
    const backSeamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hipX + side * 0.09, 1.72, -0.115),
      new THREE.Vector3(hipX + side * 0.06, 1.42, -0.125),
      new THREE.Vector3(kneeX, 1.04, -0.08),
    ]);
    const backSeamGeo = new THREE.TubeGeometry(backSeamCurve, 18, 0.01, 7, false);
    disposables.push(backSeamGeo);
    legGroup.add(new THREE.Mesh(backSeamGeo, roseGoldMat));
  });

  // =========================================================================
  // 4. UPPER BODY PIVOT (TORSO, BUST, SPINE, CONDUITS, ARMS, NECK, HEAD)
  // =========================================================================
  const upperBodyPivot = new THREE.Group();
  upperBodyPivot.position.set(0, 1.66, 0);
  bodyGroup.add(upperBodyPivot);

  // Sculpted 360° Hourglass Torso with Porcelain + Rose-Gold V-Corset PBR Maps
  const torsoGeo = buildSculptedTorsoGeometry();
  disposables.push(torsoGeo);
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoCorsetMat);
  upperBodyPivot.add(torsoMesh);

  const torsoWire = new THREE.Mesh(torsoGeo, holoWireMat);
  torsoWire.scale.setScalar(1.012);
  upperBodyPivot.add(torsoWire);

  // Sculpted Glossy Porcelain Bust Armor Domes + Swept Rose-Gold Trim (local y = 0.88)
  const bustDomeGeo = new THREE.SphereGeometry(0.132, 28, 22);
  const bustTrimGeo = new THREE.TorusGeometry(0.132, 0.011, 10, 32, Math.PI * 1.35);
  disposables.push(bustDomeGeo, bustTrimGeo);

  ([-1, 1] as const).forEach((side) => {
    const dome = new THREE.Mesh(bustDomeGeo, porcelainMat);
    dome.position.set(side * 0.125, 0.875, 0.118);
    dome.scale.set(0.95, 0.92, 0.88);
    upperBodyPivot.add(dome);

    const trim = new THREE.Mesh(bustTrimGeo, roseGoldMat);
    trim.position.set(side * 0.125, 0.868, 0.112);
    trim.rotation.z = side > 0 ? -Math.PI * 0.82 : -Math.PI * 0.52;
    trim.rotation.y = side * 0.28;
    upperBodyPivot.add(trim);
  });

  // Raised 3D Central Rose-Gold Sternum Crest & Corset Spine (front)
  const sternumCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.13, 0.128),
    new THREE.Vector3(0, 0.9, 0.168),
    new THREE.Vector3(0, 0.64, 0.158),
    new THREE.Vector3(0, 0.42, 0.152),
    new THREE.Vector3(0, 0.14, 0.172),
  ]);
  const sternumTubeGeo = new THREE.TubeGeometry(sternumCurve, 28, 0.018, 10, false);
  disposables.push(sternumTubeGeo);
  upperBodyPivot.add(new THREE.Mesh(sternumTubeGeo, roseGoldMat));

  // 360° Rear Dorsal Spine Vertebrae + Luminous Cyan Neural Core Strip (back)
  const vertebraGeo = new THREE.BoxGeometry(0.056, 0.044, 0.028);
  disposables.push(vertebraGeo);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const vy = 0.26 + t * 0.82;
    const vz = -0.148 - Math.sin(t * Math.PI) * 0.022;
    const vMesh = new THREE.Mesh(vertebraGeo, roseGoldMat);
    vMesh.position.set(0, vy, vz);
    vMesh.scale.set(1 - Math.abs(t - 0.55) * 0.35, 1, 1);
    upperBodyPivot.add(vMesh);
  }
  const backSpineLightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.08, -0.142),
    new THREE.Vector3(0, 0.72, -0.172),
    new THREE.Vector3(0, 0.3, -0.154),
  ]);
  const backSpineLightGeo = new THREE.TubeGeometry(backSpineLightCurve, 20, 0.008, 8, false);
  disposables.push(backSpineLightGeo);
  upperBodyPivot.add(new THREE.Mesh(backSpineLightGeo, spineGlowMat));

  // Iconic Biomechanical Neural Conduit Cables looping from shoulders/arms & waist (Image 1 & 2)
  ([-1, 1] as const).forEach((side) => {
    // Upper underarm-to-ribcage conduit cable
    const upperCable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.33, 1.02, -0.05),
      new THREE.Vector3(side * 0.45, 0.82, -0.04),
      new THREE.Vector3(side * 0.36, 0.62, 0.02),
      new THREE.Vector3(side * 0.21, 0.56, 0.05),
    ]);
    const upperCableGeo = new THREE.TubeGeometry(upperCable, 24, 0.011, 8, false);
    disposables.push(upperCableGeo);
    upperBodyPivot.add(new THREE.Mesh(upperCableGeo, conduitMat));

    // Lower waist-to-hip conduit loop
    const lowerCable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.2, 0.48, -0.06),
      new THREE.Vector3(side * 0.31, 0.42, -0.03),
      new THREE.Vector3(side * 0.29, 0.3, 0.02),
      new THREE.Vector3(side * 0.24, 0.24, 0.05),
    ]);
    const lowerCableGeo = new THREE.TubeGeometry(lowerCable, 20, 0.01, 8, false);
    disposables.push(lowerCableGeo);
    upperBodyPivot.add(new THREE.Mesh(lowerCableGeo, conduitMat));
  });

  // =========================================================================
  // 5. ARTICULATED 360° ARMS, ELBOWS, FOREARMS & CYBERNETIC HANDS
  // =========================================================================
  const shoulderCapGeo = new THREE.SphereGeometry(0.112, 22, 18);
  const shoulderRingGeo = new THREE.TorusGeometry(0.098, 0.013, 10, 24);
  const upperArmGeo = buildSculptedLimbGeometry(
    [
      [0.0, 0.056],
      [0.14, 0.068],
      [0.32, 0.076],
      [0.44, 0.084],
    ],
    0.95,
    1.0
  );
  const elbowCoreGeo = new THREE.SphereGeometry(0.062, 16, 14);
  const forearmGeo = buildSculptedLimbGeometry(
    [
      [0.0, 0.044],
      [0.14, 0.054],
      [0.32, 0.064],
      [0.42, 0.06],
    ],
    0.92,
    1.02
  );
  const wristCuffGeo = new THREE.TorusGeometry(0.048, 0.01, 8, 20);
  const palmGeo = new THREE.BoxGeometry(0.068, 0.092, 0.03);
  const fingerGeo = new THREE.CylinderGeometry(0.0085, 0.0065, 0.078, 8);
  const thumbGeo = new THREE.CylinderGeometry(0.01, 0.0075, 0.058, 8);

  disposables.push(
    shoulderCapGeo,
    shoulderRingGeo,
    upperArmGeo,
    elbowCoreGeo,
    forearmGeo,
    wristCuffGeo,
    palmGeo,
    fingerGeo,
    thumbGeo
  );

  const armRig: Record<'left' | 'right', { shoulder: THREE.Group; elbow: THREE.Group }> = {
    left: { shoulder: new THREE.Group(), elbow: new THREE.Group() },
    right: { shoulder: new THREE.Group(), elbow: new THREE.Group() },
  };

  // Fingertip mini holographic ring inspired by Image 2 (lights up when EON listens/speaks/thinks)
  const fingerHoloGroup = new THREE.Group();
  const fingerHoloRingGeoA = new THREE.RingGeometry(0.07, 0.085, 36);
  const fingerHoloRingGeoB = new THREE.RingGeometry(0.115, 0.125, 42);
  const fingerHoloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x67e8f9),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(fingerHoloRingGeoA, fingerHoloRingGeoB, fingerHoloMat);
  const fRingA = new THREE.Mesh(fingerHoloRingGeoA, fingerHoloMat);
  const fRingB = new THREE.Mesh(fingerHoloRingGeoB, fingerHoloMat);
  fingerHoloGroup.add(fRingA, fRingB);

  ([-1, 1] as const).forEach((side) => {
    const key = side < 0 ? 'left' : 'right';
    const shoulderPivot = armRig[key].shoulder;
    shoulderPivot.position.set(side * 0.35, 1.05, -0.015);
    // Natural poised A-pose matching Image 1
    shoulderPivot.rotation.z = side * 0.25;
    upperBodyPivot.add(shoulderPivot);

    // Porcelain Shoulder Pauldron + Rose-Gold Collar Ring
    const pauldron = new THREE.Mesh(shoulderCapGeo, porcelainMat);
    pauldron.scale.set(0.92, 1.05, 0.96);
    shoulderPivot.add(pauldron);

    const shoulderBand = new THREE.Mesh(shoulderRingGeo, roseGoldMat);
    shoulderBand.rotation.x = Math.PI / 2;
    shoulderBand.position.y = -0.055;
    shoulderPivot.add(shoulderBand);

    // Upper Arm (extends downward from shoulderPivot)
    const upperArm = new THREE.Mesh(upperArmGeo, porcelainMat);
    upperArm.position.y = -0.46;
    shoulderPivot.add(upperArm);

    // Rose-gold biceps trim strip
    const armTrimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.075, -0.06, 0.02),
      new THREE.Vector3(side * 0.068, -0.26, 0.03),
      new THREE.Vector3(side * 0.055, -0.45, 0.01),
    ]);
    const armTrimGeo = new THREE.TubeGeometry(armTrimCurve, 14, 0.009, 7, false);
    disposables.push(armTrimGeo);
    shoulderPivot.add(new THREE.Mesh(armTrimGeo, roseGoldMat));

    // Mechanical Elbow Pivot
    const elbowPivot = armRig[key].elbow;
    elbowPivot.position.set(0, -0.47, 0);
    elbowPivot.rotation.z = side * 0.08;
    elbowPivot.rotation.x = -0.1;
    shoulderPivot.add(elbowPivot);

    const elbowJoint = new THREE.Mesh(elbowCoreGeo, titaniumJointMat);
    elbowPivot.add(elbowJoint);

    const elbowTrim = new THREE.Mesh(wristCuffGeo, roseGoldMat);
    elbowTrim.rotation.x = Math.PI / 2;
    elbowTrim.scale.setScalar(1.25);
    elbowPivot.add(elbowTrim);

    // Sculpted Forearm
    const forearm = new THREE.Mesh(forearmGeo, porcelainMat);
    forearm.position.y = -0.43;
    elbowPivot.add(forearm);

    const wristCuff = new THREE.Mesh(wristCuffGeo, roseGoldMat);
    wristCuff.rotation.x = Math.PI / 2;
    wristCuff.position.y = -0.43;
    elbowPivot.add(wristCuff);

    // Cybernetic Hand & 5 Articulated Fingers
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.49, 0.01);
    elbowPivot.add(handGroup);

    const palm = new THREE.Mesh(palmGeo, porcelainMat);
    handGroup.add(palm);

    const knuckleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.018, 0.034),
      roseGoldMat
    );
    disposables.push(knuckleBar.geometry);
    knuckleBar.position.set(0, -0.044, 0);
    handGroup.add(knuckleBar);

    for (let f = 0; f < 4; f++) {
      const fx = (-0.024 + f * 0.016) * side;
      const finger = new THREE.Mesh(fingerGeo, f % 2 === 0 ? porcelainMat : roseGoldMat);
      finger.position.set(fx, -0.086, 0.008);
      finger.rotation.x = -0.22;
      finger.scale.y = f === 1 || f === 2 ? 1.08 : 0.92;
      handGroup.add(finger);
    }

    const thumb = new THREE.Mesh(thumbGeo, roseGoldMat);
    thumb.position.set(-side * 0.042, -0.035, 0.022);
    thumb.rotation.z = side * 0.55;
    thumb.rotation.x = -0.28;
    handGroup.add(thumb);

    // Attach fingertip holographic ring to EON's right hand (visible during active voice/thinking)
    if (side === 1) {
      fingerHoloGroup.position.set(0.02, -0.14, 0.06);
      handGroup.add(fingerHoloGroup);
    }
  });

  // =========================================================================
  // 6. ORNATE CYBERNETIC NECK (local y = 1.15 .. 1.38)
  // =========================================================================
  const neckGeo = buildSculptedLimbGeometry(
    [
      [0.0, 0.118],
      [0.06, 0.084],
      [0.14, 0.076],
      [0.24, 0.082],
    ],
    0.96,
    1.02
  );
  const neckCollarGeo = new THREE.TorusGeometry(0.112, 0.012, 10, 28);
  disposables.push(neckGeo, neckCollarGeo);

  const neckMesh = new THREE.Mesh(neckGeo, roseGoldMat);
  neckMesh.position.set(0, 1.13, -0.01);
  upperBodyPivot.add(neckMesh);

  const neckBaseRing = new THREE.Mesh(neckCollarGeo, roseGoldMat);
  neckBaseRing.rotation.x = Math.PI / 2 + 0.14;
  neckBaseRing.position.set(0, 1.15, 0.0);
  upperBodyPivot.add(neckBaseRing);

  // Vertical Cybernetic Neck Filigree Tendons wrapping 360° (exact signature of Image 1 & 2)
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.sin(ang) * 0.115, 1.14, Math.cos(ang) * 0.11 - 0.01),
      new THREE.Vector3(Math.sin(ang) * 0.082, 1.24, Math.cos(ang) * 0.082 - 0.01),
      new THREE.Vector3(Math.sin(ang) * 0.086, 1.37, Math.cos(ang) * 0.086 - 0.005),
    ]);
    const g = new THREE.TubeGeometry(c, 12, 0.0065, 6, false);
    disposables.push(g);
    upperBodyPivot.add(new THREE.Mesh(g, i % 2 === 0 ? titaniumJointMat : roseGoldMat));
  }

  // =========================================================================
  // 7. SCULPTED 360° HEAD + CROPPED FACE PORTRAIT + VOLUMETRIC AUBURN UPDO
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56, 0.01); // World y ≈ 3.22 (crown ≈ 3.70)
  upperBodyPivot.add(headPivot);

  const headGeo = buildSculptedHeadGeometry();
  disposables.push(headGeo);

  const headMesh = new THREE.Mesh(headGeo, headSkinMat);
  headPivot.add(headMesh);

  // Synced topological wireframe overlay (follows facial morph targets 1:1!)
  const headWireMesh = new THREE.Mesh(headGeo, holoWireMat);
  headWireMesh.scale.setScalar(1.012);
  headPivot.add(headWireMesh);

  // Sculpted Ears (left & right)
  const earGeo = new THREE.SphereGeometry(0.036, 14, 12);
  disposables.push(earGeo);
  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Mesh(earGeo, headSkinMat);
    ear.position.set(side * 0.148, -0.012, -0.01);
    ear.scale.set(0.36, 1.15, 0.68);
    ear.rotation.y = side * 0.25;
    headPivot.add(ear);
  });

  // Subtle Luminous Cyan Optical Shimmer Points on Eyes (awakens cleanly during intro & speech)
  const eyeShimmerGeo = new THREE.CircleGeometry(0.014, 16);
  const eyeShimmerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x67e8f9),
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(eyeShimmerGeo, eyeShimmerMat);
  const eyeShimmerL = new THREE.Mesh(eyeShimmerGeo, eyeShimmerMat);
  eyeShimmerL.position.set(-0.058, 0.025, 0.168);
  eyeShimmerL.rotation.y = -0.22;
  const eyeShimmerR = new THREE.Mesh(eyeShimmerGeo, eyeShimmerMat);
  eyeShimmerR.position.set(0.058, 0.025, 0.168);
  eyeShimmerR.rotation.y = 0.22;
  headPivot.add(eyeShimmerL, eyeShimmerR);

  // True 360° Volumetric Auburn / Copper-Red Tousled Updo Hairstyle
  const hairGroup = new THREE.Group();
  headPivot.add(hairGroup);

  const hairCrownGeo = new THREE.SphereGeometry(0.184, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const hairWaveGeo = new THREE.SphereGeometry(0.105, 18, 14);
  const hairBunGeo = new THREE.SphereGeometry(0.125, 22, 18);
  disposables.push(hairCrownGeo, hairWaveGeo, hairBunGeo);

  // Main upper cranium hair volume (shifted slightly back so full face stays cleanly exposed)
  const hairCap = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCap.position.set(0, 0.072, -0.036);
  hairCap.scale.set(1.04, 1.06, 1.08);
  hairCap.rotation.x = -0.22;
  hairGroup.add(hairCap);

  // High messy auburn updo crown bun (iconic silhouette from Image 1 & 2)
  const topBunMain = new THREE.Mesh(hairBunGeo, hairMat);
  topBunMain.position.set(0, 0.255, -0.045);
  topBunMain.scale.set(1.25, 0.88, 1.15);
  hairGroup.add(topBunMain);

  const topBunAccentL = new THREE.Mesh(hairWaveGeo, hairMat);
  topBunAccentL.position.set(-0.095, 0.225, -0.02);
  topBunAccentL.scale.set(0.95, 0.78, 0.92);
  hairGroup.add(topBunAccentL);

  const topBunAccentR = new THREE.Mesh(hairWaveGeo, hairMat);
  topBunAccentR.position.set(0.095, 0.218, -0.028);
  topBunAccentR.scale.set(0.98, 0.8, 0.94);
  hairGroup.add(topBunAccentR);

  // Back chignon & side temple waves wrapping 360° around occiput
  const backChignon = new THREE.Mesh(hairBunGeo, hairMat);
  backChignon.position.set(0, 0.06, -0.155);
  backChignon.scale.set(1.18, 1.12, 0.78);
  hairGroup.add(backChignon);

  ([-1, 1] as const).forEach((side) => {
    const templeWave = new THREE.Mesh(hairWaveGeo, hairMat);
    templeWave.position.set(side * 0.142, 0.115, -0.012);
    templeWave.scale.set(0.55, 0.92, 0.98);
    templeWave.rotation.z = side * 0.24;
    hairGroup.add(templeWave);

    const earTuckWave = new THREE.Mesh(hairWaveGeo, hairMat);
    earTuckWave.position.set(side * 0.145, 0.02, -0.088);
    earTuckWave.scale.set(0.58, 0.85, 0.75);
    hairGroup.add(earTuckWave);

    // Delicate framing copper hair wisps/tendrils curving past temples & jawline
    const wispCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.125, 0.16, 0.05),
        new THREE.Vector3(side * 0.165, 0.06, 0.03),
        new THREE.Vector3(side * 0.145, -0.07, 0.015),
        new THREE.Vector3(side * 0.12, -0.16, 0.03),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.08, 0.23, 0.065),
        new THREE.Vector3(side * 0.14, 0.18, 0.06),
        new THREE.Vector3(side * 0.17, 0.1, 0.01),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.09, 0.04, -0.16),
        new THREE.Vector3(side * 0.12, -0.08, -0.14),
        new THREE.Vector3(side * 0.095, -0.18, -0.09),
      ]),
    ];
    wispCurves.forEach((curve, wi) => {
      const geo = new THREE.TubeGeometry(curve, 14, wi === 0 ? 0.0085 : 0.011, 6, false);
      disposables.push(geo);
      hairGroup.add(new THREE.Mesh(geo, hairMat));
    });
  });

  // =========================================================================
  // 8. HOLOGRAPHIC BASE RING & LATERAL VOICE WAVEFORM RIBBONS
  // =========================================================================
  const footHoloRingGeo = new THREE.RingGeometry(0.42, 0.52, 64);
  const footHoloRing = new THREE.Mesh(footHoloRingGeo, holoAccentRingMat);
  footHoloRing.rotation.x = -Math.PI / 2;
  footHoloRing.position.y = 0.012;
  disposables.push(footHoloRingGeo);
  root.add(footHoloRing);

  // Subtle lateral voice waveform ribbons flanking EON's shoulders during active audio
  const ribbonSegments = 40;
  const ribbonLines: Array<{
    line: THREE.Line;
    side: -1 | 1;
    strand: number;
    positions: Float32Array;
  }> = [];

  const ribbonColors = [0x22d3ee, 0xd29273, 0x8b5cf6];
  ([-1, 1] as const).forEach((side) => {
    for (let strand = 0; strand < 2; strand++) {
      const positions = new Float32Array((ribbonSegments + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(ribbonColors[strand]),
        transparent: true,
        opacity: 0.42 - strand * 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposables.push(geo, mat);
      const line = new THREE.Line(geo, mat);
      root.add(line);
      ribbonLines.push({ line, side, strand, positions });
    }
  });

  const accentColor = new THREE.Color(0x22d3ee);

  // =========================================================================
  // 9. REAL-TIME ANIMATION & AUDIO-DRIVEN UPDATE LOOP
  // =========================================================================
  const update = (
    dt: number,
    elapsed: number,
    expr: AvatarExpressionOutput,
    spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    accentHex: string,
    reducedMotion: boolean,
    introReveal?: AvatarIntroReveal
  ) => {
    const solidMul = introReveal ? introReveal.glassOpacityMul : 1;
    const wireMul = introReveal ? introReveal.wireOpacityMul : 1;
    const eyeMul = introReveal ? introReveal.eyeGlowMul : 1;
    const motion = reducedMotion ? 0.2 : 1.0;

    // 1. Graceful breathing & subtle torso poise
    upperBodyPivot.position.y = 1.66 + expr.breathOffset * 0.55;
    upperBodyPivot.rotation.x = Math.sin(elapsed * 0.55) * 0.015 * motion;
    upperBodyPivot.rotation.y = expr.headYaw * 0.28;

    // 2. Expressive head tracking & audio-driven facial morph targets
    headPivot.rotation.x = expr.headPitch;
    headPivot.rotation.y = expr.headYaw;
    headPivot.rotation.z = expr.headRoll;

    const weights = [
      expr.jawOpen,
      expr.mouthWide,
      expr.eyeBlink,
      expr.browLift,
      expr.smileSubtle,
    ];
    for (let i = 0; i < weights.length; i++) {
      if (headMesh.morphTargetInfluences) headMesh.morphTargetInfluences[i] = weights[i];
      if (headWireMesh.morphTargetInfluences) headWireMesh.morphTargetInfluences[i] = weights[i];
    }

    // 3. Natural poised arm breathing + Image-2 inspired right-hand holographic gesture when active
    const audioPower = Math.max(spectrum.agent, spectrum.mic);
    const activeGesture = Math.min(1, Math.max(0, (expr.energyIntensity - 0.35) * 1.45));

    armRig.left.shoulder.rotation.z = -0.24 - Math.sin(elapsed * 1.15) * 0.018 * motion;
    armRig.left.shoulder.rotation.x = Math.sin(elapsed * 0.65) * 0.025 * motion;
    armRig.left.elbow.rotation.x = -0.12 - audioPower * 0.14 * motion;

    armRig.right.shoulder.rotation.z = 0.24 + Math.sin(elapsed * 1.15 + 0.5) * 0.018 * motion;
    armRig.right.shoulder.rotation.x =
      -activeGesture * 0.42 * motion + Math.cos(elapsed * 0.65) * 0.022 * motion;
    armRig.right.elbow.rotation.x = -0.14 - activeGesture * 0.62 * motion;

    // Right fingertip holographic ring rotates & brightens during active interaction
    fRingA.rotation.z += dt * 0.9 * motion;
    fRingB.rotation.z -= dt * 0.6 * motion;
    fingerHoloMat.opacity = Math.min(0.85, (activeGesture * 0.68 + audioPower * 0.35) * solidMul);

    // 4. Awakening Intro materialization & progressive LOD topology reveal
    const showSolids = solidMul > 0.01;
    bodyGroup.visible = showSolids || wireMul > 0.01;
    for (const mat of bodySolidMaterials) {
      mat.opacity = solidMul;
      mat.depthWrite = solidMul > 0.82;
    }

    // Wireframe topology shines strongly during Awakening assembly & micro-LOD, subtle otherwise
    const isIntroWirePhase = solidMul < 0.85;
    const lodWireBase = isIntroWirePhase
      ? 0.48
      : lodTier === 'micro_topology'
        ? 0.14
        : 0.035;
    holoWireMat.opacity = (lodWireBase + audioPower * 0.12) * wireMul;

    accentColor.set(accentHex || '#22d3ee');
    holoWireMat.color.lerp(accentColor, 0.08);
    holoAccentRingMat.color.lerp(accentColor, 0.08);
    holoAccentRingMat.opacity = (0.48 + audioPower * 0.32) * Math.max(wireMul, solidMul);
    footHoloRing.rotation.z += dt * 0.35 * motion;

    spineGlowMat.color.lerp(accentColor, 0.08);
    spineGlowMat.opacity = (0.45 + expr.energyIntensity * 0.45) * Math.max(wireMul * 0.5, solidMul);

    // Eye shimmer pulse synced to blink & voice energy
    const eyeScaleY = Math.max(0.08, 1 - expr.eyeBlink * 0.92);
    eyeShimmerL.scale.set(1, eyeScaleY, 1);
    eyeShimmerR.scale.set(1, eyeScaleY, 1);
    eyeShimmerMat.opacity = Math.min(0.65, (0.12 + audioPower * 0.42) * eyeMul);

    // 5. Lateral acoustic waveform ribbons flanking EON's shoulders (y ≈ 2.95)
    for (const r of ribbonLines) {
      const mat = r.line.material as THREE.LineBasicMaterial;
      mat.opacity = (0.14 + audioPower * 0.52 - r.strand * 0.08) * solidMul;
      const posAttr = r.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= ribbonSegments; i++) {
        const t = i / ribbonSegments;
        const binIdx = Math.min(15, Math.floor(t * 15));
        const binVal = spectrum.bins[binIdx] || 0;
        const envelope = Math.sin(t * Math.PI);

        const x = r.side * (0.62 + t * 1.95);
        const wave =
          Math.sin(t * (9.0 + r.strand * 2.5) - elapsed * (2.5 + r.strand * 0.7)) *
          (0.025 + binVal * 0.36 + audioPower * 0.18) *
          envelope *
          motion;
        const y = 3.05 - r.strand * 0.14 + wave + expr.breathOffset * 0.4;
        const z = -0.18 - t * 0.42 + Math.cos(t * 4.2 + r.strand) * 0.07 * envelope;

        const idx = i * 3;
        r.positions[idx] = x;
        r.positions[idx + 1] = y;
        r.positions[idx + 2] = z;
      }
      posAttr.needsUpdate = true;
    }
  };

  const dispose = () => {
    cancelHeadLoad();
    disposables.forEach((d) => d.dispose());
  };

  return {
    group: root,
    isCustomGlb: false,
    update,
    dispose,
  };
}
