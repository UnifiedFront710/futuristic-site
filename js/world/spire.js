// The Spire: a glass curtain-wall skyscraper with an external glass elevator. The car climbs a
// lattice mast; halfway up the track splits and you can stay on the mast or take a spiral track
// that wraps around the tower twice on the way to the Sky Deck at the top.
import * as THREE from 'three';
import { emissive } from './common.js';
import { beamMaterial } from '../engine/shaders.js';

const TIERS = [[26, 40], [20, 70], [14, 100], [8, 140]];   // [radius, height] — tops at 40, 110, 210, 350 m
const TOP = 350, SPLIT = 175, MAST_R = 31, CAB_R = 33.2, SPIRAL_R = 24, CAB_SIZE = 1.45;

/* ---------- glass curtain wall ---------- */
// Floor-to-ceiling reflective glass in 1.5 m bays with aluminium mullions, a spandrel band at every
// 4 m floor, and offices lit zone by zone behind the glass (ceiling light strips + soft fill).
function curtainWall(time, center) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a1016, metalness: 0.85, roughness: 0.06, envMapIntensity: 1.4 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time; sh.uniforms.uCenter = { value: center };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform float uTime; uniform vec3 uCenter;
        float ch(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 lp = vWP - uCenter; float side = step(abs(normalize(vWN).y), 0.5);
        vec2 cw = vec2(atan(lp.x, lp.z) * length(lp.xz), vWP.y);          // arc length around the tower, height
        vec2 cell = cw / vec2(1.5, 4.0); vec2 id = floor(cell); vec2 f = fract(cell);
        float mull = (1.0 - step(0.035, min(f.x, 1.0 - f.x))) * side;
        float spandrel = step(f.y, 0.2) * side;
        float transom = (1.0 - step(0.01, abs(f.y - 0.22))) * side;
        float glassM = side * (1.0 - mull) * (1.0 - spandrel) * (1.0 - transom);
        // which office zones are lit (groups of 7 bays per floor, slowly changing)
        float zone = ch(vec2(floor(id.x / 7.0), id.y) + floor(uTime * 0.01 + ch(id.yy) * 9.0));
        float lit = step(0.64, zone) * step(id.y, 85.0);
        float stripF = (1.0 - step(0.025, abs(f.y - 0.9))) * step(0.5, fract(id.x * 0.5 + 0.25));   // ceiling light lines
        float fill = (0.08 + 0.16 * smoothstep(0.2, 0.9, f.y)) * (0.6 + 0.8 * ch(id * 0.71));
        float desk = step(f.y, 0.36) * step(0.28, f.y) * step(0.5, ch(id + 3.1));                   // silhouettes of desks/partitions
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.33, 0.35), mull + transom);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.035, 0.04), spandrel);
        roughnessFactor = mix(roughnessFactor, 0.35, mull + transom);
        roughnessFactor = mix(roughnessFactor, 0.25, spandrel);
        float officeGlow = glassM * lit * (fill + stripF * 2.2) * (1.0 - desk * 0.7);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.6, spandrel);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(vec3(1.0, 0.86, 0.68), vec3(0.85, 0.92, 1.0), step(0.5, ch(vec2(id.y, 2.0)))) * officeGlow * 0.32;`);
  };
  m.customProgramCacheKey = () => 'curtainwall';
  return m;
}

export function buildSpire(ctx, w, S, { center, onRideState }) {
  const C = center, time = ctx.time;
  const tower = new THREE.Group(); tower.position.copy(C); S.add(tower);
  const glass = curtainWall(time, C.clone());
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3e44, metalness: 0.85, roughness: 0.35 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.8, roughness: 0.45 });

  /* ---------- the tower ---------- */
  let y = 0;
  TIERS.forEach(([r, h], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 16, 1), glass); m.position.y = y + h / 2; m.castShadow = true; m.receiveShadow = true; tower.add(m);
    y += h;
    // setback roof with a parapet and a thin light band, like a real tower crown
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.6, 16), darkSteel); roof.position.y = y + 0.3; tower.add(roof);
    if (i < TIERS.length - 1) { const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.86, 0.12, 6, 64), emissive(i % 2 ? 0xffe0b0 : 0x9fd8ff, 3)); band.rotation.x = Math.PI / 2; band.position.y = y + 0.65; tower.add(band); }
  });
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3, 60, 16), steel); needle.position.y = TOP + 30; tower.add(needle);
  for (let k = 0; k < 6; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6 - k * 0.35, 0.08, 6, 32), darkSteel); ring.rotation.x = Math.PI / 2; ring.position.y = TOP + 6 + k * 8; tower.add(ring); }
  const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), emissive(0xff2a3a, 14)); tipLight.position.y = TOP + 61; tower.add(tipLight);
  const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.0, 600, 24, 1, true), beamMaterial(time, { color: 0x9fd8ff, intensity: 0.8 }));
  skyBeam.position.y = TOP + 62 + 300; tower.add(skyBeam);
  w.updaters.push((t) => { tipLight.visible = Math.sin(t * 2.2) > 0; });
  w.colliders.push({ type: 'circle', x: C.x, z: C.z, r: TIERS[0][0] + 0.3 });

  /* ---------- the lattice mast in front of the tower ---------- */
  const mastZ = C.z + MAST_R, MAST_TOP = TOP - 4;
  for (const [ax, az] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.35, MAST_TOP, 0.35), steel); col.position.set(C.x + ax, MAST_TOP / 2, mastZ + az); col.castShadow = true; S.add(col);
  }
  const braceGeo = new THREE.BoxGeometry(0.12, 4.3, 0.12), N = Math.floor(MAST_TOP / 3);
  const braces = new THREE.InstancedMesh(braceGeo, steel, N * 4), o = new THREE.Object3D(); let bi = 0;
  for (let k = 0; k < N; k++) for (let s = 0; s < 4; s++) {
    const a = s * Math.PI / 2; o.position.set(C.x + Math.sin(a) * 1.5, k * 3 + 1.5, mastZ + Math.cos(a) * 1.5);
    o.rotation.set(0, a, (k % 2 ? 1 : -1) * 0.78); o.updateMatrix(); braces.setMatrixAt(bi++, o.matrix);
  }
  S.add(braces);
  for (const x of [-0.9, 0.9]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, MAST_TOP, 0.16), darkSteel); rail.position.set(C.x + x, MAST_TOP / 2, C.z + CAB_R - CAB_SIZE + 0.05); S.add(rail); }
  // ground station: a canopy and a lit floor plate
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, 4), darkSteel); canopy.position.set(C.x, 3.6, C.z + CAB_R + 1); S.add(canopy);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.06, 32), steel); plate.position.set(C.x, 0.03, C.z + CAB_R + 0.4); S.add(plate);

  /* ---------- the Sky Deck: a ring around the needle, and a bridge to the mast ---------- */
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x2a2d32, metalness: 0.4, roughness: 0.55 });
  const deck = new THREE.Mesh(new THREE.RingGeometry(3.2, 13, 64), deckMat); deck.rotation.x = -Math.PI / 2; deck.position.set(C.x, TOP + 0.62, C.z); deck.receiveShadow = true; S.add(deck);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(12.95, 0.06, 4, 96), emissive(0xffd6a0, 4)); rim.rotation.x = Math.PI / 2; rim.position.set(C.x, TOP + 0.66, C.z); S.add(rim);
  const deckUnder = new THREE.Mesh(new THREE.CylinderGeometry(13, 7, 1.2, 64, 1, true), darkSteel); deckUnder.position.set(C.x, TOP, C.z); S.add(deckUnder);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, CAB_R - 13 + 0.6), deckMat); bridge.position.set(C.x, TOP + 0.47, C.z + 13 + (CAB_R - 13) / 2 - 1.2); S.add(bridge);
  const glassRail = new THREE.MeshPhysicalMaterial({ color: 0x9fc0d8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
  const railRing = new THREE.Mesh(new THREE.CylinderGeometry(12.9, 12.9, 1.15, 64, 1, true, Math.PI * 0.05, Math.PI * 1.9), glassRail); railRing.position.set(C.x, TOP + 1.2, C.z); railRing.rotation.y = Math.PI; S.add(railRing);
  const handRail = new THREE.Mesh(new THREE.TorusGeometry(12.9, 0.05, 6, 96, Math.PI * 1.9), steel); handRail.rotation.set(Math.PI / 2, 0, Math.PI * 0.55); handRail.position.set(C.x, TOP + 1.8, C.z); S.add(handRail);
  for (const s of [-1, 1]) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, CAB_R - 14.5), glassRail); br.position.set(C.x + s * 1.3, TOP + 1.2, C.z + 13 + (CAB_R - 14.5) / 2 - 0.4); S.add(br); }
  for (let k = 0; k < 8; k++) {   // deck lights set into the floor
    const a = k / 8 * Math.PI * 2, l = new THREE.PointLight(0xffd6a0, 14, 10, 1.8); l.position.set(C.x + Math.sin(a) * 9, TOP + 1.2, C.z + Math.cos(a) * 9); S.add(l);
  }
  const deckBounds = [{ type: 'circle', x: C.x, z: C.z, r: 12.6 }, { type: 'box', minX: C.x - 1.25, maxX: C.x + 1.25, minZ: C.z + 11, maxZ: C.z + CAB_R + 1.0 }];
  const deckColliders = [{ type: 'circle', x: C.x, z: C.z, r: 3.5 }];

  /* ---------- the routes ---------- */
  const cabAt = (yy) => new THREE.Vector3(C.x, yy, C.z + CAB_R);
  const lower = new THREE.LineCurve3(cabAt(0), cabAt(SPLIT));
  const upperStraight = new THREE.LineCurve3(cabAt(SPLIT), cabAt(TOP));
  const down = new THREE.LineCurve3(cabAt(TOP), cabAt(0));
  // the spiral: leave the mast sideways, close in to the tower, wrap twice, swing back to the mast top
  const turns = 2, total = Math.PI * 2 * turns, pts = [];
  for (let i = 0; i <= 240; i++) {
    const th = (i / 240) * total;
    const inR = THREE.MathUtils.smoothstep(th, 0.2, 0.9), outR = 1 - THREE.MathUtils.smoothstep(th, total - 0.9, total - 0.2);
    const r = CAB_R + (SPIRAL_R - CAB_R) * Math.min(inR, outR);
    const yy = SPLIT + (TOP - SPLIT) * THREE.MathUtils.smootherstep(i / 240, 0, 1);
    pts.push(new THREE.Vector3(C.x + Math.sin(th) * r, yy, C.z + Math.cos(th) * r));
  }
  const spiral = new THREE.CatmullRomCurve3(pts);
  // spiral track: a box-girder rail under the car, with struts back to the tower
  const railGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(new THREE.Vector3(0, -0.35, 0)))), 600, 0.28, 6, false);
  const railM = new THREE.Mesh(railGeo, darkSteel); railM.castShadow = true; S.add(railM);
  const guideGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(new THREE.Vector3(0, 3.2, 0)))), 600, 0.08, 5, false);
  S.add(new THREE.Mesh(guideGeo, steel));
  const strutGeo = new THREE.BoxGeometry(0.22, 0.22, 1); const struts = new THREE.InstancedMesh(strutGeo, steel, 60); let si = 0;
  for (let i = 4; i < 236 && si < 60; i += 4) {
    const p = pts[i], dx = p.x - C.x, dz = p.z - C.z, r = Math.hypot(dx, dz), tierR = p.y < 210 ? 14 * 0.9 : 8 * 0.9;
    const len = r - tierR - 0.3; if (len < 1) continue;
    const mid = new THREE.Vector3(C.x + dx / r * (tierR + len / 2), p.y - 0.4, C.z + dz / r * (tierR + len / 2));
    o.position.copy(mid); o.rotation.set(0, Math.atan2(dx, dz), 0); o.scale.set(1, 1, len); o.updateMatrix(); struts.setMatrixAt(si++, o.matrix);
  }
  struts.count = si; S.add(struts);
  // the switch at the split: a short glowing marker where the tracks part
  const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.3), emissive(0xffb36b, 4)); sw.position.copy(cabAt(SPLIT)).add(new THREE.Vector3(0, -0.5, 1.2)); S.add(sw);

  /* ---------- the glass car ---------- */
  const cab = new THREE.Group(); S.add(cab);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(CAB_SIZE, CAB_SIZE, 0.18, 32), darkSteel); floor.position.y = 0.09; cab.add(floor);
  const roofC = new THREE.Mesh(new THREE.CylinderGeometry(CAB_SIZE, CAB_SIZE, 0.22, 32), darkSteel); roofC.position.y = 2.9; cab.add(roofC);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(CAB_SIZE - 0.02, CAB_SIZE - 0.02, 2.7, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xbfd8e8, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.35, depthWrite: false }));
  shell.position.y = 1.5; cab.add(shell);
  for (const yy of [1.05, 0.2, 2.8]) { const r = new THREE.Mesh(new THREE.TorusGeometry(CAB_SIZE, 0.035, 6, 48), steel); r.rotation.x = Math.PI / 2; r.position.y = yy; cab.add(r); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.7, 0.06), steel); p.position.set(Math.sin(a) * CAB_SIZE, 1.5, Math.cos(a) * CAB_SIZE); cab.add(p); }
  const cabLight = new THREE.PointLight(0xffe2b8, 2.5, 4, 2); cabLight.position.y = 2.6; cab.add(cabLight);
  const strip = new THREE.Mesh(new THREE.TorusGeometry(CAB_SIZE - 0.08, 0.03, 4, 48), emissive(0xffe2b8, 2)); strip.rotation.x = Math.PI / 2; strip.position.y = 2.76; cab.add(strip);
  cab.position.copy(cabAt(0));

  /* ---------- ride logic ---------- */
  const player = () => ctx.player;
  let state = 'ground', route = null, u = 0, speed = 0, wait = 0, prevYaw = 0, groundBounds = null, groundColliders = null;
  const tangentYaw = (curve, uu) => { const t = curve.getTangentAt(Math.min(0.999, Math.max(0.001, uu))); return Math.atan2(t.x, t.z); };
  const setDeck = (on) => {
    if (on) { groundBounds = w.bounds; groundColliders = w.colliders; w.bounds = deckBounds; w.colliders = deckColliders; player().groundY = TOP + 0.62; }
    else { w.bounds = groundBounds ?? w.bounds; w.colliders = groundColliders ?? w.colliders; player().groundY = 0; }
  };
  const start = (curve, next) => { route = { curve, next, len: curve.getLength() }; u = 0; speed = 0; state = 'ride'; prevYaw = tangentYaw(curve, 0); };
  const board = (dir) => {
    const p = player(); p.riding = true; p.vel.set(0, 0, 0);
    if (dir === 'up') { start(lower, 'split'); onRideState?.('Going up…'); }
    else { setDeck(false); start(down, 'arrive-ground'); onRideState?.('Going down…'); }
  };
  const choose = (which) => {
    if (state !== 'choice') return;
    onRideState?.(null, null);
    if (which === 'spiral') { start(spiral, 'arrive-top'); onRideState?.('Taking the spiral around the tower…'); }
    else { start(upperStraight, 'arrive-top'); onRideState?.('Straight up to the Sky Deck…'); }
  };
  w.spire = { choose, get state() { return state; }, jump(v) { u = v; } };   // jump(): for automated tests

  w.updaters.push((t, dt) => {
    if (state === 'ride') {
      const max = route.curve === spiral ? 11 : 9, remain = (1 - u) * route.len;
      speed = Math.min(max, speed + dt * 4, Math.max(1.2, remain * 0.9));   // ease in, ease out
      u = Math.min(1, u + (speed * dt) / route.len);
      cab.position.copy(route.curve.getPointAt(u));
      // turn with the track on the spiral so the view swings naturally
      if (route.curve === spiral) { const ty = tangentYaw(spiral, u); let dy = ty - prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cab.rotation.y += dy; player().yaw += dy; prevYaw = ty; }
      if (u >= 1) {
        if (route.next === 'split') { state = 'choice'; wait = 0; onRideState?.('The track splits here.', true); }
        else if (route.next === 'arrive-top') { state = 'top'; cab.rotation.y = 0; player().riding = false; setDeck(true); player().pos.set(C.x, TOP + 0.62, C.z + CAB_R - 2.2); player().yaw = 0; onRideState?.(null); ctx.ui?.toast('Welcome to the Sky Deck · 350 m'); }
        else { state = 'ground'; player().riding = false; player().pos.set(C.x, 0, C.z + CAB_R + 2.4); player().yaw = 0; onRideState?.(null); }
      }
    } else if (state === 'choice') {
      wait += dt; if (wait > 12) choose('straight');   // someone wandered off: carry on up
    }
    const p = player();
    if (p?.riding) p.pos.copy(cab.position).add(new THREE.Vector3(0, 0.18, 0));
  });

  // interaction points (y matters: the deck is directly above the street-level station)
  w.interactables.push(
    { pos: new THREE.Vector3(C.x, 1.7, C.z + CAB_R + 1.6), radius: 3.2, label: 'Ride the Spire elevator', action: { type: 'call', fn: () => state === 'ground' && board('up') } },
    { pos: new THREE.Vector3(C.x, TOP + 2.3, C.z + CAB_R - 1.6), radius: 3, label: 'Ride the elevator down', action: { type: 'call', fn: () => state === 'top' && board('down') } },
  );
  return { TOP, deckZ: C.z };
}
