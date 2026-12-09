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

    // Radial breathing impulse during speech / bass hits
    vec3 radialDir = normalize(pos - vec3(0.0, 2.38, 0.0) + vec3(0.0001));
    pos += radialDir * (bassEnergy * 0.28 + midEnergy * 0.14) * motionScale;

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
        pos += normalize(diff + vec3(0.0001)) * force * 0.65 * motionScale;
        rippleColorBoost += uRippleColors[i] * force * 1.35;
        rippleGlow += force;
      }
    }

    // HELLO EON Obsidian/Cyan/Ultraviolet/Magenta/Lime harmonic palette
    vec3 cCyan = vec3(0.133, 0.827, 0.933);
    vec3 cUv = vec3(0.545, 0.361, 0.965);
    vec3 cMag = vec3(0.878, 0.251, 0.627);
    vec3 cLime = vec3(0.706, 0.973, 0.165);

    float wSum = max(0.01, uCyanWeight + uUvWeight + uMagWeight + uLimeWeight);
    float pCyan = uCyanWeight / wSum;
    float pUv = (uCyanWeight + uUvWeight) / wSum;
    float pMag = (uCyanWeight + uUvWeight + uMagWeight) / wSum;

    vec3 col;
    if (aSeed < pCyan) {
      col = mix(cCyan, cUv, 0.22);
    } else if (aSeed < pUv) {
      col = mix(cUv, cCyan, 0.18);
    } else if (aSeed < pMag) {
      col = mix(cMag, cUv, 0.25);
    } else {
      col = mix(cLime, cCyan, 0.28);
    }

    // Harmonize peripheral dust with the deep cosmic nebula palette so particles & sky feel like one picture
    vec3 nebulaTwilight = mix(vec3(0.09, 0.24, 0.42), vec3(0.28, 0.16, 0.46), fract(aSeed * 7.13));
    float radialDistFromEon = length(pos - vec3(0.0, 2.38, 0.0));
    float ambientBlend = smoothstep(2.4, 9.2, radialDistFromEon) * 0.42;
    col = mix(col, nebulaTwilight, ambientBlend);

    col = mix(col, uBulbTint, clamp(uBulbMix * 0.24, 0.0, 0.32));
    col += vec3(0.32, 0.56, 0.68) * bandEnergy * 0.65;
    col += rippleColorBoost;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float distCam = max(1.0, -mvPosition.z);

    float baseSize = mix(11.0, 28.0, aSeed) + bandEnergy * 12.0 + rippleGlow * 16.0;
    gl_PointSize = clamp((baseSize * uPixelRatio) / distCam, 1.5, 38.0);
    gl_Position = projectionMatrix * mvPosition;

    // Smooth atmospheric depth fade so distant cosmic dust dissolves organically into the nebula
    float depthFade = 1.0 - smoothstep(9.0, 25.0, distCam);
    vAlpha = clamp((0.28 + aSeed * 0.40 + bandEnergy * 0.34 + rippleGlow * 0.45) * depthFade, 0.05, 0.94);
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
