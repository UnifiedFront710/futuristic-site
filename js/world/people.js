// Pedestrians: jointed figures with a procedural walk cycle. Each body part is one InstancedMesh
// shared by everyone, so 60 people cost only a handful of draw calls.
import * as THREE from 'three';

const COATS = [0x1d2026, 0x2b2421, 0x3a3f47, 0x4a3326, 0x1f2a36, 0x5a4a3a, 0x2e3a2c, 0x6a2a2a, 0x8a7a66, 0x262a3a];
const PANTS = [0x18191c, 0x23262c, 0x2c2a28, 0x1e2532, 0x3a342e];
const SKIN = [0xf1c8a4, 0xdba882, 0xb98660, 0x8d5a3b, 0x5e3a26, 0xe8b996];
const HAIR = [0x1a1410, 0x3a2618, 0x5a3c22, 0x8a6a44, 0x9a9a9a, 0x2a2a2a];

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function addPeople(ctx, w, S, { count, lanes, zMin, zMax, plazaR, seats = [] }) {
  const R = mulberry(2024);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.0 });
  const parts = {
    torso: (() => { const g = new THREE.CapsuleGeometry(0.17, 0.42, 4, 12); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.8 + 0.25 * THREE.MathUtils.smoothstep(y, -0.3, 0.25); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (0.85 + 0.1 * k)); } g.computeVertexNormals(); return g; })(),
    head: new THREE.SphereGeometry(0.105, 14, 10),
    hair: new THREE.SphereGeometry(0.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    thigh: new THREE.CapsuleGeometry(0.075, 0.33, 3, 8),
    shin: new THREE.CapsuleGeometry(0.06, 0.34, 3, 8),
    upper: new THREE.CapsuleGeometry(0.055, 0.22, 3, 8),
    fore: new THREE.CapsuleGeometry(0.045, 0.21, 3, 8),
    shoe: new THREE.BoxGeometry(0.1, 0.07, 0.24),
  };
  const total = count + seats.length;
  const mult = { torso: 1, head: 1, hair: 1, thigh: 2, shin: 2, upper: 2, fore: 2, shoe: 2 };
  const meshes = {};
  for (const [k, g] of Object.entries(parts)) {
    const m = new THREE.InstancedMesh(g, mat, total * mult[k]); m.castShadow = true; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(m); meshes[k] = m;
  }

  /* ---------- the people ---------- */
  const people = [];
  const pick = (a) => a[Math.floor(R() * a.length)];
  for (let i = 0; i < total; i++) {
    const seated = i >= count, seat = seated ? seats[i - count] : null;
    const onPlaza = !seated && i < count * 0.25;
    const lane = pick(lanes);
    const p = {
      seated, onPlaza, scale: 0.92 + R() * 0.16, girth: 0.9 + R() * 0.25,
      speed: 1.05 + R() * 0.55, phase: R() * 10, dir: R() < 0.5 ? 1 : -1,
      x: seated ? seat[0] : lane, z: seated ? seat[1] : zMin + R() * (zMax - zMin), lane,
      ang: R() * Math.PI * 2, rad: plazaR * (0.45 + R() * 0.4),
      yaw: seated ? seat[2] : 0, pause: 0, nextPause: 6 + R() * 20, hairStyle: R(),
    };
    for (const [k, c] of [['torso', pick(COATS)], ['head', pick(SKIN)], ['hair', pick(HAIR)]]) meshes[k].setColorAt(i, new THREE.Color(c));
    const pants = new THREE.Color(pick(PANTS)), skin = meshes.head.instanceColor ? new THREE.Color().fromArray(meshes.head.instanceColor.array, i * 3) : new THREE.Color(SKIN[0]);
    const coat = new THREE.Color().fromArray(meshes.torso.instanceColor.array, i * 3);
    for (const s of [0, 1]) {
      meshes.thigh.setColorAt(i * 2 + s, R() < 0.3 ? coat : pants); meshes.shin.setColorAt(i * 2 + s, pants);
      meshes.upper.setColorAt(i * 2 + s, coat); meshes.fore.setColorAt(i * 2 + s, R() < 0.15 ? skin : coat);
      meshes.shoe.setColorAt(i * 2 + s, new THREE.Color(0x0d0d0f));
    }
    people.push(p);
  }
  for (const m of Object.values(meshes)) if (m.instanceColor) m.instanceColor.needsUpdate = true;

  /* ---------- pose → matrices ---------- */
  const M = new THREE.Matrix4(), base = new THREE.Matrix4(), hip = new THREE.Matrix4(), tmp = new THREE.Matrix4(), out = new THREE.Matrix4();
  const T = (x, y, z) => tmp.clone().makeTranslation(x, y, z), RX = (a) => tmp.clone().makeRotationX(a), RZ = (a) => tmp.clone().makeRotationZ(a);
  const S3 = (x, y, z) => tmp.clone().makeScale(x, y, z);
  const set = (mesh, idx, m) => mesh.setMatrixAt(idx, m);

  function pose(i, p, walk) {
    const sc = p.scale, ph = p.phase;
    const sw = walk ? Math.sin(ph) : 0, bob = walk ? Math.abs(Math.cos(ph)) * 0.035 : 0;
    const hipY = p.seated ? 0.46 : 0.92;
    base.makeTranslation(p.x, 0, p.z).multiply(tmp.clone().makeRotationY(p.yaw)).multiply(S3(sc, sc, sc));
    hip.copy(base).multiply(T(0, hipY + bob, 0));
    // torso, head, hair (a slight forward lean when walking)
    const lean = walk ? 0.06 : p.seated ? -0.05 : 0;
    const chest = hip.clone().multiply(RX(lean));
    set(meshes.torso, i, chest.clone().multiply(T(0, 0.33, 0)).multiply(S3(p.girth, 1, p.girth * 0.75)));
    const head = chest.clone().multiply(T(0, 0.72, 0.01)).multiply(RX(walk ? -0.05 : 0.1 * Math.sin(ph * 0.2)));
    set(meshes.head, i, head);
    set(meshes.hair, i, head.clone().multiply(T(0, 0.012, -0.008)).multiply(S3(1, p.hairStyle > 0.7 ? 1.25 : 1, 1)));
    for (const s of [0, 1]) {
      const side = s ? 1 : -1, k = i * 2 + s, legPh = s ? sw : -sw;
      // legs: thigh swings, knee bends on the back-swing; seated = thighs forward, shins down
      const thighA = p.seated ? -1.5 : legPh * 0.45;
      const kneeA = p.seated ? 1.5 : Math.max(0, Math.sin(ph + (s ? 0 : Math.PI) + 1.2)) * 0.75;
      const hipJ = hip.clone().multiply(T(side * 0.095, 0, 0)).multiply(RX(thighA));
      set(meshes.thigh, k, hipJ.clone().multiply(T(0, -0.21, 0)));
      const knee = hipJ.clone().multiply(T(0, -0.43, 0)).multiply(RX(kneeA));
      set(meshes.shin, k, knee.clone().multiply(T(0, -0.21, 0)));
      set(meshes.shoe, k, knee.clone().multiply(T(0, -0.45, 0.05)).multiply(RX(-kneeA - thighA)));
      // arms swing against the legs; seated = forearms resting forward
      const armA = p.seated ? -0.5 : -legPh * 0.38;
      const sh = chest.clone().multiply(T(side * (0.13 + 0.06 * p.girth), 0.52, 0)).multiply(RZ(side * 0.1)).multiply(RX(armA));
      set(meshes.upper, k, sh.clone().multiply(T(0, -0.14, 0)));
      const elbow = sh.clone().multiply(T(0, -0.28, 0)).multiply(RX(p.seated ? -1.0 : -0.25 - Math.max(0, -armA) * 0.6));
      set(meshes.fore, k, elbow.clone().multiply(T(0, -0.13, 0)));
    }
  }

  /* ---------- behaviour ---------- */
  const tmpV = new THREE.Vector3();
  w.updaters.push((t, dt, cam) => {
    const pp = ctx.player?.pos;
    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (p.seated) { p.phase += dt; pose(i, p, false); continue; }
      let walking = true;
      if (p.pause > 0) { p.pause -= dt; walking = false; }
      else if ((p.nextPause -= dt) <= 0) {
        p.nextPause = 10 + Math.random() * 25;
        if (!p.onPlaza && Math.abs(p.lane) > 17) { p.pause = 3 + Math.random() * 5; p.yaw = Math.sign(p.lane) * Math.PI / 2; }   // window shopping
        else if (Math.random() < 0.4) p.pause = 1.5 + Math.random() * 3;
      }
      if (walking) {
        let vx, vz;
        if (p.onPlaza) {
          p.ang += (p.speed / p.rad) * dt * p.dir;
          const nx = Math.sin(p.ang) * p.rad, nz = Math.cos(p.ang) * p.rad; vx = nx - p.x; vz = nz - p.z; p.x = nx; p.z = nz;
        } else {
          vx = 0; vz = p.dir * p.speed * dt;
          p.z += vz; p.x += (p.lane - p.x) * Math.min(1, dt * 2);
          if (p.z > zMax) { p.z = zMax; p.dir = -1; } if (p.z < zMin) { p.z = zMin; p.dir = 1; }
        }
        // step aside for the player
        if (pp && Math.abs(pp.y) < 2) {
          const dx = p.x - pp.x, dz = p.z - pp.z, d = Math.hypot(dx, dz);
          if (d < 1.4 && d > 0.01) { p.x += (dx / d) * (1.4 - d) * 0.5; p.z += (dz / d) * (1.4 - d) * 0.5; }
        }
        const targetYaw = Math.atan2(vx, vz);
        let dy = targetYaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 6);
        p.phase += dt * p.speed * 4.2;
      }
      pose(i, p, walking);
    }
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
  });
}
