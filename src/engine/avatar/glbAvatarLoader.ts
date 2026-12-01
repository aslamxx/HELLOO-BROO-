import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { AudioSpectrumFrame, CameraLodTier } from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { EonAvatarHandle } from './eonProceduralAvatar';
import type { AvatarIntroReveal } from '../intro/awakeningIntroController';

/**
 * Primary default GLB avatar URL and ordered fallback candidate paths.
 * Supports `VITE_EON_AVATAR_GLB_URL` (e.g. a raw GitHub / CDN `.glb` URL),
 * or placing `VEXARIA The Brassbound Inventor-compressed (2).glb` / `eon-avatar.glb`
 * inside `public/models/` or `public/`.
 */
const ENV_EON_GLB_URL: string = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_EON_AVATAR_GLB_URL || ''
).trim();

export const VEXARIA_GLB_FILENAME = 'VEXARIA The Brassbound Inventor-compressed (2).glb';
const ENCODED_VEXARIA = encodeURIComponent(VEXARIA_GLB_FILENAME);

export const DEFAULT_EON_GLB_CANDIDATES: string[] = Array.from(
  new Set(
    [
      ENV_EON_GLB_URL,
      `/models/${ENCODED_VEXARIA}`,
      `/${ENCODED_VEXARIA}`,
      `/assets/${ENCODED_VEXARIA}`,
      '/models/eon-avatar.glb',
    ].filter(Boolean)
  )
);

export const DEFAULT_EON_GLB_URL: string = DEFAULT_EON_GLB_CANDIDATES[0];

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
  smileIndices: number[];
}

interface TrackedBone {
  bone: THREE.Object3D;
  restX: number;
  restY: number;
  restZ: number;
}

interface RimUniforms {
  uRimCyanColor: { value: THREE.Color };
  uRimMagentaColor: { value: THREE.Color };
  uRimStrength: { value: number };
}

const TEXTURE_PROP_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
  'thicknessMap',
  'transmissionMap',
] as const;

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function collectMorphIndices(
  dict: Record<string, number>,
  exactNames: string[],
  substringNames: string[] = []
): number[] {
  const found = new Set<number>();
  const entries = Object.entries(dict).map(([key, idx]) => ({
    raw: key,
    norm: normalizeKey(key),
    idx,
  }));

  for (const exact of exactNames) {
    const target = normalizeKey(exact);
    for (const entry of entries) {
      if (entry.norm === target) {
        found.add(entry.idx);
      }
    }
  }

  for (const sub of substringNames) {
    const target = normalizeKey(sub);
    if (target.length < 3) continue;
    for (const entry of entries) {
      if (entry.norm.includes(target)) {
        found.add(entry.idx);
      }
    }
  }

  return Array.from(found);
}

function findBoneByPatterns(
  bones: THREE.Object3D[],
  exactPatterns: RegExp[],
  fallbackPatterns: RegExp[] = []
): TrackedBone | null {
  for (const regex of exactPatterns) {
    const match = bones.find((b) => regex.test(b.name));
    if (match) {
      return {
        bone: match,
        restX: match.rotation.x,
        restY: match.rotation.y,
        restZ: match.rotation.z,
      };
    }
  }
  for (const regex of fallbackPatterns) {
    const match = bones.find((b) => regex.test(b.name));
    if (match) {
      return {
        bone: match,
        restX: match.rotation.x,
        restY: match.rotation.y,
        restZ: match.rotation.z,
      };
    }
  }
  return null;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    grad.addColorStop(0, 'rgba(3, 5, 14, 0.85)');
    grad.addColorStop(0.42, 'rgba(5, 8, 22, 0.52)');
    grad.addColorStop(0.76, 'rgba(8, 12, 30, 0.16)');
    grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBackAuraTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.34)');
    grad.addColorStop(0.38, 'rgba(224, 64, 160, 0.16)');
    grad.addColorStop(0.7, 'rgba(139, 92, 246, 0.08)');
    grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function isValidGltfBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength));
  // Binary GLB magic header: "glTF" (0x67, 0x6C, 0x54, 0x46)
  if (view[0] === 0x67 && view[1] === 0x6c && view[2] === 0x54 && view[3] === 0x46) {
    return true;
  }
  // JSON .gltf fallback: skip leading UTF-8 BOM / whitespace and verify '{'
  let offset = 0;
  if (view[0] === 0xef && view[1] === 0xbb && view[2] === 0xbf) offset = 3;
  while (
    offset < view.length &&
    (view[offset] === 0x20 || view[offset] === 0x09 || view[offset] === 0x0a || view[offset] === 0x0d)
  ) {
    offset++;
  }
  return offset < view.length && view[offset] === 0x7b; // '{'
}

