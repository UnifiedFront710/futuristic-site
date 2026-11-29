// Interior spaces: the Command Nexus (messages) and the Prism Newsroom (news).
import * as THREE from 'three';
import { baseWorld, bakeEnvironment, useHDRI, emissive, addFloorGlow } from './common.js';
import { buildingMaterial, hologramMaterial, ringDecalMaterial, beamMaterial, energyDoorMaterial } from '../engine/shaders.js';
import { panelFloor, wallPanels, glowTexture, liveCanvas } from '../engine/textures.js';
import { drawMessages, drawStatus, drawNews, drawMarkets, drawTicker } from '../ui/screens.js';
import { store } from '../data/store.js';
import { NEWS } from '../data/news.js';

const flipU = (geo) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); return geo; };

function curvedScreen(time, lc, { r, theta, arc, h, y, color }) {
  const geo = flipU(new THREE.CylinderGeometry(r, r, h, 64, 1, true, theta - arc / 2, arc));
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.15, r + 0.15, h + 0.4, 64, 1, true, theta - arc / 2 - 0.01, arc + 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0x02040a, metalness: 0.6, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide }));
  glass.position.y = y; g.add(glass);
  const scr = new THREE.Mesh(geo, hologramMaterial(time, { color: 0xffffff, map: lc.texture, intensity: 1.35, scan: 0.35 }));
  scr.position.y = y; g.add(scr);
  for (const s of [-1, 1]) { // glowing top/bottom rails
    const rail = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.04, 6, 64, arc), emissive(color, 6));
    rail.rotation.x = Math.PI / 2; rail.rotation.z = -(theta + arc / 2) + Math.PI / 2; rail.position.y = y + s * (h / 2 + 0.15); g.add(rail);
  }
  return g;
}

function flatScreen(time, lc, { w, h, color }) {
  const g = new THREE.Group();
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.6, 0.3), new THREE.MeshPhysicalMaterial({ color: 0x02040a, metalness: 0.7, roughness: 0.18, clearcoat: 1 }));
  back.position.z = -0.2; g.add(back);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hologramMaterial(time, { color: 0xffffff, map: lc.texture, intensity: 1.35, scan: 0.35 })); g.add(scr);
  for (const [x, y, ww, hh] of [[0, h / 2 + 0.3, w + 0.6, 0.06], [0, -h / 2 - 0.3, w + 0.6, 0.06]]) { const e = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, 0.08), emissive(color, 6)); e.position.set(x, y, 0); g.add(e); }
  return g;
}

function exitPortal(time, w, S, { x, z, rotY, color, spawnBack }) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; S.add(g);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), energyDoorMaterial(time, { color })); door.position.y = 3.5; g.add(door);
  const fr = emissive(color, 6);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 7.4, 0.2), fr); p.position.set(s * 2.6, 3.7, 0); g.add(p); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.2, 0.2), fr); top.position.y = 7.4; g.add(top);
  const v = new THREE.Vector3(0, 1.7, 0).applyMatrix4(g.matrixWorld.compose(g.position, g.quaternion, g.scale));
  w.interactables.push({ pos: v, radius: 4, label: 'Return to the Grand Concourse', action: { type: 'goto', world: 'hub', spawn: spawnBack }, door: door.material });
}

