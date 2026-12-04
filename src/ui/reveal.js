// "PIRATE SHOP ACCESS" token reveal.
// Choreography + timing measured frame-by-frame from the reference clip (t = 0 when the search completes;
// reference time = t + 3.5 s). Art is original, the motion/timing follows the clip:
//   search   the SAME chest glows gold while you search it (aura, ground light, sparks) - no chest swap
//   0.00     lid bursts open, a gold light shaft flares up, chest keeps glowing gold with sparkles
//   2.70     radial light-ray burst out of the chest + white streaks fly across the screen
//   3.05     the player is engulfed in a white-gold glow, twinkling stars
//   3.62     loot pops; a translucent gold CUBE leaps from the chest to the upper centre and keeps GROWING
//   4.15     screen darkens/warms (vignette)
//   4.80     cube collapses into a bright disc with a horizontal LINE flare
//   4.90     medallion appears inside a bright ring
//   5.00     ring BURSTS outward, gold shards fly
//   5.20     banner: huge "PIRATE SHOP ACCESS", plate "YOU FOUND / PIRATE SHOP ACCESS", bolts, streaks, rays
import * as THREE from 'three';
import { Audio } from '../audio.js';
import { makeConsumable, chestLoot } from '../entities/weapons.js';
import { easeOutBack, easeOutCubic, clamp, lerp } from '../util.js';

const T_RAYS = 2.70, T_PG0 = 3.05, T_CUBE = 3.62, T_CUBE_TOP = 3.76, T_VIG0 = 4.15, T_VIG1 = 4.75;
const T_LINE = 4.80, T_MEDAL = 4.90, T_BURST = 5.00, T_BANNER = 5.12, HOLD = 3.8, FADE = 0.7;
export const REVEAL_END = T_BANNER + HOLD + FADE;

// screen warmth (screen-blend overlay) keyed to the reference brightness curve
const WARM_KEYS = [[0, 0], [0.03, 0.10], [0.25, 0.07], [0.7, 0.025], [2.69, 0.025], [2.72, 0.28], [2.85, 0.17], [3.0, 0.06], [3.2, 0.03],
  [3.86, 0.03], [3.9, 0.13], [4.15, 0.12], [4.5, 0]];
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

function radialTex(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
function shaftTex() {   // soft vertical light shaft
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  const h = x.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(255,190,60,0)'); h.addColorStop(0.5, 'rgba(255,236,170,1)'); h.addColorStop(1, 'rgba(255,190,60,0)');
  x.fillStyle = h; x.fillRect(0, 0, 64, 256);
  x.globalCompositeOperation = 'destination-in';
  const v = x.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.35, 'rgba(0,0,0,0.8)'); v.addColorStop(0.85, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0.3)');
  x.fillStyle = v; x.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}
const add = (o) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...o });

const BOLT = '<svg viewBox="0 0 60 120" preserveAspectRatio="none"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c0"/><stop offset=".5" stop-color="#ffc83a"/><stop offset="1" stop-color="#b8650f"/></linearGradient></defs><path d="M38 0 L6 64 L26 64 L14 120 L54 46 L33 46 L48 0 Z" fill="url(#bg1)" stroke="#7a3e06" stroke-width="2.5" stroke-linejoin="round"/></svg>';

// 4-point twinkle star
function star(ctx, x, y, r, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
  ctx.fillStyle = '#fffef4'; ctx.shadowColor = 'rgba(190,110,0,0.9)'; ctx.shadowBlur = r * 0.35; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(Math.sin(ang) * rr, -Math.cos(ang) * rr); }
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.8); g.addColorStop(0, 'rgba(255,240,180,0.7)'); g.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 7); ctx.fill();
  ctx.restore();
}

