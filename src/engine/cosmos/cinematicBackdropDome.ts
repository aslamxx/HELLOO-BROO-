import * as THREE from 'three';
import type { BackdropSceneId, EonVisualMode } from '../../types/eon';

const MODE_BACKDROP_PALETTES: Record<
  EonVisualMode,
  { primary: string; secondary: string; warm: string }
> = {
  ai_intelligence: { primary: '#2563eb', secondary: '#7c3aed', warm: '#38bdf8' },
  scientific: { primary: '#0e7490', secondary: '#312e81', warm: '#38bdf8' },
  cosmic: { primary: '#3b2894', secondary: '#8b5cf6', warm: '#38bdf8' },
  financial: { primary: '#0f5c6e', secondary: '#3b2478', warm: '#38bdf8' },
  architectural: { primary: '#1e4e6e', secondary: '#4c2685', warm: '#60a5fa' },
};

const BACKDROP_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * 100% Seamless 360° x 180° Volumetric Cosmic Dome Fragment Shader.
 * Evaluated strictly from the 3D unit direction vector (vWorldDir) —
 * zero 2D rectangular image projection, zero atan()/UV wrap seam,
 * zero polar pinching/blur, and zero visible picture edges anywhere on the sphere.
 */
const BACKDROP_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uNebulaWeight;
  uniform float uAuroraWeight;
  uniform float uTime;
  uniform float uEnergy;
  uniform float uReducedMotion;
  uniform float uFastQuality;
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  uniform vec3 uColorWarm;
  uniform vec3 uAccent;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  // Smooth C2 quintic 3D value noise (isotropic, seamless across all 3D directions)
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, u.x);
    float nx10 = mix(n010, n110, u.x);
    float nx01 = mix(n001, n101, u.x);
    float nx11 = mix(n011, n111, u.x);

    float nxy0 = mix(nx00, nx10, u.y);
    float nxy1 = mix(nx01, nx11, u.y);

    return mix(nxy0, nxy1, u.z);
  }

  float fbm3(vec3 p) {
    mat3 rot = mat3(
       0.00,  0.80,  0.60,
      -0.80,  0.36, -0.48,
      -0.60, -0.48,  0.64
    );
    float val = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 3; i++) {
      val += amp * noise3(p);
      p = rot * p * 2.02 + vec3(1.37, -0.91, 0.64);
      amp *= 0.5;
    }
    return val;
  }

  float fbm5(vec3 p) {
    mat3 rot = mat3(
       0.00,  0.80,  0.60,
      -0.80,  0.36, -0.48,
      -0.60, -0.48,  0.64
    );
    float val = 0.0;
    float amp = 0.50;
    for (int i = 0; i < 5; i++) {
      val += amp * noise3(p);
      p = rot * p * 2.03 + vec3(1.37, -0.91, 0.64);
      amp *= 0.5;
    }
    return val;
  }

  // Smooth continuous 3D rotation around Y so the entire cosmos drifts with zero wrap discontinuity
  vec3 rotateY(vec3 v, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
  }

  // Crisp, circular, anti-aliased 3D cellular pinpoint stars (zero voxel squares, zero polar distortion)
  vec3 sampleStarLayer(vec3 dir, float scale, float threshold, float time) {
    vec3 sp = dir * scale;
    vec3 cell = floor(sp);
    vec3 local = fract(sp) - 0.5;

    vec3 rnd = hash33(cell);
    float presence = step(threshold, rnd.x);
    if (presence < 0.5) return vec3(0.0);

    vec3 jitter = (rnd - 0.5) * 0.44;
    float dist = length(local - jitter);

    // Tight pinpoint Gaussian falloff so every star stays razor-sharp and never clips cell boundaries
    float core = exp(-dist * dist * 185.0);
    float softGlow = exp(-dist * dist * 76.0) * 0.24;
    float twinkle = 0.72 + 0.28 * sin(time * (1.2 + rnd.y * 2.6) + rnd.z * 62.8318);

    // Realistic stellar color temperature (crisp alabaster, cool ice-blue, soft lavender-white)
    vec3 tint = mix(
      vec3(0.76, 0.90, 1.00),
      mix(vec3(0.96, 0.96, 0.99), vec3(0.84, 0.74, 1.00), rnd.y),
      rnd.z
    );
    float brightness = (0.45 + 0.55 * fract(rnd.x * 17.3)) * twinkle;
    return tint * (core + softGlow) * brightness;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float speed = mix(1.0, 0.12, uReducedMotion);
    float t = uTime * 0.042 * speed;

    // Gentle continuous 3D sky rotation (mathematically periodic & seamless everywhere)
    vec3 skyDir = rotateY(dir, t * 0.28);

    // Matte obsidian (#08080A) base that matches scene.background seamlessly across all 360°
    vec3 baseObsidian = vec3(0.0314, 0.0314, 0.0392);
    vec3 zenithObsidian = vec3(0.0235, 0.0255, 0.0385);
    vec3 col = mix(baseObsidian, zenithObsidian, smoothstep(-0.35, 0.85, dir.y));

    // -------------------------------------------------------------------------
    // 1. 3D Domain-Warped Volumetric Cosmic Nebula & Milky Way Band (Zero Seams)
    // -------------------------------------------------------------------------
    vec3 galacticAxis = normalize(vec3(0.32, 0.84, 0.43));
    float planeDist = abs(dot(skyDir, galacticAxis));
    float galacticBand = exp(-planeDist * planeDist * 5.2);
    float broadHalo = exp(-planeDist * planeDist * 1.45);

    vec3 p = skyDir * 2.35;
    vec3 warp;
    float nebPrimary;
    float nebSecondary;
    float dustRift;

    if (uFastQuality > 0.5) {
      float wA = fbm3(p + vec3(t * 0.32, -t * 0.18, t * 0.22));
      float wB = fbm3(p * 1.35 + vec3(-t * 0.24, t * 0.28, -t * 0.16) + 3.7);
      warp = vec3(wA - 0.5, wB - 0.5, (wA - wB) * 0.7);
      nebPrimary = fbm3(p * 1.25 + warp * 1.35 + vec3(t * 0.22, 0.0, -t * 0.18));
      nebSecondary = fbm3(p * 2.15 - warp * 1.15 + vec3(-t * 0.18, t * 0.14, t * 0.2));
      dustRift = fbm3(p * 3.1 + warp * 1.1 + vec3(5.2, -2.4, 1.9));
    } else {
      warp = vec3(
        fbm3(p + vec3(t * 0.35, -t * 0.2, t * 0.22)),
        fbm3(p + vec3(-t * 0.25, t * 0.3, -t * 0.18) + 4.1),
        fbm3(p + vec3(t * 0.18, t * 0.15, -t * 0.3) + 8.3)
      ) - 0.5;
      nebPrimary = fbm5(p * 1.18 + warp * 1.65 + vec3(t * 0.22, 0.0, -t * 0.16));
      nebSecondary = fbm5(p * 2.1 - warp * 1.35 + vec3(-t * 0.18, t * 0.16, t * 0.22));
      dustRift = fbm3(p * 3.35 + warp * 1.25 + vec3(5.2, -2.4, 1.9));
    }

    float violetCloud = smoothstep(0.32, 0.84, nebPrimary) * (0.34 + broadHalo * 0.72);
    float cyanWisp = smoothstep(0.42, 0.88, nebSecondary) * (0.24 + galacticBand * 0.88);
    float coreFilaments = pow(smoothstep(0.46, 0.86, nebPrimary * 0.55 + nebSecondary * 0.45), 1.6) * galacticBand;
    // Organic dark cosmic dust lanes carving velvety contrast inside the bright galactic band
    float dustCarve = smoothstep(0.42, 0.78, dustRift) * galacticBand * 0.55;

    vec3 deepViolet = mix(vec3(0.24, 0.11, 0.48), uColorSecondary, 0.42);
    vec3 softAmethyst = vec3(0.545, 0.361, 0.965); // #8B5CF6
    vec3 softCyan = mix(vec3(0.220, 0.741, 0.973), uColorWarm, 0.35); // #38BDF8
    vec3 deepCobalt = mix(vec3(0.06, 0.14, 0.34), uColorPrimary, 0.35);

    vec3 cosmosLayer = vec3(0.0);
    cosmosLayer += deepCobalt * violetCloud * 0.34;
    cosmosLayer += deepViolet * violetCloud * 0.42;
    cosmosLayer += softAmethyst * coreFilaments * (0.28 + uEnergy * 0.10);
    cosmosLayer += softCyan * cyanWisp * (0.20 + uEnergy * 0.08);
    cosmosLayer *= (1.0 - dustCarve);

    // -------------------------------------------------------------------------
    // 2. Seamless 3D Volumetric Silk Aurora Curtains (aurora_obsidian mode)
    // -------------------------------------------------------------------------
    float horizonBelt = exp(-pow((dir.y - 0.16) * 2.7, 2.0));
    float ribbonA = sin(skyDir.x * 5.6 + skyDir.z * 4.2 + warp.x * 6.4 - t * 4.5) * 0.5 + 0.5;
    float ribbonB = sin(skyDir.x * 3.8 - skyDir.z * 6.1 + warp.y * 5.8 + t * 3.6) * 0.5 + 0.5;
    float curtain = (pow(ribbonA, 3.2) * 0.65 + pow(ribbonB, 3.8) * 0.45) * horizonBelt * (0.5 + nebPrimary * 0.65);

    vec3 auroraLayer = vec3(0.0);
    auroraLayer += mix(softCyan, softAmethyst, 0.38) * curtain * (0.48 + uEnergy * 0.22);
    auroraLayer += mix(deepViolet, uAccent, 0.32) * violetCloud * 0.26;

    // -------------------------------------------------------------------------
    // 3. Quiet Luxury Void Veil (volumetric_void mode)
    // -------------------------------------------------------------------------
    vec3 voidLayer = deepViolet * violetCloud * 0.11 + softCyan * cyanWisp * 0.06;

    float nebW = clamp(uNebulaWeight, 0.0, 1.0);
    float aurW = clamp(uAuroraWeight, 0.0, 1.0);
    float voidW = clamp(1.0 - nebW - aurW, 0.0, 1.0);

    col += cosmosLayer * nebW + auroraLayer * aurW + voidLayer * voidW;

    // Gentle continuous deep-space atmospheric glow behind the central stage (-Z)
    float stageAlign = max(0.0, dot(normalize(vec3(dir.x, (dir.y - 0.08) * 1.15, dir.z)), vec3(0.0, 0.0, -1.0)));
    col += mix(softAmethyst, softCyan, 0.32) * pow(stageAlign, 4.5) * (0.075 + uEnergy * 0.055);

    // -------------------------------------------------------------------------
    // 4. Crisp Multi-Depth 3D Spherical Pinpoint Stars (Zero Blur, Zero Seams)
    // -------------------------------------------------------------------------
    float starFade = smoothstep(-0.32, 0.10, dir.y);
    vec3 stars = sampleStarLayer(skyDir, 86.0, 0.915, uTime * speed) * 0.82;
    stars += sampleStarLayer(rotateY(skyDir, 1.17), 148.0, 0.945, uTime * speed + 9.4) * 0.58;
    // Slightly denser faint star dust concentrated smoothly along the galactic band
    stars += sampleStarLayer(rotateY(skyDir, 2.31), 210.0, 0.935 - galacticBand * 0.055, uTime * speed + 21.0) * (0.28 + galacticBand * 0.38);
    col += stars * mix(0.28, 1.0, starFade) * (0.55 + 0.45 * (nebW + aurW));

    // Smooth continuous obsidian transition in the lower hemisphere (zero hard horizon line)
    float lowerSoft = smoothstep(-0.62, 0.04, dir.y);
    col = mix(baseObsidian, col, mix(0.22, 1.0, lowerSoft));

    // Preserve velvety quiet-luxury dynamic range so foreground avatar & typography stay crisp
    col = min(col, vec3(0.68));

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * 360° Seamless Volumetric Cosmic & Aurora Backdrop Dome.
 * Rendered purely from 3D unit direction vectors (no flat photo UV wrapping),
 * guaranteeing continuous cosmic skies in every direction with zero seams,
 * zero picture cutoffs, and zero polar blur.
 */
export class CinematicBackdropDome {
  readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private geometry: THREE.SphereGeometry;

  private targetPrimary = new THREE.Color('#2563eb');
  private targetSecondary = new THREE.Color('#7c3aed');
  private targetWarm = new THREE.Color('#38bdf8');
  private targetAccent = new THREE.Color('#a855f7');

  private targetNebulaWeight = 1;
  private targetAuroraWeight = 0;

  constructor(lightweightMode = false) {
    this.geometry = new THREE.SphereGeometry(58, lightweightMode ? 32 : 48, lightweightMode ? 22 : 32);
    this.material = new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERTEX_SHADER,
      fragmentShader: BACKDROP_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uNebulaWeight: { value: 1 },
        uAuroraWeight: { value: 0 },
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uReducedMotion: { value: 0 },
        uFastQuality: { value: lightweightMode ? 1 : 0 },
        uColorPrimary: { value: this.targetPrimary.clone() },
        uColorSecondary: { value: this.targetSecondary.clone() },
        uColorWarm: { value: this.targetWarm.clone() },
        uAccent: { value: this.targetAccent.clone() },
      },
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  setBackdropScene(sceneId: BackdropSceneId) {
    if (sceneId === 'cosmos_nebula') {
      this.targetNebulaWeight = 1;
      this.targetAuroraWeight = 0;
    } else if (sceneId === 'aurora_obsidian') {
      this.targetNebulaWeight = 0;
      this.targetAuroraWeight = 1;
    } else {
      this.targetNebulaWeight = 0;
      this.targetAuroraWeight = 0;
    }
  }

  setMode(mode: EonVisualMode) {
    const pal = MODE_BACKDROP_PALETTES[mode] || MODE_BACKDROP_PALETTES.ai_intelligence;
    this.targetPrimary.set(pal.primary);
    this.targetSecondary.set(pal.secondary);
    this.targetWarm.set(pal.warm);
  }

  update(dt: number, elapsed: number, audioEnergy: number, accentHex: string, reducedMotion: boolean) {
    const u = this.material.uniforms;
    u.uTime.value = elapsed;
    u.uEnergy.value += (Math.min(1, audioEnergy) - u.uEnergy.value) * Math.min(1, dt * 6);
    u.uReducedMotion.value = reducedMotion ? 1 : 0;

    const blendSpeed = Math.min(1, dt * 2.6);
    u.uNebulaWeight.value += (this.targetNebulaWeight - u.uNebulaWeight.value) * blendSpeed;
    u.uAuroraWeight.value += (this.targetAuroraWeight - u.uAuroraWeight.value) * blendSpeed;

    this.targetAccent.set(accentHex || '#a855f7');
    const lerpAmt = Math.min(1, dt * 2.2);
    (u.uColorPrimary.value as THREE.Color).lerp(this.targetPrimary, lerpAmt);
    (u.uColorSecondary.value as THREE.Color).lerp(this.targetSecondary, lerpAmt);
    (u.uColorWarm.value as THREE.Color).lerp(this.targetWarm, lerpAmt);
    (u.uAccent.value as THREE.Color).lerp(this.targetAccent, lerpAmt);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
