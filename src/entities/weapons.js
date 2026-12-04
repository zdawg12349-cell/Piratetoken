// Weapon / consumable definitions, rarities, low-poly models and loot tables.
import * as THREE from 'three';
import { GeoBuilder, MAT } from '../geo.js';

export const RAR = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RAR_COLOR = { common: 0xb4bcc4, uncommon: 0x5fcf3a, rare: 0x36a8ff, epic: 0xc45cff, legendary: 0xffb52e, mythic: 0xffe066 };
export const RAR_CSS = { common: '#b4bcc4', uncommon: '#5fcf3a', rare: '#36a8ff', epic: '#c45cff', legendary: '#ffb52e', mythic: '#ffe066' };
const RMULT = { common: 1, uncommon: 1.05, rare: 1.1, epic: 1.16, legendary: 1.22 };
const RRELOAD = { common: 1.1, uncommon: 1.05, rare: 1, epic: 0.93, legendary: 0.86 };

export const AMMO = {
  light: { name: 'Light Ammo', color: 0x9ad7ff, pack: 18, max: 999 },
  medium: { name: 'Medium Ammo', color: 0x7fe07f, pack: 20, max: 999 },
  heavy: { name: 'Heavy Ammo', color: 0xe0a060, pack: 6, max: 999 },
  shells: { name: 'Shells', color: 0xffd66b, pack: 8, max: 999 },
  rockets: { name: 'Rockets', color: 0xff6b6b, pack: 2, max: 999 },
};

export const WEAPONS = {
  ar: { name: 'Bayside Assault Rifle', short: 'AR', dmg: 30, rate: 5.5, mag: 30, reload: 2.3, ammo: 'medium', spread: 0.022, adsSpread: 0.007, head: 1.5, range: 250, auto: true, recoil: 0.012, zoom: 1.5, falloff: 0.3 },
  smg: { name: 'Squall SMG', short: 'SMG', dmg: 17, rate: 12, mag: 30, reload: 2.0, ammo: 'light', spread: 0.035, adsSpread: 0.018, head: 1.75, range: 120, auto: true, recoil: 0.008, zoom: 1.25, falloff: 0.5 },
  pump: { name: 'Boarding Pump Shotgun', short: 'PUMP', dmg: 9.5, pellets: 10, rate: 0.8, mag: 5, reload: 4.4, ammo: 'shells', spread: 0.075, adsSpread: 0.06, head: 2.0, range: 45, auto: false, recoil: 0.06, zoom: 1.2, falloff: 0.9 },
  tac: { name: 'Gale Tactical Shotgun', short: 'TAC', dmg: 7.2, pellets: 10, rate: 1.5, mag: 8, reload: 5.2, ammo: 'shells', spread: 0.085, adsSpread: 0.07, head: 2.0, range: 40, auto: false, recoil: 0.04, zoom: 1.2, falloff: 0.9 },
  sniper: { name: 'Longshot Rifle', short: 'SNIPER', dmg: 105, rate: 0.33, mag: 1, reload: 2.6, ammo: 'heavy', spread: 0.06, adsSpread: 0.0, head: 2.5, range: 600, auto: false, recoil: 0.08, zoom: 4.0, scope: true, falloff: 0 },
  pistol: { name: 'Flintlock Pistol', short: 'PISTOL', dmg: 24, rate: 6.75, mag: 16, reload: 1.5, ammo: 'light', spread: 0.025, adsSpread: 0.012, head: 1.75, range: 120, auto: false, recoil: 0.015, zoom: 1.25, falloff: 0.45 },
  rocket: { name: 'Powder Keg Launcher', short: 'ROCKET', dmg: 110, rate: 0.75, mag: 1, reload: 3.0, ammo: 'rockets', spread: 0.0, adsSpread: 0.0, head: 1, range: 400, auto: false, recoil: 0.1, zoom: 1.3, projectile: true, splash: 5.5, falloff: 0 },
};
export const CONSUMABLES = {
  bandage: { name: 'Bandages', heal: 15, cap: 75, time: 3.0, stack: 15, color: 0xf4f0e0, type: 'hp' },
  medkit: { name: 'Med Kit', heal: 100, cap: 100, time: 8.0, stack: 3, color: 0xe74c3c, type: 'hp' },
  mini: { name: 'Small Shield Potion', heal: 25, cap: 50, time: 2.0, stack: 6, color: 0x5fb8ff, type: 'shield' },
  big: { name: 'Shield Potion', heal: 50, cap: 100, time: 5.0, stack: 3, color: 0x2f7fff, type: 'shield' },
  grog: { name: 'Golden Grog', heal: 75, cap: 100, time: 3.0, stack: 2, color: 0xffc83d, type: 'both' },
};

