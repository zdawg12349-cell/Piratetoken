// Heightmap island terrain, chunked into separate meshes for frustum culling.
import * as THREE from 'three';
import { fbm, clamp, smooth, lerp } from '../util.js';
import { linRGB } from '../geo.js';

export const MAP_HALF = 700;      // map spans -700..700 (1.4 km)
const SEG = 176;                   // grid cells per side
const CELL = (MAP_HALF * 2) / SEG; // ~7.95 units
const CHUNKS = 8;

export class Terrain {
  constructor(flats, seed = 7) {
    this.flats = flats; this.seed = seed;
    const N = SEG + 1;
    this.h = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -MAP_HALF + i * CELL, z = -MAP_HALF + j * CELL;
      this.h[j * N + i] = this.rawHeight(x, z);
    }
  }
  rawHeight(x, z) {
    const s = this.seed;
    const r = Math.hypot(x, z) / MAP_HALF;
    const wob = (fbm(x * 0.004, z * 0.004, 3, s + 9) - 0.5) * 0.35;
    const island = 1 - smooth(clamp((r + wob - 0.62) / 0.3, 0, 1));
    let hills = fbm(x * 0.006, z * 0.006, 5, s) ;
    hills = Math.pow(hills, 1.6) * 70;
    const ridge = Math.pow(1 - Math.abs(fbm(x * 0.0035, z * 0.0035, 3, s + 3) * 2 - 1), 3) * 38;
    let h = (hills + ridge) * island + island * 6 - (1 - island) * 14;
    for (const f of this.flats) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r) {
        const t = smooth(clamp((f.r - d) / (f.r * 0.45), 0, 1));
        h = lerp(h, f.h, t);
      }
    }
    return h;
  }
  // triangle-exact interpolation of the rendered grid
  height(x, z) {
    const N = SEG + 1;
    const fx = clamp((x + MAP_HALF) / CELL, 0, SEG - 0.0001), fz = clamp((z + MAP_HALF) / CELL, 0, SEG - 0.0001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const h00 = this.h[j * N + i], h10 = this.h[j * N + i + 1], h01 = this.h[(j + 1) * N + i], h11 = this.h[(j + 1) * N + i + 1];
    // PlaneGeometry-style split: (00,01,10) and (01,11,10)
    if (u + v <= 1) return h00 + (h10 - h00) * u + (h01 - h00) * v;
    return h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v);
  }
  normalY(x, z) {
    const e = 2;
    const dx = this.height(x + e, z) - this.height(x - e, z);
    const dz = this.height(x, z + e) - this.height(x, z - e);
    return 1 / Math.sqrt(1 + (dx * dx + dz * dz) / (4 * e * e));
  }
  raycast(ox, oy, oz, dx, dy, dz, maxD) {
    let prev = 0, step = 2.5;
    for (let t = 0; t <= maxD; t += step) {
      const y = oy + dy * t, h = this.height(ox + dx * t, oz + dz * t);
      if (y < h) {
        // refine
        let a = prev, b = t;
        for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (oy + dy * m < this.height(ox + dx * m, oz + dz * m)) b = m; else a = m; }
        return a;
      }
      prev = t;
      if (t > 60) step = 4;
    }
    return Infinity;
  }
  colorAt(x, z, h, ny) {
    const n = fbm(x * 0.05, z * 0.05, 2, 99);
    if (h < 1.2) return [0.86, 0.79, 0.55];                    // sand
    if (ny < 0.78) return [0.47 + n * 0.08, 0.45 + n * 0.06, 0.42]; // rock
    if (h > 62) return [0.93, 0.95, 0.97];                     // snow
    const g = fbm(x * 0.01, z * 0.01, 3, 41);
    return [0.30 + g * 0.18 + n * 0.05, 0.58 + g * 0.12 + n * 0.06, 0.24 + n * 0.04];
  }
  buildMeshes(scene, material) {
    const N = SEG + 1, per = SEG / CHUNKS;
    this.meshes = [];
    for (let cj = 0; cj < CHUNKS; cj++) for (let ci = 0; ci < CHUNKS; ci++) {
      const pos = [], col = [], idx = [];
      const vN = per + 1;
      for (let j = 0; j <= per; j++) for (let i = 0; i <= per; i++) {
        const gi = ci * per + i, gj = cj * per + j;
        const x = -MAP_HALF + gi * CELL, z = -MAP_HALF + gj * CELL, h = this.h[gj * N + gi];
        pos.push(x, h, z);
        const c = linRGB(this.colorAt(x, z, h, this.normalY(x, z)));
        col.push(c[0], c[1], c[2]);
      }
      for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) {
        const a = j * vN + i, b = a + 1, c = a + vN, d = c + 1;
        idx.push(a, c, b, c, d, b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, material); m.matrixAutoUpdate = false; m.updateMatrix();
      scene.add(m); this.meshes.push(m);
    }
  }
  // Pre-rendered minimap image
  renderMap(size = 256, pois = []) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const wx = -MAP_HALF + (x + 0.5) / size * MAP_HALF * 2, wz = -MAP_HALF + (y + 0.5) / size * MAP_HALF * 2;
      const h = this.height(wx, wz); let col;
      if (h < 0) { const d = clamp(-h / 14, 0, 1); col = [0.25 - d * 0.1, 0.6 - d * 0.2, 0.85 - d * 0.15]; }
      else { col = this.colorAt(wx, wz, h, this.normalY(wx, wz)); const sh = 0.85 + 0.15 * clamp((this.height(wx - 3, wz - 3) - h) * -0.2 + 0.5, 0, 1); col = col.map(v => v * sh); }
      const k = (y * size + x) * 4; img.data[k] = col[0] * 255; img.data[k + 1] = col[1] * 255; img.data[k + 2] = col[2] * 255; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
}
