// Shared base for the player and bots: movement physics, inventory, damage, hit tests.
import * as THREE from 'three';
import { CharacterModel } from './character.js';
import { heldMesh, CONSUMABLES, AMMO } from './weapons.js';
import { MAP_HALF } from '../world/terrain.js';
import { clamp } from '../util.js';

export const GRAV = 24, JUMP_V = 8.4;
export const SPEED = { walk: 5.6, sprint: 8.0, crouch: 2.8, ads: 3.4, swim: 4.0, use: 2.2 };
export const RADIUS = 0.38, HEIGHT = 1.85;
const WATER = -1.25;

export class Actor {
  constructor(game, skin, name, isPlayer = false) {
    this.game = game; this.name = name; this.isPlayer = isPlayer;
    this.model = new CharacterModel(skin);
    game.scene.add(this.model.group);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.hp = 100; this.shield = 0; this.alive = true; this.kills = 0; this.deadT = 0;
    this.phase = 'bus';           // bus | dive | glide | ground
    this.onGround = false; this.crouch = false; this.sprint = false; this.swim = false;
    this.slots = [{ kind: 'pickaxe', name: 'Cutlass', rarity: 'common' }, null, null, null, null, null];
    this.sel = 0;
    this.ammo = { light: 0, medium: 0, heavy: 0, shells: 0, rockets: 0 };
    this.reloadT = 0; this.useT = 0; this.useItem = null; this.cool = 0; this.kick = 0; this.swingT = 0;
    this.emote = null; this.emoteT = 0;
    this.animState = { speed: 0 };
    this.lastHitBy = null; this.lastDamageT = 0;
    this.placement = 0;
    this.equip(0);
  }
  get held() { return this.slots[this.sel]; }
  equip(i) {
    if (i < 0 || i > 5) return;
    if (i !== 0 && !this.slots[i]) return;
    this.sel = i; this.reloadT = 0; this.useT = 0; this.useItem = null;
    const it = this.slots[i];
    this.model.attachWeapon(it && it.kind !== 'consumable' ? heldMesh(it) : null);
    if (it && it.kind === 'weapon') it.cool = Math.max(it.cool, 0.25);
  }
  // add item to inventory. returns leftover item (or null). For weapons/consumables uses free slot.
  give(item, replaceSelected = false) {
    if (item.kind === 'ammo') { this.ammo[item.type] = Math.min(AMMO[item.type].max, this.ammo[item.type] + item.count); return null; }
    if (item.kind === 'consumable') {
      for (let i = 1; i < 6; i++) { const s = this.slots[i]; if (s && s.kind === 'consumable' && s.type === item.type && s.count < s.def.stack) {
        const add = Math.min(item.count, s.def.stack - s.count); s.count += add; item.count -= add; if (item.count <= 0) return null; } }
    }
    for (let i = 1; i < 6; i++) if (!this.slots[i]) { this.slots[i] = item; if (this.sel === i) this.equip(i); return null; }
    if (replaceSelected && this.sel > 0) {
      const old = this.slots[this.sel]; this.slots[this.sel] = item; this.equip(this.sel); return old;
    }
    return item;
  }
  hasWeapon() { return this.slots.some(s => s && s.kind === 'weapon'); }
  weaponCount() { return this.slots.filter(s => s && s.kind === 'weapon').length; }
  // ---------- damage ----------
  heal(type, amount, cap) {
    if (type === 'hp') { if (this.hp < cap) this.hp = Math.min(cap, this.hp + amount); }
    else if (type === 'shield') { if (this.shield < cap) this.shield = Math.min(cap, this.shield + amount); }
    else { this.hp = Math.min(100, this.hp + amount); this.shield = Math.min(100, this.shield + amount); }
  }
  takeDamage(amount, attacker, head = false) {
    if (!this.alive) return null;
    let toShield = Math.min(this.shield, amount); this.shield -= toShield;
    const toHp = amount - toShield; this.hp -= toHp;
    this.lastHitBy = attacker; this.lastDamageT = this.game.time;
    if (this.emote) this.stopEmote();
    const killed = this.hp <= 0;
    if (killed) this.die(attacker);
    return { dealt: amount, shieldHit: toShield > 0 && toHp === 0, killed };
  }
  die(attacker) {
    this.alive = false; this.hp = 0; this.deadT = 0;
    this.placement = this.game.aliveCount() + 1;
    if (attacker && attacker !== this) attacker.kills++;
    // drop loot
    const L = this.game.loot; let k = 0;
    for (let i = 1; i < 6; i++) { const s = this.slots[i]; if (s) { const a = k++ * 1.2; L.spawnDrop(s, this.pos.x, this.pos.y + 1, this.pos.z, Math.cos(a) * 2.5, 4, Math.sin(a) * 2.5); this.slots[i] = null; } }
    for (const t in this.ammo) if (this.ammo[t] > 0) { const a = k++ * 1.2; L.spawnDrop({ kind: 'ammo', type: t, count: this.ammo[t], rarity: 'common', name: AMMO[t].name }, this.pos.x, this.pos.y + 1, this.pos.z, Math.cos(a) * 2, 4, Math.sin(a) * 2); this.ammo[t] = 0; }
    this.model.attachWeapon(null);
    this.game.onElimination(this, attacker);
  }
  // hit test against capsule body + head sphere; returns {t, head} or null
  hitTest(ox, oy, oz, dx, dy, dz, maxD) {
    if (!this.alive || this.phase === 'bus') return null;
    const s = this.crouch ? 0.75 : 1;
    const hx = this.pos.x, hy = this.pos.y + (this.phase === 'dive' ? 1.0 : 1.72 * s), hz = this.pos.z;
    // head sphere
    let best = null;
    const th = raySphere(ox, oy, oz, dx, dy, dz, hx, hy, hz, 0.27);
    if (th >= 0 && th < maxD) best = { t: th, head: true };
    // body: vertical cylinder approximated by 3 spheres
    for (const yy of [0.35, 0.8, 1.25]) {
      const t = raySphere(ox, oy, oz, dx, dy, dz, hx, this.pos.y + yy * s, hz, 0.42);
      if (t >= 0 && t < maxD && (!best || t < best.t - 0.05)) best = { t, head: false };
    }
    return best;
  }
  headPos(out) { return out.set(this.pos.x, this.pos.y + (this.crouch ? 1.3 : 1.72), this.pos.z); }
  chestPos(out) { return out.set(this.pos.x, this.pos.y + (this.crouch ? 0.9 : 1.2), this.pos.z); }
  startEmote(id) { if (this.phase !== 'ground' || !this.alive) return; this.emote = id; this.emoteT = 0; }
  stopEmote() { this.emote = null; }
  // ---------- physics ----------
  // wish: {x,z} world-space desired move direction (unit or zero), jump: bool
  move(dt, wx, wz, jump) {
    const col = this.game.world.col, p = this.pos, v = this.vel;
    if (this.phase === 'dive') {
      v.x += (wx * 22 - v.x) * Math.min(1, dt * 2); v.z += (wz * 22 - v.z) * Math.min(1, dt * 2);
      v.y = this.diveFast ? -48 : -32;
    } else if (this.phase === 'glide') {
      v.x += (wx * 15 - v.x) * Math.min(1, dt * 2); v.z += (wz * 15 - v.z) * Math.min(1, dt * 2);
      v.y += (-7.5 - v.y) * Math.min(1, dt * 3);
    } else {
      let sp = this.crouch ? SPEED.crouch : this.sprint ? SPEED.sprint : SPEED.walk;
      if (this.ads) sp = Math.min(sp, SPEED.ads);
      if (this.useT > 0) sp = SPEED.use;
      if (this.swim) sp = SPEED.swim;
      const accel = this.onGround || this.swim ? 14 : 3;
      v.x += (wx * sp - v.x) * Math.min(1, dt * accel); v.z += (wz * sp - v.z) * Math.min(1, dt * accel);
      if (jump && (this.onGround || this.swim)) { v.y = this.swim ? 6 : JUMP_V; this.onGround = false; this.crouch = false; }
      v.y -= GRAV * dt;
    }
    p.x += v.x * dt; p.z += v.z * dt; p.y += v.y * dt;
    p.x = clamp(p.x, -MAP_HALF + 5, MAP_HALF - 5); p.z = clamp(p.z, -MAP_HALF + 5, MAP_HALF - 5);
    const h = this.crouch ? 1.3 : HEIGHT;
    col.resolve(p, RADIUS, h, this.onGround ? 0.65 : 0.3);
    // ceiling
    if (v.y > 0) { const c = col.ceilingAt(p.x, p.z, p.y, RADIUS, h); if (p.y + h > c) { p.y = c - h; v.y = 0; } }
    const g = col.groundAt(p.x, p.z, p.y, RADIUS, this.onGround ? 0.65 : 0.25);
    const wasAir = !this.onGround;
    this.swim = false;
    if (g < WATER - 0.4 && p.y <= WATER) { // deep water: swim on surface
      p.y = WATER; if (v.y < 0) v.y = 0; this.swim = true; this.onGround = false;
      if (this.phase !== 'ground') this.land();
    } else if (p.y <= g + 0.001 || (this.onGround && p.y - g < 0.35 && v.y <= 0)) {
      if (wasAir && v.y < -21 && this.phase === 'ground') this.takeDamage(Math.min(100, (-v.y - 21) * 6), null);
      p.y = g; if (v.y < 0) v.y = 0;
      if (wasAir) this.onLand && this.onLand(-v.y);
      this.onGround = true;
      if (this.phase !== 'ground') this.land();
    } else {
      this.onGround = false;
      if (this.phase === 'dive' && p.y - g < 75) this.phase = 'glide';
    }
  }
  land() { this.phase = 'ground'; this.vel.set(0, 0, 0); this.onGround = true; }
  // ---------- per-frame visual update ----------
  updateModel(dt, visible = true) {
    const grp = this.model.group;
    grp.visible = visible;
    if (!visible) return;
    grp.position.copy(this.pos);
    if (this.phase === 'glide' || this.phase === 'dive') grp.rotation.y = Math.atan2(this.vel.x, this.vel.z) || this.yaw + Math.PI;
    else grp.rotation.y = this.yaw + Math.PI;
    const st = this.animState;
    const hv = Math.hypot(this.vel.x, this.vel.z);
    st.speed = hv; st.sprint = this.sprint; st.crouch = this.crouch; st.air = !this.onGround && !this.swim && this.phase === 'ground';
    st.skydive = this.phase === 'dive'; st.glide = this.phase === 'glide';
    const it = this.held;
    st.hold = it ? (it.kind === 'pickaxe' ? 'pickaxe' : it.kind === 'weapon' ? 'gun' : null) : null;
    st.pitch = this.pitch; st.reloadT = this.reloadT; st.kick = this.kick; st.swingT = this.swingT; st.usingT = this.useT;
    st.emote = this.emote; st.emoteT = this.emoteT; st.dead = !this.alive; st.deadT = this.deadT;
    // moving backwards relative to facing?
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const dot = (this.vel.x * fx + this.vel.z * fz) / (hv || 1);
    st.back = dot < -0.3 && st.hold === 'gun';
    st.strafe = st.hold === 'gun' && Math.abs(dot) < 0.5 && hv > 1 ? Math.sign(this.vel.x * fz - this.vel.z * fx) : 0;
    this.model.animate(dt, st, this.game.emotes);
  }
}

function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return -1;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > r * r) return -1;
  return tca - Math.sqrt(r * r - d2);
}
