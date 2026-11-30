// Custom GLSL materials: sky, holograms, energy doors, flowing light lines,
// floating dust, light beams, and procedural building windows.
import * as THREE from 'three';

export const NOISE = /* glsl */ `
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
`;

export const MOON_DIR = new THREE.Vector3(-0.42, 0.48, -0.77).normalize();

/* ---------------- Sky ---------------- */
export function skyMaterial(time, palette = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTime: time,
      uMoon: { value: MOON_DIR },
      uHorizon: { value: new THREE.Color(palette.horizon ?? 0x3d2a2e) },
      uMid: { value: new THREE.Color(palette.mid ?? 0x101226) },
      uZenith: { value: new THREE.Color(palette.zenith ?? 0x020309) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uMoon, uHorizon, uMid, uZenith;
      varying vec3 vDir;
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.28, 0.95, h));
        col = mix(col, uHorizon * 0.45, smoothstep(0.0, -0.35, h));           // city haze below
        // nebula
        float n = fbm(d * 2.6 + vec3(0.0, 0.0, uTime * 0.004));
        float n2 = fbm(d * 5.5 - vec3(uTime * 0.003));
        vec3 neb = mix(vec3(0.08, 0.22, 0.75), vec3(0.75, 0.1, 0.55), n2) * pow(n, 3.2) * 0.35;   // faint: city skies wash out the galaxy
        col += neb * smoothstep(0.02, 0.45, h);
        // stars (two layers)
        for (int L = 0; L < 2; L++) {
          float sc = L == 0 ? 260.0 : 520.0;
          vec3 sp = d * sc; vec3 c = floor(sp); float s = hash13(c + float(L) * 71.0);
          float st = step(L == 0 ? 0.9988 : 0.9985, s);   // only the brightest stars survive the light pollution
          vec3 o = vec3(hash13(c + 1.3), hash13(c + 2.7), hash13(c + 5.1)) * 0.6 + 0.2;
          float dist = length(fract(sp) - o);
          float tw = 0.55 + 0.45 * sin(uTime * (1.5 + s * 3.0) + s * 90.0);
          col += st * smoothstep(0.22, 0.0, dist) * tw * (L == 0 ? 2.2 : 0.7) * mix(vec3(0.7,0.8,1.0), vec3(1.0,0.85,0.7), hash13(c)) * smoothstep(0.0, 0.18, h);
        }
        // aurora ribbons
        float au = fbm(vec3(d.x * 1.8 + uTime * 0.01, d.z * 1.8, uTime * 0.03));
        float band = smoothstep(0.12, 0.0, abs(h - 0.32 - (au - 0.5) * 0.35));
        col += mix(vec3(0.05, 0.9, 0.6), vec3(0.3, 0.4, 1.0), au) * band * au * 0.0;   // (aurora off: not plausible over a city)
        // moon + halo
        float m = dot(d, uMoon);
        float disc = smoothstep(0.99955, 0.9997, m);
        float craters = 0.82 + 0.18 * fbm(d * 400.0);
        col = mix(col, vec3(1.0, 0.97, 0.92) * 5.0 * craters, disc);
        col += vec3(0.45, 0.55, 1.0) * (pow(max(m, 0.0), 300.0) * 0.9 + pow(max(m, 0.0), 12.0) * 0.06);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/* ---------------- Hologram ---------------- */
