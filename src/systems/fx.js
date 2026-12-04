// Cheap pooled effects: GPU point particles, bullet tracers, explosion flashes.
import * as THREE from 'three';

const MAXP = 1500;
export class FX {
  constructor(scene) {
    this.scene = scene;
    // ---- particles ----
    const g = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAXP * 3); this.pCol = new Float32Array(MAXP * 3); this.pSize = new Float32Array(MAXP); this.pAlpha = new Float32Array(MAXP);
    this.pVel = new Float32Array(MAXP * 3); this.pLife = new Float32Array(MAXP); this.pMax = new Float32Array(MAXP); this.pGrav = new Float32Array(MAXP); this.pS0 = new Float32Array(MAXP);
    g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.pAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } },
      vertexShader: `attribute float size; attribute float alpha; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=min(256.0, size*scale/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 d=gl_PointCoord-0.5; float r=dot(d,d)*4.0; if(r>1.0) discard; float a=(1.0-r); gl_FragColor=vec4(vC*(1.0+a*0.6), vA*a); }`,
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; scene.add(this.points);
    this.pNext = 0; this.alive = 0;
    // ---- tracers ----
    const MAXT = 80; this.maxT = MAXT;
    this.tPos = new Float32Array(MAXT * 6); this.tCol = new Float32Array(MAXT * 6); this.tLife = new Float32Array(MAXT); this.tBase = new Float32Array(MAXT * 3);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tPos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setAttribute('color', new THREE.BufferAttribute(this.tCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.tracers = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tracers.frustumCulled = false; scene.add(this.tracers); this.tNext = 0;
    // ---- explosion flashes ----
    this.flashes = [];
    this.flashGeo = new THREE.IcosahedronGeometry(1, 1);
  }
  setScale(h) { this.points.material.uniforms.scale.value = h * 0.55; }
  spawn(x, y, z, vx, vy, vz, life, size, r, g, b, grav = 9) {
    const i = this.pNext; this.pNext = (this.pNext + 1) % MAXP;
    this.pPos[i * 3] = x; this.pPos[i * 3 + 1] = y; this.pPos[i * 3 + 2] = z;
    this.pVel[i * 3] = vx; this.pVel[i * 3 + 1] = vy; this.pVel[i * 3 + 2] = vz;
    this.pLife[i] = life; this.pMax[i] = life; this.pS0[i] = size; this.pGrav[i] = grav;
    this.pCol[i * 3] = r; this.pCol[i * 3 + 1] = g; this.pCol[i * 3 + 2] = b;
  }
  burst(x, y, z, n, speed, life, size, r, g, b, grav = 9, up = 0) {
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = speed * (0.4 + Math.random() * 0.6);
      this.spawn(x, y, z, Math.cos(a) * s * sp, u * sp + up, Math.sin(a) * s * sp, life * (0.6 + Math.random() * 0.4), size * (0.6 + Math.random() * 0.6), r, g, b, grav);
    }
  }
  tracer(ax, ay, az, bx, by, bz, r = 1, g = 0.9, b = 0.5) {
    const i = this.tNext; this.tNext = (this.tNext + 1) % this.maxT;
    this.tPos.set([ax, ay, az, bx, by, bz], i * 6);
    this.tBase.set([r, g, b], i * 3);
    this.tLife[i] = 0.09;
  }
  explosion(x, y, z, radius = 5) {
    this.burst(x, y, z, 70, 14, 0.8, 1.2, 1, 0.6, 0.15, 4);
    this.burst(x, y, z, 40, 6, 1.4, 2.2, 0.35, 0.33, 0.3, -1);
    const m = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y, z); m.scale.setScalar(0.5); this.scene.add(m);
    this.flashes.push({ m, t: 0, r: radius });
  }
  update(dt) {
    const P = this.pPos, V = this.pVel, L = this.pLife;
    for (let i = 0; i < MAXP; i++) {
      if (L[i] <= 0) { if (this.pAlpha[i] !== 0) { this.pAlpha[i] = 0; this.pSize[i] = 0; } continue; }
      L[i] -= dt;
      V[i * 3 + 1] -= this.pGrav[i] * dt;
      const drag = 1 - 1.2 * dt;
      V[i * 3] *= drag; V[i * 3 + 2] *= drag;
      P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      const k = Math.max(0, L[i] / this.pMax[i]);
      this.pAlpha[i] = Math.min(1, k * 2); this.pSize[i] = this.pS0[i] * (0.4 + 0.6 * k);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = true; a.size.needsUpdate = true; a.alpha.needsUpdate = true; a.color.needsUpdate = true;
    for (let i = 0; i < this.maxT; i++) {
      const l = this.tLife[i];
      if (l > 0) this.tLife[i] -= dt;
      const k = Math.max(0, l / 0.09);
      for (let j = 0; j < 2; j++) { this.tCol[i * 6 + j * 3] = this.tBase[i * 3] * k; this.tCol[i * 6 + j * 3 + 1] = this.tBase[i * 3 + 1] * k; this.tCol[i * 6 + j * 3 + 2] = this.tBase[i * 3 + 2] * k; }
    }
    this.tracers.geometry.attributes.position.needsUpdate = true; this.tracers.geometry.attributes.color.needsUpdate = true;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]; f.t += dt;
      f.m.scale.setScalar(0.5 + f.r * Math.min(1, f.t * 6)); f.m.material.opacity = Math.max(0, 0.9 - f.t * 2.5);
      if (f.t > 0.4) { this.scene.remove(f.m); f.m.material.dispose(); this.flashes.splice(i, 1); }
    }
  }
}
