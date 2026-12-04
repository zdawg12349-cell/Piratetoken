// Hitscan + projectile weapons shared by player and bots.
import * as THREE from 'three';
import { Audio } from '../audio.js';

const _hit = {};
const _v = new THREE.Vector3();

export class Combat {
  constructor(game) { this.game = game; this.rockets = []; this.rocketGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.6, 6); this.rocketGeo.rotateX(Math.PI / 2); this.rocketMat = new THREE.MeshBasicMaterial({ color: 0x555544 }); }

  // Cast one ray: returns {t, actor, head}
  ray(shooter, ox, oy, oz, dx, dy, dz, range) {
    const wt = this.game.world.col.raycast(ox, oy, oz, dx, dy, dz, range, _hit);
    let best = { t: wt, actor: null, head: false };
    for (const a of this.game.actors) {
      if (a === shooter || !a.alive) continue;
      // quick reject by distance to ray
      const lx = a.pos.x - ox, lz = a.pos.z - oz;
      const along = lx * dx + lz * dz; if (along < -2 || along > best.t + 2) continue;
      const h = a.hitTest(ox, oy, oz, dx, dy, dz, best.t);
      if (h && h.t < best.t) best = { t: h.t, actor: a, head: h.head };
    }
    return best;
  }

  // origin/dir: aim ray. muzzle: where tracers start. spreadMul: bloom multiplier
  fire(shooter, weapon, ox, oy, oz, dx, dy, dz, spread, muzzle) {
    const d = weapon.def;
    const isPlayer = shooter.isPlayer;
    const distToPlayer = this.game.player ? this.game.player.pos.distanceTo(shooter.pos) : 0;
    Audio.shot(weaponTypeSound(weapon.type), isPlayer ? 0 : distToPlayer);
    if (d.projectile) { this.launchRocket(shooter, weapon, muzzle || { x: ox, y: oy, z: oz }, dx, dy, dz); return; }
    const pellets = d.pellets || 1;
    let total = 0, anyHead = false, lastActor = null, shieldHit = false, killed = false;
    for (let p = 0; p < pellets; p++) {
      // random cone spread
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      let rx = dx, ry = dy, rz = dz;
      if (r > 0) {
        // build perpendicular basis
        let ux = -dz, uy = 0, uz = dx; let ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
        const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
        rx += (ux * Math.cos(a) + vx * Math.sin(a)) * r; ry += (uy * Math.cos(a) + vy * Math.sin(a)) * r; rz += (uz * Math.cos(a) + vz * Math.sin(a)) * r;
        const l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l;
      }
      const res = this.ray(shooter, ox, oy, oz, rx, ry, rz, d.range);
      const ex = ox + rx * Math.min(res.t, d.range), ey = oy + ry * Math.min(res.t, d.range), ez = oz + rz * Math.min(res.t, d.range);
      if (p < 4 || isPlayer) {
        const m = muzzle || { x: ox, y: oy, z: oz };
        const c = d.pellets ? [1, 0.8, 0.4] : [1, 0.95, 0.6];
        if (p < 3) this.game.fx.tracer(m.x, m.y, m.z, ex, ey, ez, c[0], c[1], c[2]);
      }
      if (res.actor) {
        let dmg = weapon.dmg * (res.head ? d.head : 1);
        if (d.falloff) { const k = Math.min(1, res.t / d.range); dmg *= 1 - d.falloff * k * k; }
        const out = res.actor.takeDamage(dmg, shooter, res.head);
        if (out) { total += dmg; anyHead = anyHead || res.head; lastActor = res.actor; shieldHit = out.shieldHit; killed = killed || out.killed; }
        this.game.fx.burst(ex, ey, ez, 5, 3, 0.3, 0.25, res.head ? 1 : 1, res.head ? 0.85 : 0.35, res.head ? 0.2 : 0.25, 6);
        if (res.actor.isPlayer) this.game.hud.damageIndicator(shooter.pos);
        else if (res.actor.onShotBy) res.actor.onShotBy(shooter);
      } else if (res.t < d.range) {
        if (p < 4) this.game.fx.burst(ex, ey, ez, 3, 2.5, 0.35, 0.18, 0.9, 0.85, 0.7, 8);
      }
    }
    if (lastActor && isPlayer) {
      this.game.hud.hitMarker(anyHead, killed);
      this.game.hud.damageNumber(lastActor, Math.round(total), anyHead, shieldHit || lastActor.shield > 0);
      if (lastActor.shield > 0 || shieldHit) Audio.shieldHit(); else Audio.hit(anyHead);
    }
  }
  launchRocket(shooter, weapon, m, dx, dy, dz) {
    const mesh = new THREE.Mesh(this.rocketGeo, this.rocketMat);
    mesh.position.set(m.x, m.y, m.z); mesh.lookAt(m.x + dx, m.y + dy, m.z + dz);
    this.game.scene.add(mesh);
    this.rockets.push({ mesh, shooter, weapon, x: m.x, y: m.y, z: m.z, dx, dy, dz, speed: 55, life: 6 });
  }
  explode(r) {
    const { x, y, z } = r; const rad = r.weapon.def.splash;
    this.game.fx.explosion(x, y, z, rad);
    const dp = this.game.player ? this.game.player.pos.distanceTo(_v.set(x, y, z)) : 0;
    Audio.boom(dp);
    for (const a of this.game.actors) {
      if (!a.alive || a.phase === 'bus') continue;
      const d = Math.hypot(a.pos.x - x, a.pos.y + 1 - y, a.pos.z - z);
      if (d < rad) {
        const dmg = r.weapon.dmg * (1 - d / rad * 0.6);
        if (!this.game.world.col.lineOfSight(x, y + 0.3, z, a.pos.x, a.pos.y + 1, a.pos.z)) continue;
        const out = a.takeDamage(dmg, r.shooter);
        if (r.shooter.isPlayer && a !== r.shooter && out) { this.game.hud.hitMarker(false, out.killed); this.game.hud.damageNumber(a, Math.round(dmg), false, false); }
        if (a.isPlayer && a !== r.shooter) this.game.hud.damageIndicator(r.shooter.pos);
      }
    }
  }
  update(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const step = r.speed * dt; r.life -= dt;
      const res = this.ray(r.shooter, r.x, r.y, r.z, r.dx, r.dy, r.dz, step);
      if (res.t < step || r.life <= 0) {
        r.x += r.dx * Math.min(res.t, step); r.y += r.dy * Math.min(res.t, step); r.z += r.dz * Math.min(res.t, step);
        this.explode(r); this.game.scene.remove(r.mesh); this.rockets.splice(i, 1); continue;
      }
      r.x += r.dx * step; r.y += r.dy * step; r.z += r.dz * step;
      r.mesh.position.set(r.x, r.y, r.z);
      this.game.fx.spawn(r.x - r.dx * 0.4, r.y - r.dy * 0.4, r.z - r.dz * 0.4, (Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5), 0.5, 0.6, 1, 0.6, 0.2, -1);
      this.game.fx.spawn(r.x - r.dx * 0.6, r.y - r.dy * 0.6, r.z - r.dz * 0.6, 0, 0.4, 0, 1.2, 1.0, 0.4, 0.4, 0.4, -0.5);
    }
  }
}
function weaponTypeSound(t) { return t; }