export function hologramMaterial(time, { color = 0x35e0ff, map = null, intensity = 2.2, opacity = 1.0, scan = 1.0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: time, uColor: { value: new THREE.Color(color) }, uMap: { value: map }, uUseMap: { value: map ? 1 : 0 },
      uIntensity: { value: intensity * 0.7 }, uOpacity: { value: opacity }, uScan: { value: scan },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uUseMap, uIntensity, uOpacity, uScan; uniform vec3 uColor; uniform sampler2D uMap;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      float h1(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
        float scan = mix(1.0, 0.72 + 0.28 * sin(vW.y * 90.0 - uTime * 8.0), uScan);
        float sweep = smoothstep(0.08, 0.0, abs(fract(vW.y * 0.12 - uTime * 0.25) - 0.5)) * 0.9;
        float flick = 0.93 + 0.07 * h1(floor(uTime * 24.0));
        float glitch = step(0.985, h1(floor(uTime * 6.0) + floor(vUv.y * 30.0))) * 0.012;
        vec3 col; float a;
        if (uUseMap > 0.5) {
          vec4 t = texture2D(uMap, vUv + vec2(glitch + sin(vUv.y * 90.0 + uTime * 3.0) * 0.0008, 0.0));
          col = t.rgb * uColor * uIntensity; a = t.a;
        } else { col = uColor * uIntensity; a = 0.12 + fres * 1.2; }
        a *= scan * flick * uOpacity; col *= (1.0 + sweep);
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }`,
  });
}

/* ---------------- Energy door ---------------- */
export function energyDoorMaterial(time, { color = 0x35e0ff, locked = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) }, uLocked: { value: locked ? 1 : 0 }, uOpen: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLocked, uOpen; uniform vec3 uColor; varying vec2 vUv;
      ${NOISE}
      float hexGrid(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
      void main(){
        vec2 uv = vUv;
        float n = fbm(vec3(uv.x * 3.0, uv.y * 2.0 - uTime * 0.6, uTime * 0.2));
        float edgeX = smoothstep(0.38, 0.5, abs(uv.x - 0.5));
        float edgeY = smoothstep(0.44, 0.5, abs(uv.y - 0.5));
        float hex = smoothstep(0.08, 0.0, hexGrid(uv * vec2(6.0, 9.0)));
        float rise = smoothstep(0.1, 0.0, abs(fract(uv.y - uTime * 0.35) - 0.5) - 0.38);
        float a = 0.04 + n * 0.28 + (edgeX + edgeY) * 0.8 + hex * mix(0.1, 0.4, uLocked) + rise * 0.18;
        vec3 col = mix(uColor, vec3(1.0), n * 0.25) * 0.95;
        if (uLocked > 0.5) { col = mix(col, vec3(1.0, 0.15, 0.3) * 2.0, 0.55); a *= 0.8; }
        a *= (1.0 - uOpen * 0.85);
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }`,
  });
}

/* ---------------- Flowing light strips ---------------- */
export function flowLineMaterial(time, { color = 0x35e0ff, speed = 0.6, density = 18, base = 0.5, intensity = 4.0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) }, uSpeed: { value: speed }, uDensity: { value: density }, uBase: { value: base }, uI: { value: intensity * 0.5 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSpeed, uDensity, uBase, uI; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float p = fract(vUv.y * uDensity + uTime * uSpeed);
        float pulse = smoothstep(0.0, 0.04, p) * smoothstep(0.35, 0.04, p);
        float across = smoothstep(0.5, 0.0, abs(vUv.x - 0.5));
        float v = (uBase + pulse * 3.0) * across;
        gl_FragColor = vec4(uColor * v * uI, clamp(v, 0.0, 1.0));
      }`,
  });
}

/* ---------------- Plaza ring decal ---------------- */
export function ringDecalMaterial(time, { color = 0x35e0ff, color2 = 0xff4fd8 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uC1: { value: new THREE.Color(color) }, uC2: { value: new THREE.Color(color2) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uC1, uC2; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); float a = atan(p.y, p.x);
        float rings = 0.0;
        rings += smoothstep(0.006, 0.0, abs(r - 0.98));
        rings += smoothstep(0.004, 0.0, abs(r - 0.9)) * step(0.5, fract(a * 6.0 / 6.2831 + uTime * 0.05));
        rings += smoothstep(0.003, 0.0, abs(r - 0.62)) * 0.8;
        rings += smoothstep(0.012, 0.0, abs(r - 0.3)) * (0.5 + 0.5 * sin(a * 24.0 - uTime * 2.0));
        float ticks = step(0.92, fract(a * 72.0 / 6.2831)) * smoothstep(0.0, 0.01, r - 0.92) * smoothstep(0.96, 0.95, r);
        float wave = smoothstep(0.03, 0.0, abs(r - fract(uTime * 0.18))) * (1.0 - r) * 1.5;
        float v = rings + ticks * 0.8 + wave;
        vec3 col = mix(uC1, uC2, smoothstep(0.2, 1.0, r) * (0.5 + 0.5 * sin(a + uTime * 0.3)));
        v *= step(r, 1.0);
        gl_FragColor = vec4(col * v * 1.7, clamp(v, 0.0, 1.0));
      }`,
  });
}

