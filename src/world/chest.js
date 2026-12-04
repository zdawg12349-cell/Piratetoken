// Original pirate-chest model (wood planks, iron bands, domed lid, brass lock)
// plus the all-gold "token chest" variant used by the Pirate Shop Access reveal.
import * as THREE from 'three';
import { GeoBuilder } from '../geo.js';

export const CHEST_W = 1.25, CHEST_D = 0.8, CHEST_H = 0.62, LID_R = 0.4;

function chestParts(gold) {
  const wood = gold ? 0xf2b630 : 0x8a5a2b;
  const wood2 = gold ? 0xffd45a : 0x9c6a35;
  const band = gold ? 0xfff0a0 : 0x3b3f4a;
  const brass = gold ? 0xffffff : 0xe8b64a;
  const gem = gold ? 0x6ff3ff : 0xd23b3b;

  // ---- base (origin at bottom centre) ----
  const b = new GeoBuilder();
  // planks: 3 horizontal planks per long side (slight colour variation)
  for (let i = 0; i < 3; i++) {
    const y = 0.1 + i * 0.19, c = i % 2 ? wood : wood2;
    b.box(c, 0, y + 0.09, CHEST_D / 2 - 0.03, CHEST_W - 0.06, 0.18, 0.06);
    b.box(c, 0, y + 0.09, -CHEST_D / 2 + 0.03, CHEST_W - 0.06, 0.18, 0.06);
    b.box(c, CHEST_W / 2 - 0.03, y + 0.09, 0, 0.06, 0.18, CHEST_D - 0.06);
    b.box(c, -CHEST_W / 2 + 0.03, y + 0.09, 0, 0.06, 0.18, CHEST_D - 0.06);
  }
  b.box(wood2, 0, 0.05, 0, CHEST_W, 0.1, CHEST_D);                // bottom
  b.box(gold ? 0xfff7c0 : 0x2a1a0c, 0, CHEST_H - 0.04, 0, CHEST_W - 0.14, 0.02, CHEST_D - 0.14); // inside
  // iron bands (vertical straps) and corner caps
  for (const x of [-0.38, 0.38]) {
    b.box(band, x, CHEST_H / 2, CHEST_D / 2 + 0.005, 0.09, CHEST_H, 0.03);
    b.box(band, x, CHEST_H / 2, -CHEST_D / 2 - 0.005, 0.09, CHEST_H, 0.03);
    b.box(band, x, 0.01, 0, 0.09, 0.03, CHEST_D);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(brass, sx * (CHEST_W / 2 - 0.02), CHEST_H / 2, sz * (CHEST_D / 2 - 0.02), 0.08, CHEST_H + 0.02, 0.08);
  }
  // rim band
  b.box(band, 0, CHEST_H - 0.03, CHEST_D / 2 + 0.01, CHEST_W + 0.02, 0.06, 0.03);
  b.box(band, 0, CHEST_H - 0.03, -CHEST_D / 2 - 0.01, CHEST_W + 0.02, 0.06, 0.03);
  // lock plate + keyhole
  b.box(brass, 0, CHEST_H - 0.12, CHEST_D / 2 + 0.03, 0.2, 0.22, 0.04);
  b.box(0x1a1a1a, 0, CHEST_H - 0.14, CHEST_D / 2 + 0.052, 0.04, 0.08, 0.01);
  // side handles
  for (const sx of [-1, 1]) b.torus(band, sx * (CHEST_W / 2 + 0.03), CHEST_H * 0.55, 0, 0.09, 0.22, 0, Math.PI / 2, 0);

  // ---- lid (origin at hinge: back-top edge) ----
  const l = new GeoBuilder();
  const cz = CHEST_D / 2; // lid centre is forward of the hinge
  l.halfCyl(wood, 0, 0, cz, LID_R, CHEST_W - 0.04);
  l.box(wood2, 0, 0.005, cz, CHEST_W - 0.04, 0.03, CHEST_D);
  for (const x of [-0.38, 0.38]) l.halfCyl(band, x, 0, cz, LID_R + 0.02, 0.09);
  for (const sx of [-1, 1]) l.halfCyl(brass, sx * (CHEST_W / 2 - 0.02), 0, cz, LID_R + 0.025, 0.08);
  // hasp + gem on the front of the lid
  l.box(brass, 0, -0.02, CHEST_D + 0.02, 0.16, 0.18, 0.04);
  l.sphere(gem, 0, 0.05, CHEST_D + 0.05, 0.05, 0.05, 0.03, 0);
  // gold variant: big emblem on top
  if (gold) l.sphere(0xffffff, 0, LID_R + 0.02, cz, 0.12, 0.05, 0.12, 1);

  return { base: b.build(), lid: l.build() };
}

let _geos = null;
export function chestGeos() {
  if (!_geos) _geos = { normal: chestParts(false), gold: chestParts(true) };
  return _geos;
}

// Build a chest object (THREE.Group with base + hinged lid)
export function makeChestMesh(material, gold = false) {
  const g = chestGeos()[gold ? 'gold' : 'normal'];
  const group = new THREE.Group();
  const base = new THREE.Mesh(g.base, material);
  const hinge = new THREE.Group(); hinge.position.set(0, CHEST_H, -CHEST_D / 2);
  const lid = new THREE.Mesh(g.lid, material);
  hinge.add(lid); group.add(base); group.add(hinge);
  group.userData.hinge = hinge;
  return group;
}
