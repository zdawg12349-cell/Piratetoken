// Axis-aligned box colliders in a spatial hash + terrain height queries + raycasts.
const CELL = 16;

export class Collision {
  constructor(terrain) {
    this.terrain = terrain;
    this.boxes = [];          // {minX,minY,minZ,maxX,maxY,maxZ, id}
    this.grid = new Map();
    this._stamp = 1;
  }
  key(cx, cz) { return cx * 73856093 ^ cz * 19349663; }
  addBox(minX, minY, minZ, maxX, maxY, maxZ, tag = 0) {
    const b = { minX, minY, minZ, maxX, maxY, maxZ, tag, id: this.boxes.length, s: 0 };
    this.boxes.push(b);
    const x0 = Math.floor(minX / CELL), x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL), z1 = Math.floor(maxZ / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = this.key(cx, cz);
      let arr = this.grid.get(k); if (!arr) { arr = []; this.grid.set(k, arr); }
      arr.push(b);
    }
    return b;
  }
  // centre/size helper
  addBoxC(x, y, z, w, h, d, tag = 0) { return this.addBox(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, tag); }

  query(minX, minZ, maxX, maxZ, out) {
    out.length = 0; const st = ++this._stamp;
    const x0 = Math.floor(minX / CELL), x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL), z1 = Math.floor(maxZ / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const arr = this.grid.get(this.key(cx, cz)); if (!arr) continue;
      for (let i = 0; i < arr.length; i++) { const b = arr[i]; if (b.s !== st) { b.s = st; out.push(b); } }
    }
    return out;
  }

  // Ground height below (x, y+step, z) for a body of radius r
  groundAt(x, z, y, r = 0.4, step = 0.65) {
    let g = this.terrain.height(x, z);
    const arr = this.query(x - r, z - r, x + r, z + r, _tmp);
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (x + r * 0.7 < b.minX || x - r * 0.7 > b.maxX || z + r * 0.7 < b.minZ || z - r * 0.7 > b.maxZ) continue;
      if (b.maxY <= y + step && b.maxY > g) g = b.maxY;
    }
    return g;
  }
  ceilingAt(x, z, y, r, h) {
    let c = Infinity;
    const arr = this.query(x - r, z - r, x + r, z + r, _tmp);
    for (const b of arr) {
      if (x + r * 0.7 < b.minX || x - r * 0.7 > b.maxX || z + r * 0.7 < b.minZ || z - r * 0.7 > b.maxZ) continue;
      if (b.minY >= y + h * 0.5 && b.minY < c) c = b.minY;
    }
    return c;
  }

  // push a vertical cylinder (pos.x,pos.z,radius) out of boxes overlapping [y+step, y+h]
  resolve(pos, r, h, step = 0.65) {
    const arr = this.query(pos.x - r, pos.z - r, pos.x + r, pos.z + r, _tmp);
    let hit = false;
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < arr.length; i++) {
        const b = arr[i];
        if (b.maxY <= pos.y + step || b.minY >= pos.y + h) continue;
        const cx = pos.x < b.minX ? b.minX : pos.x > b.maxX ? b.maxX : pos.x;
        const cz = pos.z < b.minZ ? b.minZ : pos.z > b.maxZ ? b.maxZ : pos.z;
        let dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = r - d;
          pos.x += dx / d * push; pos.z += dz / d * push;
        } else {
          // centre inside box: push out along smallest axis
          const l = pos.x - b.minX, rr = b.maxX - pos.x, n = pos.z - b.minZ, f = b.maxZ - pos.z;
          const m = Math.min(l, rr, n, f);
          if (m === l) pos.x = b.minX - r; else if (m === rr) pos.x = b.maxX + r;
          else if (m === n) pos.z = b.minZ - r; else pos.z = b.maxZ + r;
        }
      }
    }
    return hit;
  }

  // Ray vs boxes + terrain. Returns distance (or maxD).
  raycast(ox, oy, oz, dx, dy, dz, maxD, out) {
    let best = maxD, bestBox = null;
    // walk grid cells along ray (DDA-lite: sample every CELL/2)
    const st = ++this._stamp;
    const steps = Math.ceil(maxD / (CELL * 0.5));
    for (let s = 0; s <= steps; s++) {
      const t = Math.min(maxD, s * CELL * 0.5);
      if (t > best + CELL) break;
      const px = ox + dx * t, pz = oz + dz * t;
      const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL);
      for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        const arr = this.grid.get(this.key(cx + ix, cz + iz)); if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const b = arr[i]; if (b.s === st) continue; b.s = st;
          const d = rayBox(ox, oy, oz, dx, dy, dz, b);
          if (d >= 0 && d < best) { best = d; bestBox = b; }
        }
      }
    }
    // terrain march
    const tt = this.terrain.raycast(ox, oy, oz, dx, dy, dz, best);
    if (tt < best) { best = tt; bestBox = null; }
    if (out) { out.box = bestBox; out.terrain = tt <= best && !bestBox; }
    return best;
  }
  lineOfSight(ax, ay, az, bx, by, bz) {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz); if (d < 0.01) return true;
    dx /= d; dy /= d; dz /= d;
    return this.raycast(ax, ay, az, dx, dy, dz, d - 0.3) >= d - 0.31;
  }
}
const _tmp = [];

export function rayBox(ox, oy, oz, dx, dy, dz, b) {
  let tmin = -Infinity, tmax = Infinity;
  if (Math.abs(dx) < 1e-9) { if (ox < b.minX || ox > b.maxX) return -1; }
  else { let t1 = (b.minX - ox) / dx, t2 = (b.maxX - ox) / dx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
  if (Math.abs(dy) < 1e-9) { if (oy < b.minY || oy > b.maxY) return -1; }
  else { let t1 = (b.minY - oy) / dy, t2 = (b.maxY - oy) / dy; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
  if (Math.abs(dz) < 1e-9) { if (oz < b.minZ || oz > b.maxZ) return -1; }
  else { let t1 = (b.minZ - oz) / dz, t2 = (b.maxZ - oz) / dz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); }
  if (tmax < 0 || tmin > tmax) return -1;
  return tmin >= 0 ? tmin : 0;
}
