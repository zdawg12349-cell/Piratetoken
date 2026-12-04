// World layout: named locations, procedural buildings, props, chest + loot spawns.
// All static geometry is merged per 175-unit chunk => very few draw calls.
import * as THREE from 'three';
import { GeoBuilder, MAT } from '../geo.js';
import { mulberry32, pick } from '../util.js';
import { Terrain, MAP_HALF } from './terrain.js';
import { Collision } from '../systems/collision.js';

export const POIS = [
  { name: 'Barnacle Bay', x: -300, z: 150, r: 75, h: 2.5, kind: 'cove' },
  { name: 'Lantern Lane', x: 50, z: -30, r: 85, h: 12, kind: 'town' },
  { name: 'Crown Keep', x: 240, z: -250, r: 70, h: 26, kind: 'castle' },
  { name: 'Pine Hollow', x: -210, z: -240, r: 70, h: 18, kind: 'cabins' },
  { name: 'Rusty Rigs', x: 290, z: 110, r: 70, h: 9, kind: 'industrial' },
  { name: 'Saltmarsh', x: -40, z: 320, r: 60, h: 2.5, kind: 'stilts' },
  { name: 'Gilded Grove', x: -330, z: -50, r: 60, h: 14, kind: 'mansion' },
  { name: 'Coral Cliffs', x: 150, z: 260, r: 55, h: 18, kind: 'town' },
  { name: 'Thunder Outpost', x: -70, z: -170, r: 45, h: 30, kind: 'outpost' },
  { name: 'Driftwood Docks', x: 370, z: -70, r: 50, h: 3, kind: 'docks' },
];

