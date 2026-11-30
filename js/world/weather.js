// After-the-rain atmosphere: a truly reflective wet road and low drifting ground fog.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { NOISE } from '../engine/shaders.js';

/**
 * Planar mirror over the road, blended by wetness: a thin water film everywhere (reflects mostly
 * at grazing angles, like real wet asphalt) and deep puddles that mirror the city, with the asphalt's
 * bumps breaking up the reflection and raindrop ripples in the puddles. High/Ultra quality only.
 */
export function addWetRoad(ctx, scene, { width, length, x = 0, z, normalMap }) {
  const pr = ctx.renderer.getPixelRatio();
  const mirror = new Reflector(new THREE.PlaneGeometry(width, length), {
    textureWidth: Math.round(innerWidth * pr * 0.5), textureHeight: Math.round(innerHeight * pr * 0.5), clipBias: 0.003, multisample: 0,
    shader: {
      name: 'WetRoad',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uNormal: { value: normalMap }, uTime: ctx.time, uStrength: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, uNormal; uniform float uTime, uStrength; varying vec4 vUv; varying vec3 vW;
        ${NOISE}
        void main(){
          vec2 bump = texture2D(uNormal, vW.xz / 3.0).xy * 2.0 - 1.0;           // asphalt texture breaks up the image
          float puddle = smoothstep(0.5, 0.6, fbm(vec3(vW.xz * 0.11, 3.7)));      // where water has pooled
          float wet = max(0.22, puddle);
          // raindrops: expanding rings in the puddles
          vec2 g = vW.xz * 1.3; vec2 id = floor(g); vec2 f = fract(g) - 0.5; float h = hash12(id);
          float t = fract(uTime * 0.55 + h * 7.0); float ring = smoothstep(0.045, 0.0, abs(length(f) - t * 0.45)) * (1.0 - t) * step(0.55, h) * puddle;
          vec2 distort = bump * mix(0.045, 0.006, puddle) + ring * 0.02;
          vec4 uv = vUv; uv.xy += distort * uv.w;
          vec3 refl = texture2DProj(tDiffuse, uv).rgb;
          vec3 V = normalize(cameraPosition - vW);
          float fres = 0.04 + 0.96 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
          float a = clamp(wet * mix(0.28, 1.0, fres) * mix(0.55, 1.0, puddle), 0.0, 1.0) * uStrength;
          gl_FragColor = vec4(refl * mix(0.75, 1.0, puddle), a);
        }`,
    },
  });
  mirror.material.transparent = true; mirror.material.depthWrite = false;
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(x, 0.03, z); mirror.renderOrder = 2;
  scene.add(mirror);
  return mirror;
}

/** Low mist that drifts along the street, thicker near the ground and fading as you walk into it. */
export function addGroundFog(ctx, scene, { width, length, x = 0, z, color = 0x6c6476, layers = 4, density = 0.13 }) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: ctx.time, uColor: { value: new THREE.Color(color) }, uDensity: { value: density } },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uDensity; uniform vec3 uColor; varying vec3 vW;
      ${NOISE}
      void main(){
        float n = fbm(vec3(vW.xz * 0.045 + vec2(uTime * 0.012, uTime * 0.006), vW.y * 0.6 + uTime * 0.02));
        float wisps = smoothstep(0.38, 0.75, n);
        float d = distance(cameraPosition, vW);
        float near = smoothstep(1.5, 14.0, d);             // fades as you walk into it so it never looks like a flat sheet
        float far = 1.0 - smoothstep(120.0, 260.0, d);
        float heightFade = 1.0 - smoothstep(0.0, 2.6, vW.y);
        gl_FragColor = vec4(uColor, wisps * near * far * heightFade * uDensity);
      }`,
  });
  const geo = new THREE.PlaneGeometry(width, length);
  for (let i = 0; i < layers; i++) {
    const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.25 + i * 0.55, z); m.renderOrder = 3; scene.add(m);
  }
}
