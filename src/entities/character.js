// Procedural low-poly skinned character: ONE SkinnedMesh (one draw call) per character,
// 13 rigid bones, procedural animation (run / aim / skydive / glide / emotes / death).
import * as THREE from 'three';
import { GeoBuilder, MAT } from '../geo.js';
import { lerp } from '../util.js';

export const B = { root: 0, hips: 1, spine: 2, chest: 3, head: 4, uaL: 5, faL: 6, uaR: 7, faR: 8, thL: 9, shL: 10, thR: 11, shR: 12 };
const BONE_NAMES = Object.keys(B);
const REST = {
  root: [0, 0, 0], hips: [0, 0.95, 0], spine: [0, 0.12, 0], chest: [0, 0.26, 0], head: [0, 0.28, 0],
  uaL: [0.3, 0.2, 0], faL: [0, -0.32, 0], uaR: [-0.3, 0.2, 0], faR: [0, -0.32, 0],
  thL: [0.12, -0.04, 0], shL: [0, -0.43, 0], thR: [-0.12, -0.04, 0], shR: [0, -0.43, 0],
};
const PARENT = { hips: 'root', spine: 'hips', chest: 'spine', head: 'chest', uaL: 'chest', faL: 'uaL', uaR: 'chest', faR: 'uaR', thL: 'hips', shL: 'thL', thR: 'hips', shR: 'thR' };
// absolute bind positions
const ABS = {};
for (const n of BONE_NAMES) { const p = PARENT[n]; const r = REST[n]; ABS[n] = p ? [ABS[p][0] + r[0], ABS[p][1] + r[1], ABS[p][2] + r[2]] : r.slice(); }