/**
 * Injects dual-tone cyan (#22D3EE) & magenta (#E040A0) Fresnel rim lighting into
 * the GLB's native PBR materials without discarding original textures or shading.
 */
function enhanceMaterialWithHolographicRim(
  material: THREE.Material,
  rimUniforms: RimUniforms,
  isSoftwareGl: boolean
): void {
  const stdMat = material as THREE.MeshStandardMaterial;
  if (stdMat.isMeshStandardMaterial || (material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
    stdMat.envMapIntensity = Math.max(stdMat.envMapIntensity ?? 1.0, 1.05);
    if (stdMat.map) {
      stdMat.map.colorSpace = THREE.SRGBColorSpace;
    }
    if (stdMat.emissiveMap) {
      stdMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    }
    // Disable expensive transmission extra pass on software WebGL
    if (isSoftwareGl && 'transmission' in stdMat) {
      (stdMat as THREE.MeshPhysicalMaterial).transmission = 0;
    }

    const prevBeforeCompile = stdMat.onBeforeCompile;
    stdMat.customProgramCacheKey = () => 'eon-glb-cyan-magenta-rim-v1';
    stdMat.onBeforeCompile = (shader, renderer) => {
      if (prevBeforeCompile) {
        prevBeforeCompile(shader, renderer);
      }
      shader.uniforms.uRimCyanColor = rimUniforms.uRimCyanColor;
      shader.uniforms.uRimMagentaColor = rimUniforms.uRimMagentaColor;
      shader.uniforms.uRimStrength = rimUniforms.uRimStrength;

      if (!shader.fragmentShader.includes('uniform float uRimStrength;')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          'void main() {',
          `uniform vec3 uRimCyanColor;
uniform vec3 uRimMagentaColor;
uniform float uRimStrength;
void main() {`
        );
      }

      if (shader.fragmentShader.includes('#include <emissivemap_fragment>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
  {
    vec3 eonRimViewDir = normalize(vViewPosition);
    vec3 eonRimNormal = normalize(normal);
    float eonFresnel = pow(clamp(1.0 - abs(dot(eonRimNormal, eonRimViewDir)), 0.0, 1.0), 2.85);
    float eonSideSplit = smoothstep(-0.35, 0.35, eonRimNormal.x - eonRimNormal.y * 0.22);
    vec3 eonRimTint = mix(uRimCyanColor, uRimMagentaColor, eonSideSplit);
    totalEmissiveRadiance += eonRimTint * eonFresnel * uRimStrength;
  }`
        );
      }
    };
    stdMat.needsUpdate = true;
  }
}

async function fetchAndParseGltf(url: string, signal?: AbortSignal): Promise<GLTF> {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(dracoLoader);
  loader.setMeshoptDecoder(MeshoptDecoder);

  try {
    if (url.startsWith('blob:') || url.startsWith('data:')) {
      return await loader.loadAsync(url);
    }

    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`GLB asset unavailable (HTTP ${response.status})`);
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      throw new Error('GLB asset path returned HTML instead of a binary 3D model');
    }

    const arrayBuffer = await response.arrayBuffer();
    if (signal?.aborted) {
      throw new DOMException('GLB load aborted', 'AbortError');
    }
    if (!isValidGltfBuffer(arrayBuffer)) {
      throw new Error('Asset is not a valid binary .glb or JSON .gltf file');
    }

    const lastSlash = url.lastIndexOf('/');
    const resourcePath = lastSlash >= 0 ? url.slice(0, lastSlash + 1) : '';
    return await loader.parseAsync(arrayBuffer, resourcePath);
  } finally {
    dracoLoader.dispose();
  }
}

function disposeGltfResources(rootObject: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  rootObject.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const key of TEXTURE_PROP_KEYS) {
          const maybeTex = rec[key];
          if (maybeTex && (maybeTex as THREE.Texture).isTexture) {
            const tex = maybeTex as THREE.Texture;
            if (!disposedTextures.has(tex)) {
              disposedTextures.add(tex);
              tex.dispose();
            }
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Loads the primary default HELLO EON .glb character model by checking
 * `DEFAULT_EON_GLB_CANDIDATES` in priority order (env override, VEXARIA filename, eon-avatar.glb).
 */
export async function loadDefaultGlbAvatar(
  isSoftwareGl: boolean,
  signal?: AbortSignal
): Promise<EonAvatarHandle> {
  let lastError: unknown = new Error('No default GLB avatar found');
  for (const candidateUrl of DEFAULT_EON_GLB_CANDIDATES) {
    if (signal?.aborted) {
      throw new DOMException('GLB load aborted', 'AbortError');
    }
    try {
      return await loadCustomGlbAvatar(candidateUrl, isSoftwareGl, signal);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw err;
      }
      lastError = err;
    }
  }
  throw lastError;
}

/**
 * Loads a rigged/morph-target .glb/.gltf 3D character avatar:
 * - Centers and scales automatically to HELLO EON's hero proportions flush on the obsidian plinth
 * - Preserves native PBR materials & textures while injecting voice-reactive cyan/magenta Fresnel rim lighting
 * - Inspects all SkinnedMesh/Mesh morph targets (ARKit, Oculus/RPM visemes, VRM, CC4) & skeleton bones
 *   and binds them directly to `AvatarVoiceDriver` real FFT output
 * - Exposes live 3D neural anchors for the Synaptic Nebula Network and disposes all GPU resources cleanly on unmount
 */
export async function loadCustomGlbAvatar(
  url: string,
  isSoftwareGl: boolean,
  signal?: AbortSignal
): Promise<EonAvatarHandle> {
  const gltf = await fetchAndParseGltf(url, signal);

  // Obsidian plinth top sits at y = 0.168 (matching procedural avatar & hero/closeup cameras)
  const root = new THREE.Group();
  root.position.set(0, 0.168, 0);

  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  const motionPivot = new THREE.Group();
  modelPivot.add(motionPivot);

  const model = gltf.scene;
  model.updateMatrixWorld(true);

  // Measure raw model bounds and normalize to HELLO EON hero proportions
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const footprint = Math.max(rawSize.x, rawSize.z, 0.001);
  const height = Math.max(rawSize.y, 0.001);
  const isFullBody = height / footprint >= 1.45;

  const targetHeight = isFullBody ? 4.12 : 2.38;
  const scale = targetHeight / height;
  model.scale.setScalar(scale);

  if (isFullBody) {
    // Ground feet cleanly on the obsidian plinth (y = 0 in root local space)
    model.position.set(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale);
  } else {
    // Bust/head-only GLB centered in EON's upper hero framing
    model.position.set(-rawCenter.x * scale, 2.52 - rawCenter.y * scale, -rawCenter.z * scale);
  }
  motionPivot.add(model);
  model.updateMatrixWorld(true);

  const normalizedBox = new THREE.Box3().setFromObject(model);
  const normSize = new THREE.Vector3();
  const normCenter = new THREE.Vector3();
  normalizedBox.getSize(normSize);
  normalizedBox.getCenter(normCenter);

  const helperDisposables: Array<{ dispose: () => void }> = [];

  // Invisible click-drag rotation proxy tightly enclosing the avatar
  const proxyRadius = Math.max(0.68, Math.min(1.15, Math.max(normSize.x, normSize.z) * 0.48));
  const proxyHeight = Math.max(2.4, normSize.y + 0.12);
  const hitProxyGeo = new THREE.CylinderGeometry(proxyRadius, proxyRadius * 0.88, proxyHeight, 16);
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  helperDisposables.push(hitProxyGeo, hitProxyMat);
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.set(0, normCenter.y, 0);
  hitProxy.userData = { isEonAvatar: true };
  root.add(hitProxy);

  // Subtle grounded contact shadow & holographic plinth accent rings
  const contactShadowTex = createContactShadowTexture();
  const contactShadowGeo = new THREE.PlaneGeometry(1.72, 1.48);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: isFullBody ? 0.84 : 0.42,
    depthWrite: false,
  });
  helperDisposables.push(contactShadowTex, contactShadowGeo, contactShadowMat);
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  modelPivot.add(contactShadow);

  const baseRingInnerGeo = new THREE.RingGeometry(0.56, 0.595, 72);
  const baseRingOuterGeo = new THREE.RingGeometry(0.9, 0.925, 72);
  const baseRingInnerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xe040a0).multiplyScalar(1.15),
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const baseRingOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee).multiplyScalar(1.15),
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  helperDisposables.push(baseRingInnerGeo, baseRingOuterGeo, baseRingInnerMat, baseRingOuterMat);
  const baseRingInner = new THREE.Mesh(baseRingInnerGeo, baseRingInnerMat);
  baseRingInner.rotation.x = -Math.PI / 2;
  baseRingInner.position.y = 0.008;
  const baseRingOuter = new THREE.Mesh(baseRingOuterGeo, baseRingOuterMat);
  baseRingOuter.rotation.x = -Math.PI / 2;
  baseRingOuter.position.y = 0.014;
  root.add(baseRingInner, baseRingOuter);

  // Soft volumetric cyan/magenta holographic back-aura tying the GLB into the cosmic nebula
  const auraTex = createBackAuraTexture();
  const auraMat = new THREE.SpriteMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  helperDisposables.push(auraTex, auraMat);
  const backAura = new THREE.Sprite(auraMat);
  backAura.position.set(0, normCenter.y + normSize.y * 0.14, -0.58);
  backAura.scale.set(5.2, 5.8, 1);
  modelPivot.add(backAura);

  // Dedicated local Cyan & Magenta rim lights accenting the GLB silhouette with real PBR speculars
  const cyanRimLight = new THREE.PointLight(0x22d3ee, 1.45, 9.5, 1.6);
  cyanRimLight.position.set(-1.95, normCenter.y + normSize.y * 0.34, 1.15);
  const magentaRimLight = new THREE.PointLight(0xe040a0, 1.35, 9.5, 1.6);
  magentaRimLight.position.set(2.05, normCenter.y + normSize.y * 0.24, -1.25);
  root.add(cyanRimLight, magentaRimLight);

  // Shared Fresnel cyan/magenta rim uniforms patched into native GLB PBR materials
  const rimUniforms: RimUniforms = {
    uRimCyanColor: { value: new THREE.Color(0x22d3ee) },
    uRimMagentaColor: { value: new THREE.Color(0xe040a0) },
    uRimStrength: { value: 0.65 },
  };

  const boundMorphs: BoundMorphTarget[] = [];
  const discoveredBones: THREE.Object3D[] = [];
  const boneSet = new Set<THREE.Object3D>();
  const patchedMaterials = new Set<THREE.Material>();

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone && !boneSet.has(obj)) {
      boneSet.add(obj);
      discoveredBones.push(obj);
    }

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;

    // Collect bones from SkinnedMesh skeletons as well
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      const skinned = mesh as THREE.SkinnedMesh;
      skinned.frustumCulled = false;
      if (skinned.skeleton?.bones) {
        for (const bone of skinned.skeleton.bones) {
          if (!boneSet.has(bone)) {
            boneSet.add(bone);
            discoveredBones.push(bone);
          }
        }
      }
    }

    // Preserve native PBR materials and inject cyan/magenta Fresnel rim lighting
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && !patchedMaterials.has(mat)) {
          patchedMaterials.add(mat);
          enhanceMaterialWithHolographicRim(mat, rimUniforms, isSoftwareGl);
        }
      }
    }

    // Inspect SkinnedMesh / Mesh morphTargetDictionary for ARKit, Oculus/RPM visemes, VRM & CC4 names
    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      const dict = mesh.morphTargetDictionary;
      const jawOpenIndices = collectMorphIndices(
        dict,
        ['jawOpen', 'mouthOpen', 'viseme_aa', 'vrc.v_aa', 'Fcl_MTH_A', 'V_Open', 'A', 'aa', 'mouth_open'],
        ['jawopen', 'mouthopen', 'viseme_aa']
      );
      const mouthWideIndices = collectMorphIndices(
        dict,
        [
          'mouthWide',
          'mouthStretchLeft',
          'mouthStretchRight',
          'mouthStretch_L',
          'mouthStretch_R',
          'viseme_SS',
          'viseme_E',
          'viseme_I',
          'vrc.v_ee',
          'Fcl_MTH_E',
          'Fcl_MTH_I',
          'V_Wide',
        ],
        ['mouthwide', 'mouthstretch', 'viseme_ss']
      );
      const mouthFunnelIndices = collectMorphIndices(
        dict,
        [
          'mouthFunnel',
          'mouthPucker',
          'viseme_O',
          'viseme_U',
          'vrc.v_oh',
          'vrc.v_ou',
          'Fcl_MTH_O',
          'Fcl_MTH_U',
          'V_Tight_O',
        ],
        ['mouthfunnel', 'mouthpucker']
      );
      const mouthCloseIndices = collectMorphIndices(
        dict,
        ['mouthClose', 'viseme_PP', 'viseme_MBP'],
        ['mouthclose', 'viseme_pp']
      );
      const visemeAAIndices = collectMorphIndices(
        dict,
        ['viseme_aa', 'vrc.v_aa', 'Fcl_MTH_A', 'aa'],
        ['viseme_aa']
      );
      const visemeEEIndices = collectMorphIndices(
        dict,
        ['viseme_E', 'viseme_I', 'vrc.v_ee', 'Fcl_MTH_E', 'Fcl_MTH_I'],
        ['viseme_e', 'viseme_i']
      );
      const visemeOOIndices = collectMorphIndices(
        dict,
        ['viseme_O', 'viseme_U', 'vrc.v_oh', 'vrc.v_ou', 'Fcl_MTH_O', 'Fcl_MTH_U'],
        ['viseme_o', 'viseme_u']
      );
      const blinkIndices = collectMorphIndices(
        dict,
        [
          'eyeBlinkLeft',
          'eyeBlinkRight',
          'eyeBlink_L',
          'eyeBlink_R',
          'eyeBlink',
          'eyesClosed',
          'blink',
          'Fcl_EYE_Close',
          'Fcl_EYE_Close_L',
          'Fcl_EYE_Close_R',
        ],
        ['eyeblink', 'eyesclosed', 'blink']
      );
      const browIndices = collectMorphIndices(
        dict,
        [
          'browInnerUp',
          'browOuterUpLeft',
          'browOuterUpRight',
          'browOuterUp_L',
          'browOuterUp_R',
          'browUp',
          'browLift',
          'Fcl_BRW_Surprised',
        ],
        ['browinnerup', 'browouterup', 'browlift']
      );
      const smileIndices = collectMorphIndices(
        dict,
        [
          'mouthSmileLeft',
          'mouthSmileRight',
          'mouthSmile_L',
          'mouthSmile_R',
          'mouthSmile',
          'smile',
          'Fcl_MTH_Joy',
        ],
        ['mouthsmile', 'smile']
      );

      const hasAnyBinding =
        jawOpenIndices.length > 0 ||
        mouthWideIndices.length > 0 ||
        mouthFunnelIndices.length > 0 ||
        mouthCloseIndices.length > 0 ||
        visemeAAIndices.length > 0 ||
        visemeEEIndices.length > 0 ||
        visemeOOIndices.length > 0 ||
        blinkIndices.length > 0 ||
        browIndices.length > 0 ||
        smileIndices.length > 0;

      if (hasAnyBinding) {
        boundMorphs.push({
          influences: mesh.morphTargetInfluences,
          jawOpenIndices,
          mouthWideIndices,
          mouthFunnelIndices,
          mouthCloseIndices,
          visemeAAIndices,
          visemeEEIndices,
          visemeOOIndices,
          blinkIndices,
          browIndices,
          smileIndices,
        });
      }
    }
  });

  // Discover skeleton bones for subtle head tracking, chest breathing, and jaw bone fallback
  const headBone = findBoneByPatterns(
    discoveredBones,
    [/(^|[_:.\-\s])head$/i, /mixamorig:?head$/i, /j_bip_c_head$/i],
    [/head(?!top|end|set|band|phone)/i]
  );
  const neckBone = findBoneByPatterns(
    discoveredBones,
    [/(^|[_:.\-\s])neck$/i, /mixamorig:?neck$/i, /j_bip_c_neck$/i],
    [/neck/i]
  );
  const chestBone = findBoneByPatterns(
    discoveredBones,
    [/(^|[_:.\-\s])(upperchest|chest|spine2)$/i, /mixamorig:?spine2$/i, /j_bip_c_upperchest$/i],
    [/upperchest|chest|spine2/i]
  );
  const spineBone = findBoneByPatterns(
    discoveredBones,
    [/(^|[_:.\-\s])(spine1|spine)$/i, /mixamorig:?spine1?$/i, /j_bip_c_spine$/i],
    [/spine/i]
  );
  const jawBone = findBoneByPatterns(
    discoveredBones,
    [/(^|[_:.\-\s])jaw$/i, /jawroot$/i],
    [/jaw/i]
  );
  const leftShoulderBone = findBoneByPatterns(
    discoveredBones,
    [/left(shoulder|arm|upperarm)/i, /shoulder_l$/i, /j_bip_l_upperarm/i]
  );
  const rightShoulderBone = findBoneByPatterns(
    discoveredBones,
    [/right(shoulder|arm|upperarm)/i, /shoulder_r$/i, /j_bip_r_upperarm/i]
  );
  const leftHandBone = findBoneByPatterns(
    discoveredBones,
    [/left(hand|forearm)/i, /hand_l$/i, /j_bip_l_hand/i]
  );
  const rightHandBone = findBoneByPatterns(
    discoveredBones,
    [/right(hand|forearm)/i, /hand_r$/i, /j_bip_r_hand/i]
  );

  // Register 8 live 3D neural anchor markers so SynapticNebulaNetwork stays tethered to the GLB avatar
  const neuralAnchors: THREE.Object3D[] = [];
  const addAnchor = (parent: THREE.Object3D, pos: [number, number, number]) => {
    const marker = new THREE.Object3D();
    marker.position.set(pos[0], pos[1], pos[2]);
    parent.add(marker);
    neuralAnchors.push(marker);
  };

  if (headBone) addAnchor(headBone.bone, [0, 0.08, 0]);
  else addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.9, 0]);

  if (chestBone) addAnchor(chestBone.bone, [0, 0, 0.06]);
  else addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.7, 0.14]);

  if (rightShoulderBone) addAnchor(rightShoulderBone.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [-normSize.x * 0.28, normalizedBox.min.y + normSize.y * 0.78, 0]);

  if (leftShoulderBone) addAnchor(leftShoulderBone.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [normSize.x * 0.28, normalizedBox.min.y + normSize.y * 0.78, 0]);

  if (rightHandBone) addAnchor(rightHandBone.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [-normSize.x * 0.36, normalizedBox.min.y + normSize.y * 0.52, 0.05]);

  if (leftHandBone) addAnchor(leftHandBone.bone, [0, 0, 0]);
  else addAnchor(motionPivot, [normSize.x * 0.36, normalizedBox.min.y + normSize.y * 0.52, 0.05]);

  if (spineBone) addAnchor(spineBone.bone, [0, 0, -0.08]);
  else addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.62, -0.18]);

  addAnchor(motionPivot, [0, normalizedBox.min.y + normSize.y * 0.48, 0.04]);

  // Play embedded idle/default animation clip if bundled in the GLB
  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    const idleClip =
      gltf.animations.find((clip) => /idle|breath|stand/i.test(clip.name)) || gltf.animations[0];
    const action = mixer.clipAction(idleClip);
    action.play();
  }

  const hasJawMorph = boundMorphs.some(
    (m) => m.jawOpenIndices.length > 0 || m.visemeAAIndices.length > 0
  );

  const cyanDefault = new THREE.Color(0x22d3ee);
  const magentaDefault = new THREE.Color(0xe040a0);
  const accentScratch = new THREE.Color(0x22d3ee);

  let targetManualYaw = 0;
  let currentManualYaw = 0;
  let targetManualPitch = 0;
  let currentManualPitch = 0;

  const addManualRotation = (deltaYaw: number, deltaPitch = 0) => {
    targetManualYaw += deltaYaw;
    targetManualPitch = THREE.MathUtils.clamp(targetManualPitch + deltaPitch, -0.36, 0.36);
  };

  const resetPose = () => {
    let norm =
      (((currentManualYaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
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
    introReveal?: AvatarIntroReveal
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.18 : 1.0;

    if (mixer && !reducedMotion) {
      mixer.update(safeDt);
    }

    // Smooth click-drag manual 360 rotation
    const dampLambda = reducedMotion ? 18 : 10.5;
    currentManualYaw = THREE.MathUtils.damp(currentManualYaw, targetManualYaw, dampLambda, safeDt);
    currentManualPitch = THREE.MathUtils.damp(
      currentManualPitch,
      targetManualPitch,
      dampLambda,
      safeDt
    );

    modelPivot.rotation.y = currentManualYaw;
    modelPivot.rotation.x = currentManualPitch;

    // Awakening Intro smooth emergence
    const revealMul = introReveal
      ? Math.max(0.001, Math.max(introReveal.glassOpacityMul, introReveal.wireOpacityMul * 0.55))
      : 1;
    const scaleEmergence = 0.88 + 0.12 * revealMul;
    motionPivot.scale.setScalar(scaleEmergence);
    motionPivot.visible = revealMul > 0.03;

    // Subtle organic breathing & idle poise on whole rig
    const breathWave = expr.breathPhase;
    const audioEnergy = Math.min(1, Math.max(spectrum.agent, spectrum.mic));
    motionPivot.position.y = (isFullBody ? expr.breathOffset * 0.25 : expr.breathOffset) * motion;

    // Drive discovered skeleton bones (or motionPivot fallback if unrigged/static mesh)
    if (headBone) {
      const speakNod = Math.sin(elapsed * 4.0) * 0.028 * Math.min(1, expr.jawOpen * 1.4);
      if (mixer && !reducedMotion) {
        headBone.bone.rotation.x += (expr.headPitch * 0.65 + speakNod) * motion;
        headBone.bone.rotation.y += expr.headYaw * 0.72 * motion;
        headBone.bone.rotation.z += expr.headRoll * 0.65 * motion;
      } else {
        headBone.bone.rotation.x = headBone.restX + (expr.headPitch * 0.72 + speakNod) * motion;
        headBone.bone.rotation.y = headBone.restY + expr.headYaw * 0.78 * motion;
        headBone.bone.rotation.z = headBone.restZ + expr.headRoll * 0.7 * motion;
      }
    } else {
      motionPivot.rotation.x = expr.headPitch * 0.55 * motion;
      motionPivot.rotation.y = expr.headYaw * 0.6 * motion;
      motionPivot.rotation.z = expr.headRoll * 0.45 * motion;
    }

    if (neckBone) {
      if (mixer && !reducedMotion) {
        neckBone.bone.rotation.y += expr.headYaw * 0.28 * motion;
        neckBone.bone.rotation.x += expr.headPitch * 0.24 * motion;
      } else {
        neckBone.bone.rotation.y = neckBone.restY + expr.headYaw * 0.32 * motion;
        neckBone.bone.rotation.x = neckBone.restX + expr.headPitch * 0.28 * motion;
      }
    }

    if (chestBone) {
      const chestBreath = (breathWave - 0.5) * 0.032 * motion;
      if (mixer && !reducedMotion) {
        chestBone.bone.rotation.x += chestBreath;
      } else {
        chestBone.bone.rotation.x = chestBone.restX + chestBreath;
        chestBone.bone.rotation.z =
          chestBone.restZ + Math.sin(elapsed * 0.62) * 0.014 * motion;
      }
    } else if (spineBone) {
      const spineBreath = (breathWave - 0.5) * 0.024 * motion;
      if (mixer && !reducedMotion) {
        spineBone.bone.rotation.x += spineBreath;
      } else {
        spineBone.bone.rotation.x = spineBone.restX + spineBreath;
      }
    }

    // Jaw bone fallback when GLB has skeletal jaw rig without facial blendshapes
    if (jawBone && !hasJawMorph) {
      const jawOpenRad = THREE.MathUtils.clamp(expr.jawOpen, 0, 1) * 0.24;
      if (mixer && !reducedMotion) {
        jawBone.bone.rotation.x += jawOpenRad;
      } else {
        jawBone.bone.rotation.x = jawBone.restX + jawOpenRad;
      }
    }

    // Drive all bound SkinnedMesh / Mesh morph targets strictly from real audio FFT
    for (const target of boundMorphs) {
      for (const idx of target.jawOpenIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.jawOpen, 0, 1);
      }
      for (const idx of target.mouthWideIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.mouthWide, 0, 1);
      }
      for (const idx of target.mouthFunnelIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.mouthFunnel, 0, 0.88);
      }
      for (const idx of target.mouthCloseIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.mouthClose, 0, 0.65);
      }
      for (const idx of target.visemeAAIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(
          Math.max(expr.jawOpen * 0.85, expr.visemeAA),
          0,
          1
        );
      }
      for (const idx of target.visemeEEIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.visemeEE, 0, 0.92);
      }
      for (const idx of target.visemeOOIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.visemeOO, 0, 0.88);
      }
      for (const idx of target.blinkIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.eyeBlink, 0, 1);
      }
      for (const idx of target.browIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.browLift, 0, 0.85);
      }
      for (const idx of target.smileIndices) {
        target.influences[idx] = THREE.MathUtils.clamp(expr.smileSubtle, 0, 0.72);
      }
    }

    // Voice-reactive Cyan & Magenta Fresnel Rim Lighting + local specular rim lights
    accentScratch.set(accentHex || '#22D3EE');
    rimUniforms.uRimCyanColor.value.copy(cyanDefault).lerp(accentScratch, 0.25);
    rimUniforms.uRimMagentaColor.value.copy(magentaDefault);
    rimUniforms.uRimStrength.value = expr.rimIntensity * 0.92 * revealMul;

    cyanRimLight.color.copy(rimUniforms.uRimCyanColor.value);
    cyanRimLight.intensity = (1.15 + expr.rimIntensity * 0.95 + audioEnergy * 0.85) * revealMul;
    magentaRimLight.intensity = (1.05 + expr.rimIntensity * 0.85 + audioEnergy * 0.75) * revealMul;

    // Grounding plinth rings & volumetric back-aura breathing
    contactShadowMat.opacity = (isFullBody ? 0.84 : 0.42) * revealMul;
    baseRingInner.rotation.z += safeDt * 0.24 * motion;
    baseRingOuter.rotation.z -= safeDt * 0.18 * motion;
    baseRingOuterMat.color.copy(rimUniforms.uRimCyanColor.value).multiplyScalar(1.15);
    baseRingInnerMat.opacity = (0.48 + audioEnergy * 0.3) * Math.max(0.2, revealMul);
    baseRingOuterMat.opacity = (0.46 + audioEnergy * 0.34) * Math.max(0.2, revealMul);

    auraMat.opacity = (0.44 + expr.energyIntensity * 0.16 + audioEnergy * 0.22) * revealMul;
    const auraScale = 1 + (breathWave - 0.5) * 0.06 * motion + audioEnergy * 0.1;
    backAura.scale.set(5.2 * auraScale, 5.8 * auraScale, 1);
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
    addManualRotation,
    resetPose,
    getNeuralAnchors,
    update,
    dispose,
  };
}
