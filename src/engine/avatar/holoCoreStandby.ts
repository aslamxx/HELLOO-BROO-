import * as THREE from 'three';
import type { AudioSpectrumFrame, CameraLodTier } from '../../types/eon';
import type { AvatarExpressionOutput } from './avatarVoiceDriver';
import type { AvatarGazeInput, AvatarIntroReveal, EonAvatarHandle } from './avatarTypes';

const PLINTH_SURFACE_Y = 0.168;

function createAuraGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const half = size * 0.5;
    const cutoff = 0.86;
    for (let y = 0; y < size; y++) {
      const dy = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - half) / half;
        const r = Math.hypot(dx, dy);
        const idx = (y * size + x) * 4;
        if (r >= cutoff) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 0;
        } else {
          const u = r / cutoff;
          const gauss = Math.exp(-u * u * 3.8);
          const windowC2 = (1 - u * u) * (1 - u * u);
          const alpha = Math.max(0, Math.min(1, gauss * windowC2 * 0.48));
          // Blend smoothly from amethyst (#A855F7) at core to soft cyan (#38BDF8) at rim
          const mixCyan = Math.min(1, u * 1.15);
          const cr = 168 * (1 - mixCyan) + 56 * mixCyan;
          const cg = 85 * (1 - mixCyan) + 189 * mixCyan;
          const cb = 247 * (1 - mixCyan) + 248 * mixCyan;
          const rgbFade = alpha <= 0.002 ? 0 : Math.min(1, Math.pow(alpha / 0.48, 0.35));
          data[idx] = Math.round(cr * rgbFade);
          data[idx + 1] = Math.round(cg * rgbFade);
          data[idx + 2] = Math.round(cb * rgbFade);
          data[idx + 3] = alpha <= 0.002 ? 0 : Math.round(alpha * 255);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.premultiplyAlpha = false;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 122);
    grad.addColorStop(0.0, 'rgba(4, 4, 8, 0.85)');
    grad.addColorStop(0.5, 'rgba(8, 6, 16, 0.45)');
    grad.addColorStop(0.82, 'rgba(168, 85, 247, 0.12)');
    grad.addColorStop(1.0, 'rgba(8, 8, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Applies a subtle silhouette-only violet Fresnel rim glow to MeshPhysicalMaterial
 * so the stylized holographic bust catches refined amethyst rim light against obsidian.
 */
function attachVioletFresnelRim(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: { uRimColor: { value: THREE.Color }; uRimStrength: { value: number } },
  isSoftwareGl: boolean
): void {
  if (isSoftwareGl) return;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAeonWorldPos;
        varying vec3 vAeonWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 aeonWp = modelMatrix * vec4(transformed, 1.0);
        vAeonWorldPos = aeonWp.xyz;
        vAeonWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        varying vec3 vAeonWorldPos;
        varying vec3 vAeonWorldNormal;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 aeonV = normalize(cameraPosition - vAeonWorldPos);
        float aeonNdotV = clamp(dot(normalize(vAeonWorldNormal), aeonV), 0.0, 1.0);
        float aeonFresnel = pow(1.0 - aeonNdotV, 3.0);
        gl_FragColor.rgb += uRimColor * aeonFresnel * uRimStrength;
        #include <dithering_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'aeon-holographic-bust-fresnel-v1';
}

/**
 * Stylized Multi-Part Sculpted Holographic Character Bust Placeholder.
 * Replaces the legacy center octahedron/diamond with a refined alabaster-and-amethyst
 * character stage seated cleanly inside the central spotlight beam above the Earth ring.
 * Features gentle idle breathing, randomized 160ms single/double eye blinking,
 * damped pointer/touch Neck+Head gaze tracking, and live voice mouth/scale reactivity.
 */
export function createHoloCoreStandby(isSoftwareGl: boolean): EonAvatarHandle {
  const root = new THREE.Group();
  root.name = 'AeonHolographicBustStage';

  const bustPivot = new THREE.Group();
  bustPivot.position.set(0, PLINTH_SURFACE_Y, 0);
  root.add(bustPivot);

  const disposables: Array<{ dispose: () => void }> = [];

  // Shared Fresnel rim shader uniforms
  const rimUniforms = {
    uRimColor: { value: new THREE.Color(0xa855f7) },
    uRimStrength: { value: 0.72 },
  };

  // --- 1. GROUNDED PEDESTAL BASE & SPOTLIGHT BEAM ---
  const plinthGeo = new THREE.CylinderGeometry(1.14, 1.36, 0.168, isSoftwareGl ? 32 : 56);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0b0b12,
    metalness: 0.82,
    roughness: 0.24,
    emissive: 0x160c28,
    emissiveIntensity: 0.28,
  });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.set(0, 0.084, 0);
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);
  disposables.push(plinthGeo, plinthMat);

  const contactTex = createContactShadowTexture();
  const contactGeo = new THREE.CircleGeometry(1.02, isSoftwareGl ? 24 : 44);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, PLINTH_SURFACE_Y + 0.004, 0);
  root.add(contactShadow);
  disposables.push(contactTex, contactGeo, contactMat);

  // Dual subtle luminous plinth rings
  const innerRingGeo = new THREE.TorusGeometry(1.04, 0.012, 10, isSoftwareGl ? 44 : 84);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = PLINTH_SURFACE_Y + 0.01;
  root.add(innerRing);

  const outerRingGeo = new THREE.TorusGeometry(1.28, 0.01, 10, isSoftwareGl ? 48 : 96);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = PLINTH_SURFACE_Y + 0.008;
  root.add(outerRing);
  disposables.push(innerRingGeo, innerRingMat, outerRingGeo, outerRingMat);

  // Soft volumetric spotlight cone framing the character bust
  const beamGeo = new THREE.CylinderGeometry(0.42, 1.05, 3.85, isSoftwareGl ? 24 : 42, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = 1.92;
  bustPivot.add(beamMesh);
  disposables.push(beamGeo, beamMat);

  // --- 2. COMPOSITE MULTI-PART SCULPTED HOLOGRAPHIC CHARACTER BUST ---
  // Materials with clear roughness/metalness contrast (translucent alabaster vs brushed obsidian collar vs violet optics)
  const alabasterHoloMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe6e4f2),
    emissive: new THREE.Color(0x2e1748),
    emissiveIntensity: 0.34,
    metalness: 0.14,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.9,
  });
  attachVioletFresnelRim(alabasterHoloMat, rimUniforms, isSoftwareGl);

  const obsidianArmorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x161622),
    emissive: new THREE.Color(0x1c1030),
    emissiveIntensity: 0.28,
    metalness: 0.78,
    roughness: 0.52,
    clearcoat: 0.4,
  });

  const trimVioletMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe9d5ff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mouthGlowMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  disposables.push(alabasterHoloMat, obsidianArmorMat, trimVioletMat, eyeGlowMat, mouthGlowMat);

  // Character Rig Hierarchy: characterRoot -> torsoGroup -> neckGroup -> headGroup
  const characterRoot = new THREE.Group();
  characterRoot.position.set(0, 0.0, 0);
  bustPivot.add(characterRoot);

  // Sculpted Pedestal Bust Base Column (connects bust cleanly to plinth, zero floating)
  const standProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.62, 0.0),
    new THREE.Vector2(0.56, 0.12),
    new THREE.Vector2(0.32, 0.38),
    new THREE.Vector2(0.26, 0.92),
    new THREE.Vector2(0.46, 1.38),
    new THREE.Vector2(0.52, 1.62),
  ];
  const standGeo = new THREE.LatheGeometry(standProfile, isSoftwareGl ? 28 : 48);
  const standMesh = new THREE.Mesh(standGeo, obsidianArmorMat);
  standMesh.castShadow = !isSoftwareGl;
  standMesh.receiveShadow = true;
  characterRoot.add(standMesh);
  disposables.push(standGeo);

  // Upper Torso & Sculpted Shoulders
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.56, 0);
  characterRoot.add(torsoGroup);

  const chestProfile = [
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.62, 0.24),
    new THREE.Vector2(0.76, 0.56),
    new THREE.Vector2(0.72, 0.82),
    new THREE.Vector2(0.44, 0.98),
    new THREE.Vector2(0.24, 1.06),
  ];
  const chestGeo = new THREE.LatheGeometry(chestProfile, isSoftwareGl ? 28 : 48);
  chestGeo.scale(1.16, 1.0, 0.64); // Natural human anatomical shoulder width vs chest depth
  const chestMesh = new THREE.Mesh(chestGeo, alabasterHoloMat);
  chestMesh.castShadow = !isSoftwareGl;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);
  disposables.push(chestGeo);

  // Sculpted Architectural Mantle / Shoulder Mantle Collar
  const shoulderCollarGeo = new THREE.TorusGeometry(0.56, 0.052, 14, isSoftwareGl ? 32 : 56);
  shoulderCollarGeo.scale(1.36, 0.78, 1.0);
  const shoulderCollar = new THREE.Mesh(shoulderCollarGeo, obsidianArmorMat);
  shoulderCollar.rotation.x = Math.PI / 2 + 0.14;
  shoulderCollar.position.set(0, 0.88, 0.02);
  torsoGroup.add(shoulderCollar);

  // Luminous Collarbone Trim Ring (voice-reactive accent)
  const collarTrimGeo = new THREE.TorusGeometry(0.32, 0.011, 10, isSoftwareGl ? 32 : 56);
  const collarTrim = new THREE.Mesh(collarTrimGeo, trimVioletMat);
  collarTrim.rotation.x = Math.PI / 2 + 0.12;
  collarTrim.position.set(0, 1.02, 0.04);
  torsoGroup.add(collarTrim);
  disposables.push(shoulderCollarGeo, collarTrimGeo);

  // Neck Pivot (receives 35% of damped pointer/touch gaze tracking)
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.04, 0.01);
  torsoGroup.add(neckGroup);

  const neckProfile = [
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.19, 0.16),
    new THREE.Vector2(0.18, 0.34),
    new THREE.Vector2(0.21, 0.44),
  ];
  const neckGeo = new THREE.LatheGeometry(neckProfile, isSoftwareGl ? 20 : 36);
  const neckMesh = new THREE.Mesh(neckGeo, alabasterHoloMat);
  neckMesh.castShadow = !isSoftwareGl;
  neckGroup.add(neckMesh);
  disposables.push(neckGeo);

  // Head Pivot (receives 65% of damped pointer/touch gaze tracking + attentive speaking nod)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.42, 0.02);
  neckGroup.add(headGroup);

  // Sculpted Humanoid Cranium & Jawline Profile via LatheGeometry
  const headProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.13, 0.03),
    new THREE.Vector2(0.23, 0.14),
    new THREE.Vector2(0.3, 0.32),
    new THREE.Vector2(0.34, 0.54),
    new THREE.Vector2(0.33, 0.74),
    new THREE.Vector2(0.25, 0.88),
    new THREE.Vector2(0.12, 0.95),
    new THREE.Vector2(0.0, 0.97),
  ];
  const headGeo = new THREE.LatheGeometry(headProfile, isSoftwareGl ? 28 : 48);
  headGeo.scale(0.92, 1.0, 1.06); // Sculpted front-to-back cranial depth
  const headMesh = new THREE.Mesh(headGeo, alabasterHoloMat);
  headMesh.castShadow = !isSoftwareGl;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);
  disposables.push(headGeo);

  // Sleek Obsidian Sculpted Crown / Hair Crest Silhouette
  const crownGeo = new THREE.SphereGeometry(0.355, isSoftwareGl ? 24 : 40, isSoftwareGl ? 18 : 28, 0, Math.PI * 2, 0, Math.PI * 0.56);
  crownGeo.scale(0.93, 1.04, 1.08);
  const crownMesh = new THREE.Mesh(crownGeo, obsidianArmorMat);
  crownMesh.position.set(0, 0.56, -0.02);
  crownMesh.rotation.x = -0.18;
  headGroup.add(crownMesh);
  disposables.push(crownGeo);

  // Subtle Sculpted Nose Bridge Ridge
  const noseGeo = new THREE.ConeGeometry(0.036, 0.15, 6);
  const noseMesh = new THREE.Mesh(noseGeo, alabasterHoloMat);
  noseMesh.position.set(0, 0.42, 0.335);
  noseMesh.rotation.x = 0.22;
  headGroup.add(noseMesh);
  disposables.push(noseGeo);

  // Luminous Holographic Eyes (driven by 160ms randomized single/double eye-blink curve!)
  const eyeGeo = new THREE.CapsuleGeometry(0.022, 0.052, 6, 12);
  eyeGeo.rotateZ(Math.PI / 2);

  const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
  leftEye.position.set(-0.115, 0.495, 0.298);
  leftEye.rotation.y = -0.22;
  const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
  rightEye.position.set(0.115, 0.495, 0.298);
  rightEye.rotation.y = 0.22;
  headGroup.add(leftEye, rightEye);
  disposables.push(eyeGeo);

  // Subtle Sculpted Mouth Aperture (scales smoothly with real-time voice lip-sync amplitude)
  const mouthGeo = new THREE.CapsuleGeometry(0.012, 0.095, 6, 12);
  mouthGeo.rotateZ(Math.PI / 2);
  const mouthMesh = new THREE.Mesh(mouthGeo, mouthGlowMat);
  mouthMesh.position.set(0, 0.24, 0.305);
  headGroup.add(mouthMesh);
  disposables.push(mouthGeo);

  // Delicate Amethyst Halo Crest Ring behind head
  const haloGeo = new THREE.TorusGeometry(0.56, 0.007, 10, isSoftwareGl ? 40 : 72);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const headHalo = new THREE.Mesh(haloGeo, haloMat);
  headHalo.position.set(0, 0.56, -0.18);
  headGroup.add(headHalo);
  disposables.push(haloGeo, haloMat);

  // Subtle Amethyst Atmospheric Back Aura Sprite
  const auraTex = createAuraGlowTexture();
  const auraMat = new THREE.SpriteMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.26,
    alphaTest: 0.004,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.position.set(0, 2.55, -0.82);
  auraSprite.scale.set(3.6, 4.0, 1);
  root.add(auraSprite);
  disposables.push(auraTex, auraMat);

  // Invisible hit proxy for direct click-drag rotation
  const hitGeo = new THREE.CylinderGeometry(0.95, 1.05, 3.8, 14);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.position.set(0, 2.15, 0);
  hitProxy.name = 'AeonBustHitProxy';
  root.add(hitProxy);
  disposables.push(hitGeo, hitMat);

  // Neural anchor nodes
  const anchorPositions: Array<[number, number, number]> = [
    [0, 3.55, 0],
    [0, 2.6, 0],
    [-0.78, 2.55, 0.1],
    [0.78, 2.55, 0.1],
    [0, 1.9, -0.18],
  ];
  const neuralAnchors = anchorPositions.map(([x, y, z]) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    bustPivot.add(o);
    return o;
  });

  // Match stage framing bounds above the Earth pedestal
  const restWorldBounds = new THREE.Box3(
    new THREE.Vector3(-1.25, PLINTH_SURFACE_Y, -1.25),
    new THREE.Vector3(1.25, PLINTH_SURFACE_Y + 4.18, 1.25)
  );

  let targetManualYaw = 0;
  let currentManualYaw = 0;

  // Runtime Lip-Sync, Eye-Blink & Damped Gaze State (zero GC)
  let smoothedAudio = 0;
  const smoothedLook = { x: 0, y: 0 };
  const blinkState = {
    nextBlinkTime: 2.2,
    blinkProgress: -1,
    isDoubleBlink: false,
  };

  const violetBase = new THREE.Color(0xa855f7);
  const cyanBase = new THREE.Color(0x38bdf8);
  const accentScratch = new THREE.Color(0xa855f7);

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
    const revealMul = introReveal ? Math.max(0.78, Math.min(1, introReveal.glassOpacityMul)) : 1;
    const scaleEase = introReveal?.scaleEase ?? 1;

    currentManualYaw = THREE.MathUtils.damp(currentManualYaw, targetManualYaw, 10, safeDt);
    bustPivot.rotation.y = currentManualYaw;

    // --- A. SMOOTH VOICE LIP-SYNC & SCALE REACTIVITY ---
    const rawVoice = Math.max(expr.speechEnergy, spectrum.agent, spectrum.mic * 0.6);
    const isSpeaking = syncMouthToVoice && (rawVoice > 0.025 || expr.jawOpen > 0.03);
    const targetLevel = isSpeaking ? THREE.MathUtils.clamp(rawVoice * 1.35, 0, 1) : 0;
    const lerpSpeed = targetLevel > smoothedAudio ? 22 : 12;
    smoothedAudio = THREE.MathUtils.lerp(
      smoothedAudio,
      targetLevel,
      1 - Math.exp(-lerpSpeed * safeDt)
    );

    const syllableWave = isSpeaking
      ? 0.75 + 0.25 * Math.sin(elapsed * 19.0) * Math.cos(elapsed * 11.3)
      : 0;
    const mouthValue = smoothedAudio * syllableWave;

    // Mouth aperture gently opens vertically and illuminates during speech
    mouthMesh.scale.set(1 + mouthValue * 0.28, 0.55 + mouthValue * 2.85, 1);
    mouthGlowMat.opacity = (0.18 + mouthValue * 0.78) * revealMul;

    // --- B. NATURAL RANDOM EYE BLINKING (160ms, 2.4-5.8s, 22% double-blink) ---
    let blinkWeight = 0;
    if (blinkState.blinkProgress < 0 && elapsed >= blinkState.nextBlinkTime) {
      blinkState.blinkProgress = 0;
      blinkState.isDoubleBlink = Math.random() < 0.22;
    }
    if (blinkState.blinkProgress >= 0) {
      const blinkDuration = 0.16;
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
        blinkState.nextBlinkTime = elapsed + 2.4 + Math.random() * 3.4;
      }
    }
    const eyeOpenY = THREE.MathUtils.clamp(1 - blinkWeight * 0.92, 0.08, 1);
    leftEye.scale.set(1, eyeOpenY, 1);
    rightEye.scale.set(1, eyeOpenY, 1);
    eyeGlowMat.opacity = (0.94 - blinkWeight * 0.42 + mouthValue * 0.08) * revealMul;

    // --- C. DAMPED POINTER / TOUCH HEAD & NECK TRACKING ---
    const rawX = gaze?.active ? gaze.x : 0;
    const rawY = gaze?.active ? gaze.y : 0;
    const gazeDamping = 1 - Math.exp(-4.5 * safeDt);
    smoothedLook.x = THREE.MathUtils.lerp(smoothedLook.x, rawX, gazeDamping);
    smoothedLook.y = THREE.MathUtils.lerp(smoothedLook.y, rawY, gazeDamping);

    const targetYaw = smoothedLook.x * 0.28 * motion;
    const targetPitch = -smoothedLook.y * 0.17 * motion;

    // --- D. ORGANIC IDLE BREATHING + SPLIT NECK/HEAD MOTION ---
    const breathWave = Math.sin(elapsed * 1.6);
    characterRoot.position.y = breathWave * 0.018 * motion;
    characterRoot.rotation.y = Math.sin(elapsed * 0.45) * 0.04 * motion + targetYaw * 0.25;
    characterRoot.scale.setScalar(
      scaleEase * (1 + breathWave * 0.009 * motion + mouthValue * 0.025 * motion)
    );

    torsoGroup.scale.set(
      1 + breathWave * 0.008 * motion,
      1 + breathWave * 0.012 * motion,
      1 + breathWave * 0.014 * motion
    );

    neckGroup.rotation.y = targetYaw * 0.35;
    neckGroup.rotation.x = targetPitch * 0.35;

    headGroup.rotation.y = targetYaw * 0.65;
    headGroup.rotation.x =
      targetPitch * 0.65 + Math.sin(elapsed * 1.2) * 0.02 * motion + mouthValue * 0.045 * motion;
    headGroup.rotation.z =
      Math.cos(elapsed * 0.8) * 0.018 * motion - smoothedLook.x * 0.04 * motion;

    // Subtle rim, halo & pedestal voice glow
    accentScratch.set(accentHex || '#A855F7');
    rimUniforms.uRimColor.value.copy(violetBase).lerp(accentScratch, 0.2);
    rimUniforms.uRimStrength.value = (0.68 + mouthValue * 0.65 + spectrum.mic * 0.35) * revealMul;

    alabasterHoloMat.emissiveIntensity = (0.32 + mouthValue * 0.35) * revealMul;
    trimVioletMat.opacity = (0.58 + mouthValue * 0.38) * revealMul;
    collarTrim.scale.setScalar(1 + mouthValue * 0.06 * motion);
    headHalo.rotation.z += safeDt * (0.16 + mouthValue * 0.45) * motion;
    haloMat.opacity = (0.32 + mouthValue * 0.36) * revealMul;
    beamMat.opacity = (0.045 + mouthValue * 0.04) * revealMul;

    innerRing.rotation.z += safeDt * (0.2 + mouthValue * 0.5) * motion;
    outerRing.rotation.z -= safeDt * (0.15 + mouthValue * 0.35) * motion;
    innerRingMat.color.copy(violetBase);
    outerRingMat.color.copy(cyanBase);
    innerRingMat.opacity = (0.48 + mouthValue * 0.3) * revealMul;
    outerRingMat.opacity = (0.38 + mouthValue * 0.26) * revealMul;

    auraMat.opacity = (0.22 + mouthValue * 0.16) * revealMul;
    const auraScale = 1 + breathWave * 0.04 * motion + mouthValue * 0.1;
    auraSprite.scale.set(3.6 * auraScale, 4.0 * auraScale, 1);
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
      boundMouthMorphCount: 1,
      totalMorphCount: 3,
      hasJawBone: true,
    },
    addManualRotation,
    resetPose,
    getNeuralAnchors,
    getAvatarBounds,
    update,
    dispose,
  };
}
