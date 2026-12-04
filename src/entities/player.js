// Local player: input, third-person camera, shooting, looting, healing, emotes, aimbot hook.
import * as THREE from 'three';
import { Actor, RADIUS } from './actor.js';
import { Input } from '../input.js';
import { Audio } from '../audio.js';
import { clamp, angleWrap } from '../util.js';
export const TOKEN_SEARCH = 1.4;   // the token chest takes longer to search (it glows gold the whole time)

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _c = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3();

export class Player extends Actor {
  constructor(game, skin, name) {
    super(game, skin, name, true);
    this.camDist = 3.4; this.bloom = 0; this.ads = false; this.interactT = 0; this.interactNeed = 0.45; this.interactTarget = null;
    this.stepT = 0; this.fov = 80; this.stormTick = 0;
  }
  onLand(v) { if (v > 6) Audio.land(); }
  onShotBy() { }
  update(dt) {
    const g = this.game, cheats = g.cheats;
    if (!this.alive) { this.deadT += dt; return; }
    const ui = g.hud.blockingUI();
    // ---- look ----
    if (Input.locked && !ui) {
      const s = 0.0022 * Input.sens * (this.ads ? 1 / (this.held?.def?.zoom || 1) : 1);
      this.yaw -= Input.mdx * s; this.pitch -= Input.mdy * s;
      this.pitch = clamp(this.pitch, -1.45, 1.35);
    }
    if (cheats.aimbot && this.phase === 'ground' && !ui) this.aimbot(dt);
    // ---- movement input ----
    let ix = 0, iz = 0;
    if (!ui) {
      if (Input.down('KeyW')) iz -= 1; if (Input.down('KeyS')) iz += 1;
      if (Input.down('KeyA')) ix -= 1; if (Input.down('KeyD')) ix += 1;
    }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    let wx = ix * cy + iz * sy, wz = -ix * sy + iz * cy;
    const l = Math.hypot(wx, wz); if (l > 0) { wx /= l; wz /= l; }
    if (this.emote && (l > 0 || Input.hit('Space') || Input.clicked[0])) { this.stopEmote(); Audio.stopEmoteMusic(); }
    if (this.phase === 'bus') {
      this.pos.copy(g.bus.pos); this.pos.y -= 3;
      if (!ui && Input.hit('Space') && g.bus.canJump) { this.phase = 'dive'; this.vel.set(0, -10, 0); g.hud.toast('Skydiving! Press SPACE to open glider', 2.5); }
      this.updateCamera(dt); return;
    }
    if (this.phase === 'dive') {
      this.diveFast = iz < 0;
      if (!ui && Input.hit('Space') && this.pos.y - g.world.terrain.height(this.pos.x, this.pos.z) < 200) this.phase = 'glide';
    }
    this.sprint = !ui && Input.down('ShiftLeft') && iz < 0 && !this.ads && this.useT <= 0 && this.reloadT <= 0;
    if (!ui && (Input.hit('ControlLeft') || Input.hit('KeyC'))) this.crouch = !this.crouch;
    if (this.sprint) this.crouch = false;
    this.move(dt, wx, wz, !ui && Input.hit('Space'));
    if (this.onGround && l > 0) { this.stepT -= dt * (this.sprint ? 1.5 : 1); if (this.stepT <= 0) { this.stepT = 0.38; Audio.step(); } }
    // ---- inventory ----
    if (!ui && this.phase === 'ground') {
      for (let i = 0; i < 6; i++) if (Input.hit('Digit' + (i + 1))) { this.equip(i); this.stopUse(); }
      if (Input.wheel) { let n = this.sel; for (let k = 0; k < 6; k++) { n = (n + Math.sign(Input.wheel) + 6) % 6; if (n === 0 || this.slots[n]) break; } this.equip(n); this.stopUse(); }
      if (Input.hit('KeyG') && this.sel > 0 && this.slots[this.sel]) { const it = this.slots[this.sel]; this.slots[this.sel] = null; g.loot.spawnDrop(it, this.pos.x - Math.sin(this.yaw) * 1.5, this.pos.y + 0.5, this.pos.z - Math.cos(this.yaw) * 1.5, 0, 2, 0); this.equip(0); }
    }
    // ---- weapon ----
    this.ads = !ui && Input.buttons[2] && this.held?.kind === 'weapon' && this.phase === 'ground' && this.reloadT <= 0;
    this.combat(dt, ui);
    // ---- interact ----
    this.interact(dt, ui);
    // ---- storm ----
    if (g.storm.outside(this.pos.x, this.pos.z) && this.phase === 'ground') {
      this.stormTick -= dt; if (this.stormTick <= 0) { this.stormTick = 1; this.takeDamage(g.storm.dps, null); Audio.stormTick(); g.hud.flashStorm(); }
    }
    if (this.emote) this.emoteT += dt;
    this.updateCamera(dt);
  }
  stopUse() { this.useT = 0; this.useItem = null; }
  combat(dt, ui) {
    const it = this.held, g = this.game;
    this.kick = Math.max(0, this.kick - dt * 6);
    this.swingT = Math.max(0, this.swingT - dt * 2.2);
    const moving = Math.hypot(this.vel.x, this.vel.z) > 1;
    const targetBloom = !this.onGround ? 1.6 : this.sprint ? 1.4 : moving ? 1.0 : this.crouch ? 0.45 : 0.65;
    this.bloom += (targetBloom - this.bloom) * Math.min(1, dt * 6);
    if (!it || this.phase !== 'ground') return;
    if (it.kind === 'weapon') {
      it.cool -= dt;
      if (this.reloadT > 0) {
        this.reloadT -= dt;
        if (this.reloadT <= 0) { const need = it.def.mag - it.ammoIn, take = Math.min(need, this.ammo[it.def.ammo]); it.ammoIn += take; this.ammo[it.def.ammo] -= take; }
        return;
      }
      if (!ui && Input.hit('KeyR') && it.ammoIn < it.def.mag && this.ammo[it.def.ammo] > 0) { this.reloadT = it.reloadTime; Audio.reload(); return; }
      const trig = !ui && Input.locked && (it.def.auto ? Input.buttons[0] : Input.clicked[0]);
      if (trig && it.cool <= 0) {
        if (it.ammoIn <= 0) { if (this.ammo[it.def.ammo] > 0) { this.reloadT = it.reloadTime; Audio.reload(); } else Audio.click(); it.cool = 0.25; return; }
        if (this.sprint) this.sprint = false;
        it.ammoIn--; it.cool = 1 / it.def.rate;
        const spread = (this.ads ? it.def.adsSpread : it.def.spread) * this.bloom * (g.cheats.aimbot ? 0.6 : 1);
        // aim ray from camera through crosshair, starting near the player
        const cam = g.camera; cam.getWorldDirection(_f);
        this.headPos(_h);
        const t0 = Math.max(0, _t.copy(_h).sub(cam.position).dot(_f));
        const ox = cam.position.x + _f.x * t0, oy = cam.position.y + _f.y * t0, oz = cam.position.z + _f.z * t0;
        // muzzle: right hand
        const mz = { x: this.pos.x - Math.sin(this.yaw) * 0.7 - Math.cos(this.yaw) * 0.25, y: this.pos.y + (this.crouch ? 1.0 : 1.4), z: this.pos.z - Math.cos(this.yaw) * 0.7 + Math.sin(this.yaw) * 0.25 };
        g.combat.fire(this, it, ox, oy, oz, _f.x, _f.y, _f.z, spread, mz);
        g.fx.burst(mz.x, mz.y, mz.z, 4, 2, 0.08, 0.3, 1, 0.8, 0.3, 0);
        this.kick = 1; this.bloom = Math.min(2.2, this.bloom + 0.25);
        if (!g.cheats.aimbot) { this.pitch += it.def.recoil * (this.ads ? 0.6 : 1); this.yaw += (Math.random() - 0.5) * it.def.recoil * 0.5; }
        if (it.ammoIn === 0 && this.ammo[it.def.ammo] > 0) { this.reloadT = it.reloadTime; Audio.reload(); }
      }
    } else if (it.kind === 'pickaxe') {
      if (!ui && Input.locked && Input.buttons[0] && this.swingT <= 0) {
        this.swingT = 1; Audio.shot('swing');
        g.camera.getWorldDirection(_f);
        this.chestPos(_h);
        const res = g.combat.ray(this, _h.x, _h.y, _h.z, _f.x, _f.y, _f.z, 2.6);
        if (res.actor) { const out = res.actor.takeDamage(20, this, false); g.hud.hitMarker(false, out && out.killed); g.hud.damageNumber(res.actor, 20, false, res.actor.shield > 0); Audio.hit(false); }
      }
    } else if (it.kind === 'consumable') {
      if (this.useT > 0) {
        this.useT -= dt;
        if (this.useT <= 0) {
          const d = it.def; this.heal(d.type, d.heal, d.cap); Audio.heal();
          it.count--; if (it.count <= 0) { this.slots[this.sel] = null; this.equip(0); }
          this.useItem = null;
        }
      } else if (!ui && Input.locked && Input.buttons[0]) {
        const d = it.def;
        const full = d.type === 'hp' ? this.hp >= d.cap : d.type === 'shield' ? this.shield >= d.cap : this.hp >= 100 && this.shield >= 100;
        if (full) { if (Input.clicked[0]) g.hud.toast(d.type === 'shield' ? 'Shield is full' : 'Health is full', 1.2); }
        else { this.useT = d.time; this.useItem = it; this.useMax = d.time; }
      }
    }
  }
  interact(dt, ui) {
    const g = this.game; this.interactTarget = null;
    if (this.phase !== 'ground' || ui) { this.interactT = 0; return; }
    // auto-pickup ammo
    for (const d of g.loot.drops) {
      if (d.item.kind === 'ammo' && d.settled && Math.abs(d.x - this.pos.x) < 1.6 && Math.abs(d.z - this.pos.z) < 1.6 && Math.abs(d.y - this.pos.y) < 2) {
        this.give(d.item); g.loot.removeDrop(d); Audio.pickup(); break;
      }
    }
    const chest = g.loot.nearestChest(this.pos.x, this.pos.z, 2.4, this.pos.y);
    const drop = g.loot.nearestDrop(this.pos.x, this.pos.y + 0.3, this.pos.z, 2.2);
    if (chest && (!drop || true)) {
      this.interactTarget = { type: 'chest', chest };
      if (Input.down('KeyE')) {
        // the roll happens when the search starts, so the token chest can glow gold while you search it
        const token = g.rollToken(chest);
        this.interactT += dt;
        this.interactNeed = token ? TOKEN_SEARCH : 0.45;
        if (token) g.reveal.preGlow(chest, this.interactT / TOKEN_SEARCH, dt);
        if (this.interactT >= this.interactNeed) { this.interactT = 0; g.openChestByPlayer(chest); }
      } else { if (this.interactT > 0 && chest.tokenRoll) g.reveal.preGlow(chest, 0, dt); this.interactT = 0; }
      return;
    }
    this.interactT = 0;
    if (drop) {
      this.interactTarget = { type: 'drop', drop };
      if (Input.hit('KeyE')) {
        const left = this.give(drop.item, true);
        g.loot.removeDrop(drop); Audio.pickup();
        if (left) g.loot.spawnDrop(left, this.pos.x, this.pos.y + 0.5, this.pos.z, 0, 2, 0);
        // auto-equip first weapon picked up
        if (this.sel === 0 && drop.item.kind === 'weapon') { const i = this.slots.indexOf(drop.item); if (i > 0) this.equip(i); }
      }
    }
  }
  aimbot(dt) {
    const g = this.game, c = g.cheats;
    if (c.aimKey === 'rmb' && !Input.buttons[2]) return;
    const cam = g.camera; const W = innerWidth, H = innerHeight;
    let best = null, bd = c.fov;
    for (const a of g.actors) {
      if (a === this || !a.alive || a.phase === 'bus') continue;
      const d = a.pos.distanceTo(this.pos); if (d > 300) continue;
      (c.bone === 'head' ? a.headPos(_t) : a.chestPos(_t));
      _c.copy(_t).project(cam);
      if (_c.z > 1) continue;
      const sx = (_c.x * 0.5) * W, sy = (-_c.y * 0.5) * H;
      const pd = Math.hypot(sx, sy);
      if (pd < bd && (a._los ?? true)) { bd = pd; best = a; }
    }
    if (!best) return;
    (c.bone === 'head' ? best.headPos(_t) : best.chestPos(_t));
    // lead slightly for movement
    _t.addScaledVector(best.vel, 0.05);
    _t.sub(cam.position);
    const tyaw = Math.atan2(-_t.x, -_t.z), tpitch = Math.atan2(_t.y, Math.hypot(_t.x, _t.z));
    const k = c.smooth <= 0 ? 1 : Math.min(1, dt * (30 / c.smooth));
    this.yaw += angleWrap(tyaw - this.yaw) * k; this.pitch += (tpitch - this.pitch) * k;
  }
  updateCamera(dt) {
    const cam = this.game.camera, col = this.game.world.col;
    const it = this.held;
    const zoom = this.ads ? (it?.def?.zoom || 1.3) : 1;
    const targetFov = (this.game.settings.fov || 80) / zoom;
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 12);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    const scope = this.ads && it?.def?.scope;
    this.game.hud.setScope(scope);
    const dist = this.phase === 'bus' ? 34 : this.phase !== 'ground' ? 6 : this.emote ? 4.2 : this.ads ? 1.9 : 3.3;
    this.camDist += (dist - this.camDist) * Math.min(1, dt * 8);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    _f.set(-sy * cp, sp, -cy * cp);            // forward
    _r.set(cy, 0, -sy);                          // right
    this.headPos(_h); if (this.phase === 'ground' && !this.emote) _h.y += 0.15;
    if (this.phase === 'bus') { _h.copy(this.game.bus.pos); _h.y += 6; }
    const side = this.phase === 'ground' && !this.emote ? 0.65 : 0;
    _h.addScaledVector(_r, side);
    // camera collision
    const want = this.camDist;
    let dx = -_f.x, dy = -_f.y, dz = -_f.z;
    const t = col.raycast(_h.x, _h.y, _h.z, dx, dy, dz, want + 0.3);
    const d = Math.max(0.6, Math.min(want, t - 0.3));
    cam.position.set(_h.x + dx * d, _h.y + dy * d, _h.z + dz * d);
    cam.lookAt(_h.x + _f.x * 10, _h.y + _f.y * 10, _h.z + _f.z * 10);
    // hide own model if camera is inside it / scoped
    this.model.group.visible = !scope && d > 0.9 && this.phase !== 'bus';
  }
}
