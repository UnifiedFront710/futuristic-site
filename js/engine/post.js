// Post-processing: HDR bloom, ACES tone mapping, SMAA, plus a cinematic pass
// (chromatic aberration, vignette, film grain, subtle color grade).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

const CinematicShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAberr: { value: 0.0018 }, uGrain: { value: 0.045 }, uVig: { value: 0.32 }, uFade: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uAberr, uGrain, uVig, uFade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 off = c * uAberr * (1.0 + r2 * 6.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      // grade: lift shadows toward teal, warm the highlights a touch
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.92, 1.0, 1.08) + vec3(0.0, 0.006, 0.012), smoothstep(0.5, 0.0, l));
      col = mix(col, col * vec3(1.04, 1.0, 0.96), smoothstep(0.5, 1.0, l));
      col *= 1.0 - uVig * smoothstep(0.08, 0.6, r2 * 1.6);
      col += (h(vUv * 900.0 + fract(uTime * 7.0)) - 0.5) * uGrain;
      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, quality) {
  const composer = new EffectComposer(renderer);
  const render = new RenderPass(scene, camera);
  const size = renderer.getSize(new THREE.Vector2());
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.4, 0.35, 1.05);
  const output = new OutputPass();
  const cine = new ShaderPass(CinematicShader);
  composer.addPass(render); composer.addPass(bloom); composer.addPass(output);
  let smaa = null;
  if (quality.smaa) { smaa = new SMAAPass(size.x * renderer.getPixelRatio(), size.y * renderer.getPixelRatio()); composer.addPass(smaa); }
  composer.addPass(cine);
  return {
    composer, bloom, cine,
    setScene(s) { render.scene = s; },
    setSize(w, h) { composer.setSize(w, h); },
    render(t) { cine.uniforms.uTime.value = t; composer.render(); },
  };
}
