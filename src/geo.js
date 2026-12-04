// GeoBuilder: accumulate many coloured primitives into ONE BufferGeometry
// (vertex colours, optional bone index) => one draw call per batch.
import * as THREE from 'three';
import { hexToRgb } from './util.js';
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export function linRGB(arr) { return [toLin(arr[0]), toLin(arr[1]), toLin(arr[2])]; }

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _nm = new THREE.Matrix3();

const templates = {};
function tpl(key, make) {
  if (!templates[key]) {
    let g = make();
    if (g.index) g = g.toNonIndexed();
    templates[key] = g;
  }
  return templates[key];
}

export class GeoBuilder {
  constructor(skinned = false) {
    this.pos = []; this.nor = []; this.col = [];
    this.skinned = skinned; this.si = []; this.sw = [];
  }
  // add a template geometry with transform: position, rotation (euler), scale
  addGeo(g, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, bone = 0, shade = true) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _s.set(sx, sy, sz); _p.set(x, y, z);
    _m.compose(_p, _q, _s); _nm.getNormalMatrix(_m);
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    const [r, gg, b] = linRGB(typeof color === 'number' ? hexToRgb(color) : color);
    for (let i = 0; i < P.length; i += 3) {
      _p.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(_m);
      _n.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(_nm).normalize();
      this.pos.push(_p.x, _p.y, _p.z);
      this.nor.push(_n.x, _n.y, _n.z);
      // subtle baked top-light so flat faces read well even with cheap lighting
      const k = shade ? 0.86 + 0.14 * _n.y : 1;
      this.col.push(r * k, gg * k, b * k);
      if (this.skinned) { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
    }
    return this;
  }
  box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, bone = 0) {
    return this.addGeo(tpl('box', () => new THREE.BoxGeometry(1, 1, 1)), color, x, y, z, rx, ry, rz, w, h, d, bone);
  }
  cyl(color, x, y, z, rTop, rBot, h, seg = 8, rx = 0, ry = 0, rz = 0, bone = 0) {
    const g = tpl('cyl' + seg + '_' + (rTop / rBot).toFixed(2), () => new THREE.CylinderGeometry(rTop / rBot, 1, 1, seg));
    return this.addGeo(g, color, x, y, z, rx, ry, rz, rBot, h, rBot, bone);
  }
  cone(color, x, y, z, r, h, seg = 8, rx = 0, ry = 0, rz = 0, bone = 0) {
    return this.addGeo(tpl('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg)), color, x, y, z, rx, ry, rz, r, h, r, bone);
  }
  sphere(color, x, y, z, rx_, ry_, rz_, detail = 1, bone = 0, rotY = 0) {
    return this.addGeo(tpl('ico' + detail, () => new THREE.IcosahedronGeometry(1, detail)), color, x, y, z, 0, rotY, 0, rx_, ry_, rz_, bone);
  }
  hemi(color, x, y, z, r, h, bone = 0) {
    return this.addGeo(tpl('hemi', () => new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), color, x, y, z, 0, 0, 0, r, h, r, bone);
  }
  torus(color, x, y, z, r, tube, rx = 0, ry = 0, rz = 0, bone = 0) {
    const g = tpl('torus' + tube.toFixed(3), () => new THREE.TorusGeometry(1, tube, 5, 12));
    return this.addGeo(g, color, x, y, z, rx, ry, rz, r, r, r, bone);
  }
  halfCyl(color, x, y, z, r, len, rx = 0, ry = 0, rz = 0, bone = 0) {
    // half cylinder lying along X (for chest lids / roofs)
    const g = tpl('halfcyl', () => new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, 0, Math.PI));
    return this.addGeo(g, color, x, y, z, rx, ry, rz + Math.PI / 2, r, len, r, bone);
  }
  prism(color, x, y, z, w, h, d, ry = 0) {
    // triangular roof prism (ridge along X)
    const g = tpl('prism', () => {
      const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.lineTo(-0.5, 0);
      const ge = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
      ge.translate(0, 0, -0.5); ge.rotateY(Math.PI / 2); ge.computeVertexNormals();
      return ge;
    });
    return this.addGeo(g, color, x, y, z, 0, ry, 0, d, h, w);
  }
  get count() { return this.pos.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.skinned) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export const MAT = {};
export function initMaterials() {
  MAT.vc = new THREE.MeshLambertMaterial({ vertexColors: true });
  MAT.vcSkin = new THREE.MeshLambertMaterial({ vertexColors: true });
  MAT.vcFlat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
}