export function makeWeapon(type, rarity) {
  const d = WEAPONS[type];
  return { kind: 'weapon', type, rarity, name: d.name, def: d, ammoIn: d.mag,
    dmg: d.dmg * RMULT[rarity], reloadTime: d.reload * RRELOAD[rarity], cool: 0 };
}
export function makeConsumable(type, count = 1) {
  const d = CONSUMABLES[type];
  return { kind: 'consumable', type, rarity: type === 'medkit' || type === 'big' ? 'rare' : type === 'grog' ? 'legendary' : 'uncommon', name: d.name, def: d, count };
}
export function makeAmmo(type, count) { return { kind: 'ammo', type, count: count ?? AMMO[type].pack, rarity: 'common', name: AMMO[type].name }; }

function rollRarity(boost = 0) {
  const w = [30 - boost * 10, 32, 23 + boost * 4, 11 + boost * 4, 4 + boost * 2];
  let s = w.reduce((a, b) => a + b, 0), r = Math.random() * s;
  for (let i = 0; i < 5; i++) { r -= w[i]; if (r <= 0) return RAR[i]; }
  return 'common';
}
const WTYPES = [['ar', 26], ['smg', 18], ['pump', 18], ['tac', 10], ['sniper', 8], ['pistol', 14], ['rocket', 4]];
export function rollWeapon(boost = 0) {
  let s = WTYPES.reduce((a, b) => a + b[1], 0), r = Math.random() * s;
  for (const [t, w] of WTYPES) { r -= w; if (r <= 0) return makeWeapon(t, rollRarity(boost)); }
  return makeWeapon('ar', 'common');
}
export function rollConsumable() {
  const r = Math.random();
  if (r < 0.3) return makeConsumable('bandage', 5);
  if (r < 0.45) return makeConsumable('medkit', 1);
  if (r < 0.75) return makeConsumable('mini', 3);
  if (r < 0.95) return makeConsumable('big', 1);
  return makeConsumable('grog', 1);
}
export function chestLoot() {
  const w = rollWeapon(0.6);
  return [w, makeAmmo(w.def.ammo), rollConsumable()];
}
export function floorLoot() {
  if (Math.random() < 0.6) { const w = rollWeapon(); return [w, makeAmmo(w.def.ammo)]; }
  if (Math.random() < 0.5) return [rollConsumable()];
  const keys = Object.keys(AMMO); return [makeAmmo(keys[Math.floor(Math.random() * 4)])];
}

