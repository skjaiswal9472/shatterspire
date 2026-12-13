import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { getEffectivePostSettings } from "@/game/config/graphics";
import type { ArenaBiome, GraphicsPreferences } from "@/game/types";

const BIOME_GRADE_TINTS: Record<ArenaBiome, [number, number, number]> = {
  sunspire: [1.04, 1.0, 0.96],
  frostlight: [0.92, 1.0, 1.08],
  obsidian: [1.08, 0.94, 0.92],
  stormwatch: [0.96, 0.95, 1.08],
  twilight: [1.04, 0.92, 1.08],
};

const AtmosphereGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uVignette: { value: 0.26 },
    uGrain: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uTint;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb * uTint;
      float dist = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.32, 0.95, dist) * uVignette;
      col *= (1.0 - vig);
      if (uGrain > 0.001) {
        float n = (hash(vUv * 512.0 + vec2(uTime * 17.0, uTime * 31.0)) - 0.5) * uGrain;
        col += vec3(n);
      }
      gl_FragColor = vec4(max(col, 0.0), texel.a);
    }
  `,
};

export class PostProcessPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly gradePass: ShaderPass;
  private readonly outputPass: OutputPass;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.4, 0.82);
    this.gradePass = new ShaderPass(AtmosphereGradeShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.outputPass);
  }

  public setBiome(biome: ArenaBiome): void {
    const [r, g, b] = BIOME_GRADE_TINTS[biome];
    (this.gradePass.uniforms.uTint.value as THREE.Vector3).set(r, g, b);
  }

  public setSize(width: number, height: number, pixelRatio: number): void {
    const safePr = Math.min(1.5, Math.max(0.5, pixelRatio));
    this.composer.setPixelRatio(safePr);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  public render(timeSec: number, prefs: GraphicsPreferences, reducedMotion: boolean): void {
    const effective = getEffectivePostSettings(prefs, reducedMotion);
    if (!effective.useComposer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.bloomPass.enabled = effective.bloomStrength > 0.01;
    this.bloomPass.strength = effective.bloomStrength;
    this.bloomPass.radius = effective.bloomRadius;
    this.bloomPass.threshold = effective.bloomThreshold;

    this.gradePass.uniforms.uVignette.value = effective.vignetteStrength;
    this.gradePass.uniforms.uGrain.value = effective.filmGrainStrength;
    this.gradePass.uniforms.uTime.value = timeSec % 1000;

    this.composer.render();
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.gradePass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
