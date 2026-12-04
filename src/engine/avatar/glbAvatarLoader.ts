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
 * Loads `VEXARIA  The Brassbound Inventor-compressed (2) (4).glb` from `public/models/`
 * by default, or honors `VITE_EON_AVATAR_GLB_URL` if configured.
 */
const ENV_EON_GLB_URL: string = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_EON_AVATAR_GLB_URL || ''
).trim();

export const VEXARIA_PRIMARY_GLB_FILENAME =
  'VEXARIA  The Brassbound Inventor-compressed (2) (4).glb';
export const VEXARIA_LEGACY_GLB_FILENAME =
  'VEXARIA The Brassbound Inventor-compressed (2).glb';

const ENCODED_VEXARIA_PRIMARY = encodeURIComponent(VEXARIA_PRIMARY_GLB_FILENAME);
const ENCODED_VEXARIA_LEGACY = encodeURIComponent(VEXARIA_LEGACY_GLB_FILENAME);

export const DEFAULT_EON_GLB_CANDIDATES: string[] = Array.from(
  new Set(
    [
      ENV_EON_GLB_URL,
      `/models/${ENCODED_VEXARIA_PRIMARY}`,
      `/models/${ENCODED_VEXARIA_LEGACY}`,
      `/${ENCODED_VEXARIA_PRIMARY}`,
      '/models/eon-avatar.glb',
    ].filter(Boolean)
  )
);

export const DEFAULT_EON_GLB_URL: string = DEFAULT_EON_GLB_CANDIDATES[0];

/**
 * Local fallback PBR texture maps extracted from VEXARIA's glTF atlas
 * (used automatically only if an environment fails to decode embedded WebP textures).
 */
const VEXARIA_FALLBACK_TEXTURES = {
  baseColor: '/assets/aistudio/gltf_embedded_0_d786e990.jpeg',
  normal: '/assets/aistudio/gltf_embedded_2_251d0ea9.jpeg',
  roughness: '/assets/aistudio/gltf_embedded_1_channels_G_f60c2682.jpeg',
  metalness: '/assets/aistudio/gltf_embedded_1_channels_B_1686692d.jpeg',
} as const;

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