const geoCache = new Map();
function buildCharacterGeo(s) {
  if (geoCache.has(s.id)) return geoCache.get(s.id);
  const g = new GeoBuilder(true);
  const A = ABS;
  const sk = s.skin, shirt = s.shirt, pants = s.pants;
  // legs
  for (const [th, sh, sx] of [[B.thL, B.shL, 1], [B.thR, B.shR, -1]]) {
    const x = 0.12 * sx;
    g.box(pants, x, A.thL[1] - 0.2, 0, 0.17, 0.42, 0.19, 0, 0, 0, th);
    g.box(s.shorts ? sk : pants, x, A.shL[1] - 0.18, 0, 0.15, 0.38, 0.17, 0, 0, 0, sh);
    g.box(s.boots ? s.accent2 : s.shoes, x, 0.07, 0.03, 0.17, s.boots ? 0.26 : 0.14, 0.27, 0, 0, 0, sh);
  }
  // hips/pelvis
  g.box(pants, 0, A.hips[1] - 0.02, 0, 0.38, 0.2, 0.22, 0, 0, 0, B.hips);
  g.box(0x3a2a1a, 0, A.hips[1] + 0.07, 0, 0.4, 0.06, 0.24, 0, 0, 0, B.hips);
  g.box(0xe8c040, 0, A.hips[1] + 0.07, 0.122, 0.07, 0.05, 0.01, 0, 0, 0, B.hips);
  // torso
  g.box(shirt, 0, A.spine[1] + 0.08, 0, 0.4, 0.2, 0.22, 0, 0, 0, B.spine);
  g.box(shirt, 0, A.chest[1] + 0.07, 0, 0.5, 0.3, 0.26, 0, 0, 0, B.chest);
  switch (s.top) {
    case 'stripe': g.box(s.accent, 0, A.chest[1] + 0.05, 0.132, 0.5, 0.07, 0.01, 0, 0, 0, B.chest); g.box(s.accent, 0, A.spine[1] + 0.06, 0.112, 0.4, 0.05, 0.01, 0, 0, 0, B.spine); break;
    case 'vest': g.box(s.accent, 0.14, A.chest[1] + 0.05, 0.004, 0.16, 0.34, 0.27, 0, 0, 0, B.chest); g.box(s.accent, -0.14, A.chest[1] + 0.05, 0.004, 0.16, 0.34, 0.27, 0, 0, 0, B.chest); break;
    case 'emblem': g.sphere(s.accent, 0, A.chest[1] + 0.08, 0.13, 0.08, 0.08, 0.02, 1, B.chest); break;
    case 'sash': g.box(s.accent, 0, A.chest[1] + 0.02, 0.005, 0.12, 0.6, 0.275, 0, 0, 0.7, B.chest); break;
    case 'armor': g.box(0xb8c2cc, 0, A.chest[1] + 0.08, 0.01, 0.54, 0.32, 0.28, 0, 0, 0, B.chest); g.box(s.accent, 0, A.chest[1] + 0.08, 0.15, 0.12, 0.12, 0.02, 0, 0, 0.78, B.chest);
      g.box(0xb8c2cc, 0.3, A.uaL[1] + 0.02, 0, 0.18, 0.1, 0.22, 0, 0, 0, B.chest); g.box(0xb8c2cc, -0.3, A.uaL[1] + 0.02, 0, 0.18, 0.1, 0.22, 0, 0, 0, B.chest); break;
    case 'hoodie': g.box(s.accent, 0, A.chest[1] + 0.25, -0.12, 0.34, 0.12, 0.08, 0, 0, 0, B.chest); g.box(s.accent, 0, A.spine[1] + 0.06, 0.11, 0.22, 0.08, 0.02, 0, 0, 0, B.spine); break;
    case 'coat': g.box(s.accent, 0, A.hips[1] - 0.1, -0.08, 0.42, 0.42, 0.08, 0, 0, 0, B.hips); g.box(s.accent, 0.21, A.hips[1] - 0.1, 0.03, 0.06, 0.42, 0.18, 0, 0, 0, B.hips); g.box(s.accent, -0.21, A.hips[1] - 0.1, 0.03, 0.06, 0.42, 0.18, 0, 0, 0, B.hips); break;
  }
  // arms
  for (const [ua, fa, sx] of [[B.uaL, B.faL, 1], [B.uaR, B.faR, -1]]) {
    const x = 0.33 * sx;
    g.box(s.sleeves ? shirt : sk, x, A.uaL[1] - 0.14, 0, 0.13, 0.32, 0.14, 0, 0, 0, ua);
    g.box(sk, x, A.faL[1] - 0.13, 0, 0.12, 0.28, 0.13, 0, 0, 0, fa);
    g.sphere(s.gloves ? s.accent2 : sk, x, A.faL[1] - 0.31, 0, 0.075, 0.08, 0.075, 0, fa);
  }
  // neck + head
  const hy = A.head[1] + 0.2;
  g.box(sk, 0, A.head[1] + 0.02, 0, 0.12, 0.08, 0.12, 0, 0, 0, B.head);
  g.sphere(sk, 0, hy, 0, 0.21, 0.22, 0.2, 1, B.head);
  // eyes / mouth
  for (const sx of [-1, 1]) {
    g.box(0xffffff, 0.075 * sx, hy + 0.03, 0.176, 0.07, 0.06, 0.02, 0, 0, 0, B.head);
    g.box(0x1a1a2a, 0.075 * sx, hy + 0.025, 0.188, 0.035, 0.045, 0.01, 0, 0, 0, B.head);
    g.box(0x3a2a1a, 0.075 * sx, hy + 0.09, 0.18, 0.08, 0.018, 0.01, 0, 0, 0.12 * -sx, B.head);
  }
  g.box(0x7a2a2a, 0, hy - 0.09, 0.175, 0.07, 0.018, 0.01, 0, 0, 0, B.head);
  // face extras
  switch (s.face) {
    case 'eyepatch': g.box(0x111111, 0.075, hy + 0.03, 0.195, 0.09, 0.08, 0.01, 0, 0, 0, B.head); g.box(0x111111, 0, hy + 0.06, 0.15, 0.44, 0.02, 0.1, 0, 0, -0.2, B.head); break;
    case 'beard': g.sphere(s.hair, 0, hy - 0.12, 0.1, 0.17, 0.11, 0.1, 0, B.head); break;
    case 'mask': g.box(s.accent, 0, hy - 0.06, 0.16, 0.36, 0.12, 0.08, 0, 0, 0, B.head); break;
    case 'goggles': g.box(0x333333, 0, hy + 0.13, 0.12, 0.42, 0.05, 0.12, 0, 0, 0, B.head); g.box(0x7fdcff, 0.08, hy + 0.13, 0.19, 0.1, 0.07, 0.02, 0, 0, 0, B.head); g.box(0x7fdcff, -0.08, hy + 0.13, 0.19, 0.1, 0.07, 0.02, 0, 0, 0, B.head); break;
    case 'glasses': g.box(0x111111, 0, hy + 0.03, 0.196, 0.3, 0.025, 0.01, 0, 0, 0, B.head); break;
    case 'scar': g.box(0xa04040, -0.08, hy + 0.0, 0.19, 0.015, 0.14, 0.01, 0, 0, 0.3, B.head); break;
    case 'mustache': g.box(s.hair, 0, hy - 0.055, 0.19, 0.16, 0.035, 0.02, 0, 0, 0, B.head); break;
  }
  // headwear
  const top = hy + 0.2;
  const hair = () => { g.hemi(s.hair, 0, hy + 0.02, -0.01, 0.225, 0.24, B.head); g.box(s.hair, 0, hy + 0.12, 0.13, 0.36, 0.08, 0.1, -0.4, 0, 0, B.head); };
  switch (s.hat) {
    case 'hair': hair(); break;
    case 'beanie': g.hemi(s.accent, 0, hy + 0.04, 0, 0.23, 0.24, B.head); g.cyl(s.accent2, 0, hy + 0.06, 0, 0.235, 0.235, 0.06, 10, 0, 0, 0, B.head); g.sphere(s.accent2, 0, top + 0.07, 0, 0.05, 0.05, 0.05, 0, B.head); break;
    case 'tricorn': hair(); g.cyl(0x1d1d24, 0, top - 0.02, 0, 0.36, 0.36, 0.04, 3, 0, Math.PI / 6 + Math.PI, 0, B.head); g.cyl(0x1d1d24, 0, top + 0.05, 0, 0.17, 0.2, 0.14, 8, 0, 0, 0, B.head); g.sphere(0xf1f1f1, 0, top + 0.06, 0.2, 0.04, 0.04, 0.02, 0, B.head); break;
    case 'bandana': g.hemi(s.accent, 0, hy + 0.04, 0, 0.225, 0.22, B.head); g.box(s.accent, 0, hy + 0.04, -0.24, 0.06, 0.06, 0.12, 0.6, 0, 0, B.head); break;
    case 'captain': hair(); g.cyl(0xffffff, 0, top + 0.02, 0, 0.24, 0.2, 0.12, 10, 0, 0, 0, B.head); g.cyl(0x1d2a4a, 0, top - 0.04, 0, 0.215, 0.215, 0.05, 10, 0, 0, 0, B.head); g.box(0x111111, 0, top - 0.06, 0.2, 0.26, 0.02, 0.12, 0, 0, 0, B.head); g.sphere(0xffd23f, 0, top + 0.0, 0.215, 0.035, 0.035, 0.02, 0, B.head); break;
    case 'cowboy': hair(); g.cyl(s.accent, 0, top - 0.04, 0, 0.36, 0.36, 0.03, 12, 0, 0, 0, B.head); g.cyl(s.accent, 0, top + 0.06, 0, 0.16, 0.19, 0.18, 8, 0, 0, 0, B.head); g.cyl(0x222222, 0, top - 0.0, 0, 0.192, 0.192, 0.04, 8, 0, 0, 0, B.head); break;
    case 'helmet': g.sphere(s.accent, 0, hy + 0.03, 0, 0.25, 0.26, 0.25, 1, B.head); g.box(0x223344, 0, hy + 0.02, 0.19, 0.3, 0.12, 0.08, 0, 0, 0, B.head); break;
    case 'crown': hair(); g.cyl(0xffcf3a, 0, top + 0.03, 0, 0.17, 0.17, 0.1, 6, 0, 0, 0, B.head); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.cone(0xffcf3a, Math.sin(a) * 0.15, top + 0.12, Math.cos(a) * 0.15, 0.04, 0.09, 4, 0, 0, 0, B.head); } g.sphere(0xe0245e, 0, top + 0.04, 0.17, 0.03, 0.03, 0.02, 0, B.head); break;
    case 'catears': hair(); g.cone(s.hair, 0.13, top + 0.02, 0, 0.07, 0.14, 4, 0, 0, -0.3, B.head); g.cone(s.hair, -0.13, top + 0.02, 0, 0.07, 0.14, 4, 0, 0, 0.3, B.head); break;
    case 'horns': hair(); g.cone(0xf3ecd8, 0.16, top - 0.02, 0, 0.05, 0.18, 6, 0, 0, -0.6, B.head); g.cone(0xf3ecd8, -0.16, top - 0.02, 0, 0.05, 0.18, 6, 0, 0, 0.6, B.head); break;
    case 'tophat': hair(); g.cyl(0x15151c, 0, top - 0.03, 0, 0.27, 0.27, 0.03, 10, 0, 0, 0, B.head); g.cyl(0x15151c, 0, top + 0.12, 0, 0.16, 0.16, 0.3, 10, 0, 0, 0, B.head); g.cyl(s.accent, 0, top + 0.02, 0, 0.165, 0.165, 0.05, 10, 0, 0, 0, B.head); break;
    case 'headphones': hair(); g.torus(0x222222, 0, hy + 0.04, 0, 0.23, 0.08, 0, 0, 0, B.head); for (const sx of [-1, 1]) g.cyl(s.accent, 0.22 * sx, hy, 0, 0.08, 0.08, 0.08, 8, 0, 0, Math.PI / 2, B.head); break;
    case 'mohawk': for (let k = 0; k < 5; k++) g.cone(s.hair, 0, top - 0.02 + Math.sin(k / 4 * Math.PI) * 0.04, 0.14 - k * 0.07, 0.05, 0.2, 4, 0, 0, 0, B.head); break;
    case 'ponytail': hair(); g.sphere(s.hair, 0, hy + 0.02, -0.26, 0.08, 0.2, 0.08, 0, B.head); break;
    case 'bucket': hair(); g.cyl(s.accent, 0, top - 0.02, 0, 0.23, 0.3, 0.13, 10, 0, 0, 0, B.head); break;
    case 'hood': g.sphere(s.accent, 0, hy + 0.05, -0.06, 0.25, 0.27, 0.22, 1, B.head); g.torus(s.accent, 0, hy, 0.1, 0.2, 0.25, 0, 0, 0, B.head); break;
    case 'antenna': hair(); g.cyl(0x888888, 0.1, top + 0.1, 0, 0.01, 0.01, 0.25, 4, 0, 0, 0.2, B.head); g.sphere(0xff3355, 0.13, top + 0.23, 0, 0.04, 0.04, 0.04, 0, B.head); break;
    case 'chef': g.cyl(0xffffff, 0, top + 0.04, 0, 0.2, 0.2, 0.16, 10, 0, 0, 0, B.head); g.sphere(0xffffff, 0, top + 0.18, 0, 0.26, 0.14, 0.26, 1, B.head); break;
    case 'viking': g.hemi(0x9aa3ad, 0, hy + 0.04, 0, 0.235, 0.24, B.head); g.cone(0xf3ecd8, 0.24, top + 0.02, 0, 0.05, 0.22, 6, 0, 0, -1.0, B.head); g.cone(0xf3ecd8, -0.24, top + 0.02, 0, 0.05, 0.22, 6, 0, 0, 1.0, B.head); g.sphere(s.hair, 0, hy - 0.13, 0.1, 0.17, 0.12, 0.1, 0, B.head); break;
  }
  // back bling
  const by = A.chest[1] + 0.05;
  switch (s.back) {
    case 'backpack': g.box(s.accent, 0, by, -0.2, 0.36, 0.38, 0.16, 0, 0, 0, B.chest); g.box(s.accent2, 0, by - 0.1, -0.29, 0.26, 0.14, 0.04, 0, 0, 0, B.chest); break;
    case 'cape': g.box(s.accent, 0, A.hips[1] + 0.05, -0.17, 0.5, 0.95, 0.03, 0.12, 0, 0, B.chest); break;
    case 'wings': for (const sx of [-1, 1]) g.box(0xfafafa, 0.32 * sx, by + 0.1, -0.22, 0.55, 0.32, 0.03, 0, 0.3 * sx, 0.4 * sx, B.chest); break;
    case 'sheath': g.box(0x3a2a1a, 0, by, -0.17, 0.08, 0.8, 0.06, 0, 0, 0.6, B.chest); g.box(0xd0d0d0, 0.23, by + 0.35, -0.17, 0.04, 0.2, 0.04, 0, 0, 0.6, B.chest); break;
    case 'tank': for (const sx of [-1, 1]) g.cyl(s.accent, 0.09 * sx, by, -0.22, 0.08, 0.08, 0.44, 8, 0, 0, 0, B.chest); break;
    case 'quiver': g.cyl(0x6b4a2b, 0.08, by + 0.05, -0.19, 0.08, 0.07, 0.5, 8, 0, 0, -0.4, B.chest); break;
    case 'parrot': g.sphere(0x2ecc71, 0.28, A.uaL[1] + 0.12, 0, 0.07, 0.09, 0.08, 0, B.chest); g.sphere(0xe74c3c, 0.28, A.uaL[1] + 0.22, 0.02, 0.05, 0.05, 0.05, 0, B.chest); g.cone(0xf1c40f, 0.28, A.uaL[1] + 0.21, 0.08, 0.02, 0.05, 4, Math.PI / 2, 0, 0, B.chest); break;
    case 'shell': g.sphere(s.accent, 0, by, -0.22, 0.28, 0.3, 0.14, 1, B.chest); break;
  }
  const geo = g.build();
  geoCache.set(s.id, geo);
  return geo;
}