/* ================= COMMAND NEXUS ================= */
export function createCommandCenter(ctx) {
  const { time, quality } = ctx;
  const R = 20, H = 16;
  const w = baseWorld(ctx, { name: 'Command Nexus', fog: 0x020614, fogDensity: 0.012, dust: { color: 0x7fe8ff, count: 700, box: new THREE.Vector3(40, 16, 40) } });
  const S = w.scene; const glow = glowTexture();

  S.add(new THREE.HemisphereLight(0x3a6cff, 0x05030a, 0.35));
  const top = new THREE.PointLight(0x58d8ff, 600, 45, 2); top.position.set(0, 13, 0); S.add(top);
  const scrLight = new THREE.PointLight(0x58d8ff, 260, 30, 2); scrLight.position.set(0, 5, -10); S.add(scrLight);
  const warm = new THREE.PointLight(0xff4fd8, 160, 28, 2); warm.position.set(0, 3, 12); S.add(warm);

  // floor
  const t = panelFloor({ tiles: 4, base: [10, 14, 26], seed: 21, quality: quality.name });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(5, 5);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalness: 0.7, roughness: 0.4, envMapIntensity: 1.4 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), ringDecalMaterial(time, { color: 0x35e0ff, color2: 0x8a7dff })); decal.rotation.x = -Math.PI / 2; decal.position.y = 0.02; S.add(decal);

  // walls: server-light panels, ribs, dome
  const wallMat = buildingMaterial(time, { color: 0x070b16, lit: 0.3, win: [0.7, 0.45], warm: 0x35e0ff, cool: 0x6fd8ff, accent: 0x8a7dff, intensity: 2.2, band: 3.2, metalness: 0.8, roughness: 0.35 });
  wallMat.side = THREE.BackSide;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), wallMat); wall.position.y = H / 2; S.add(wall);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x05070f, metalness: 0.9, roughness: 0.3, side: THREE.BackSide }));
  dome.scale.y = 0.4; dome.position.y = H; S.add(dome);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x0b1020, metalness: 0.95, roughness: 0.2 });
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2; const rib = new THREE.Mesh(new THREE.BoxGeometry(0.8, H, 1.2), ribMat);
    rib.position.set(Math.sin(a) * (R - 0.5), H / 2, Math.cos(a) * (R - 0.5)); rib.rotation.y = a; S.add(rib);
    if (i % 2 === 0) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, H - 3, 0.06), emissive(0x35e0ff, 5)); s.position.set(Math.sin(a) * (R - 1.15), H / 2, Math.cos(a) * (R - 1.15)); S.add(s); }
  }
  for (const [y, c] of [[0.05, 0x35e0ff], [H, 0x8a7dff], [H + 3.5, 0x35e0ff]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(y > H ? R * 0.78 : R - 0.3, 0.08, 8, 160), emissive(c, 5)); ring.rotation.x = Math.PI / 2; ring.position.y = y; S.add(ring); }
  const oculus = new THREE.Mesh(new THREE.CircleGeometry(4, 64), hologramMaterial(time, { color: 0x6fd8ff, intensity: 1.2, opacity: 0.6 })); oculus.rotation.x = Math.PI / 2; oculus.position.y = H + R * 0.4 - 0.3; S.add(oculus);

  // data core (center)
  const coreBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, H + 6, 48, 1, true), beamMaterial(time, { color: 0x58d8ff, intensity: 1.6 })); coreBeam.position.y = (H + 6) / 2; S.add(coreBeam);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.6, 48), ribMat); base.position.y = 0.3; S.add(base);
  const coreG = new THREE.Group(); coreG.position.y = 5.5; S.add(coreG);
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x35e0ff, emissiveIntensity: 4, wireframe: true })); coreG.add(ico);
  const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), emissive(0xffffff, 8)); coreG.add(inner);
  const rings = [];
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2 + i * 0.5, 0.03, 6, 96), emissive(i % 2 ? 0x8a7dff : 0x35e0ff, 6)); coreG.add(r); rings.push(r); }
  w.colliders.push({ type: 'circle', x: 0, z: 0, r: 2.6 });
  w.updaters.push((tt) => { ico.rotation.set(tt * 0.3, tt * 0.5, 0); inner.rotation.y = -tt * 2; rings.forEach((r, i) => r.rotation.set(tt * (0.3 + i * 0.1), tt * (0.2 - i * 0.07), i)); coreG.position.y = 5.5 + Math.sin(tt) * 0.25; });

  // screens
  const inboxLC = liveCanvas(2048, 820), pubLC = liveCanvas(1200, 900), statLC = liveCanvas(1200, 900);
  S.add(curvedScreen(time, inboxLC, { r: 15.5, theta: Math.PI, arc: 1.35, h: 7.2, y: 5.6, color: 0x35e0ff }));
  S.add(curvedScreen(time, pubLC, { r: 15.5, theta: Math.PI + 1.25, arc: 0.85, h: 6.4, y: 5.4, color: 0xff4fd8 }));
  S.add(curvedScreen(time, statLC, { r: 15.5, theta: Math.PI - 1.25, arc: 0.85, h: 6.4, y: 5.4, color: 0x4dffa6 }));
  const redraw = () => {
    const me = store.me ?? 'Guest';
    drawMessages(inboxLC, { title: 'INBOX', kicker: `DIRECT · ${me.toUpperCase()}`, accent: '#35e0ff', items: store.inbox(), me, empty: 'No messages yet.' });
    drawMessages(pubLC, { title: 'PUBLIC', kicker: 'OPEN CHANNEL', accent: '#ff4fd8', items: store.publicBoard(), me, empty: 'Nothing posted yet.' });
    drawStatus(statLC, { me, unread: store.inbox().filter((m) => !m.read).length, accent: '#4dffa6' });
  };
  store.onChange(redraw); document.fonts?.ready.then(redraw); w.redraw = redraw;

  // command console: curved desk facing the main screen
  const deskMat = new THREE.MeshPhysicalMaterial({ color: 0x0a0f1e, metalness: 0.85, roughness: 0.25, clearcoat: 0.6 });
  const segs = 7, arc = 1.3, rDesk = 8.5;
  for (let i = 0; i < segs; i++) {
    const a = Math.PI + (i / (segs - 1) - 0.5) * arc;
    const x = Math.sin(a) * rDesk, z = Math.cos(a) * rDesk;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 1.3), deskMat); seg.position.set(x, 0.52, z); seg.rotation.y = a; seg.castShadow = true; S.add(seg);
    const topPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), hologramMaterial(time, { color: i % 2 ? 0x35e0ff : 0x8a7dff, intensity: 0.9, opacity: 0.8 }));
    topPanel.position.set(x, 1.07, z); topPanel.rotation.set(-Math.PI / 2 + 0.25, 0, 0); topPanel.rotation.order = 'YXZ'; topPanel.rotation.y = a; S.add(topPanel);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.04), emissive(0x35e0ff, 6)); edge.position.set(Math.sin(a) * (rDesk - 0.66), 1.04, Math.cos(a) * (rDesk - 0.66)); edge.rotation.y = a; S.add(edge);
    w.colliders.push({ type: 'circle', x, z, r: 0.95 });
  }
  // floating keyboard hologram above console center
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), hologramMaterial(time, { color: 0x6fd8ff, intensity: 1.6, opacity: 0.7 }));
  kb.position.set(0, 1.35, -rDesk + 1.3); kb.rotation.x = -1.1; S.add(kb);
  addFloorGlow(S, glow, 0, -rDesk + 1.5, 7, 0x35e0ff, 0.5);
  w.interactables.push({ pos: new THREE.Vector3(0, 1.7, -rDesk + 1.8), radius: 3.6, label: 'Use comms terminal', action: { type: 'ui', open: 'terminal', tab: 'inbox' } });
  w.interactables.push({ pos: new THREE.Vector3(Math.sin(Math.PI + 1.25) * 12, 1.7, Math.cos(Math.PI + 1.25) * 12), radius: 4.5, label: 'Open the public channel', action: { type: 'ui', open: 'terminal', tab: 'public' } });

  exitPortal(time, w, S, { x: 0, z: R - 0.8, rotY: Math.PI, color: 0x35e0ff, spawnBack: 'door-command' });
  w.bounds.push({ type: 'circle', x: 0, z: 0, r: R - 1.2 });
  w.spawns.entry = { pos: [0, 0, 15], yaw: 0 };
  w.locate = () => 'Command Nexus';
  bakeEnvironment(ctx, w, [[0x35e0ff, 6], [0x8a7dff, 4], [0x0a1430, 1], [0xff4fd8, 3]]);
  useHDRI(ctx, w, 'assets/hdri/glass_passage_1k.hdr', { intensity: 0.35 });
  return w;
}