interface AvatarShaderUniforms {
  uRimCyanColor: { value: THREE.Color };
  uRimMagentaColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uMaterialize: { value: number };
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
    grad.addColorStop(0, 'rgba(3, 5, 14, 0.88)');
    grad.addColorStop(0.42, 'rgba(5, 8, 22, 0.54)');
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
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 126);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.18)');
    grad.addColorStop(0.42, 'rgba(224, 64, 160, 0.10)');
    grad.addColorStop(0.72, 'rgba(139, 92, 246, 0.04)');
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
 * Enhances native GLB PBR materials with:
 * 1. Silhouette-only dual-tone Cyan (#22D3EE) & Magenta (#E040A0) Fresnel Rim Lighting
 *    (strictly zero vertex-shader mesh deformation so sculpted facial geometry stays 100% crisp)
 * 2. Automatic fallback to the attached VEXARIA JPEG PBR maps if embedded WebP textures are absent
 */
function enhanceMaterialWithHolographicRim(
  material: THREE.Material,
  uniforms: AvatarShaderUniforms,
  isSoftwareGl: boolean,
  isVexariaModel: boolean,
  helperDisposables: Array<{ dispose: () => void }>
): void {
  const stdMat = material as THREE.MeshStandardMaterial;
  if (
    !stdMat.isMeshStandardMaterial &&
    !(material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial
  ) {
    return;
  }

  stdMat.envMapIntensity = Math.min(stdMat.envMapIntensity ?? 0.82, 0.82);

  // If embedded WebP albedo texture failed to bind on VEXARIA, apply the attached JPEG PBR atlas
  if (isVexariaModel && !stdMat.map) {
    const texLoader = new THREE.TextureLoader();
    const loadMap = (path: string, isColor: boolean) => {
      const tex = texLoader.load(path);
      tex.flipY = false;
      tex.anisotropy = isSoftwareGl ? 1 : 4;
      if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
      helperDisposables.push(tex);
      return tex;
    };
    stdMat.map = loadMap(VEXARIA_FALLBACK_TEXTURES.baseColor, true);
    if (!stdMat.normalMap) {
      stdMat.normalMap = loadMap(VEXARIA_FALLBACK_TEXTURES.normal, false);
    }
    if (!stdMat.roughnessMap) {
      stdMat.roughnessMap = loadMap(VEXARIA_FALLBACK_TEXTURES.roughness, false);
    }
    if (!stdMat.metalnessMap) {
      stdMat.metalnessMap = loadMap(VEXARIA_FALLBACK_TEXTURES.metalness, false);
    }
  }

  // Ensure crisp anisotropic filtering and accurate color space on embedded GLB PBR textures
  const maxAniso = isSoftwareGl ? 1 : 4;
  if (stdMat.map) {
    stdMat.map.colorSpace = THREE.SRGBColorSpace;
    stdMat.map.anisotropy = Math.max(stdMat.map.anisotropy || 1, maxAniso);
  }
  if (stdMat.normalMap) {
    stdMat.normalMap.anisotropy = Math.max(stdMat.normalMap.anisotropy || 1, maxAniso);
  }
  if (stdMat.roughnessMap) {
    stdMat.roughnessMap.anisotropy = Math.max(stdMat.roughnessMap.anisotropy || 1, maxAniso);
  }
  if (stdMat.metalnessMap) {
    stdMat.metalnessMap.anisotropy = Math.max(stdMat.metalnessMap.anisotropy || 1, maxAniso);
  }
  if (stdMat.emissiveMap) {
    stdMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
  }

  // Disable expensive transmission extra render pass on software WebGL
  if (isSoftwareGl && 'transmission' in stdMat) {
    (stdMat as THREE.MeshPhysicalMaterial).transmission = 0;
  }

  const prevBeforeCompile = stdMat.onBeforeCompile;
  stdMat.customProgramCacheKey = () => 'eon-glb-cyan-magenta-rim-v4';
  stdMat.onBeforeCompile = (shader, renderer) => {
    if (prevBeforeCompile) {
      prevBeforeCompile(shader, renderer);
    }

    shader.uniforms.uRimCyanColor = uniforms.uRimCyanColor;
    shader.uniforms.uRimMagentaColor = uniforms.uRimMagentaColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uMaterialize = uniforms.uMaterialize;

    // Vertex shader: pass world-space Y height for upward holographic materialization sweep
    if (!shader.vertexShader.includes('varying float vEonWorldY;')) {
      shader.vertexShader = shader.vertexShader.replace(
        'void main() {',
        `varying float vEonWorldY;
void main() {`
      );
      if (shader.vertexShader.includes('#include <project_vertex>')) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
  vEonWorldY = (modelMatrix * vec4(transformed, 1.0)).y;`
        );
      }
    }

    // Fragment shader: silhouette-only electric Cyan (#22D3EE) + Magenta (#E040A0) Fresnel rim
    // plus subtle upward holographic materialization shimmer during intro reveal (zero once uMaterialize == 1.0)
    if (!shader.fragmentShader.includes('uniform float uRimStrength;')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        'void main() {',
        `varying float vEonWorldY;
uniform vec3 uRimCyanColor;
uniform vec3 uRimMagentaColor;
uniform float uRimStrength;
uniform float uMaterialize;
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
    // Razor-sharp silhouette-only Fresnel so front facial features & skin stay 100% crisp and glare-free
    float eonGrazing = clamp(1.0 - abs(dot(eonRimNormal, eonRimViewDir)), 0.0, 1.0);
    float eonFresnel = pow(eonGrazing, 4.4);
    float eonFrontAtten = 1.0 - smoothstep(0.15, 0.55, max(0.0, dot(eonRimNormal, eonRimViewDir)));
    float eonSideSplit = smoothstep(-0.35, 0.35, eonRimNormal.x - eonRimNormal.y * 0.22);
    vec3 eonRimTint = mix(uRimCyanColor, uRimMagentaColor, eonSideSplit);
    totalEmissiveRadiance += eonRimTint * eonFresnel * eonFrontAtten * uRimStrength;

    // Subtle upward holographic materialization wave active strictly while uMaterialize < 0.999
    float eonMatPending = 1.0 - smoothstep(0.92, 1.0, uMaterialize);
    if (eonMatPending > 0.001) {
      float eonScanY = mix(-0.1, 5.1, uMaterialize);
      float eonBand = exp(-pow((vEonWorldY - eonScanY) * 2.8, 2.0));
      float eonHoloRim = pow(eonGrazing, 2.4) * 0.42;
      vec3 eonHoloTint = mix(uRimMagentaColor, uRimCyanColor, clamp(eonBand, 0.0, 1.0));
      totalEmissiveRadiance += eonHoloTint * (eonBand * 0.72 + eonHoloRim) * eonMatPending;
    }
  }`
      );
    }
  };
  stdMat.needsUpdate = true;
}

async function fetchAndParseGltf(url: string, signal?: AbortSignal): Promise<GLTF> {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  // Local Three.js glTF Draco decoder served from public/draco/ (uses WASM when supported, JS fallback on iOS Lockdown Mode)
  dracoLoader.setDecoderPath('/draco/');
  if (typeof WebAssembly !== 'object') {
    dracoLoader.setDecoderConfig({ type: 'js' });
  }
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
 * Loads a .glb/.gltf 3D character avatar:
 * - Decodes KHR_draco_mesh_compression & Meshopt locally with zero external CDN dependencies
 * - Centers and scales automatically to HELLO EON's hero proportions flush on the obsidian plinth
 * - Preserves native PBR materials & textures while injecting voice-reactive cyan/magenta Fresnel rim lighting
 * - Inspects all SkinnedMesh/Mesh morph targets (ARKit, Oculus/RPM visemes, VRM, CC4) & skeleton bones
 *   and binds them directly to `AvatarVoiceDriver` real FFT output (with GPU vertex-shader organic breathing,
 *   head gaze, and jaw resonance automatically enabled for unrigged high-res sculpted meshes like VEXARIA)
 * - Exposes live 3D neural anchors for the Synaptic Nebula Network and disposes all GPU resources cleanly on unmount
 */
export async function loadCustomGlbAvatar(
  url: string,
  isSoftwareGl: boolean,
  signal?: AbortSignal
): Promise<EonAvatarHandle> {
  const gltf = await fetchAndParseGltf(url, signal);
  const isVexariaModel = decodeURIComponent(url).toLowerCase().includes('vexaria');

  // Obsidian plinth top sits at y = 0.168 (matching HELLO EON hero & closeup cameras)
  const root = new THREE.Group();
  root.position.set(0, 0.168, 0);

  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  const motionPivot = new THREE.Group();
  modelPivot.add(motionPivot);

  const model = gltf.scene;
  model.updateMatrixWorld(true);

  // Measure raw model bounds before scaling (also used by GPU living-deform shader)
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const footprint = Math.max(rawSize.x, rawSize.z, 0.001);
  const height = Math.max(rawSize.y, 0.001);
  const isFullBody = height / footprint >= 1.45;

  const targetHeight = isFullBody ? 4.48 : 2.72;
  const scale = targetHeight / height;
  model.scale.setScalar(scale);

  if (isFullBody) {
    // Ground boots cleanly on the obsidian plinth (y = 0 in root local space)
    model.position.set(-rawCenter.x * scale, -rawBox.min.y * scale, -rawCenter.z * scale);
  } else {
    // Bust/head-only GLB centered in EON's upper hero framing
    model.position.set(-rawCenter.x * scale, 2.58 - rawCenter.y * scale, -rawCenter.z * scale);
  }
  motionPivot.add(model);
  root.updateMatrixWorld(true);

  // Measure normalized local bounds (inside root) & exact resting world-space Box3 of the sculpted mesh
  const restWorldBounds = new THREE.Box3().setFromObject(model);
  const normalizedBox = restWorldBounds.clone();
  normalizedBox.min.sub(root.position);
  normalizedBox.max.sub(root.position);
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
    opacity: isFullBody ? 0.86 : 0.42,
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

  // Subtle low-glare holographic back-aura kept behind the torso so the face stays completely clear
  const auraTex = createBackAuraTexture();
  const auraMat = new THREE.SpriteMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  helperDisposables.push(auraTex, auraMat);
  const backAura = new THREE.Sprite(auraMat);
  backAura.position.set(0, normCenter.y * 0.86, -0.92);
  backAura.scale.set(4.4, 4.8, 1);
  modelPivot.add(backAura);

  // 3 Subtle horizontal Holographic Vocal Energy Rings orbiting her collar/shoulders when speaking
  const vocalRings: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    phaseOffset: number;
    tiltX: number;
    tiltZ: number;
  }> = [];
  const vocalRingGeo = new THREE.RingGeometry(0.32, 0.342, 72);
  helperDisposables.push(vocalRingGeo);
  const voiceCollarY = normalizedBox.min.y + normSize.y * 0.765;
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(i === 1 ? 0xe040a0 : 0x22d3ee),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    helperDisposables.push(mat);
    const ringMesh = new THREE.Mesh(vocalRingGeo, mat);
    const tiltX = -Math.PI / 2 + (i - 1) * 0.065;
    const tiltZ = (i - 1) * 0.045;
    ringMesh.rotation.set(tiltX, 0, tiltZ);
    ringMesh.position.set(0, voiceCollarY, 0);
    motionPivot.add(ringMesh);
    vocalRings.push({ mesh: ringMesh, mat, phaseOffset: i / 3, tiltX, tiltZ });
  }

  // Gentle balanced portrait fill + rear-positioned Cyan/Magenta rim lights (zero glare on face)
  const faceFillLight = new THREE.PointLight(0xfff4ea, 0.46, 8.5, 1.8);
  faceFillLight.position.set(0.55, normalizedBox.min.y + normSize.y * 0.9, 2.75);
  const cyanRimLight = new THREE.PointLight(0x22d3ee, 0.68, 9.5, 1.7);
  cyanRimLight.position.set(-2.15, normCenter.y + normSize.y * 0.28, -0.85);
  const magentaRimLight = new THREE.PointLight(0xe040a0, 0.64, 9.5, 1.7);
  magentaRimLight.position.set(2.15, normCenter.y + normSize.y * 0.22, -1.35);
  root.add(faceFillLight, cyanRimLight, magentaRimLight);

  // Shared silhouette-only Fresnel rim & intro materialization uniforms patched into native GLB PBR materials
  const shaderUniforms: AvatarShaderUniforms = {
    uRimCyanColor: { value: new THREE.Color(0x22d3ee) },
    uRimMagentaColor: { value: new THREE.Color(0xe040a0) },
    uRimStrength: { value: 0.26 },
    uMaterialize: { value: 1 },
  };

  const boundMorphs: BoundMorphTarget[] = [];
  let totalMorphCount = 0;
  let boundMouthMorphCount = 0;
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

    // Collect bones from SkinnedMesh skeletons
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

    // Preserve native PBR materials & inject cyan/magenta Fresnel rim + optional GPU living articulation
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && !patchedMaterials.has(mat)) {
          patchedMaterials.add(mat);
          enhanceMaterialWithHolographicRim(
            mat,
            shaderUniforms,
            isSoftwareGl,
            isVexariaModel,
            helperDisposables
          );
        }
      }
    }

    // Inspect SkinnedMesh / Mesh morphTargetDictionary for ARKit, Oculus/RPM visemes, VRM & CC4 names
    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      const dict = mesh.morphTargetDictionary;
      totalMorphCount += Object.keys(dict).length;
      const jawOpenIndices = collectMorphIndices(
        dict,
        [
          'jawOpen',
          'mouthOpen',
          'viseme_aa',
          'vrc.v_aa',
          'Fcl_MTH_A',
          'V_Open',
          'A',
          'aa',
          'mouth_open',
        ],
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

      // Generic fallback for custom GLBs using non-standard mouth/jaw/viseme morph target names
      if (
        jawOpenIndices.length === 0 &&
        mouthWideIndices.length === 0 &&
        mouthFunnelIndices.length === 0 &&
        visemeAAIndices.length === 0 &&
        visemeEEIndices.length === 0 &&
        visemeOOIndices.length === 0
      ) {
        const genericMouth = new Set<number>();
        for (const [key, idx] of Object.entries(dict)) {
          const lower = key.toLowerCase();
          if (
            (lower.includes('mouth') ||
              lower.includes('jaw') ||
              lower.includes('viseme') ||
              lower.includes('lip') ||
              lower.includes('talk') ||
              lower.includes('speak')) &&
            !lower.includes('smile') &&
            !lower.includes('frown') &&
            !lower.includes('close')
          ) {
            genericMouth.add(idx);
          }
        }
        for (const idx of genericMouth) {
          jawOpenIndices.push(idx);
        }
      }

      const uniqueMeshMouthIndices = new Set<number>([
        ...jawOpenIndices,
        ...mouthWideIndices,
        ...mouthFunnelIndices,
        ...mouthCloseIndices,
        ...visemeAAIndices,
        ...visemeEEIndices,
        ...visemeOOIndices,
      ]);
      boundMouthMorphCount += uniqueMeshMouthIndices.size;

      const hasAnyBinding =
        uniqueMeshMouthIndices.size > 0 ||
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

  // Discover skeleton bones for rigged GLBs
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

  const hasSkeletonRig = Boolean(headBone || chestBone || spineBone);
  const hasJawMorph = boundMorphs.some(
    (m) => m.jawOpenIndices.length > 0 || m.visemeAAIndices.length > 0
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

  const cyanDefault = new THREE.Color(0x22d3ee);
  const magentaDefault = new THREE.Color(0xe040a0);
  const accentScratch = new THREE.Color(0x22d3ee);

  let smoothedSpeak = 0;
  let mouthSyncWasActive = false;
  let mountFade = 0;
  let targetManualYaw = 0;
  let currentManualYaw = 0;
  let targetManualPitch = 0;
  let currentManualPitch = 0;

  const addManualRotation = (deltaYaw: number, _deltaPitch = 0) => {
    targetManualYaw += deltaYaw;
    // Keep standing sculpted avatar upright (never tip forward/back at an awkward pitch angle)
    targetManualPitch = 0;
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

  const getAvatarBounds = (out: THREE.Box3): THREE.Box3 => {
    return out.copy(restWorldBounds);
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

    // Frame-one grounded spatial reveal: never hide or awkwardly pop-in the pre-warmed avatar
    mountFade = 1;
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
    const targetSpeak =
      speechEnergy > 0.035 || expr.jawOpen > 0.035 || spectrum.agent > 0.035 ? 1 : 0;
    smoothedSpeak += (targetSpeak - smoothedSpeak) * Math.min(1, safeDt * 8.0);

    if (!hasSkeletonRig) {
      // Unrigged sculpted GLB (e.g. VEXARIA):
      // Pure rigid-body & affine breathing/torso procedural motion anchored at her boots (y = 0)
      // — zero vertex-shader distortion of her sculpted face.
      motionPivot.position.set(0, isFullBody ? 0 : expr.breathOffset * 0.65 * motion, 0);

      // Subtle grounded chest-breathing expansion & vocal emphasis (anchored at boots y = 0)
      const scaleY = scaleEmergence * (1 + (breathSigned * 0.0042 + syllablePulse * 0.0038) * motion);
      const scaleZ =
        scaleEmergence *
        (1 + (breathSigned * 0.0085 + expr.torsoLean * 0.14 + syllablePulse * 0.0055) * motion);
      const scaleX =
        scaleEmergence * (1 + (breathSigned * 0.003 + speechEnergy * 0.0036) * motion);
      motionPivot.scale.set(scaleX, scaleY, scaleZ);

      // Rhythmic head nods, slight chin tilts, expressive forward lean & gentle upper-body sway
      const pitchGesture = THREE.MathUtils.clamp(
        (expr.headPitch * 0.36 + expr.nodImpulse * 0.92 + expr.torsoLean * 0.58) * motion,
        -0.062,
        0.074
      );
      const yawGesture = THREE.MathUtils.clamp(
        (expr.headYaw * 0.78 + Math.sin(elapsed * 0.44) * 0.022) * motion,
        -0.125,
        0.125
      );
      const rollGesture = THREE.MathUtils.clamp(
        (expr.bodySway * 1.15 + expr.headRoll * 0.52 + Math.sin(elapsed * 2.35) * 0.009 * syllablePulse) *
          motion,
        -0.044,
        0.044
      );
      motionPivot.rotation.set(pitchGesture, yawGesture, rollGesture);
    } else {
      motionPivot.scale.setScalar(scaleEmergence);
      motionPivot.position.y = (isFullBody ? expr.breathOffset * 0.25 : expr.breathOffset) * motion;
      motionPivot.rotation.set(0, 0, 0);

      // Drive discovered skeleton bones for rigged GLBs
      if (headBone) {
        if (mixer && !reducedMotion) {
          headBone.bone.rotation.x += (expr.headPitch * 0.65 + expr.nodImpulse) * motion;
          headBone.bone.rotation.y += expr.headYaw * 0.72 * motion;
          headBone.bone.rotation.z += expr.headRoll * 0.65 * motion;
        } else {
          headBone.bone.rotation.x = headBone.restX + (expr.headPitch * 0.72 + expr.nodImpulse) * motion;
          headBone.bone.rotation.y = headBone.restY + expr.headYaw * 0.78 * motion;
          headBone.bone.rotation.z = headBone.restZ + expr.headRoll * 0.7 * motion;
        }
      }

      if (neckBone) {
        if (mixer && !reducedMotion) {
          neckBone.bone.rotation.y += expr.headYaw * 0.28 * motion;
          neckBone.bone.rotation.x += (expr.headPitch * 0.24 + expr.nodImpulse * 0.35) * motion;
        } else {
          neckBone.bone.rotation.y = neckBone.restY + expr.headYaw * 0.32 * motion;
          neckBone.bone.rotation.x =
            neckBone.restX + (expr.headPitch * 0.28 + expr.nodImpulse * 0.35) * motion;
        }
      }

      if (chestBone) {
        const chestBreath = ((breathWave - 0.5) * 0.032 + expr.torsoLean * 0.5) * motion;
        if (mixer && !reducedMotion) {
          chestBone.bone.rotation.x += chestBreath;
        } else {
          chestBone.bone.rotation.x = chestBone.restX + chestBreath;
          chestBone.bone.rotation.z = chestBone.restZ + expr.bodySway * motion;
        }
      } else if (spineBone) {
        const spineBreath = ((breathWave - 0.5) * 0.024 + expr.torsoLean * 0.45) * motion;
        if (mixer && !reducedMotion) {
          spineBone.bone.rotation.x += spineBreath;
        } else {
          spineBone.bone.rotation.x = spineBone.restX + spineBreath;
        }
      }

      // Jaw bone fallback when GLB has skeletal jaw rig without facial blendshapes
      if (jawBone && !hasJawMorph) {
        if (syncMouthToVoice) {
          const jawOpenRad = THREE.MathUtils.clamp(expr.jawOpen, 0, 1) * 0.24;
          if (mixer && !reducedMotion) {
            jawBone.bone.rotation.x += jawOpenRad;
          } else {
            jawBone.bone.rotation.x = jawBone.restX + jawOpenRad;
          }
        } else if (mouthSyncWasActive && !(mixer && !reducedMotion)) {
          jawBone.bone.rotation.x = jawBone.restX;
        }
      }
    }

    // Drive all bound SkinnedMesh / Mesh morph targets strictly from real audio FFT when Sync Mouth to Voice is enabled
    const shouldDriveMouthMorphs = syncMouthToVoice || mouthSyncWasActive;
    let maxMouthWeight = 0;
    if (syncMouthToVoice) {
      mouthSyncWasActive = true;
    }

    for (const target of boundMorphs) {
      if (shouldDriveMouthMorphs) {
        const jawVal = THREE.MathUtils.clamp(expr.jawOpen, 0, 1);
        const wideVal = THREE.MathUtils.clamp(expr.mouthWide, 0, 1);
        const funnelVal = THREE.MathUtils.clamp(expr.mouthFunnel, 0, 0.88);
        const closeVal = THREE.MathUtils.clamp(expr.mouthClose, 0, 0.65);
        const aaVal = THREE.MathUtils.clamp(Math.max(expr.jawOpen * 0.85, expr.visemeAA), 0, 1);
        const eeVal = THREE.MathUtils.clamp(expr.visemeEE, 0, 0.92);
        const ooVal = THREE.MathUtils.clamp(expr.visemeOO, 0, 0.88);

        const releaseSnap = !syncMouthToVoice &&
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

        for (const idx of target.jawOpenIndices) {
          target.influences[idx] = wJaw;
        }
        for (const idx of target.mouthWideIndices) {
          target.influences[idx] = wWide;
        }
        for (const idx of target.mouthFunnelIndices) {
          target.influences[idx] = wFunnel;
        }
        for (const idx of target.mouthCloseIndices) {
          target.influences[idx] = wClose;
        }
        for (const idx of target.visemeAAIndices) {
          target.influences[idx] = wAA;
        }
        for (const idx of target.visemeEEIndices) {
          target.influences[idx] = wEE;
        }
        for (const idx of target.visemeOOIndices) {
          target.influences[idx] = wOO;
        }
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

    if (!syncMouthToVoice && maxMouthWeight < 0.002) {
      mouthSyncWasActive = false;
    }

    // Soft Cyan & Magenta silhouette-only Fresnel Rim Pulses + rear rim lights (keeps face crisp & clear)
    accentScratch.set(accentHex || '#22D3EE');
    shaderUniforms.uRimCyanColor.value.copy(cyanDefault).lerp(accentScratch, 0.25);
    shaderUniforms.uRimMagentaColor.value.copy(magentaDefault);
    shaderUniforms.uRimStrength.value =
      (expr.rimIntensity * 0.32 + speechEnergy * 0.16 + syllablePulse * 0.18) * revealMul;

    faceFillLight.intensity = (0.44 + smoothedSpeak * 0.06) * revealMul;
    cyanRimLight.color.copy(shaderUniforms.uRimCyanColor.value);
    cyanRimLight.intensity =
      (0.56 + expr.rimIntensity * 0.32 + speechEnergy * 0.36 + syllablePulse * 0.32) * revealMul;
    magentaRimLight.intensity =
      (0.52 + expr.rimIntensity * 0.3 + speechEnergy * 0.34 + syllablePulse * 0.28) * revealMul;

    // Grounding plinth rings & collar vocal energy rings synced to real speech energy & syllable peaks
    contactShadowMat.opacity = (isFullBody ? 0.86 : 0.42) * revealMul;
    baseRingInner.rotation.z += safeDt * (0.24 + speechEnergy * 0.55) * motion;
    baseRingOuter.rotation.z -= safeDt * (0.18 + speechEnergy * 0.42) * motion;
    const plinthPulse = 1 + (speechEnergy * 0.055 + syllablePulse * 0.065) * motion;
    baseRingInner.scale.setScalar(plinthPulse);
    baseRingOuter.scale.setScalar(1 + (speechEnergy * 0.04 + syllablePulse * 0.05) * motion);
    baseRingOuterMat.color.copy(shaderUniforms.uRimCyanColor.value).multiplyScalar(1.08);
    baseRingInnerMat.opacity =
      (0.42 + audioEnergy * 0.22 + syllablePulse * 0.24) * Math.max(0.2, revealMul);
    baseRingOuterMat.opacity =
      (0.4 + audioEnergy * 0.24 + syllablePulse * 0.22) * Math.max(0.2, revealMul);

    const collarVoiceVis = Math.max(smoothedSpeak * 0.42, speechEnergy);
    for (const vr of vocalRings) {
      const cycle = (elapsed * (0.68 + speechEnergy * 0.38) + vr.phaseOffset) % 1;
      const ringScale = 0.85 + cycle * (1.25 + speechEnergy * 0.65 + syllablePulse * 0.45);
      vr.mesh.scale.setScalar(ringScale);
      vr.mesh.position.y = voiceCollarY + (cycle - 0.35) * 0.14;
      vr.mesh.rotation.set(
        vr.tiltX + Math.sin(elapsed * 1.2 + vr.phaseOffset * 6.28) * 0.04 * motion,
        0,
        vr.tiltZ + Math.cos(elapsed * 1.1 + vr.phaseOffset * 6.28) * 0.04 * motion
      );
      vr.mat.opacity =
        (1 - cycle) * collarVoiceVis * (0.16 + speechEnergy * 0.18 + syllablePulse * 0.24) * revealMul;
    }

    auraMat.opacity = (0.15 + expr.energyIntensity * 0.06 + audioEnergy * 0.08) * revealMul;
    const auraScale = 1 + (breathWave - 0.5) * 0.05 * motion + audioEnergy * 0.08;
    backAura.scale.set(4.4 * auraScale, 4.8 * auraScale, 1);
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
      hasJawBone: Boolean(jawBone),
    },
    addManualRotation,
    resetPose,
    getNeuralAnchors,
    getAvatarBounds,
    update,
    dispose,
  };
}