// glider (shared)
let gliderGeo = null;
function getGlider() {
  if (gliderGeo) return gliderGeo;
  const g = new GeoBuilder();
  g.box(0x333333, 0, 2.6, 0, 0.06, 1.2, 0.06, 0, 0, 0.5); g.box(0x333333, 0, 2.6, 0, 0.06, 1.2, 0.06, 0, 0, -0.5);
  g.box(0xff5a3c, 0, 3.2, 0, 2.6, 0.08, 1.3, 0, 0, 0);
  g.box(0xffd23f, 0, 3.22, 0.1, 2.62, 0.08, 0.3, 0, 0, 0);
  g.box(0xff5a3c, 1.4, 3.05, 0, 0.5, 0.08, 1.2, 0, 0, -0.5); g.box(0xff5a3c, -1.4, 3.05, 0, 0.5, 0.08, 1.2, 0, 0, 0.5);
  gliderGeo = g.build(); return gliderGeo;
}

const tmpE = new THREE.Euler();
export function newPose() {
  const p = { lift: 0, spin: 0, lean: 0, fwd: 0, side: 0 };
  for (const n of BONE_NAMES) p[n] = [0, 0, 0];
  return p;
}
export function resetPose(p) {
  p.lift = 0; p.spin = 0; p.lean = 0; p.fwd = 0; p.side = 0;
  for (const n of BONE_NAMES) { const a = p[n]; a[0] = 0; a[1] = 0; a[2] = 0; }
}

