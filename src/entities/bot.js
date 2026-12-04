// AI bot: drop, loot, rotate with the storm, fight. Staggered "thinking" + distance LOD.
import * as THREE from 'three';
import { Actor } from './actor.js';
import { POIS } from '../world/map.js';
import { angleWrap, rand } from '../util.js';
import { EMOTES } from './emotes.js';

// Difficulty only changes how bots treat YOU (bots vs bots stay the same).
export const BOT_DIFF = {
  easy:   { skill: 0.5,  aimErr: 0.065, react: 0.8, head: 0.35, fire: 1.6,  sight: 0.65 },
  normal: { skill: 0.75, aimErr: 0.038, react: 0.45, head: 0.6, fire: 1.3,  sight: 0.8 },
  hard:   { skill: 1.0,  aimErr: 0.01,  react: 0,   head: 1.0,  fire: 1.0,  sight: 1.0 },
};

const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Bot extends Actor {
  constructor(game, skin, name) {
    super(game, skin, name, false);
    this.D = BOT_DIFF[game.settings.botDiff] || BOT_DIFF.normal;
    this.skill = (Math.random() * 0.75 + Math.random() * 0.25) * this.D.skill;
    this.thinkT = Math.random() * 0.5;
    this.enemy = null; this.seenT = 0; this.reactT = 0;
    this.goal = null; this.goalKind = null; this.goalTimer = 0;
    this.stuckT = 0; this.lastPos = new THREE.Vector3(); this.avoid = 0; this.avoidT = 0;
    this.burstT = 0; this.strafeDir = 1; this.strafeT = 0;
    this.blacklist = new Set();
    this.stormTick = Math.random();
    this.emoteChance = Math.random() < 0.3;
    // landing choice
    const hot = Math.random() < 0.7;
    const p = hot ? POIS[Math.floor(Math.random() * POIS.length)] : null;
    if (p) this.land_ = { x: p.x + rand(-p.r * 0.7, p.r * 0.7), z: p.z + rand(-p.r * 0.7, p.r * 0.7) };
    else { const a = Math.random() * Math.PI * 2, d = Math.random() * 380; this.land_ = { x: Math.cos(a) * d, z: Math.sin(a) * d }; }
    this.jumpAt = null;
  }
  onShotBy(a) { if (!this.enemy || Math.random() < 0.5) { this.enemy = a; this.reactT = Math.min(this.reactT, 0.25); } }
  update(dt, far) {
    const g = this.game;
    if (!this.alive) { this.deadT += dt; return; }
    if (this.phase === 'bus') {
      this.pos.copy(g.bus.pos); this.pos.y -= 3;
      // jump when the airship is closest to my landing spot
      if (g.bus.canJump) {
        const d = Math.hypot(this.pos.x - this.land_.x, this.pos.z - this.land_.z);
        if (this.jumpAt == null || d < this.jumpAt) this.jumpAt = d;
        else if (d > this.jumpAt + 8 || g.bus.forceDrop) { this.phase = 'dive'; this.vel.set(0, -10, 0); }
      }
      return;
    }
    if (this.phase === 'dive' || this.phase === 'glide') {
      let dx = this.land_.x - this.pos.x, dz = this.land_.z - this.pos.z; const l = Math.hypot(dx, dz) || 1;
      this.diveFast = l < 150;
      this.move(dt, dx / l * Math.min(1, l / 20), dz / l * Math.min(1, l / 20), false);
      this.yaw = Math.atan2(-dx, -dz);
      return;
    }
    // ---------- ground ----------
    this.thinkT -= dt;
    if (this.thinkT <= 0) { this.thinkT = far ? 0.6 : 0.25 + Math.random() * 0.1; this.think(); }
    // storm damage
    if (g.storm.outside(this.pos.x, this.pos.z)) { this.stormTick -= dt; if (this.stormTick <= 0) { this.stormTick = 1; this.takeDamage(g.storm.dps, null); if (!this.alive) return; } }
    if (this.emote) { this.emoteT += dt; if (this.emoteT > 5 || this.enemy) this.stopEmote(); else { this.move(dt, 0, 0, false); return; } }
    let wx = 0, wz = 0, jump = false;
    const e = this.enemy;
    this.sprint = false; this.crouch = false;
    if (e && e.alive && this.hasWeapon()) {
      // ----- fight -----
      _a.subVectors(e.pos, this.pos); const d = Math.hypot(_a.x, _a.z);
      const tyaw = Math.atan2(-_a.x, -_a.z);
      const turn = 6 + this.skill * 8;
      this.yaw += angleWrap(tyaw - this.yaw) * Math.min(1, dt * turn);
      this.pitch = Math.atan2(e.pos.y - this.pos.y, d) * 0.8;
      this.chooseWeapon(d);
      // movement: keep preferred distance + strafe
      const w = this.held?.def; const pref = w ? (w.pellets ? 6 : w.scope ? 90 : 25) : 3;
      this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = rand(0.4, 1.4); this.strafeDir = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.15 * this.skill) jump = true; }
      const fx = _a.x / (d || 1), fz = _a.z / (d || 1);
      const toward = d > pref * 1.3 ? 1 : d < pref * 0.6 ? -0.7 : 0;
      wx = fx * toward + -fz * this.strafeDir * 0.8; wz = fz * toward + fx * this.strafeDir * 0.8;
      if (this.held?.kind === 'weapon') this.shoot(dt, e, d);
    } else {
      // ----- travel to goal -----
      if (this.goal) {
        const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z, d = Math.hypot(dx, dz);
        if (d > 1.2) {
          wx = dx / d; wz = dz / d;
          this.sprint = d > 8;
          this.yaw += angleWrap(Math.atan2(-wx, -wz) - this.yaw) * Math.min(1, dt * 8);
        }
        this.arrive(d);
      }
      // reload while traveling
      const it = this.held;
      if (it && it.kind === 'weapon' && it.ammoIn < it.def.mag && this.reloadT <= 0 && this.ammo[it.def.ammo] > 0) this.reloadT = it.reloadTime;
    }
    // obstacle avoidance
    if (this.avoidT > 0) {
      this.avoidT -= dt; const c = Math.cos(this.avoid), s = Math.sin(this.avoid);
      const nx = wx * c - wz * s, nz = wx * s + wz * c; wx = nx; wz = nz;
    }
    if (this.reloadT > 0) { this.reloadT -= dt; const it = this.held; if (this.reloadT <= 0 && it && it.kind === 'weapon') { const take = Math.min(it.def.mag - it.ammoIn, this.ammo[it.def.ammo]); it.ammoIn += take; this.ammo[it.def.ammo] -= take; } }
    if (this.useT > 0) { this.useT -= dt; wx *= 0.4; wz *= 0.4; if (this.useT <= 0 && this.useItem) { const d = this.useItem.def; this.heal(d.type, d.heal, d.cap); this.useItem.count--; if (this.useItem.count <= 0) { const i = this.slots.indexOf(this.useItem); if (i > 0) this.slots[i] = null; this.equip(0); } this.useItem = null; } }
    const before = _b.copy(this.pos);
    const wantMove = wx * wx + wz * wz > 0.01;
    this.move(dt, wx, wz, jump);
    // stuck detection
    if (wantMove && this.onGround) {
      const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
      if (moved < dt * 1.2) { this.stuckT += dt; if (this.stuckT > 0.35) { this.stuckT = 0; this.avoid = (Math.random() < 0.5 ? -1 : 1) * rand(0.9, 1.9); this.avoidT = rand(0.5, 1.1); if (Math.random() < 0.5) this.vel.y = 8; } }
      else this.stuckT = Math.max(0, this.stuckT - dt);
    }
    if (this.emote) this.emoteT += dt;
    this.kick = Math.max(0, this.kick - dt * 6);
  }
  chooseWeapon(d) {
    let best = -1, bs = -1;
    for (let i = 1; i < 6; i++) {
      const s = this.slots[i]; if (!s || s.kind !== 'weapon') continue;
      if (s.ammoIn <= 0 && this.ammo[s.def.ammo] <= 0) continue;
      const w = s.def; let sc = 0;
      if (d < 12) sc = w.pellets ? 10 : w.auto ? 7 : 3;
      else if (d < 50) sc = w.auto ? 9 : w.pellets ? 2 : 5;
      else sc = w.scope ? 10 : w.auto ? 6 : 4;
      if (w.projectile) sc = d > 15 ? 6 : -5;
      if (sc > bs) { bs = sc; best = i; }
    }
    if (best > 0 && best !== this.sel && this.reloadT <= 0) this.equip(best);
  }
  shoot(dt, e, d) {
    const it = this.held; it.cool -= dt;
    if (this.reloadT > 0) return;
    if (it.ammoIn <= 0) { if (this.ammo[it.def.ammo] > 0) this.reloadT = it.reloadTime; return; }
    if (this.reactT > 0) { this.reactT -= dt; return; }
    if (d > it.def.range * 0.9) return;
    // burst pacing for autos
    this.burstT -= dt;
    if (it.def.auto && this.burstT < -0.35 - (1 - this.skill) * 0.5) this.burstT = 0.4 + this.skill * 0.6;
    if (it.def.auto && this.burstT < 0) return;
    if (it.cool > 0) return;
    if (!this._los) return;
    it.ammoIn--; it.cool = 1 / it.def.rate * (1.15 - this.skill * 0.15) * (e.isPlayer ? this.D.fire : 1); this.kick = 1;
    this.headPos(_a); _a.y -= 0.1;
    const aimHead = Math.random() < (0.15 + this.skill * 0.25) * (e.isPlayer ? this.D.head : 1);
    (aimHead ? e.headPos(_b) : e.chestPos(_b));
    // lead target a bit + error
    _b.addScaledVector(e.vel, d / 300);
    _b.sub(_a); const l = _b.length(); _b.divideScalar(l);
    const err = 0.01 + (1 - this.skill) * 0.045 + (e.isPlayer ? this.D.aimErr : 0);
    const spread = (it.def.pellets ? it.def.spread : it.def.spread * 0.6) + err * (Math.hypot(e.vel.x, e.vel.z) > 3 ? 1.4 : 1);
    this.game.combat.fire(this, it, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, spread, null);
  }
  think() {
    const g = this.game;
    // perception: nearest visible enemy
    if (this.enemy && (!this.enemy.alive || this.enemy.pos.distanceTo(this.pos) > 160)) this.enemy = null;
    let best = null, bd = 75 + this.skill * 45;
    for (const a of g.actors) {
      if (a === this || !a.alive || a.phase !== 'ground') continue;
      const d = a.pos.distanceTo(this.pos) / (a.isPlayer ? this.D.sight : 1);
      if (d < bd) { bd = d; best = a; }
    }
    if (best) {
      this.headPos(_a); best.chestPos(_b);
      const los = g.world.col.lineOfSight(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z);
      if (los) { if (this.enemy !== best) { this.reactT = 0.25 + (1 - this.skill) * 0.6 + (best.isPlayer ? this.D.react : 0); } this.enemy = best; this.seenT = g.time; }
    }
    if (this.enemy) {
      this.headPos(_a); this.enemy.chestPos(_b);
      this._los = g.world.col.lineOfSight(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z);
      if (this._los) this.seenT = g.time;
      else if (g.time - this.seenT > 4) this.enemy = null;
      else { this.goal = { x: this.enemy.pos.x, z: this.enemy.pos.z }; this.goalKind = 'chase'; } // push to last seen
    }
    if (this.enemy) return;
    // heal if hurt
    if ((this.hp < 70 || this.shield < 50) && this.useT <= 0) {
      for (let i = 1; i < 6; i++) { const s = this.slots[i]; if (s && s.kind === 'consumable') {
        const d = s.def; if ((d.type === 'hp' && this.hp < d.cap) || (d.type === 'shield' && this.shield < d.cap) || d.type === 'both') { this.equip(i); this.useT = d.time; this.useItem = s; return; } } }
    }
    // storm: get inside
    const st = g.storm;
    const tgtR = st.shrinking ? st.r : st.nr;
    const sx = st.shrinking ? st.cx : st.nx, sz = st.shrinking ? st.cz : st.nz;
    const dSafe = Math.hypot(this.pos.x - sx, this.pos.z - sz);
    if (dSafe > tgtR * 0.85 && (st.phase > 0 || st.shrinking || st.timeLeft < 40)) {
      if (this.goalKind !== 'storm') { const a = Math.random() * Math.PI * 2, rr = Math.random() * tgtR * 0.6; this.goal = { x: sx + Math.cos(a) * rr, z: sz + Math.sin(a) * rr }; this.goalKind = 'storm'; }
      return;
    }
    if (this.goalKind === 'storm' && dSafe < tgtR * 0.7) this.goalKind = null;
    // loot
    this.goalTimer -= 0.25;
    if (this.goalKind === 'chase') this.goalKind = null;
    if (this.goalKind === 'chest' && (this.goal.c.opened || this.goalTimer <= 0)) { if (!this.goal.c.opened) this.blacklist.add(this.goal.c); this.goalKind = null; }
    if (this.goalKind === 'drop' && (!g.loot.drops.includes(this.goal.d) || this.goalTimer <= 0)) this.goalKind = null;
    if (!this.goalKind || this.goalKind === 'roam') {
      const need = this.weaponCount() < 2 || !this.slots.some(s => s && s.kind === 'consumable');
      if (need || Math.random() < 0.3) {
        let bc = null, bdc = 55 * 55;
        for (const c of g.loot.chests) { if (c.opened || c.busy || this.blacklist.has(c)) continue; const d = (c.x - this.pos.x) ** 2 + (c.z - this.pos.z) ** 2; if (d < bdc) { bdc = d; bc = c; } }
        let bdr = null, bdd = 35 * 35;
        for (const d of g.loot.drops) { if (!d.settled || d.item.kind === 'ammo' && this.ammo[d.item.type] > 60) continue; if (d.item.kind === 'weapon' && this.weaponCount() >= 3) continue; const dd = (d.x - this.pos.x) ** 2 + (d.z - this.pos.z) ** 2; if (dd < bdd) { bdd = dd; bdr = d; } }
        if (bdr && (!bc || bdd < bdc)) { this.goal = { x: bdr.x, z: bdr.z, d: bdr }; this.goalKind = 'drop'; this.goalTimer = 10; return; }
        if (bc) { this.goal = { x: bc.x, z: bc.z, c: bc }; this.goalKind = 'chest'; this.goalTimer = 12; return; }
      }
      if (!this.goalKind || (this.goalKind === 'roam' && Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) < 4)) {
        // roam within the safe zone toward a POI
        if (this.emoteChance && Math.random() < 0.08 && this.hp > 50) { this.startEmote(EMOTES[Math.floor(Math.random() * EMOTES.length)].id); return; }
        const p = POIS[Math.floor(Math.random() * POIS.length)];
        let x = p.x + rand(-30, 30), z = p.z + rand(-30, 30);
        if (Math.hypot(x - sx, z - sz) > tgtR) { const a = Math.random() * Math.PI * 2, rr = Math.random() * tgtR * 0.7; x = sx + Math.cos(a) * rr; z = sz + Math.sin(a) * rr; }
        this.goal = { x, z }; this.goalKind = 'roam';
      }
    }
  }
  arrive(d) {
    const g = this.game;
    if (this.goalKind === 'chest' && this.goal.c && d < 2.3 && Math.abs(this.goal.c.y - this.pos.y) < 2.2) {
      const c = this.goal.c;
      if (!c.opened && !c.busy) { const items = g.loot.openChest(c, false); for (const it of items) { const left = this.give(it); if (left) g.loot.spawnDrop(left, this.pos.x, this.pos.y + 0.5, this.pos.z, 0, 2, 0); } this.autoEquip(); }
      this.goalKind = null;
    } else if (this.goalKind === 'drop' && this.goal.d && d < 1.8) {
      const dr = this.goal.d;
      if (g.loot.drops.includes(dr)) { const left = this.give(dr.item); g.loot.removeDrop(dr); if (left) { /* full: skip */ } this.autoEquip(); }
      this.goalKind = null;
    }
  }
  autoEquip() { if (this.held?.kind !== 'weapon') { for (let i = 1; i < 6; i++) if (this.slots[i]?.kind === 'weapon') { this.equip(i); break; } } }
}

const N1 = ['Salty', 'Captain', 'Lil', 'xX', 'Pro', 'Sir', 'Big', 'Sneaky', 'Toxic', 'Turbo', 'Mega', 'Night', 'Shadow', 'Frosty', 'Lucky', 'Crazy', 'Silent', 'Golden', 'Iron', 'Swift'];
const N2 = ['Kraken', 'Gull', 'Barnacle', 'Shark', 'Parrot', 'Anchor', 'Cannon', 'Cutlass', 'Squid', 'Pirate', 'Sniper', 'Gamer', 'Wolf', 'Ninja', 'Llama', 'Taco', 'Pickle', 'Noodle', 'Dragon', 'Toast'];
export function botName(i) {
  const a = N1[(i * 7 + 3) % N1.length], b = N2[(i * 11 + 5) % N2.length];
  const n = (i * 37 + 11) % 1000;
  return a === 'xX' ? `xX${b}Xx` : `${a}${b}${n}`;
}