// ---------------- models ----------------
const modelCache = new Map();
export function weaponGeo(type, rarity) {
  const key = type + rarity;
  if (modelCache.has(key)) return modelCache.get(key);
  const g = new GeoBuilder();
  const rc = RAR_COLOR[rarity] ?? 0xcccccc, dark = 0x2b2f36, metal = 0x5a616b, wood = 0x7a5230;
  switch (type) {
    case 'pickaxe': // cutlass
      g.box(0x3a2a1a, 0, 0, -0.02, 0.05, 0.05, 0.18); g.torus(0xd8b040, 0, 0, 0.08, 0.07, 0.25, 0, 0, 0);
      g.box(0xdfe6ee, 0, 0.0, 0.48, 0.02, 0.09, 0.72); g.box(0xffffff, 0, 0.035, 0.48, 0.022, 0.02, 0.72); break;
    case 'ar':
      g.box(dark, 0, 0, 0.15, 0.08, 0.12, 0.55); g.box(metal, 0, 0.02, 0.55, 0.04, 0.04, 0.35); g.box(dark, 0, -0.12, 0.2, 0.06, 0.16, 0.08, 0.3);
      g.box(dark, 0, -0.08, -0.05, 0.06, 0.14, 0.08, -0.3); g.box(dark, 0, -0.01, -0.22, 0.07, 0.12, 0.22); g.box(rc, 0, 0.065, 0.15, 0.085, 0.02, 0.4); g.box(dark, 0, 0.09, 0.12, 0.03, 0.04, 0.12); break;
    case 'smg':
      g.box(dark, 0, 0, 0.1, 0.07, 0.11, 0.38); g.box(metal, 0, 0.01, 0.36, 0.035, 0.035, 0.15); g.box(dark, 0, -0.14, 0.12, 0.05, 0.2, 0.06);
      g.box(dark, 0, -0.07, -0.04, 0.05, 0.12, 0.06, -0.3); g.box(rc, 0, 0.06, 0.1, 0.075, 0.02, 0.3); break;
    case 'pump':
      g.box(wood, 0, -0.02, -0.15, 0.07, 0.12, 0.3); g.box(dark, 0, 0, 0.15, 0.08, 0.1, 0.35); g.box(metal, 0, 0.02, 0.5, 0.05, 0.05, 0.45);
      g.box(wood, 0, -0.04, 0.42, 0.08, 0.07, 0.2); g.box(rc, 0, 0.055, 0.15, 0.085, 0.02, 0.3); break;
    case 'tac':
      g.box(dark, 0, -0.02, -0.15, 0.07, 0.12, 0.3); g.box(dark, 0, 0, 0.15, 0.09, 0.12, 0.38); g.box(metal, 0, 0.0, 0.5, 0.06, 0.06, 0.4);
      g.box(dark, 0, -0.12, 0.06, 0.06, 0.16, 0.12); g.box(rc, 0, 0.065, 0.15, 0.095, 0.02, 0.32); break;
    case 'sniper':
      g.box(wood, 0, -0.02, -0.2, 0.07, 0.13, 0.4); g.box(dark, 0, 0, 0.2, 0.07, 0.09, 0.45); g.box(metal, 0, 0.02, 0.75, 0.035, 0.035, 0.7);
      g.cyl(dark, 0, 0.11, 0.18, 0.04, 0.04, 0.4, 8, Math.PI / 2, 0, 0); g.box(rc, 0, 0.05, 0.25, 0.075, 0.02, 0.3); break;
    case 'pistol':
      g.box(wood, 0, -0.08, -0.02, 0.05, 0.16, 0.08, -0.35); g.box(dark, 0, 0, 0.1, 0.06, 0.08, 0.22); g.cyl(metal, 0, 0.01, 0.28, 0.025, 0.03, 0.2, 6, Math.PI / 2, 0, 0); g.box(rc, 0, 0.045, 0.08, 0.065, 0.015, 0.14); break;
    case 'rocket':
      g.cyl(0x4a5a3a, 0, 0.03, 0.2, 0.09, 0.09, 0.95, 8, Math.PI / 2, 0, 0); g.cyl(dark, 0, 0.03, 0.68, 0.11, 0.1, 0.1, 8, Math.PI / 2, 0, 0);
      g.box(dark, 0, -0.1, 0.1, 0.05, 0.16, 0.06); g.box(rc, 0, 0.13, 0.2, 0.03, 0.03, 0.5); break;
    // consumables (shown floating on the ground / in hand)
    case 'bandage': g.cyl(0xf4f0e0, 0, 0, 0, 0.12, 0.12, 0.18, 10); g.cyl(0xe74c3c, 0, 0, 0, 0.125, 0.125, 0.04, 10); break;
    case 'medkit': g.box(0xffffff, 0, 0, 0, 0.42, 0.28, 0.16); g.box(0xe74c3c, 0, 0, 0.085, 0.24, 0.07, 0.01); g.box(0xe74c3c, 0, 0, 0.085, 0.07, 0.2, 0.01); g.box(0xbbbbbb, 0, 0.17, 0, 0.16, 0.05, 0.05); break;
    case 'mini': g.sphere(0x5fb8ff, 0, 0, 0, 0.11, 0.13, 0.11, 1); g.cyl(0xdddddd, 0, 0.15, 0, 0.04, 0.04, 0.08, 6); break;
    case 'big': g.cyl(0x2f7fff, 0, 0, 0, 0.12, 0.14, 0.32, 10); g.cyl(0xdddddd, 0, 0.21, 0, 0.05, 0.05, 0.1, 6); g.cyl(0x9fd0ff, 0, 0.0, 0, 0.145, 0.145, 0.05, 10); break;
    case 'grog': g.cyl(0x7a4a20, 0, 0, 0, 0.13, 0.11, 0.3, 10); g.cyl(0xffc83d, 0, 0.16, 0, 0.12, 0.12, 0.03, 10); g.torus(0x5a3a1a, 0.15, 0, 0, 0.07, 0.25, 0, 0, Math.PI / 2); break;
    default: // ammo box
      g.box(0x4a5a3a, 0, 0, 0, 0.32, 0.2, 0.2); g.box(AMMO[type]?.color ?? 0xcccccc, 0, 0.105, 0, 0.3, 0.02, 0.18);
  }
  const geo = g.build(); modelCache.set(key, geo); return geo;
}
export function itemMesh(item) {
  const m = new THREE.Mesh(weaponGeo(item.kind === 'weapon' || item.kind === 'consumable' ? item.type : item.type, item.rarity), MAT.vc);
  return m;
}
export function heldMesh(item) {
  if (!item) return null;
  if (item.kind === 'pickaxe') return new THREE.Mesh(weaponGeo('pickaxe', 'common'), MAT.vc);
  return new THREE.Mesh(weaponGeo(item.type, item.rarity), MAT.vc);
}
