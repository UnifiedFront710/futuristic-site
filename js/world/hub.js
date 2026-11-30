// The hub: Central Plaza + the Grand Concourse lined with towers and doors.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { baseWorld, bakeEnvironment, emissive, addFloorGlow } from './common.js';
import { addWetRoad, addGroundFog } from './weather.js';
import { buildingMaterial, hologramMaterial, energyDoorMaterial, flowLineMaterial, ringDecalMaterial, beamMaterial, MOON_DIR } from '../engine/shaders.js';
import { panelFloor, glowTexture, signTexture, pbrSet, facades } from '../engine/textures.js';

export const DOORS = [
  { id: 'command', side: -1, slot: 0, title: 'COMMAND NEXUS', sub: 'Messages · Comms', color: 0x35e0ff, world: 'command' },
  { id: 'news', side: 1, slot: 0, title: 'PRISM NEWSROOM', sub: 'World · USA · Markets', color: 0xff4fd8, world: 'news' },
  { id: 's3', side: -1, slot: 1, title: 'THE LOFT', sub: 'Residence · Sector 03', color: 0xffb36b, world: 'loft' },
  { id: 's4', side: 1, slot: 1, title: 'THE FOUNDRY', sub: 'Workshop · Sector 04', color: 0xffb36b, world: 'foundry', factory: true },
  { id: 's5', side: -1, slot: 2, title: 'SECTOR 05', sub: 'Sealed · coming soon', color: 0x4dffa6 },
  { id: 's6', side: 1, slot: 2, title: 'SECTOR 06', sub: 'Sealed · coming soon', color: 0x35e0ff },
  { id: 's7', side: -1, slot: 3, title: 'SECTOR 07', sub: 'Sealed · coming soon', color: 0xff4fd8 },
  { id: 's8', side: 1, slot: 3, title: 'SECTOR 08', sub: 'Sealed · coming soon', color: 0x8a7dff },
];
const FRONT = 24;                         // distance of building facades from the centerline
const slotZ = (s) => -62 - s * 48;        // door positions along the concourse
const END_Z = -232;                        // end of the walkable concourse
const PLAZA_R = 36;

