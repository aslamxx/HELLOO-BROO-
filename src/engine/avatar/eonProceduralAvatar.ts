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

function gaussian(dx: number, dy: number, sx: number, sy: number): number {
  return Math.exp(-((dx * dx) / (2 * sx * sx) + (dy * dy) / (2 * sy * sy)));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates an anatomical synthetic feminine head, neck, and upper clavicle bust
 * with explicit facial landmarks and synced BufferGeometry morph targets.
 */
function buildSculptedBustGeometry(): {
  geometry: THREE.BufferGeometry;
  landmarkVertices: Float32Array;
} {
  const radialSegs = 72;
  const heightSegs = 68;
  const vertCount = (radialSegs + 1) * (heightSegs + 1);

  const basePositions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  // Morph targets
  const jawOpenPos = new Float32Array(vertCount * 3);
  const mouthWidePos = new Float32Array(vertCount * 3);
  const eyeBlinkPos = new Float32Array(vertCount * 3);
  const browLiftPos = new Float32Array(vertCount * 3);
  const smileSubtlePos = new Float32Array(vertCount * 3);

  const landmarkCollector: number[] = [];

  // Vertical coordinate y spans from -1.25 (upper chest/shoulders) to +0.96 (crown)
  const yMin = -1.22;
  const yMax = 0.96;

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = yMin + v * (yMax - yMin);

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      // theta = 0 faces +Z (front of face)
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Front mask: 1 at front face (+Z), 0 on back of skull
      const frontMask = smoothstep(-0.15, 0.45, cosT);
      // Angular distance from front centerline in radians (-PI..PI)
      const frontAngle = Math.atan2(sinT, cosT);

      let rx = 0.01;
      let rz = 0.01;
      let zOffset = 0;

      if (y >= -0.32) {
        // Cranium & Face region (-0.32 chin to +0.96 crown)
        const hNorm = (y - -0.32) / (0.96 - -0.32); // 0 at chin, 1 at crown
        const spherePhase = Math.sin(Math.pow(Math.max(0.0001, Math.min(0.9999, hNorm)), 0.72) * Math.PI);

        // Graceful feminine oval silhouette: wider at cranium/temples, tapered jawline to chin
        const jawTaper = smoothstep(0.0, 0.46, hNorm);
        const templeFullness = gaussian(hNorm - 0.62, 0, 0.24, 1);

        rx = (0.31 + 0.35 * jawTaper + 0.045 * templeFullness) * Math.max(0.04, Math.pow(spherePhase, 0.58));
        rz = (0.37 + 0.36 * jawTaper) * Math.max(0.04, Math.pow(spherePhase, 0.56));

        // Occipital back-of-head curvature
        if (cosT < 0) {
          rz += Math.abs(cosT) * 0.075 * gaussian(hNorm - 0.58, 0, 0.25, 1);
        }

        // Flatten cheeks slightly on sides & taper chin gracefully
        const chinTighten = 1 - 0.34 * (1 - smoothstep(0.0, 0.24, hNorm)) * Math.abs(sinT);
        rx *= chinTighten;

        // Slight forward facial plane shift
        zOffset = 0.045 * gaussian(hNorm - 0.42, 0, 0.28, 1);
      } else if (y >= -0.82) {
        // Slender neck transition (-0.82 clavicle base to -0.32 underside of jaw)
        const nNorm = (y - -0.82) / (-0.32 - -0.82); // 0 at base, 1 at jaw join
        const neckCurve = 0.255 + 0.045 * Math.pow(1 - nNorm, 2.0);
        // Smooth blend right under chin
        const underChinBlend = smoothstep(0.75, 1.0, nNorm);
        rx = neckCurve * (1 - underChinBlend * 0.04);
        rz = neckCurve * 1.02;
        zOffset = -0.055 * (1 - underChinBlend * 0.65);

        // Subtle sternocleidomastoid collar lines
        if (frontMask > 0.2) {
          const tendon = gaussian(Math.abs(frontAngle) - (0.32 + (1 - nNorm) * 0.28), 0, 0.14, 1);
          rz += tendon * 0.016 * frontMask;
        }
      } else {
        // Upper shoulders, clavicles & sculptural chest pedestal (-1.22 to -0.82)
        const sNorm = (y - -1.22) / (-0.82 - -1.22); // 0 at bottom rim, 1 at neck base
        const shoulderSpread = Math.pow(1 - sNorm, 0.68);
        rx = 0.295 + 0.94 * shoulderSpread;
        rz = 0.285 + 0.24 * shoulderSpread;
        zOffset = -0.065;

        // Sculpted clavicle ridge across upper chest
        const clavicle = gaussian(y - -0.92, Math.abs(frontAngle) - 0.58, 0.055, 0.38);
        rz += clavicle * 0.032 * frontMask;

        // Clean tapered holographic cut at the lower torso edge
        const bottomFade = smoothstep(0.0, 0.14, sNorm);
        rx *= 0.88 + 0.12 * bottomFade;
        rz *= 0.84 + 0.16 * bottomFade;
      }

      let x = sinT * rx;
      let z = cosT * rz + zOffset;
      let ySculpt = y;

      // Detailed anatomical facial relief on front hemisphere (+Z)
      if (frontMask > 0.01 && y > -0.36 && y < 0.85) {
        const absAng = Math.abs(frontAngle);

        // 1. Forehead & subtle supraorbital brow ridge
        const browRidge =
          gaussian(y - 0.36, absAng - 0.24, 0.045, 0.22) * 0.032 +
          gaussian(y - 0.34, frontAngle, 0.04, 0.12) * 0.018;

        // 2. Sculpted eye sockets (orbital hollows)
        const eyeSocketL = gaussian(y - 0.22, frontAngle - 0.31, 0.068, 0.145);
        const eyeSocketR = gaussian(y - 0.22, frontAngle + 0.31, 0.068, 0.145);
        const eyeHollow = (eyeSocketL + eyeSocketR) * -0.068;

        // Subtle eyelid contour
        const upperLid =
          (gaussian(y - 0.255, frontAngle - 0.31, 0.022, 0.115) +
            gaussian(y - 0.255, frontAngle + 0.31, 0.022, 0.115)) *
          0.02;

        // 3. Nose bridge, dorsal line & refined nasal tip
        const noseBridge = gaussian(frontAngle, y - 0.12, 0.068, 0.15) * 0.095;
        const noseTip = gaussian(frontAngle, y - -0.005, 0.082, 0.055) * 0.088;
        const nostrilWings =
          (gaussian(frontAngle - 0.105, y - -0.025, 0.045, 0.032) +
            gaussian(frontAngle + 0.105, y - -0.025, 0.045, 0.032)) *
          0.032;

        // 4. High cheekbones (zygomatic arches)
        const cheekbones =
          (gaussian(y - 0.06, frontAngle - 0.56, 0.11, 0.22) +
            gaussian(y - 0.06, frontAngle + 0.56, 0.11, 0.22)) *
          0.052;

        // 5. Philtrum & sculpted upper/lower lips
        const philtrum = gaussian(frontAngle, y - -0.085, 0.038, 0.038) * -0.012;
        const upperLip =
          gaussian(y - -0.125, frontAngle, 0.026, 0.165) * 0.048 -
          gaussian(y - -0.118, frontAngle, 0.012, 0.042) * 0.01; // Cupid's bow
        const mouthPart = gaussian(y - -0.152, frontAngle, 0.012, 0.155) * -0.026;
        const lowerLip = gaussian(y - -0.182, frontAngle, 0.028, 0.145) * 0.046;

        // 6. Mentolabial fold & sculpted chin prominence
        const chinFold = gaussian(y - -0.225, frontAngle, 0.025, 0.14) * -0.018;
        const chinProm = gaussian(y - -0.285, frontAngle, 0.062, 0.16) * 0.045;

        const zRelief =
          (browRidge +
            eyeHollow +
            upperLid +
            noseBridge +
            noseTip +
            nostrilWings +
            cheekbones +
            philtrum +
            upperLip +
            mouthPart +
            lowerLip +
            chinFold +
            chinProm) *
          frontMask;

        z += zRelief;
        // Slight outward cheekbone flare in X
        x += Math.sign(x || 1) * cheekbones * 0.35 * frontMask;
        // Gentle nose tip droop
        ySculpt -= noseTip * 0.08;
      }

      const idx = (iy * (radialSegs + 1) + ix) * 3;
      basePositions[idx] = x;
      basePositions[idx + 1] = ySculpt;
      basePositions[idx + 2] = z;

      const uvIdx = (iy * (radialSegs + 1) + ix) * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = v;

      // --- Compute real morph target positions ---
      // 1. jawOpen: lowers lower lip, chin, and lower jaw smoothly
      const jawWeight =
        smoothstep(-0.38, -0.24, y) *
        (1 - smoothstep(-0.165, -0.115, y)) *
        smoothstep(-0.05, 0.55, cosT);
      jawOpenPos[idx] = x * (1 - jawWeight * 0.035);
      jawOpenPos[idx + 1] = ySculpt - jawWeight * 0.125;
      jawOpenPos[idx + 2] = z - jawWeight * 0.045;

      // 2. mouthWide: pulls lip corners laterally for sibilants / vowels
      const mouthCornerMask =
        (gaussian(y - -0.155, frontAngle - 0.17, 0.055, 0.11) +
          gaussian(y - -0.155, frontAngle + 0.17, 0.055, 0.11)) *
        frontMask;
      mouthWidePos[idx] = x + Math.sign(x || 1) * mouthCornerMask * 0.065;
      mouthWidePos[idx + 1] = ySculpt + mouthCornerMask * 0.008;
      mouthWidePos[idx + 2] = z - mouthCornerMask * 0.015;

      // 3. eyeBlink: draws upper eyelids gently downward
      const upperEyeMask =
        (gaussian(y - 0.252, frontAngle - 0.31, 0.034, 0.125) +
          gaussian(y - 0.252, frontAngle + 0.31, 0.034, 0.125)) *
        frontMask;
      eyeBlinkPos[idx] = x;
      eyeBlinkPos[idx + 1] = ySculpt - upperEyeMask * 0.048;
      eyeBlinkPos[idx + 2] = z + upperEyeMask * 0.012;

      // 4. browLift: elevates inner and outer supraorbital brow
      const browMask =
        (gaussian(y - 0.365, frontAngle - 0.25, 0.065, 0.22) +
          gaussian(y - 0.365, frontAngle + 0.25, 0.065, 0.22)) *
        frontMask;
      browLiftPos[idx] = x;
      browLiftPos[idx + 1] = ySculpt + browMask * 0.048;
      browLiftPos[idx + 2] = z + browMask * 0.01;

      // 5. smileSubtle: gently lifts lip corners and cheek apples
      const smileMask =
        (gaussian(y - -0.15, frontAngle - 0.18, 0.065, 0.13) +
          gaussian(y - -0.15, frontAngle + 0.18, 0.065, 0.13)) *
        frontMask;
      smileSubtlePos[idx] = x + Math.sign(x || 1) * smileMask * 0.032;
      smileSubtlePos[idx + 1] = ySculpt + smileMask * 0.038;
      smileSubtlePos[idx + 2] = z + smileMask * 0.014;

      // Collect sparse facial/cranial topological landmark points for Layer 3 glowing mesh nodes
      if (ix % 3 === 0 && iy % 3 === 0 && y > -1.08 && y < 0.9) {
        landmarkCollector.push(x * 1.008, ySculpt, z * 1.008);
      }
    }
  }

  // Build triangle index buffer
  const indices: number[] = [];
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = a + (radialSegs + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(basePositions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  geometry.morphAttributes.position = [
    new THREE.BufferAttribute(jawOpenPos, 3),
    new THREE.BufferAttribute(mouthWidePos, 3),
    new THREE.BufferAttribute(eyeBlinkPos, 3),
    new THREE.BufferAttribute(browLiftPos, 3),
    new THREE.BufferAttribute(smileSubtlePos, 3),
  ];

  return {
    geometry,
    landmarkVertices: new Float32Array(landmarkCollector),
  };
}

function createSoftGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(34,211,238,0.85)');
    grad.addColorStop(0.65, 'rgba(139,92,246,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHorizontalFlareTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 16, 128, 16);
    grad.addColorStop(0, 'rgba(34,211,238,0)');
    grad.addColorStop(0.35, 'rgba(34,211,238,0.45)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.65, 'rgba(34,211,238,0.45)');
    grad.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 11, 128, 10);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEonProceduralAvatar(isSoftwareGl: boolean): EonAvatarHandle {
  const root = new THREE.Group();
  root.position.set(0, 2.38, 0);

  const headPivot = new THREE.Group();
  root.add(headPivot);

  const disposables: Array<{ dispose: () => void }> = [];

  const { geometry: bustGeo, landmarkVertices } = buildSculptedBustGeometry();
  disposables.push(bustGeo);

  // Uniforms injected into the smoked translucent glass shader for live scanning & fresnel rim
  const scanUniforms = {
    uScanTime: { value: 0 },
    uEnergy: { value: 0.35 },
    uRimCyan: { value: new THREE.Color(0x22d3ee) },
    uRimMagenta: { value: new THREE.Color(0xe040a0) },
  };

  // Layer 1: Translucent Smoked Glass Anatomical Surface with Iridescence & Scanning Sweep
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x0b1326),
    emissive: new THREE.Color(0x161c3d),
    emissiveIntensity: 0.42,
    roughness: 0.14,
    metalness: 0.16,
    iridescence: 0.9,
    iridescenceIOR: 1.44,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.68,
    thickness: isSoftwareGl ? 0 : 0.65,
    transparent: true,
    opacity: isSoftwareGl ? 0.58 : 0.88,
    side: THREE.FrontSide,
  });

  glassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uScanTime = scanUniforms.uScanTime;
    shader.uniforms.uEnergy = scanUniforms.uEnergy;
    shader.uniforms.uRimCyan = scanUniforms.uRimCyan;
    shader.uniforms.uRimMagenta = scanUniforms.uRimMagenta;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vEonLocalPos;
         varying vec3 vEonWorldNormal;
         varying vec3 vEonViewDir;`
      )
      .replace(
        '#include <morphtarget_vertex>',
        `#include <morphtarget_vertex>
         vEonLocalPos = transformed;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 eonWorldPos = modelMatrix * vec4(transformed, 1.0);
         vEonWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
         vEonViewDir = normalize(cameraPosition - eonWorldPos.xyz);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uScanTime;
         uniform float uEnergy;
         uniform vec3 uRimCyan;
         uniform vec3 uRimMagenta;
         varying vec3 vEonLocalPos;
         varying vec3 vEonWorldNormal;
         varying vec3 vEonViewDir;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
         float fresnel = pow(1.0 - max(0.0, dot(normalize(vEonWorldNormal), normalize(vEonViewDir))), 2.6);
         float sideSplit = smoothstep(-0.35, 0.45, vEonLocalPos.x);
         vec3 rimTint = mix(uRimCyan, uRimMagenta, sideSplit * 0.55);

         // Smooth vertical holographic scanning wave
         float scanPos = mod(uScanTime * 0.55, 2.5) - 1.28;
         float scanBand = exp(-pow((vEonLocalPos.y - scanPos) * 11.0, 2.0));
         float microLines = (sin(vEonLocalPos.y * 86.0 - uScanTime * 3.0) * 0.5 + 0.5) * 0.08;

         // Lower torso graceful holographic fade
         float torsoAlphaFade = smoothstep(-1.22, -0.98, vEonLocalPos.y);

         gl_FragColor.rgb += rimTint * fresnel * (0.65 + uEnergy * 0.55);
         gl_FragColor.rgb += uRimCyan * (scanBand * (0.42 + uEnergy * 0.35) + microLines);
         gl_FragColor.a *= torsoAlphaFade;
         #include <dithering_fragment>`
      );
  };
  disposables.push(glassMat);

  const bustMesh = new THREE.Mesh(bustGeo, glassMat);
  bustMesh.morphTargetDictionary = {
    jawOpen: 0,
    mouthWide: 1,
    eyeBlink: 2,
    browLift: 3,
    smileSubtle: 4,
  };
  bustMesh.morphTargetInfluences = [0, 0, 0, 0, 0];
  headPivot.add(bustMesh);

  // Layer 2: Cyan/Ultraviolet Triangulated Topological Wireframe (1:1 synced morph targets)
  const wireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee),
    wireframe: true,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(wireMat);

  const wireMesh = new THREE.Mesh(bustGeo, wireMat);
  wireMesh.scale.setScalar(1.005);
  wireMesh.morphTargetDictionary = bustMesh.morphTargetDictionary;
  wireMesh.morphTargetInfluences = [0, 0, 0, 0, 0];
  headPivot.add(wireMesh);

  // Secondary subtle ultraviolet micro-lattice wireframe revealed more strongly on close zoom
  const uvWireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x8b5cf6),
    wireframe: true,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(uvWireMat);

  const uvWireMesh = new THREE.Mesh(bustGeo, uvWireMat);
  uvWireMesh.scale.setScalar(0.992);
  uvWireMesh.morphTargetDictionary = bustMesh.morphTargetDictionary;
  uvWireMesh.morphTargetInfluences = [0, 0, 0, 0, 0];
  headPivot.add(uvWireMesh);

  // Layer 3: Glowing Vertex Mesh Nodes & Internal Cortical Neural Pathways
  const glowTex = createSoftGlowSpriteTexture();
  disposables.push(glowTex);

  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(landmarkVertices, 3));
  disposables.push(nodeGeo);

  const nodeMat = new THREE.PointsMaterial({
    size: 0.042,
    map: glowTex,
    color: new THREE.Color(0x67e8f9),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  disposables.push(nodeMat);

  const vertexNodes = new THREE.Points(nodeGeo, nodeMat);
  headPivot.add(vertexNodes);

  // Internal Glowing Neural Core inside Cranium + Curved Synaptic Pathway Filaments
  const cortexGroup = new THREE.Group();
  headPivot.add(cortexGroup);

  const cortexCoreGeo = new THREE.IcosahedronGeometry(0.28, 2);
  const cortexCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x8b5cf6),
    wireframe: true,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(cortexCoreGeo, cortexCoreMat);
  const cortexCore = new THREE.Mesh(cortexCoreGeo, cortexCoreMat);
  cortexCore.position.set(0, 0.36, -0.04);
  cortexGroup.add(cortexCore);

  // Curved neural filaments descending from cortex through neck & clavicles
  const pathwayMatCyan = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee),
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pathwayMatMag = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xe040a0),
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(pathwayMatCyan, pathwayMatMag);

  const filamentPaths: THREE.Vector3[][] = [
    [
      new THREE.Vector3(-0.22, 0.56, 0.05),
      new THREE.Vector3(-0.16, 0.25, -0.02),
      new THREE.Vector3(-0.08, -0.35, -0.05),
      new THREE.Vector3(-0.28, -0.88, -0.04),
      new THREE.Vector3(-0.62, -1.04, -0.06),
    ],
    [
      new THREE.Vector3(0.22, 0.56, 0.05),
      new THREE.Vector3(0.16, 0.25, -0.02),
      new THREE.Vector3(0.08, -0.35, -0.05),
      new THREE.Vector3(0.28, -0.88, -0.04),
      new THREE.Vector3(0.62, -1.04, -0.06),
    ],
    [
      new THREE.Vector3(0, 0.68, -0.06),
      new THREE.Vector3(0, 0.22, -0.08),
      new THREE.Vector3(0, -0.45, -0.08),
      new THREE.Vector3(0, -0.96, -0.04),
    ],
    [
      new THREE.Vector3(-0.34, 0.28, 0.12),
      new THREE.Vector3(-0.18, 0.42, 0.14),
      new THREE.Vector3(0.18, 0.42, 0.14),
      new THREE.Vector3(0.34, 0.28, 0.12),
    ],
  ];

  filamentPaths.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 28, idx === 2 ? 0.011 : 0.0085, 6, false);
    disposables.push(tubeGeo);
    const tubeMesh = new THREE.Mesh(tubeGeo, idx % 2 === 0 ? pathwayMatCyan : pathwayMatMag);
    cortexGroup.add(tubeMesh);
  });

  // Layer 4: Illuminated Electric-Cyan Optical Eyes + Horizontal Flare (Plate 4)
  const eyeGroup = new THREE.Group();
  headPivot.add(eyeGroup);

  const eyeIrisGeo = new THREE.CircleGeometry(0.054, 24);
  const eyeCoreGeo = new THREE.CircleGeometry(0.024, 18);
  const flareGeo = new THREE.PlaneGeometry(0.36, 0.055);
  const flareTex = createHorizontalFlareTexture();
  disposables.push(eyeIrisGeo, eyeCoreGeo, flareGeo, flareTex);

  const eyeIrisMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee),
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eyeCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xe0faff),
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eyeFlareMat = new THREE.MeshBasicMaterial({
    map: flareTex,
    color: new THREE.Color(0x67e8f9),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(eyeIrisMat, eyeCoreMat, eyeFlareMat);

  const eyeLeft = new THREE.Group();
  eyeLeft.position.set(-0.205, 0.218, 0.575);
  eyeLeft.rotation.y = -0.18;

  const eyeRight = new THREE.Group();
  eyeRight.position.set(0.205, 0.218, 0.575);
  eyeRight.rotation.y = 0.18;

  [eyeLeft, eyeRight].forEach((eye) => {
    const iris = new THREE.Mesh(eyeIrisGeo, eyeIrisMat);
    const core = new THREE.Mesh(eyeCoreGeo, eyeCoreMat);
    core.position.z = 0.004;
    const flare = new THREE.Mesh(flareGeo, eyeFlareMat);
    flare.position.z = 0.008;
    eye.add(iris, core, flare);
    eyeGroup.add(eye);
  });

  // Layer 5: Lateral Voice Waveform Ribbons Flanking EON's Temples (Plate 4)
  const ribbonSegments = 48;
  const ribbonLines: Array<{
    line: THREE.Line;
    side: -1 | 1;
    strand: number;
    positions: Float32Array;
  }> = [];

  const ribbonColors = [0x22d3ee, 0x8b5cf6, 0xe040a0];
  ([-1, 1] as const).forEach((side) => {
    for (let strand = 0; strand < 3; strand++) {
      const positions = new Float32Array((ribbonSegments + 1) * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(ribbonColors[strand]),
        transparent: true,
        opacity: 0.58 - strand * 0.12,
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

  const baseGlassOpacity = isSoftwareGl ? 0.58 : 0.88;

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
    const glassMul = introReveal ? introReveal.glassOpacityMul : 1;
    const wireMul = introReveal ? introReveal.wireOpacityMul : 1;
    const eyeMul = introReveal ? introReveal.eyeGlowMul : 1;

    // Organic head posture & breathing
    headPivot.position.y = expr.breathOffset;
    headPivot.rotation.x = expr.headPitch;
    headPivot.rotation.y = expr.headYaw;
    headPivot.rotation.z = expr.headRoll;

    // Sync morph targets 1:1 across smoked glass surface & topological wireframes
    const weights = [
      expr.jawOpen,
      expr.mouthWide,
      expr.eyeBlink,
      expr.browLift,
      expr.smileSubtle,
    ];
    for (let i = 0; i < weights.length; i++) {
      if (bustMesh.morphTargetInfluences) bustMesh.morphTargetInfluences[i] = weights[i];
      if (wireMesh.morphTargetInfluences) wireMesh.morphTargetInfluences[i] = weights[i];
      if (uvWireMesh.morphTargetInfluences) uvWireMesh.morphTargetInfluences[i] = weights[i];
    }

    // Smoked glass materialization during Awakening intro
    glassMat.opacity = baseGlassOpacity * glassMul;
    bustMesh.visible = glassMul > 0.005;

    // Eye blink vertical compression + intensity pulse + Awakening eye ignition
    const eyeScaleY = Math.max(0.08, 1 - expr.eyeBlink * 0.92);
    eyeLeft.scale.set(1, eyeScaleY, 1);
    eyeRight.scale.set(1, eyeScaleY, 1);
    eyeGroup.visible = eyeMul > 0.005;
    eyeIrisMat.opacity = Math.min(1, (0.72 + expr.eyeIntensity * 0.22) * eyeMul);
    eyeCoreMat.opacity = Math.min(1, 0.98 * eyeMul);
    eyeFlareMat.opacity = Math.min(1, (0.42 + expr.energyIntensity * 0.45) * eyeMul);

    // Update scanning shader & color harmony
    scanUniforms.uScanTime.value += dt * expr.scanSpeed * (reducedMotion ? 0.3 : 1.0);
    scanUniforms.uEnergy.value = expr.energyIntensity * Math.max(glassMul, wireMul);
    accentColor.set(accentHex || '#22d3ee');
    scanUniforms.uRimCyan.value.lerp(accentColor, 0.08);

    // Progressive LOD detail: zoom in to reveal finer micro-topology & vertex nodes
    const isMicro = lodTier === 'micro_topology';
    const isInspect = lodTier === 'inspection';
    wireMat.opacity = ((isMicro ? 0.52 : isInspect ? 0.36 : 0.24) + expr.energyIntensity * 0.14) * wireMul;
    uvWireMat.opacity = ((isMicro ? 0.34 : isInspect ? 0.18 : 0.09) + expr.energyIntensity * 0.1) * wireMul;
    nodeMat.size = isMicro ? 0.032 : isInspect ? 0.042 : 0.052;
    nodeMat.opacity = Math.min(0.95, ((isMicro ? 0.88 : 0.62) + expr.energyIntensity * 0.25) * wireMul);

    // Rotate internal neural cortex core gently
    cortexCore.rotation.y += dt * (0.28 + expr.energyIntensity * 0.7) * (reducedMotion ? 0.2 : 1);
    cortexCore.rotation.x += dt * 0.14 * (reducedMotion ? 0.2 : 1);
    cortexCoreMat.opacity = (0.28 + expr.energyIntensity * 0.42) * wireMul;
    pathwayMatCyan.opacity = (0.38 + expr.energyIntensity * 0.45) * Math.max(wireMul * 0.6, glassMul);
    pathwayMatMag.opacity = (0.3 + expr.energyIntensity * 0.4) * Math.max(wireMul * 0.6, glassMul);

    // Update lateral live voice waveform ribbons (Plate 4)
    const audioPower = Math.max(spectrum.agent, spectrum.mic, 0.06);
    for (const r of ribbonLines) {
      (r.line.material as THREE.LineBasicMaterial).opacity = (0.58 - r.strand * 0.12) * glassMul;
      const posAttr = r.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= ribbonSegments; i++) {
        const t = i / ribbonSegments; // 0 near temple -> 1 extending outward
        const binIdx = Math.min(15, Math.floor(t * 15));
        const binVal = spectrum.bins[binIdx] || 0;
        const envelope = Math.sin(t * Math.PI);

        const x = r.side * (0.76 + t * 2.15);
        const wave =
          Math.sin(t * (9.5 + r.strand * 2.4) - elapsed * (2.6 + r.strand * 0.6)) *
          (0.035 + (binVal * 0.42 + audioPower * 0.22)) *
          envelope *
          (reducedMotion ? 0.25 : 1);
        const y = 0.12 - r.strand * 0.075 + wave + expr.breathOffset * 0.5;
        const z = -0.18 - t * 0.48 + Math.cos(t * 4.5 + r.strand) * 0.08 * envelope;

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
    isCustomGlb: false,
    update,
    dispose,
  };
}
