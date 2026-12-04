import * as THREE from 'three';
import type { AudioSpectrumFrame, CameraLodTier } from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { AvatarIntroReveal, EonAvatarHandle } from './avatarTypes';

const PLINTH_SURFACE_Y = 0.168;

function createAuraGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    grad.addColorStop(0.0, 'rgba(217, 70, 239, 0.55)');
    grad.addColorStop(0.32, 'rgba(168, 85, 247, 0.34)');
    grad.addColorStop(0.68, 'rgba(126, 34, 206, 0.12)');
    grad.addColorStop(1.0, 'rgba(6, 6, 9, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Minimal, non-character Holographic Pedestal Core displayed above the holographic Earth
 * horizon whenever `granado_espada_meriel_3d_model_extract` is not yet placed in `/public/models/`
 * or uploaded locally. Provides pinkish-violet (#A855F7-#D946EF) rim lighting, breathing motion,
 * and live voice-reactive glow with zero legacy character geometry.
 */
export function createHoloCoreStandby(isSoftwareGl: boolean): EonAvatarHandle {
  const root = new THREE.Group();
  root.name = 'EonHoloCoreStandby';

  const corePivot = new THREE.Group();
  corePivot.position.set(0, PLINTH_SURFACE_Y, 0);
  root.add(corePivot);

  const disposables: Array<{ dispose: () => void }> = [];

  // Obsidian pedestal plinth (matches the GLB avatar pedestal flush above Earth horizon)
  const plinthGeo = new THREE.CylinderGeometry(1.16, 1.38, 0.168, isSoftwareGl ? 32 : 56);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0c0b14,
    metalness: 0.78,
    roughness: 0.28,
    emissive: 0x1a0b2e,
    emissiveIntensity: 0.32,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, 0.084, 0);
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);
  disposables.push(plinthGeo, plinthMat);

  // Dual counter-rotating pinkish-violet plinth rings
  const innerRingGeo = new THREE.TorusGeometry(1.06, 0.015, 10, isSoftwareGl ? 44 : 84);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = PLINTH_SURFACE_Y + 0.01;
  root.add(innerRing);

  const outerRingGeo = new THREE.TorusGeometry(1.32, 0.012, 10, isSoftwareGl ? 48 : 96);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = PLINTH_SURFACE_Y + 0.008;
  root.add(outerRing);
  disposables.push(innerRingGeo, innerRingMat, outerRingGeo, outerRingMat);

  // Subtle vertical light beam column rising from plinth
  const beamGeo = new THREE.CylinderGeometry(0.18, 0.78, 3.6, isSoftwareGl ? 20 : 36, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.075,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = 1.82;
  corePivot.add(beamMesh);
  disposables.push(beamGeo, beamMat);

  // Floating cybernetic crystal emitter core at pedestal center (non-character)
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0, 2.25, 0);
  corePivot.add(crystalGroup);

  const coreGeo = new THREE.OctahedronGeometry(0.46, 0);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x160d29,
    emissive: 0xa855f7,
    emissiveIntensity: 0.95,
    metalness: 0.25,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.9,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  crystalGroup.add(coreMesh);

  const wireGeo = new THREE.IcosahedronGeometry(0.66, 1);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  crystalGroup.add(wireMesh);
  disposables.push(coreGeo, coreMat, wireGeo, wireMat);

  // Dual orbital halo rings around the energy emitter
  const halo1Geo = new THREE.TorusGeometry(0.95, 0.011, 10, isSoftwareGl ? 48 : 88);
  const halo1Mat = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo1 = new THREE.Mesh(halo1Geo, halo1Mat);
  halo1.rotation.set(0.48, 0.25, 0.18);
  crystalGroup.add(halo1);

  const halo2Geo = new THREE.TorusGeometry(1.18, 0.009, 10, isSoftwareGl ? 48 : 88);
  const halo2Mat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo2 = new THREE.Mesh(halo2Geo, halo2Mat);
  halo2.rotation.set(-0.52, -0.35, 0.6);
  crystalGroup.add(halo2);
  disposables.push(halo1Geo, halo1Mat, halo2Geo, halo2Mat);

  // Pinkish-violet atmospheric back aura sprite
  const auraTex = createAuraGlowTexture();
  const auraMat = new THREE.SpriteMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.position.set(0, 2.38, -0.75);
  auraSprite.scale.set(3.8, 4.2, 1);
  root.add(auraSprite);
  disposables.push(auraTex, auraMat);

  // Dedicated pinkish-violet rim lights
  const violetRimLight = new THREE.PointLight(0xa855f7, 1.05, 11, 1.7);
  violetRimLight.position.set(-1.7, 3.0, -1.6);
  const magentaRimLight = new THREE.PointLight(0xd946ef, 1.0, 11, 1.7);
  magentaRimLight.position.set(1.7, 2.7, -1.5);
  root.add(violetRimLight, magentaRimLight);

  // Invisible hit proxy for drag-rotation interaction
  const hitGeo = new THREE.CylinderGeometry(1.05, 1.15, 4.2, 14);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.position.set(0, 2.25, 0);
  hitProxy.name = 'EonStandbyHitProxy';
  root.add(hitProxy);
  disposables.push(hitGeo, hitMat);

  // Neural anchor nodes for Synaptic Nebula Network tethering
  const anchorPositions: Array<[number, number, number]> = [
    [0, 3.35, 0],
    [0, 2.25, 0],
    [-0.85, 2.55, 0.2],
    [0.85, 2.55, 0.2],
    [-0.95, 1.65, -0.2],
    [0.95, 1.65, -0.2],
    [0, 1.25, 0.3],
  ];
  const neuralAnchors = anchorPositions.map(([x, y, z]) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    corePivot.add(o);
    return o;
  });

  // Match full-body stage framing bounds above the Earth pedestal
  const restWorldBounds = new THREE.Box3(
    new THREE.Vector3(-1.35, PLINTH_SURFACE_Y, -1.35),
    new THREE.Vector3(1.35, PLINTH_SURFACE_Y + 4.48, 1.35)
  );

  let targetManualYaw = 0;
  let currentManualYaw = 0;

  const violetBase = new THREE.Color(0xa855f7);
  const magentaBase = new THREE.Color(0xd946ef);
  const accentScratch = new THREE.Color(0xd946ef);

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
    introReveal?: AvatarIntroReveal
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const motion = reducedMotion ? 0.18 : 1.0;
    const revealMul = introReveal ? Math.max(0.75, Math.min(1, introReveal.glassOpacityMul)) : 1;
    const scaleEase = introReveal?.scaleEase ?? 1;

    currentManualYaw = THREE.MathUtils.damp(currentManualYaw, targetManualYaw, 10, safeDt);
    corePivot.rotation.y = currentManualYaw;

    const voiceEnergy = Math.min(
      1.35,
      Math.max(expr.speechEnergy, spectrum.agent * 1.35, spectrum.mic * 1.25) +
        expr.syllablePulse * 0.45
    );
    const breathWave = Math.sin((elapsed * Math.PI * 2) / 4.0);

    // Floating crystalline core breathing & voice-reactive rotation
    crystalGroup.position.y = 2.25 + breathWave * 0.08 * motion + voiceEnergy * 0.06 * motion;
    const coreScale = scaleEase * (1 + breathWave * 0.03 * motion + voiceEnergy * 0.14 * motion);
    crystalGroup.scale.setScalar(coreScale);

    coreMesh.rotation.y += safeDt * (0.42 + voiceEnergy * 1.15) * motion;
    coreMesh.rotation.x = Math.sin(elapsed * 0.7) * 0.22 * motion;
    wireMesh.rotation.y -= safeDt * (0.28 + voiceEnergy * 0.8) * motion;
    wireMesh.rotation.z += safeDt * 0.16 * motion;

    halo1.rotation.z += safeDt * (0.55 + voiceEnergy * 1.4) * motion;
    halo2.rotation.z -= safeDt * (0.38 + voiceEnergy * 1.1) * motion;

    innerRing.rotation.z += safeDt * (0.26 + voiceEnergy * 0.65) * motion;
    outerRing.rotation.z -= safeDt * (0.2 + voiceEnergy * 0.48) * motion;
    innerRing.scale.setScalar(1 + voiceEnergy * 0.06 * motion);
    outerRing.scale.setScalar(1 + voiceEnergy * 0.045 * motion);

    accentScratch.set(accentHex || '#D946EF');
    coreMat.emissive.copy(violetBase).lerp(magentaBase, Math.min(1, 0.35 + voiceEnergy * 0.5));
    coreMat.emissiveIntensity = (0.95 + voiceEnergy * 1.35) * revealMul;
    wireMat.opacity = (0.26 + voiceEnergy * 0.32) * revealMul;
    beamMat.opacity = (0.06 + voiceEnergy * 0.08) * revealMul;

    innerRingMat.color.copy(violetBase).lerp(accentScratch, 0.22);
    outerRingMat.color.copy(magentaBase).lerp(accentScratch, 0.22);
    innerRingMat.opacity = (0.52 + voiceEnergy * 0.32) * revealMul;
    outerRingMat.opacity = (0.48 + voiceEnergy * 0.34) * revealMul;

    violetRimLight.intensity = (0.95 + voiceEnergy * 0.95) * revealMul;
    magentaRimLight.intensity = (0.9 + voiceEnergy * 1.05) * revealMul;
    auraMat.opacity = (0.26 + voiceEnergy * 0.18) * revealMul;
    const auraScale = 1 + breathWave * 0.05 * motion + voiceEnergy * 0.12;
    auraSprite.scale.set(3.8 * auraScale, 4.2 * auraScale, 1);
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    group: root,
    hitProxy,
    isCustomGlb: false,
    morphSyncInfo: {
      source: 'procedural',
      boundMouthMorphCount: 0,
      totalMorphCount: 0,
      hasJawBone: false,
    },
    addManualRotation,
    resetPose,
    getNeuralAnchors,
    getAvatarBounds,
    update,
    dispose,
  };
}