/* ================= PRISM NEWSROOM ================= */
export function createNewsroom(ctx) {
  const { time, quality } = ctx;
  const X = 24, Z = 18, H = 18;
  const w = baseWorld(ctx, { name: 'Prism Newsroom', fog: 0x0a0414, fogDensity: 0.01, dust: { color: 0xffb0f0, count: 700, box: new THREE.Vector3(48, 18, 40) } });
  const S = w.scene; const glow = glowTexture();

  S.add(new THREE.HemisphereLight(0x8a5cff, 0x08030a, 0.4));
  for (const [x, z, c, i] of [[0, -10, 0x6fd8ff, 300], [-14, 0, 0xff4fd8, 240], [14, 0, 0x4dffa6, 240], [0, 10, 0xffb36b, 160]]) { const l = new THREE.PointLight(c, i, 34, 2); l.position.set(x, 9, z); S.add(l); }

  const t = panelFloor({ tiles: 4, base: [14, 10, 22], seed: 5, quality: quality.name });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(6, 4.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X * 2, Z * 2), new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalness: 0.75, roughness: 0.35, envMapIntensity: 1.5 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);

  const wp = wallPanels({ base: [14, 12, 26] }); wp.map.repeat.set(6, 3); wp.normalMap.repeat.set(6, 3);
  const wallMat = new THREE.MeshStandardMaterial({ map: wp.map, normalMap: wp.normalMap, metalness: 0.8, roughness: 0.35, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(X * 2, H, Z * 2), wallMat); room.position.y = H / 2; S.add(room);
  // ceiling light grid
  for (let i = -3; i <= 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(X * 2 - 4, 0.12, 0.3), emissive(0xd8e8ff, 3)); b.position.set(0, H - 0.2, i * 5); S.add(b); }
  // pillars
  const pMat = new THREE.MeshStandardMaterial({ color: 0x0a0c18, metalness: 0.9, roughness: 0.25 });
  for (const x of [-X + 1, X - 1]) for (const z of [-Z + 1, -6, 6, Z - 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, H, 1.4), pMat); p.position.set(x, H / 2, z); S.add(p);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, H - 2, 0.06), emissive(0xff4fd8, 5)); s.position.set(x - Math.sign(x) * 0.72, H / 2, z); S.add(s);
  }

  // big screens
  const mk = (lc, opts, pos, rotY) => { const g = flatScreen(time, lc, opts); g.position.copy(pos); g.rotation.y = rotY; S.add(g); return g; };
  const worldLC = liveCanvas(2048, 930), usaLC = liveCanvas(1600, 800), mktLC = liveCanvas(1600, 800);
  mk(worldLC, { w: 22, h: 10, color: 0x6fd8ff }, new THREE.Vector3(0, 9, -Z + 0.5), 0);
  mk(usaLC, { w: 16, h: 8, color: 0xff4fd8 }, new THREE.Vector3(-X + 0.5, 7, 0), Math.PI / 2);
  mk(mktLC, { w: 16, h: 8, color: 0x4dffa6 }, new THREE.Vector3(X - 0.5, 7, 0), -Math.PI / 2);
  const draw = () => {
    drawNews(worldLC, { title: 'WORLD', kicker: 'PRISM · GLOBAL DESK', accent: '#6fd8ff', items: NEWS.world });
    drawNews(usaLC, { title: 'USA', kicker: 'PRISM · NATIONAL DESK', accent: '#ff4fd8', items: NEWS.usa });
    drawMarkets(mktLC, { tickers: NEWS.tickers, accent: '#4dffa6' });
    drawTicker(tickLC, { tickers: NEWS.tickers, headlines: [...NEWS.world, ...NEWS.usa].map((n) => n.title) });
  };
  // ticker band around the room
  const tickLC = liveCanvas(4096, 96); tickLC.texture.wrapS = THREE.RepeatWrapping;
  const tickMat = new THREE.MeshBasicMaterial({ map: tickLC.texture, color: new THREE.Color(1.8, 1.8, 1.8), fog: false });
  for (const [x, z, ry, len] of [[0, -Z + 0.3, 0, X * 2], [0, Z - 0.3, Math.PI, X * 2], [-X + 0.3, 0, Math.PI / 2, Z * 2], [X - 0.3, 0, -Math.PI / 2, Z * 2]]) {
    const geo = new THREE.PlaneGeometry(len, 1.1); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 30);
    const m = new THREE.Mesh(geo, tickMat); m.position.set(x, 14.2, z); m.rotation.y = ry; S.add(m);
  }
  w.updaters.push((tt) => { tickLC.texture.offset.x = tt * 0.04; });
  draw(); document.fonts?.ready.then(draw);

  // anchor desk + holographic globe
  const desk = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.4, 1.1, 64, 1, false, -Math.PI * 0.45, Math.PI * 0.9), new THREE.MeshPhysicalMaterial({ color: 0x0b0a18, metalness: 0.85, roughness: 0.2, clearcoat: 1 }));
  desk.position.set(0, 0.55, 2); desk.rotation.y = Math.PI; S.add(desk);
  const deskEdge = new THREE.Mesh(new THREE.TorusGeometry(5.02, 0.04, 6, 64, Math.PI * 0.9), emissive(0xff4fd8, 6)); deskEdge.rotation.x = Math.PI / 2; deskEdge.rotation.z = Math.PI * 0.95; deskEdge.position.set(0, 1.12, 2); S.add(deskEdge);
  const globeG = new THREE.Group(); globeG.position.set(0, 3.4, -2); globeG.scale.setScalar(0.7); S.add(globeG);
  globeG.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 48, 32), hologramMaterial(time, { color: 0x6fd8ff, intensity: 0.8, opacity: 0.8 })));
  const N = 1400, pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.39996; pts.set([Math.cos(th) * r * 2.42, y * 2.42, Math.sin(th) * r * 2.42], i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  globeG.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(1.5, 3, 4), size: 0.05, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })));
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(3 + i * 0.35, 0.02, 6, 128), emissive(i === 1 ? 0xff4fd8 : 0x6fd8ff, 6)); r.rotation.x = Math.PI / 2 + (i - 1) * 0.3; globeG.add(r); }
  const gBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.8, 2.2, 48, 1, true), beamMaterial(time, { color: 0x6fd8ff, intensity: 1 })); gBeam.position.set(0, 1.1, -2); gBeam.rotation.x = Math.PI; S.add(gBeam);
  w.updaters.push((tt) => { globeG.rotation.y = tt * 0.25; globeG.position.y = 3.4 + Math.sin(tt * 0.8) * 0.12; });
  w.colliders.push({ type: 'circle', x: 0, z: -2, r: 2.2 }, { type: 'box', minX: -5.4, maxX: 5.4, minZ: -3.4, maxZ: 2 });
  // note: desk is a half-ring in front of the globe; the box approximates both

  addFloorGlow(S, glow, 0, -Z + 5, 18, 0x6fd8ff, 0.5); addFloorGlow(S, glow, -X + 5, 0, 14, 0xff4fd8, 0.45); addFloorGlow(S, glow, X - 5, 0, 14, 0x4dffa6, 0.45);
  w.interactables.push(
    { pos: new THREE.Vector3(0, 1.7, -Z + 6), radius: 6, label: 'Read world news', action: { type: 'ui', open: 'news', cat: 'world' } },
    { pos: new THREE.Vector3(-X + 5, 1.7, 0), radius: 6, label: 'Read U.S. news', action: { type: 'ui', open: 'news', cat: 'usa' } },
    { pos: new THREE.Vector3(X - 5, 1.7, 0), radius: 6, label: 'Read market news', action: { type: 'ui', open: 'news', cat: 'markets' } },
  );
  exitPortal(time, w, S, { x: 0, z: Z - 0.4, rotY: Math.PI, color: 0xff4fd8, spawnBack: 'door-news' });
  w.bounds.push({ type: 'box', minX: -X + 1.8, maxX: X - 1.8, minZ: -Z + 1.2, maxZ: Z - 0.8 });
  w.spawns.entry = { pos: [0, 0, 13.5], yaw: 0 };
  w.locate = () => 'Prism Newsroom';
  bakeEnvironment(ctx, w, [[0xff4fd8, 5], [0x6fd8ff, 5], [0x4dffa6, 3], [0x140820, 1]]);
  useHDRI(ctx, w, 'assets/hdri/glasshouse_interior_1k.hdr', { intensity: 0.4, rotation: 1.2 });
  return w;
}
