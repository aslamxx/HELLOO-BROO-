import * as THREE from 'three';
import type { BackdropSceneId, EonVisualMode } from '../../types/eon';
import cosmosNebulaUrl from '../../assets/images/cosmos_deep_nebula_cinema_1795882057437.jpg';
import auroraObsidianUrl from '../../assets/images/aurora_obsidian_mirror_cinema_1795882058314.jpg';

const MODE_BACKDROP_PALETTES: Record<
  EonVisualMode,
  { primary: string; secondary: string; warm: string }
> = {
  ai_intelligence: { primary: '#0e3c5c', secondary: '#311a5e', warm: '#8b4e38' },
  scientific: { primary: '#0b4452', secondary: '#143354', warm: '#2f6d78' },
  cosmic: { primary: '#132a5c', secondary: '#4c1659', warm: '#9e476e' },
  financial: { primary: '#0c3b46', secondary: '#252152', warm: '#4c7a34' },
  architectural: { primary: '#14364a', secondary: '#242b47', warm: '#9c6844' },
};

const BACKDROP_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BACKDROP_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uPhotoNebula;
  uniform sampler2D uPhotoAurora;
  uniform float uPhotoNebulaLoaded;
  uniform float uPhotoAuroraLoaded;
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
  varying vec2 vUv;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);

    return mix(nxy0, nxy1, f.z);
  }

  float fbmFast(vec3 p) {
    float val = 0.56 * noise3(p);
    val += 0.28 * noise3(p * 2.04 + vec3(1.7, -1.2, 0.9));
    return val;
  }

  float fbm(vec3 p) {
    float val = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      val += amp * noise3(p);
      p = p * 2.04 + vec3(1.7, -1.2, 0.9);
      amp *= 0.5;
    }
    return val;
  }

  // Seamless mirrored panoramic UV with continuous cinematic camera drift
  vec2 computeCinemaPhotoUv(vec3 dir, float driftTime) {
    float az = atan(dir.x, -dir.z); // 0 directly behind EON (-Z)
    float uRaw = az / 3.14159265 * 0.5 + 0.5 + driftTime * 0.012;
    // Mirror-wrap horizontally so there is zero hard seam anywhere in 360°
    float uMirrored = abs(fract(uRaw * 0.5) * 2.0 - 1.0);
    // Gentle cinema vertical breathing & elevation framing
    float elev = asin(clamp(dir.y, -1.0, 1.0)) / 1.5707963;
    float v = clamp(elev * 0.72 + 0.44 + sin(driftTime * 0.22) * 0.014, 0.03, 0.97);
    return vec2(uMirrored, v);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float speed = mix(1.0, 0.12, uReducedMotion);
    float t = uTime * 0.095 * speed;

    // 1) Volumetric FBM living motion-picture aurora & nebula atmosphere
    vec3 p = dir * 2.55;
    vec3 warp;
    float cloudA;
    float cloudB;
    if (uFastQuality > 0.5) {
      float w1 = fbmFast(p + vec3(t * 0.65, -t * 0.35, t * 0.25));
      warp = vec3(w1, fract(w1 * 1.7 + 0.25), 1.0 - w1);
      cloudA = fbmFast(p * 1.15 + warp * 1.15 + vec3(t * 0.45, 0.0, -t * 0.3));
      cloudB = fbmFast(p * 1.75 - warp * 0.95 + vec3(-t * 0.35, t * 0.28, t * 0.4));
    } else {
      warp = vec3(
        fbm(p + vec3(t * 0.7, -t * 0.4, t * 0.3)),
        fbm(p + vec3(-t * 0.5, t * 0.6, -t * 0.25) + 4.2),
        fbm(p + vec3(t * 0.35, t * 0.25, -t * 0.55) + 8.7)
      );
      cloudA = fbm(p * 1.15 + warp * 1.65 + vec3(t * 0.55, 0.0, -t * 0.35));
      cloudB = fbm(p * 1.9 - warp * 1.35 + vec3(-t * 0.4, t * 0.35, t * 0.5));
    }

    float horizonBand = exp(-pow((dir.y - 0.14) * 2.8, 2.0));
    float ribbonWave = sin(dir.x * 5.2 + dir.z * 3.8 + warp.x * 5.6 - t * 3.2) * 0.5 + 0.5;
    float silkCurtain = pow(ribbonWave, 3.0) * horizonBand * (0.45 + cloudA * 0.65);

    vec3 deepObsidian = vec3(0.012, 0.016, 0.032);
    vec3 zenithDark = vec3(0.008, 0.011, 0.024);
    vec3 volumetricCol = mix(deepObsidian, zenithDark, clamp(dir.y * 0.7 + 0.3, 0.0, 1.0));
    volumetricCol += uColorPrimary * smoothstep(0.32, 0.82, cloudA) * 0.52;
    volumetricCol += uColorSecondary * smoothstep(0.38, 0.86, cloudB) * 0.46;
    volumetricCol += mix(uColorPrimary, uAccent, 0.45) * silkCurtain * (0.38 + uEnergy * 0.22);

    // 2) High-resolution real photographic panoramas with living cinema optical drift & shimmer
    vec2 photoUv = computeCinemaPhotoUv(dir, uTime * speed);
    // Subtle fluid atmospheric distortion so the real photography breathes like a living cinema shot
    vec2 motionUv = photoUv + vec2(warp.x - 0.5, warp.y - 0.5) * 0.012 * speed;
    vec3 nebPhoto = texture2D(uPhotoNebula, clamp(motionUv, 0.01, 0.99)).rgb * uPhotoNebulaLoaded;
    vec3 aurPhoto = texture2D(uPhotoAurora, clamp(motionUv, 0.01, 0.99)).rgb * uPhotoAuroraLoaded;

    // Rich cinema grading on the real photographs so EON pops cleanly in the foreground
    nebPhoto = pow(max(nebPhoto, vec3(0.0)), vec3(1.12)) * 0.78;
    aurPhoto = pow(max(aurPhoto, vec3(0.0)), vec3(1.1)) * 0.72;

    float photoStrength = clamp(uNebulaWeight + uAuroraWeight, 0.0, 1.0);
    vec3 blendedPhoto = nebPhoto * uNebulaWeight + aurPhoto * uAuroraWeight;

    // Blend living volumetric aurora motion over the real photographic cinema canvas
    vec3 col = mix(volumetricCol, blendedPhoto + volumetricCol * 0.36, photoStrength);

    // Subtle shimmering silk aurora & voice-reactive atmospheric pulse over the backdrop
    col += mix(uColorWarm, uAccent, 0.5) * silkCurtain * (0.20 + uEnergy * 0.26);

    // Soft atmospheric nebula back-glow centered behind EON (-Z) to visually unify avatar, filaments, and sky
    float centerAlign = max(0.0, dot(normalize(vec3(dir.x, (dir.y - 0.12) * 1.15, dir.z)), vec3(0.0, 0.0, -1.0)));
    float focalGlow = pow(centerAlign, 4.2) * (0.24 + uEnergy * 0.16);
    col += mix(uColorPrimary, uAccent, 0.35) * focalGlow;
    col += uColorWarm * pow(centerAlign, 9.0) * (0.14 + uEnergy * 0.10);

    // Pinpoint optical cinema star twinkle (brightest stars softly catch HDR bloom)
    vec3 starCell = floor(dir * 150.0);
    float starRnd = hash31(starCell);
    float starPoint = smoothstep(0.992, 0.9995, starRnd);
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + starRnd * 3.5) + starRnd * 62.0);
    vec3 starTint = mix(vec3(0.68, 0.9, 1.0), vec3(1.0, 0.86, 0.76), fract(starRnd * 19.3));
    col += starTint * starPoint * twinkle * 0.78 * smoothstep(-0.1, 0.25, dir.y);

    // Smooth atmospheric mist into the dark obsidian mirror floor horizon (zero harsh seam)
    float lowerFade = smoothstep(-0.32, 0.12, dir.y);
    vec3 floorHorizonMist = vec3(0.018, 0.024, 0.048);
    col = mix(floorHorizonMist, col, mix(0.32, 1.0, lowerFade));

    // Keep nebula velvety rich while letting pinpoint stars and focal highlights breathe softly
    col = min(col, vec3(0.76));

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * 360° Living Cinematic Photo + Volumetric Motion Backdrop Dome.
 * Combines real generated cosmic/aurora photography with continuous cinema drift,
 * atmospheric parallax breathing, and volumetric aurora ribbons — lazy-loading
 * inactive scenes to keep mobile startup memory and GPU cost lean.
 */
