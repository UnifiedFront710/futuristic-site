// First-person movement: momentum, sprint, jump, head bob, FOV kick, collisions,
// pointer-lock mouse look, and touch joystick + look.
import * as THREE from 'three';

const EYE = 1.7, RADIUS = 0.45, WALK = 5.2, SPRINT = 10.5, JUMP = 5.4, GRAVITY = 17;

export class Player {
  constructor(camera, dom) {
    this.camera = camera; this.dom = dom;
    camera.rotation.order = 'YXZ';
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.vy = 0; this.grounded = true;
    this.bob = 0; this.land = 0; this.enabled = false; this.locked = false;
    this.keys = new Set(); this.touchMove = new THREE.Vector2(); this.sprintTouch = false;
    this.world = null; this.baseFov = camera.fov; this.groundY = 0; this.riding = false;
    this.onInteract = null; this.onLockChange = null;
    this.#bind();
  }

  place({ pos, yaw = 0 }) { this.groundY = 0; this.riding = false; this.pos.set(pos[0], 0, pos[2]); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.vy = 0; }

  #bind() {
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' && this.enabled) this.onInteract?.();
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    this.dom.addEventListener('click', () => { if (this.enabled && !this.isTouch) this.lock(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom; if (!this.locked) this.keys.clear(); this.onLockChange?.(this.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.enabled) return;
      this.yaw -= e.movementX * 0.0021; this.pitch -= e.movementY * 0.0021; this.#clampPitch();
    });
    // touch: left stick, right side look
    this.isTouch = matchMedia('(hover: none) and (pointer: coarse)').matches;
    const stick = document.getElementById('stick'), knob = document.getElementById('stick-knob');
    let stickId = null, lookId = null, lx = 0, ly = 0;
    stick?.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
    stick?.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
    const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; this.touchMove.set(0, 0); knob.style.transform = ''; this.sprintTouch = false; };
    stick?.addEventListener('pointerup', endStick); stick?.addEventListener('pointercancel', endStick);
    const moveStick = (e) => {
      const r = stick.getBoundingClientRect(); let dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      this.touchMove.set(dx, dy); this.sprintTouch = l > 0.95; knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
    };
    this.dom.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || lookId !== null) return; lookId = e.pointerId; lx = e.clientX; ly = e.clientY; });
    this.dom.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId || !this.enabled) return;
      this.yaw -= (e.clientX - lx) * 0.005; this.pitch -= (e.clientY - ly) * 0.005; lx = e.clientX; ly = e.clientY; this.#clampPitch();
    });
    const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
    this.dom.addEventListener('pointerup', endLook); this.dom.addEventListener('pointercancel', endLook);
    document.getElementById('btn-use')?.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (this.enabled) this.onInteract?.(); });
    document.getElementById('btn-jump')?.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.jumpQueued = true; });
  }

  #clampPitch() { this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch)); }
  lock() { this.dom.requestPointerLock?.()?.catch?.(() => {}); }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  update(dt, colliders, bounds) {
    if (this.riding) {   // in a vehicle: the vehicle moves us; we can still look around
      this.camera.position.set(this.pos.x, this.pos.y + EYE, this.pos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      this.camera.fov += (this.baseFov - this.camera.fov) * Math.min(1, dt * 4); this.camera.updateProjectionMatrix();
      this.speed = 0; this.grounded = true; return;
    }
    const k = this.keys, on = this.enabled;
    let ix = 0, iz = 0;
    if (on) {
      ix = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      iz = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      ix += this.touchMove.x; iz -= this.touchMove.y;
    }
    const sprint = on && (k.has('ShiftLeft') || k.has('ShiftRight') || this.sprintTouch);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wish = new THREE.Vector3(-sin * iz + cos * ix, 0, -cos * iz - sin * ix);
    if (wish.lengthSq() > 1) wish.normalize();
    const speed = sprint ? SPRINT : WALK;
    const accel = this.grounded ? 11 : 2.5;
    const t = 1 - Math.exp(-accel * dt);
    this.vel.x += (wish.x * speed - this.vel.x) * t; this.vel.z += (wish.z * speed - this.vel.z) * t;

    if (on && this.grounded && (k.has('Space') || this.jumpQueued)) { this.vy = JUMP; this.grounded = false; }
    this.jumpQueued = false;
    this.vy -= GRAVITY * dt; this.pos.y += this.vy * dt;
    if (this.pos.y <= this.groundY) { if (!this.grounded && this.vy < -3) { this.land = Math.min(1, -this.vy / 12); this.onLand?.(this.land); } this.pos.y = this.groundY; this.vy = 0; this.grounded = true; }

    // move with sliding against bounds, then push out of obstacles
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    if (inBounds(nx, this.pos.z, bounds)) this.pos.x = nx; else this.vel.x *= 0.2;
    if (inBounds(this.pos.x, nz, bounds)) this.pos.z = nz; else this.vel.z *= 0.2;
    for (let it = 0; it < 2; it++) for (const c of colliders) pushOut(this.pos, c);

    // camera feel
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded) this.bob += hs * dt * 1.25;
    const bobAmt = Math.min(1, hs / SPRINT) * (this.grounded ? 1 : 0);
    this.land = Math.max(0, this.land - dt * 3);
    const bobY = Math.sin(this.bob * 2) * 0.055 * bobAmt - this.land * 0.25;
    const bobX = Math.cos(this.bob) * 0.035 * bobAmt;
    this.camera.position.set(this.pos.x + cos * bobX, this.pos.y + EYE + bobY, this.pos.z - sin * bobX);
    const strafeRoll = -(this.vel.x * cos - this.vel.z * sin) * 0.004;
    this.camera.rotation.set(this.pitch, this.yaw, strafeRoll + Math.cos(this.bob) * 0.004 * bobAmt);
    const fov = this.baseFov + (sprint && hs > WALK + 1 ? 9 : 0);
    this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-6 * dt)); this.camera.updateProjectionMatrix();
    this.speed = hs;
  }
}

// Bounds: list of regions; you must stay inside at least one.
function inBounds(x, z, bounds) {
  if (!bounds?.length) return true;
  for (const b of bounds) {
    if (b.type === 'circle' && Math.hypot(x - b.x, z - b.z) < b.r - RADIUS) return true;
    if (b.type === 'box' && x > b.minX + RADIUS && x < b.maxX - RADIUS && z > b.minZ + RADIUS && z < b.maxZ - RADIUS) return true;
  }
  return false;
}

function pushOut(p, c) {
  if (c.type === 'circle') {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + RADIUS;
    if (d < min && d > 1e-5) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; }
  } else {
    const cx = Math.max(c.minX, Math.min(p.x, c.maxX)), cz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d > 1e-5) { if (d < RADIUS) { p.x = cx + dx / d * RADIUS; p.z = cz + dz / d * RADIUS; } }
    else { // inside: exit via the shallowest side
      const opts = [[p.x - c.minX + RADIUS, -1, 0], [c.maxX - p.x + RADIUS, 1, 0], [p.z - c.minZ + RADIUS, 0, -1], [c.maxZ - p.z + RADIUS, 0, 1]].sort((a, b) => a[0] - b[0]);
      p.x += opts[0][1] * opts[0][0]; p.z += opts[0][2] * opts[0][0];
    }
  }
}
