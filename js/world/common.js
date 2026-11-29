// Shared world scaffolding: scene, sky dome, fog, dust, reflections (PMREM env map).
import * as THREE from 'three';
import { skyMaterial, dustMaterial } from '../engine/shaders.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export function baseWorld(ctx, { name, palette, fog = 0x0b0720, fogDensity = 0.0055, dust = { color: 0x9fdcff, count: 1200 } } = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(fog, fogDensity);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial(ctx.time, palette));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  const w = { name, scene, sky, colliders: [], bounds: [], interactables: [], spawns: {}, updaters: [], palette };
  const n = Math.round(dust.count * ctx.quality.particles);
  let dustMat = null;
  if (n > 0) {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
    dustMat = dustMaterial(ctx.time, { color: dust.color, size: dust.size ?? 60, box: dust.box ?? new THREE.Vector3(70, 24, 70) });
    const pts = new THREE.Points(g, dustMat); pts.frustumCulled = false; scene.add(pts);
  }
  w.update = (t, dt, cam) => {
    sky.position.copy(cam.position);
    if (dustMat) { dustMat.uniforms.uCam.value.copy(cam.position); dustMat.uniforms.uPR.value = ctx.renderer.getPixelRatio(); }
    for (const u of w.updaters) u(t, dt, cam);
  };
  return w;
}

/** Bake an environment map for reflections: the sky plus a ring of colored light panels. */
export function bakeEnvironment(ctx, world, panels = [[0x35e0ff, 6], [0xff4fd8, 5], [0xffb36b, 4], [0x8a7dff, 5]]) {
  const env = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), world.sky.material.clone());
  sky.material.uniforms.uTime = { value: 0 };
  env.add(sky);
  const geo = new THREE.PlaneGeometry(1, 1);
  let i = 0;
  for (let k = 0; k < 14; k++) {
    const [c, s] = panels[k % panels.length];
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(s * 0.3), side: THREE.DoubleSide }));
    const a = (k / 14) * Math.PI * 2 + (i++ * 0.37);
    m.position.set(Math.cos(a) * 30, -2 + (k % 3) * 6, Math.sin(a) * 30); m.lookAt(0, m.position.y, 0);
    m.scale.set(3 + (k % 4) * 2, 8 + (k % 3) * 6, 1); env.add(m);
  }
  const top = new THREE.Mesh(new THREE.CircleGeometry(12, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6a7cff).multiplyScalar(0.6) }));
  top.position.y = 40; top.rotation.x = Math.PI / 2; env.add(top);
  const rt = ctx.pmrem.fromScene(env, 0.02, 0.1, 200);
  world.scene.environment = rt.texture;
  world.scene.environmentIntensity = 0.8;
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
}

export const NEON = 0.5;   // global brightness for neon/emissive trim (lower = subtler)
export function emissive(color, intensity = 3, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity * NEON, roughness: 0.4, metalness: 0, ...extra });
}

export function addFloorGlow(scene, tex, x, z, size, color, opacity = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
    map: tex, color, transparent: true, opacity: opacity * 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: true }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); scene.add(m); return m;
}

/** Use a real HDRI photo for reflections (loads in the background; procedural env is the fallback). */
export function useHDRI(ctx, world, url, { intensity = 0.5, rotation = 0 } = {}) {
  new RGBELoader().load(url, (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const rt = ctx.pmrem.fromEquirectangular(tex);
    world.scene.environment = rt.texture;
    world.scene.environmentIntensity = intensity;
    world.scene.environmentRotation.y = rotation;
    tex.dispose();
  });
}
