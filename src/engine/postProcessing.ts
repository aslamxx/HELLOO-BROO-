import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Cinema 180-degree shutter camera-velocity motion blur + atmospheric cohesion ShaderPass.
 * Smoothly blends directional orbit/pan blur with subtle radial dolly blur whenever the
 * camera moves, and applies a delicate optical vignette & shadow cohesion so EON,
 * bloomed neural particles, volumetric energy streams, and the nebula backdrop read as
 * one seamless photograph.
 */
const CameraMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uZoomVel: { value: 0 },
    uIntensity: { value: 1.0 },
    uMotionBlurOn: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D tDiffuse;
    uniform vec2 uVelocity;
    uniform float uZoomVel;
    uniform float uIntensity;
    uniform float uMotionBlurOn;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float radialDist = length(centered);
      vec2 radialDir = centered * uZoomVel;

      // Preserve crisp focal clarity at screen center slightly more than peripheral sweep
      float edgeBoost = mix(0.62, 1.25, clamp(radialDist * 1.65, 0.0, 1.0));
      vec2 blurVec = (uVelocity * edgeBoost + radialDir) * uIntensity * uMotionBlurOn;

      float mag = length(blurVec);
      vec4 baseCol;
      if (mag < 0.00045) {
        baseCol = texture2D(tDiffuse, vUv);
      } else {
        if (mag > 0.032) {
          blurVec = blurVec * (0.032 / mag);
        }

        // 9-tap centered Gaussian-weighted directional cinema motion blur
        vec4 accum = vec4(0.0);
        float wSum = 0.0;

        for (int i = -4; i <= 4; i++) {
          float fi = float(i) / 4.0;
          float w = exp(-fi * fi * 2.2);
          vec2 sampleUv = clamp(vUv + blurVec * fi, vec2(0.001), vec2(0.999));
          accum += texture2D(tDiffuse, sampleUv) * w;
          wSum += w;
        }
        baseCol = accum / wSum;
      }

      // Subtle optical lens cohesion: delicate peripheral vignette + shadow atmosphere tint
      float vig = 1.0 - smoothstep(0.46, 0.96, radialDist) * 0.24;
      vec3 col = baseCol.rgb * vig;
      // Gentle cosmic deep-indigo shadow lift so dark silhouettes fuse smoothly with the nebula
      col = mix(col, max(col, vec3(0.012, 0.018, 0.036)), 0.22);

      gl_FragColor = vec4(col, baseCol.a);
    }
  `,
};

export class SelectiveBloomPipeline {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private composer: EffectComposer | null = null;
  private renderTarget: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private bloomEnabled: boolean;
  private motionBlurEnabled: boolean;
  private isSoftwareGl: boolean;
  private baseBloomStrength = 0.32;
  private smoothedEnergy = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    isSoftwareGl: boolean,
    initialBloomEnabled: boolean,
    initialMotionBlurEnabled = true,
    disableComposer = false
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl || disableComposer;
    this.bloomEnabled = !this.isSoftwareGl && initialBloomEnabled;
    this.motionBlurEnabled = !this.isSoftwareGl && initialMotionBlurEnabled;

    if (!this.isSoftwareGl) {
      try {
        const w = Math.max(1, width);
        const h = Math.max(1, height);
        const pr = renderer.getPixelRatio();
        const gl = renderer.getContext();
        const isWebGL2 = renderer.capabilities.isWebGL2;
        const supportsHalfFloatRT =
          isWebGL2
            ? Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
            : Boolean(gl.getExtension('EXT_color_buffer_half_float') && gl.getExtension('OES_texture_half_float'));

        // HDR HalfFloat render target when supported; falls back cleanly to UnsignedByteType on restricted GPUs
        const rt = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(w * pr)),
          Math.max(1, Math.floor(h * pr)),
          {
            type: supportsHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
            samples: isWebGL2 ? 2 : 0,
          }
        );
        this.renderTarget = rt;

        const composer = new EffectComposer(renderer, rt);
        composer.setPixelRatio(pr);
        composer.setSize(w, h);

        const renderPass = new RenderPass(scene, camera);

        const bloomPass = new UnrealBloomPass(
          new THREE.Vector2(w, h),
          this.baseBloomStrength, // refined optical glow that keeps VEXARIA's face and textures razor-sharp
          0.46, // tighter halo so bloom never fogs over the avatar's face
          0.98 // strict HDR threshold: only emissive > 1.0 energy, orbs & particles bloom
        );
        bloomPass.enabled = this.bloomEnabled;

        const motionBlurPass = new ShaderPass(CameraMotionBlurShader);
        motionBlurPass.uniforms.uMotionBlurOn.value = this.motionBlurEnabled ? 1.0 : 0.0;

        const outputPass = new OutputPass();

        composer.addPass(renderPass);
        composer.addPass(bloomPass);
        composer.addPass(motionBlurPass);
        composer.addPass(outputPass);

        this.composer = composer;
        this.bloomPass = bloomPass;
        this.motionBlurPass = motionBlurPass;
      } catch {
        // Safely fall back to direct WebGLRenderer rendering if post-processing FBO setup fails
        this.dispose();
        this.isSoftwareGl = true;
        this.bloomEnabled = false;
        this.motionBlurEnabled = false;
      }
    }
  }

  setEnabled(enabled: boolean) {
    this.bloomEnabled = !this.isSoftwareGl && enabled && this.composer !== null;
    if (this.bloomPass) {
      this.bloomPass.enabled = this.bloomEnabled;
    }
  }

  setMotionBlurEnabled(enabled: boolean) {
    this.motionBlurEnabled = !this.isSoftwareGl && enabled && this.composer !== null;
    if (this.motionBlurPass) {
      this.motionBlurPass.uniforms.uMotionBlurOn.value = this.motionBlurEnabled ? 1.0 : 0.0;
      if (!this.motionBlurEnabled) {
        (this.motionBlurPass.uniforms.uVelocity.value as THREE.Vector2).set(0, 0);
        this.motionBlurPass.uniforms.uZoomVel.value = 0;
      }
    }
  }

  setBloomEnergy(audioEnergy: number, dt = 0.016) {
    if (!this.bloomPass || !this.bloomEnabled) return;
    const target = THREE.MathUtils.clamp(audioEnergy, 0, 1);
    this.smoothedEnergy += (target - this.smoothedEnergy) * Math.min(1, dt * 6);
    this.bloomPass.strength = this.baseBloomStrength + this.smoothedEnergy * 0.14;
    this.bloomPass.radius = 0.46 + this.smoothedEnergy * 0.08;
  }

  setMotionBlurVelocity(vx: number, vy: number, zoomVel: number, intensity = 1.0) {
    if (!this.motionBlurPass || !this.motionBlurEnabled) return;
    (this.motionBlurPass.uniforms.uVelocity.value as THREE.Vector2).set(vx, vy);
    this.motionBlurPass.uniforms.uZoomVel.value = zoomVel;
    this.motionBlurPass.uniforms.uIntensity.value = intensity;
  }

  setSize(width: number, height: number) {
    if (this.composer && this.bloomPass) {
      const w = Math.max(1, width);
      const h = Math.max(1, height);
      this.composer.setSize(w, h);
      this.bloomPass.resolution.set(w, h);
      this.bloomPass.setSize(w, h);
    }
  }

  render() {
    if ((this.bloomEnabled || this.motionBlurEnabled) && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.motionBlurPass) {
      this.motionBlurPass.dispose();
      this.motionBlurPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.renderTarget) {
      this.renderTarget.dispose();
      this.renderTarget = null;
    }
  }
}