/* ---------------- Light beam / volumetric cone ---------------- */
export function beamMaterial(time, { color = 0x35e0ff, intensity = 1.5 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) }, uI: { value: intensity * 0.7 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uI; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main(){
        float facing = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
        float n = fbm(vec3(vUv.x * 6.0, vUv.y * 3.0 - uTime * 0.4, uTime * 0.1));
        float fall = pow(1.0 - vUv.y, 1.2);
        float a = facing * fall * (0.35 + n * 0.65) * 0.55;
        gl_FragColor = vec4(uColor * uI, a);
      }`,
  });
}

/* ---------------- Floating dust / embers ---------------- */
export function dustMaterial(time, { color = 0x9fdcff, size = 60, box = new THREE.Vector3(80, 30, 80) } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uBox: { value: box }, uCam: { value: new THREE.Vector3() }, uPR: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uSize, uPR; uniform vec3 uBox, uCam; attribute float aSeed; varying float vA;
      void main(){
        vec3 p = position * uBox;
        p += vec3(sin(uTime * 0.2 + aSeed * 6.0) * 1.5, uTime * (0.15 + aSeed * 0.25), cos(uTime * 0.17 + aSeed * 9.0) * 1.5);
        p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * uPR * (0.4 + aSeed) / -mv.z;
        vA = max(0.0, 0.4 + 0.6 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 40.0)) * smoothstep(60.0, 5.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(uColor * 2.0, a); }`,
  });
}

