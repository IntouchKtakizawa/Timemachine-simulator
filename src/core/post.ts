/** Render pipeline: HDR scene → bloom → tone map → grade/warp distortion. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Grade, QualitySettings } from './types';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, tint: { value: new THREE.Vector3(1, 1, 1) }, saturation: { value: 1 }, contrast: { value: 1 },
    vignette: { value: 0.3 }, warp: { value: 0 }, flash: { value: 0 }, time: { value: 0 }, filterMode: { value: 0 }, grain: { value: 0.025 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 tint;
    uniform float saturation, contrast, vignette, warp, flash, time, filterMode, grain;
    varying vec2 vUv;
    void main(){
      vec2 c = vUv - 0.5;
      float r = length(c);
      vec2 uv = vUv;
      uv += c * sin(r * 28.0 - time * 14.0) * 0.035 * warp * r;
      uv -= c * warp * r * r * 0.35;
      float ab = 0.0012 * r + warp * 0.03 * r;
      vec3 col = vec3(texture2D(tDiffuse, uv + c * ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - c * ab).b);
      col *= tint;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, saturation);
      col = (col - 0.5) * contrast + 0.5;
      if (filterMode > 0.5 && filterMode < 1.5) col = vec3(l) * vec3(1.12, 0.94, 0.72);          // sepia
      else if (filterMode > 1.5 && filterMode < 2.5) col = vec3(smoothstep(0.05, 0.95, l));       // noir
      else if (filterMode > 2.5) col = mix(col, col * vec3(0.85, 1.0, 1.18), 0.8) * 1.05;         // cool
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, r);
      col += (fract(sin(dot(vUv + fract(time), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * grain;
      col = mix(col, vec3(0.85, 0.95, 1.0), clamp(flash, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Pipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloom: UnrealBloomPass | null = null;
  private grade = new ShaderPass(GradeShader);
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1200);

  constructor(readonly renderer: THREE.WebGLRenderer, public quality: QualitySettings) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: quality.msaa });
    this.composer = new EffectComposer(renderer, target);
    this.renderPass = new RenderPass(new THREE.Scene(), this.camera);
    this.composer.addPass(this.renderPass);
    if (quality.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.35, 0.55, 0.85);
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.grade);
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio, this.quality.pixelRatio);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.far = this.quality.viewDistance + 200;
    this.camera.updateProjectionMatrix();
  }

  setGrade(g: Grade): void {
    const u = this.grade.uniforms;
    u['tint']!.value.set(...g.tint);
    u['saturation']!.value = g.saturation;
    u['contrast']!.value = g.contrast;
    u['vignette']!.value = g.vignette;
    if (this.bloom) this.bloom.strength = g.bloom;
  }

  setEffect(name: 'warp' | 'flash' | 'filterMode' | 'time', value: number): void {
    this.grade.uniforms[name]!.value = value;
  }

  render(scene: THREE.Scene): void {
    this.renderPass.scene = scene;
    this.renderer.info.reset();
    this.composer.render();
  }

  dispose(): void {
    this.composer.passes.forEach((p) => p.dispose());
    this.composer.dispose();
  }
}
