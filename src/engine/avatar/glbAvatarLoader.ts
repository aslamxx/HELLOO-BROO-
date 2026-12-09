import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { AudioSpectrumFrame, CameraLodTier } from '../../types/eon';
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
  jawOpenIndices: number[];
  mouthWideIndices: number[];
  mouthFunnelIndices: number[];
  mouthCloseIndices: number[];
  visemeAAIndices: number[];
  visemeEEIndices: number[];
  visemeOOIndices: number[];
  blinkIndices: number[];
  browIndices: number[];
  browFurrowIndices: number[];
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

function createEmitterDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.62)');
    grad.addColorStop(0.32, 'rgba(168, 85, 247, 0.36)');
    grad.addColorStop(0.68, 'rgba(56, 189, 248, 0.12)');
    grad.addColorStop(0.92, 'rgba(139, 92, 246, 0.03)');
    grad.addColorStop(1.0, 'rgba(8, 8, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmitterSkirtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.0)');
    grad.addColorStop(0.14, 'rgba(56, 189, 248, 0.55)');
    grad.addColorStop(0.42, 'rgba(168, 85, 247, 0.24)');
    grad.addColorStop(0.78, 'rgba(139, 92, 246, 0.05)');
    grad.addColorStop(1.0, 'rgba(8, 8, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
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
  isSoftwareGl: boolean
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
    // Enable clean alpha fade-out on the bottom edge of sculpted busts while keeping z-sorting crisp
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
      shader.uniforms.uMouthOpen = uniforms.uMouthOpen;
      shader.uniforms.uMouthWide = uniforms.uMouthWide;
      shader.uniforms.uBlinkWeight = uniforms.uBlinkWeight;
      shader.uniforms.uSmileWeight = uniforms.uSmileWeight;
      shader.uniforms.uBrowLift = uniforms.uBrowLift;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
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
          varying float vEonEyeMask;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 eonPreWorld = modelMatrix * vec4(transformed, 1.0);
          float eonYNorm = clamp((eonPreWorld.y - uMinY) / max(0.001, uHeight), 0.0, 1.0);
          float eonFrontFace = smoothstep(0.0, 0.35, eonPreWorld.z) * smoothstep(0.55, 0.0, abs(eonPreWorld.x));
          // Anatomically localized facial zones for unrigged textured busts (zero effect on rigged/morph GLBs)
          float eonMouthZone = exp(-pow((eonYNorm - 0.56) / 0.062, 2.0)) * smoothstep(0.32, 0.0, abs(eonPreWorld.x)) * eonFrontFace;
          float eonCheekZone = exp(-pow((eonYNorm - 0.62) / 0.065, 2.0)) * smoothstep(0.05, 0.24, abs(eonPreWorld.x)) * smoothstep(0.45, 0.2, abs(eonPreWorld.x)) * eonFrontFace;
          float eonBrowZone = exp(-pow((eonYNorm - 0.745) / 0.045, 2.0)) * smoothstep(0.38, 0.0, abs(eonPreWorld.x)) * eonFrontFace;
          float eonEyeZone = exp(-pow((eonYNorm - 0.695) / 0.026, 2.0)) * smoothstep(0.05, 0.16, abs(eonPreWorld.x)) * smoothstep(0.34, 0.18, abs(eonPreWorld.x)) * eonFrontFace;
          vEonEyeMask = eonEyeZone * uStaticFaceDeform;

          if (uStaticFaceDeform > 0.5) {
            // Frequency-driven lip-sync jaw/mouth articulation
            transformed.y -= eonMouthZone * uMouthOpen * 0.026;
            transformed.z += eonMouthZone * (uMouthOpen * 0.012 + uMouthWide * 0.008);
            transformed.x *= 1.0 + eonMouthZone * (uMouthWide * 0.032 + uSmileWeight * 0.022);
            // Sentiment micro-expressions (cheek smile lift + brow lift)
            transformed.y += eonCheekZone * uSmileWeight * 0.014;
            transformed.y += eonBrowZone * uBrowLift * 0.012;
            // Subtle upper-eyelid blink dip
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
          uniform float uBlinkWeight;
          varying vec3 vEonWorldPos;
          varying vec3 vEonWorldNormal;
          varying float vEonEyeMask;`
        )
        .replace(
          '#include <dithering_fragment>',
          `
          vec3 eonViewDir = normalize(cameraPosition - vEonWorldPos);
          vec3 eonNorm = normalize(vEonWorldNormal);
          float eonNdotV = clamp(dot(eonNorm, eonViewDir), 0.0, 1.0);
          // Cool violet (left) to cyan (right) grazing silhouette Fresnel separates hair & shoulders from dark obsidian
          float eonRim = pow(1.0 - eonNdotV, 3.2);
          float eonUpperRimBoost = smoothstep(0.28, 0.85, clamp((vEonWorldPos.y - uMinY) / max(0.001, uHeight), 0.0, 1.0));
          float eonSideMix = clamp(eonNorm.x * 0.55 + 0.5, 0.0, 1.0);
          vec3 eonRimCol = mix(uRimVioletColor, uRimCyanColor, eonSideMix);
          float eonHeightNorm = clamp((vEonWorldPos.y - uMinY) / max(0.001, uHeight), 0.0, 1.0);
          float eonSweepBand = smoothstep(0.14, 0.0, abs(eonHeightNorm - uMaterialize)) * (1.0 - step(0.995, uMaterialize));
          float eonRevealMask = smoothstep(uMaterialize + 0.04, uMaterialize - 0.02, eonHeightNorm);

          // Smooth vertical torso alpha fade-out at the bottom hem (eliminates hard mesh cutoff)
          float eonBottomFade = uBottomFadeHeight > 0.001
            ? smoothstep(0.015, uBottomFadeHeight, eonHeightNorm)
            : 1.0;
          float eonBottomGlowBand = uBottomFadeHeight > 0.001
            ? smoothstep(uBottomFadeHeight + 0.08, 0.04, eonHeightNorm) * eonBottomFade
            : 0.0;

          // Subtle soft-lid blink shadow on static sculpted bust eyes
          gl_FragColor.rgb *= 1.0 - clamp(vEonEyeMask * uBlinkWeight * 0.42, 0.0, 0.48);
          gl_FragColor.rgb += eonRimCol * eonRim * (0.30 + uRimStrength * 0.68) * (0.72 + eonUpperRimBoost * 0.45);
          gl_FragColor.rgb += mix(uRimCyanColor, uRimVioletColor, 0.48) * eonBottomGlowBand * 0.34;
          gl_FragColor.rgb += mix(uRimVioletColor, uRimCyanColor, 0.5) * eonSweepBand * 0.72;
          gl_FragColor.a *= eonBottomFade * mix(1.0, eonRevealMask, 1.0 - step(0.995, uMaterialize));
          if (gl_FragColor.a < 0.008) discard;
          #include <dithering_fragment>`
        );
    };
    mat.customProgramCacheKey = () => 'eon-aeon-bust-fresnel-fade-v3';
    mat.needsUpdate = true;
  }
}

