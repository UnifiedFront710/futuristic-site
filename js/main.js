import * as THREE from 'three';
import { createPost } from './engine/post.js';
import { Player } from './engine/player.js';
import { createHub } from './world/hub.js';
import { createCommandCenter, createNewsroom } from './world/rooms.js';
import { createLoft } from './world/loft.js';
import { createFoundry } from './world/foundry.js';
import { UI } from './ui/ui.js';
import { store } from './data/store.js';
import { Sound } from './engine/audio.js';

const sound = new Sound();

const PRESETS = {
  low:    { name: 'low',    pixelRatio: 0.75, shadows: false, shadowSize: 1024, smaa: false, particles: 0.3, skyline: 220, traffic: 40,  transmission: false, bloom: 0.32, reflections: false, fog: 0.6, people: 16 },
  medium: { name: 'medium', pixelRatio: 1,    shadows: true,  shadowSize: 1024, smaa: false, particles: 0.6, skyline: 420, traffic: 90,  transmission: false, bloom: 0.36, reflections: false, fog: 1, people: 30 },
  high:   { name: 'high',   pixelRatio: 1.5,  shadows: true,  shadowSize: 2048, smaa: true,  particles: 1,   skyline: 650, traffic: 150, transmission: true,  bloom: 0.4, reflections: true, fog: 1, people: 45 },
  ultra:  { name: 'ultra',  pixelRatio: 2,    shadows: true,  shadowSize: 4096, smaa: true,  particles: 1.4, skyline: 900, traffic: 220, transmission: true,  bloom: 0.42, reflections: true, fog: 1, people: 60 },
};
const $ = (s) => document.querySelector(s);
const isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches;

function pickQuality(choice) {
  if (choice !== 'auto') return PRESETS[choice];
  if (isTouch) return PRESETS.low;
  const cores = navigator.hardwareConcurrency || 4;
  return cores >= 8 ? PRESETS.high : PRESETS.medium;
}

let saved = 'auto'; try { saved = localStorage.getItem('nexus.quality') || 'auto'; $('#city').value = localStorage.getItem('nexus.city') || 'downtown'; } catch {}
$('#quality').value = saved;
if (store.me) $('#callsign').value = store.me;

let app = null;
$('#enter').addEventListener('click', start);
$('#callsign').addEventListener('keydown', (e) => { if (e.key === 'Enter') start(); });

async function start() {
  const name = $('#callsign').value.trim().replace(/[^\w .-]/g, '').slice(0, 20) || 'Traveler';
  store.setMe(name);
  sound.start();   // audio may only begin after a click
  document.activeElement?.blur?.();   // otherwise keys keep going to the callsign box
  const choice = $('#quality').value; try { localStorage.setItem('nexus.quality', choice); localStorage.setItem('nexus.city', $('#city').value); } catch {}
  if (app) { app.player.enabled = true; $('#start').hidden = true; $('#hud').hidden = false; if (!isTouch) app.player.lock(); return; }
  $('#enter').disabled = true; $('#loading').textContent = 'Building the city…';
  await new Promise((r) => setTimeout(r, 30));
  try { app = boot(pickQuality(choice)); } catch (err) { console.error(err); $('#loading').textContent = 'Your browser could not start 3D graphics (WebGL). Try another browser or device.'; $('#enter').disabled = false; return; }
  $('#start').hidden = true; $('#hud').hidden = false; $('#enter').disabled = false;
  app.player.enabled = true; if (!isTouch) app.player.lock();
}

