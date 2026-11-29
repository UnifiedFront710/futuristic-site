// Procedural textures generated on a canvas: floor tiles with normal + roughness maps,
// glow sprites, and text/sign textures.
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function heightToNormal(heights, size, strength) {
  const img = new ImageData(size, size);
  const at = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  return img;
}

function toTexture(canvas, { srgb = true, repeat = 1, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/** Futuristic floor panels: big tiles subdivided, with seams, inset plates and wear. */
export function panelFloor({ size = 1024, tiles = 4, base = [14, 18, 30], seed = 7, seamGlow = null, quality = 'high' } = {}) {
  if (quality === 'low') size = 512;
  const r = rng(seed);
  const heights = new Float32Array(size * size).fill(0.6);
  const color = document.createElement('canvas'); color.width = color.height = size;
  const rough = document.createElement('canvas'); rough.width = rough.height = size;
  const c = color.getContext('2d'), g = rough.getContext('2d');
  c.fillStyle = `rgb(${base})`; c.fillRect(0, 0, size, size);
  g.fillStyle = 'rgb(90,90,90)'; g.fillRect(0, 0, size, size);
  const t = size / tiles;
  const rect = (x0, y0, w, h, hv) => { for (let y = Math.max(0, y0 | 0); y < Math.min(size, (y0 + h) | 0); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(size, (x0 + w) | 0); x++) heights[y * size + x] = hv; };
  for (let ty = 0; ty < tiles; ty++) for (let tx = 0; tx < tiles; tx++) {
    const x = tx * t, y = ty * t, shade = (r() - 0.5) * 10;
    c.fillStyle = `rgb(${base.map((v) => Math.max(0, v + shade))})`; c.fillRect(x + 3, y + 3, t - 6, t - 6);
    g.fillStyle = `rgb(${60 + r() * 60 | 0},0,0)`; g.fillRect(x + 3, y + 3, t - 6, t - 6);
    rect(x, y, t, 3, 0); rect(x, y, 3, t, 0); // seams
    const split = r();
    if (split < 0.45) { // sub-plates
      rect(x + t / 2 - 1, y, 2, t, 0.2); rect(x, y + t / 2 - 1, t, 2, 0.2);
    } else if (split < 0.75) { // inset plate
      const m = t * 0.18; rect(x + m, y + m, t - 2 * m, t - 2 * m, 0.45);
      c.fillStyle = `rgba(255,255,255,0.025)`; c.fillRect(x + m, y + m, t - 2 * m, t - 2 * m);
      g.fillStyle = 'rgb(40,0,0)'; g.fillRect(x + m, y + m, t - 2 * m, t - 2 * m);
    } else { // vent slats
      for (let k = 0; k < 8; k++) rect(x + t * 0.2, y + t * 0.25 + k * t * 0.065, t * 0.6, t * 0.03, 0.25);
    }
    // bolts
    for (const [bx, by] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) rect(x + bx * t - 3, y + by * t - 3, 6, 6, 0.8);
  }
  // grime & micro scratches
  for (let i = 0; i < 2600; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI, l = 4 + r() * 30;
    g.strokeStyle = `rgba(${150 + r() * 100 | 0},0,0,0.25)`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const x = r() * size, y = r() * size, rad = 20 + r() * 90;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad); grd.addColorStop(0, 'rgba(0,0,0,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);  // wet patches = glossy
  }
  if (seamGlow) { c.fillStyle = seamGlow; for (let i = 0; i <= tiles; i++) { c.fillRect(i * t - 1, 0, 2, size); c.fillRect(0, i * t - 1, size, 2); } }
  const normal = document.createElement('canvas'); normal.width = normal.height = size;
  normal.getContext('2d').putImageData(heightToNormal(heights, size, 6), 0, 0);
  // roughness lives in green channel for three.js; copy red -> green
  const rd = g.getImageData(0, 0, size, size); for (let i = 0; i < rd.data.length; i += 4) { rd.data[i + 1] = rd.data[i]; rd.data[i + 2] = 0; } g.putImageData(rd, 0, 0);
  return { map: toTexture(color), normalMap: toTexture(normal, { srgb: false }), roughnessMap: toTexture(rough, { srgb: false }) };
}

/** Wall panel texture (vertical modules with seams), returns map+normal. */
export function wallPanels({ size = 512, cols = 4, rows = 6, base = [16, 22, 38], seed = 3 } = {}) {
  const r = rng(seed);
  const heights = new Float32Array(size * size).fill(0.5);
  const color = document.createElement('canvas'); color.width = color.height = size;
  const c = color.getContext('2d'); c.fillStyle = `rgb(${base})`; c.fillRect(0, 0, size, size);
  const w = size / cols, h = size / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const s = (r() - 0.5) * 12; c.fillStyle = `rgb(${base.map((v) => Math.max(0, v + s))})`; c.fillRect(x * w + 2, y * h + 2, w - 4, h - 4);
    for (let yy = (y * h) | 0; yy < ((y + 1) * h) | 0; yy++) for (let xx = (x * w) | 0; xx < ((x + 1) * w) | 0; xx++) {
      const ex = Math.min(xx - x * w, (x + 1) * w - xx), ey = Math.min(yy - y * h, (y + 1) * h - yy);
      heights[yy * size + xx] = Math.min(1, Math.min(ex, ey) / 6) * 0.8;
    }
  }
  const normal = document.createElement('canvas'); normal.width = normal.height = size;
  normal.getContext('2d').putImageData(heightToNormal(heights, size, 3), 0, 0);
  return { map: toTexture(color), normalMap: toTexture(normal, { srgb: false }) };
}

/** Soft radial glow (for fake light pools on the floor and sprite flares). */
export function glowTexture(size = 256, inner = 'rgba(255,255,255,1)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'); const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Text sign texture for holographic signs. */
export function signTexture(title, subtitle, { w = 1024, h = 300, accent = '#35e0ff' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const draw = () => {
    const c = cv.getContext('2d'); c.clearRect(0, 0, w, h);
    c.strokeStyle = accent; c.lineWidth = 4; c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(30, 20); c.lineTo(w - 30, 20); c.moveTo(30, h - 20); c.lineTo(w - 30, h - 20); c.stroke();
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${h * 0.32}px Orbitron, sans-serif`; c.fillText(title, w / 2, h * 0.42, w - 80);
    c.fillStyle = accent; c.font = `600 ${h * 0.14}px Rajdhani, sans-serif`; c.fillText(subtitle.toUpperCase().split('').join(' '), w / 2, h * 0.75, w - 80);
    t.needsUpdate = true;
  };
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  draw(); document.fonts?.ready.then(draw);
  return t;
}

/** A canvas-backed texture you can redraw (screens). */
export function liveCanvas(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { canvas: cv, ctx: cv.getContext('2d'), texture: t };
}

/** Load a photo-scanned PBR texture set (from assets/textures). */
export function pbrSet(name, repeatX, repeatY, aniso = 8) {
  const L = new THREE.TextureLoader(), base = `assets/textures/${name}`;
  const prep = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY); t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  return {
    map: prep(L.load(`${base}_diff.jpg`), true),
    normalMap: prep(L.load(`${base}_nor.jpg`), false),
    roughnessMap: prep(L.load(`${base}_rough.jpg`), false),
  };
}

/** Photo facade sets for buildings, with real-world tile size in meters (loaded once, shared). */
let _facades = null;
export function facades() {
  return (_facades ??= {
    tiles:    { set: pbrSet('rectangular_facade_tiles_02', 1, 1), scale: 3.0 },
    oldBrick: { set: pbrSet('old_brick', 1, 1), scale: 2.4 },
    concrete: { set: pbrSet('square_floor_patern_01', 1, 1), scale: 3.5 },
    mosaic:   { set: pbrSet('patterned_brick_wall_03', 1, 1), scale: 4.0 },
    brick:    { set: pbrSet('exterior_wall_cladding_02', 1, 1), scale: 2.0 },
    slate:    { set: pbrSet('rubber_tiles', 1, 1), scale: 6.0 },
    concreteWall:   { set: pbrSet('concrete_wall_008', 1, 1), scale: 2.71 },
    sandstoneWhite: { set: pbrSet('white_sandstone_blocks_02', 1, 1), scale: 2.0 },
    sandstone:      { set: pbrSet('sandstone_blocks_05', 1, 1), scale: 3.0 },
    redBrick:       { set: pbrSet('red_brick_03', 1, 1), scale: 1.0 },
    plaster:        { set: pbrSet('beige_wall_001', 1, 1), scale: 3.0 },
    metalRib:       { set: pbrSet('factory_wall', 1, 1), scale: 3.0 },          // dark stone/composite panels
    stone:    { set: pbrSet('square_floor_patern_01', 1, 1), scale: 7.0 }, // ~60 cm limestone blocks
  });
}