export function createHub(ctx) {
  const { time, quality } = ctx;
  const w = baseWorld(ctx, { name: 'Grand Concourse', fogDensity: 0.0042, dust: { color: 0xa9d8ff, count: 1600 } });
  const S = w.scene;
  S.fog.density = 0.0032;
  const glow = glowTexture();

  /* ---------- lighting ---------- */
  S.add(new THREE.HemisphereLight(0x6f7dff, 0x120818, 0.55));
  const moon = new THREE.DirectionalLight(0xc8d6ff, 1.6);
  moon.castShadow = quality.shadows;
  if (quality.shadows) {
    moon.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    const sc = moon.shadow.camera; sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 1; sc.far = 400;
    moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.6; moon.shadow.radius = 3;
  }
  S.add(moon, moon.target);
  w.updaters.push((t, dt, cam) => { moon.target.position.set(cam.position.x, 0, cam.position.z); moon.position.copy(moon.target.position).addScaledVector(MOON_DIR, 200); });

  /* ---------- ground: elevated platform over the city ---------- */
  const tiles = panelFloor({ tiles: 4, base: [13, 16, 27], seed: 11, quality: quality.name });
  for (const t of [tiles.map, tiles.normalMap, tiles.roughnessMap]) t.repeat.set(15, 37.5);
  const floorMat = new THREE.MeshStandardMaterial({ map: tiles.map, normalMap: tiles.normalMap, roughnessMap: tiles.roughnessMap, metalness: 0.55, roughness: 0.55, envMapIntensity: 1.2 });
  floorMat.normalScale.set(0.8, 0.8);
  // the concourse street: photo-scanned cobblestone, made rain-slick (low roughness) to catch the neon
  // sidewalks: photo-scanned concrete pavement (1.8 m slabs), a little damp
  const walk = pbrSet('concrete_pavement', 120 / 1.8, 300 / 1.8);
  const streetMat = new THREE.MeshStandardMaterial({ ...walk, color: 0xa8acbc, metalness: 0.05, roughness: 0.55, envMapIntensity: 1.6 });
  const plat = new THREE.Mesh(new THREE.BoxGeometry(120, 6, 300), streetMat);
  plat.position.set(0, -3, -150); plat.receiveShadow = true; S.add(plat);
  // plaza disc extends past the platform toward the city edge
  // the plaza: weathered concrete paving, a little damp so it catches the light
  const paving = pbrSet('square_floor_patern_01', 24, 24);
  const plazaMat = new THREE.MeshStandardMaterial({ ...paving, color: 0xb0b4c4, metalness: 0.05, roughness: 0.5, envMapIntensity: 1.8 });
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA_R + 4, PLAZA_R + 1, 6, 96), plazaMat);
  plaza.position.set(0, -2.99, 0); plaza.receiveShadow = true; S.add(plaza);
  // glowing platform edges
  const edgeMat = emissive(0x35e0ff, 4);
  const edgeRing = new THREE.Mesh(new THREE.TorusGeometry(PLAZA_R + 4, 0.12, 8, 160), edgeMat); edgeRing.rotation.x = Math.PI / 2; edgeRing.position.y = 0.02; S.add(edgeRing);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 300), edgeMat); e.position.set(sx * 60, 0, -150); S.add(e); }

  /* ---------- plaza decal + crystal monument ---------- */
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(PLAZA_R * 2, PLAZA_R * 2), ringDecalMaterial(time)); decal.rotation.x = -Math.PI / 2; decal.position.y = 0.04; S.add(decal);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 0.8, 64), new THREE.MeshStandardMaterial({ color: 0x0a0f1e, metalness: 0.9, roughness: 0.2 }));
  pedestal.position.y = 0.4; pedestal.castShadow = pedestal.receiveShadow = true; S.add(pedestal);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.06, 8, 96), emissive(0xff4fd8, 6)); pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 0.82; S.add(pedRing);
  const crystalMat = quality.transmission
    ? new THREE.MeshPhysicalMaterial({ color: 0xbfefff, metalness: 0, roughness: 0.05, transmission: 1, thickness: 2.5, ior: 1.6, iridescence: 1, iridescenceIOR: 1.3, emissive: 0x1a6cff, emissiveIntensity: 0.6, envMapIntensity: 2.5 })
    : new THREE.MeshPhysicalMaterial({ color: 0x6fd8ff, metalness: 0.2, roughness: 0.05, clearcoat: 1, iridescence: 1, emissive: 0x1a6cff, emissiveIntensity: 1.2, envMapIntensity: 2.5, transparent: true, opacity: 0.9 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), crystalMat); crystal.scale.set(1, 1.8, 1); crystal.position.y = 7; crystal.castShadow = true; S.add(crystal);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), emissive(0x9ff3ff, 10)); core.position.copy(crystal.position); S.add(core);
  const orbit = new THREE.Group(); orbit.position.y = 7; S.add(orbit);
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(3.4 + i * 0.9, 0.035, 8, 128), emissive(i === 1 ? 0xff4fd8 : 0x35e0ff, 5));
    r.rotation.set(Math.PI / 2 + i * 0.5, i * 0.8, 0); orbit.add(r);
  }
  const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.22), emissive(0xbff6ff, 6), 40); orbit.add(shards);
  const crystalLight = new THREE.PointLight(0x58c8ff, 220, 40, 2); crystalLight.position.y = 6; S.add(crystalLight);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3.2, 7, 48, 1, true), beamMaterial(time, { color: 0x58c8ff, intensity: 1.2 }));
  beam.position.y = 3.9; beam.rotation.x = Math.PI; S.add(beam);
  w.colliders.push({ type: 'circle', x: 0, z: 0, r: 4.2 });
  const dummy = new THREE.Object3D();
  w.updaters.push((t) => {
    crystal.rotation.y = t * 0.35; crystal.position.y = 7 + Math.sin(t * 0.8) * 0.35; core.position.y = crystal.position.y; core.rotation.y = -t;
    orbit.rotation.y = t * 0.12; orbit.children[0].rotation.z = t * 0.4; orbit.children[1].rotation.z = -t * 0.3; orbit.children[2].rotation.x = Math.PI / 2 + t * 0.2;
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2 + t * (0.2 + (i % 5) * 0.03), r = 4.6 + (i % 7) * 0.35;
      dummy.position.set(Math.cos(a) * r, Math.sin(t * 0.7 + i) * 1.2, Math.sin(a) * r); dummy.rotation.set(t + i, t * 0.5 + i, 0); dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
    crystalLight.intensity = 120 + Math.sin(t * 1.6) * 25;
  });

  /* ---------- picnic tables and plants around the plaza (your models) ---------- */
  {
    const L = new GLTFLoader();
    const put = (name, spots) => L.load(`assets/models/${name}.glb`, (g) => spots.forEach(([x, z, ry, sc]) => {
      const o = g.scene.clone(true); o.traverse((c) => { if (c.isMesh) c.castShadow = c.receiveShadow = true; });
      o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(sc); S.add(o);
      o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o);
      w.colliders.push({ type: 'box', minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
    }));
    put('wooden_picnic_table', [[-21, 14, 0.35, 1], [22, 12, -0.5, 1], [-14, 25, 1.2, 1]]);
    put('potted_plant_02', [[-25.5, 9, 0, 2.2], [26.5, 7, 1, 2.2], [-18, 28.5, 2, 2.2], [18, 27, 0.5, 2.4]]);
  }

  /* ---------- street furniture (Poly Haven models, loaded after the city appears) ---------- */
  {
    const L = new GLTFLoader(), R = mulberry(777);
    const place = (name, spots, { collide = true, glow = null } = {}) => L.load(`assets/models/${name}.glb`, (g) => spots.forEach(([x, y, z, ry, sc = 1]) => {
      const o = g.scene.clone(true);
      o.traverse((c) => {
        if (!c.isMesh) return; c.castShadow = c.receiveShadow = true;
        if (glow && /glass|bulb|light|lamp/i.test(c.material?.name || '')) { c.material = c.material.clone(); c.material.emissive = new THREE.Color(glow); c.material.emissiveIntensity = 2.2; }
      });
      o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); S.add(o);
      if (collide) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); w.colliders.push({ type: 'box', minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }); }
    }));
    // parked cars under covers, nose to tail along both curbs, between the entrances
    const cars = [];
    for (const sx of [-1, 1]) for (let s = 0; s < 4; s++) { const zc = slotZ(s) - 24; for (let k = 0; k < 2; k++) if (R() < 0.8) cars.push([sx * 5.4, 0, zc - 3 + k * 5.6 + R() * 0.6, (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.05]); }
    place('covered_car', cars);
    // concrete barriers closing the road before the gate
    place('concrete_road_barrier', [-5.6, -3.9, -2.2, 2.2, 3.9, 5.6].map((x) => [x, 0, END_Z + 2.5, (R() - 0.5) * 0.15]));
    // trash cans by every other street lamp, utility boxes against building fronts
    const cans = []; let li = 0;
    for (let z = -42; z > END_Z; z -= 24) for (const sx of [-1, 1]) if ((li++ % 3) === 0) cans.push([sx * 10.6, 0, z + 1.6, sx * Math.PI / 2 + R() * 0.4]);
    place('metal_trash_can', cans);
    place('utility_box_02', [0, 1, 2].flatMap((s) => [[-(FRONT - 0.5), 0, slotZ(s) - 11, Math.PI / 2], [FRONT - 0.5, 0, slotZ(s) + 12, -Math.PI / 2]]).filter((_, i) => i !== 3));
    // wall-mounted air conditioners above the shops (not on the factory)
    const ac = [];
    for (const d of DOORS) { if (d.factory) continue; const z = slotZ(d.slot), sx = d.side;
      for (let k = 0; k < 3; k++) ac.push([sx * (FRONT - 0.25), 6.4 + Math.floor(R() * 4) * 3.4, z + (R() < 0.5 ? -1 : 1) * (6 + R() * 8), -sx * Math.PI / 2]); }
    place('exterior_aircon_unit', ac, { collide: false });
    // the plaza: heritage lamp posts, a coffee cart and café tables
    place('street_lamp_01', [[-27, 0, 8, 0.6], [27, 0, 10, -0.6], [-20, 0, 27, 2.2], [20, 0, 26, -2.2]], { glow: 0xffc890 });
    place('CoffeeCart_01', [[14, 0, 21, -2.4]]);
    place('outdoor_table_chair_set_01', [[10, 0, 24, 0.3], [17.5, 0, 26.5, 1.1], [11.5, 0, 28.5, -0.6]]);
    for (const [x, z] of [[-27, 8], [27, 10], [-20, 27], [20, 26]]) addFloorGlow(S, glow, x, z, 8, 0xffc890, 0.5);
  }

  /* ---------- plaza pylons ring ---------- */
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x0b1020, metalness: 0.9, roughness: 0.25 });
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2; if (Math.abs(a - Math.PI * 1.5) < 0.5) continue; // gap toward the concourse (-z)
    const x = Math.cos(a) * (PLAZA_R + 1), z = Math.sin(a) * (PLAZA_R + 1);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 0.5), pylonMat); p.position.set(x, 2, z); p.castShadow = true; S.add(p); w.colliders.push({ type: 'circle', x, z, r: 0.4 });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.2, 0.52), emissive(i % 2 ? 0xff4fd8 : 0x35e0ff, 5)); l.position.set(x, 3.6, z); S.add(l);
    addFloorGlow(S, glow, x, z, 6, i % 2 ? 0xff4fd8 : 0x35e0ff, 0.35);
  }

  /* ---------- the Grand Concourse walkway ---------- */
  // the road: wet asphalt (3 m texture) that still mirrors the neon, just more softly
  const asphalt = pbrSet('asphalt_02', 14 / 3, (-END_Z - PLAZA_R + 30) / 3);
  const laneMat = new THREE.MeshStandardMaterial({ ...asphalt, color: 0x4a4c55, metalness: 0.1, roughness: 0.38, envMapIntensity: 1.6 });
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(14, -END_Z - PLAZA_R + 30), laneMat);
  lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.015, (END_Z - PLAZA_R) / 2 - 10); lane.receiveShadow = true; S.add(lane);
  const laneLen = -END_Z - PLAZA_R + 30;
  for (const [x, c, sp] of [[-7.2, 0x35e0ff, 0.5], [7.2, 0xff4fd8, 0.5]]) {   // LED strips set into the curbs
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x) > 5 ? 0.28 : 0.1, laneLen), flowLineMaterial(time, { color: c, speed: sp, density: laneLen / 14, base: Math.abs(x) > 5 ? 0.6 : 0.15 }));
    strip.rotation.x = -Math.PI / 2; strip.position.set(x, 0.03, lane.position.z); S.add(strip);
  }

  // after the rain: a mirror-wet road (High/Ultra) and mist drifting along the street
  if (quality.reflections) addWetRoad(ctx, S, { width: 14, length: laneLen, z: lane.position.z, normalMap: asphalt.normalMap });
  if (quality.fog) addGroundFog(ctx, S, { width: 48, length: laneLen + 30, z: lane.position.z - 10, density: 0.13 * quality.fog });
  if (quality.fog) addGroundFog(ctx, S, { width: 80, length: 80, z: 0, layers: 3, density: 0.09 * quality.fog });

  // granite curbs along both edges of the road
  const curbMat = new THREE.MeshStandardMaterial({ ...pbrSet('concrete_wall_008', laneLen / 2.7, 0.1), color: 0x9a9aa0, roughness: 0.75 });
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, laneLen), curbMat); c.position.set(sx * 7.0, 0.08, lane.position.z); c.receiveShadow = true; S.add(c); }
  // painted road markings: double yellow center line, dashed white lane lines (worn, slightly rough paint)
  const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const yellow = paint(0xb89a3a), white = paint(0xb8b8b0);
  for (const x of [-0.12, 0.12]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, laneLen), yellow); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.022, lane.position.z); S.add(m); }
  const nDash = Math.floor(laneLen / 9);
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 3), white, nDash * 2);
  { const o = new THREE.Object3D(); let k = 0;
    for (const x of [-3.5, 3.5]) for (let i = 0; i < nDash; i++) { o.position.set(x, 0.022, lane.position.z + laneLen / 2 - 4 - i * 9); o.rotation.set(-Math.PI / 2, 0, 0); o.updateMatrix(); dashes.setMatrixAt(k++, o.matrix); } }
  S.add(dashes);
  // rain puddles: soft-edged, irregular, glassy patches that pick up the neon and the lamps
  { const R = mulberry(4242);
    const blob = (seed) => {   // a noisy blob mask: opaque centre fading to ragged edges
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), r = mulberry(seed);
      c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 9; k++) {
        const x = 128 + (r() - 0.5) * 110, y = 128 + (r() - 0.5) * 70, rad = 30 + r() * 60;
        const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.6, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, 256, 256);
      }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t;
    };
    const masks = [11, 22, 33, 44].map(blob);
    const mats = masks.map((m) => new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.04, metalness: 0.0, envMapIntensity: 1.6, transparent: true, alphaMap: m, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 46; i++) {
      const m = new THREE.Mesh(geo, mats[i % 4]); const sz = 1.5 + R() * 4;
      m.rotation.set(-Math.PI / 2, 0, R() * Math.PI); m.scale.set(sz * 1.6, sz, 1);
      const onRoad = R() < 0.6, x = onRoad ? (R() - 0.5) * 12 : (R() < 0.5 ? -1 : 1) * (9 + R() * 12);
      m.position.set(x, 0.024, -36 - R() * (laneLen - 20)); m.receiveShadow = true; S.add(m);
    }
  }

  /* ---------- lamps along the concourse ---------- */
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x0c1222, metalness: 0.9, roughness: 0.3 });
  const lampGeo = new THREE.CylinderGeometry(0.09, 0.16, 7, 12), headGeo = new THREE.BoxGeometry(2.4, 0.12, 0.4);
  for (let z = -42; z > END_Z; z -= 24) for (const sx of [-1, 1]) {
    const x = sx * 9.5;
    const pole = new THREE.Mesh(lampGeo, lampMat); pole.position.set(x, 3.5, z); pole.castShadow = true; S.add(pole); w.colliders.push({ type: 'circle', x, z, r: 0.2 });
    const head = new THREE.Mesh(headGeo, lampMat); head.position.set(x - sx * 1.0, 7, z); S.add(head);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.25), emissive(0xffe6c8, 6)); bar.position.set(x - sx * 1.0, 6.93, z); S.add(bar);
    addFloorGlow(S, glow, x - sx * 1.5, z, 9, 0xffd8b0, 0.45);
  }

  /* ---------- buildings + doors ---------- */
  const palettes = [
    { color: 0x0b1222, warm: 0xffc98a, cool: 0xdce6ff, accent: 0x35e0ff },
    { color: 0x120c22, warm: 0xffb978, cool: 0xc8d6ff, accent: 0xff4fd8 },
    { color: 0x0a1418, warm: 0xffd8a0, cool: 0xe6f0ff, accent: 0x4dffa6 },
    { color: 0x0b1222, warm: 0xfff0d6, cool: 0xd2e2ff, accent: 0x35e0ff },   // offices: cooler, whiter light
  ];
  // every tower gets a real-world facade. Two city styles (chosen on the start screen):
  //  downtown: pale-stone and dark-panel offices among brick apartment blocks
  //  podiums:  tile, concrete and stone towers on older brick podiums
  const FC = facades();
  const STYLES = {
    downtown: [
      { f: FC.sandstoneWhite, clad: FC.concreteWall, win: [3.4, 3.8], lit: 0.45, p: 3 },
      { f: FC.redBrick, clad: FC.stone, win: [2.6, 3.4], lit: 0.3 },
      { f: FC.brick, clad: FC.sandstone, win: [2.8, 3.5], lit: 0.34, s: 1.7, ct: 7.5 },
      { f: FC.brick, win: [2.6, 3.4] },
      { f: FC.concreteWall, clad: FC.stone, win: [3.6, 3.8], lit: 0.42, p: 3 },
      { f: FC.plaster, clad: FC.oldBrick, win: [2.6, 3.4], lit: 0.32 },
      { f: FC.oldBrick, clad: FC.sandstone, win: [2.8, 3.5], lit: 0.28, tint: 1.1 },
      { f: FC.slate, clad: FC.concreteWall, win: [3.2, 3.6], lit: 0.4, tint: 2.2, p: 3 },
    ],
    podiums: [
      { f: FC.tiles, clad: FC.redBrick, win: [2.8, 3.5], lit: 0.38 },
      { f: FC.concreteWall, clad: FC.brick, win: [2.6, 3.5], lit: 0.32 },
      { f: FC.sandstone, clad: FC.oldBrick, win: [3.0, 3.6], lit: 0.3 },
      { f: FC.tiles, win: [2.6, 3.4] },
      { f: FC.stone, clad: FC.redBrick, win: [2.6, 3.4], lit: 0.34, tint: 0.95 },
      { f: FC.plaster, clad: FC.stone, win: [2.8, 3.5], lit: 0.28 },
      { f: FC.tiles, clad: FC.brick, win: [3.0, 3.6], lit: 0.4, s: 3.4, tint: 0.9 },
      { f: FC.concrete, clad: FC.oldBrick, win: [2.6, 3.5], lit: 0.34, s: 4.5 },
    ],
  };
  const looks = STYLES[ctx.cityStyle] ?? STYLES.downtown;
  const mats = looks.map((L, i) => buildingMaterial(time, { ...palettes[L.p ?? i % 3], metalness: 0.2, roughness: 0.7, lit: L.lit ?? 0.3 + (i % 3) * 0.05, band: 0, win: L.win,
    facade: L.f.set, facadeScale: L.s ?? L.f.scale, facadeTint: L.tint ?? 1, clad: L.clad?.set ?? null, cladScale: L.cs ?? L.clad?.scale ?? 2, cladTop: L.ct ?? 14, washTop: L.wash ?? 22, shopTop: 5.2 }));
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x070a14, metalness: 0.95, roughness: 0.22 });
  w.doors = {};
  DOORS.forEach((d, i) => {
    const z = slotZ(d.slot), sx = d.side, active = !!d.world;
    const g = new THREE.Group(); S.add(g);
    const mat = mats[i % mats.length];   // one look per building
    const H = 60 + ((i * 37) % 70), W = 32, D = 40;
    const add = (geo, m, x, y, zz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, zz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    let doorMat;
    if (d.factory) doorMat = buildFactory(ctx, w, g, d, z, sx, add);
    else {
    // main tower with setbacks
    add(new THREE.BoxGeometry(D, H, W), mat, sx * (FRONT + D / 2), H / 2, z);
    add(new THREE.BoxGeometry(D * 0.7, H * 0.45, W * 0.75), mat, sx * (FRONT + D * 0.6), H + H * 0.225, z + 2);
    add(new THREE.BoxGeometry(D * 0.35, H * 0.3, W * 0.4), mat, sx * (FRONT + D * 0.7), H * 1.45 + H * 0.15, z - 3);
    // real rooftops: parapets on every setback, HVAC plant on the lower roof, a water tank and a mast up top
    const R = mulberry(i * 31 + 7);
    roofDetail(g, sx * (FRONT + D / 2), H, z, D, W, R, { hvac: { x0: sx * (FRONT + 1.5), x1: sx * (FRONT + D * 0.25 - 1) } });
    roofDetail(g, sx * (FRONT + D * 0.6), H * 1.45, z + 2, D * 0.7, W * 0.75, R, {});
    roofDetail(g, sx * (FRONT + D * 0.7), H * 1.75, z - 3, D * 0.35, W * 0.4, R, { tank: true, mast: true });
    // vertical light fins on the facade
    for (const off of [-W / 2 + 1.5, W / 2 - 1.5]) {
      add(new THREE.BoxGeometry(1.2, H, 1.2), darkMetal, sx * (FRONT + 0.4), H / 2, z + off);
      add(new THREE.BoxGeometry(0.08, H - 14, 0.3), emissive(d.color, 5), sx * (FRONT - 0.25), H / 2 + 7, z + off);
    }
    // rooftop beacon
    const beacon = add(new THREE.SphereGeometry(0.6, 16, 8), emissive(0xff3355, 12), sx * (FRONT + D * 0.7), H * 1.75 + 0.8, z - 3);
    w.updaters.push((t) => { beacon.visible = Math.sin(t * 2 + i) > 0.3; });

    // grand portal: recess + frame + canopy + energy door
    add(new THREE.BoxGeometry(2, 11, 9), new THREE.MeshStandardMaterial({ color: 0x010204, metalness: 0.4, roughness: 0.8 }), sx * (FRONT - 0.2), 5.5, z);
    const frameMat = emissive(d.color, active ? 6 : 2.5);
    add(new THREE.BoxGeometry(1.2, 11.6, 0.5), darkMetal, sx * (FRONT - 0.7), 5.8, z - 4.8);
    add(new THREE.BoxGeometry(1.2, 11.6, 0.5), darkMetal, sx * (FRONT - 0.7), 5.8, z + 4.8);
    add(new THREE.BoxGeometry(0.15, 11, 0.12), frameMat, sx * (FRONT - 1.35), 5.5, z - 4.55);
    add(new THREE.BoxGeometry(0.15, 11, 0.12), frameMat, sx * (FRONT - 1.35), 5.5, z + 4.55);
    add(new THREE.BoxGeometry(0.15, 0.12, 9.2), frameMat, sx * (FRONT - 1.35), 11.05, z);
    // canopy
    const canopy = add(new THREE.BoxGeometry(8, 0.5, 14), darkMetal, sx * (FRONT - 4), 12.6, z);
    canopy.rotation.z = sx * 0.06;
    add(new THREE.BoxGeometry(7.6, 0.06, 0.12), emissive(d.color, 6), sx * (FRONT - 4), 12.3, z - 6.8);
    add(new THREE.BoxGeometry(7.6, 0.06, 0.12), emissive(d.color, 6), sx * (FRONT - 4), 12.3, z + 6.8);
    for (const off of [-6.4, 6.4]) { add(new THREE.CylinderGeometry(0.28, 0.4, 12.4, 16), darkMetal, sx * (FRONT - 7.4), 6.2, z + off); w.colliders.push({ type: 'circle', x: sx * (FRONT - 7.4), z: z + off, r: 0.45 }); }
    doorMat = energyDoorMaterial(time, { color: d.color, locked: !active });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(9, 11), doorMat); door.position.set(sx * (FRONT - 1.25), 5.5, z); door.rotation.y = Math.PI / 2; g.add(door);
    }
    // holographic sign floating above the canopy
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.5), hologramMaterial(time, { color: d.color, map: signTexture(d.title, d.sub, { accent: '#' + new THREE.Color(d.color).getHexString() }), intensity: 2.6 }));
    sign.position.set(sx * (FRONT - (d.factory ? 1.5 : 3)), d.factory ? 16.6 : 15.5, z); sign.rotation.y = -sx * Math.PI / 2; g.add(sign);
    addFloorGlow(S, glow, sx * (FRONT - 3), z, 14, d.color, active ? 0.6 : 0.3);
    if (active) { const pl = new THREE.PointLight(d.color, 80, 24, 2); pl.position.set(sx * (FRONT - 4), 6, z); S.add(pl); }
    w.colliders.push({ type: 'box', minX: sx > 0 ? FRONT - (d.factory ? 0.3 : 1.4) : -FRONT - D, maxX: sx > 0 ? FRONT + D : -FRONT + (d.factory ? 0.3 : 1.4), minZ: z - W / 2, maxZ: z + W / 2 });
    // interactable
    const at = new THREE.Vector3(sx * (FRONT - (d.factory ? 1.5 : 2.5)), 1.7, z);
    w.interactables.push({ pos: at, radius: 6, label: active ? `Enter ${titleCase(d.title)}` : `${titleCase(d.title)} · sealed`, locked: !active, action: active ? { type: 'goto', world: d.world, spawn: 'entry' } : { type: 'toast', text: 'This sector is sealed. New spaces are coming soon.' }, door: doorMat });
    w.spawns[`door-${d.id}`] = { pos: [sx * (FRONT - 6), 0, z], yaw: sx > 0 ? Math.PI / 2 : -Math.PI / 2 };
    w.doors[d.id] = doorMat;

    // crystal planters between buildings
    if (d.slot < 3) {
      const gz = z - 24;
      add(new THREE.BoxGeometry(5, 1, 10), planterMat(), sx * (FRONT - 1), 0.5, gz);
      add(new THREE.BoxGeometry(4.6, 0.05, 9.6), soilMat(), sx * (FRONT - 1), 1.0, gz);
      // real plants in the planter, uplit warmly from the soil
      model('potted_plant_02').then((src) => [-3.2, 0, 3.2].forEach((dz, k) => {
        const o = src.clone(true); o.traverse((c) => { if (c.isMesh) c.castShadow = true; });
        o.position.set(sx * (FRONT - 1), 1.0, gz + dz); o.rotation.y = k * 2.1 + i; o.scale.setScalar(2.4 + (k % 2) * 0.5); g.add(o);
      }));
      addFloorGlow(S, glow, sx * (FRONT - 1), gz, 7, 0xffd0a0, 0.35);
      w.colliders.push({ type: 'box', minX: sx * (FRONT - 1) - 2.6, maxX: sx * (FRONT - 1) + 2.6, minZ: gz - 5.1, maxZ: gz + 5.1 });
    }
  });

  /* ---------- the Spire at the end ---------- */
  const spire = new THREE.Group(); spire.position.set(0, 0, END_Z - 40); S.add(spire);
  const sMat = buildingMaterial(time, { color: 0x0b0f20, lit: 0.55, win: [1.6, 2.6], band: 9, accent: 0x35e0ff, metalness: 0.3, roughness: 0.6, facade: FC.tiles.set, facadeScale: 2.5, washTop: 40 });
  const tiers = [[26, 40], [20, 70], [14, 100], [8, 140]];
  let y = 0; tiers.forEach(([r, h], i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 8), sMat); m.position.y = y + h / 2; m.castShadow = true; spire.add(m); y += h;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.88, 0.25, 8, 64), emissive(i % 2 ? 0xff4fd8 : 0x35e0ff, 6)); ring.rotation.x = Math.PI / 2; ring.position.y = y; spire.add(ring); });
  const needle = new THREE.Mesh(new THREE.ConeGeometry(3, 60, 8), sMat); needle.position.y = y + 30; spire.add(needle);
  const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 1.2, 600, 32, 1, true), beamMaterial(time, { color: 0x6fd8ff, intensity: 1.4 }));
  skyBeam.position.y = y + 60 + 300; spire.add(skyBeam);
  const gate = new THREE.Mesh(new THREE.TorusGeometry(16, 0.6, 12, 96, Math.PI), emissive(0x35e0ff, 5)); gate.position.set(0, 0, END_Z - 6); S.add(gate);
  const gateHolo = new THREE.Mesh(new THREE.CircleGeometry(15.4, 64, 0, Math.PI), hologramMaterial(time, { color: 0x35e0ff, intensity: 0.6, opacity: 0.5 })); gateHolo.position.copy(gate.position); S.add(gateHolo);
  w.updaters.push((t) => { needle.rotation.y = t * 0.1; });

  /* ---------- skyline below and around ---------- */
  // three mixed districts so the skyline looks built, not generated
  const cityLooks = [[FC.tiles, 0.42], [FC.concreteWall, 0.38], [FC.oldBrick, 0.33]];
  const cities = cityLooks.map(([L, lit]) => new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    buildingMaterial(time, { color: 0x080c18, lit, win: [2.4, 3.3], metalness: 0.2, roughness: 0.75, band: 0, facade: L.set, facadeScale: L.scale, facadeTint: 0.8, washTop: 60 }), Math.ceil(quality.skyline / 3)));
  const counts = [0, 0, 0];
  let n = 0; const rnd = mulberry(99);
  while (n < quality.skyline) {
    const x = (rnd() - 0.5) * 1100, z = (rnd() - 0.5) * 1100 - 120;
    if (Math.abs(x) < 85 && z > -340 && z < 70) continue;
    if (Math.hypot(x, z) < 70) continue;
    const dist = Math.hypot(x, z + 110);
    const wdt = 14 + rnd() * 26, dep = 14 + rnd() * 26, h = 60 + rnd() * 180 + Math.max(0, 260 - dist * 0.5) * rnd();
    dummy.position.set(x, -170 + h / 2, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(wdt, h, dep); dummy.updateMatrix();
    const k = n % 3; if (counts[k] < cities[k].count) cities[k].setMatrixAt(counts[k]++, dummy.matrix); n++;
  }
  cities.forEach((c, k) => { c.count = counts[k]; S.add(c); });
  // light haze below the platform
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ color: 0x2e2026, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
  haze.rotation.x = -Math.PI / 2; haze.position.y = -150; S.add(haze);

  /* ---------- flying traffic ---------- */
  const tCount = quality.traffic;
  const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), tCount);
  const lanes = [];
  for (let i = 0; i < tCount; i++) {
    const axis = i % 3 === 0 ? 'x' : 'z';
    lanes.push({ axis, a: axis === 'z' ? (rnd() < 0.5 ? -1 : 1) * (70 + rnd() * 180) : -60 - rnd() * 300, h: 18 + rnd() * 70, speed: (rnd() < 0.5 ? -1 : 1) * (25 + rnd() * 35), o: rnd() * 900 });
    cars.setColorAt(i, new THREE.Color().setRGB(...(rnd() < 0.5 ? [4, 1.2, 1.0] : [1.6, 3, 4.5])));
  }
  S.add(cars);
  w.updaters.push((t) => {
    for (let i = 0; i < tCount; i++) {
      const L = lanes[i]; const s = ((L.o + t * L.speed) % 900 + 900) % 900 - 450;
      if (L.axis === 'z') { dummy.position.set(L.a, L.h, s - 110); dummy.scale.set(0.8, 0.5, 3.5); }
      else { dummy.position.set(s, L.h, L.a); dummy.scale.set(3.5, 0.5, 0.8); }
      dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); cars.setMatrixAt(i, dummy.matrix);
    }
    cars.instanceMatrix.needsUpdate = true;
  });

  /* ---------- bounds & spawns ---------- */
  w.bounds.push({ type: 'circle', x: 0, z: 0, r: PLAZA_R + 3.5 });
  w.bounds.push({ type: 'box', minX: -FRONT + 0.5, maxX: FRONT - 0.5, minZ: END_Z, maxZ: -20 });
  w.spawns.default = { pos: [0, 0, 22], yaw: 0 };
  w.locate = (p) => (Math.hypot(p.x, p.z) < PLAZA_R ? 'Central Plaza' : 'Grand Concourse');

  // animate doors when approached
  w.updaters.push((t, dt, cam) => {
    for (const it of w.interactables) {
      const near = !it.locked && it.pos.distanceTo(cam.position) < 9 ? 1 : 0;
      const u = it.door.uniforms.uOpen; u.value += (near * 0.6 - u.value) * Math.min(1, dt * 4);
    }
  });

  bakeEnvironment(ctx, w);
  return w;
}

