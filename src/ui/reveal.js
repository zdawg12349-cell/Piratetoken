// "PIRATE SHOP ACCESS" token reveal.
// Timeline measured frame-by-frame from the reference clip (brightness-tracked at 20 fps):
//   0.00  search completes  -> golden light pours out of the chest (screen warms instantly)
//   1.30  light cuts        -> chest turns into a floating GOLD chest (bobbing, sparkling)
//   4.45  FLASH             -> instant yellow-white flash (peak, dip, re-peak, ~0.9 s decay), chest bursts, loot pops
//   +0.40 glowing gold CUBE rises above the chest
//   +0.95..1.50 screen darkens (vignette)
//   +1.55 cube squashes into a horizontal LINE flash
//   +1.62 golden MEDALLION pops with a bright ring
//   +1.72 ring BURST expands, gold shards fly
//   +1.92 BANNER slams in: huge "PIRATE SHOP ACCESS" + plate "YOU FOUND / PIRATE SHOP ACCESS"
import * as THREE from 'three';
import { MAT } from '../geo.js';
import { makeChestMesh, CHEST_H } from '../world/chest.js';
import { Audio } from '../audio.js';
import { makeConsumable, chestLoot } from '../entities/weapons.js';
import { easeOutBack, easeOutCubic, clamp, lerp } from '../util.js';

const A_END = 1.30, FLASH = 4.45;
const CUBE_IN = FLASH + 0.40, VIG0 = FLASH + 0.95, VIG1 = FLASH + 1.50;
const LINE = FLASH + 1.55, MEDAL = FLASH + 1.62, BURST = FLASH + 1.72, BANNER = FLASH + 1.92;
const HOLD = 3.8, FADE = 0.7;
export const REVEAL_END = BANNER + HOLD + FADE;

// flash opacity keyed to the measured luma curve (relative to baseline)
const FLASH_KEYS = [[0, 0], [0.05, 0.78], [0.10, 0.52], [0.15, 0.66], [0.20, 0.76], [0.27, 0.74], [0.32, 0.60], [0.37, 0.53], [0.42, 0.45], [0.50, 0.40], [0.60, 0.36], [0.70, 0.31], [0.80, 0.24], [0.90, 0.14], [1.0, 0.05], [1.1, 0]];
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return lerp(v0, v1, (t - t0) / (t1 - t0)); }
  return keys[keys.length - 1][1];
}

