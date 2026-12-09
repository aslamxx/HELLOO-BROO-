import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {
  AssistantChoreographySnapshot,
  AudioSpectrumFrame,
  AvatarFacialTelemetry,
  CameraLodTier,
} from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { AvatarGazeInput, AvatarIntroReveal, EonAvatarHandle } from './avatarTypes';

/**
 * Primary 3D Avatar Model Identity: `aeon-bust-textured.glb` (with `/models/aeon-avatar.glb` support).
 * Supports `.glb` / `.gltf` assets in `/public/models/` (discovered via zero-404 `/api/models/avatar`),
 * `VITE_EON_AVATAR_GLB_URL` env override, or locally uploaded `.glb` / multi-file `.gltf` bundles.
 */
export const DEFAULT_AVATAR_BASENAME = 'aeon-avatar';
export const DEFAULT_AVATAR_URL = '/models/aeon-avatar.glb';

const ENV_AVATAR_URL =
  typeof import.meta !== 'undefined'
    ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        ?.VITE_EON_AVATAR_GLB_URL
    : undefined;

/**
 * Validates that a candidate avatar URL actually points to a .glb/.gltf model
 * (or local blob: upload), rejecting stray autofill strings such as "1998".
 */
export function isValidGlbAvatarUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:')) return true;
  if (/\/eon-avatar\.glb(\?.*)?$/i.test(trimmed)) return false;
  return /^(https?:\/\/.+\.(glb|gltf)(\?.*)?$|\/models\/.+\.(glb|gltf)(\?.*)?$)/i.test(trimmed);
}

/**
 * Zero-404 server-assisted model discovery defaulting directly to `/models/aeon-avatar.glb`.
 */
export async function discoverDefaultAvatarUrl(
  signal?: AbortSignal
): Promise<{ url: string; filename: string } | null> {
  if (isValidGlbAvatarUrl(ENV_AVATAR_URL)) {
    const clean = ENV_AVATAR_URL!.trim();
    return {
      url: clean,
      filename: clean.split('/').pop() || `${DEFAULT_AVATAR_BASENAME}.glb`,
    };
  }

  try {
    const resp = await fetch('/api/models/avatar', { signal, cache: 'no-store' });
    if (resp.ok) {
      const data = (await resp.json()) as {
        available?: boolean;
        url?: string | null;
        filename?: string | null;
      };
      if (data.available && isValidGlbAvatarUrl(data.url)) {
        return {
          url: data.url!,
          filename: data.filename || `${DEFAULT_AVATAR_BASENAME}.glb`,
        };
      }
    }
  } catch {
    // Fall through directly to /models/aeon-avatar.glb
  }

  return {
    url: DEFAULT_AVATAR_URL,
    filename: 'aeon-avatar.glb',
  };
}

interface BoundMorphTarget {
  influences: number[];
  nameByIndex: string[];
  // Lip-sync viseme channels
  jawOpenIndices: number[];
  mouthLowerDownIndices: number[];
  mouthUpperUpIndices: number[];
  mouthStretchIndices: number[];
  mouthFunnelIndices: number[];
  mouthPuckerIndices: number[];
  mouthCloseIndices: number[];
  mouthPressIndices: number[];
  visemeAAIndices: number[];
  visemeEEIndices: number[];
  visemeOOIndices: number[];
  // Bilateral eye blink & expression channels
  blinkLeftIndices: number[];
  blinkRightIndices: number[];
  eyeWideIndices: number[];
  eyeSquintIndices: number[];
  // 8 ARKit eye-look gaze morph channels
  eyeLookInLeftIndices: number[];
  eyeLookOutLeftIndices: number[];
  eyeLookUpLeftIndices: number[];
  eyeLookDownLeftIndices: number[];
  eyeLookInRightIndices: number[];
  eyeLookOutRightIndices: number[];
  eyeLookUpRightIndices: number[];
  eyeLookDownRightIndices: number[];
  // Brows, cheeks & mouth emotion channels
  browInnerUpIndices: number[];
  browOuterUpIndices: number[];
  browDownIndices: number[];
  cheekSquintIndices: number[];
  mouthFrownIndices: number[];
  smileIndices: number[];
}

interface BoneRestPose {
  bone: THREE.Object3D;
  restX: number;
  restY: number;
  restZ: number;
}

interface HoloShaderUniforms {
  uRimVioletColor: { value: THREE.Color };
  uRimCyanColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uMaterialize: { value: number };
  uMinY: { value: number };
  uHeight: { value: number };
  uBottomFadeHeight: { value: number };
  uStaticFaceDeform: { value: number };
  uJawOpen: { value: number };
  uMouthOpen: { value: number };
  uMouthWide: { value: number };
  uBlinkWeight: { value: number };
  uSmileWeight: { value: number };
  uBrowLift: { value: number };
}

function createBackAuraTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0.0, 'rgba(139, 92, 246, 0.36)');
    grad.addColorStop(0.42, 'rgba(56, 189, 248, 0.16)');
    grad.addColorStop(0.74, 'rgba(126, 34, 206, 0.06)');
    grad.addColorStop(1.0, 'rgba(8, 8, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
    grad.addColorStop(0.0, 'rgba(4, 3, 10, 0.88)');
    grad.addColorStop(0.45, 'rgba(8, 5, 18, 0.56)');
    grad.addColorStop(0.78, 'rgba(139, 92, 246, 0.16)');
    grad.addColorStop(1.0, 'rgba(6, 6, 9, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Normalizes albedo texture color space, enables crisp anisotropic filtering,
 * and enhances MeshStandardMaterial / MeshPhysicalMaterial with a silhouette-only
 * pinkish-violet (#A855F7 -> #D946EF) Fresnel rim shader that preserves facial detail.
 */
function enhanceAvatarMaterial(
  mat: THREE.Material,
  uniforms: HoloShaderUniforms,
  isSoftwareGl: boolean,
  hasMouthSeamAttr = false
): void {
  const stdMat = mat as THREE.MeshStandardMaterial;

  if (stdMat.map) {
    stdMat.map.colorSpace = THREE.SRGBColorSpace;
    stdMat.map.anisotropy = isSoftwareGl ? 1 : 4;
    stdMat.map.needsUpdate = true;
  }
  if (stdMat.emissiveMap) {
    stdMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
  }
  if (stdMat.roughnessMap) {
    stdMat.roughnessMap.anisotropy = isSoftwareGl ? 1 : 4;
  }
  if (stdMat.normalMap) {
    stdMat.normalMap.anisotropy = isSoftwareGl ? 1 : 4;
  }

  if (typeof stdMat.envMapIntensity === 'number') {
    stdMat.envMapIntensity = Math.min(stdMat.envMapIntensity || 0.72, 0.78);
  }
  if (typeof stdMat.roughness === 'number' && !stdMat.roughnessMap) {
    stdMat.roughness = Math.max(stdMat.roughness, 0.36);
  }

  if (
    !isSoftwareGl &&
    (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial)
  ) {
    if (uniforms.uBottomFadeHeight.value > 0.001) {
      mat.transparent = true;
      mat.depthWrite = true;
    }

    const prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (prevCompile) prevCompile(shader, renderer);

      shader.uniforms.uRimVioletColor = uniforms.uRimVioletColor;
      shader.uniforms.uRimCyanColor = uniforms.uRimCyanColor;
      shader.uniforms.uRimStrength = uniforms.uRimStrength;
      shader.uniforms.uMaterialize = uniforms.uMaterialize;
      shader.uniforms.uMinY = uniforms.uMinY;
      shader.uniforms.uHeight = uniforms.uHeight;
      shader.uniforms.uBottomFadeHeight = uniforms.uBottomFadeHeight;
      shader.uniforms.uStaticFaceDeform = uniforms.uStaticFaceDeform;
      shader.uniforms.uJawOpen = uniforms.uJawOpen;
      shader.uniforms.uMouthOpen = uniforms.uMouthOpen;
      shader.uniforms.uMouthWide = uniforms.uMouthWide;
      shader.uniforms.uBlinkWeight = uniforms.uBlinkWeight;
      shader.uniforms.uSmileWeight = uniforms.uSmileWeight;
      shader.uniforms.uBrowLift = uniforms.uBrowLift;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          ${hasMouthSeamAttr ? 'attribute float _aeon_mouth_mask;' : ''}
          uniform float uMinY;
          uniform float uHeight;
          uniform float uStaticFaceDeform;
          uniform float uMouthOpen;
          uniform float uMouthWide;
          uniform float uBlinkWeight;
          uniform float uSmileWeight;
          uniform float uBrowLift;
          varying vec3 vEonWorldPos;
          varying vec3 vEonWorldNormal;
          varying float vEonEyeMask;
          varying float vEonMouthSeam;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 eonPreWorld = modelMatrix * vec4(transformed, 1.0);
          float eonYNorm = clamp((eonPreWorld.y - uMinY) / max(0.001, uHeight), 0.0, 1.0);
          float eonFrontFace = smoothstep(0.0, 0.35, eonPreWorld.z) * smoothstep(0.55, 0.0, abs(eonPreWorld.x));
          float eonMouthZone = exp(-pow((eonYNorm - 0.56) / 0.062, 2.0)) * smoothstep(0.32, 0.0, abs(eonPreWorld.x)) * eonFrontFace;
          float eonCheekZone = exp(-pow((eonYNorm - 0.62) / 0.065, 2.0)) * smoothstep(0.05, 0.24, abs(eonPreWorld.x)) * smoothstep(0.45, 0.2, abs(eonPreWorld.x)) * eonFrontFace;
          float eonBrowZone = exp(-pow((eonYNorm - 0.745) / 0.045, 2.0)) * smoothstep(0.38, 0.0, abs(eonPreWorld.x)) * eonFrontFace;
          float eonEyeZone = exp(-pow((eonYNorm - 0.695) / 0.026, 2.0)) * smoothstep(0.05, 0.16, abs(eonPreWorld.x)) * smoothstep(0.34, 0.18, abs(eonPreWorld.x)) * eonFrontFace;
          vEonEyeMask = eonEyeZone * uStaticFaceDeform;
          vEonMouthSeam = ${hasMouthSeamAttr ? 'clamp(_aeon_mouth_mask, 0.0, 1.0)' : '0.0'};

          if (uStaticFaceDeform > 0.5) {
            transformed.y -= eonMouthZone * uMouthOpen * 0.026;
            transformed.z += eonMouthZone * (uMouthOpen * 0.012 + uMouthWide * 0.008);
            transformed.x *= 1.0 + eonMouthZone * (uMouthWide * 0.032 + uSmileWeight * 0.022);
            transformed.y += eonCheekZone * uSmileWeight * 0.014;
            transformed.y += eonBrowZone * uBrowLift * 0.012;
            transformed.y -= eonEyeZone * uBlinkWeight * 0.009;
          }`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 eonWorldPos = modelMatrix * vec4(transformed, 1.0);
          vEonWorldPos = eonWorldPos.xyz;
          vEonWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uRimVioletColor;
          uniform vec3 uRimCyanColor;
          uniform float uRimStrength;
          uniform float uMaterialize;
          uniform float uMinY;
          uniform float uHeight;
          uniform float uBottomFadeHeight;
          uniform float uJawOpen;
          uniform float uBlinkWeight;
          varying vec3 vEonWorldPos;
          varying vec3 vEonWorldNormal;
          varying float vEonEyeMask;
          varying float vEonMouthSeam;`
        )
        .replace(
          '#include <dithering_fragment>',
          `
          vec3 eonViewDir = normalize(cameraPosition - vEonWorldPos);
          vec3 eonNorm = normalize(vEonWorldNormal);
          float eonNdotV = clamp(dot(eonNorm, eonViewDir), 0.0, 1.0);
          float eonRim = pow(1.0 - eonNdotV, 3.2);
          float eonUpperRimBoost = smoothstep(0.28, 0.85, clamp((vEonWorldPos.y - uMinY) / max(0.001, uHeight), 0.0, 1.0));
          float eonSideMix = clamp(eonNorm.x * 0.55 + 0.5, 0.0, 1.0);
          vec3 eonRimCol = mix(uRimVioletColor, uRimCyanColor, eonSideMix);
          float eonHeightNorm = clamp((vEonWorldPos.y - uMinY) / max(0.001, uHeight), 0.0, 1.0);
          float eonSweepBand = smoothstep(0.14, 0.0, abs(eonHeightNorm - uMaterialize)) * (1.0 - step(0.995, uMaterialize));
          float eonRevealMask = smoothstep(uMaterialize + 0.04, uMaterialize - 0.02, eonHeightNorm);

          float eonBottomFade = uBottomFadeHeight > 0.001
            ? smoothstep(0.015, uBottomFadeHeight, eonHeightNorm)
            : 1.0;
          float eonBottomGlowBand = uBottomFadeHeight > 0.001
            ? smoothstep(uBottomFadeHeight + 0.08, 0.04, eonHeightNorm) * eonBottomFade
            : 0.0;

          // Dynamic inner lip-seam oral cavity shading when jawOpen > 0.1
          float eonSeamDepth = smoothstep(0.10, 0.50, uJawOpen) * vEonMouthSeam;
          vec3 eonSeamTint = mix(vec3(1.0), vec3(0.30, 0.22, 0.24), eonSeamDepth);
          gl_FragColor.rgb *= eonSeamTint;

          gl_FragColor.rgb *= 1.0 - clamp(vEonEyeMask * uBlinkWeight * 0.42, 0.0, 0.48);
          gl_FragColor.rgb += eonRimCol * eonRim * (0.30 + uRimStrength * 0.68) * (0.72 + eonUpperRimBoost * 0.45);
          gl_FragColor.rgb += mix(uRimCyanColor, uRimVioletColor, 0.48) * eonBottomGlowBand * 0.34;
          gl_FragColor.rgb += mix(uRimVioletColor, uRimCyanColor, 0.5) * eonSweepBand * 0.72;
          gl_FragColor.a *= eonBottomFade * mix(1.0, eonRevealMask, 1.0 - step(0.995, uMaterialize));
          if (gl_FragColor.a < 0.008) discard;
          #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () =>
      hasMouthSeamAttr ? 'eon-aeon-bust-fresnel-fade-v4-seam' : 'eon-aeon-bust-fresnel-fade-v4';
    mat.needsUpdate = true;
  }
}

function collectMorphBindings(mesh: THREE.Mesh): BoundMorphTarget | null {
  const dict = mesh.morphTargetDictionary;
  const influences = mesh.morphTargetInfluences;
  if (!dict || !influences) return null;

  const nameByIndex: string[] = new Array<string>(influences.length).fill('');
  const entry: BoundMorphTarget = {
    influences,
    nameByIndex,
    jawOpenIndices: [],
    mouthLowerDownIndices: [],
    mouthUpperUpIndices: [],
    mouthStretchIndices: [],
    mouthFunnelIndices: [],
    mouthPuckerIndices: [],
    mouthCloseIndices: [],
    mouthPressIndices: [],
    visemeAAIndices: [],
    visemeEEIndices: [],
    visemeOOIndices: [],
    blinkLeftIndices: [],
    blinkRightIndices: [],
    eyeWideIndices: [],
    eyeSquintIndices: [],
    eyeLookInLeftIndices: [],
    eyeLookOutLeftIndices: [],
    eyeLookUpLeftIndices: [],
    eyeLookDownLeftIndices: [],
    eyeLookInRightIndices: [],
    eyeLookOutRightIndices: [],
    eyeLookUpRightIndices: [],
    eyeLookDownRightIndices: [],
    browInnerUpIndices: [],
    browOuterUpIndices: [],
    browDownIndices: [],
    cheekSquintIndices: [],
    mouthFrownIndices: [],
    smileIndices: [],
  };

  for (const [rawName, idx] of Object.entries(dict)) {
    if (idx >= 0 && idx < nameByIndex.length) {
      nameByIndex[idx] = rawName;
    }
    const n = rawName.toLowerCase();

    if (n === 'jawopen' || /jaw.?open|mouth.?open|vrc\.v_aa|viseme_aa|^aa$|^a$|open_mouth/.test(n)) {
      entry.jawOpenIndices.push(idx);
      if (/aa|^a$/.test(n)) entry.visemeAAIndices.push(idx);
    } else if (/mouth.?lower.?down/.test(n)) {
      entry.mouthLowerDownIndices.push(idx);
    } else if (/mouth.?upper.?up/.test(n)) {
      entry.mouthUpperUpIndices.push(idx);
    } else if (/mouth.?stretch|viseme_e|viseme_ih|vrc\.v_e|vrc\.v_ih|mouth.?wide|^e$/.test(n)) {
      entry.mouthStretchIndices.push(idx);
      entry.visemeEEIndices.push(idx);
    } else if (/mouth.?funnel|viseme_o|vrc\.v_oh|^o$/.test(n)) {
      entry.mouthFunnelIndices.push(idx);
      entry.visemeOOIndices.push(idx);
    } else if (/mouth.?pucker|viseme_u|vrc\.v_ou/.test(n)) {
      entry.mouthPuckerIndices.push(idx);
    } else if (/mouth.?close|viseme_pp|viseme_sil|vrc\.v_pp/.test(n)) {
      entry.mouthCloseIndices.push(idx);
    } else if (/mouth.?press/.test(n)) {
      entry.mouthPressIndices.push(idx);
    } else if (/eyeblinkleft|blink_left/.test(n)) {
      entry.blinkLeftIndices.push(idx);
    } else if (/eyeblinkright|blink_right/.test(n)) {
      entry.blinkRightIndices.push(idx);
    } else if (/eyesclosed|blink|eye.?close/.test(n)) {
      entry.blinkLeftIndices.push(idx);
      entry.blinkRightIndices.push(idx);
    } else if (/eyewide/.test(n)) {
      entry.eyeWideIndices.push(idx);
    } else if (/eyesquint/.test(n)) {
      entry.eyeSquintIndices.push(idx);
    } else if (/eyelookinleft/.test(n)) {
      entry.eyeLookInLeftIndices.push(idx);
    } else if (/eyelookoutleft/.test(n)) {
      entry.eyeLookOutLeftIndices.push(idx);
    } else if (/eyelookupleft/.test(n)) {
      entry.eyeLookUpLeftIndices.push(idx);
    } else if (/eyelookdownleft/.test(n)) {
      entry.eyeLookDownLeftIndices.push(idx);
    } else if (/eyelookinright/.test(n)) {
      entry.eyeLookInRightIndices.push(idx);
    } else if (/eyelookoutright/.test(n)) {
      entry.eyeLookOutRightIndices.push(idx);
    } else if (/eyelookupright/.test(n)) {
      entry.eyeLookUpRightIndices.push(idx);
    } else if (/eyelookdownright/.test(n)) {
      entry.eyeLookDownRightIndices.push(idx);
    } else if (/brow.?inner.?up/.test(n)) {
      entry.browInnerUpIndices.push(idx);
    } else if (/brow.?outer.?up|brow.?up/.test(n)) {
      entry.browOuterUpIndices.push(idx);
    } else if (/brow.?down|brow.?furrow|frown.?brow/.test(n)) {
      entry.browDownIndices.push(idx);
    } else if (/cheek.?squint/.test(n)) {
      entry.cheekSquintIndices.push(idx);
    } else if (/mouth.?frown|frown/.test(n)) {
      entry.mouthFrownIndices.push(idx);
    } else if (/mouth.?smile|smile/.test(n)) {
      entry.smileIndices.push(idx);
    }
  }

  const totalBound =
    entry.jawOpenIndices.length +
    entry.mouthLowerDownIndices.length +
    entry.mouthUpperUpIndices.length +
    entry.mouthStretchIndices.length +
    entry.mouthFunnelIndices.length +
    entry.mouthPuckerIndices.length +
    entry.mouthCloseIndices.length +
    entry.mouthPressIndices.length +
    entry.blinkLeftIndices.length +
    entry.blinkRightIndices.length +
    entry.eyeLookInLeftIndices.length +
    entry.eyeLookOutRightIndices.length +
    entry.browInnerUpIndices.length +
    entry.smileIndices.length;

  return totalBound > 0 ? entry : null;
}

function disposeGltfResources(root: THREE.Object3D): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  const textureKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'alphaMap',
    'bumpMap',
    'displacementMap',
    'lightMap',
    'envMap',
    'clearcoatMap',
    'clearcoatRoughnessMap',
    'clearcoatNormalMap',
    'sheenColorMap',
    'sheenRoughnessMap',
    'transmissionMap',
    'thicknessMap',
    'specularIntensityMap',
    'specularColorMap',
  ] as const;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry && !disposedGeometries.has(mesh.geometry)) {
        disposedGeometries.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const m of mats) {
        if (!m || disposedMaterials.has(m)) continue;
        disposedMaterials.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const key of textureKeys) {
          const val = rec[key];
          if (val instanceof THREE.Texture && !disposedTextures.has(val)) {
            disposedTextures.add(val);
            val.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}

function createConfiguredGltfLoader(resourceMap?: Record<string, string>): {
  loader: GLTFLoader;
  draco: DRACOLoader;
} {
  const manager = new THREE.LoadingManager();
  if (resourceMap && Object.keys(resourceMap).length > 0) {
    manager.setURLModifier((requestedUrl: string) => {
      if (resourceMap[requestedUrl]) return resourceMap[requestedUrl];
      const decoded = decodeURIComponent(requestedUrl).replace(/^\.\//, '');
      if (resourceMap[decoded]) return resourceMap[decoded];
      const base = decoded.split('/').pop() || decoded;
      if (resourceMap[base]) return resourceMap[base];
      const lowerBase = base.toLowerCase();
      for (const [k, v] of Object.entries(resourceMap)) {
        if (k.toLowerCase() === lowerBase || k.toLowerCase().endsWith(`/${lowerBase}`)) {
          return v;
        }
      }
      return requestedUrl;
    });
  }

  const loader = new GLTFLoader(manager);
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  return { loader, draco };
}

function loadGltfFromUrl(
  url: string,
  signal?: AbortSignal,
  resourceMap?: Record<string, string>
): Promise<GLTF> {
  return new Promise<GLTF>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const { loader, draco } = createConfiguredGltfLoader(resourceMap);
    let settled = false;

    const cleanup = () => {
      draco.dispose();
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    loader.load(
      url,
      (gltf) => {
        if (settled) {
          disposeGltfResources(gltf.scene);
          return;
        }
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        cleanup();
        resolve(gltf);
      },
      undefined,
      (error) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        cleanup();
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    );
  });
}

/**
 * Loads `aeon-bust-textured.glb` (or `/models/aeon-avatar.glb`) from `/public/models/` (discovered
 * via zero-404 `/api/models/avatar` or `VITE_EON_AVATAR_GLB_URL`) and mounts it above the holographic
 * Earth pedestal with pinkish-violet (#A855F7-#D946EF) rim lighting and procedural breathing.
 */
export async function loadDefaultGlbAvatar(
  isSoftwareGl: boolean,
  signal?: AbortSignal
): Promise<{ handle: EonAvatarHandle; filename: string } | null> {
  const discovered = await discoverDefaultAvatarUrl(signal);
  if (!discovered) return null;

  let activeUrl = discovered.url;
  let activeFilename = discovered.filename;
  let gltf: GLTF;

  try {
    gltf = await loadGltfFromUrl(activeUrl, signal);
  } catch (primaryErr) {
    if (signal?.aborted || activeUrl === '/models/aeon-bust-textured.glb') {
      throw primaryErr;
    }
    console.warn(
      `[AEON Avatar] Primary GLB "${activeUrl}" failed, retrying /models/aeon-bust-textured.glb:`,
      primaryErr
    );
    activeUrl = '/models/aeon-bust-textured.glb';
    activeFilename = 'aeon-bust-textured.glb';
    gltf = await loadGltfFromUrl(activeUrl, signal);
  }

  if (signal?.aborted) {
    disposeGltfResources(gltf.scene);
    throw new DOMException('Aborted', 'AbortError');
  }
  return {
    handle: buildGlbAvatarHandle(gltf, isSoftwareGl, activeUrl),
    filename: activeFilename,
  };
}

/**
 * Loads a user-uploaded `.glb` or `.gltf` (optionally with external `.bin` & texture resource map)
 * and equips it with pedestal framing, pinkish-violet `#A855F7`–`#D946EF` Fresnel rim lighting,
 * procedural breathing, and voice-reactive glow.
 */
export async function loadCustomGlbAvatar(
  url: string,
  isSoftwareGl: boolean,
  signal?: AbortSignal,
  resourceMap?: Record<string, string>
): Promise<EonAvatarHandle> {
  const safeUrl = isValidGlbAvatarUrl(url) ? url.trim() : DEFAULT_AVATAR_URL;
  if (safeUrl !== url.trim()) {
    console.warn(
      `[AEON Avatar] Ignored invalid custom avatar URL "${url}"; defaulting to ${DEFAULT_AVATAR_URL}`
    );
  }
  const gltf = await loadGltfFromUrl(safeUrl, signal, resourceMap);
  if (signal?.aborted) {
    disposeGltfResources(gltf.scene);
    throw new DOMException('Aborted', 'AbortError');
  }
  return buildGlbAvatarHandle(gltf, isSoftwareGl, safeUrl);
}

function describeTexture(tex: THREE.Texture | null | undefined): string | null {
  if (!tex) return null;
  const img = tex.image as { width?: number; height?: number } | undefined;
  const dims = img?.width && img?.height ? `${img.width}x${img.height}` : 'loaded';
  return `${tex.name || 'embedded'} (${dims})`;
}

function buildGlbAvatarHandle(
  gltf: GLTF,
  isSoftwareGl: boolean,
  sourceUrl = '/models/aeon-avatar.glb'
): EonAvatarHandle {
  const root = new THREE.Group();
  root.name = 'AeonAvatarRoot';

  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  const motionPivot = new THREE.Group();
  modelPivot.add(motionPivot);

  const model = gltf.scene;
  model.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const maxDim = Math.max(0.001, rawSize.x, rawSize.y, rawSize.z);
  const heightRatio = rawSize.y / Math.max(0.001, Math.max(rawSize.x, rawSize.z));
  const isFullBody = heightRatio >= 1.45;

  // Frame both sculpted busts (`aeon-bust-textured.glb`) and full-body rigs (`aeon-avatar.glb`) cleanly above pedestal
  const targetHeight = isFullBody ? 4.48 : 3.25;
  const scaleFactor = targetHeight / (rawSize.y > 0.001 ? rawSize.y : maxDim);
  model.scale.setScalar(scaleFactor);

  // Ground bottom-center directly into the glowing holographic emitter pedestal (eliminates floating gap)
  const PLINTH_SURFACE_Y = 0.168;
  model.position.set(
    -rawCenter.x * scaleFactor,
    -rawBox.min.y * scaleFactor,
    -rawCenter.z * scaleFactor
  );
  modelPivot.position.set(0, isFullBody ? PLINTH_SURFACE_Y : PLINTH_SURFACE_Y + 0.12, 0);
  motionPivot.add(model);

  model.updateMatrixWorld(true);
  const normalizedBox = new THREE.Box3().setFromObject(model);
  const normSize = new THREE.Vector3();
  const normCenter = new THREE.Vector3();
  normalizedBox.getSize(normSize);
  normalizedBox.getCenter(normCenter);

  const restWorldBounds = new THREE.Box3().setFromObject(modelPivot);

  // Cool violet (#A855F7) + cyan (#38BDF8) Fresnel silhouette & smooth bottom-edge alpha fade uniforms
  const shaderUniforms: HoloShaderUniforms = {
    uRimVioletColor: { value: new THREE.Color(0xa855f7) },
    uRimCyanColor: { value: new THREE.Color(0x38bdf8) },
    uRimStrength: { value: 0.54 },
    uMaterialize: { value: 1.0 },
    uMinY: { value: restWorldBounds.min.y },
    uHeight: { value: Math.max(0.5, restWorldBounds.max.y - restWorldBounds.min.y) },
    uBottomFadeHeight: { value: isFullBody ? 0.0 : 0.21 },
    uStaticFaceDeform: { value: 0 },
    uJawOpen: { value: 0 },
    uMouthOpen: { value: 0 },
    uMouthWide: { value: 0 },
    uBlinkWeight: { value: 0 },
    uSmileWeight: { value: 0.12 },
    uBrowLift: { value: 0.06 },
  };

  // Traverse meshes: enhance materials, discover morph targets & skeleton bones
  const boundMorphs: BoundMorphTarget[] = [];
  const bones: {
    head: BoneRestPose | null;
    neck: BoneRestPose | null;
    spine: BoneRestPose | null;
    chest: BoneRestPose | null;
    jaw: BoneRestPose | null;
    leftShoulder: BoneRestPose | null;
    rightShoulder: BoneRestPose | null;
    leftHand: BoneRestPose | null;
    rightHand: BoneRestPose | null;
  } = {
    head: null,
    neck: null,
    spine: null,
    chest: null,
    jaw: null,
    leftShoulder: null,
    rightShoulder: null,
    leftHand: null,
    rightHand: null,
  };

  const enhancedMats = new Set<THREE.Material>();
  let totalMorphCount = 0;

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      if (mesh.morphTargetDictionary) {
        totalMorphCount += Object.keys(mesh.morphTargetDictionary).length;
      }

      const hasMouthSeamAttr = Boolean(mesh.geometry?.getAttribute('_aeon_mouth_mask'));
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const m of mats) {
        if (m && !enhancedMats.has(m)) {
          enhancedMats.add(m);
          enhanceAvatarMaterial(m, shaderUniforms, isSoftwareGl, hasMouthSeamAttr);
        }
      }

      const morphBinding = collectMorphBindings(mesh);
      if (morphBinding) {
        boundMorphs.push(morphBinding);
      }
    }

    const name = obj.name.toLowerCase();
    const isBoneLike = (obj as THREE.Bone).isBone || obj.type === 'Bone';
    if (isBoneLike || /head|neck|spine|chest|jaw|shoulder|hand/i.test(name)) {
      const makeRest = (): BoneRestPose => ({
        bone: obj,
        restX: obj.rotation.x,
        restY: obj.rotation.y,
        restZ: obj.rotation.z,
      });
      if (!bones.head && /(^|[_:.\-\s])head($|[_:.\-\s0-9])|bip01_head|mixamorighead/.test(name)) {
        bones.head = makeRest();
      } else if (!bones.neck && /(^|[_:.\-\s])neck($|[_:.\-\s0-9])|bip01_neck|mixamorigneck/.test(name)) {
        bones.neck = makeRest();
      } else if (!bones.jaw && /jaw/.test(name)) {
        bones.jaw = makeRest();
      } else if (!bones.chest && /(upper.?chest|chest|spine2|spine_02|bip01_spine2)/.test(name)) {
        bones.chest = makeRest();
      } else if (!bones.spine && /(spine1|spine_01|^spine$|bip01_spine)/.test(name)) {
        bones.spine = makeRest();
      } else if (!bones.leftShoulder && /(left|l_).*(shoulder|upperarm|clavicle)/.test(name)) {
        bones.leftShoulder = makeRest();
      } else if (!bones.rightShoulder && /(right|r_).*(shoulder|upperarm|clavicle)/.test(name)) {
        bones.rightShoulder = makeRest();
      } else if (!bones.leftHand && /(left|l_).*(hand|wrist)/.test(name)) {
        bones.leftHand = makeRest();
      } else if (!bones.rightHand && /(right|r_).*(hand|wrist)/.test(name)) {
        bones.rightHand = makeRest();
      }
    }
  });

  const hasSkeletonRig = Boolean(
    bones.head || bones.neck || bones.chest || bones.spine || bones.jaw
  );
  const boundMouthMorphCount = boundMorphs.reduce(
    (sum, t) =>
      sum +
      t.jawOpenIndices.length +
      t.mouthLowerDownIndices.length +
      t.mouthUpperUpIndices.length +
      t.mouthStretchIndices.length +
      t.mouthFunnelIndices.length +
      t.mouthPuckerIndices.length +
      t.mouthCloseIndices.length +
      t.mouthPressIndices.length,
    0
  );
  const hasJawMorph = boundMorphs.some(
    (t) => t.jawOpenIndices.length > 0 || t.visemeAAIndices.length > 0
  );
  // Enable GPU vertex-zone lip-sync, eye blink & micro-expressions on unrigged sculpted busts only
  shaderUniforms.uStaticFaceDeform.value = !hasJawMorph && !bones.jaw && !isFullBody ? 1.0 : 0.0;

  // Diagnostic verification log: exact loaded GLB mesh names, PBR material textures, morph targets & skeleton bones
  const meshDiagnostics: Array<{
    name: string;
    type: string;
    morphTargetCount: number;
    materials: Array<{
      name: string;
      type: string;
      map: string | null;
      roughnessMap: string | null;
      metalnessMap: string | null;
      normalMap: string | null;
      emissiveMap: string | null;
    }>;
  }> = [];
  model.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    meshDiagnostics.push({
      name: m.name || '(unnamed)',
      type: m.type,
      morphTargetCount: m.morphTargetDictionary ? Object.keys(m.morphTargetDictionary).length : 0,
      materials: mats.map((mat) => {
        const std = mat as THREE.MeshStandardMaterial;
        return {
          name: mat.name || '(unnamed)',
          type: mat.type,
          map: describeTexture(std.map),
          roughnessMap: describeTexture(std.roughnessMap),
          metalnessMap: describeTexture(std.metalnessMap),
          normalMap: describeTexture(std.normalMap),
          emissiveMap: describeTexture(std.emissiveMap),
        };
      }),
    });
  });
  console.info('[AEON Avatar] Active GLB model loaded:', {
    url: sourceUrl,
    meshes: meshDiagnostics,
    totalMorphTargets: totalMorphCount,
    boundMouthMorphs: boundMouthMorphCount,
    skeletonBones: Object.entries(bones)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => `${k}:${v?.bone.name}`),
  });

  // Void-blended emitter foundation + radial #A855F7->#D946EF glow disc, volumetric vertical beam & shoulder hex frame
  const helperDisposables: Array<{ dispose: () => void }> = [];

  // Ultra-subtle matte obsidian anchor pad (zero hard silver rim so the bust blends into #060609)
  const plinthGeo = new THREE.CylinderGeometry(1.06, 1.32, 0.14, isSoftwareGl ? 32 : 64);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x060609,
    metalness: 0.12,
    roughness: 0.92,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, 0.07, 0);
  root.add(plinthMesh);
  helperDisposables.push(plinthGeo, plinthMat);

  const contactShadowTex = createContactShadowTexture();
  const contactShadowGeo = new THREE.CircleGeometry(1.12, isSoftwareGl ? 24 : 48);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: isFullBody ? 0.65 : 0.34,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, PLINTH_SURFACE_Y + 0.002, 0);
  root.add(contactShadow);
  helperDisposables.push(contactShadowTex, contactShadowGeo, contactShadowMat);

  // Soft radial alpha-falloff emitter glow disc (#A855F7 -> #D946EF -> transparent into void)
  const emitterDiscUniforms = {
    uColorInner: { value: new THREE.Color(0xa855f7) },
    uColorOuter: { value: new THREE.Color(0xd946ef) },
    uOpacity: { value: 0.56 },
    uTime: { value: 0 },
  };
  const emitterDiscGeo = new THREE.CircleGeometry(1.95, isSoftwareGl ? 32 : 64);
  const emitterDiscMat = new THREE.ShaderMaterial({
    uniforms: emitterDiscUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColorInner;
      uniform vec3 uColorOuter;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;
        // Soft Gaussian core + feathered outer aura dissolving smoothly to 0.0
        float core = exp(-r * r * 5.2);
        float halo = pow(max(0.0, 1.0 - r), 2.35) * 0.68;
        float softRing = exp(-pow((r - 0.46) / 0.11, 2.0)) * 0.28;
        float shimmer = 0.94 + 0.06 * sin(uTime * 1.4 - r * 5.0);
        vec3 col = mix(uColorInner, uColorOuter, smoothstep(0.18, 0.78, r));
        float alpha = (core * 0.62 + halo * 0.44 + softRing) * smoothstep(1.0, 0.58, r) * shimmer * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const emitterDisc = new THREE.Mesh(emitterDiscGeo, emitterDiscMat);
  emitterDisc.rotation.x = -Math.PI / 2;
  emitterDisc.position.set(0, PLINTH_SURFACE_Y + 0.014, 0);
  root.add(emitterDisc);
  helperDisposables.push(emitterDiscGeo, emitterDiscMat);

  // Faint vertical volumetric projection beam + 450ms upward THINKING pulse shader
  const beamHeight = isFullBody ? 2.6 : 2.35;
  const beamUniforms = {
    uColor: { value: new THREE.Color(0xa855f7) },
    uPulseColor: { value: new THREE.Color(0xd946ef) },
    uOpacity: { value: isFullBody ? 0.12 : 0.22 },
    uPulsePos: { value: -0.5 },
    uPulseStrength: { value: 0 },
    uTime: { value: 0 },
  };
  const emitterSkirtGeo = new THREE.CylinderGeometry(
    1.18,
    0.94,
    beamHeight,
    isSoftwareGl ? 28 : 56,
    1,
    true
  );
  const emitterSkirtMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      uniform vec3 uPulseColor;
      uniform float uOpacity;
      uniform float uPulsePos;
      uniform float uPulseStrength;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // Soft edge fade using view-facing falloff so cylinder edges never look hard
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float softSide = pow(ndotv, 1.15);
        // Smooth vertical fade from emitter pad up into dark void
        float bottomFade = smoothstep(0.0, 0.14, vUv.y);
        float topFade = pow(max(0.0, 1.0 - vUv.y), 1.85);
        float verticalMask = bottomFade * topFade;
        // Delicate subtle vertical light filaments
        float streaks = 0.84 + 0.16 * sin(vUv.x * 37.699 + uTime * 0.45);
        // Single 450ms upward THINKING pulse sweeping vUv.y from 0 -> 1
        float pulseBand = exp(-pow((vUv.y - uPulsePos) / 0.11, 2.0)) * uPulseStrength * bottomFade * smoothstep(1.0, 0.85, vUv.y);
        vec3 col = mix(uColor, uPulseColor, clamp(pulseBand * 0.75 + vUv.y * 0.25, 0.0, 1.0));
        float alpha = (verticalMask * uOpacity * streaks + pulseBand * 0.55) * softSide;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.75));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const emitterSkirt = new THREE.Mesh(emitterSkirtGeo, emitterSkirtMat);
  emitterSkirt.position.set(0, PLINTH_SURFACE_Y + beamHeight * 0.5, 0);
  root.add(emitterSkirt);
  helperDisposables.push(emitterSkirtGeo, emitterSkirtMat);

  // Whisper-soft translucent emitter accent rings (replacing crisp bright rim)
  const baseRingInnerGeo = new THREE.TorusGeometry(0.98, 0.0065, 8, isSoftwareGl ? 40 : 84);
  const baseRingInnerMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const baseRingInner = new THREE.Mesh(baseRingInnerGeo, baseRingInnerMat);
  baseRingInner.rotation.x = Math.PI / 2;
  baseRingInner.position.set(0, PLINTH_SURFACE_Y + 0.018, 0);
  root.add(baseRingInner);

  const baseRingOuterGeo = new THREE.TorusGeometry(1.36, 0.0055, 8, isSoftwareGl ? 44 : 92);
  const baseRingOuterMat = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const baseRingOuter = new THREE.Mesh(baseRingOuterGeo, baseRingOuterMat);
  baseRingOuter.rotation.x = Math.PI / 2;
  baseRingOuter.position.set(0, PLINTH_SURFACE_Y + 0.012, 0);
  root.add(baseRingOuter);
  helperDisposables.push(baseRingInnerGeo, baseRingInnerMat, baseRingOuterGeo, baseRingOuterMat);

  // Shoulder-level holographic hexagonal frame behind AEON (breathes with idle loop, stays crisp in LISTENING, catches THINKING pulse)
  const createHexLoopGeometry = (radius: number): THREE.BufferGeometry => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  };
  const hexFrameGroup = new THREE.Group();
  const hexFrameCenterY = restWorldBounds.min.y + normSize.y * 0.66;
  hexFrameGroup.position.set(0, hexFrameCenterY, -0.78);

  const hexOuterGeo = createHexLoopGeometry(1.38);
  const hexOuterMat = new THREE.LineBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const hexOuterLine = new THREE.Line(hexOuterGeo, hexOuterMat);

  const hexInnerGeo = createHexLoopGeometry(1.25);
  const hexInnerMat = new THREE.LineBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const hexInnerLine = new THREE.Line(hexInnerGeo, hexInnerMat);

  // Subtle geometric corner accents on the hexagon vertices
  const hexTickPts: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const c = Math.cos(a);
    const s = Math.sin(a);
    hexTickPts.push(new THREE.Vector3(c * 1.38, s * 1.38, 0));
    hexTickPts.push(new THREE.Vector3(c * 1.48, s * 1.48, 0));
  }
  const hexTicksGeo = new THREE.BufferGeometry().setFromPoints(hexTickPts);
  const hexTicksMat = new THREE.LineBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const hexTicks = new THREE.LineSegments(hexTicksGeo, hexTicksMat);

  hexFrameGroup.add(hexOuterLine, hexInnerLine, hexTicks);
  root.add(hexFrameGroup);
  helperDisposables.push(hexOuterGeo, hexOuterMat, hexInnerGeo, hexInnerMat, hexTicksGeo, hexTicksMat);

  // Reversible floor emitter ripples: inward-contracting in LISTENING (mic RMS) & outward-radiating in SPEAKING (voice amplitude)
  const voiceCollarY = PLINTH_SURFACE_Y + 0.024;
  const vocalRings: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    phaseOffset: number;
  }> = [];

  for (let i = 0; i < 3; i++) {
    const rGeo = new THREE.TorusGeometry(
      1.05,
      0.0055,
      8,
      isSoftwareGl ? 36 : 72
    );
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.rotation.x = Math.PI / 2;
    rMesh.position.set(0, voiceCollarY, 0);
    root.add(rMesh);
    vocalRings.push({ mesh: rMesh, mat: rMat, phaseOffset: i / 3 });
    helperDisposables.push(rGeo, rMat);
  }

  // Soft cool violet/cyan atmospheric back aura sprite behind shoulders & hair
  const auraTex = createBackAuraTexture();
  const auraMat = new THREE.SpriteMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const backAura = new THREE.Sprite(auraMat);
  backAura.position.set(0, restWorldBounds.min.y + normSize.y * 0.64, -1.15);
  backAura.scale.set(4.1, 4.3, 1);
  root.add(backAura);
  helperDisposables.push(auraTex, auraMat);

  // Studio portrait light rig: gentle front fill + cool violet (#A855F7) & cyan (#38BDF8) shoulder/hair rim lights
  const faceFillLight = new THREE.PointLight(0xf6f7ff, 0.52, 10, 1.85);
  faceFillLight.position.set(0.18, restWorldBounds.min.y + normSize.y * 0.78, 2.45);

  const violetRimLight = new THREE.PointLight(0xa855f7, 1.55, 11, 1.55);
  violetRimLight.position.set(-1.75, restWorldBounds.min.y + normSize.y * 0.76, -1.35);

  const cyanRimLight = new THREE.PointLight(0x38bdf8, 1.45, 11, 1.55);
  cyanRimLight.position.set(1.75, restWorldBounds.min.y + normSize.y * 0.74, -1.32);

  root.add(faceFillLight, violetRimLight, cyanRimLight);

  // Invisible interaction hit proxy covering avatar for drag-rotation
  const proxyRadius = Math.max(0.88, Math.max(normSize.x, normSize.z) * 0.58);
  const proxyHeight = Math.max(2.6, normSize.y * 1.04);
  const hitProxyGeo = new THREE.CylinderGeometry(proxyRadius * 0.92, proxyRadius, proxyHeight, 14);
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.set(0, restWorldBounds.min.y + normSize.y * 0.5, 0);
  hitProxy.name = 'EonAvatarHitProxy';
  root.add(hitProxy);
  helperDisposables.push(hitProxyGeo, hitProxyMat);

  // Invisible clickable ring proxy covering the full circular emitter pedestal for Mode Cycling (Pulse / Unknot / Spark)
  const pedestalHitGeo = new THREE.CylinderGeometry(1.42, 1.48, 0.36, 24);
  const pedestalHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const pedestalHitProxy = new THREE.Mesh(pedestalHitGeo, pedestalHitMat);
  pedestalHitProxy.position.set(0, PLINTH_SURFACE_Y + 0.04, 0);
  pedestalHitProxy.name = 'EonPedestalModeHitProxy';
  root.add(pedestalHitProxy);
  helperDisposables.push(pedestalHitGeo, pedestalHitMat);

  // Neural anchor nodes for Synaptic Nebula Network tethering
  const neuralAnchors: THREE.Object3D[] = [];
  const addAnchor = (parent: THREE.Object3D, localPos: [number, number, number]) => {
    const obj = new THREE.Object3D();
    obj.position.set(localPos[0], localPos[1], localPos[2]);
    parent.add(obj);
    neuralAnchors.push(obj);
  };

  if (bones.head) addAnchor(bones.head.bone, [0, 0.08, 0.04]);
  else addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.88, 0.08]);

  if (bones.chest) addAnchor(bones.chest.bone, [0, 0, 0.06]);
  else addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.7, 0.14]);

  if (bones.rightShoulder) addAnchor(bones.rightShoulder.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [-normSize.x * 0.28, normalizedBox.min.y + normSize.y * 0.78, 0]);

  if (bones.leftShoulder) addAnchor(bones.leftShoulder.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [normSize.x * 0.28, normalizedBox.min.y + normSize.y * 0.78, 0]);

  if (bones.rightHand) addAnchor(bones.rightHand.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [-normSize.x * 0.36, normalizedBox.min.y + normSize.y * 0.52, 0.05]);

  if (bones.leftHand) addAnchor(bones.leftHand.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [normSize.x * 0.36, normalizedBox.min.y + normSize.y * 0.52, 0.05]);

  if (bones.spine) addAnchor(bones.spine.bone, [0, 0, -0.08]);
  else addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.62, -0.18]);

  // Play embedded idle/default animation clip if bundled in the model
  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    const idleClip =
      gltf.animations.find((clip) => /idle|breath|stand/i.test(clip.name)) || gltf.animations[0];
    mixer.clipAction(idleClip).reset().fadeIn(0.4).play();
  }

  const violetDefault = new THREE.Color(0xa855f7);
  const cyanIridescent = new THREE.Color(0x38bdf8);
  const magentaSpeaking = new THREE.Color(0xd946ef);
  const cyanVioletListen = new THREE.Color(0x38bdf8).lerp(violetDefault, 0.42);
  const happyRose = new THREE.Color(0xf472b6);
  const focusedIndigo = new THREE.Color(0x6366f1);
  const empatheticLavender = new THREE.Color(0xc084fc);
  const sentimentTargetColor = new THREE.Color(0xd946ef);
  const sentimentCurrentColor = new THREE.Color(0xd946ef);
  const accentScratch = new THREE.Color(0xa855f7);

  // Damped 4-state choreography light & emitter state (zero GC in rAF)
  const statePrimaryCurrent = new THREE.Color(0xa855f7);
  const stateSecondaryCurrent = new THREE.Color(0xd946ef);
  const statePrimaryTarget = new THREE.Color(0xa855f7);
  const stateSecondaryTarget = new THREE.Color(0xd946ef);
  let dampedSpeakRimAmp = 0;
  let dampedMicRippleAmp = 0;
  let dampedListeningTilt = 0;
  let ripplePhase = 0;
  let rippleDirection = 1; // -1 = inward (LISTENING), +1 = outward (SPEAKING)

  const displayFilename =
    sourceUrl.startsWith('blob:')
      ? 'custom-avatar.glb'
      : decodeURIComponent(sourceUrl.split('/').pop() || 'aeon-avatar.glb');

  let smoothedSpeak = 0;
  let mouthSyncWasActive = false;
  let targetManualYaw = 0;
  let currentManualYaw = 0;
  const smoothedEyeLook = { x: 0, y: 0 };
  const smoothedLook = { x: 0, y: 0 };
  const blinkState = {
    nextBlinkTime: 3.1,
    blinkProgress: -1,
    isDoubleBlink: false,
    manualTriggered: false,
  };

  const addManualRotation = (deltaYaw: number) => {
    targetManualYaw += deltaYaw;
  };

  const resetPose = () => {
    let norm =
      (((currentManualYaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    if (Number.isNaN(norm)) norm = 0;
    currentManualYaw = norm;
    targetManualYaw = 0;
  };

  const triggerBlink = () => {
    blinkState.blinkProgress = 0;
    blinkState.isDoubleBlink = false;
    blinkState.manualTriggered = true;
  };

  const getFacialTelemetry = (activeEmotion: string): AvatarFacialTelemetry => {
    let top1Name = '—';
    let top1Val = 0;
    let top2Name = '—';
    let top2Val = 0;
    let top3Name = '—';
    let top3Val = 0;

    for (const target of boundMorphs) {
      const inf = target.influences;
      const names = target.nameByIndex;
      for (let i = 0; i < inf.length; i++) {
        const w = inf[i];
        if (w <= 0.005) continue;
        const n = names[i] || `morph_${i}`;
        if (w > top1Val) {
          top3Name = top2Name;
          top3Val = top2Val;
          top2Name = top1Name;
          top2Val = top1Val;
          top1Name = n;
          top1Val = w;
        } else if (w > top2Val) {
          top3Name = top2Name;
          top3Val = top2Val;
          top2Name = n;
          top2Val = w;
        } else if (w > top3Val) {
          top3Name = n;
          top3Val = w;
        }
      }
    }

    const topShapes: Array<{ name: string; weight: number }> = [];
    if (top1Val > 0.005) topShapes.push({ name: top1Name, weight: top1Val });
    if (top2Val > 0.005) topShapes.push({ name: top2Name, weight: top2Val });
    if (top3Val > 0.005) topShapes.push({ name: top3Name, weight: top3Val });

    return {
      filename: displayFilename,
      morphCount: totalMorphCount,
      activeEmotion,
      topShapes,
    };
  };

  const getNeuralAnchors = (out: THREE.Vector3[]): number => {
    root.updateMatrixWorld(false);
    for (let i = 0; i < neuralAnchors.length; i++) {
      if (!out[i]) out[i] = new THREE.Vector3();
      neuralAnchors[i].getWorldPosition(out[i]);
    }
    return neuralAnchors.length;
  };

  const getAvatarBounds = (out: THREE.Box3): THREE.Box3 => out.copy(restWorldBounds);
  const getPedestalWorldCenter = (out: THREE.Vector3): THREE.Vector3 => {
    root.updateMatrixWorld(false);
    return out.set(0, PLINTH_SURFACE_Y + 0.06, 0).applyMatrix4(root.matrixWorld);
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
    syncMouthToVoice = true,
    gaze?: AvatarGazeInput,
    choreography?: AssistantChoreographySnapshot
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.18 : 1.0;
    const choreoState = choreography?.state ?? 'IDLE_LANDING';

    if (mixer && !reducedMotion) {
      mixer.update(safeDt);
    }

    // Smooth click-drag manual 360 rotation
    const dampLambda = reducedMotion ? 18 : 10.5;
    currentManualYaw = THREE.MathUtils.damp(currentManualYaw, targetManualYaw, dampLambda, safeDt);
    modelPivot.rotation.y = currentManualYaw;

    const revealMul = introReveal
      ? Math.max(0.86, Math.min(1, introReveal.glassOpacityMul))
      : 1;
    const materializeVal = introReveal?.materialize ?? 1;
    const scaleEmergence = introReveal?.scaleEase ?? 1;
    motionPivot.visible = true;
    shaderUniforms.uMaterialize.value = materializeVal;

    const breathWave = expr.breathPhase;
    const breathSigned = (breathWave - 0.5) * 2.0;
    const audioEnergy = Math.min(1, Math.max(spectrum.agent, spectrum.mic));
    const speechEnergy = expr.speechEnergy;
    const syllablePulse = expr.syllablePulse;
    const isSpeaking =
      syncMouthToVoice &&
      (speechEnergy > 0.02 ||
        expr.jawOpen > 0.02 ||
        expr.mouthFunnel > 0.02 ||
        expr.mouthStretch > 0.02 ||
        expr.mouthClose > 0.02 ||
        spectrum.agent > 0.02);
    const targetSpeak = isSpeaking ? 1 : 0;
    smoothedSpeak += (targetSpeak - smoothedSpeak) * Math.min(1, safeDt * 8.0);

    // Subtle attentive 2.5° micro-head tilt in LISTENING state
    const targetListenTilt = choreoState === 'LISTENING' ? 0.044 * motion : 0;
    dampedListeningTilt = THREE.MathUtils.damp(dampedListeningTilt, targetListenTilt, 4.2, safeDt);

    // --- A. NATURAL 3-5s ASYMMETRIC EYE BLINKING (slightly faster 2.1-3.6s cadence while LISTENING) ---
    let blinkWeightLeft = 0;
    let blinkWeightRight = 0;
    if (!reducedMotion || blinkState.manualTriggered) {
      if (blinkState.blinkProgress < 0 && !reducedMotion && elapsed >= blinkState.nextBlinkTime) {
        blinkState.blinkProgress = 0;
        blinkState.isDoubleBlink = Math.random() < 0.16;
      }
      if (blinkState.blinkProgress >= 0) {
        const blinkDuration = 0.155;
        blinkState.blinkProgress += safeDt / blinkDuration;
        const pL = blinkState.blinkProgress;
        // Subtle 16ms organic asymmetry between left & right upper eyelids
        const pR = blinkState.blinkProgress - 0.10;

        if (pL <= 1.12) {
          if (pL >= 0 && pL <= 1) blinkWeightLeft = Math.sin(pL * Math.PI);
          if (pR >= 0 && pR <= 1) blinkWeightRight = Math.sin(pR * Math.PI);
        } else if (blinkState.isDoubleBlink && pL <= 2.45) {
          const sL = pL - 1.32;
          const sR = pR - 1.32;
          if (sL >= 0 && sL <= 1) blinkWeightLeft = Math.sin(sL * Math.PI) * 0.92;
          if (sR >= 0 && sR <= 1) blinkWeightRight = Math.sin(sR * Math.PI) * 0.92;
        } else {
          blinkState.blinkProgress = -1;
          blinkState.isDoubleBlink = false;
          blinkState.manualTriggered = false;
          const minGap = choreoState === 'LISTENING' ? 2.1 : 3.0;
          const spanGap = choreoState === 'LISTENING' ? 1.5 : 2.0;
          blinkState.nextBlinkTime = elapsed + minGap + Math.random() * spanGap;
        }
      }
    }
    const blinkWeight = Math.max(blinkWeightLeft, blinkWeightRight);

    // --- B. EYES-FIRST MOUSE TRACKING + DAMPED HEAD/NECK PARALLAX (±12° yaw, ±8° pitch) ---
    const rawGazeX = gaze?.active ? THREE.MathUtils.clamp(gaze.x, -1, 1) : 0;
    const rawGazeY = gaze?.active ? THREE.MathUtils.clamp(gaze.y, -1, 1) : 0;

    // Fast eye saccade damping (eyes lead cursor first)
    const eyeDamp = 1 - Math.exp(-14.0 * safeDt);
    smoothedEyeLook.x = THREE.MathUtils.lerp(smoothedEyeLook.x, rawGazeX, eyeDamp);
    smoothedEyeLook.y = THREE.MathUtils.lerp(smoothedEyeLook.y, rawGazeY, eyeDamp);

    // Softer head & neck follow-through damping
    const headDamp = 1 - Math.exp(-4.2 * safeDt);
    smoothedLook.x = THREE.MathUtils.lerp(smoothedLook.x, rawGazeX, headDamp);
    smoothedLook.y = THREE.MathUtils.lerp(smoothedLook.y, rawGazeY, headDamp);

    // Strict anatomical head+neck limits: ±12° yaw (0.2094 rad), ±8° pitch (0.1396 rad)
    const MAX_YAW_RAD = (12 * Math.PI) / 180;
    const MAX_PITCH_RAD = (8 * Math.PI) / 180;
    const targetYaw = THREE.MathUtils.clamp(smoothedLook.x * MAX_YAW_RAD * motion, -MAX_YAW_RAD, MAX_YAW_RAD);
    const targetPitch = THREE.MathUtils.clamp(
      -smoothedLook.y * MAX_PITCH_RAD * motion,
      -MAX_PITCH_RAD,
      MAX_PITCH_RAD
    );

    if (!hasSkeletonRig) {
      motionPivot.position.set(
        0,
        (isFullBody ? Math.sin(elapsed * 1.6) * 0.012 : expr.breathOffset * 0.65) * motion,
        0
      );

      const scaleY = scaleEmergence * (1 + (breathSigned * 0.0045 + syllablePulse * 0.0038) * motion);
      const scaleZ =
        scaleEmergence *
        (1 + (breathSigned * 0.0088 + expr.torsoLean * 0.14 + syllablePulse * 0.0055) * motion);
      const scaleX =
        scaleEmergence * (1 + (breathSigned * 0.0032 + speechEnergy * 0.0038) * motion);
      motionPivot.scale.set(scaleX, scaleY, scaleZ);

      const pitchGesture = THREE.MathUtils.clamp(
        (targetPitch * 0.55 + expr.headPitch * 0.3 + expr.jawOpen * 0.025) * motion,
        -MAX_PITCH_RAD,
        MAX_PITCH_RAD
      );
      const yawGesture = THREE.MathUtils.clamp(
        (targetYaw * 0.72 + Math.sin(elapsed * 0.45) * 0.03) * motion,
        -MAX_YAW_RAD,
        MAX_YAW_RAD
      );
      const rollGesture = THREE.MathUtils.clamp(
        (expr.headRoll + dampedListeningTilt + Math.cos(elapsed * 0.8) * 0.014 - smoothedLook.x * 0.025) * motion,
        -0.075,
        0.075
      );
      motionPivot.rotation.set(pitchGesture, yawGesture, rollGesture);
    } else {
      motionPivot.scale.setScalar(scaleEmergence);
      motionPivot.position.y = Math.sin(elapsed * 1.6) * 0.010 * motion;
      motionPivot.rotation.set(0, Math.sin(elapsed * 0.42) * 0.025 * motion, 0);

      // Total neck (35%) + head (65%) gaze rotation stays strictly within ±12° yaw & ±8° pitch
      if (bones.neck) {
        const neckYaw = targetYaw * 0.35;
        const neckPitch = targetPitch * 0.35;
        if (mixer && !reducedMotion) {
          bones.neck.bone.rotation.y += neckYaw;
          bones.neck.bone.rotation.x += neckPitch;
        } else {
          bones.neck.bone.rotation.y = bones.neck.restY + neckYaw;
          bones.neck.bone.rotation.x = bones.neck.restX + neckPitch;
        }
      }

      if (bones.head) {
        const headYaw = THREE.MathUtils.clamp(
          targetYaw * 0.65 + expr.headYaw * 0.32,
          -MAX_YAW_RAD * 0.85,
          MAX_YAW_RAD * 0.85
        );
        const headPitch = THREE.MathUtils.clamp(
          targetPitch * 0.65 +
            expr.headPitch * 0.45 +
            Math.sin(elapsed * 1.15) * 0.012 * motion +
            expr.nodImpulse * 0.45,
          -MAX_PITCH_RAD * 0.85,
          MAX_PITCH_RAD * 0.85
        );
        const headRoll = THREE.MathUtils.clamp(
          expr.headRoll * 0.75 +
            dampedListeningTilt * motion +
            Math.cos(elapsed * 0.75) * 0.012 * motion -
            smoothedLook.x * 0.028 * motion,
          -0.085,
          0.085
        );
        if (mixer && !reducedMotion) {
          bones.head.bone.rotation.y += headYaw;
          bones.head.bone.rotation.x += headPitch;
          bones.head.bone.rotation.z += headRoll;
        } else {
          bones.head.bone.rotation.y = bones.head.restY + headYaw;
          bones.head.bone.rotation.x = bones.head.restX + headPitch;
          bones.head.bone.rotation.z = bones.head.restZ + headRoll;
        }
      }

      if (bones.chest) {
        const chestBreath = ((breathWave - 0.5) * 0.024 + expr.torsoLean * 0.32) * motion;
        if (mixer && !reducedMotion) {
          bones.chest.bone.rotation.x += chestBreath;
        } else {
          bones.chest.bone.rotation.x = bones.chest.restX + chestBreath;
          bones.chest.bone.rotation.z = bones.chest.restZ + expr.bodySway * motion;
        }
      } else if (bones.spine) {
        const spineBreath = ((breathWave - 0.5) * 0.018 + expr.torsoLean * 0.28) * motion;
        if (mixer && !reducedMotion) {
          bones.spine.bone.rotation.x += spineBreath;
        } else {
          bones.spine.bone.rotation.x = bones.spine.restX + spineBreath;
        }
      }

      if (bones.jaw && !hasJawMorph) {
        if (syncMouthToVoice) {
          const jawOpenRad = THREE.MathUtils.clamp(expr.jawOpen, 0, 0.72) * 0.26;
          if (mixer && !reducedMotion) {
            bones.jaw.bone.rotation.x += jawOpenRad;
          } else {
            bones.jaw.bone.rotation.x = bones.jaw.restX + jawOpenRad;
          }
        } else if (mouthSyncWasActive && !(mixer && !reducedMotion)) {
          bones.jaw.bone.rotation.x = bones.jaw.restX;
        }
      }
    }

    // --- C. APPLY ALL 52 ARKIT MORPH TARGETS (Formants + 8 Eye-Look + Blinks + 7 Emotions) ---
    const shouldDriveMouthMorphs = syncMouthToVoice || mouthSyncWasActive;
    let maxMouthWeight = 0;
    let activeJawWeight = 0;
    if (syncMouthToVoice) {
      mouthSyncWasActive = true;
    }

    // Taper eye-look morphs cleanly while eyelids are blinking shut
    const eyeGazeOpenFactor = (1 - blinkWeight * 0.85) * motion;
    // Viewer right (smoothedEyeLook.x > 0) => character's left (+u): eyeLookOutLeft + eyeLookInRight
    // Viewer left  (smoothedEyeLook.x < 0) => character's right (-u): eyeLookInLeft + eyeLookOutRight
    const lookViewerRight = Math.max(0, smoothedEyeLook.x) * 0.72 * eyeGazeOpenFactor;
    const lookViewerLeft = Math.max(0, -smoothedEyeLook.x) * 0.72 * eyeGazeOpenFactor;
    const lookUp = Math.max(0, smoothedEyeLook.y) * 0.62 * eyeGazeOpenFactor;
    const lookDown = Math.max(0, -smoothedEyeLook.y) * 0.62 * eyeGazeOpenFactor;

    for (const target of boundMorphs) {
      if (shouldDriveMouthMorphs) {
        const wJaw = syncMouthToVoice ? THREE.MathUtils.clamp(expr.jawOpen, 0, 0.72) : 0;
        const wLowerDown = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthLowerDown, 0, 0.62) : 0;
        const wUpperUp = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthUpperUp, 0, 0.34) : 0;
        const wStretch = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthStretch, 0, 0.65) : 0;
        const wFunnel = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthFunnel, 0, 0.68) : 0;
        const wPucker = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthPucker, 0, 0.68) : 0;
        const wClose = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthClose, 0, 0.65) : 0;
        const wPress = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthPress, 0, 0.62) : 0;

        activeJawWeight = Math.max(activeJawWeight, wJaw);
        maxMouthWeight = Math.max(
          maxMouthWeight,
          wJaw,
          wLowerDown,
          wUpperUp,
          wStretch,
          wFunnel,
          wPucker,
          wClose,
          wPress
        );

        for (const idx of target.jawOpenIndices) target.influences[idx] = wJaw;
        for (const idx of target.mouthLowerDownIndices) target.influences[idx] = wLowerDown;
        for (const idx of target.mouthUpperUpIndices) target.influences[idx] = wUpperUp;
        for (const idx of target.mouthStretchIndices) target.influences[idx] = wStretch;
        for (const idx of target.mouthFunnelIndices) target.influences[idx] = wFunnel;
        for (const idx of target.mouthPuckerIndices) target.influences[idx] = wPucker;
        for (const idx of target.mouthCloseIndices) target.influences[idx] = wClose;
        for (const idx of target.mouthPressIndices) target.influences[idx] = wPress;
        for (const idx of target.visemeAAIndices) target.influences[idx] = wJaw;
        for (const idx of target.visemeEEIndices) target.influences[idx] = wStretch;
        for (const idx of target.visemeOOIndices) target.influences[idx] = Math.max(wFunnel, wPucker);
      }

      // Asymmetric blinks
      const wBlinkL = THREE.MathUtils.clamp(blinkWeightLeft, 0, 1);
      const wBlinkR = THREE.MathUtils.clamp(blinkWeightRight, 0, 1);
      for (const idx of target.blinkLeftIndices) target.influences[idx] = wBlinkL;
      for (const idx of target.blinkRightIndices) target.influences[idx] = wBlinkR;

      // 8 ARKit eye-look gaze morphs (eyes lead cursor first)
      for (const idx of target.eyeLookInLeftIndices) target.influences[idx] = lookViewerLeft;
      for (const idx of target.eyeLookOutRightIndices) target.influences[idx] = lookViewerLeft;
      for (const idx of target.eyeLookOutLeftIndices) target.influences[idx] = lookViewerRight;
      for (const idx of target.eyeLookInRightIndices) target.influences[idx] = lookViewerRight;
      for (const idx of target.eyeLookUpLeftIndices) target.influences[idx] = lookUp;
      for (const idx of target.eyeLookUpRightIndices) target.influences[idx] = lookUp;
      for (const idx of target.eyeLookDownLeftIndices) target.influences[idx] = lookDown;
      for (const idx of target.eyeLookDownRightIndices) target.influences[idx] = lookDown;

      // Expressive sentiment & emotion preset weights (0.6s cross-faded, balanced non-clipping)
      const wEyeWide = THREE.MathUtils.clamp(expr.eyeWide * (1 - blinkWeight), 0, 0.40);
      const wEyeSquint = THREE.MathUtils.clamp(expr.eyeSquint * (1 - blinkWeight * 0.6), 0, 0.42);
      for (const idx of target.eyeWideIndices) target.influences[idx] = wEyeWide;
      for (const idx of target.eyeSquintIndices) target.influences[idx] = wEyeSquint;
      for (const idx of target.browInnerUpIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.browInnerUp, 0, 0.56);
      }
      for (const idx of target.browOuterUpIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.browOuterUp, 0, 0.52);
      }
      for (const idx of target.browDownIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.browFurrow, 0, 0.48);
      }
      for (const idx of target.cheekSquintIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.cheekSquint, 0, 0.50);
      }
      for (const idx of target.mouthFrownIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.mouthFrown, 0, 0.28);
      }
      for (const idx of target.smileIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.smileSubtle, 0, 0.58);
      }
    }

    if (!syncMouthToVoice && maxMouthWeight < 0.002) {
      mouthSyncWasActive = false;
    }

    // Drive dynamic inner lip-seam darkening uniform (activates smoothly when jawOpen > 0.1)
    shaderUniforms.uJawOpen.value = activeJawWeight;
    shaderUniforms.uMouthOpen.value = syncMouthToVoice ? THREE.MathUtils.clamp(expr.jawOpen, 0, 0.72) : 0;
    shaderUniforms.uMouthWide.value = syncMouthToVoice ? THREE.MathUtils.clamp(expr.mouthStretch, 0, 0.68) : 0;
    shaderUniforms.uBlinkWeight.value = THREE.MathUtils.clamp(blinkWeight, 0, 1);
    shaderUniforms.uSmileWeight.value = THREE.MathUtils.clamp(expr.smileSubtle, 0, 0.65);
    shaderUniforms.uBrowLift.value = THREE.MathUtils.clamp(
      expr.browLift - expr.browFurrow * 0.65,
      -0.45,
      0.65
    );

    // --- D. UNIFIED 4-STATE LIGHTING, EMITTER DISC, BEAM PULSE, HEX FRAME & RIPPLES (THREE.MathUtils.damp) ---
    const micVoiceEnergy = Math.min(1, spectrum.mic * 1.55 + spectrum.micMid * 0.55);
    const agentVoiceEnergy = Math.min(
      1,
      Math.max(speechEnergy, spectrum.agent * 1.35 + spectrum.agentMid * 0.45)
    );
    // Heavily damped amplitude for SPEAKING rim modulation (silky smooth, never strobing)
    dampedSpeakRimAmp = THREE.MathUtils.damp(dampedSpeakRimAmp, agentVoiceEnergy, 3.6, safeDt);
    dampedMicRippleAmp = THREE.MathUtils.damp(dampedMicRippleAmp, micVoiceEnergy, 6.2, safeDt);

    const activePedestalMode = choreography?.pedestalMode ?? 'unknot';
    const modeColorPrimary =
      activePedestalMode === 'pulse'
        ? cyanIridescent
        : activePedestalMode === 'spark'
          ? magentaSpeaking
          : violetDefault;
    const modeColorSecondary =
      activePedestalMode === 'pulse'
        ? violetDefault
        : activePedestalMode === 'spark'
          ? violetDefault
          : magentaSpeaking;

    if (choreoState === 'LISTENING') {
      statePrimaryTarget.copy(cyanIridescent).lerp(modeColorPrimary, 0.26);
      stateSecondaryTarget.copy(cyanVioletListen).lerp(modeColorSecondary, 0.24);
    } else if (choreoState === 'SPEAKING') {
      statePrimaryTarget.copy(magentaSpeaking).lerp(modeColorPrimary, 0.26);
      stateSecondaryTarget.copy(violetDefault).lerp(modeColorSecondary, 0.24);
    } else {
      // IDLE_LANDING & THINKING adopt the active Pedestal Mode Ring accent (Pulse Cyan, Unknot Violet, Spark Magenta)
      statePrimaryTarget.copy(modeColorPrimary);
      stateSecondaryTarget.copy(modeColorSecondary);
    }

    const colorDampAlpha = 1 - Math.exp(-3.8 * safeDt);
    statePrimaryCurrent.lerp(statePrimaryTarget, colorDampAlpha);
    stateSecondaryCurrent.lerp(stateSecondaryTarget, colorDampAlpha);

    if (expr.sentiment === 'happy' || expr.sentiment === 'excited') {
      sentimentTargetColor.copy(happyRose);
    } else if (expr.sentiment === 'curious' || expr.sentiment === 'listening') {
      sentimentTargetColor.copy(cyanIridescent);
    } else if (expr.sentiment === 'focused') {
      sentimentTargetColor.copy(focusedIndigo);
    } else if (expr.sentiment === 'empathetic') {
      sentimentTargetColor.copy(empatheticLavender);
    } else {
      sentimentTargetColor.copy(statePrimaryTarget);
    }
    sentimentCurrentColor.lerp(sentimentTargetColor, 1 - Math.exp(-3.2 * safeDt));

    accentScratch.set(accentHex || '#A855F7');
    shaderUniforms.uRimVioletColor.value
      .copy(statePrimaryCurrent)
      .lerp(sentimentCurrentColor, 0.14);
    shaderUniforms.uRimCyanColor.value
      .copy(stateSecondaryCurrent)
      .lerp(accentScratch, 0.08);

    const stateRimBoost =
      choreoState === 'SPEAKING'
        ? 0.24 + dampedSpeakRimAmp * 0.48
        : choreoState === 'LISTENING'
          ? 0.16 + dampedMicRippleAmp * 0.34
          : choreoState === 'THINKING'
            ? 0.22
            : 0.06;

    shaderUniforms.uRimStrength.value = THREE.MathUtils.damp(
      shaderUniforms.uRimStrength.value,
      (0.36 + expr.rimIntensity * 0.28 + stateRimBoost) * revealMul,
      4.5,
      safeDt
    );

    faceFillLight.intensity = THREE.MathUtils.damp(
      faceFillLight.intensity,
      (0.5 + dampedSpeakRimAmp * 0.07) * revealMul,
      4.5,
      safeDt
    );
    violetRimLight.color.copy(shaderUniforms.uRimVioletColor.value);
    violetRimLight.intensity = THREE.MathUtils.damp(
      violetRimLight.intensity,
      (1.42 + stateRimBoost * 1.35 + expr.rimIntensity * 0.24) * revealMul,
      4.0,
      safeDt
    );
    cyanRimLight.color.copy(shaderUniforms.uRimCyanColor.value);
    cyanRimLight.intensity = THREE.MathUtils.damp(
      cyanRimLight.intensity,
      (1.28 + stateRimBoost * 1.15 + expr.rimIntensity * 0.22) * revealMul,
      4.0,
      safeDt
    );

    // 450ms upward THINKING light pulse along the vertical emitter beam & through the hex frame
    const nowPerf = performance.now();
    const pulseElapsedMs = choreography ? nowPerf - choreography.thinkingPulseAtMs : 10_000;
    const pulseNorm = pulseElapsedMs >= 0 && pulseElapsedMs <= 450 ? pulseElapsedMs / 450 : -1;
    const pulseEnvelope = pulseNorm >= 0 ? Math.sin(pulseNorm * Math.PI) : 0;

    // Tactile envelopes for Pedestal Mode Ring cycle, hover, Memory Spark hit, and Memory Absorbed filament arrival
    const modeElapsedMs = choreography ? nowPerf - choreography.pedestalModeChangedAtMs : 10_000;
    const modeFlash =
      modeElapsedMs >= 0 && modeElapsedMs <= 520 ? Math.sin((modeElapsedMs / 520) * Math.PI) : 0;
    const sparkElapsedMs = choreography ? nowPerf - choreography.sparkPulseAtMs : 10_000;
    const sparkFlash =
      sparkElapsedMs >= 0 && sparkElapsedMs <= 560 ? Math.sin((sparkElapsedMs / 560) * Math.PI) : 0;
    const filamentElapsedMs = choreography ? nowPerf - choreography.memoryFilamentAtMs : 10_000;
    const filamentNorm =
      filamentElapsedMs >= 0 && filamentElapsedMs <= 1250 ? filamentElapsedMs / 1250 : -1;
    const filamentHexGlow =
      filamentNorm >= 0 ? Math.exp(-Math.pow((filamentNorm - 0.72) / 0.2, 2)) : 0;
    const pedestalHoverBoost = choreography?.pedestalHovered ? 0.18 : 0;

    // Update radial emitter glow disc & volumetric beam uniforms
    contactShadowMat.opacity = (isFullBody ? 0.62 : 0.32) * revealMul;
    emitterDiscUniforms.uTime.value = elapsed;
    emitterDiscUniforms.uColorInner.value.copy(statePrimaryCurrent);
    emitterDiscUniforms.uColorOuter.value.copy(stateSecondaryCurrent);
    const targetDiscOpacity =
      (choreoState === 'LISTENING'
        ? 0.56 + dampedMicRippleAmp * 0.26
        : choreoState === 'SPEAKING'
          ? 0.58 + dampedSpeakRimAmp * 0.26
          : choreoState === 'THINKING'
            ? 0.58 + pulseEnvelope * 0.24
            : 0.46 + breathWave * 0.08 + pedestalHoverBoost * 0.7) *
        revealMul +
      (modeFlash * 0.26 + sparkFlash * 0.32) * revealMul;
    emitterDiscUniforms.uOpacity.value = THREE.MathUtils.damp(
      emitterDiscUniforms.uOpacity.value,
      Math.min(0.95, targetDiscOpacity),
      4.5,
      safeDt
    );

    beamUniforms.uTime.value = elapsed;
    beamUniforms.uColor.value.copy(statePrimaryCurrent);
    beamUniforms.uPulseColor.value.copy(
      choreoState === 'THINKING' ? violetDefault : stateSecondaryCurrent
    );
    const targetBeamOpacity =
      (isFullBody ? 0.08 : 0.16) +
      (choreoState === 'SPEAKING'
        ? dampedSpeakRimAmp * 0.11
        : choreoState === 'LISTENING'
          ? dampedMicRippleAmp * 0.10
          : breathWave * 0.035) +
      modeFlash * 0.09 +
      sparkFlash * 0.14;
    beamUniforms.uOpacity.value = THREE.MathUtils.damp(
      beamUniforms.uOpacity.value,
      targetBeamOpacity * revealMul,
      4.2,
      safeDt
    );
    const activePulsePos =
      pulseNorm >= 0 ? pulseNorm : filamentNorm >= 0 ? Math.min(1, filamentNorm * 1.15) : -0.5;
    const activePulseStr = Math.max(
      pulseEnvelope,
      filamentNorm >= 0 ? Math.sin(filamentNorm * Math.PI) * 0.85 : 0
    );
    beamUniforms.uPulsePos.value = activePulsePos;
    beamUniforms.uPulseStrength.value = activePulseStr;

    // Whisper-soft base accent rings (brighten gently on pedestal hover & mode switch)
    baseRingInner.rotation.z += safeDt * (0.16 + dampedSpeakRimAmp * 0.32 + modeFlash * 0.8) * motion;
    baseRingOuter.rotation.z -= safeDt * (0.11 + dampedMicRippleAmp * 0.26 + sparkFlash * 0.7) * motion;
    baseRingInnerMat.color.copy(statePrimaryCurrent);
    baseRingOuterMat.color.copy(stateSecondaryCurrent);
    baseRingInnerMat.opacity = THREE.MathUtils.damp(
      baseRingInnerMat.opacity,
      Math.min(
        0.92,
        (0.28 +
          dampedMicRippleAmp * 0.24 +
          dampedSpeakRimAmp * 0.24 +
          pulseEnvelope * 0.24 +
          pedestalHoverBoost +
          modeFlash * 0.34 +
          sparkFlash * 0.36) *
          revealMul
      ),
      5.5,
      safeDt
    );
    baseRingOuterMat.opacity = THREE.MathUtils.damp(
      baseRingOuterMat.opacity,
      Math.min(
        0.78,
        (0.18 +
          dampedMicRippleAmp * 0.18 +
          dampedSpeakRimAmp * 0.20 +
          pedestalHoverBoost * 0.8 +
          modeFlash * 0.26 +
          sparkFlash * 0.28) *
          revealMul
      ),
      5.5,
      safeDt
    );

    // Shoulder-level holographic hexagonal frame: idle breathing pulse, crisp in LISTENING, catches THINKING & Memory Filament
    const hexPulseCatch = Math.max(
      pulseNorm >= 0 ? Math.exp(-Math.pow((pulseNorm - 0.62) / 0.18, 2)) : 0,
      filamentHexGlow
    );
    const targetHexOuterOpacity =
      (choreoState === 'IDLE_LANDING'
        ? 0.14 + breathWave * 0.16 + hexPulseCatch * 0.44
        : choreoState === 'LISTENING'
          ? 0.36 + dampedMicRippleAmp * 0.12 + hexPulseCatch * 0.3
          : choreoState === 'THINKING'
            ? 0.28 + hexPulseCatch * 0.38
            : 0.26 + dampedSpeakRimAmp * 0.16 + hexPulseCatch * 0.25) * revealMul;
    hexOuterMat.color.copy(statePrimaryCurrent);
    hexInnerMat.color.copy(stateSecondaryCurrent);
    hexTicksMat.color.copy(statePrimaryCurrent);
    hexOuterMat.opacity = THREE.MathUtils.damp(hexOuterMat.opacity, targetHexOuterOpacity, 5.2, safeDt);
    hexInnerMat.opacity = THREE.MathUtils.damp(
      hexInnerMat.opacity,
      targetHexOuterOpacity * 0.62,
      5.2,
      safeDt
    );
    hexTicksMat.opacity = THREE.MathUtils.damp(
      hexTicksMat.opacity,
      targetHexOuterOpacity * 1.12,
      5.2,
      safeDt
    );
    const hexBreathScale = 1 + (breathWave - 0.5) * 0.024 * motion + hexPulseCatch * 0.036;
    hexFrameGroup.scale.setScalar(hexBreathScale);
    hexFrameGroup.rotation.z = Math.sin(elapsed * 0.22) * 0.035 * motion;

    // Reversible Floor Ripples: inward-contracting in LISTENING (mic RMS) & outward-radiating in SPEAKING (voice amplitude)
    const targetDir = choreoState === 'LISTENING' ? -1 : 1;
    rippleDirection = THREE.MathUtils.damp(rippleDirection, targetDir, 6.0, safeDt);
    const rippleSpeed =
      choreoState === 'LISTENING'
        ? 0.42 + dampedMicRippleAmp * 0.45
        : choreoState === 'SPEAKING'
          ? 0.46 + dampedSpeakRimAmp * 0.42
          : 0.22;
    ripplePhase = (ripplePhase + safeDt * rippleSpeed * motion) % 1;

    const rippleVisTarget =
      choreoState === 'LISTENING'
        ? 0.20 + dampedMicRippleAmp * 0.58
        : choreoState === 'SPEAKING'
          ? 0.22 + dampedSpeakRimAmp * 0.56
          : 0.0;

    for (const vr of vocalRings) {
      const cycle = (ripplePhase + vr.phaseOffset) % 1;
      // Inward contraction (1.62 -> 0.58) when LISTENING; outward radiation (0.70 -> 1.92) when SPEAKING
      const inwardScale = 1.62 - cycle * 1.04;
      const outwardScale = 0.70 + cycle * 1.22;
      const mixDir = THREE.MathUtils.clamp((rippleDirection + 1) * 0.5, 0, 1);
      const ringScale = THREE.MathUtils.lerp(inwardScale, outwardScale, mixDir);

      vr.mesh.scale.setScalar(ringScale);
      vr.mesh.position.y = voiceCollarY + (1 - cycle) * 0.012;
      vr.mat.color.copy(choreoState === 'LISTENING' ? cyanIridescent : statePrimaryCurrent);
      // Smooth bell fade so rings enter and exit gracefully with zero pop
      const edgeEnv = Math.sin(cycle * Math.PI);
      const targetRingOp = edgeEnv * rippleVisTarget * 0.52 * revealMul;
      vr.mat.opacity = THREE.MathUtils.damp(vr.mat.opacity, targetRingOp, 7.5, safeDt);
    }

    auraMat.opacity = THREE.MathUtils.damp(
      auraMat.opacity,
      (0.20 + expr.energyIntensity * 0.06 + audioEnergy * 0.08 + pulseEnvelope * 0.08) * revealMul,
      4.0,
      safeDt
    );
    const auraScale = 1 + (breathWave - 0.5) * 0.04 * motion + dampedSpeakRimAmp * 0.06;
    backAura.scale.set(4.1 * auraScale, 4.3 * auraScale, 1);
  };

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      mixer = null;
    }
    disposeGltfResources(model);
    helperDisposables.forEach((d) => d.dispose());
  };

  return {
    group: root,
    hitProxy,
    pedestalHitProxy,
    getPedestalWorldCenter,
    isCustomGlb: true,
    filename: displayFilename,
    morphSyncInfo: {
      source: 'glb',
      boundMouthMorphCount,
      totalMorphCount,
      hasJawBone: Boolean(bones.jaw),
    },
    addManualRotation,
    resetPose,
    triggerBlink,
    getFacialTelemetry,
    getNeuralAnchors,
    getAvatarBounds,
    update,
    dispose,
  };
}