// translucent glowing gold cube/slab (screen space, real 3D projection so it tumbles like the reference)
const CV = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
const CF = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [1, 2, 6, 5], [0, 3, 7, 4]];
function roundPoly(ctx, pts, r) {
  const n = pts.length; ctx.beginPath();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]); ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ctx.arcTo(p[0], p[1], q[0], q[1], r); }
  ctx.closePath();
}
function drawCube(ctx, x, y, size, rx, ry, rz, glow, alpha, depth = 0.26) {
  const h = size / 2, P = [];
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  for (const [a, b, c] of CV) {
    let X = a * h, Y = b * h, Z = c * h * depth;
    let t = Y * cx - Z * sx; Z = Y * sx + Z * cx; Y = t;
    t = X * cy + Z * sy; Z = -X * sy + Z * cy; X = t;
    t = X * cz - Y * sz; Y = X * sz + Y * cz; X = t;
    const f = (size * 3.2) / (size * 3.2 + Z);
    P.push([x + X * f, y + Y * f, Z]);
  }
  ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
  // halo
  const hg = ctx.createRadialGradient(x, y, size * 0.2, x, y, size * 1.15);
  hg.addColorStop(0, `rgba(255,180,50,${0.3 + glow * 0.35})`); hg.addColorStop(1, 'rgba(255,140,0,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, y, size * 1.15, 0, 7); ctx.fill();
  // only small tilts are used, so the -z face is always the front: back face, then sides, then front
  const order = [[1], [2], [3], [4], [5], [0]];
  const rr = size * 0.13;
  order.forEach(([i], idx) => {
    const pts = CF[i].map(k => P[k]), front = idx === order.length - 1, back = idx === 0;
    if (front || back) roundPoly(ctx, pts, rr * (back ? 0.8 : 1));
    else { ctx.beginPath(); pts.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
    if (front) {
      const fg = ctx.createRadialGradient(x, y, 0, x, y, size * 0.72);
      fg.addColorStop(0, `rgba(255,${190 + glow * 50 | 0},${60 + glow * 80 | 0},${0.28 + glow * 0.55})`);
      fg.addColorStop(0.7, `rgba(255,170,30,${0.22 + glow * 0.25})`);
      fg.addColorStop(1, `rgba(255,190,60,${0.35 + glow * 0.2})`);
      ctx.fillStyle = fg; ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,60,0.55)'; ctx.lineWidth = size * 0.1; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,170,0.95)'; ctx.lineWidth = size * 0.04; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,240,0.8)'; ctx.lineWidth = size * 0.012; ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(255,175,40,${back ? 0.12 : 0.2})`; ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,120,0.35)'; ctx.lineWidth = size * 0.03; ctx.stroke();
    }
  });
  ctx.restore();
}