function boot(quality) {
  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.pixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = quality.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 2500);
  const ctx = { ui: null, player: null, renderer, camera, quality, time: { value: 0 }, pmrem: new THREE.PMREMGenerator(renderer), cityStyle: $('#city').value };

  const worlds = { hub: createHub(ctx), command: createCommandCenter(ctx), news: createNewsroom(ctx), loft: createLoft(ctx), foundry: createFoundry(ctx) };
  const post = createPost(renderer, worlds.hub.scene, camera, quality);
  post.bloom.strength = quality.bloom;
  const player = new Player(camera, canvas);
  const ui = new UI();
  ctx.player = player; ctx.ui = ui;
  let current = worlds.hub, focus = null, transitioning = false;
  player.place(current.spawns.default);
  for (const w of Object.values(worlds)) renderer.compile(w.scene, camera);   // avoid hitches on first entry

  const go = (worldId, spawn) => {
    if (transitioning) return; transitioning = true;
    $('#fade').classList.add('on');
    setTimeout(() => {
      current = worlds[worldId]; current.load?.(); post.setScene(current.scene); sound.setSpace(worldId);
      player.place(current.spawns[spawn] ?? current.spawns.default ?? current.spawns.entry);
      current.redraw?.();
      setTimeout(() => { $('#fade').classList.remove('on'); transitioning = false; }, 120);
    }, 480);
  };

  player.onInteract = () => {
    if (!focus || ui.isOpen || transitioning || player.riding) return;
    const a = focus.action;
    if (a.type === 'goto') go(a.world, a.spawn);
    else if (a.type === 'call') a.fn();
    else if (a.type === 'toast') ui.toast(a.text);
    else if (a.type === 'ui') {
      player.enabled = false; player.unlock();
      if (a.open === 'terminal') ui.openTerminal(a.tab); else ui.openNews(a.cat);
    }
  };
  player.onLand = (s) => sound.land(s);
  // elevator route choice: keys 1/2 or the on-screen buttons
  const pick = (which) => worlds.hub.spire?.choose(which);
  addEventListener('keydown', (e) => { if (worlds.hub.spire?.state !== 'choice') return; if (e.code === 'Digit1') pick('straight'); if (e.code === 'Digit2') pick('spiral'); });
  document.getElementById('ride-straight').addEventListener('click', () => pick('straight'));
  document.getElementById('ride-spiral').addEventListener('click', () => pick('spiral'));
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.target.closest?.('input, textarea, select')) ui.toast(sound.toggle() ? 'Sound off (M)' : 'Sound on (M)'); });
  ui.onClose = () => { player.enabled = true; if (!isTouch) player.lock(); };
  player.onLockChange = (locked) => { $('#paused').hidden = locked || isTouch || ui.isOpen || !player.enabled; };

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight);
  });

  // adaptive resolution: if frames are slow for a few seconds, lower the pixel ratio
  let acc = 0, frames = 0, slowFor = 0;
  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    ctx.time.value = t;
    player.update(dt, current.colliders, current.bounds);
    sound.update(dt, player.speed, player.grounded);
    current.update(t, dt, camera);
    if (current === worlds.hub && player.pos.z < -80) { worlds.loft.load(); worlds.foundry.load(); }   // start fetching furniture as you approach

    // what are we looking at / standing near?
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    let best = null, bestScore = Infinity;
    for (const it of current.interactables) {
      if (Math.abs(it.pos.y - (player.pos.y + 1.7)) > 4) continue;   // on a different level
      const dx = it.pos.x - player.pos.x, dz = it.pos.z - player.pos.z, d = Math.hypot(dx, dz);
      if (d > it.radius) continue;
      const facing = d < 1.5 ? 1 : (dx * fwd.x + dz * fwd.z) / d;
      if (facing < 0.35) continue;
      const score = d - facing * 2; if (score < bestScore) { bestScore = score; best = it; }
    }
    focus = best;
    ui.prompt(!ui.isOpen && !transitioning && player.enabled && !player.riding && focus ? focus.label : '', focus?.locked);
    ui.location(current.locate(player.pos));

    post.render(t);

    acc += dt; frames++;
    if (acc > 1) {
      const fps = frames / acc; acc = 0; frames = 0;
      slowFor = fps < 38 ? slowFor + 1 : 0;
      const pr = renderer.getPixelRatio();
      if (slowFor >= 3 && pr > 0.6) { renderer.setPixelRatio(Math.max(0.6, pr - 0.25)); post.setSize(innerWidth, innerHeight); slowFor = 0; }
      window.__fps = fps;
    }
  });
  window.__nexus = { worlds, player, go, renderer, get current() { return current; } };
  return { player, ui };
}
