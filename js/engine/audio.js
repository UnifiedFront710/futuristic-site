// Generated sound (no audio files): ambient room tone per space, distant traffic swells,
// and footsteps whose timbre depends on the floor. Starts on the first click (browser rule).
const SURFACES = {
  stone: { freq: 900, q: 0.9, decay: 0.09, gain: 0.32 },
  wood:  { freq: 420, q: 1.4, decay: 0.12, gain: 0.38 },
  metal: { freq: 2400, q: 6, decay: 0.16, gain: 0.22 },
  rubber:{ freq: 300, q: 0.7, decay: 0.07, gain: 0.3 },
};
// per-space ambience: low rumble level, hum pitch, "air" hiss, traffic swells
const SPACES = {
  hub:     { rumble: 0.5, hum: 55, humGain: 0.03, hiss: 0.05, traffic: true, surface: 'stone' },
  command: { rumble: 0.15, hum: 110, humGain: 0.06, hiss: 0.03, traffic: false, surface: 'rubber' },
  news:    { rumble: 0.15, hum: 82, humGain: 0.04, hiss: 0.04, traffic: false, surface: 'stone' },
  loft:    { rumble: 0.22, hum: 60, humGain: 0.012, hiss: 0.02, traffic: true, surface: 'wood' },
  foundry: { rumble: 0.35, hum: 48, humGain: 0.05, hiss: 0.06, traffic: false, surface: 'stone' },
};

export class Sound {
  constructor() { this.ctx = null; this.space = 'hub'; this.stepPhase = 0; this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.7; this.master.connect(c.destination);
    // shared noise buffer
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { const wn = Math.random() * 2 - 1; b = (b + 0.02 * wn) / 1.02; d[i] = b * 3.5; }   // brown noise
    this.brown = buf;
    const wbuf = c.createBuffer(1, c.sampleRate, c.sampleRate), wd = wbuf.getChannelData(0); for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    this.white = wbuf;
    // rumble bed
    const loop = (buffer) => { const s = c.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(); return s; };
    const rumbleF = c.createBiquadFilter(); rumbleF.type = 'lowpass'; rumbleF.frequency.value = 180;
    this.rumble = c.createGain(); loop(this.brown).connect(rumbleF).connect(this.rumble).connect(this.master);
    // air / ventilation hiss
    const hissF = c.createBiquadFilter(); hissF.type = 'bandpass'; hissF.frequency.value = 3000; hissF.Q.value = 0.4;
    this.hiss = c.createGain(); loop(this.white).connect(hissF).connect(this.hiss).connect(this.master);
    // electrical hum (two detuned oscillators)
    this.hum = c.createGain(); this.humOsc = [0, 1.003].map((k) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.start(); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; o.connect(f).connect(this.hum); return { o, k }; });
    this.hum.connect(this.master);
    this.setSpace(this.space, 0.01);
    this.#traffic();
  }

  setSpace(name, fade = 1.2) {
    this.space = name; if (!this.ctx) return;
    const s = SPACES[name] ?? SPACES.hub, t = this.ctx.currentTime;
    this.rumble.gain.setTargetAtTime(s.rumble, t, fade / 3);
    this.hiss.gain.setTargetAtTime(s.hiss, t, fade / 3);
    this.hum.gain.setTargetAtTime(s.humGain, t, fade / 3);
    for (const { o, k } of this.humOsc) o.frequency.setTargetAtTime(s.hum * k, t, 0.1);
  }

  // distant hover-traffic passing by: filtered noise swells with a doppler-ish sweep
  #traffic() {
    const c = this.ctx;
    const go = () => {
      const s = SPACES[this.space] ?? SPACES.hub;
      if (s.traffic && !this.muted) {
        const src = c.createBufferSource(); src.buffer = this.white;
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
        const g = c.createGain(); const t = c.currentTime, dur = 2.5 + Math.random() * 3;
        const f0 = 300 + Math.random() * 500;
        f.frequency.setValueAtTime(f0 * 1.4, t); f.frequency.linearRampToValueAtTime(f0 * 0.7, t + dur);
        const peak = (this.space === 'loft' ? 0.04 : 0.09) * (0.4 + Math.random() * 0.6);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + dur * 0.5); g.gain.linearRampToValueAtTime(0, t + dur);
        const pan = c.createStereoPanner ? c.createStereoPanner() : null;
        if (pan) { pan.pan.setValueAtTime(Math.random() < 0.5 ? -0.8 : 0.8, t); pan.pan.linearRampToValueAtTime(-pan.pan.value, t + dur); }
        src.connect(f).connect(g); (pan ? g.connect(pan).connect(this.master) : g.connect(this.master));
        src.start(t, Math.random()); src.stop(t + dur + 0.1);
      }
      setTimeout(go, 1500 + Math.random() * 4000);
    };
    go();
  }

  #step(surfaceName, strength) {
    const c = this.ctx, s = SURFACES[surfaceName] ?? SURFACES.stone, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.white;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = s.freq * (0.85 + Math.random() * 0.3); f.Q.value = s.q;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(s.gain * strength, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + s.decay);
    src.connect(f).connect(g).connect(this.master); src.start(t, Math.random() * 0.5); src.stop(t + s.decay + 0.05);
    if (surfaceName === 'wood' && Math.random() < 0.15) { // the odd creaky board
      const o = c.createOscillator(), og = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(180, t + 0.05); o.frequency.linearRampToValueAtTime(140, t + 0.3);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.02, t + 0.1); og.gain.linearRampToValueAtTime(0, t + 0.35); o.connect(og).connect(this.master); o.start(t); o.stop(t + 0.4);
    }
  }

  /** Call every frame with the player's horizontal speed and whether they're on the ground. */
  update(dt, speed, grounded, surface) {
    if (!this.ctx || this.muted) return;
    if (!grounded || speed < 0.6) { this.stepPhase = 0.6; return; }
    this.stepPhase += dt * (1.1 + speed * 0.28);           // faster cadence when sprinting
    if (this.stepPhase >= 1) { this.stepPhase -= 1; this.#step(surface ?? SPACES[this.space]?.surface, Math.min(1, 0.45 + speed / 12)); }
  }
  land(strength) { if (this.ctx && !this.muted) this.#step(SPACES[this.space]?.surface, Math.min(1.4, 0.6 + strength)); }
  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.1); return this.muted; }
}