export class TokenReveal {
  constructor(game) {
    this.game = game; this.active = false; this.t = 0;
    this.medal = drawMedallion(256);
    this.glowTex = radialTex([[0, 'rgba(255,250,220,1)'], [0.25, 'rgba(255,210,90,0.8)'], [0.6, 'rgba(255,160,30,0.25)'], [1, 'rgba(255,140,0,0)']]);
    this.groundTex = radialTex([[0, 'rgba(255,190,70,1)'], [0.3, 'rgba(255,150,25,0.55)'], [0.65, 'rgba(255,120,0,0.18)'], [1, 'rgba(255,110,0,0)']]);
    this.shaft = shaftTex();
    this.goldMat = new THREE.MeshBasicMaterial(add({ color: 0xffa318, opacity: 0 }));
    const root = document.createElement('div'); root.id = 'reveal'; root.innerHTML = `
      <div class="rv-warm"></div><div class="rv-flash"></div><div class="rv-vig"></div>
      <div class="rv-banner">
        <div class="rv-big"><span>PIRATE SH<i>O</i>P ACCESS</span></div>
        <div class="rv-streak l"></div><div class="rv-streak r"></div>
        <div class="rv-plate">
          <div class="rv-bolt l">${BOLT}</div><div class="rv-bolt r">${BOLT}</div>
          <div class="rv-found">YOU FOUND</div>
          <div class="rv-title">PIRATE SHOP ACCESS</div>
        </div>
      </div>
      <canvas class="rv-canvas"></canvas>`;
    document.getElementById('ui').appendChild(root);
    this.root = root;
    this.el = { warm: root.querySelector('.rv-warm'), flash: root.querySelector('.rv-flash'), vig: root.querySelector('.rv-vig'), banner: root.querySelector('.rv-banner'), big: root.querySelector('.rv-big'), plate: root.querySelector('.rv-plate'), streaks: root.querySelectorAll('.rv-streak') };
    this.canvas = root.querySelector('.rv-canvas'); this.ctx = this.canvas.getContext('2d');
    this.shards = []; this.streaks = []; this.rays = [];
    this.light = game.revealLight;     // permanent light (avoids shader recompiles mid-game)
    this.pre = null;                   // gold-glow rig on the chest being searched
  }
  // ---------- chest glow rig (same chest, glowing gold) ----------
  rig(chest) {
    if (this.pre && this.pre.chest === chest) return this.pre;
    this.unrig();
    const g = this.game, r = { chest, level: 0, overlays: [], sparkT: 0, played: false };
    const mat = this.goldMat.clone(); r.mat = mat;
    const meshes = []; chest.mesh.traverse(o => { if (o.isMesh && o.parent) meshes.push(o); });
    meshes.forEach(o => { const m = new THREE.Mesh(o.geometry, mat); m.position.copy(o.position); m.rotation.copy(o.rotation); m.scale.copy(o.scale).multiplyScalar(1.015); o.parent.add(m); r.overlays.push(m); });
    const base = new THREE.Vector3(chest.x, chest.y, chest.z); r.base = base;
    r.aura = new THREE.Sprite(new THREE.SpriteMaterial(add({ map: this.glowTex, opacity: 0 })));
    r.aura.position.copy(base).y += 0.55; r.aura.scale.setScalar(4.6); g.scene.add(r.aura);
    r.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(add({ map: this.groundTex, opacity: 0 })));
    r.ground.rotation.x = -Math.PI / 2; r.ground.position.copy(base).y += 0.04; r.ground.scale.setScalar(10); g.scene.add(r.ground);
    this.light.position.copy(base).y += 1.2; this.light.distance = 14;
    this.pre = r; return r;
  }
  unrig() {
    const r = this.pre; if (!r) return;
    for (const m of r.overlays) if (m.parent) m.parent.remove(m);
    for (const o of [r.aura, r.ground]) if (o) this.game.scene.remove(o);
    this.pre = null; if (!this.active) this.light.intensity = 0;
  }
  setGlow(r, level, time) {
    const pulse = 0.88 + Math.sin(time * 9) * 0.12;
    r.mat.opacity = 0.62 * level * pulse;
    r.aura.material.opacity = 0.85 * level * pulse;
    r.ground.material.opacity = 0.75 * level;
    this.light.intensity = 6 * level * pulse;
  }
  // called every frame while the token chest is being searched (p = 0..1 search progress)
  preGlow(chest, p, dt) {
    if (this.active) return;
    const r = this.rig(chest), g = this.game, fx = g.fx;
    if (!r.played) { r.played = true; Audio.tokenSearch(); }
    r.level = Math.max(r.level - dt * 0.5, lerp(0.35, 1, clamp(p * 1.6, 0, 1)));
    r.time = (r.time || 0) + dt;
    this.setGlow(r, r.level, r.time);
    // dig-style gold spark bursts + rising motes
    r.sparkT -= dt;
    if (p > 0 && r.sparkT <= 0) { r.sparkT = 0.32; fx.burst(chest.x, chest.y + 0.7, chest.z, 22, 5, 0.6, 0.12, 1, 0.82, 0.3, 4, 1); g.shake(0.05); }
    if (Math.random() < 0.6) { const a = Math.random() * 6.28; fx.spawn(chest.x + Math.cos(a) * 0.8, chest.y + 0.2 + Math.random() * 0.6, chest.z + Math.sin(a) * 0.8, 0, 1.2, 0, 0.9, 0.09, 1, 0.9, 0.45, -0.3); }
  }
  start(chest) {
    const g = this.game;
    const r = this.rig(chest); r.level = Math.max(r.level, 1);
    this.active = true; this.t = 0; this.chest = chest; chest.busy = true; chest.opened = true;
    this.root.style.display = 'block'; this.root.style.opacity = '1';
    this.resize();
    this.shards.length = 0; this.streaks.length = 0; this.flags = {};
    this.base = r.base;
    // gold light shaft (flares at the open, comes back as a pillar when the cube leaves)
    this.shaftS = new THREE.Sprite(new THREE.SpriteMaterial(add({ map: this.shaft, color: 0xffc350, opacity: 0 })));
    this.shaftS.position.copy(this.base).y += 7.5; this.shaftS.scale.set(2.6, 16, 1); g.scene.add(this.shaftS);
    // player glow: a second skinned mesh sharing the player's geometry + skeleton
    const pm = g.player.model.mesh;
    this.pglow = new THREE.SkinnedMesh(pm.geometry, new THREE.MeshBasicMaterial(add({ color: 0xffe2a0, opacity: 0 })));
    this.pglow.bind(pm.skeleton, pm.bindMatrix); this.pglow.frustumCulled = false; pm.add(this.pglow);
    this.pglowMesh = pm;
    this.paura = new THREE.Sprite(new THREE.SpriteMaterial(add({ map: this.glowTex, opacity: 0 })));
    this.paura.scale.set(2.6, 3.6, 1); g.scene.add(this.paura);
    Audio.tokenGoldChest();
    g.hud.toast('', 0);
  }
  resize() {
    const W = innerWidth, H = innerHeight;
    this.canvas.width = W; this.canvas.height = H;
    this.root.style.setProperty('--H', H + 'px');
    // big text: ~1.96 H wide like the reference (capped to the screen), and the "O" of SHOP sits under the emblem
    const span = this.el.big.firstElementChild, o = span.querySelector('i');
    this.el.big.style.transform = 'none';
    span.style.fontSize = '100px';
    const w = span.getBoundingClientRect().width || 800;
    const fs = H * 0.168, sxw = Math.min(H * 1.8, W * 0.95) / (w * fs / 100);
    span.style.fontSize = fs + 'px'; this.bigSX = sxw;
    const sr = span.getBoundingClientRect(), orr = o.getBoundingClientRect();
    this.bigShift = ((sr.left + sr.width / 2) - (orr.left + orr.width / 2)) * this.bigSX;
  }
  ss(v3) {   // world -> screen
    const v = v3.clone().project(this.game.camera), W = this.canvas.width, H = this.canvas.height;
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, ok: v.z < 1 && v.z > -1 };
  }
  spawnShards(x, y, n, sp0, sp1, life, size, r0 = 0, light = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = sp0 + Math.random() * (sp1 - sp0), l = life * (0.55 + Math.random() * 0.7), d = Math.random() * r0;
      this.shards.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: a + Math.PI / 2, vr: (Math.random() - 0.5) * 6, size: size * (0.5 + Math.random()), life: l, max: l, c: Math.random() < light ? 0.9 : Math.random() * 0.8 });
    }
  }
  once(k) { if (this.flags[k]) return false; this.flags[k] = true; return true; }
  update(dt) {
    if (!this.active) {
      // token chest abandoned or looted by someone else -> drop the glow
      if (this.pre && (this.pre.chest.opened || !this.pre.chest.mesh.parent)) this.unrig();
      else if (this.pre && this.game.player.interactT === 0) { const r = this.pre; r.time += dt; r.level = Math.max(0.35, r.level - dt * 0.6); this.setGlow(r, r.level, r.time); }
      return;
    }
    const g = this.game, t = (this.t += dt);
    const W = this.canvas.width, H = this.canvas.height, ctx = this.ctx, cxs = W / 2;
    const c = this.chest, fx = g.fx, r = this.pre;
    const hinge = c.mesh.userData.hinge;
    // ---------------- chest: bursts open and glows gold ----------------
    if (this.once('open')) {
      fx.burst(c.x, c.y + 0.8, c.z, 90, 8, 1.0, 0.14, 1, 0.85, 0.3, 5, 2);
      fx.burst(c.x, c.y + 0.8, c.z, 25, 4, 0.7, 0.22, 0.45, 0.32, 0.2, 9);   // debris
      g.shake(0.18);
    }
    hinge.rotation.x = -1.95 * easeOutBack(clamp(t / 0.18, 0, 1));
    let lvl = t < 3.62 ? 1 : 1 - clamp((t - 3.62) / 1.2, 0, 0.8);
    if (r) { r.time += dt; this.setGlow(r, lvl, r.time); }
    if (t >= T_RAYS && t < T_RAYS + 0.5) this.light.intensity += 16 * (1 - (t - T_RAYS) / 0.5);
    if (t >= T_PG0 && t < 4.2) { const pp0 = this.game.player.pos; this.light.position.set(pp0.x, pp0.y + 1.6, pp0.z); }
    else this.light.position.set(c.x, c.y + 1.2, c.z);
    if (t < T_CUBE && Math.random() < 0.8) { const a = Math.random() * 6.28, rr = Math.random() * 0.7; fx.spawn(c.x + Math.cos(a) * rr, c.y + 0.6, c.z + Math.sin(a) * rr, (Math.random() - 0.5) * 0.6, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 0.6, 1.0, 0.1, 1, 0.92, 0.5, -0.2); }
    // light shaft flare (0..0.8) and pillar (cube leaves .. 4.6)
    let sh = 0;
    if (t < 0.8) sh = Math.sin(clamp(t / 0.8, 0, 1) * Math.PI) * 0.42;
    if (t > T_CUBE) sh = Math.max(sh, 0.3 * Math.sin(clamp((t - T_CUBE) / 1.0, 0, 1) * Math.PI));
    this.shaftS.material.opacity = sh;
    this.shaftS.scale.set(2.2 + (t < 0.8 ? t * 1.5 : 1.5), 16, 1);
    // warm screen
    this.el.warm.style.opacity = keyed(WARM_KEYS, t).toFixed(3);
    // ---------------- radial light-ray burst ----------------
    const cs = this.ss(new THREE.Vector3(c.x, c.y + 0.8, c.z));
    if (t >= T_RAYS && this.once('rays')) {
      Audio.tokenFlash();
      this.rays = Array.from({ length: 22 }, () => ({ a: Math.random() * Math.PI * 2, w: 0.04 + Math.random() * 0.09, l: 0.5 + Math.random() * 0.7 }));
      for (let i = 0; i < 46; i++) { const a = Math.random() * Math.PI * 2; this.streaks.push({ a, d: H * (0.03 + Math.random() * 0.12), v: H * (1.6 + Math.random() * 2.4), len: H * (0.03 + Math.random() * 0.06), life: 0.35 + Math.random() * 0.4 }); }
      fx.burst(c.x, c.y + 0.9, c.z, 120, 12, 0.9, 0.12, 1, 0.95, 0.7, 2, 3);
    }
    // ---------------- player engulfed in white-gold glow ----------------
    const pg = t < T_PG0 ? 0 : t < 3.35 ? (t - T_PG0) / 0.3 : t < 3.45 ? 1 : Math.max(0, 1 - (t - 3.45) / 0.3);
    this.pglow.material.opacity = 0.95 * pg;
    const pp = g.player.pos;
    this.paura.position.set(pp.x, pp.y + 1.0, pp.z); this.paura.material.opacity = 0.55 * pg;
    if (pg > 0.2 && Math.random() < 0.5) fx.spawn(pp.x + (Math.random() - 0.5) * 0.8, pp.y + Math.random() * 1.8, pp.z + (Math.random() - 0.5) * 0.8, 0, 0.8, 0, 0.6, 0.07, 1, 0.97, 0.8, -0.2);
    // ---------------- loot + cube ----------------
    if (t >= T_CUBE && this.once('cube')) {
      Audio.tokenHover();
      g.loot.popLoot(c, [...chestLoot(), makeConsumable('big', 1)]); c.openT = 1;
      fx.burst(c.x, c.y + 1.0, c.z, 60, 6, 0.9, 0.12, 1, 0.88, 0.4, 3, 2);
      const s0 = this.ss(new THREE.Vector3(c.x, c.y + 1.3, c.z));
      this.cube0 = s0.ok ? { x: clamp(s0.x, 0, W), y: clamp(s0.y, 0, H) } : { x: cxs, y: H * 0.6 };
    }
    // vignette
    let vig = clamp((t - T_VIG0) / (T_VIG1 - T_VIG0), 0, 1);
    const out = t > T_BANNER + HOLD ? clamp((t - T_BANNER - HOLD) / FADE, 0, 1) : 0;
    const vv = vig * (1 - out);
    this.el.vig.style.opacity = vv.toFixed(3);
    // warm + dim the 3D scene itself (CSS blend modes don't composite over the WebGL canvas, filters do)
    g.renderer.domElement.style.filter = vv > 0.001 ? `sepia(${(0.55 * vv).toFixed(3)}) saturate(${(1 + 0.5 * vv).toFixed(3)}) brightness(${(1 - 0.3 * vv).toFixed(3)})` : '';
    // ======================= 2D layer =======================
    ctx.clearRect(0, 0, W, H);
    // rays + streaks
    if (t >= T_RAYS && t < T_RAYS + 0.6) {
      const u = (t - T_RAYS) / 0.6, a0 = (1 - u) * (1 - u);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const ray of this.rays) {
        const L = H * ray.l * (0.6 + u * 0.8);
        const gr = ctx.createRadialGradient(cs.x, cs.y, 0, cs.x, cs.y, L);
        gr.addColorStop(0, `rgba(255,250,225,${0.75 * a0})`); gr.addColorStop(0.5, `rgba(255,220,120,${0.35 * a0})`); gr.addColorStop(1, 'rgba(255,190,60,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cs.x, cs.y);
        ctx.arc(cs.x, cs.y, L, ray.a - ray.w / 2, ray.a + ray.w / 2); ctx.closePath(); ctx.fill();
      }
      const cg = ctx.createRadialGradient(cs.x, cs.y, 0, cs.x, cs.y, H * 0.22);
      cg.addColorStop(0, `rgba(255,255,235,${0.9 * a0})`); cg.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cs.x, cs.y, H * 0.22, 0, 7); ctx.fill();
      ctx.restore();
    }
    if (this.streaks.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = this.streaks.length - 1; i >= 0; i--) {
        const s = this.streaks[i]; s.life -= dt; if (s.life <= 0) { this.streaks.splice(i, 1); continue; }
        s.d += s.v * dt;
        const x0 = cs.x + Math.cos(s.a) * s.d, y0 = cs.y + Math.sin(s.a) * s.d;
        ctx.strokeStyle = `rgba(255,252,235,${Math.min(1, s.life * 3)})`; ctx.lineWidth = Math.max(1.5, H * 0.003);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(s.a) * s.len, y0 + Math.sin(s.a) * s.len); ctx.stroke();
      }
      ctx.restore();
    }
    // twinkle stars around the player + chest while the player glows
    if (t > 3.4 && t < 4.2) {
      const ps = this.ss(new THREE.Vector3(pp.x, pp.y + 1.1, pp.z));
      const k = Math.sin(clamp((t - 3.4) / 0.8, 0, 1) * Math.PI);
      ctx.save();
      const spots = [[-0.1, -0.02, 1], [0.08, -0.12, 0.8], [0.12, 0.03, 0.9], [-0.07, 0.13, 0.7], [0.17, -0.17, 0.85]];
      spots.forEach(([dx, dy, s], i) => star(ctx, ps.x + dx * H, ps.y + dy * H, H * 0.042 * s * (0.8 + 0.2 * Math.sin(t * 20 + i)), k));
      ctx.restore();
    }
    // the CUBE
    const tx = cxs, ty = H * 0.245;
    if (t >= T_CUBE && t < T_LINE + 0.05) {
      const u = t - T_CUBE;
      const m = easeOutCubic(clamp((t - T_CUBE) / (T_CUBE_TOP - T_CUBE), 0, 1));
      let x = lerp(this.cube0.x, tx, m), y = lerp(this.cube0.y, ty, m) + Math.sin(u * 3) * H * 0.004;
      let size = lerp(H * 0.05, H * 0.16, m) + H * 0.05 * clamp((t - T_CUBE_TOP) / (T_LINE - T_CUBE_TOP), 0, 1);
      let glow = clamp((t - T_CUBE_TOP) / (T_LINE - T_CUBE_TOP), 0, 1), alpha = 1;
      if (t >= T_LINE) { const q = (t - T_LINE) / 0.05; size *= 1 - q * 0.6; glow = 1; alpha = 1 - q; }
      drawCube(ctx, x, y, size, -0.22 + Math.sin(u * 1.1) * 0.05, 0.34 + Math.sin(u * 1.4) * 0.1, 0.09 + Math.sin(u * 0.9) * 0.03, glow, alpha);
      if (Math.random() < 0.4 && t < T_LINE) this.spawnShards(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, 1, H * 0.02, H * 0.06, 0.6, H * 0.006);
    }
    // LINE flash: bright disc + horizontal flare
    if (t >= T_LINE && this.once('line')) Audio.tokenLine();
    if (t >= T_LINE && t < T_MEDAL + 0.03) {
      const u = clamp((t - T_LINE) / (T_MEDAL - T_LINE), 0, 1), y = lerp(ty, H * 0.232, u);
      const rd = H * 0.143 * (0.55 + 0.45 * easeOutCubic(clamp(u * 2.5, 0, 1)));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const hl = H * 0.41 * (0.55 + 0.45 * u), th = H * 0.009;
      const lg = ctx.createLinearGradient(tx - hl, 0, tx + hl, 0);
      lg.addColorStop(0, 'rgba(255,200,70,0)'); lg.addColorStop(0.3, 'rgba(255,225,130,0.9)'); lg.addColorStop(0.5, 'rgba(255,255,245,1)'); lg.addColorStop(0.7, 'rgba(255,225,130,0.9)'); lg.addColorStop(1, 'rgba(255,200,70,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(tx - hl, y); ctx.quadraticCurveTo(tx, y - th * 2, tx + hl, y); ctx.quadraticCurveTo(tx, y + th * 2, tx - hl, y); ctx.fill();
      const gg = ctx.createRadialGradient(tx, y, rd * 0.8, tx, y, rd * 1.35);
      gg.addColorStop(0, 'rgba(255,190,40,0.6)'); gg.addColorStop(1, 'rgba(255,150,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(tx, y, rd * 1.35, 0, 7); ctx.fill();
      ctx.restore();
      ctx.save();
      const dg = ctx.createRadialGradient(tx, y - rd * 0.1, 0, tx, y, rd);
      dg.addColorStop(0, '#fff8cc'); dg.addColorStop(0.55, '#ffe04a'); dg.addColorStop(0.9, '#ffbe1e'); dg.addColorStop(1, 'rgba(255,180,20,0.85)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(tx, y, rd, 0, 7); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.25 + 0.3 * u; ctx.globalCompositeOperation = 'multiply'; const ms = H * 0.15; ctx.drawImage(this.medal, tx - ms / 2, y - ms / 2, ms, ms); ctx.restore();
    }
    // MEDALLION in a bright ring, then the ring BURST
    const ex = cxs, ey = H * 0.205;
    if (t >= T_MEDAL) {
      const u = t - T_MEDAL;
      if (this.once('medal')) { Audio.tokenMedal(); this.spawnShards(ex, H * 0.232, 50, H * 0.9, H * 2.0, 0.8, H * 0.02, H * 0.06, 0.85); }
      let my;
      if (t < T_BURST) my = lerp(H * 0.232, H * 0.185, easeOutCubic(u / (T_BURST - T_MEDAL)));
      else my = lerp(H * 0.185, ey, easeOutCubic(clamp((t - T_BURST) / 0.35, 0, 1)));
      const mx = ex;
      const fade = 1 - out;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
      if (t < T_BURST + 0.4) {
        const bu = Math.max(0, t - T_BURST);
        const rr = t < T_BURST ? H * lerp(0.28, 0.36, easeOutCubic(u / 0.1)) : H * lerp(0.36, 0.66, easeOutCubic(clamp(bu / 0.3, 0, 1)));
        const a = t < T_BURST ? 1 : Math.pow(1 - bu / 0.4, 1.5);
        // filled glow inside the ring
        const fg = ctx.createRadialGradient(mx, my, 0, mx, my, rr);
        fg.addColorStop(0, `rgba(255,245,190,${0.95 * a})`); fg.addColorStop(0.45, `rgba(255,190,40,${(t < T_BURST ? 0.85 : 0.55) * a})`); fg.addColorStop(0.9, `rgba(255,150,10,${0.7 * a})`); fg.addColorStop(1, 'rgba(255,150,0,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(mx, my, rr, 0, 7); ctx.fill();
        // light streaks inside the ring
        ctx.strokeStyle = `rgba(255,255,235,${0.55 * a})`; ctx.lineWidth = Math.max(1.5, H * 0.004);
        for (let i = 0; i < 14; i++) { const ang = i / 14 * Math.PI * 2 + u * 0.8 + (i % 3) * 0.07, r0 = rr * (0.3 + (i % 4) * 0.08), r1 = rr * (0.62 + (i % 5) * 0.07); ctx.beginPath(); ctx.moveTo(mx + Math.cos(ang) * r0, my + Math.sin(ang) * r0); ctx.lineTo(mx + Math.cos(ang) * r1, my + Math.sin(ang) * r1); ctx.stroke(); }
        // the ring itself
        ctx.shadowColor = 'rgba(255,190,40,1)'; ctx.shadowBlur = H * 0.03;
        ctx.strokeStyle = `rgba(255,236,150,${a})`; ctx.lineWidth = H * (t < T_BURST ? 0.026 : 0.026 * (1 - bu / 0.45)) + 1;
        ctx.beginPath(); ctx.arc(mx, my, rr, 0, 7); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      // soft glow behind the emblem
      const gl = ctx.createRadialGradient(mx, my, 0, mx, my, H * 0.2);
      gl.addColorStop(0, 'rgba(255,220,120,0.5)'); gl.addColorStop(1, 'rgba(255,160,0,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(mx, my, H * 0.2, 0, 7); ctx.fill();
      // banner light rays fanning out of the emblem
      if (t >= T_BANNER) {
        const bu = t - T_BANNER, ra = Math.min(1, bu / 0.3);
        for (let i = 0; i < 9; i++) {
          const ang = Math.PI / 2 + (i - 4) * 0.36 + Math.sin(bu * 0.7 + i) * 0.05, L = H * (0.9 + (i % 3) * 0.25), w = 0.07 + (i % 2) * 0.04;
          const rg = ctx.createRadialGradient(mx, my, H * 0.05, mx, my, L);
          rg.addColorStop(0, `rgba(255,230,150,${0.32 * ra})`); rg.addColorStop(1, 'rgba(255,180,60,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(mx, my); ctx.arc(mx, my, L, ang - w, ang + w); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
      // the cube returns as the emblem's frame
      if (t >= T_BANNER) drawCube(ctx, mx, my, H * 0.215, -0.2, 0.3, 0.08, 0.05, fade * Math.min(1, (t - T_BANNER) / 0.15), 0.22);
      // medallion (pop)
      const ps = u < 0.06 ? 0.7 + u / 0.06 * 0.45 : 1.15 - Math.min(0.15, (u - 0.06) * 1.2);
      const ms = H * 0.17 * ps;
      ctx.save(); ctx.globalAlpha = fade; ctx.drawImage(this.medal, mx - ms / 2, my - ms / 2, ms, ms); ctx.restore();
      if (t >= T_BURST && this.once('burst')) { this.spawnShards(mx, my, 110, H * 0.7, H * 2.2, 1.2, H * 0.022); g.shake(0.12); }
      if (t >= T_BURST) this.el.flash.style.opacity = (0.32 * Math.max(0, 1 - (t - T_BURST) / 0.2)).toFixed(3);
    }
    // ---------------- BANNER ----------------
    if (t >= T_BANNER) {
      const u = t - T_BANNER;
      if (this.once('banner')) {
        Audio.tokenBanner();
        this.el.banner.style.display = 'block';
        this.spawnShards(ex, ey + H * 0.12, 40, H * 0.3, H * 1.0, 1.4, H * 0.018);
        this.game.onTokenFound();
      }
      this.el.banner.style.opacity = (Math.min(1, u / 0.12) * (1 - out)).toFixed(3);
      const bk = easeOutCubic(Math.min(1, u / 0.22));
      const bs = 1.18 - 0.18 * bk; this.el.big.style.transform = `translate(calc(-50% + ${this.bigShift.toFixed(1)}px),-50%) scale(${(bs * this.bigSX).toFixed(4)}, ${bs.toFixed(4)})`;
      this.el.big.style.opacity = (0.25 + 0.75 * easeOutCubic(Math.min(1, u / 0.55))).toFixed(3);
      const pk = Math.min(1, u / 0.2), s = 1 + (1 - easeOutBack(pk)) * 0.5;
      this.el.plate.style.transform = `translate(-50%,0) scale(${s.toFixed(4)})`;
      const sk = easeOutCubic(clamp((u - 0.05) / 0.3, 0, 1));
      this.el.streaks.forEach(e => e.style.transform = `scaleX(${sk.toFixed(3)})`);
      this.el.big.style.setProperty('--shine', ((u * 0.6) % 1.6 - 0.3).toFixed(3));
      if (u > 0.3 && u < HOLD && Math.random() < 0.12) this.spawnShards(ex + (Math.random() - 0.5) * H * 1.6, ey + H * (0.05 + Math.random() * 0.2), 1, H * 0.03, H * 0.12, 1.8, H * 0.016);
    }
    // shards / confetti
    if (this.shards.length) {
      ctx.save();
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const s = this.shards[i]; s.life -= dt; if (s.life <= 0) { this.shards.splice(i, 1); continue; }
        s.vx *= 1 - 2.2 * dt; s.vy = s.vy * (1 - 2.2 * dt) + H * 0.18 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
        ctx.globalAlpha = Math.min(1, s.life / s.max * 2.5) * (1 - out);
        ctx.fillStyle = s.c >= 0.85 ? '#fffbe0' : s.c < 0.4 ? '#ffd23c' : s.c < 0.65 ? '#ffe98a' : '#f5a623';
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.r); const z = s.size;
        ctx.beginPath(); ctx.moveTo(0, -z); ctx.lineTo(z * 0.75, z * 0.55); ctx.lineTo(-z * 0.75, z * 0.55); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
    if (t >= REVEAL_END) this.finish();
  }
  finish() {
    const g = this.game;
    this.active = false; this.root.style.display = 'none'; this.el.banner.style.display = 'none';
    this.el.flash.style.opacity = 0; this.el.vig.style.opacity = 0; this.el.warm.style.opacity = 0;
    this.unrig();
    this.light.intensity = 0; g.renderer.domElement.style.filter = '';
    for (const o of [this.shaftS, this.paura]) if (o) g.scene.remove(o);
    if (this.pglow && this.pglow.parent) this.pglow.parent.remove(this.pglow);
    this.shaftS = this.paura = this.pglow = null;
    if (this.chest) this.chest.busy = false;
    g.hud.toast('PIRATE SHOP ACCESS UNLOCKED — the whole Item Shop is FREE!', 5);
  }
}