/* ---------- rooftop detail: parapet walls, HVAC units, water tanks, masts ---------- */
let _roofMats = null;
function roofMats() {
  return (_roofMats ??= {
    parapet: new THREE.MeshStandardMaterial({ ...pbrSet('concrete_wall_008', 6, 0.4), color: 0x8a8a90, roughness: 0.9 }),
    unit: new THREE.MeshStandardMaterial({ ...pbrSet('metal_plate', 2, 1), color: 0x9aa0a8, metalness: 0.7, roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.6, roughness: 0.5 }),
    tank: new THREE.MeshStandardMaterial({ ...pbrSet('oak_veneer_01', 2, 1), color: 0x5a4434, roughness: 0.85 }),
  });
}
function roofDetail(g, cx, top, cz, d, w, R, { hvac, tank, mast }) {
  const M = roofMats(), t = 0.35, ph = 1.1;
  const box = (sx, sy, sz, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  box(d, ph, t, cx, top + ph / 2, cz - w / 2 + t / 2, M.parapet); box(d, ph, t, cx, top + ph / 2, cz + w / 2 - t / 2, M.parapet);
  box(t, ph, w, cx - d / 2 + t / 2, top + ph / 2, cz, M.parapet); box(t, ph, w, cx + d / 2 - t / 2, top + ph / 2, cz, M.parapet);
  box(d + 0.2, 0.12, t + 0.15, cx, top + ph, cz - w / 2 + t / 2, M.dark); box(d + 0.2, 0.12, t + 0.15, cx, top + ph, cz + w / 2 - t / 2, M.dark);   // coping
  if (hvac) {   // a row of condenser units with fan grilles on the low roof facing the street
    const n = 2 + Math.floor(R() * 3);
    for (let k = 0; k < n; k++) {
      const zz = cz - w / 2 + 3 + (k + 0.5) * ((w - 6) / n), xx = (hvac.x0 + hvac.x1) / 2, uw = 2 + R() * 1.5, uh = 1.2 + R() * 0.8;
      box(2.2, uh, uw, xx, top + uh / 2, zz, M.unit);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 20), M.dark); fan.position.set(xx, top + uh + 0.03, zz); g.add(fan);
      box(0.15, 0.3, 0.15, xx - 0.9, top + uh + 0.15, zz - uw / 2 + 0.2, M.dark);
    }
  }
  if (tank) {   // a classic timber water tank on steel legs
    const tx = cx + (R() - 0.5) * d * 0.4, tz = cz + (R() - 0.5) * w * 0.3;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.2, 3, 0.2, tx + a * 1.3, top + 1.5, tz + b * 1.3, M.dark);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 3.2, 24), M.tank); body.position.set(tx, top + 4.6, tz); body.castShadow = true; g.add(body);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.0, 24), M.dark); cap.position.set(tx, top + 6.7, tz); g.add(cap);
    for (const y of [3.4, 4.6, 5.8]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.93, 0.04, 4, 32), M.dark); hoop.rotation.x = Math.PI / 2; hoop.position.set(tx, top + y, tz); g.add(hoop); }
  }
  if (mast) {   // lattice antenna mast with a red aircraft warning light
    const mx = cx - d * 0.25, mz = cz + w * 0.2, mh = 8 + R() * 10;
    box(0.25, mh, 0.25, mx, top + mh / 2, mz, M.dark);
    for (let y = 2; y < mh; y += 2.5) box(1.2, 0.06, 0.06, mx, top + y, mz, M.dark);
  }
}