/* ---------------- Buildings: photo-textured facades + realistic windows ---------------- */
// Patches MeshStandardMaterial. Everything is mapped from world position, so textures keep
// real-world scale on any building size (and work on InstancedMesh too).
//  - facade: photo texture set (map/normal/roughness) covering the whole tower
//  - clad:   optional second set for the lower floors (podium), with a street-level light wash
//  - windows: steel frames; dark glass reflects the sky, lit rooms glow with blinds/curtains
export function buildingMaterial(time, {
  color = 0x0c1222, metalness = 0.75, roughness = 0.32, win = [2.2, 3.6], lit = 0.38,
  warm = 0xffc27a, cool = 0x6fd8ff, accent = 0xff4fd8, intensity = 1.3, band = 0.0, envMapIntensity = 1.0,
  facade = null, facadeScale = 2, facadeTint = 1.0,
  clad = null, cladTop = 12, cladScale = 2, washTop = null,
  shopTop = 0,   // > 0: the bottom shopTop meters become a row of shopfronts
} = {}) {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity });
  m.defines = {};
  if (facade) m.defines.USE_FACADE = '';
  if (clad) m.defines.USE_CLAD = '';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uTime: time, uWin: { value: new THREE.Vector2(...win) }, uLit: { value: lit }, uWarm: { value: new THREE.Color(warm) },
      uCool: { value: new THREE.Color(cool) }, uAccent: { value: new THREE.Color(accent) }, uWI: { value: intensity }, uBand: { value: band },
      uFac: { value: facade?.map ?? null }, uFacN: { value: facade?.normalMap ?? null }, uFacR: { value: facade?.roughnessMap ?? null },
      uFacScale: { value: facadeScale }, uFacTint: { value: facadeTint },
      uClad: { value: clad?.map ?? null }, uCladN: { value: clad?.normalMap ?? null }, uCladR: { value: clad?.roughnessMap ?? null },
      uCladTop: { value: cladTop }, uCladScale: { value: cladScale }, uWashTop: { value: washTop ?? (clad ? cladTop : 14) }, uShopTop: { value: shopTop },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 bwp = vec4(transformed, 1.0); vec3 bwn = objectNormal;
        #ifdef USE_INSTANCING
          bwp = instanceMatrix * bwp; bwn = mat3(instanceMatrix) * bwn;
        #endif
        vWP = (modelMatrix * bwp).xyz; vWN = normalize(mat3(modelMatrix) * bwn);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform float uTime, uLit, uWI, uBand, uWashTop, uShopTop; uniform vec2 uWin; uniform vec3 uWarm, uCool, uAccent;
        float bh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        ${NOISE}
        #ifdef USE_FACADE
          uniform sampler2D uFac, uFacN, uFacR; uniform float uFacScale, uFacTint;
        #endif
        #ifdef USE_CLAD
          uniform sampler2D uClad, uCladN, uCladR; uniform float uCladTop, uCladScale;
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 an = abs(vWN); float side = step(an.y, 0.6);
        vec2 wuv = an.x > an.z ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y);
        float faceSeed = an.x > an.z ? sign(vWN.x) * 3.1 : sign(vWN.z) * 7.7;
        vec2 cell = wuv / uWin; vec2 id = floor(cell); vec2 f = fract(cell);
        float glass = step(0.2, f.x) * step(f.x, 0.8) * step(0.26, f.y) * step(f.y, 0.82);
        float outer = step(0.17, f.x) * step(f.x, 0.83) * step(0.22, f.y) * step(f.y, 0.86);
        float mullion = (1.0 - step(0.012, abs(f.x - 0.5))) * glass;            // vertical divider
        float winMask = glass * side * (1.0 - mullion);
        float frameMask = (outer - glass + mullion) * side;
        float sillMask = step(0.19, f.y) * step(f.y, 0.22) * step(0.15, f.x) * step(f.x, 0.85) * side;
        float h = bh(id + faceSeed * 11.0 + floor(vWP.x * 0.013) * 5.0 + floor(vWP.z * 0.013) * 9.0);
        float slow = bh(id + floor(uTime * 0.05 + h * 20.0));
        float on = step(1.0 - uLit, h) * step(0.06, slow);
        float hue = bh(id * 1.7 + 3.0);
        vec3 wc = hue < 0.68 ? uWarm : (hue < 0.96 ? uCool : uAccent);
        // what is in the lit room: blinds, a half-drawn curtain, or open
        float kind = bh(id + 5.0);
        float blinds = kind > 0.55 ? 0.55 + 0.45 * step(0.45, fract(f.y * 18.0)) : 1.0;
        float curtain = kind < 0.2 ? step(0.5, f.x) * 0.75 + 0.25 : 1.0;
        float inner = (0.55 + 0.45 * bh(id + 9.0)) * blinds * curtain;
        // ---- interior mapping: trace a ray into a real room behind each window ----
        // room = this window cell's width x storey height x 4 m deep; walls, floor, a lit ceiling, furniture
        vec3 Nn = an.x > an.z ? vec3(sign(vWN.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(vWN.z));
        vec3 Tt = an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
        vec3 rd = normalize(vWP - cameraPosition);
        float dT = dot(rd, Tt), dB = rd.y, dN = max(dot(rd, -Nn), 0.06);
        float Wr = uWin.x, Hr = uWin.y, Dr = 4.0, px = f.x * Wr, py = f.y * Hr;
        float tx = dT > 0.0 ? (Wr - px) / dT : -px / min(dT, -1e-4);
        float ty = dB > 0.0 ? (Hr - py) / dB : -py / min(dB, -1e-4);
        float tz = Dr / dN, tt = min(min(tx, ty), tz);
        vec3 hit = vec3(px + dT * tt, py + dB * tt, dN * tt);
        float rr = bh(id + 17.0);
        vec3 wallT = rr < 0.4 ? vec3(0.9, 0.8, 0.68) : rr < 0.75 ? vec3(0.78, 0.8, 0.86) : vec3(0.85, 0.72, 0.66);
        vec3 roomCol;
        if (tt == tz) {                                   // back wall, with a sofa/desk and maybe a picture
          vec2 q = hit.xy / vec2(Wr, Hr);
          roomCol = wallT * 0.8;
          float fx0 = 0.1 + 0.3 * bh(id + 21.0);
          float furn = step(q.y, 0.3 + 0.12 * bh(id + 22.0)) * step(fx0, q.x) * step(q.x, fx0 + 0.45);
          roomCol *= 1.0 - 0.6 * furn;
          float art = step(0.45, q.y) * step(q.y, 0.68) * step(0.58, q.x) * step(q.x, 0.82) * step(0.45, bh(id + 23.0));
          roomCol = mix(roomCol, vec3(0.35, 0.3, 0.26) * (0.6 + 0.8 * bh(id + 24.0)), art * 0.8);
        } else if (tt == ty) {
          if (dB < 0.0) roomCol = vec3(0.32, 0.25, 0.19) * (0.8 + 0.4 * step(0.5, fract(hit.x * 1.2)));   // floorboards
          else roomCol = vec3(1.0) * (0.6 + 0.9 * smoothstep(0.6, 0.0, length(vec2(hit.x / Wr, hit.z / Dr) - vec2(0.5, 0.55))));   // ceiling light
        } else roomCol = wallT * 0.62;                   // side walls
        roomCol *= 1.0 - 0.45 * hit.z / Dr;              // the back of the room is dimmer
        float bandMask = uBand > 0.0 ? smoothstep(0.475, 0.49, abs(fract(vWP.y / uBand) - 0.5)) * side : 0.0;

        // ---- street-level shopfronts: 6 m bays with display windows and a sign band ----
        float shop = uShopTop > 0.0 ? step(vWP.y, uShopTop) * side : 0.0;
        float shopGlass = 0.0, shopFrame = 0.0, signMask = 0.0, shutter = 0.0; vec3 shopLight = vec3(0.0);
        if (shop > 0.5) {
          float bx = wuv.x / 6.0, fx = fract(bx), yy = vWP.y;
          vec2 sid = vec2(floor(bx) + faceSeed * 13.0 + floor(vWP.x * 0.013) * 5.0 + floor(vWP.z * 0.013) * 9.0, 1.0);
          float inBay = step(0.05, fx) * step(fx, 0.95);
          float paneZone = inBay * step(0.35, yy) * step(yy, uShopTop - 1.3);
          float bars = step(abs(fx * 3.0 - floor(fx * 3.0 + 0.5)), 0.015) + step(abs(yy - 3.1), 0.035);   // mullions + transom
          float open = step(0.3, bh(sid + 1.7));
          float lightKind = bh(sid + 4.1);
          vec3 interior = lightKind < 0.45 ? vec3(1.0, 0.78, 0.52) : lightKind < 0.75 ? vec3(0.95, 0.95, 1.0) : lightKind < 0.9 ? vec3(0.6, 0.85, 1.0) : uAccent;
          // shelves and goods: rows of brighter and darker blocks, brighter near the ceiling
          float shelf = 0.55 + 0.45 * step(0.12, fract(yy * 1.6));
          float goods = 0.62 + 0.3 * bh(floor(vec2(fx * 60.0, yy * 11.0)) + sid * 3.0) * step(0.2, fract(yy * 1.6));   // small items on shelves
          float grad = 0.7 + 0.5 * smoothstep(0.4, uShopTop - 1.3, yy);
          shopFrame = paneZone * min(bars, 1.0);
          shopGlass = paneZone * (1.0 - shopFrame);
          shutter = shopGlass * (1.0 - open);
          shopLight = interior * shelf * goods * grad * open * shopGlass * 0.5 * (0.55 + 0.45 * smoothstep(0.0, 0.5, abs(fx - 0.5)) );
          // sign band above the window: lit letters on a dark panel
          float signZone = inBay * step(uShopTop - 1.15, yy) * step(yy, uShopTop - 0.35) * step(0.12, fx) * step(fx, 0.88);
          signMask = signZone;
          float letters = step(0.45, bh(floor(vec2(fx * 26.0, (yy - uShopTop) * 5.0)) + sid * 7.0)) * step(0.25, fx) * step(fx, 0.75);
          float signOn = step(0.25, bh(sid + 8.3)) * (0.85 + 0.15 * step(0.03, bh(vec2(sid.x, floor(uTime * 8.0)))));   // the odd flickering sign
          vec3 signCol = bh(sid + 2.2) < 0.5 ? uAccent : (bh(sid + 3.3) < 0.5 ? vec3(1.0, 0.45, 0.25) : vec3(1.0, 0.85, 0.5));
          shopLight += signCol * letters * signZone * signOn * 1.8 + signCol * signZone * signOn * 0.12;
          // shops replace the regular window grid on this floor
          winMask = 0.0; frameMask = 0.0; sillMask = 0.0; on = 0.0;
        }

        // which photo surface is this pixel? (podium cladding below, facade above)
        float fmask = 0.0, cmask = 0.0; vec2 fuv = wuv, cuv = wuv;
        #ifdef USE_FACADE
          fmask = side; fuv = wuv / uFacScale;
          float tileMix = smoothstep(0.35, 0.65, vnoise(vec3(wuv * 0.07, faceSeed)));
          vec3 facA = texture2D(uFac, fuv).rgb, facB = texture2D(uFac, fuv * 0.43 + vec2(0.31, 0.17)).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(facA, facB, tileMix) * uFacTint, fmask);
          roughnessFactor = mix(roughnessFactor, texture2D(uFacR, fuv).g, fmask);
        #endif
        #ifdef USE_CLAD
          cmask = step(vWP.y, uCladTop) * side; cuv = wuv / uCladScale; fmask *= 1.0 - cmask;
          diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uClad, cuv).rgb * 0.85, cmask);
          roughnessFactor = mix(roughnessFactor, texture2D(uCladR, cuv).g, cmask);
          bandMask += smoothstep(0.25, 0.0, abs(vWP.y - uCladTop)) * side;   // neon trim where podium meets tower
        #endif
        float surf = max(fmask, cmask) * (1.0 - winMask) * (1.0 - frameMask) * (1.0 - shopGlass - shopFrame) * (1.0 - signMask);
        // ---- weathering: big soft patches of grime and colour shift, plus rain streaks below each sill ----
        float grime = vnoise(vWP * vec3(0.045, 0.02, 0.045)) * 0.65 + vnoise(vWP * 0.35) * 0.35;
        diffuseColor.rgb *= mix(1.0, mix(0.68, 1.12, grime), surf);
        diffuseColor.rgb *= mix(1.0, 0.93 + 0.1 * vnoise(vec3(id * 0.37, faceSeed)), surf);          // floor-to-floor tonal variation
        float underSill = step(f.y, 0.16) * step(0.22, f.x) * step(f.x, 0.78) * (1.0 - shop);
        float streak = underSill * (1.0 - smoothstep(0.0, 0.16, 0.16 - f.y) * 0.6) * smoothstep(0.35, 0.8, vnoise(vec3(wuv.x * 9.0, id.y * 3.1, faceSeed)));
        diffuseColor.rgb *= 1.0 - 0.38 * streak * surf;
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.8, streak * surf);
        // ---- floor-slab ledge at the base of every storey (relief, set by the window grid) ----
        float ledge = (1.0 - step(0.12, f.y)) * side * (1.0 - shop) * step(0.5, fmask + cmask);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35 + vec3(0.2, 0.195, 0.185), ledge);   // pale cast-stone banding
        // ---- pilasters: a stone pier every third window bay, running the full height ----
        float bay = mod(id.x + floor(faceSeed * 3.0), 3.0);
        float pier = (bay < 0.5 ? (1.0 - step(0.13, f.x)) : 0.0) * side * (1.0 - shop) * step(0.5, fmask + cmask);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.4 + vec3(0.17, 0.165, 0.158), pier);
        roughnessFactor = mix(roughnessFactor, 0.75, pier);
        ledge = max(ledge, pier);
        roughnessFactor = mix(roughnessFactor, 0.8, ledge);
        // window glass: dark and glossy so it mirrors the sky and neon; frames: dark painted steel; sills: stone
        // glass is softly reflective (roughness 0.28) so it no longer mirrors the sky as bright blue squares
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.018, 0.024), winMask);
        roughnessFactor = mix(roughnessFactor, 0.28, winMask);
        // shopfronts: display glass, dark mullions, ribbed steel shutters on closed shops, sign panels
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), shopGlass);
        roughnessFactor = mix(roughnessFactor, 0.15, shopGlass);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.032, 0.036), shopFrame + signMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.165, 0.17) * (0.7 + 0.3 * step(0.5, fract(vWP.y * 9.0))), shutter);
        roughnessFactor = mix(roughnessFactor, 0.55, shutter);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.037, 0.042), frameMask);
        roughnessFactor = mix(roughnessFactor, 0.45, frameMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.3, 0.28), sillMask * (1.0 - frameMask) * step(0.5, fmask + cmask));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.0, surf);
        metalnessFactor = mix(metalnessFactor, 0.0, winMask);
        metalnessFactor = mix(metalnessFactor, 0.6, shutter + shopFrame);
        metalnessFactor = mix(metalnessFactor, 0.7, frameMask);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if defined(USE_FACADE) || defined(USE_CLAD)
          if (surf > 0.5 || ledge > 0.5) {
            vec3 tn = vec3(0.0, 0.0, 1.0);
            #ifdef USE_FACADE
              if (fmask > 0.5) tn = texture2D(uFacN, fuv).xyz * 2.0 - 1.0;
            #endif
            #ifdef USE_CLAD
              if (cmask > 0.5) tn = texture2D(uCladN, cuv).xyz * 2.0 - 1.0;
            #endif
            tn.xy *= 1.6;   // stronger relief so the material still reads from far below
            float lip = (1.0 - step(0.12, f.y)) * (smoothstep(0.08, 0.12, f.y) - smoothstep(0.035, 0.0, f.y));
            tn.y += lip * 1.6;
            float edgeX = (1.0 - step(0.13, f.x)) * (smoothstep(0.09, 0.13, f.x) - smoothstep(0.035, 0.0, f.x)) * step(bay, 0.5);
            tn.x += edgeX * 1.6;
            vec3 T = an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
            vec3 wn = normalize(T * tn.x + vec3(0.0, 1.0, 0.0) * tn.y + normalize(vWN) * tn.z);
            normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
          }
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += wc * roomCol * on * winMask * inner * uWI * 1.25 + uAccent * bandMask * 0.9;
        totalEmissiveRadiance += wc * roomCol * (1.0 - on) * winMask * inner * 0.04;   // a dim room behind unlit glass, not just a reflection
        totalEmissiveRadiance += shopLight;
        float dGlass = max(abs(f.x - 0.5) - 0.3, abs(f.y - 0.52) - 0.28);
        totalEmissiveRadiance += wc * on * uWI * 0.09 * exp(-max(dGlass, 0.0) * 22.0) * surf;   // warm spill around lit windows
        totalEmissiveRadiance += vec3(0.16, 0.165, 0.17) * shutter * 0.6 * (1.0 - smoothstep(0.0, uShopTop, vWP.y));   // streetlight on the shutters
        // night-time light on the walls: warm spill from the street below, a faint sky fill above
        float wash = (1.0 - smoothstep(0.0, uWashTop, vWP.y)) * 0.45 + 0.13 + 0.2 * smoothstep(25.0, 120.0, vWP.y);   // city glow reaches the upper floors
        totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.0, 0.72, 0.5), uAccent, 0.35) * wash * surf;`);
  };
  m.customProgramCacheKey = () => `bld2-${facade ? 'f' : ''}${clad ? 'c' : ''}`;
  return m;
}