function collectMorphBindings(mesh: THREE.Mesh): BoundMorphTarget | null {
  const dict = mesh.morphTargetDictionary;
  const influences = mesh.morphTargetInfluences;
  if (!dict || !influences) return null;

  const entry: BoundMorphTarget = {
    influences,
    jawOpenIndices: [],
    mouthWideIndices: [],
    mouthFunnelIndices: [],
    mouthCloseIndices: [],
    visemeAAIndices: [],
    visemeEEIndices: [],
    visemeOOIndices: [],
    blinkIndices: [],
    browIndices: [],
    browFurrowIndices: [],
    cheekSquintIndices: [],
    mouthFrownIndices: [],
    smileIndices: [],
  };

  for (const [rawName, idx] of Object.entries(dict)) {
    const n = rawName.toLowerCase();
    if (/jaw.?open|mouth.?open|vrc\.v_aa|viseme_aa|^aa$|^a$|open_mouth/.test(n)) {
      entry.jawOpenIndices.push(idx);
      if (/aa|^a$/.test(n)) entry.visemeAAIndices.push(idx);
    } else if (/viseme_e|viseme_ih|vrc\.v_e|vrc\.v_ih|mouth.?stretch|mouth.?wide|^e$/.test(n)) {
      entry.mouthWideIndices.push(idx);
      entry.visemeEEIndices.push(idx);
    } else if (/viseme_o|viseme_u|vrc\.v_oh|vrc\.v_ou|mouth.?funnel|mouth.?pucker|^o$/.test(n)) {
      entry.mouthFunnelIndices.push(idx);
      entry.visemeOOIndices.push(idx);
    } else if (/mouth.?close|viseme_pp|viseme_sil|vrc\.v_pp|mouth.?press/.test(n)) {
      entry.mouthCloseIndices.push(idx);
    } else if (/eyeblinkleft|eyeblinkright|eyesclosed|blink_left|blink_right|blink|eye.?close/.test(n)) {
      entry.blinkIndices.push(idx);
    } else if (/brow.?inner.?up|brow.?up|brow.?outer.?up/.test(n)) {
      entry.browIndices.push(idx);
    } else if (/brow.?down|brow.?furrow|frown.?brow/.test(n)) {
      entry.browFurrowIndices.push(idx);
    } else if (/cheek.?squint|eye.?squint/.test(n)) {
      entry.cheekSquintIndices.push(idx);
    } else if (/mouth.?frown|frown/.test(n)) {
      entry.mouthFrownIndices.push(idx);
    } else if (/mouth.?smile|smile/.test(n)) {
      entry.smileIndices.push(idx);
    }
  }

  const totalBound =
    entry.jawOpenIndices.length +
    entry.mouthWideIndices.length +
    entry.mouthFunnelIndices.length +
    entry.mouthCloseIndices.length +
    entry.visemeAAIndices.length +
    entry.visemeEEIndices.length +
    entry.visemeOOIndices.length +
    entry.blinkIndices.length +
    entry.browIndices.length +
    entry.browFurrowIndices.length +
    entry.cheekSquintIndices.length +
    entry.mouthFrownIndices.length +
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

      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const m of mats) {
        if (m && !enhancedMats.has(m)) {
          enhancedMats.add(m);
          enhanceAvatarMaterial(m, shaderUniforms, isSoftwareGl);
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
      t.mouthWideIndices.length +
      t.mouthFunnelIndices.length +
      t.mouthCloseIndices.length,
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

  // Grounded obsidian pedestal + glowing holographic emitter rings & soft light curtain beneath the bust
  const helperDisposables: Array<{ dispose: () => void }> = [];

  const plinthGeo = new THREE.CylinderGeometry(1.12, 1.38, 0.168, isSoftwareGl ? 32 : 64);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x090910,
    metalness: 0.82,
    roughness: 0.24,
    emissive: 0x120a24,
    emissiveIntensity: 0.36,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, 0.084, 0);
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);
  helperDisposables.push(plinthGeo, plinthMat);

  const contactShadowTex = createContactShadowTexture();
  const contactShadowGeo = new THREE.CircleGeometry(1.06, isSoftwareGl ? 24 : 48);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: isFullBody ? 0.82 : 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, PLINTH_SURFACE_Y + 0.003, 0);
  root.add(contactShadow);
  helperDisposables.push(contactShadowTex, contactShadowGeo, contactShadowMat);

  // Soft glowing holographic emitter pad right beneath the vertically faded lower torso
  const emitterDiscTex = createEmitterDiscTexture();
  const emitterDiscGeo = new THREE.CircleGeometry(1.38, isSoftwareGl ? 28 : 56);
  const emitterDiscMat = new THREE.MeshBasicMaterial({
    map: emitterDiscTex,
    transparent: true,
    opacity: 0.54,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emitterDisc = new THREE.Mesh(emitterDiscGeo, emitterDiscMat);
  emitterDisc.rotation.x = -Math.PI / 2;
  emitterDisc.position.set(0, PLINTH_SURFACE_Y + 0.014, 0);
  root.add(emitterDisc);
  helperDisposables.push(emitterDiscTex, emitterDiscGeo, emitterDiscMat);

  // Delicate upward holographic emitter light veil dissolving into the bottom edge of the torso
  const emitterSkirtTex = createEmitterSkirtTexture();
  const emitterSkirtGeo = new THREE.CylinderGeometry(
    1.12,
    0.88,
    0.72,
    isSoftwareGl ? 28 : 56,
    1,
    true
  );
  const emitterSkirtMat = new THREE.MeshBasicMaterial({
    map: emitterSkirtTex,
    transparent: true,
    opacity: isFullBody ? 0.08 : 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const emitterSkirt = new THREE.Mesh(emitterSkirtGeo, emitterSkirtMat);
  emitterSkirt.position.set(0, PLINTH_SURFACE_Y + 0.36, 0);
  root.add(emitterSkirt);
  helperDisposables.push(emitterSkirtTex, emitterSkirtGeo, emitterSkirtMat);

  const baseRingInnerGeo = new THREE.TorusGeometry(0.96, 0.012, 10, isSoftwareGl ? 40 : 84);
  const baseRingInnerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const baseRingInner = new THREE.Mesh(baseRingInnerGeo, baseRingInnerMat);
  baseRingInner.rotation.x = Math.PI / 2;
  baseRingInner.position.set(0, PLINTH_SURFACE_Y + 0.02, 0);
  root.add(baseRingInner);

  const baseRingOuterGeo = new THREE.TorusGeometry(1.26, 0.01, 10, isSoftwareGl ? 44 : 92);
  const baseRingOuterMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const baseRingOuter = new THREE.Mesh(baseRingOuterGeo, baseRingOuterMat);
  baseRingOuter.rotation.x = Math.PI / 2;
  baseRingOuter.position.set(0, PLINTH_SURFACE_Y + 0.012, 0);
  root.add(baseRingOuter);
  helperDisposables.push(baseRingInnerGeo, baseRingInnerMat, baseRingOuterGeo, baseRingOuterMat);

  // Subtle voice-reactive emitter rings near pedestal base (kept well clear of face & chest)
  const voiceCollarY = PLINTH_SURFACE_Y + 0.16;
  const vocalRingPalette = [0x38bdf8, 0xa855f7, 0x818cf8];
  const vocalRings: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    phaseOffset: number;
    tiltX: number;
    tiltZ: number;
  }> = [];

  for (let i = 0; i < 3; i++) {
    const rGeo = new THREE.TorusGeometry(
      0.78 + i * 0.18,
      0.005,
      8,
      isSoftwareGl ? 32 : 64
    );
    const rMat = new THREE.MeshBasicMaterial({
      color: vocalRingPalette[i],
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(rGeo, rMat);
    const tiltX = Math.PI / 2 + (i - 1) * 0.04;
    const tiltZ = (i - 1) * 0.03;
    rMesh.rotation.set(tiltX, 0, tiltZ);
    rMesh.position.set(0, voiceCollarY, 0);
    root.add(rMesh);
    vocalRings.push({ mesh: rMesh, mat: rMat, phaseOffset: i * 0.33, tiltX, tiltZ });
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
  const magentaDefault = new THREE.Color(0xd946ef);
  const cyanIridescent = new THREE.Color(0x38bdf8);
  const happyRose = new THREE.Color(0xf472b6);
  const focusedIndigo = new THREE.Color(0x6366f1);
  const empatheticLavender = new THREE.Color(0xc084fc);
  const sentimentTargetColor = new THREE.Color(0xd946ef);
  const sentimentCurrentColor = new THREE.Color(0xd946ef);
  const accentScratch = new THREE.Color(0xd946ef);

  let smoothedSpeak = 0;
  let smoothedAudio = 0;
  let mouthSyncWasActive = false;
  let targetManualYaw = 0;
  let currentManualYaw = 0;
  const smoothedLook = { x: 0, y: 0 };
  const blinkState = {
    nextBlinkTime: 3.1,
    blinkProgress: -1,
    isDoubleBlink: false,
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

  const getNeuralAnchors = (out: THREE.Vector3[]): number => {
    root.updateMatrixWorld(false);
    for (let i = 0; i < neuralAnchors.length; i++) {
      if (!out[i]) out[i] = new THREE.Vector3();
      neuralAnchors[i].getWorldPosition(out[i]);
    }
    return neuralAnchors.length;
  };

  const getAvatarBounds = (out: THREE.Box3): THREE.Box3 => out.copy(restWorldBounds);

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
    gaze?: AvatarGazeInput
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.18 : 1.0;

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
      (speechEnergy > 0.03 || expr.jawOpen > 0.03 || spectrum.agent > 0.03);
    const targetSpeak = isSpeaking ? 1 : 0;
    smoothedSpeak += (targetSpeak - smoothedSpeak) * Math.min(1, safeDt * 8.0);

    // --- A. REAL-TIME VOICE LIP-SYNC ENVELOPE (fast attack, natural decay + syllable wave) ---
    const targetLevel = isSpeaking
      ? THREE.MathUtils.clamp(Math.max(spectrum.agent, speechEnergy) * 1.35, 0, 1)
      : 0;
    const audioLerpSpeed = targetLevel > smoothedAudio ? 22 : 12;
    smoothedAudio = THREE.MathUtils.lerp(
      smoothedAudio,
      targetLevel,
      1 - Math.exp(-audioLerpSpeed * safeDt)
    );
    const syllableWave = isSpeaking
      ? 0.75 + 0.25 * Math.sin(elapsed * 19.0) * Math.cos(elapsed * 11.3)
      : 0;
    const mouthValue = smoothedAudio * syllableWave;

    // --- B. NATURAL PROCEDURAL EYE BLINKING (150ms, 3.0-5.0s randomized interval, 18% double-blink) ---
    let blinkWeight = 0;
    if (!reducedMotion) {
      if (blinkState.blinkProgress < 0 && elapsed >= blinkState.nextBlinkTime) {
        blinkState.blinkProgress = 0;
        blinkState.isDoubleBlink = Math.random() < 0.18;
      }
      if (blinkState.blinkProgress >= 0) {
        const blinkDuration = 0.15;
        blinkState.blinkProgress += safeDt / blinkDuration;
        if (blinkState.blinkProgress <= 1) {
          blinkWeight = Math.sin(blinkState.blinkProgress * Math.PI);
        } else if (blinkState.isDoubleBlink && blinkState.blinkProgress <= 2.3) {
          const secondPhase = blinkState.blinkProgress - 1.3;
          if (secondPhase > 0 && secondPhase <= 1) {
            blinkWeight = Math.sin(secondPhase * Math.PI) * 0.92;
          }
        } else {
          blinkState.blinkProgress = -1;
          blinkState.isDoubleBlink = false;
          blinkState.nextBlinkTime = elapsed + 3.0 + Math.random() * 2.0;
        }
      }
    }

    // --- C. DAMPED POINTER / TOUCH HEAD & NECK TRACKING (natural human limits) ---
    const rawGazeX = gaze?.active ? gaze.x : 0;
    const rawGazeY = gaze?.active ? gaze.y : 0;
    const gazeDamping = 1 - Math.exp(-4.5 * safeDt);
    smoothedLook.x = THREE.MathUtils.lerp(smoothedLook.x, rawGazeX, gazeDamping);
    smoothedLook.y = THREE.MathUtils.lerp(smoothedLook.y, rawGazeY, gazeDamping);

    // Constrained natural angles: ±16 deg yaw (0.28 rad), ±10 deg pitch (0.17 rad)
    const targetYaw = smoothedLook.x * 0.28 * motion;
    const targetPitch = -smoothedLook.y * 0.17 * motion;

    if (!hasSkeletonRig) {
      // Unrigged sculpted model: grounded procedural breathing & subtle gaze/sway anchored at feet (y = 0)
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
        (targetPitch * 0.4 + expr.headPitch * 0.25 + mouthValue * 0.035) * motion,
        -0.08,
        0.09
      );
      const yawGesture = THREE.MathUtils.clamp(
        (targetYaw * 0.55 + Math.sin(elapsed * 0.45) * 0.04) * motion,
        -0.18,
        0.18
      );
      const rollGesture = THREE.MathUtils.clamp(
        (Math.cos(elapsed * 0.8) * 0.016 - smoothedLook.x * 0.03) * motion,
        -0.05,
        0.05
      );
      motionPivot.rotation.set(pitchGesture, yawGesture, rollGesture);
    } else {
      motionPivot.scale.setScalar(scaleEmergence);
      motionPivot.position.y = Math.sin(elapsed * 1.6) * 0.012 * motion;
      motionPivot.rotation.set(0, Math.sin(elapsed * 0.45) * 0.04 * motion + targetYaw * 0.25, 0);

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
        const headYaw = targetYaw * 0.65;
        const headPitch =
          targetPitch * 0.65 + Math.sin(elapsed * 1.2) * 0.02 * motion + mouthValue * 0.045 * motion;
        const headRoll = Math.cos(elapsed * 0.8) * 0.018 * motion - smoothedLook.x * 0.04 * motion;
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
        const chestBreath = ((breathWave - 0.5) * 0.03 + expr.torsoLean * 0.4) * motion;
        if (mixer && !reducedMotion) {
          bones.chest.bone.rotation.x += chestBreath;
        } else {
          bones.chest.bone.rotation.x = bones.chest.restX + chestBreath;
          bones.chest.bone.rotation.z = bones.chest.restZ + expr.bodySway * motion;
        }
      } else if (bones.spine) {
        const spineBreath = ((breathWave - 0.5) * 0.022 + expr.torsoLean * 0.35) * motion;
        if (mixer && !reducedMotion) {
          bones.spine.bone.rotation.x += spineBreath;
        } else {
          bones.spine.bone.rotation.x = bones.spine.restX + spineBreath;
        }
      }

      if (bones.jaw && !hasJawMorph) {
        if (syncMouthToVoice) {
          const jawOpenRad = THREE.MathUtils.clamp(Math.max(mouthValue, expr.jawOpen), 0, 1) * 0.28;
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

    // Drive morph targets strictly from real audio envelope & randomized eye blinking
    const shouldDriveMouthMorphs = syncMouthToVoice || mouthSyncWasActive;
    let maxMouthWeight = 0;
    if (syncMouthToVoice) {
      mouthSyncWasActive = true;
    }

    for (const target of boundMorphs) {
      if (shouldDriveMouthMorphs) {
        const jawVal = THREE.MathUtils.clamp(Math.max(mouthValue, expr.jawOpen * 0.9), 0, 1);
        const wideVal = THREE.MathUtils.clamp(Math.max(mouthValue * 0.45, expr.mouthWide * 0.7), 0, 1);
        const funnelVal = THREE.MathUtils.clamp(Math.max(mouthValue * 0.45, expr.mouthFunnel * 0.7), 0, 0.88);
        const closeVal = THREE.MathUtils.clamp(expr.mouthClose, 0, 0.65);
        const aaVal = THREE.MathUtils.clamp(Math.max(mouthValue, expr.visemeAA), 0, 1);
        const eeVal = THREE.MathUtils.clamp(Math.max(mouthValue * 0.45, expr.visemeEE * 0.8), 0, 0.92);
        const ooVal = THREE.MathUtils.clamp(Math.max(mouthValue * 0.45, expr.visemeOO * 0.8), 0, 0.88);

        const releaseSnap =
          !syncMouthToVoice &&
          jawVal < 0.002 &&
          wideVal < 0.002 &&
          funnelVal < 0.002 &&
          closeVal < 0.002 &&
          aaVal < 0.002 &&
          eeVal < 0.002 &&
          ooVal < 0.002;

        const wJaw = releaseSnap ? 0 : jawVal;
        const wWide = releaseSnap ? 0 : wideVal;
        const wFunnel = releaseSnap ? 0 : funnelVal;
        const wClose = releaseSnap ? 0 : closeVal;
        const wAA = releaseSnap ? 0 : aaVal;
        const wEE = releaseSnap ? 0 : eeVal;
        const wOO = releaseSnap ? 0 : ooVal;

        maxMouthWeight = Math.max(maxMouthWeight, wJaw, wWide, wFunnel, wClose, wAA, wEE, wOO);

        for (const idx of target.jawOpenIndices) target.influences[idx] = wJaw;
        for (const idx of target.mouthWideIndices) target.influences[idx] = wWide;
        for (const idx of target.mouthFunnelIndices) target.influences[idx] = wFunnel;
        for (const idx of target.mouthCloseIndices) target.influences[idx] = wClose;
        for (const idx of target.visemeAAIndices) target.influences[idx] = wAA;
        for (const idx of target.visemeEEIndices) target.influences[idx] = wEE;
        for (const idx of target.visemeOOIndices) target.influences[idx] = wOO;
      }
      for (const idx of target.blinkIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(blinkWeight, 0, 1);
      }
      for (const idx of target.browIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.browLift, 0, 0.85);
      }
      for (const idx of target.browFurrowIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.browFurrow, 0, 0.75);
      }
      for (const idx of target.cheekSquintIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.cheekSquint, 0, 0.7);
      }
      for (const idx of target.mouthFrownIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.mouthFrown, 0, 0.55);
      }
      for (const idx of target.smileIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.smileSubtle, 0, 0.85);
      }
    }

    if (!syncMouthToVoice && maxMouthWeight < 0.002) {
      mouthSyncWasActive = false;
    }

    // Drive GPU facial shader uniforms for sculpted busts (Web Audio frequency lip-sync, 3-5s blink, sentiment expressions)
    const staticMouthOpen = syncMouthToVoice
      ? THREE.MathUtils.clamp(Math.max(mouthValue, expr.jawOpen * 0.95), 0, 1)
      : 0;
    const staticMouthWide = syncMouthToVoice
      ? THREE.MathUtils.clamp(Math.max(mouthValue * 0.45, expr.mouthWide * 0.85), 0, 1)
      : 0;
    shaderUniforms.uMouthOpen.value = staticMouthOpen;
    shaderUniforms.uMouthWide.value = staticMouthWide;
    shaderUniforms.uBlinkWeight.value = THREE.MathUtils.clamp(blinkWeight, 0, 1);
    shaderUniforms.uSmileWeight.value = THREE.MathUtils.clamp(expr.smileSubtle, 0, 0.9);
    shaderUniforms.uBrowLift.value = THREE.MathUtils.clamp(
      expr.browLift - expr.browFurrow * 0.65,
      -0.45,
      0.85
    );

    // Sentiment-tinted cool violet (#A855F7) & cyan (#38BDF8) shoulder/hair rim lights
    const micVoiceEnergy = Math.min(1, spectrum.mic * 1.45 + spectrum.micMid * 0.55);
    const agentVoiceEnergy = Math.min(
      1,
      Math.max(speechEnergy, spectrum.agent * 1.35 + spectrum.agentMid * 0.45)
    );
    const voiceRimPulse = Math.min(
      1.35,
      agentVoiceEnergy * 0.95 + syllablePulse * 0.55 + micVoiceEnergy * 0.78
    );

    if (expr.sentiment === 'happy' || expr.sentiment === 'excited') {
      sentimentTargetColor.copy(happyRose);
    } else if (expr.sentiment === 'curious') {
      sentimentTargetColor.copy(cyanIridescent);
    } else if (expr.sentiment === 'focused') {
      sentimentTargetColor.copy(focusedIndigo);
    } else if (expr.sentiment === 'empathetic') {
      sentimentTargetColor.copy(empatheticLavender);
    } else {
      sentimentTargetColor.copy(cyanIridescent);
    }
    sentimentCurrentColor.lerp(sentimentTargetColor, 1 - Math.exp(-3.5 * safeDt));

    accentScratch.set(accentHex || '#38BDF8');
    shaderUniforms.uRimVioletColor.value
      .copy(violetDefault)
      .lerp(sentimentCurrentColor, 0.22);
    shaderUniforms.uRimCyanColor.value
      .copy(cyanIridescent)
      .lerp(sentimentCurrentColor, 0.25)
      .lerp(accentScratch, 0.12 + agentVoiceEnergy * 0.1);
    shaderUniforms.uRimStrength.value =
      (0.38 +
        expr.rimIntensity * 0.36 +
        voiceRimPulse * 0.52 +
        spectrum.agentTreble * 0.24 +
        spectrum.micBass * 0.14) *
      revealMul;

    faceFillLight.intensity = (0.5 + smoothedSpeak * 0.08) * revealMul;
    violetRimLight.color.copy(shaderUniforms.uRimVioletColor.value);
    violetRimLight.intensity =
      (1.45 +
        expr.rimIntensity * 0.42 +
        agentVoiceEnergy * 0.72 +
        syllablePulse * 0.48 +
        micVoiceEnergy * 0.58) *
      revealMul;
    cyanRimLight.color.copy(shaderUniforms.uRimCyanColor.value);
    cyanRimLight.intensity =
      (1.38 +
        expr.rimIntensity * 0.38 +
        agentVoiceEnergy * 0.68 +
        syllablePulse * 0.46 +
        micVoiceEnergy * 0.44) *
      revealMul;

    // Grounding holographic emitter pad, light skirt & concentric rings synced to voice energy
    contactShadowMat.opacity = (isFullBody ? 0.82 : 0.48) * revealMul;
    emitterDiscMat.opacity = (0.48 + audioEnergy * 0.22 + syllablePulse * 0.18) * revealMul;
    emitterSkirtMat.opacity =
      (isFullBody ? 0.08 : 0.2 + audioEnergy * 0.12 + syllablePulse * 0.08) * revealMul;
    emitterSkirt.rotation.y += safeDt * 0.12 * motion;
    baseRingInner.rotation.z += safeDt * (0.24 + speechEnergy * 0.55) * motion;
    baseRingOuter.rotation.z -= safeDt * (0.18 + speechEnergy * 0.42) * motion;
    baseRingInner.scale.setScalar(1 + (speechEnergy * 0.055 + syllablePulse * 0.065) * motion);
    baseRingOuter.scale.setScalar(1 + (speechEnergy * 0.04 + syllablePulse * 0.05) * motion);
    baseRingInnerMat.color.copy(shaderUniforms.uRimCyanColor.value);
    baseRingOuterMat.color.copy(shaderUniforms.uRimVioletColor.value);
    baseRingInnerMat.opacity =
      (0.56 + audioEnergy * 0.24 + syllablePulse * 0.24) * Math.max(0.2, revealMul);
    baseRingOuterMat.opacity =
      (0.48 + audioEnergy * 0.26 + syllablePulse * 0.22) * Math.max(0.2, revealMul);

    const collarVoiceVis = Math.max(smoothedSpeak * 0.42, speechEnergy);
    for (const vr of vocalRings) {
      const cycle = (elapsed * (0.62 + speechEnergy * 0.34) + vr.phaseOffset) % 1;
      const ringScale = 0.86 + cycle * (0.58 + speechEnergy * 0.32 + syllablePulse * 0.22);
      vr.mesh.scale.setScalar(ringScale);
      vr.mesh.position.y = voiceCollarY + cycle * 0.28;
      vr.mesh.rotation.set(
        vr.tiltX + Math.sin(elapsed * 1.1 + vr.phaseOffset * 6.28) * 0.025 * motion,
        0,
        vr.tiltZ + Math.cos(elapsed * 1.0 + vr.phaseOffset * 6.28) * 0.025 * motion
      );
      vr.mat.opacity =
        (1 - cycle) * collarVoiceVis * (0.18 + speechEnergy * 0.18 + syllablePulse * 0.22) * revealMul;
    }

    auraMat.opacity = (0.24 + expr.energyIntensity * 0.08 + audioEnergy * 0.12) * revealMul;
    const auraScale = 1 + (breathWave - 0.5) * 0.04 * motion + audioEnergy * 0.08;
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
    isCustomGlb: true,
    morphSyncInfo: {
      source: 'glb',
      boundMouthMorphCount,
      totalMorphCount,
      hasJawBone: Boolean(bones.jaw),
    },
    addManualRotation,
    resetPose,
    getNeuralAnchors,
    getAvatarBounds,
    update,
    dispose,
  };
}