// ---------- original medallion artwork (gold doubloon with compass rose + crossed cutlasses) ----------
export function drawMedallion(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const R = size / 2; x.translate(R, R);
  // outer rim with notches
  const rim = x.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
  rim.addColorStop(0, '#fff6c2'); rim.addColorStop(0.55, '#ffc53a'); rim.addColorStop(1, '#a8600c');
  x.fillStyle = rim; x.beginPath();
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r = i % 2 ? R * 0.96 : R * 0.99; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.closePath(); x.fill();
  x.strokeStyle = 'rgba(110,55,5,0.8)'; x.lineWidth = R * 0.03; x.beginPath(); x.arc(0, 0, R * 0.82, 0, Math.PI * 2); x.stroke();
  const inner = x.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.05, 0, 0, R * 0.8);
  inner.addColorStop(0, '#fff2a8'); inner.addColorStop(0.6, '#f0a922'); inner.addColorStop(1, '#c47612');
  x.fillStyle = inner; x.beginPath(); x.arc(0, 0, R * 0.79, 0, Math.PI * 2); x.fill();
  // crossed cutlasses
  for (const s of [-1, 1]) {
    x.save(); x.rotate(s * Math.PI / 4);
    x.fillStyle = '#fff8d8'; x.strokeStyle = '#8a4a08'; x.lineWidth = R * 0.02;
    x.beginPath(); x.moveTo(-R * 0.05, -R * 0.68); x.quadraticCurveTo(R * 0.09, -R * 0.2, R * 0.04, R * 0.42); x.lineTo(-R * 0.04, R * 0.42); x.lineTo(-R * 0.05, -R * 0.68); x.fill(); x.stroke();
    x.fillStyle = '#8a4a08'; x.fillRect(-R * 0.13, R * 0.42, R * 0.26, R * 0.05); x.fillRect(-R * 0.03, R * 0.47, R * 0.06, R * 0.16);
    x.restore();
  }
  // compass rose (8 points)
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 - Math.PI / 2, L = i % 2 ? R * 0.42 : R * 0.66, w = i % 2 ? R * 0.08 : R * 0.12;
    x.save(); x.rotate(a + Math.PI / 2);
    x.beginPath(); x.moveTo(0, -L); x.lineTo(w, 0); x.lineTo(0, w * 0.6); x.lineTo(-w, 0); x.closePath();
    x.fillStyle = i % 2 ? '#ffd970' : '#fff4c4'; x.fill(); x.strokeStyle = '#7a3e06'; x.lineWidth = R * 0.018; x.stroke();
    x.beginPath(); x.moveTo(0, -L); x.lineTo(w, 0); x.lineTo(0, 0); x.closePath(); x.fillStyle = 'rgba(180,100,10,0.45)'; x.fill();
    x.restore();
  }
  // centre gem
  const gm = x.createRadialGradient(-R * 0.03, -R * 0.03, 1, 0, 0, R * 0.12);
  gm.addColorStop(0, '#e9ffff'); gm.addColorStop(0.5, '#4fd6ff'); gm.addColorStop(1, '#0a6a9a');
  x.fillStyle = gm; x.beginPath(); x.arc(0, 0, R * 0.11, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#7a3e06'; x.lineWidth = R * 0.025; x.stroke();
  // shine
  x.globalCompositeOperation = 'lighter';
  const sh = x.createLinearGradient(-R, -R, R, R); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,240,0.35)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)');
  x.fillStyle = sh; x.beginPath(); x.arc(0, 0, R * 0.98, 0, Math.PI * 2); x.fill();
  return c;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.25, 'rgba(255,210,90,0.8)'); g.addColorStop(0.6, 'rgba(255,160,30,0.25)'); g.addColorStop(1, 'rgba(255,140,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}

const BOLT = '<svg viewBox="0 0 60 120" preserveAspectRatio="none"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c0"/><stop offset=".5" stop-color="#ffc83a"/><stop offset="1" stop-color="#b8650f"/></linearGradient></defs><path d="M38 0 L6 64 L26 64 L14 120 L54 46 L33 46 L48 0 Z" fill="url(#bg1)" stroke="#7a3e06" stroke-width="2.5" stroke-linejoin="round"/></svg>';

export class TokenReveal {
  constructor(game) {
    this.game = game; this.active = false; this.t = 0;
    this.medal = drawMedallion(256);
    this.glowTex = glowTexture();
    // DOM overlay
    const root = document.createElement('div'); root.id = 'reveal'; root.innerHTML = `
      <div class="rv-warm"></div><div class="rv-flash"></div><div class="rv-vig"></div>
      <div class="rv-banner">
        <div class="rv-big"><span>PIRATE SHOP ACCESS</span></div>
        <div class="rv-streak l"></div><div class="rv-streak r"></div>
        <div class="rv-plate">
          <div class="rv-bolt l">${BOLT}</div><div class="rv-bolt r">${BOLT}</div>
          <div class="rv-found">YOU FOUND</div>
          <div class="rv-title">PIRATE SHOP<br>ACCESS</div>
        </div>
      </div>
      <canvas class="rv-canvas"></canvas>`;
    document.getElementById('ui').appendChild(root);
    this.root = root;
    this.el = { warm: root.querySelector('.rv-warm'), flash: root.querySelector('.rv-flash'), vig: root.querySelector('.rv-vig'), banner: root.querySelector('.rv-banner'), big: root.querySelector('.rv-big'), plate: root.querySelector('.rv-plate'), streaks: root.querySelectorAll('.rv-streak') };
    this.canvas = root.querySelector('.rv-canvas'); this.ctx = this.canvas.getContext('2d');
    this.shards = [];
    // permanent light (avoids shader recompiles mid-game)
    this.light = game.revealLight;
  }
  start(chest) {
    const g = this.game;
    this.active = true; this.t = 0; this.chest = chest; chest.busy = true; chest.opened = true;
    this.root.style.display = 'block';
    this.resize();
    this.shards.length = 0; this.flags = {};
    const base = new THREE.Vector3(chest.x, chest.y, chest.z); this.base = base;
    // light beam
    const bg = new THREE.CylinderGeometry(1.1, 0.45, 7, 16, 1, true); bg.translate(0, 3.5, 0);
    this.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.beam.position.copy(base).y += CHEST_H * 0.6; g.scene.add(this.beam);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.glow.position.copy(base).y += 0.8; this.glow.scale.setScalar(4); g.scene.add(this.glow);
    this.light.position.copy(base).y += 1.4;
    Audio.tokenSearch();
    g.hud.toast('', 0);
  }
  resize() {
    const W = innerWidth, H = innerHeight;
    this.canvas.width = W; this.canvas.height = H;
    // big text: fill ~full width like the original (slightly clipped at the edges), capped by height
    const span = this.el.big.firstElementChild;
    span.style.fontSize = '100px';
    const w = span.getBoundingClientRect().width || 800;
    const fs = Math.min(100 * (W * 1.02) / w, H * 0.2);
    span.style.fontSize = fs + 'px';
    this.root.style.setProperty('--H', H + 'px');
  }
  spawnShards(x, y, n, sp0, sp1, life = 1.6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = sp0 + Math.random() * (sp1 - sp0);
      this.shards.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, size: 6 + Math.random() * 12, life: life * (0.6 + Math.random() * 0.6), max: 0, hue: Math.random() });
      this.shards[this.shards.length - 1].max = this.shards[this.shards.length - 1].life;
    }
  }
  once(k) { if (this.flags[k]) return false; this.flags[k] = true; return true; }
  update(dt) {
    if (!this.active) return;
    const g = this.game, t = (this.t += dt);
    const W = this.canvas.width, H = this.canvas.height, ctx = this.ctx;
    const c = this.chest, fx = g.fx;
    // ---------------- Phase A: light pours out ----------------
    if (t < A_END) {
      const k = clamp(t / 0.06, 0, 1);
      this.el.warm.style.opacity = (0.16 * k).toFixed(3);
      this.beam.material.opacity = 0.55 * k * (0.9 + Math.sin(t * 40) * 0.1);
      this.beam.scale.set(1 + t * 0.4, 1, 1 + t * 0.4);
      this.glow.material.opacity = 0.9 * k;
      this.light.intensity = 9 * k; this.light.distance = 16;
      // lid rattles open a crack
      c.mesh.userData.hinge.rotation.x = -0.25 - Math.abs(Math.sin(t * 22)) * 0.12;
      if (Math.random() < 0.6) fx.spawn(c.x + (Math.random() - 0.5), c.y + 0.7, c.z + (Math.random() - 0.5), (Math.random() - 0.5) * 2, 4 + Math.random() * 3, (Math.random() - 0.5) * 2, 1, 0.12, 1, 0.85, 0.3, 1);
    } else if (this.once('B')) {
      // ---------------- Phase B: becomes the floating GOLD chest ----------------
      this.el.warm.style.opacity = '0';
      this.beam.material.opacity = 0;
      this.light.intensity = 3.5;
      c.mesh.visible = false;
      this.gold = makeChestMesh(MAT.vc, true);
      this.gold.position.copy(this.base); this.gold.rotation.y = c.ry; g.scene.add(this.gold);
      fx.burst(c.x, c.y + 0.6, c.z, 50, 5, 0.9, 0.15, 1, 0.85, 0.3, 2);
      Audio.tokenGoldChest();
    }
    if (t >= A_END && t < FLASH) {
      const u = t - A_END;
      const lift = easeOutCubic(Math.min(1, u / 0.6)) * 0.55;
      this.gold.position.y = this.base.y + lift + Math.sin(u * 3.2) * 0.06;
      this.gold.rotation.y = c.ry + Math.sin(u * 1.6) * 0.35;
      this.gold.rotation.z = Math.sin(u * 2.3) * 0.08; this.gold.rotation.x = -0.12;
      this.gold.userData.hinge.rotation.x = -0.15 - Math.max(0, Math.sin(u * 5)) * 0.1 - u * 0.04;
      this.glow.material.opacity = 0.55 + Math.sin(u * 6) * 0.15; this.glow.position.y = this.gold.position.y + 0.5;
      this.light.intensity = 3 + Math.sin(u * 6) * 0.8 + u * 0.6;
      if (Math.random() < 0.7) { const a = Math.random() * 6.28; fx.spawn(c.x + Math.cos(a) * 0.9, this.gold.position.y + Math.random() * 1.0, c.z + Math.sin(a) * 0.9, 0, 0.8, 0, 0.9, 0.1, 1, 0.92, 0.5, -0.3); }
      if (u > 2.4 && Math.random() < 0.5) fx.spawn(c.x, this.gold.position.y + 0.6, c.z, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.4, 0.1, 1, 1, 0.8, 0);
    }
    // ---------------- FLASH ----------------
    if (t >= FLASH && this.once('flash')) {
      Audio.tokenFlash();
      g.scene.remove(this.gold); this.gold = null;
      fx.burst(c.x, c.y + 0.9, c.z, 160, 11, 1.4, 0.16, 1, 0.82, 0.25, 6, 3);
      fx.burst(c.x, c.y + 0.9, c.z, 60, 4, 2.0, 0.28, 1, 0.95, 0.6, -0.5);
      // loot pops out (incl. a Shield Potion like the reference)
      g.loot.popLoot(c, [...chestLoot(), makeConsumable('big', 1)]);
      c.mesh.visible = true; c.mesh.userData.hinge.rotation.x = -1.9; c.openT = 1;
      g.shake(0.35);
    }
    if (t >= FLASH) {
      const f = keyed(FLASH_KEYS, t - FLASH);
      this.el.flash.style.opacity = f.toFixed(3);
      this.light.intensity = Math.max(0, 14 * f);
      this.glow.material.opacity = Math.max(0, f * 1.2); this.glow.scale.setScalar(4 + f * 6);
    }
    // ---------------- glowing CUBE ----------------
    if (t >= CUBE_IN && t < LINE) {
      if (this.once('cube')) {
        Audio.tokenHover();
        const grp = new THREE.Group();
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0xffbf30, transparent: true, opacity: 0.92, fog: false }));
        const shell = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.08, 1.08, 1.08)), new THREE.LineBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, fog: false }));
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        halo.scale.setScalar(3.4);
        grp.add(core, shell, edges, halo); this.cube = grp; this.cubeParts = { core, shell, edges, halo };
        g.scene.add(grp);
      }
      const u = t - CUBE_IN;
      const cube = this.cube;
      const s = easeOutBack(Math.min(1, u / 0.35)) * 0.75;
      cube.scale.setScalar(Math.max(0.01, s));
      cube.position.set(c.x, c.y + 2.6 + u * 0.35 + Math.sin(u * 4) * 0.05, c.z);
      cube.rotation.set(0.35 + Math.sin(u * 2) * 0.1, u * 1.4, 0.2);
      this.cubeParts.halo.material.opacity = 0.6 + Math.sin(u * 10) * 0.15;
      if (Math.random() < 0.5) fx.spawn(cube.position.x + (Math.random() - 0.5) * 1.2, cube.position.y - 0.3, cube.position.z + (Math.random() - 0.5) * 1.2, 0, 0.6, 0, 0.8, 0.08, 1, 0.9, 0.5, -0.2);
    }
    // vignette darkening
    if (t >= VIG0) {
      let v = clamp((t - VIG0) / (VIG1 - VIG0), 0, 1);
      if (t > BANNER + HOLD) v *= 1 - clamp((t - BANNER - HOLD) / FADE, 0, 1);
      this.el.vig.style.opacity = v.toFixed(3);
    }
    // ---------------- 2D overlay: line / medallion / ring / shards ----------------
    ctx.clearRect(0, 0, W, H);
    if (t >= LINE && this.once('line')) {
      Audio.tokenLine();
      // project cube to screen
      const v = this.cube.position.clone().project(g.camera);
      this.sx = (v.x * 0.5 + 0.5) * W; this.sy = (-v.y * 0.5 + 0.5) * H;
      if (v.z > 1 || this.sx < 0 || this.sx > W || this.sy < 0 || this.sy > H) { this.sx = W / 2; this.sy = H * 0.24; }
      g.scene.remove(this.cube); this.cube = null;
    }
    const ex = W / 2, ey = H * 0.205;          // banner emblem anchor
    const mSize = H * 0.13;
    if (t >= LINE && t < MEDAL + 0.02) {
      const u = (t - LINE) / (MEDAL - LINE);
      const w = W * (0.08 + u * 0.22), h = Math.max(2, H * 0.012 * (1 - u));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(this.sx - w, 0, this.sx + w, 0);
      gr.addColorStop(0, 'rgba(255,200,60,0)'); gr.addColorStop(0.5, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = gr; ctx.fillRect(this.sx - w, this.sy - h, w * 2, h * 2);
      ctx.fillStyle = 'rgba(255,240,180,0.7)'; ctx.beginPath(); ctx.ellipse(this.sx, this.sy, H * 0.03, H * 0.03 * (1 - u * 0.5), 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (t >= MEDAL) {
      const u = t - MEDAL;
      // medallion travels from the cube spot to the banner anchor
      const mk = easeOutCubic(clamp(u / (BANNER - MEDAL + 0.1), 0, 1));
      const mx = lerp(this.sx, ex, mk), my = lerp(this.sy, ey, mk);
      let fade = 1; if (t > BANNER + HOLD) fade = 1 - clamp((t - BANNER - HOLD) / FADE, 0, 1);
      if (this.once('medal')) Audio.tokenMedal();
      // bright ring around medallion (0..0.1s) then BURST ring expanding
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
      if (t < BURST + 0.45) {
        const bu = Math.max(0, t - BURST);
        const rr = t < BURST ? mSize * (0.75 + u * 2) : mSize * (0.95 + easeOutCubic(Math.min(1, bu / 0.4)) * 1.9);
        const alpha = t < BURST ? 1 : 1 - bu / 0.45;
        ctx.strokeStyle = `rgba(255,230,140,${alpha})`; ctx.lineWidth = H * 0.012 * (t < BURST ? 1 : 1 - bu / 0.5) + 1;
        ctx.shadowColor = 'rgba(255,190,40,1)'; ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(mx, my, rr, 0, Math.PI * 2); ctx.stroke();
        // inner glow disc
        const gg = ctx.createRadialGradient(mx, my, 0, mx, my, rr);
        gg.addColorStop(0, `rgba(255,250,210,${0.9 * alpha})`); gg.addColorStop(0.5, `rgba(255,190,50,${0.55 * alpha})`); gg.addColorStop(1, 'rgba(255,150,0,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(mx, my, rr, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
      // soft glow behind medallion
      const gl = ctx.createRadialGradient(mx, my, 0, mx, my, mSize * 1.1);
      gl.addColorStop(0, 'rgba(255,220,120,0.55)'); gl.addColorStop(1, 'rgba(255,160,0,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(mx, my, mSize * 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // medallion itself (pop scale)
      const ps = u < 0.08 ? 0.5 + u / 0.08 * 0.75 : 1.25 - Math.min(0.25, (u - 0.08) * 1.5);
      const spin = Math.cos(Math.min(1, u / 0.35) * Math.PI * 2);   // one coin flip
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(mx, my); ctx.scale(ps * Math.max(0.15, Math.abs(spin)), ps);
      ctx.drawImage(this.medal, -mSize / 2, -mSize / 2, mSize, mSize);
      ctx.restore();
      if (t >= BURST && this.once('burst')) { this.spawnShards(mx, my, 90, 250, 1100, 1.4); }
      if (t >= BURST && t < BURST + 0.15) {
        // white-hot flash at burst
        this.el.flash.style.opacity = Math.max(parseFloat(this.el.flash.style.opacity) || 0, 0.35 * (1 - (t - BURST) / 0.15)).toFixed(3);
      }
      this.mx = mx; this.my = my;
    }
    // ---------------- BANNER ----------------
    if (t >= BANNER) {
      const u = t - BANNER;
      if (this.once('banner')) {
        Audio.tokenBanner();
        this.el.banner.style.display = 'block';
        this.spawnShards(ex, ey + H * 0.08, 70, 150, 700, 2.2);
        this.game.onTokenFound();
      }
      const k = Math.min(1, u / 0.22);
      const s = 1 + (1 - easeOutBack(k)) * 0.45;
      let op = Math.min(1, u / 0.1);
      if (t > BANNER + HOLD) op = 1 - clamp((t - BANNER - HOLD) / FADE, 0, 1);
      this.el.banner.style.opacity = op.toFixed(3);
      this.el.big.style.transform = `translate(-50%,-50%) scale(${(1 + (1 - easeOutCubic(Math.min(1, u / 0.3))) * 0.6).toFixed(4)})`;
      this.el.plate.style.transform = `translate(-50%,0) scale(${s.toFixed(4)}, ${(s * Math.min(1, 0.3 + k)).toFixed(4)})`;
      const sk = easeOutCubic(clamp((u - 0.08) / 0.35, 0, 1));
      this.el.streaks.forEach(e => e.style.transform = `scaleX(${sk.toFixed(3)})`);
      // gentle shimmer on the big text
      this.el.big.style.setProperty('--shine', ((u * 0.6) % 1.6 - 0.3).toFixed(3));
      if (u > 0.2 && u < HOLD && Math.random() < 0.25) this.spawnShards(ex + (Math.random() - 0.5) * W * 0.4, ey + H * 0.1, 1, 30, 120, 1.6);
    }
    // shards
    if (this.shards.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const s = this.shards[i]; s.life -= dt; if (s.life <= 0) { this.shards.splice(i, 1); continue; }
        s.vx *= 1 - 1.8 * dt; s.vy = s.vy * (1 - 1.8 * dt) + 140 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
        const a = Math.min(1, s.life / s.max * 2);
        ctx.fillStyle = s.hue < 0.5 ? `rgba(255,214,90,${a})` : `rgba(255,245,190,${a})`;
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.r); const z = s.size * (H / 1080) * 1.6;
        ctx.beginPath(); ctx.moveTo(0, -z); ctx.lineTo(z * 0.7, z * 0.6); ctx.lineTo(-z * 0.7, z * 0.6); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
    if (t >= REVEAL_END) this.finish();
  }
  finish() {
    const g = this.game;
    this.active = false; this.root.style.display = 'none'; this.el.banner.style.display = 'none';
    this.el.flash.style.opacity = 0; this.el.vig.style.opacity = 0; this.el.warm.style.opacity = 0;
    this.light.intensity = 0;
    for (const o of [this.beam, this.glow, this.gold, this.cube]) if (o) g.scene.remove(o);
    this.beam = this.glow = this.gold = this.cube = null;
    if (this.chest) this.chest.busy = false;
    g.hud.toast('PIRATE SHOP ACCESS UNLOCKED — the whole Item Shop is FREE!', 5);
  }
}