export class CinematicBackdropDome {
  readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private geometry: THREE.SphereGeometry;
  private disposables: Array<{ dispose: () => void }> = [];
  private textureLoader = new THREE.TextureLoader();
  private nebulaRequested = false;
  private auroraRequested = false;
  private disposed = false;

  private targetPrimary = new THREE.Color('#0e3c5c');
  private targetSecondary = new THREE.Color('#311a5e');
  private targetWarm = new THREE.Color('#8b4e38');
  private targetAccent = new THREE.Color('#22d3ee');

  private targetNebulaWeight = 1;
  private targetAuroraWeight = 0;

  constructor(lightweightMode = false) {
    const emptyTex = new THREE.DataTexture(new Uint8Array([8, 10, 18, 255]), 1, 1, THREE.RGBAFormat);
    emptyTex.needsUpdate = true;
    this.disposables.push(emptyTex);

    this.geometry = new THREE.SphereGeometry(56, lightweightMode ? 32 : 56, lightweightMode ? 22 : 36);
    this.material = new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERTEX_SHADER,
      fragmentShader: BACKDROP_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uPhotoNebula: { value: emptyTex },
        uPhotoAurora: { value: emptyTex },
        uPhotoNebulaLoaded: { value: 0 },
        uPhotoAuroraLoaded: { value: 0 },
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

  private ensureSceneTexture(sceneId: BackdropSceneId) {
    if (sceneId === 'cosmos_nebula' && !this.nebulaRequested) {
      this.nebulaRequested = true;
      this.textureLoader.load(cosmosNebulaUrl, (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        this.disposables.push(tex);
        this.material.uniforms.uPhotoNebula.value = tex;
        this.material.uniforms.uPhotoNebulaLoaded.value = 1;
      });
    } else if (sceneId === 'aurora_obsidian' && !this.auroraRequested) {
      this.auroraRequested = true;
      this.textureLoader.load(auroraObsidianUrl, (tex) => {
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        this.disposables.push(tex);
        this.material.uniforms.uPhotoAurora.value = tex;
        this.material.uniforms.uPhotoAuroraLoaded.value = 1;
      });
    }
  }

  setBackdropScene(sceneId: BackdropSceneId) {
    this.ensureSceneTexture(sceneId);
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

    this.targetAccent.set(accentHex || '#22d3ee');
    const lerpAmt = Math.min(1, dt * 2.2);
    (u.uColorPrimary.value as THREE.Color).lerp(this.targetPrimary, lerpAmt);
    (u.uColorSecondary.value as THREE.Color).lerp(this.targetSecondary, lerpAmt);
    (u.uColorWarm.value as THREE.Color).lerp(this.targetWarm, lerpAmt);
    (u.uAccent.value as THREE.Color).lerp(this.targetAccent, lerpAmt);
  }

  dispose() {
    this.disposed = true;
    this.disposables.forEach((d) => d.dispose());
    this.geometry.dispose();
    this.material.dispose();
  }
}
