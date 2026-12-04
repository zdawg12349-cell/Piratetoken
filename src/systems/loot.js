// Chests + dropped items in the world.
import * as THREE from 'three';
import { MAT } from '../geo.js';
import { makeChestMesh, CHEST_H } from '../world/chest.js';
import { chestLoot, floorLoot, itemMesh, RAR_COLOR } from '../entities/weapons.js';
import { Audio } from '../audio.js';

const ringGeo = new THREE.RingGeometry(0.35, 0.55, 16); ringGeo.rotateX(-Math.PI / 2);
const ringMats = {};
function ringMat(r) {
  if (!ringMats[r]) ringMats[r] = new THREE.MeshBasicMaterial({ color: RAR_COLOR[r] ?? 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  return ringMats[r];
}

export class Loot {
  constructor(game) {
    this.game = game; this.scene = game.scene; this.world = game.world;
    this.chests = []; this.drops = [];
    for (const s of this.world.chestSpots) {
      const y = this.world.col.groundAt(s.x, s.z, s.y + 0.5, 0.3, 1.0);
      const g = makeChestMesh(MAT.vc);
      g.position.set(s.x, y, s.z); g.rotation.y = s.ry; g.visible = false;
      this.scene.add(g);
      this.chests.push({ mesh: g, x: s.x, y, z: s.z, ry: s.ry, opened: false, openT: 0, busy: false, humT: Math.random() });
    }
    for (const s of this.world.lootSpots) {
      const y = this.world.col.groundAt(s.x, s.z, s.y + 0.5, 0.3, 1.0);
      for (const it of floorLoot()) this.spawnDrop(it, s.x + (Math.random() - 0.5), y, s.z + (Math.random() - 0.5), 0, 0, 0);
    }
  }
  spawnDrop(item, x, y, z, vx = 0, vy = 0, vz = 0) {
    const m = itemMesh(item); m.scale.setScalar(item.kind === 'weapon' ? 1.1 : 1.6);
    const ring = new THREE.Mesh(ringGeo, ringMat(item.rarity));
    const grp = new THREE.Group(); grp.add(m); grp.add(ring); grp.position.set(x, y, z);
    this.scene.add(grp);
    const d = { item, grp, m, ring, x, y, z, vx, vy, vz, settled: vy === 0 && vx === 0, t: Math.random() * 6 };
    this.drops.push(d); return d;
  }
  removeDrop(d) { this.scene.remove(d.grp); const i = this.drops.indexOf(d); if (i >= 0) this.drops.splice(i, 1); }
  // pop items out of an opened chest
  popLoot(c, items) {
    const fx = Math.sin(c.ry), fz = Math.cos(c.ry);
    items.forEach((it, i) => {
      const a = (i - (items.length - 1) / 2) * 0.7;
      const dx = fx * Math.cos(a) - fz * Math.sin(a) * 0.8, dz = fz * Math.cos(a) + fx * Math.sin(a) * 0.8;
      this.spawnDrop(it, c.x, c.y + CHEST_H + 0.2, c.z, dx * 2.2, 4.5, dz * 2.2);
    });
  }
  // normal chest opening (player or bot)
  openChest(c, byPlayer) {
    c.opened = true; c.openT = 0.0001;
    const items = chestLoot();
    const fx = this.game.fx;
    fx.burst(c.x, c.y + 0.8, c.z, 30, 4, 0.8, 0.14, 1, 0.82, 0.3, 3, 2);
    if (byPlayer) { Audio.chestOpen(); this.popLoot(c, items); }
    else if (this.game.player && this.game.player.pos.distanceTo(c.mesh.position) < 60) Audio.chestOpen();
    return items;
  }
  nearestChest(x, z, r = 2.6, y = null) {
    let best = null, bd = r * r;
    for (const c of this.chests) {
      if (c.opened || c.busy) continue;
      const dx = c.x - x, dz = c.z - z, d = dx * dx + dz * dz;
      if (d < bd && (y == null || Math.abs(c.y - y) < 2.2)) { bd = d; best = c; }
    }
    return best;
  }
  nearestDrop(x, y, z, r = 2.4) {
    let best = null, bd = r * r;
    for (const d of this.drops) {
      if (!d.settled) continue;
      const dx = d.x - x, dz = d.z - z, dy = d.y - y; const dd = dx * dx + dz * dz + dy * dy * 0.3;
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  }
  update(dt, camPos) {
    const col = this.world.col;
    for (const c of this.chests) {
      const dx = c.x - camPos.x, dz = c.z - camPos.z, d2 = dx * dx + dz * dz;
      c.mesh.visible = d2 < 130 * 130;
      if (c.openT > 0 && c.openT < 1) {
        c.openT = Math.min(1, c.openT + dt * 3);
        const k = c.openT; c.mesh.userData.hinge.rotation.x = -(1.9 * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * 0.15);
      }
      // unopened chest: golden motes + hum when near (like a "treasure is here" cue)
      if (!c.opened && !c.busy && d2 < 30 * 30) {
        c.humT -= dt;
        if (c.humT <= 0) {
          c.humT = 0.12;
          const a = Math.random() * Math.PI * 2;
          this.game.fx.spawn(c.x + Math.cos(a) * 0.7, c.y + 0.3 + Math.random() * 0.6, c.z + Math.sin(a) * 0.5, 0, 0.6, 0, 1.2, 0.1, 1, 0.85, 0.35, -0.2);
          if (Math.random() < 0.15) Audio.chestHum(Math.sqrt(d2));
        }
      }
    }
    for (const d of this.drops) {
      const dx = d.x - camPos.x, dz = d.z - camPos.z, d2 = dx * dx + dz * dz;
      d.grp.visible = d2 < 90 * 90;
      if (!d.settled) {
        d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        const g = col.groundAt(d.x, d.z, d.y, 0.2, 0.5);
        if (d.y <= g + 0.3 && d.vy < 0) { d.y = g + 0.3; d.settled = true; d.vx = d.vz = 0; }
        d.grp.position.set(d.x, d.y, d.z);
      }
      if (d.grp.visible) {
        d.t += dt;
        d.m.position.y = 0.25 + Math.sin(d.t * 2.5) * 0.08; d.m.rotation.y = d.t * 1.2;
        d.ring.position.y = -0.27; d.ring.scale.setScalar(1 + Math.sin(d.t * 3) * 0.08);
      }
    }
  }
}