const CH = 8, CHS = (MAP_HALF * 2) / CH;
const WALL = 0.35, FLOOR_H = 4;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.rng = mulberry32(1337);
    this.terrain = new Terrain(POIS.map(p => ({ x: p.x, z: p.z, r: p.r, h: p.h })));
    this.col = new Collision(this.terrain);
    this.chunks = [];
    for (let i = 0; i < CH * CH; i++) this.chunks.push(new GeoBuilder());
    this.chestSpots = [];  // {x,y,z,ry}
    this.lootSpots = [];   // {x,y,z}
    this.terrain.buildMeshes(scene, MAT.vc);
    this.buildWater();
    for (const p of POIS) this.buildPOI(p);
    this.scatterNature();
    this.scatterRoadsideChests();
    this.finalize();
  }
  gb(x, z) {
    const cx = Math.min(CH - 1, Math.max(0, Math.floor((x + MAP_HALF) / CHS)));
    const cz = Math.min(CH - 1, Math.max(0, Math.floor((z + MAP_HALF) / CHS)));
    return this.chunks[cz * CH + cx];
  }
  // world-space solid box: visual + collider
  solid(color, x, y, z, w, h, d, collide = true) {
    this.gb(x, z).box(color, x, y + h / 2, z, w, h, d);
    if (collide) this.col.addBoxC(x, y, z, w, h, d);
  }
  buildWater() {
    const g = new THREE.PlaneGeometry(6000, 6000, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x2f8fd0 }));
    m.position.y = -0.4; this.scene.add(m);
    // shallow-water ring tint
    const g2 = new THREE.RingGeometry(MAP_HALF * 0.55, MAP_HALF * 1.05, 64, 1); g2.rotateX(-Math.PI / 2);
    const m2 = new THREE.Mesh(g2, new THREE.MeshLambertMaterial({ color: 0x4fc3e8, transparent: true, opacity: 0.35, depthWrite: false }));
    m2.position.y = -0.3; this.scene.add(m2);
  }

  // ---------- building kit (rotation in quarter turns about building centre) ----------
  makeXf(cx, cz, rot, baseY) {
    const c = [1, 0, -1, 0][rot], s = [0, 1, 0, -1][rot];
    const self = this;
    return {
      baseY,
      p(lx, lz) { return [cx + lx * c - lz * s, cz + lx * s + lz * c]; },
      box(color, lx, ly, lz, w, h, d, collide = true) {
        const [x, z] = this.p(lx, lz);
        const ww = rot % 2 ? d : w, dd = rot % 2 ? w : d;
        self.solid(color, x, baseY + ly, z, ww, h, dd, collide);
      },
      roof(color, lx, ly, lz, w, h, d) {
        const [x, z] = this.p(lx, lz);
        self.gb(x, z).prism(color, x, baseY + ly, z, w, h, d, rot % 2 ? Math.PI / 2 : 0);
      },
      chest(lx, ly, lz, face) {
        const [x, z] = this.p(lx, lz);
        self.chestSpots.push({ x, y: baseY + ly, z, ry: face + rot * Math.PI / 2 });
      },
      loot(lx, ly, lz) { const [x, z] = this.p(lx, lz); self.lootSpots.push({ x, y: baseY + ly, z }); },
    };
  }
  // wall along local X from x0..x1 at local z, with optional door / window openings
  wallX(X, color, x0, x1, z, y, h, door = null, win = false) {
    const len = x1 - x0;
    if (door == null && !win) { X.box(color, (x0 + x1) / 2, y, z, len, h, WALL); return; }
    const dw = 1.8, dh = 2.7;
    const mid = door != null ? x0 + len * door : (x0 + x1) / 2;
    const gw = door != null ? dw : 1.6;
    const a = mid - gw / 2, b = mid + gw / 2;
    X.box(color, (x0 + a) / 2, y, z, a - x0, h, WALL);
    X.box(color, (b + x1) / 2, y, z, x1 - b, h, WALL);
    if (door != null) X.box(color, mid, y + dh, z, gw, h - dh, WALL);
    else { X.box(color, mid, y, z, gw, 1.1, WALL); X.box(color, mid, y + 2.4, z, gw, h - 2.4, WALL); X.box(0x9fd8ff, mid, y + 1.1, z, gw, 1.3, 0.05, false); }
  }
  wallZ(X, color, z0, z1, x, y, h, door = null, win = false) {
    const len = z1 - z0;
    if (door == null && !win) { X.box(color, x, y, (z0 + z1) / 2, WALL, h, len); return; }
    const dw = 1.8, dh = 2.7;
    const mid = door != null ? z0 + len * door : (z0 + z1) / 2;
    const gw = door != null ? dw : 1.6;
    const a = mid - gw / 2, b = mid + gw / 2;
    X.box(color, x, y, (z0 + a) / 2, WALL, h, a - z0);
    X.box(color, x, y, (b + z1) / 2, WALL, h, z1 - b);
    if (door != null) X.box(color, x, y + dh, mid, WALL, h - dh, gw);
    else { X.box(color, x, y, mid, WALL, 1.1, gw); X.box(color, x, y + 2.4, mid, WALL, h - 2.4, gw); X.box(0x9fd8ff, x, y + 1.1, mid, 0.05, 1.3, gw, false); }
  }
  house(cx, cz, w, d, rot, floors, opts = {}) {
    const r = this.rng;
    const baseY = this.terrain.height(cx, cz);
    const X = this.makeXf(cx, cz, rot, baseY);
    const wallC = opts.wall ?? pick([0xe9dcc3, 0xd9b38c, 0xb8d4e3, 0xf2c6c2, 0xcfe3b5, 0xe8e2a8], r);
    const trimC = opts.trim ?? pick([0x6b4a2f, 0x3d5a80, 0x8c2f39, 0x4a6b3d], r);
    const roofC = opts.roof ?? pick([0xb5452f, 0x3d5a80, 0x5a3d2b, 0x2f6b5a, 0x7a2f5a], r);
    const hw = w / 2, hd = d / 2;
    // foundation (also fills slopes)
    X.box(0x8d8d8d, 0, -3, 0, w + 0.6, 3.25, d + 0.6);
    for (let f = 0; f < floors; f++) {
      const y = 0.25 + f * FLOOR_H;
      // floor slab (upper floors have a stair hole on +x side)
      if (f > 0) {
        X.box(0xa07850, -1.2, y - 0.25, 0, w - 2.4, 0.25, d);
        X.box(0xa07850, hw - 1.2, y - 0.25, -hd / 2 - 0.5, 2.4, 0.25, d / 2 - 1);
      } else X.box(0xa07850, 0, 0, 0, w, 0.25, d);
      this.wallX(X, wallC, -hw, hw, hd, y, FLOOR_H - 0.25, f === 0 ? 0.35 : null, f > 0);
      this.wallX(X, wallC, -hw, hw, -hd, y, FLOOR_H - 0.25, null, true);
      this.wallZ(X, wallC, -hd, hd, -hw, y, FLOOR_H - 0.25, null, true);
      this.wallZ(X, wallC, -hd, hd, hw, y, FLOOR_H - 0.25, null, f === 0 && w > 7);
      // trim band
      X.box(trimC, 0, y + FLOOR_H - 0.5, hd + 0.05, w + 0.1, 0.25, 0.1, false);
      // stairs to next floor along +x wall
      if (f < floors - 1) {
        const steps = 8;
        for (let s = 0; s < steps; s++) {
          const sh = (FLOOR_H / steps) * (s + 1);
          X.box(0x7a5636, hw - 1.2, y, hd - 1.0 - s * 0.55, 2.2, sh, 0.55);
        }
      }
      // loot inside
      if (r() < 0.75) X.chest(-hw + 1.2, y, -hd + 1.0, 0);
      if (r() < 0.6) X.loot(-1, y + 0.3, 1);
      // furniture
      if (r() < 0.6) { X.box(0x7d5a3a, 1, y, -hd + 0.8, 2.2, 0.9, 1); }
    }
    const topY = 0.25 + floors * FLOOR_H - 0.25;
    if (opts.flat) {
      X.box(roofC, 0, topY, 0, w + 0.6, 0.35, d + 0.6);
      X.box(trimC, 0, topY + 0.35, hd + 0.2, w + 0.6, 0.6, 0.2);
      X.box(trimC, 0, topY + 0.35, -hd - 0.2, w + 0.6, 0.6, 0.2);
    } else {
      X.box(roofC, 0, topY, 0, w + 0.2, 0.25, d + 0.2); // ceiling collider
      X.roof(roofC, 0, topY + 0.25, 0, w + 1.0, Math.min(w, d) * 0.45, d + 1.0);
      if (r() < 0.5) X.box(0x8c8c8c, hw * 0.5, topY + 0.25, 0, 0.8, 2.6, 0.8, false); // chimney
    }
    return X;
  }
  tower(cx, cz, size, levels, color = 0x9a9a9a) {
    const baseY = this.terrain.height(cx, cz);
    const X = this.makeXf(cx, cz, 0, baseY);
    const h = levels * FLOOR_H, hs = size / 2;
    X.box(0x777777, 0, -3, 0, size + 0.6, 3.25, size + 0.6);
    this.wallX(X, color, -hs, hs, hs, 0.25, h, 0.5);
    this.wallX(X, color, -hs, hs, -hs, 0.25, h, null, false);
    this.wallZ(X, color, -hs, hs, -hs, 0.25, h, null, false);
    this.wallZ(X, color, -hs, hs, hs, 0.25, h, null, false);
    X.box(0x8a8a8a, 0, 0, 0, size, 0.25, size);
    // switchback stairs inside
    const per = 8;
    for (let L = 0; L < levels; L++) {
      const y = 0.25 + L * FLOOR_H; const side = L % 2 ? -1 : 1;
      for (let s = 0; s < per; s++) X.box(0x6e6e6e, side * (hs - 0.9), y, -hs + 1.2 + s * ((size - 2.6) / per) * (side > 0 ? 1 : 1), 1.4, (FLOOR_H / per) * (s + 1), (size - 2.6) / per);
      if (L > 0) { X.box(0x8a8a8a, -side * 0.9, y - 0.25, 0, size - 1.8, 0.25, size); }
    }
    // battlements top
    X.box(0x8a8a8a, 0, h, 0, size + 0.4, 0.3, size + 0.4);
    for (let i = -1; i <= 1; i += 2) { X.box(color, i * hs, h + 0.3, 0, 0.4, 1.0, size); X.box(color, 0, h + 0.3, i * hs, size, 1.0, 0.4); }
    X.chest(0, h + 0.3, 0, 0);
    return X;
  }
  barrel(x, z, y = null) {
    y = y ?? this.terrain.height(x, z);
    const g = this.gb(x, z);
    g.cyl(0x6b4a2b, x, y + 0.6, z, 0.45, 0.4, 1.2, 8);
    g.cyl(0x2e3440, x, y + 0.25, z, 0.43, 0.43, 0.08, 8);
    g.cyl(0x2e3440, x, y + 0.95, z, 0.43, 0.43, 0.08, 8);
    this.col.addBoxC(x, y, z, 0.8, 1.2, 0.8);
  }
  crate(x, z, s = 1.1, y = null) {
    y = y ?? this.terrain.height(x, z);
    this.solid(0xb08850, x, y, z, s, s, s);
    this.gb(x, z).box(0x7a5a30, x, y + s / 2, z, s + 0.02, 0.12, s + 0.02);
  }
  ship(cx, cz, baseY) {
    // big beached pirate ship, deck reachable by a gangplank
    const X = this.makeXf(cx, cz, 1, baseY);
    const L = 30, W = 9, deck = 4.5;
    X.box(0x5a3a1f, 0, 0, 0, L, deck, W);                       // hull
    X.box(0x3d2814, 0, deck - 0.6, W / 2 + 0.05, L, 0.5, 0.1, false); // stripe
    X.box(0x3d2814, 0, deck - 0.6, -W / 2 - 0.05, L, 0.5, 0.1, false);
    X.box(0x5a3a1f, L / 2 + 2.5, 0.8, 0, 5, deck - 0.8, W - 3);   // bow
    X.box(0x6b4a2b, -L / 2 + 3, deck, 0, 6, 3.5, W);             // stern cabin
    X.box(0x6b4a2b, -L / 2 + 3, deck + 3.5, 0, 6.4, 0.3, W + 0.4);
    // railings
    X.box(0x4a2f18, 0, deck, W / 2 - 0.15, L, 1, 0.3);
    X.box(0x4a2f18, 0, deck, -W / 2 + 0.15, L - 8, 1, 0.3);
    // masts + sails
    for (const mx of [-3, 8]) {
      X.box(0x3d2814, mx, deck, 0, 0.6, 16, 0.6);
      X.box(0x3d2814, mx, deck + 11, 0, 0.3, 0.3, 9, false);
      X.box(0xefe6d2, mx + 0.4, deck + 5, 0, 0.12, 6, 8, false);
      X.box(0x111111, mx + 0.5, deck + 7.5, 0, 0.05, 1.2, 1.2, false);  // flag patch
    }
    // gangplank on the -z side: steps
    for (let s = 0; s < 9; s++) X.box(0x7a5a30, 4, 0, -W / 2 - 1 - s * 0.6, 2.2, deck - s * 0.5, 0.6);
    X.chest(-L / 2 + 3, deck + 3.8, 0, 0);
    X.chest(2, deck, 2.5, Math.PI);
    X.chest(-8, deck, -2, 0);
    X.loot(0, deck + 0.3, 0); X.loot(10, deck + 0.3, 2);
    // barrels pile on deck (like a cargo hold)
    for (const [bx, bz] of [[12, -3], [12.9, -2.1], [12, -1.3]]) {
      const [x, z] = X.p(bx, bz); this.barrel(x, z, baseY + deck);
    }
  }

  buildPOI(p) {
    const r = this.rng;
    const at = (dx, dz) => [p.x + dx, p.z + dz];
    switch (p.kind) {
      case 'town': {
        // grid of houses along two streets
        const lots = [[-30, -18], [-12, -18], [6, -18], [24, -18], [-30, 16], [-12, 16], [6, 16], [24, 16], [-40, 0], [40, 0]];
        lots.forEach(([dx, dz], i) => {
          const [x, z] = at(dx, dz);
          const rot = dz < 0 ? 0 : 2;
          this.house(x, z, 9 + Math.floor(r() * 3), 8 + Math.floor(r() * 2), i >= 8 ? (dx < 0 ? 1 : 3) : rot, r() < 0.45 ? 2 : 1);
        });
        // street lamps + crates
        for (let i = -3; i <= 3; i++) { const [x, z] = at(i * 12, 0); this.lamp(x, z); }
        for (let i = 0; i < 6; i++) { const [x, z] = at((r() - 0.5) * 70, (r() - 0.5) * 6); this.crate(x, z); }
        for (let i = 0; i < 4; i++) this.lootSpots.push({ x: p.x + (r() - 0.5) * 60, y: p.h + 0.3, z: p.z + (r() - 0.5) * 8 });
        break;
      }
      case 'cove': {
        this.ship(p.x - 10, p.z + 18, p.h);
        // docks and shacks
        for (let i = 0; i < 3; i++) { const [x, z] = at(25 + i * 13, -25); this.house(x, z, 8, 7, 0, 1, { wall: 0x8a6a48, roof: 0x4a3a2a }); }
        for (let i = 0; i < 12; i++) { const [x, z] = at(-30 + (i % 4) * 1.0 + Math.floor(i / 4) * 6, -12 + (i % 3)); this.barrel(x, z); }
        for (let i = 0; i < 6; i++) { const [x, z] = at(15 + i * 2.2, 0); this.crate(x, z); }
        this.chestSpots.push({ x: p.x + 20, y: p.h, z: p.z + 5, ry: 0 });
        this.chestSpots.push({ x: p.x - 35, y: p.h, z: p.z - 18, ry: 1 });
        break;
      }
      case 'castle': {
        const s = 52, hs = s / 2, h = 7;
        const baseY = p.h; const X = this.makeXf(p.x, p.z, 0, baseY);
        const stone = 0x8f8a80;
        this.wallX(X, stone, -hs, hs, -hs, 0, h, null);
        this.wallX(X, stone, -hs, hs, hs, 0, h, 0.5);
        this.wallZ(X, stone, -hs, hs, -hs, 0, h, null);
        this.wallZ(X, stone, -hs, hs, hs, 0, h, null);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.tower(p.x + sx * hs, p.z + sz * hs, 7, 3, 0x7d786e);
        this.house(p.x, p.z - 6, 16, 14, 0, 3, { wall: 0xa59f93, roof: 0x3d3a6b, trim: 0x6b2f2f });
        this.house(p.x - 16, p.z + 12, 8, 7, 1, 1, { wall: 0xa59f93 });
        this.house(p.x + 16, p.z + 12, 8, 7, 3, 1, { wall: 0xa59f93 });
        break;
      }
      case 'cabins': {
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * Math.PI * 2, rr = 28 + r() * 14;
          const [x, z] = at(Math.cos(a) * rr, Math.sin(a) * rr);
          this.house(x, z, 7 + Math.floor(r() * 2), 6, Math.floor(r() * 4), 1, { wall: 0x8b5e3c, roof: 0x3f5a3a, trim: 0x4a2f1f });
        }
        this.tower(p.x, p.z, 6, 3, 0x7a5a3a);
        break;
      }
      case 'industrial': {
        // big warehouses
        for (const [dx, dz, rot] of [[-22, -18, 0], [22, -18, 0], [-22, 22, 2], [22, 22, 2]]) {
          const [x, z] = at(dx, dz);
          this.house(x, z, 18, 14, rot, 1, { wall: 0x9aa3ab, roof: 0x5b6670, trim: 0xd28c1e, flat: true });
        }
        // shipping containers (stackable cover)
        const cc = [0xc0392b, 0x2980b9, 0x27ae60, 0xd35400, 0x8e44ad];
        for (let i = 0; i < 10; i++) {
          const [x, z] = at(-35 + i * 7.5, (i % 2 ? 4 : -4));
          const y = this.terrain.height(x, z);
          this.solid(cc[i % 5], x, y, z, 6, 2.6, 2.6);
          if (i % 3 === 0) this.solid(cc[(i + 2) % 5], x, y + 2.6, z, 6, 2.6, 2.6);
        }
        this.tower(p.x + 40, p.z, 6, 4, 0x8a9198);
        for (let i = 0; i < 4; i++) this.chestSpots.push({ x: p.x - 30 + i * 18, y: p.h, z: p.z, ry: 0 });
        break;
      }
      case 'stilts': {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2, rr = 22 + (i % 2) * 14;
          const [x, z] = at(Math.cos(a) * rr, Math.sin(a) * rr);
          const y = this.terrain.height(x, z);
          // platform on posts + stairs
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.solid(0x5a4030, x + sx * 3.4, y - 2, z + sz * 3.4, 0.4, 5, 0.4);
          this.solid(0x8a6a48, x, y + 2.7, z, 8, 0.3, 8);
          for (let s = 0; s < 6; s++) this.solid(0x7a5a38, x, y, z + 4.4 + (5 - s) * 0.6, 1.6, 0.5 * (s + 1), 0.6);
          const X = this.makeXf(x, z, 0, y + 3);
          this.wallX(X, 0xb59a6a, -3, 3, -3, 0, 3, null, true); this.wallZ(X, 0xb59a6a, -3, 3, -3, 0, 3, null, true);
          this.wallZ(X, 0xb59a6a, -3, 3, 3, 0, 3, null, true); this.wallX(X, 0xb59a6a, -3, 3, 3, 0, 3, 0.5);
          X.box(0x6b8a3a, 0, 3, 0, 7, 0.3, 7);
          X.roof(0xc9b27a, 0, 3.3, 0, 7.5, 2.2, 7.5);
          if (r() < 0.8) X.chest(-1.8, 0, -1.8, 0);
        }
        break;
      }
      case 'mansion': {
        this.house(p.x, p.z, 22, 14, 0, 2, { wall: 0xf4ead5, roof: 0x2f3b5a, trim: 0xc9a13b });
        this.house(p.x - 20, p.z + 4, 9, 9, 1, 1, { wall: 0xf4ead5, roof: 0x2f3b5a });
        this.house(p.x + 20, p.z + 4, 9, 9, 3, 1, { wall: 0xf4ead5, roof: 0x2f3b5a });
        // hedges + fountain
        for (let i = -4; i <= 4; i++) { const [x, z] = at(i * 5, 20); this.solid(0x2f6b2f, x, p.h, z, 4, 1.4, 1.4); }
        const g = this.gb(p.x, p.z + 30);
        g.cyl(0xcfcfcf, p.x, p.h + 0.4, p.z + 30, 3.2, 3.2, 0.8, 12); g.cyl(0x6fc3e8, p.x, p.h + 0.81, p.z + 30, 2.8, 2.8, 0.02, 12);
        g.cyl(0xcfcfcf, p.x, p.h + 1.6, p.z + 30, 0.4, 0.5, 2.4, 8);
        this.col.addBoxC(p.x, p.h, p.z + 30, 5.5, 0.8, 5.5);
        this.chestSpots.push({ x: p.x + 4, y: p.h, z: p.z + 28, ry: 0 });
        break;
      }
      case 'outpost': {
        this.tower(p.x, p.z, 8, 5, 0x6f7f8f);
        this.house(p.x + 14, p.z + 6, 8, 7, 3, 1, { flat: true, wall: 0x8f9faf });
        this.house(p.x - 14, p.z - 6, 8, 7, 1, 1, { flat: true, wall: 0x8f9faf });
        for (let i = 0; i < 5; i++) this.crate(p.x - 6 + i * 2.5, p.z + 10);
        break;
      }
      case 'docks': {
        for (let i = 0; i < 4; i++) { const [x, z] = at(-10, -24 + i * 15); this.house(x, z, 8, 9, 1, 1, { wall: 0x7d9fb0, roof: 0x34495e }); }
        // pier
        for (let i = 0; i < 6; i++) { const [x, z] = at(8 + i * 5, 0); this.solid(0x8a6a48, x, p.h, z, 5, 0.4, 4); }
        for (let i = 0; i < 8; i++) { const [x, z] = at(6 + (i % 4) * 1.0, 8 + Math.floor(i / 4)); this.barrel(x, z); }
        this.chestSpots.push({ x: p.x + 30, y: p.h + 0.4, z: p.z, ry: 1 });
        break;
      }
    }
  }
  lamp(x, z) {
    const y = this.terrain.height(x, z), g = this.gb(x, z);
    g.cyl(0x333333, x, y + 2.2, z, 0.08, 0.1, 4.4, 6);
    g.box(0xffe9a8, x, y + 4.5, z, 0.5, 0.5, 0.5);
    this.col.addBoxC(x, y, z, 0.3, 4.4, 0.3);
  }
  nearPOI(x, z, pad = 15) {
    for (const p of POIS) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
    return false;
  }
  scatterNature() {
    const r = this.rng;
    let trees = 0;
    for (let i = 0; i < 6000 && trees < 1500; i++) {
      const x = (r() - 0.5) * MAP_HALF * 1.9, z = (r() - 0.5) * MAP_HALF * 1.9;
      const h = this.terrain.height(x, z);
      if (h < 1.6 || this.nearPOI(x, z, 6)) continue;
      const ny = this.terrain.normalY(x, z); if (ny < 0.8) continue;
      // forest clustering
      const dens = Math.sin(x * 0.013) * Math.cos(z * 0.011) + Math.sin((x + z) * 0.007);
      if (dens < -0.2 && r() < 0.8) continue;
      const g = this.gb(x, z), s = 0.8 + r() * 0.6;
      if (h < 4 && r() < 0.6) {
        // palm
        const lean = (r() - 0.5) * 0.3;
        g.cyl(0x8a6a45, x, h + 3 * s, z, 0.18 * s, 0.28 * s, 6 * s, 6, lean, 0, 0);
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.box(0x3f9a3a, x + Math.cos(a) * 1.4 * s, h + 6 * s, z + Math.sin(a) * 1.4 * s, 3 * s, 0.12, 0.8 * s, 0, -a, 0.3); }
      } else if (h > 22 || r() < 0.55) {
        // pine
        g.cyl(0x6b4a2b, x, h + 1.2 * s, z, 0.25 * s, 0.35 * s, 2.4 * s, 6);
        const c = r() < 0.5 ? 0x2f6b3a : 0x3a7a3f;
        g.cone(c, x, h + 3.6 * s, z, 2.4 * s, 3.4 * s, 7);
        g.cone(c, x, h + 5.4 * s, z, 1.8 * s, 2.8 * s, 7);
        g.cone(c, x, h + 7.0 * s, z, 1.1 * s, 2.2 * s, 7);
      } else {
        // round tree
        g.cyl(0x7a5530, x, h + 1.6 * s, z, 0.28 * s, 0.4 * s, 3.2 * s, 6);
        const c = pick([0x4f9a3a, 0x5aa642, 0x6fb04a, 0x8fbf3a], r);
        g.sphere(c, x, h + 4.4 * s, z, 2.4 * s, 2.1 * s, 2.4 * s, 1);
        g.sphere(c, x + 1.1 * s, h + 3.7 * s, z + 0.6 * s, 1.5 * s, 1.3 * s, 1.5 * s, 0);
      }
      this.col.addBoxC(x, h - 1, z, 0.7 * s, 9 * s, 0.7 * s);
      trees++;
    }
    // rocks + bushes
    for (let i = 0; i < 700; i++) {
      const x = (r() - 0.5) * MAP_HALF * 1.85, z = (r() - 0.5) * MAP_HALF * 1.85;
      const h = this.terrain.height(x, z);
      if (h < 0.5 || this.nearPOI(x, z, 2)) continue;
      const g = this.gb(x, z);
      if (r() < 0.45) {
        const s = 0.8 + r() * 2.2;
        g.sphere(pick([0x8a8a86, 0x9a968e, 0x7b7f86], r), x, h + s * 0.35, z, s * 1.2, s * 0.8, s, 0, 0, r() * 6);
        if (s > 1.4) this.col.addBoxC(x, h - 1, z, s * 1.6, s * 0.8 + 1, s * 1.4);
      } else {
        const s = 0.6 + r() * 0.6;
        g.sphere(pick([0x3f8a35, 0x4f9a3f, 0x5a8a2f], r), x, h + s * 0.5, z, s * 1.3, s, s * 1.3, 0);
      }
    }
  }
  scatterRoadsideChests() {
    const r = this.rng;
    for (let i = 0; i < 40; i++) {
      for (let k = 0; k < 20; k++) {
        const x = (r() - 0.5) * MAP_HALF * 1.5, z = (r() - 0.5) * MAP_HALF * 1.5;
        const h = this.terrain.height(x, z);
        if (h < 2 || this.terrain.normalY(x, z) < 0.9 || this.nearPOI(x, z, 10)) continue;
        // little camp: chest + crates
        this.chestSpots.push({ x, y: h, z, ry: r() * 6 });
        this.crate(x + 2, z + 1); if (r() < 0.5) this.barrel(x - 1.8, z + 0.8);
        if (r() < 0.6) this.lootSpots.push({ x: x + 1, y: h + 0.3, z: z - 2 });
        break;
      }
    }
    // floor loot sprinkled around
    for (let i = 0; i < 120; i++) {
      const x = (r() - 0.5) * MAP_HALF * 1.5, z = (r() - 0.5) * MAP_HALF * 1.5;
      const h = this.terrain.height(x, z); if (h < 1.5) continue;
      this.lootSpots.push({ x, y: h + 0.3, z });
    }
  }
  finalize() {
    this.staticMeshes = [];
    for (const g of this.chunks) {
      if (!g.count) continue;
      const m = new THREE.Mesh(g.build(), MAT.vc);
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.scene.add(m); this.staticMeshes.push(m);
    }
    this.chunks = null;
  }
}