export class CharacterModel {
  constructor(skin) {
    this.group = new THREE.Group();
    this.setSkin(skin);
    this.pose = newPose();
    this.target = newPose();
    this.phase = Math.random() * 10;
    this.glider = new THREE.Mesh(getGlider(), MAT.vc); this.glider.visible = false;
    this.group.add(this.glider);
  }
  setSkin(skin) {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.skeleton.dispose(); }
    this.skin = skin;
    const geo = buildCharacterGeo(skin);
    const bones = BONE_NAMES.map(n => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(REST[n]); return b; });
    for (const n of BONE_NAMES) if (PARENT[n]) bones[B[PARENT[n]]].add(bones[B[n]]);
    const mesh = new THREE.SkinnedMesh(geo, MAT.vcSkin);
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones));
    mesh.frustumCulled = true;
    // generous bounds so poses never get culled incorrectly
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
    mesh.scale.setScalar(skin.bodyScale || 1);
    this.bones = bones; this.mesh = mesh;
    this.group.add(mesh);
    if (this.weapon) this.attachWeapon(this.weapon);
  }
  attachWeapon(mesh) {
    if (this.weapon && this.weapon.parent) this.weapon.parent.remove(this.weapon);
    this.weapon = mesh;
    if (mesh) { mesh.position.set(0, -0.34, 0.03); mesh.rotation.set(Math.PI / 2, 0, 0); this.bones[B.faR].add(mesh); }
  }
  // state: {speed, moving, sprint, crouch, air, skydive, glide, aim, pitch, emote, emoteT, dead, deadT, reloading, firing}
  animate(dt, st, emotes) {
    const T = this.target; resetPose(T);
    this.glider.visible = !!st.glide;
    if (st.dead) {
      const k = Math.min(1, st.deadT * 2.5);
      T.hips[0] = -1.45 * k; T.lift = -0.75 * k; T.uaL[2] = 1.2 * k; T.uaR[2] = -1.2 * k; T.thL[0] = 0.2; T.thR[0] = -0.1;
      this.blend(dt, 12); return;
    }
    if (st.emote) {
      emotes.apply(st.emote, st.emoteT, T);
      this.blend(dt, 18); return;
    }
    if (st.skydive) {
      const w = Math.sin(this.phase * 8) * 0.06;
      T.hips[0] = 1.2; T.uaL[2] = 1.9 + w; T.uaR[2] = -1.9 - w; T.faL[0] = -0.4; T.faR[0] = -0.4;
      T.thL[0] = 0.3; T.thR[0] = 0.3; T.shL[0] = 0.8; T.shR[0] = 0.8; T.head[0] = -0.9; T.lift = 0.9;
      this.phase += dt; this.blend(dt, 8); return;
    }
    if (st.glide) {
      T.uaL[2] = 2.6; T.uaR[2] = -2.6; T.uaL[0] = -0.3; T.uaR[0] = -0.3; T.faL[2] = 0.3; T.faR[2] = -0.3;
      T.thL[0] = -0.25; T.thR[0] = 0.15; T.shL[0] = 0.5; T.shR[0] = 0.6; T.hips[0] = 0.08;
      this.blend(dt, 6); return;
    }
    const sp = st.speed;
    if (st.air) {
      T.thL[0] = -0.7; T.shL[0] = 1.0; T.thR[0] = 0.2; T.shR[0] = 0.5; T.uaL[2] = 0.6; T.uaR[2] = -0.6; T.uaL[0] = -0.3;
    } else if (sp > 0.5) {
      this.phase += dt * (st.sprint ? 13 : 10) * Math.min(1.25, sp / 6);
      const s = Math.sin(this.phase), c = Math.cos(this.phase);
      const amp = st.sprint ? 1.0 : 0.75;
      const dir = st.back ? -1 : 1;
      T.thL[0] = -s * amp * dir; T.thR[0] = s * amp * dir;
      T.shL[0] = Math.max(0, c) * 1.1 * amp + 0.15; T.shR[0] = Math.max(0, -c) * 1.1 * amp + 0.15;
      T.uaL[0] = s * 0.8 * amp; T.uaR[0] = -s * 0.8 * amp; T.faL[0] = -0.6; T.faR[0] = -0.6;
      T.lift = Math.abs(c) * 0.06 - 0.02; T.spine[0] = st.sprint ? 0.25 : 0.1; T.hips[1] = s * 0.1;
      if (st.strafe) { T.hips[1] += st.strafe * 0.5; T.spine[1] = -st.strafe * 0.5; }
    } else {
      this.phase += dt * 1.8;
      const b = Math.sin(this.phase) * 0.02;
      T.spine[0] = b; T.uaL[2] = 0.08; T.uaR[2] = -0.08; T.faL[0] = -0.15; T.faR[0] = -0.15; T.lift = b * 0.5;
    }
    if (st.crouch) { T.lift -= 0.35; T.thL[0] -= 0.9; T.thR[0] -= 0.9; T.shL[0] += 1.4; T.shR[0] += 1.4; T.spine[0] += 0.3; T.hips[0] -= 0.2; }
    // upper body: holding weapon / aiming
    if (st.hold) {
      const p = st.pitch || 0;
      const pick = st.hold === 'pickaxe';
      if (pick) {
        T.uaR[0] = -0.5; T.faR[0] = -1.1; T.uaR[2] = -0.1;
        if (st.swingT > 0) { const k = Math.sin((1 - st.swingT) * Math.PI); T.uaR[0] = -0.5 - 1.8 * (1 - k) + 1.2 * k; T.spine[1] = -0.5 * k; }
      } else {
        T.uaR[0] = -1.45 - p * 0.9; T.uaR[1] = 0.15; T.faR[0] = -0.1;
        T.uaL[0] = -1.35 - p * 0.9; T.uaL[1] = 0.85; T.uaL[2] = -0.25; T.faL[0] = -0.5; T.faL[2] = 0.3;
        T.spine[1] = 0.35; T.head[1] = -0.3; T.chest[0] = -p * 0.25;
        if (st.reloadT > 0) { T.uaL[0] = -0.6; T.faL[0] = -1.3; T.uaR[0] = -0.9; }
        if (st.kick > 0) { T.uaR[0] -= st.kick * 0.25; T.uaL[0] -= st.kick * 0.25; T.chest[0] -= st.kick * 0.08; }
      }
    }
    if (st.usingT > 0) { T.uaL[0] = -1.0; T.faL[0] = -1.2; T.uaR[0] = -1.0; T.faR[0] = -1.2; T.uaL[1] = 0.5; T.uaR[1] = -0.5; }
    this.blend(dt, 16);
  }
  blend(dt, rate) {
    const k = 1 - Math.exp(-rate * dt);
    const P = this.pose, T = this.target, bones = this.bones;
    for (let i = 1; i < BONE_NAMES.length; i++) {
      const n = BONE_NAMES[i], a = P[n], t = T[n];
      a[0] = lerp(a[0], t[0], k); a[1] = lerp(a[1], t[1], k); a[2] = lerp(a[2], t[2], k);
      bones[i].rotation.set(a[0], a[1], a[2]);
    }
    P.lift = lerp(P.lift, T.lift, k); P.spin = lerp(P.spin, T.spin, Math.min(1, k * 2)); P.fwd = lerp(P.fwd, T.fwd, k); P.side = lerp(P.side, T.side, k);
    bones[B.hips].position.set(REST.hips[0] + P.side, REST.hips[1] + P.lift, REST.hips[2] + P.fwd);
    bones[0].rotation.y = P.spin;
  }
}
