import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AudioSpectrumFrame, CameraLodTier } from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { EonAvatarHandle } from './eonProceduralAvatar';

interface BoundMorphTarget {
  influences: number[];
  jawIdx?: number;
  wideIdx?: number;
  blinkIndices: number[];
  browIndices: number[];
  smileIndices: number[];
}

function findMorphIndex(dict: Record<string, number>, candidates: string[]): number | undefined {
  const keys = Object.keys(dict);
  for (const candidate of candidates) {
    const exact = keys.find((k) => k.toLowerCase() === candidate.toLowerCase());
    if (exact !== undefined) return dict[exact];
  }
  for (const candidate of candidates) {
    const partial = keys.find((k) => k.toLowerCase().includes(candidate.toLowerCase()));
    if (partial !== undefined) return dict[partial];
  }
  return undefined;
}

function findAllMorphIndices(dict: Record<string, number>, candidates: string[]): number[] {
  const found = new Set<number>();
  const keys = Object.keys(dict);
  for (const candidate of candidates) {
    for (const key of keys) {
      if (key.toLowerCase().includes(candidate.toLowerCase())) {
        found.add(dict[key]);
      }
    }
  }
  return Array.from(found);
}

/**
 * Loads a custom rigged/morph-target GLB/GLTF humanoid avatar, normalizes scale/centering
 * into EON's holographic sanctuary framing, applies smoked glass + synced wireframe materials,
 * and binds ARKit / ReadyPlayerMe / standard facial morph targets to EON's real audio voice driver.
 */
export async function loadCustomGlbAvatar(
  url: string,
  isSoftwareGl: boolean
): Promise<EonAvatarHandle> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  const root = new THREE.Group();
  root.position.set(0, 2.38, 0);

  const headPivot = new THREE.Group();
  root.add(headPivot);

  const model = gltf.scene;
  model.updateMatrixWorld(true);

  // Normalize bounding box to EON's bust framing (~2.25 world units tall)
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 2.28 / maxDim;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -center.y * scale - 0.08, -center.z * scale);
  headPivot.add(model);

  const disposables: Array<{ dispose: () => void }> = [];

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x0c152b),
    emissive: new THREE.Color(0x1e2452),
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.14,
    iridescence: 0.85,
    iridescenceIOR: 1.42,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.62,
    thickness: isSoftwareGl ? 0 : 0.55,
    transparent: true,
    opacity: isSoftwareGl ? 0.65 : 0.9,
  });

  const wireMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x22d3ee),
    wireframe: true,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(glassMat, wireMat);

  const boundMorphs: BoundMorphTarget[] = [];
  const wirePairs: Array<{ source: THREE.Mesh; wire: THREE.Mesh }> = [];
  const sourceMeshes: THREE.Mesh[] = [];

  model.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      sourceMeshes.push(obj as THREE.Mesh);
    }
  });

  for (const mesh of sourceMeshes) {
    // Dispose original unused materials gracefully later and apply EON holographic smoked glass
    const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    oldMats.forEach((m) => m && disposables.push(m));
    mesh.material = glassMat;

    // Create synced topological wireframe overlay
    let wireMesh: THREE.Mesh;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      const skinned = mesh as THREE.SkinnedMesh;
      const wireSkinned = new THREE.SkinnedMesh(skinned.geometry, wireMat);
      wireSkinned.bind(skinned.skeleton, skinned.bindMatrix);
      wireMesh = wireSkinned;
    } else {
      wireMesh = new THREE.Mesh(mesh.geometry, wireMat);
    }
    wireMesh.scale.setScalar(1.004);
    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      wireMesh.morphTargetDictionary = mesh.morphTargetDictionary;
      wireMesh.morphTargetInfluences = [...mesh.morphTargetInfluences];

      const dict = mesh.morphTargetDictionary;
      boundMorphs.push({
        influences: mesh.morphTargetInfluences,
        jawIdx: findMorphIndex(dict, ['jawOpen', 'mouthOpen', 'viseme_aa', 'viseme_O']),
        wideIdx: findMorphIndex(dict, ['mouthWide', 'mouthStretchLeft', 'viseme_E', 'viseme_SS']),
        blinkIndices: findAllMorphIndices(dict, ['eyeBlink', 'blink']),
        browIndices: findAllMorphIndices(dict, ['browInnerUp', 'browOuterUp', 'browLift']),
        smileIndices: findAllMorphIndices(dict, ['mouthSmile', 'smile']),
      });
    }
    mesh.add(wireMesh);
    wirePairs.push({ source: mesh, wire: wireMesh });
    disposables.push(mesh.geometry);
  }

  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    const clip = gltf.animations[0];
    const action = mixer.clipAction(clip);
    action.play();
  }

  const accentColor = new THREE.Color(0x22d3ee);

  const update = (
    dt: number,
    _elapsed: number,
    expr: AvatarExpressionOutput,
    _spectrum: AudioSpectrumFrame,
    lodTier: CameraLodTier,
    accentHex: string,
    reducedMotion: boolean,
    introReveal?: { glassOpacityMul: number; wireOpacityMul: number; eyeGlowMul: number }
  ) => {
    if (mixer && !reducedMotion) {
      mixer.update(dt);
    }

    headPivot.position.y = expr.breathOffset;
    headPivot.rotation.x = expr.headPitch;
    headPivot.rotation.y = expr.headYaw;
    headPivot.rotation.z = expr.headRoll;

    for (const target of boundMorphs) {
      if (target.jawIdx !== undefined) target.influences[target.jawIdx] = expr.jawOpen;
      if (target.wideIdx !== undefined) target.influences[target.wideIdx] = expr.mouthWide;
      for (const idx of target.blinkIndices) target.influences[idx] = expr.eyeBlink;
      for (const idx of target.browIndices) target.influences[idx] = expr.browLift;
      for (const idx of target.smileIndices) target.influences[idx] = expr.smileSubtle;
    }

    // Keep wireframe morph influences strictly synced 1:1 with base mesh
    for (const pair of wirePairs) {
      if (pair.source.morphTargetInfluences && pair.wire.morphTargetInfluences) {
        for (let i = 0; i < pair.source.morphTargetInfluences.length; i++) {
          pair.wire.morphTargetInfluences[i] = pair.source.morphTargetInfluences[i];
        }
      }
    }

    const glassMul = introReveal ? introReveal.glassOpacityMul : 1;
    const wireMul = introReveal ? introReveal.wireOpacityMul : 1;

    accentColor.set(accentHex || '#22d3ee');
    wireMat.color.lerp(accentColor, 0.08);
    wireMat.opacity =
      ((lodTier === 'micro_topology' ? 0.56 : lodTier === 'inspection' ? 0.38 : 0.26) +
        expr.energyIntensity * 0.14) *
      wireMul;
    glassMat.opacity = (isSoftwareGl ? 0.65 : 0.9) * glassMul;
    glassMat.emissiveIntensity = (0.35 + expr.energyIntensity * 0.42) * glassMul;
  };

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
    }
    disposables.forEach((d) => d.dispose());
  };

  return {
    group: root,
    isCustomGlb: true,
    update,
    dispose,
  };
}
