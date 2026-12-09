import * as THREE from 'three';

export const MAX_GPU_RIPPLES = 6;

export interface ParticleShaderUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uMorphProgress: THREE.IUniform<number>;
  uPixelRatio: THREE.IUniform<number>;
  uTurbulence: THREE.IUniform<number>;
  uSpeed: THREE.IUniform<number>;
  uAudioGain: THREE.IUniform<number>;
  uMicBass: THREE.IUniform<number>;
  uMicMid: THREE.IUniform<number>;
  uMicTreble: THREE.IUniform<number>;
  uAgentBass: THREE.IUniform<number>;
  uAgentMid: THREE.IUniform<number>;
  uAgentTreble: THREE.IUniform<number>;
  uCyanWeight: THREE.IUniform<number>;
  uUvWeight: THREE.IUniform<number>;
  uMagWeight: THREE.IUniform<number>;
  uLimeWeight: THREE.IUniform<number>;
  uBulbTint: THREE.IUniform<THREE.Color>;
  uBulbMix: THREE.IUniform<number>;
  uReducedMotion: THREE.IUniform<number>;
  uRipples: THREE.IUniform<THREE.Vector4[]>;
  uRippleColors: THREE.IUniform<THREE.Color[]>;
  uAlphaTest: THREE.IUniform<number>;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aPosFrom;
  attribute vec3 aPosTo;
  attribute float aSeed;
  attribute float aBand;

  uniform float uTime;
  uniform float uMorphProgress;
  uniform float uPixelRatio;
  uniform float uTurbulence;
  uniform float uSpeed;
  uniform float uAudioGain;
  uniform float uMicBass;
  uniform float uMicMid;
  uniform float uMicTreble;
  uniform float uAgentBass;
  uniform float uAgentMid;
  uniform float uAgentTreble;
  uniform float uCyanWeight;
  uniform float uUvWeight;
  uniform float uMagWeight;
  uniform float uLimeWeight;
  uniform vec3 uBulbTint;
  uniform float uBulbMix;
  uniform float uReducedMotion;
  uniform vec4 uRipples[${MAX_GPU_RIPPLES}];
  uniform vec3 uRippleColors[${MAX_GPU_RIPPLES}];

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float easeT = smoothstep(0.0, 1.0, uMorphProgress);
    vec3 basePos = mix(aPosFrom, aPosTo, easeT);

    float motionScale = mix(1.0, 0.16, uReducedMotion);
    float t = uTime * (0.45 + uSpeed * 0.55);

    // Multi-band real FFT energy mapped per particle frequency band
    float bassEnergy = max(uMicBass, uAgentBass * 1.15) * uAudioGain;
    float midEnergy = max(uMicMid, uAgentMid * 1.15) * uAudioGain;
    float trebleEnergy = max(uMicTreble, uAgentTreble * 1.15) * uAudioGain;

    float bandEnergy = aBand < 0.33 ? bassEnergy : (aBand < 0.66 ? midEnergy : trebleEnergy);

    // Smooth organic curl-like displacement
    float amp = (0.07 + uTurbulence * 0.24 + bandEnergy * 0.42) * motionScale;
    vec3 swirl = vec3(
      sin(basePos.y * 1.35 + t * 0.9 + aSeed * 6.2831),
      cos(basePos.x * 1.15 - t * 0.7 + aSeed * 4.12),
      sin(basePos.z * 1.25 + t * 0.8 + aSeed * 5.37)
    ) * amp;

    // Gentle orbital drift around Y axis
    float orbitAng = t * 0.085 * motionScale * (0.5 + aSeed * 0.5);
    float ca = cos(orbitAng);
    float sa = sin(orbitAng);
    vec3 rotated = vec3(
      basePos.x * ca - basePos.z * sa,
      basePos.y,
      basePos.x * sa + basePos.z * ca
    );

    vec3 pos = rotated + swirl;

    // Outer-aura confinement: smoothly push particles outside the central bust/face cylinder
    // so ambient stardust forms a serene outer halo and never floats across her face or chest
    vec2 horiz = pos.xz;
    float horizDist = length(horiz);
    float inBustBand = smoothstep(-0.4, 0.5, pos.y) * smoothstep(5.4, 3.9, pos.y);
    float minAuraRadius = 2.65;
    if (horizDist < minAuraRadius && inBustBand > 0.001) {
      vec2 pushDir = horizDist > 0.001
        ? horiz / horizDist
        : vec2(cos(aSeed * 6.2831), sin(aSeed * 6.2831));
      float targetR = mix(horizDist, minAuraRadius + aSeed * 0.85, inBustBand);
      pos.xz = pushDir * targetR;
      horizDist = targetR;
    }

    // Radial breathing impulse during speech / bass hits
    vec3 radialDir = normalize(pos - vec3(0.0, 2.15, 0.0) + vec3(0.0001));
    pos += radialDir * (bassEnergy * 0.24 + midEnergy * 0.12) * motionScale;

    // 6-slot simultaneous collaborative GPU ripple ring buffer
    vec3 rippleColorBoost = vec3(0.0);
    float rippleGlow = 0.0;
    for (int i = 0; i < ${MAX_GPU_RIPPLES}; i++) {
      float age = uRipples[i].w;
      if (age >= 0.0 && age < 2.8) {
        vec3 diff = pos - uRipples[i].xyz;
        float dist = length(diff);
        float waveRadius = age * 3.85;
        float ring = exp(-pow((dist - waveRadius) * 2.2, 2.0));
        float decay = 1.0 - smoothstep(0.4, 2.8, age);
        float force = ring * decay;
        pos += normalize(diff + vec3(0.0001)) * force * 0.55 * motionScale;
        rippleColorBoost += uRippleColors[i] * force * 1.25;
        rippleGlow += force;
      }
    }

    // AEON Obsidian/Cyan/Ultraviolet harmonic palette
    vec3 cCyan = vec3(0.220, 0.741, 0.973);
    vec3 cUv = vec3(0.545, 0.361, 0.965);
    vec3 cMag = vec3(0.753, 0.518, 0.988);
    vec3 cLime = vec3(0.380, 0.840, 0.960);

    float wSum = max(0.01, uCyanWeight + uUvWeight + uMagWeight + uLimeWeight);
    float pCyan = uCyanWeight / wSum;
    float pUv = (uCyanWeight + uUvWeight) / wSum;
    float pMag = (uCyanWeight + uUvWeight + uMagWeight) / wSum;

    vec3 col;
    if (aSeed < pCyan) {
      col = mix(cCyan, cUv, 0.24);
    } else if (aSeed < pUv) {
      col = mix(cUv, cCyan, 0.22);
    } else if (aSeed < pMag) {
      col = mix(cMag, cUv, 0.30);
    } else {
      col = mix(cLime, cCyan, 0.35);
    }

    // Harmonize peripheral dust with the deep cosmic nebula palette
    vec3 nebulaTwilight = mix(vec3(0.09, 0.24, 0.42), vec3(0.28, 0.16, 0.46), fract(aSeed * 7.13));
    float radialDistFromEon = length(pos - vec3(0.0, 2.15, 0.0));
    float ambientBlend = smoothstep(2.6, 9.2, radialDistFromEon) * 0.44;
    col = mix(col, nebulaTwilight, ambientBlend);

    col = mix(col, uBulbTint, clamp(uBulbMix * 0.20, 0.0, 0.28));
    col += vec3(0.28, 0.52, 0.68) * bandEnergy * 0.55;
    col += rippleColorBoost;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float distCam = max(1.0, -mvPosition.z);

    // Delicate, small outer-aura stardust (never oversized blobs)
    float baseSize = mix(3.4, 8.8, aSeed) + bandEnergy * 4.4 + rippleGlow * 7.2;
    gl_PointSize = clamp((baseSize * uPixelRatio) / distCam, 1.1, 13.5);
    gl_Position = projectionMatrix * mvPosition;

    // Face-corridor clearance + smooth atmospheric depth fade so her face stays 100% unobstructed
    float frontCorridorMask = 1.0 - (
      smoothstep(2.9, 1.65, length(pos.xz)) *
      smoothstep(-0.3, 0.7, pos.z) *
      smoothstep(-0.2, 0.6, pos.y) *
      smoothstep(5.0, 3.8, pos.y)
    );
    float depthFade = 1.0 - smoothstep(9.0, 25.0, distCam);
    vAlpha = clamp((0.18 + aSeed * 0.30 + bandEnergy * 0.26 + rippleGlow * 0.40) * depthFade * frontCorridorMask, 0.0, 0.76);
    vColor = col;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uAlphaTest;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float d = length(centered);
    if (d >= 0.485) discard;

    // C2 smooth radial edge window guarantees alpha & slope hit exact 0.0 well inside the sprite edge,
    // eliminating any visible box-like sprite boundary or circular seam under additive overlap
    float radialNorm = clamp(d / 0.485, 0.0, 1.0);
    float edgeWindow = 1.0 - radialNorm * radialNorm;
    edgeWindow = edgeWindow * edgeWindow;

    // Soft optical bokeh mist halo + HDR pinpoint starlight core
    float mistHalo = exp(-radialNorm * radialNorm * 4.0) * edgeWindow * 0.62;
    float softBody = smoothstep(1.0, 0.14, radialNorm) * edgeWindow * 0.50;
    float hotCore = exp(-radialNorm * radialNorm * 14.0) * edgeWindow;

    vec3 finalColor = vColor * (0.94 + hotCore * 0.52) + vec3(0.75, 0.92, 1.0) * hotCore * 0.54;
    float alpha = clamp((mistHalo + softBody) * vAlpha, 0.0, 0.94);
    if (alpha < uAlphaTest) discard;
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export function createEonParticleMaterial(pixelRatio: number): {
  material: THREE.ShaderMaterial;
  uniforms: ParticleShaderUniforms;
} {
  const ripples: THREE.Vector4[] = [];
  const rippleColors: THREE.Color[] = [];
  for (let i = 0; i < MAX_GPU_RIPPLES; i++) {
    ripples.push(new THREE.Vector4(0, 2.38, 0, -1));
    rippleColors.push(new THREE.Color(0x22d3ee));
  }

  const uniforms: ParticleShaderUniforms = {
    uTime: { value: 0 },
    uMorphProgress: { value: 1 },
    uPixelRatio: { value: pixelRatio },
    uTurbulence: { value: 0.45 },
    uSpeed: { value: 1.0 },
    uAudioGain: { value: 1.15 },
    uMicBass: { value: 0 },
    uMicMid: { value: 0 },
    uMicTreble: { value: 0 },
    uAgentBass: { value: 0 },
    uAgentMid: { value: 0 },
    uAgentTreble: { value: 0 },
    uCyanWeight: { value: 0.95 },
    uUvWeight: { value: 0.85 },
    uMagWeight: { value: 0.55 },
    uLimeWeight: { value: 0.22 },
    uBulbTint: { value: new THREE.Color(0x22d3ee) },
    uBulbMix: { value: 0.2 },
    uReducedMotion: { value: 0 },
    uRipples: { value: ripples },
    uRippleColors: { value: rippleColors },
    uAlphaTest: { value: 0.004 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    alphaTest: 0.004,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: false,
    toneMapped: false,
    fog: false,
  });

  return { material, uniforms };
}