/* ---------- a real brick factory, assembled from the modular facade kit ---------- */
// Kit modules are 3 m wide, built in Blender with their front facing -Y; they load lazily.
function buildFactory(ctx, w, g, d, z, sx, add) {
  const FC = facades(), D = 40, W = 33, H = 13.3, N = 11;
  const body = buildingMaterial(ctx.time, { color: 0x1a1210, metalness: 0.1, roughness: 0.8, lit: 0.35, win: [3, 3], band: 0, facade: FC.oldBrick.set, facadeScale: FC.oldBrick.scale, washTop: 10, warm: 0xffb066 });
  add(new THREE.BoxGeometry(D - 0.5, H + 0.4, W - 0.4), body, sx * (FRONT + 0.25 + (D - 0.5) / 2), (H + 0.4) / 2, z);       // the building behind the facade
  add(new THREE.BoxGeometry(D - 2, 2.2, W - 3), body, sx * (FRONT + D / 2 + 2), H + 1.5, z);                                 // rooftop plant room
  const roofLight = new THREE.PointLight(0xffb066, 90, 22, 2); roofLight.position.set(sx * (FRONT - 3), 4, z); w.scene.add(roofLight);
  // energy door fitted inside the garage opening
  const doorMat = energyDoorMaterial(ctx.time, { color: d.color });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.7), doorMat); door.position.set(sx * (FRONT - 0.05), 1.36, z); door.rotation.y = Math.PI / 2; g.add(door);

  const winAlpha = new THREE.TextureLoader().load('assets/textures/factory_windows_alpha.png'); winAlpha.flipY = false;   // JPEG export dropped the window cut-outs
  new GLTFLoader().load('assets/models/factory_kit.glb', (gl) => {
    const mods = {};
    gl.scene.traverse((o) => {
      if (o.name.startsWith('kit_')) mods[o.name.slice(4)] = o;
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
        const m = o.material;
        if (m.name === 'modular_factory_facade_windows') { m.alphaMap = winAlpha; m.alphaTest = 0.5; m.transparent = false; m.side = THREE.DoubleSide; m.needsUpdate = true; }
        if (m.name.includes('glass')) { m.transparent = false; m.color.set(0x0a0c10); m.roughness = 0.05; m.metalness = 0.3; m.emissive = new THREE.Color(0xffa860); m.emissiveIntensity = 0.35; }
        else m.envMapIntensity = 0.5;
      }
    });
    const rotY = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    // module k spans [z0 + 3k, z0 + 3k + 3] along the concourse
    const z0 = z - (N * 3) / 2;
    const place = (name, k, y, sy = 1) => {
      const src = mods[name]; if (!src) return;
      const o = src.clone(true); o.rotation.y = rotY; o.scale.y = sy;
      o.position.set(sx * FRONT, y, sx > 0 ? z0 + 3 * (k + 1) : z0 + 3 * k); g.add(o);
    };
    const garageK = [4, 5, 6];
    for (let k = 0; k < N; k++) {
      const atGarage = garageK.includes(k);
      if (!atGarage) { place('base', k, 0); place('dado', k, 0.75); place(k % 2 ? 'wall_win' : 'wall', k, 1.3); }
      else place('wall', k, 3.0, 1.3 / 3);                                                     // fills above the garage
      for (let r = 1; r < 4; r++) place(r === 3 ? 'wall_tall2' : 'wall_tall', k, 1.3 + 3 * r);
      place('cornice', k, 4.3); place('cornice', k, H); place('crown', k, H + 0.15);
    }
    place('garage', 6, 0);
    // piers on every module boundary
    for (let k = 0; k <= N; k++) {
      const zz = z0 + 3 * k, o = (n, y, sy = 1) => { const p = mods[n]?.clone(true); if (!p) return; p.rotation.y = rotY; p.scale.y = sy; p.position.set(sx * FRONT, y, zz); g.add(p); };
      if (k >= 4 && k <= 7) { o('pier', 3.0, 1.3 / 3); } else o('pier', 1.3);
      for (let r = 1; r < 4; r++) o('pier', 1.3 + 3 * r);
    }
    // industrial wall lamps across the ground floor
    new GLTFLoader().load('assets/models/industrial_wall_lamp.glb', (lg) => {
      for (const k of [1, 3, 8, 10]) {
        const l = lg.scene.clone(true); l.rotation.y = -sx * Math.PI / 2 + Math.PI; l.position.set(sx * (FRONT - 0.05), 3.4, z0 + 3 * k); l.scale.setScalar(1.6); g.add(l);
        l.traverse((c) => { if (c.isMesh && /glass|bulb|light/i.test(c.material?.name || '')) { c.material = c.material.clone(); c.material.emissive = new THREE.Color(0xffc080); c.material.emissiveIntensity = 4; } });
      }
    });
  });
  return doorMat;
}

// shared model cache and planter materials
const _models = {};
function model(name) { return (_models[name] ??= new Promise((res, rej) => new GLTFLoader().load(`assets/models/${name}.glb`, (g) => res(g.scene), undefined, rej))); }
let _planter, _soil;
function planterMat() { return (_planter ??= new THREE.MeshStandardMaterial({ ...pbrSet('concrete_wall_008', 2, 0.4), color: 0x9a9aa0, roughness: 0.85 })); }
function soilMat() { return (_soil ??= new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 1 })); }

function titleCase(s) { return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); }
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
