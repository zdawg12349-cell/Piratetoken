// Tiny WebAudio synth: all sounds generated at runtime (no files, works offline).
let ctx = null, master = null, noiseBuf = null, musicGain = null;
export const Audio = {
  vol: 0.6,
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = this.vol; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.35; musicGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  },
  setVolume(v) { this.vol = v; if (master) master.gain.value = v; },
  get t() { return ctx ? ctx.currentTime : 0; },
  noise(dur, freq, q, gain, type = 'lowpass', when = 0, dest = master) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); const t = ctx.currentTime + when;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(freq, dur, gain, type = 'sine', when = 0, slideTo = 0, attack = 0.005, dest = master) {
    if (!ctx) return;
    const o = ctx.createOscillator(); o.type = type; const t = ctx.currentTime + when;
    o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  },
  shot(type, dist = 0) {
    const v = Math.max(0.05, 1 - dist / 220);
    switch (type) {
      case 'ar': this.noise(0.18, 1800, 0.8, 0.5 * v); this.tone(140, 0.08, 0.3 * v, 'square', 0, 60); break;
      case 'smg': this.noise(0.1, 2600, 0.8, 0.35 * v); this.tone(200, 0.05, 0.2 * v, 'square', 0, 90); break;
      case 'pump': case 'tac': this.noise(0.45, 900, 0.6, 0.8 * v); this.tone(90, 0.25, 0.5 * v, 'sawtooth', 0, 40); if (type === 'pump' && v > 0.6) { this.noise(0.05, 3000, 2, 0.25, 'bandpass', 0.35); this.noise(0.05, 2500, 2, 0.25, 'bandpass', 0.5); } break;
      case 'sniper': this.noise(0.8, 1200, 0.5, 0.9 * v); this.tone(70, 0.5, 0.6 * v, 'sawtooth', 0, 30); break;
      case 'pistol': this.noise(0.12, 2200, 0.9, 0.4 * v); this.tone(260, 0.06, 0.2 * v, 'square', 0, 120); break;
      case 'rocket': this.noise(0.6, 600, 0.5, 0.5 * v); this.tone(220, 0.5, 0.15 * v, 'sawtooth', 0, 80); break;
      case 'swing': this.noise(0.15, 1400, 1.5, 0.2, 'bandpass'); break;
    }
  },
  boom(dist = 0) { const v = Math.max(0.05, 1 - dist / 300); this.noise(1.2, 400, 0.4, 1.0 * v); this.tone(55, 0.9, 0.7 * v, 'sine', 0, 25); },
  hit(head) { this.tone(head ? 1500 : 900, 0.07, 0.25, 'triangle'); if (head) this.tone(2200, 0.09, 0.15, 'sine', 0.02); },
  shieldHit() { this.tone(1300, 0.08, 0.18, 'sine', 0, 1700); },
  hurt() { this.noise(0.15, 500, 1, 0.4); },
  elim() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.25, 0.22, 'triangle', i * 0.06)); },
  reload() { this.noise(0.05, 3000, 3, 0.3, 'bandpass'); this.noise(0.05, 2000, 3, 0.3, 'bandpass', 0.25); },
  pickup() { this.tone(880, 0.08, 0.15, 'triangle'); this.tone(1320, 0.1, 0.12, 'triangle', 0.05); },
  click() { this.tone(1000, 0.03, 0.1, 'square'); },
  step() { this.noise(0.06, 700, 1, 0.08); },
  land() { this.noise(0.2, 400, 1, 0.3); },
  heal() { [660, 880, 990].forEach((f, i) => this.tone(f, 0.2, 0.08, 'sine', i * 0.08)); },
  stormTick() { this.tone(180, 0.2, 0.15, 'sawtooth', 0, 120); },
  chestHum(dist) { const v = Math.max(0, 1 - dist / 14) * 0.05; if (v > 0.003) { this.tone(1567 + Math.random() * 400, 0.5, v, 'sine', 0, 0, 0.1); } },
  chestOpen() {
    this.noise(0.25, 800, 1, 0.3);
    [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.5, 0.12, 'triangle', 0.08 + i * 0.05));
  },
  // ---------- Pirate Shop Access reveal cues (timed to the sequence) ----------
  tokenSearch() { for (let i = 0; i < 10; i++) this.tone(600 + i * 120, 0.18, 0.06, 'triangle', i * 0.09); this.noise(1.2, 3000, 0.5, 0.08, 'highpass'); },
  tokenGoldChest() { this.tone(220, 2.8, 0.12, 'sawtooth', 0, 440, 0.6); this.tone(330, 2.8, 0.08, 'triangle', 0, 660, 0.6); for (let i = 0; i < 16; i++) this.tone(1800 + Math.random() * 1600, 0.2, 0.05, 'sine', i * 0.18); },
  tokenFlash() { this.noise(1.6, 1200, 0.3, 0.9); this.tone(110, 1.4, 0.5, 'sine', 0, 55); [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, 1.2, 0.12, 'triangle', 0.02 * i)); },
  tokenHover() { this.tone(392, 1.1, 0.08, 'sine', 0, 784, 0.4); this.noise(1.0, 5000, 0.5, 0.05, 'highpass'); },
  tokenLine() { this.tone(2400, 0.12, 0.2, 'square', 0, 4800); },
  tokenMedal() { this.noise(0.9, 2500, 0.6, 0.6); this.tone(98, 0.8, 0.5, 'sine', 0, 49); },
  tokenBanner() {
    const ch = [[523, 659, 784], [587, 740, 880], [659, 831, 988, 1319]];
    ch.forEach((c, i) => c.forEach(f => { this.tone(f, i === 2 ? 2.2 : 0.35, 0.12, 'sawtooth', i * 0.16, 0, 0.01); this.tone(f * 2, i === 2 ? 2.2 : 0.35, 0.05, 'triangle', i * 0.16); }));
    this.noise(1.5, 6000, 0.5, 0.15, 'highpass', 0.3);
    this.tone(65, 1.6, 0.5, 'sine', 0.32, 40);
  },
  // ---------- simple emote music loop ----------
  _emoteTimer: null,
  startEmoteMusic(bpm, seed = 1) {
    this.stopEmoteMusic(); if (!ctx) return;
    const beat = 60 / bpm; let i = 0;
    const scale = [0, 3, 5, 7, 10, 12]; const root = 196 * Math.pow(2, (seed % 5) / 12);
    const tick = () => {
      const b = i % 8;
      if (b % 2 === 0) this.tone(60, 0.18, 0.35, 'sine', 0, 40, 0.002, musicGain);
      if (b % 4 === 2) this.noise(0.12, 2000, 0.7, 0.2, 'bandpass', 0, musicGain);
      this.noise(0.03, 8000, 1, 0.06, 'highpass', beat / 2, musicGain);
      const n = scale[(seed * 7 + i * 3) % scale.length];
      this.tone(root * Math.pow(2, n / 12), beat * 0.9, 0.08, 'square', 0, 0, 0.005, musicGain);
      if (b === 0) this.tone(root / 2, beat * 3.5, 0.1, 'triangle', 0, 0, 0.01, musicGain);
      i++;
    };
    tick(); this._emoteTimer = setInterval(tick, beat * 1000);
  },
  stopEmoteMusic() { if (this._emoteTimer) { clearInterval(this._emoteTimer); this._emoteTimer = null; } },
};
