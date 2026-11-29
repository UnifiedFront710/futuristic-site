// Sector 04, "The Foundry": a brick-and-steel factory hall where robot arms weld a hover-car.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { baseWorld, useHDRI, emissive, addFloorGlow } from './common.js';
import { hologramMaterial, energyDoorMaterial, beamMaterial } from '../engine/shaders.js';
import { pbrSet, glowTexture } from '../engine/textures.js';

const X = 16, Z = 11, H = 12;

export function createFoundry(ctx) {
  const { time, quality } = ctx;
  const w = baseWorld(ctx, { name: 'The Foundry', fog: 0x120c0a, fogDensity: 0.018, dust: { color: 0xffc890, size: 22, count: 900, box: new THREE.Vector3(32, 12, 22) } });
  const S = w.scene, glow = glowTexture();

  /* ---------- shell ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2), new THREE.MeshStandardMaterial({ ...pbrSet('concrete_floor_worn_001', X * 2 / 3, Z * 2 / 3), roughness: 0.8, envMapIntensity: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
  // oil stains / wet patches that catch the light
  for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.4 + Math.random() * 0.7, 24), new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.3, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.set((Math.random() - 0.5) * X * 1.6, 0.01, (Math.random() - 0.5) * Z * 1.6); S.add(p); }

  const brick = (rx, ry) => new THREE.MeshStandardMaterial({ ...pbrSet('old_brick', rx, ry), roughness: 0.9, envMapIntensity: 0.3 });
  const WIN = { w: 2.4, h: 6, y: 3.2, every: 6 };   // tall arched-style factory windows along the long walls
  const steel = new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.85, roughness: 0.4 });
  const rust = new THREE.MeshStandardMaterial({ ...pbrSet('rusty_metal_grid', 1, 1), metalness: 0.6, roughness: 0.7 });
  // long walls (north & south) built in segments around window openings
  for (const sz of [-1, 1]) {
    const zW = sz * Z;
    let x = -X;
    const wins = []; for (let wx = -X + 4; wx < X - 2; wx += WIN.every) wins.push(wx);
    const seg = (x0, x1, y0, y1) => { const wd = x1 - x0, ht = y1 - y0; if (wd <= 0 || ht <= 0) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), brick(wd / 2.4, ht / 2.4)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, zW); m.rotation.y = sz > 0 ? Math.PI : 0; m.receiveShadow = true; S.add(m); };
    for (const wx of wins) {
      seg(x, wx - WIN.w / 2, 0, H);
      seg(wx - WIN.w / 2, wx + WIN.w / 2, 0, WIN.y); seg(wx - WIN.w / 2, wx + WIN.w / 2, WIN.y + WIN.h, H);
      // steel window grid + light beyond
      for (let i = 0; i <= 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, WIN.h, 0.1), steel); b.position.set(wx - WIN.w / 2 + i * WIN.w / 3, WIN.y + WIN.h / 2, zW); S.add(b); }
      for (let j = 0; j <= 6; j++) { const b = new THREE.Mesh(new THREE.BoxGeometry(WIN.w, 0.06, 0.1), steel); b.position.set(wx, WIN.y + j * WIN.h / 6, zW); S.add(b); }
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.5, 0.9), transparent: true, opacity: 0.85, fog: false }));
      pane.position.set(wx, WIN.y + WIN.h / 2, zW + sz * 0.05); pane.rotation.y = sz > 0 ? Math.PI : 0; S.add(pane);
      if (sz < 0) { // moonlight shafts through the north windows
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(WIN.w * 0.9, WIN.h * 0.9, 12, 1, 1, 1), beamMaterial(time, { color: 0x9fb8ff, intensity: 0.5 }));
        shaft.geometry.translate(0, 0, 6); shaft.position.set(wx, WIN.y + WIN.h / 2, zW); shaft.rotation.x = 0.75; S.add(shaft);
      }
      x = wx + WIN.w / 2;
    }
    seg(x, X, 0, H);
  }
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(Z * 2, H), brick(Z / 1.2, H / 2.4)); m.position.set(sx * X, H / 2, 0); m.rotation.y = -sx * Math.PI / 2; m.receiveShadow = true; S.add(m); }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2), new THREE.MeshStandardMaterial({ color: 0x0d0c0c, roughness: 0.9 }));
  roof.rotation.x = Math.PI / 2; roof.position.y = H; S.add(roof);
  // skylight strip
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(X * 1.6, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.35, 0.7), fog: false }));
  sky.rotation.x = Math.PI / 2; sky.position.y = H - 0.02; S.add(sky);

  /* ---------- steel structure ---------- */
  const colGeo = new THREE.BoxGeometry(0.5, H, 0.5);
  for (let x = -X + 4; x <= X - 4; x += 8) for (const z of [-Z + 3, Z - 3]) {
    const c = new THREE.Mesh(colGeo, steel); c.position.set(x, H / 2, z); c.castShadow = true; S.add(c);
    w.colliders.push({ type: 'box', minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 });
  }
  for (let x = -X + 4; x <= X - 4; x += 8) { // roof trusses
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, Z * 2), steel); top.position.set(x, H - 0.4, 0); S.add(top);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, Z * 2 - 6), steel); bot.position.set(x, H - 2.6, 0); S.add(bot);
    for (let k = -4; k <= 4; k++) { const diag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), steel); diag.position.set(x, H - 1.5, k * 1.9); diag.rotation.x = (k % 2 ? 1 : -1) * 0.6; S.add(diag); }
  }
  // gantry crane rail along the hall
  for (const z of [-Z + 3, Z - 3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(X * 2, 0.5, 0.5), steel); r.position.set(0, H - 3.2, z); S.add(r); }
  const crane = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, Z * 2 - 6), new THREE.MeshStandardMaterial({ color: 0xd8a020, metalness: 0.5, roughness: 0.5 }));
  crane.position.set(-6, H - 2.7, 0); S.add(crane);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5, 6), steel); hook.position.set(-6, H - 5.4, 1); S.add(hook);
  w.updaters.push((t) => { crane.position.x = Math.sin(t * 0.12) * 9; hook.position.x = crane.position.x; });

  // catwalk along the back (south) wall, rusty grate floor + railing
  const walk = new THREE.Mesh(new THREE.BoxGeometry(X * 2 - 1, 0.08, 2.2), rust); walk.position.set(0, 5, Z - 1.1); walk.castShadow = true; S.add(walk);
  for (const zz of [Z - 2.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(X * 2 - 1, 0.06, 0.06), steel); rail.position.set(0, 6.05, zz); S.add(rail);
    const mid = rail.clone(); mid.position.y = 5.55; S.add(mid);
    for (let x = -X + 1; x < X; x += 1.6) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.05), steel); p.position.set(x, 5.55, zz); S.add(p); }
  }
  for (let x = -X + 2; x < X; x += 5) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 2.2), steel); br.position.set(x, 4.7, Z - 1.1); S.add(br); }

  /* ---------- the build bay: a hover-car on a turntable, welded by robot arms ---------- */
  const bay = new THREE.Group(); bay.position.set(2, 0, -1); S.add(bay);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.3, 64), new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.8, roughness: 0.35 })); plinth.position.y = 0.15; plinth.receiveShadow = true; bay.add(plinth);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.25, 0.05, 6, 128), emissive(0xffb36b, 5)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.31; bay.add(ring);
  const car = new THREE.Group(); car.position.y = 1.4; bay.add(car);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x9a1b28, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 3.0, 8, 24), paint); shell.rotation.z = Math.PI / 2; shell.scale.set(0.55, 1, 1); shell.castShadow = true; car.add(shell);
  const canopyG = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x0a1420, metalness: 0.2, roughness: 0.02, transparent: true, opacity: 0.75, clearcoat: 1 }));
  canopyG.scale.set(1.6, 0.6, 0.85); canopyG.position.set(0.3, 0.35, 0); car.add(canopyG);
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.6, 24), new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.9, roughness: 0.3 })); pod.rotation.z = Math.PI / 2; pod.position.set(-0.6, -0.25, s * 1.15); car.add(pod);
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 32), emissive(0x35e0ff, 8)); glowRing.rotation.y = Math.PI / 2; glowRing.position.set(-1.42, -0.25, s * 1.15); car.add(glowRing);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.7), paint); fin.position.set(-1.2, 0.2, s * 0.7); fin.rotation.x = s * 0.4; car.add(fin);
  }
  const unfinished = new THREE.Mesh(new THREE.CapsuleGeometry(0.92, 3.0, 4, 12), hologramMaterial(time, { color: 0xffb36b, intensity: 1.2, opacity: 0.45 })); // the part still being built
  unfinished.rotation.z = Math.PI / 2; unfinished.scale.set(0.56, 1.02, 1.02); car.add(unfinished);
  const wire = new THREE.Mesh(new THREE.CapsuleGeometry(0.93, 3.0, 4, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.9, 0.4), wireframe: true, transparent: true, opacity: 0.35 }));
  wire.rotation.z = Math.PI / 2; wire.scale.set(0.565, 1.03, 1.03); car.add(wire);
  w.colliders.push({ type: 'circle', x: 2, z: -1, r: 4.4 });

  // two robot arms
  const armMat = new THREE.MeshStandardMaterial({ color: 0xe8a018, metalness: 0.4, roughness: 0.45 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x202226, metalness: 0.9, roughness: 0.3 });
  const arms = [];
  for (const s of [-1, 1]) {
    const base = new THREE.Group(); base.position.set(2 + s * 1.2, 0, -1 + s * 3.4); S.add(base);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 24), jointMat); foot.position.y = 0.25; foot.castShadow = true; base.add(foot);
    const yaw = new THREE.Group(); yaw.position.y = 0.5; base.add(yaw);
    const shoulder = new THREE.Group(); shoulder.position.y = 0.3; yaw.add(shoulder);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.0, 0.35), armMat); upper.position.y = 1.0; upper.castShadow = true; shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = 2.0; shoulder.add(elbow);
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), jointMat));
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.7, 0.26), armMat); fore.position.y = 0.85; fore.castShadow = true; elbow.add(fore);
    const tip = new THREE.Group(); tip.position.y = 1.75; elbow.add(tip);
    tip.add(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 12), jointMat));
    const torch = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), emissive(0xbfe8ff, 30)); torch.position.y = 0.2; tip.add(torch);
    const light = new THREE.PointLight(0x9fd8ff, 0, 10, 2); light.position.y = 0.3; tip.add(light);
    arms.push({ s, yaw, shoulder, elbow, tip, torch, light });
    w.colliders.push({ type: 'circle', x: base.position.x, z: base.position.z, r: 0.7 });
  }
  // welding sparks
  const SP = 220, spGeo = new THREE.BufferGeometry(), spPos = new Float32Array(SP * 3), spVel = new Float32Array(SP * 3), spLife = new Float32Array(SP);
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ color: new THREE.Color(4, 2.2, 0.8), size: 0.06, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false; S.add(sparks);
  const tipW = new THREE.Vector3(); let spawnI = 0;
  w.updaters.push((t, dt) => {
    car.rotation.y = t * 0.15; ring.material.emissiveIntensity = 4 + Math.sin(t * 2) * 1.5;
    unfinished.material.uniforms.uOpacity.value = 0.35 + 0.15 * Math.sin(t * 1.3);
    for (const a of arms) {
      const ph = t * 0.7 + (a.s > 0 ? 0 : 2.1);
      a.yaw.rotation.y = -a.s * Math.PI / 2 + Math.sin(ph * 0.5) * 0.45;   // face the car, sweep along it
      a.shoulder.rotation.z = 0.55 + Math.sin(ph) * 0.12; a.shoulder.rotation.x = 0;
      a.elbow.rotation.z = 1.35 + Math.sin(ph * 1.3) * 0.18;
      const welding = Math.sin(ph * 2.3) > 0.1;
      a.torch.visible = welding;
      a.light.intensity = welding ? 25 + Math.random() * 35 : 0;
      if (welding) {
        a.torch.getWorldPosition(tipW);
        for (let k = 0; k < 6; k++) {
          const i = spawnI++ % SP; spPos.set([tipW.x, tipW.y, tipW.z], i * 3);
          spVel.set([(Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4], i * 3); spLife[i] = 0.6 + Math.random() * 0.6;
        }
      }
    }
    for (let i = 0; i < SP; i++) {
      if (spLife[i] <= 0) { spPos[i * 3 + 1] = -100; continue; }
      spLife[i] -= dt; spVel[i * 3 + 1] -= 9.8 * dt;
      spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt;
      if (spPos[i * 3 + 1] < 0.02) { spPos[i * 3 + 1] = 0.02; spVel[i * 3 + 1] *= -0.3; spVel[i * 3] *= 0.6; spVel[i * 3 + 2] *= 0.6; }
    }
    spGeo.attributes.position.needsUpdate = true;
  });
  // holographic blueprint above the bay
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), hologramMaterial(time, { color: 0x35e0ff, intensity: 1.0, opacity: 0.55 }));
  bp.position.set(2, 6.2, -1); S.add(bp);
  w.updaters.push((t, dt, cam) => bp.lookAt(cam.position.x, bp.position.y, cam.position.z));

  /* ---------- lighting ---------- */
  S.add(new THREE.HemisphereLight(0x9fb4ff, 0x2a1a10, 0.35));
  const pend = [];
  for (let x = -X + 4; x <= X - 4; x += 8) for (const z of [-4, 4]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.45, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a3a2a, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }));
    shade.position.set(x, H - 3.4, z); S.add(shade);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 3.2, 4), steel); cord.position.set(x, H - 1.75, z); S.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), emissive(0xffd09a, 12)); bulb.position.set(x, H - 3.62, z); S.add(bulb);
    const l = new THREE.PointLight(0xffc888, 26, 16, 1.7); l.position.set(x, H - 3.8, z); S.add(l); pend.push(l);
    addFloorGlow(S, glow, x, z, 7, 0xffb36b, 0.18);
  }
  if (quality.shadows) { const key = new THREE.SpotLight(0xffd8a8, 260, 30, 0.7, 0.6, 1.6); key.position.set(2, H - 0.6, -1); key.target.position.set(2, 0, -1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; S.add(key, key.target); }
  w.updaters.push((t) => { pend[3].intensity = Math.sin(t * 23) > -0.6 ? 26 : 4; });   // one tired bulb flickers

  /* ---------- props (your models, loaded on first visit) ---------- */
  const PROPS = [
    ['wooden_picnic_table', -11, 0, 5.5, Math.PI / 2, 1, true],            // the crew's break table
    ['brass_goblets', -11, 0.76, 5.5, 0.3, 1, false],
    ['standing_chalkboard_01', -7.5, 0, 7.2, -0.5, 1, true],
    ['industrial_wall_lamp', -X + 0.03, 3.2, -4, Math.PI / 2, 1.5, false],
    ['industrial_wall_lamp', -X + 0.03, 3.2, 4, Math.PI / 2, 1.5, false],
    ['industrial_wall_lamp', X - 0.03, 3.2, -4, -Math.PI / 2, 1.5, false],
    ['industrial_wall_lamp', X - 0.03, 3.2, 4, -Math.PI / 2, 1.5, false],
    ['security_camera_01', X - 0.2, 8, Z - 0.2, -Math.PI * 0.75, 1.4, false],
    ['security_camera_01', -X + 0.2, 8, -Z + 0.2, Math.PI * 0.25, 1.4, false],
    ['potted_plant_02', -X + 1, 0, -Z + 1, 0, 1.3, true],
    ['wooden_table_02', 11.5, 0, 6.8, 0, 1.4, true],                        // tool bench
    ['alarm_clock_01', 11.0, 1.0, 6.7, 0.3, 1.2, false],
  ];
  let loaded = false;
  w.load = () => {
    if (loaded) return; loaded = true;
    const L = new GLTFLoader(), cache = {};
    const get = (n) => (cache[n] ??= new Promise((res, rej) => L.load(`assets/models/${n}.glb`, (g) => res(g.scene), undefined, rej)));
    for (const [name, x, y, z, ry, sc, collide] of PROPS) get(name).then((src) => {
      const o = src.clone(true);
      o.traverse((c) => { if (c.name.startsWith('wdg')) c.visible = false; if (c.isMesh) { c.castShadow = c.receiveShadow = true; } });
      o.scale.setScalar(sc); o.rotation.y = ry; o.position.set(x, y, z); S.add(o);
      if (collide) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); w.colliders.push({ type: 'box', minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }); }
    }).catch((e) => console.warn('model failed', name, e));
    // wooden crates stacked by the wall
    const crateMat = new THREE.MeshStandardMaterial({ ...pbrSet('wooden_floor_01', 0.5, 0.5), roughness: 0.8 });
    [[12.5, -8, 0], [13.9, -8, 0], [12.5, -6.6, 0], [13.2, -7.3, 1.3], [-13.5, -7.5, 0], [-13.5, -6.1, 0], [-13.5, -6.8, 1.3]].forEach(([x, z, y]) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), crateMat); c.position.set(x, y + 0.65, z); c.rotation.y = (x * z) % 0.3; c.castShadow = c.receiveShadow = true; S.add(c);
      if (y === 0) w.colliders.push({ type: 'box', minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7 });
    });
  };

  /* ---------- exit + interactions ---------- */
  const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), energyDoorMaterial(time, { color: 0xffb36b })); door.position.set(-X + 0.06, 1.5, 0); door.rotation.y = Math.PI / 2; S.add(door);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 0.12), emissive(0xffb36b, 5)); p.position.set(-X + 0.08, 1.6, s * 3.05); S.add(p); }
  w.interactables.push(
    { pos: new THREE.Vector3(-X + 0.8, 1.7, 0), radius: 3.2, label: 'Return to the Grand Concourse', action: { type: 'goto', world: 'hub', spawn: 'door-s4' }, door: door.material },
    { pos: new THREE.Vector3(2, 1.7, -1), radius: 6.5, label: 'Inspect the hover-car', action: { type: 'toast', text: 'Prototype HC-7 "Ember". 63% assembled. Do not touch the welders.' } },
    { pos: new THREE.Vector3(-7.5, 1.7, 7.2), radius: 2.5, label: 'Read the chalkboard', action: { type: 'toast', text: 'SHIFT 3: finish the thrusters. Whoever keeps eating the crew’s snacks — we know.' } },
  );
  w.bounds.push({ type: 'box', minX: -X + 0.4, maxX: X - 0.4, minZ: -Z + 0.4, maxZ: Z - 0.4 });
  w.spawns.entry = { pos: [-X + 2.5, 0, 0], yaw: -Math.PI / 2 + 0.15 };
  w.locate = () => 'The Foundry';
  useHDRI(ctx, w, 'assets/hdri/glass_passage_1k.hdr', { intensity: 0.2 });
  return w;
}
