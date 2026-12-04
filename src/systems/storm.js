// Shrinking storm circle.
import * as THREE from 'three';

const PHASES = [
  { wait: 75, shrink: 50, r: 420, dps: 1 },
  { wait: 50, shrink: 40, r: 260, dps: 1 },
  { wait: 40, shrink: 35, r: 150, dps: 2 },
  { wait: 35, shrink: 30, r: 85, dps: 5 },
  { wait: 30, shrink: 25, r: 42, dps: 8 },
  { wait: 20, shrink: 20, r: 16, dps: 10 },
  { wait: 15, shrink: 25, r: 0, dps: 14 },
];

export class Storm {
  constructor(scene, terrain) {
    this.terrain = terrain;
    this.cx = 0; this.cz = 0; this.r = 760;
    this.fromX = 0; this.fromZ = 0; this.fromR = 760;
    this.phase = 0; this.t = 0; this.shrinking = false; this.dps = 1;
    this.pickNext();
    const g = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
    g.translate(0, 0.5, 0);
    const m = new THREE.MeshBasicMaterial({ color: 0xa040ff, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, fog: false });
    this.wall = new THREE.Mesh(g, m); this.wall.renderOrder = 5; scene.add(this.wall);
    this.update(0);
  }
  pickNext() {
    const P = PHASES[Math.min(this.phase, PHASES.length - 1)];
    this.fromX = this.cx; this.fromZ = this.cz; this.fromR = this.r;
    // new centre inside the current circle, on land
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * Math.max(0, this.r - P.r) * (this.phase === 0 ? 0.55 : 0.9);
      const x = this.cx + Math.cos(a) * d, z = this.cz + Math.sin(a) * d;
      if (this.terrain.height(x, z) > 1 || i === 29) { this.nx = x; this.nz = z; break; }
    }
    this.nr = P.r; this.dps = P.dps;
  }
  get timeLeft() { const P = PHASES[Math.min(this.phase, PHASES.length - 1)]; return this.shrinking ? P.shrink - this.t : P.wait - this.t; }
  get label() { return this.phase >= PHASES.length ? 'FINAL STORM' : this.shrinking ? 'STORM SHRINKING' : 'STORM FORMING'; }
  update(dt) {
    if (this.phase < PHASES.length) {
      const P = PHASES[this.phase];
      this.t += dt;
      if (!this.shrinking && this.t >= P.wait) { this.shrinking = true; this.t = 0; this.onShrink && this.onShrink(); }
      if (this.shrinking) {
        const k = Math.min(1, this.t / P.shrink);
        this.cx = this.fromX + (this.nx - this.fromX) * k; this.cz = this.fromZ + (this.nz - this.fromZ) * k; this.r = this.fromR + (this.nr - this.fromR) * k;
        if (k >= 1) { this.phase++; this.t = 0; this.shrinking = false; if (this.phase < PHASES.length) this.pickNext(); }
      }
    }
    this.wall.position.set(this.cx, -20, this.cz);
    this.wall.visible = this.r < 640;
    this.wall.scale.set(Math.max(0.5, this.r), 420, Math.max(0.5, this.r));
  }
  outside(x, z) { const dx = x - this.cx, dz = z - this.cz; return dx * dx + dz * dz > this.r * this.r; }
  distToSafe(x, z) { return Math.hypot(x - this.cx, z - this.cz) - this.r; }
}
