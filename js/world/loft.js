// Sector 03, "The Loft": a warm, old-world apartment inside the neon city.
// Furniture is real photo-scanned 3D models (Poly Haven, CC0), loaded the first time you approach.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { baseWorld, useHDRI, emissive } from './common.js';
import { buildingMaterial, hologramMaterial, energyDoorMaterial } from '../engine/shaders.js';
import { pbrSet, facades } from '../engine/textures.js';

const X = 9, Z = 7, H = 5.2;            // half-width, half-depth, ceiling height
const WIN = { w: 11, h: 3.4, y: 1.0 };   // the big north window

export function createLoft(ctx) {
  const { time, quality } = ctx;
  const w = baseWorld(ctx, { name: 'The Loft', fog: 0x0b0720, fogDensity: 0.0045, dust: { color: 0x8a7050, size: 14, count: 300, box: new THREE.Vector3(18, 6, 14) } });
  const S = w.scene;

  /* ---------- shell: wood floor, brick walls, beamed ceiling ---------- */
  const floorT = pbrSet('wooden_floor_01', X, Z);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2), new THREE.MeshStandardMaterial({ ...floorT, roughness: 0.6, envMapIntensity: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);

  const wall = (len, rx, ry) => { const t = pbrSet('exterior_wall_cladding_02', rx, ry); return new THREE.MeshStandardMaterial({ ...t, color: 0xd8c8c0, roughness: 0.85, envMapIntensity: 0.4 }); };
  const addWall = (wdt, hgt, x, y, z, rotY, rx, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, hgt), wall(wdt, rx ?? wdt / 2, ry ?? hgt / 2));
    m.position.set(x, y, z); m.rotation.y = rotY; m.receiveShadow = true; S.add(m); return m;
  };
  addWall(Z * 2, H, -X, H / 2, 0, Math.PI / 2);          // west
  addWall(Z * 2, H, X, H / 2, 0, -Math.PI / 2);          // east
  addWall(X * 2, H, 0, H / 2, Z, Math.PI);               // south
  // north wall with the window opening
  const side = (X * 2 - WIN.w) / 2;
  addWall(side, H, -X + side / 2, H / 2, -Z, 0);
  addWall(side, H, X - side / 2, H / 2, -Z, 0);
  addWall(WIN.w, WIN.y, 0, WIN.y / 2, -Z, 0, WIN.w / 2, WIN.y / 2);
  addWall(WIN.w, H - WIN.y - WIN.h, 0, WIN.y + WIN.h + (H - WIN.y - WIN.h) / 2, -Z, 0, WIN.w / 2, (H - WIN.y - WIN.h) / 2);

  const ceilT = pbrSet('wooden_floor_01', X / 2, Z / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2), new THREE.MeshStandardMaterial({ ...ceilT, color: 0x6a5a4a, roughness: 0.8 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; S.add(ceil);
  const beamMat = new THREE.MeshStandardMaterial({ ...pbrSet('wooden_floor_01', 0.3, 4), color: 0x5a4030, roughness: 0.7 });
  for (let x = -X + 2; x <= X - 2; x += 3.2) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, Z * 2), beamMat); b.position.set(x, H - 0.22, 0); b.castShadow = true; S.add(b); }
  // skirting
  const skirt = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.5 });
  for (const [wd, x, z, r] of [[Z * 2, -X + 0.03, 0, Math.PI / 2], [Z * 2, X - 0.03, 0, Math.PI / 2], [X * 2, 0, Z - 0.03, 0]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(wd, 0.14, 0.04), skirt); s.position.set(x, 0.07, z); s.rotation.y = r; S.add(s); }

  /* ---------- the factory window and the city beyond ---------- */
  const steel = new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.85, roughness: 0.35 });
  const bar = (wd, ht, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(wd, ht, 0.12), steel); b.position.set(x, y, -Z); S.add(b); };
  for (let i = 0; i <= 6; i++) bar(0.08, WIN.h, -WIN.w / 2 + i * WIN.w / 6, WIN.y + WIN.h / 2);
  for (let j = 0; j <= 3; j++) bar(WIN.w, 0.08, 0, WIN.y + j * WIN.h / 3);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(WIN.w + 0.3, 0.08, 0.5), new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.5 })); sill.position.set(0, WIN.y, -Z + 0.2); S.add(sill);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), new THREE.MeshPhysicalMaterial({ color: 0x9fb6d0, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.12, envMapIntensity: 1.5 }));
  glass.position.set(0, WIN.y + WIN.h / 2, -Z - 0.02); S.add(glass);
  // skyline outside (same procedural towers as the city)
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMaterial(time, { color: 0x080c18, lit: 0.45, win: [2.2, 3.2], band: 0, metalness: 0.2, roughness: 0.75, facade: facades().tiles.set, facadeScale: 3, washTop: 60 }), 160);
  const d = new THREE.Object3D(); let n = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  while (n < 160) {
    const x = (rnd() - 0.5) * 500, z = -40 - rnd() * 320; if (Math.abs(x) < 12 && z > -60) continue;
    const h = 40 + rnd() * 200; d.position.set(x, -80 + h / 2, z); d.scale.set(12 + rnd() * 20, h, 12 + rnd() * 20); d.updateMatrix(); city.setMatrixAt(n++, d.matrix);
  }
  S.add(city);
  // the Spire's beam in the distance
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 500, 16, 1, true), hologramMaterial(time, { color: 0x6fd8ff, intensity: 0.8, opacity: 0.5, scan: 0 }));
  beam.position.set(60, 200, -260); S.add(beam);
  // neon spill through the window
  const neon = new THREE.SpotLight(0xb05cff, 40, 30, 0.9, 0.8, 1.5); neon.position.set(-3, 4.5, -Z - 4); neon.target.position.set(0, 0, 2); S.add(neon, neon.target);
  const neon2 = new THREE.SpotLight(0x35e0ff, 30, 30, 0.9, 0.8, 1.5); neon2.position.set(4, 3, -Z - 4); neon2.target.position.set(3, 0, 3); S.add(neon2, neon2.target);

  /* ---------- warm lighting ---------- */
  S.add(new THREE.HemisphereLight(0xffe2c0, 0x1a1010, 0.35));
  const chandLight = new THREE.PointLight(0xffc27a, 30, 14, 1.6); chandLight.position.set(-3.5, H - 1.4, -2.5);
  if (quality.shadows) { chandLight.castShadow = true; chandLight.shadow.mapSize.set(1024, 1024); chandLight.shadow.bias = -0.002; chandLight.shadow.radius = 4; }
  S.add(chandLight);
  const lampLights = [[-X + 0.25, 2.3, 3.2], [X - 0.25, 2.3, -3.5], [X - 0.25, 2.3, 3.8]].map(([x, y, z]) => { const l = new THREE.PointLight(0xffb066, 8, 7, 1.8); l.position.set(x + Math.sign(-x) * 0.35, y - 0.1, z); S.add(l); return l; });
  w.updaters.push((t) => { chandLight.intensity = 30 + Math.sin(t * 7) * 0.6 + Math.sin(t * 13) * 0.4; });

  /* ---------- furniture (lazy-loaded) ---------- */
  // [model, x, y, z, rotationY, scale, collides]
  const LAYOUT = [
    ['GothicBed_01', -X + 1.1, 0, 2.6, Math.PI / 2, 1, true],
    ['treasure_chest', -X + 2.75, 0, 2.6, Math.PI / 2, 1, true],
    ['fancy_picture_frame_01', -X + 0.04, 2.5, 2.6, Math.PI / 2, 1.8, false],
    ['industrial_wall_lamp', -X + 0.02, 2.3, 4.4, Math.PI / 2, 1, false],
    ['vintage_wooden_drawer_01', -X + 0.6, 0, -2.4, Math.PI / 2, 1, true],
    ['book_encyclopedia_set_01', -X + 0.6, 1.01, -2.6, Math.PI / 2, 1, false],
    ['alarm_clock_01', -X + 0.6, 1.01, -1.6, Math.PI / 2 - 0.3, 1.3, false],
    ['wooden_table_02', -3.5, 0, -2.5, 0, 1.1, true],
    ['brass_goblets', -3.5, 0.78, -2.5, 0.4, 1, false],
    ['Chandelier_02', -3.5, H - 1.7, -2.5, 0, 1.2, false],
    ['sofa_03', 3.6, 0, 1.6, Math.PI, 1, true],
    ['coffee_table_round_01', 3.6, 0, -0.2, 0, 0.85, true],
    ['sofa_02', X - 0.75, 0, -1.2, -Math.PI / 2, 1, true],
    ['ceiling_fan', 3.6, H - 0.52, 0.6, 0, 1, false],
    ['dartboard', X - 0.03, 1.73, 4.2, -Math.PI / 2, 1, false],
    ['industrial_wall_lamp', X - 0.02, 2.3, -3.5, -Math.PI / 2, 1, false],
    ['industrial_wall_lamp', X - 0.02, 2.3, 3.0, -Math.PI / 2, 1, false],
    ['standing_chalkboard_01', 1.2, 0, -Z + 1.3, 0.25, 1, true],
    ['potted_plant_02', -WIN.w / 2 - 0.7, 0, -Z + 0.7, 0, 1.6, true],
    ['potted_plant_02', WIN.w / 2 + 0.7, 0, -Z + 0.7, 1.4, 1.4, true],
    ['security_camera_01', X - 0.15, H - 0.35, -Z + 0.15, -Math.PI * 0.75, 1, false],
  ];
  let loaded = false, fanBlades = null, clock = null;
  w.load = () => {
    if (loaded) return; loaded = true;
    const L = new GLTFLoader(), cache = {};
    const get = (name) => (cache[name] ??= new Promise((res, rej) => L.load(`assets/models/${name}.glb`, (g) => res(g.scene), undefined, rej)));
    LAYOUT.forEach(([name, x, y, z, ry, sc, collide], i) => get(name).then((src) => {
      const o = cache[name].used ? src.clone(true) : src; cache[name].used = true;
      o.traverse((c) => {
        if (c.name.startsWith('wdg')) c.visible = false;               // Blender rig widgets
        if (c.isMesh) { c.castShadow = c.receiveShadow = true; if (c.material) c.material.envMapIntensity = 0.7; }
      });
      o.scale.setScalar(sc); o.rotation.y = ry; o.position.set(x, y, z); S.add(o);
      if (name === 'ceiling_fan') fanBlades = o;
      if (name === 'alarm_clock_01') clock = o;
      if (name === 'Chandelier_02') o.traverse((c) => { if (c.isMesh && c.material) { c.material = c.material.clone(); c.material.emissive = new THREE.Color(0xffb060); c.material.emissiveIntensity = 0.25; } });
      if (collide) {
        o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o);
        w.colliders.push({ type: 'box', minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
      }
    }).catch((e) => console.warn('model failed', name, e)));
  };
  // spin the fan, and keep the clock on real time
  w.updaters.push((t, dt) => {
    if (fanBlades) fanBlades.rotation.y += dt * 2.2;
    if (clock) {
      const now = new Date(), s = now.getSeconds() + now.getMilliseconds() / 1000, m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
      clock.traverse((c) => {
        if (c.name === 'alarm_clock_01_second_hand') c.rotation.z = -s / 60 * Math.PI * 2;
        if (c.name === 'alarm_clock_01_minute_hand') c.rotation.z = -m / 60 * Math.PI * 2;
        if (c.name === 'alarm_clock_01_hour_hand') c.rotation.z = -h / 12 * Math.PI * 2;
      });
    }
  });

  /* ---------- exit + interactions ---------- */
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), energyDoorMaterial(time, { color: 0x8a7dff })); door.position.set(-X + 3.2, 1.6, Z - 0.05); door.rotation.y = Math.PI; S.add(door);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.12), emissive(0x8a7dff, 5)); p.position.set(-X + 3.2 + s * 1.25, 1.7, Z - 0.06); S.add(p); }
  w.interactables.push(
    { pos: new THREE.Vector3(-X + 3.2, 1.7, Z - 0.5), radius: 3, label: 'Return to the Grand Concourse', action: { type: 'goto', world: 'hub', spawn: 'door-s3' }, door: door.material },
    { pos: new THREE.Vector3(-X + 2.75, 1.7, 2.6), radius: 2.2, label: 'Open the chest', action: { type: 'toast', text: 'Locked tight. Someone must have the key…' } },
    { pos: new THREE.Vector3(0, 1.7, -Z + 1.2), radius: 3.2, label: 'Look out at the city', action: { type: 'toast', text: 'The Spire hums on the horizon. The city never sleeps.' } },
  );
  w.bounds.push({ type: 'box', minX: -X + 0.3, maxX: X - 0.3, minZ: -Z + 0.5, maxZ: Z - 0.3 });
  w.spawns.entry = { pos: [-X + 3.2, 0, Z - 1.6], yaw: -0.55 };
  w.locate = () => 'The Loft';
  useHDRI(ctx, w, 'assets/hdri/glasshouse_interior_1k.hdr', { intensity: 0.25 });
  return w;
}
