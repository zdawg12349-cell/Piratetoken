// 150 original, procedurally-designed outfits (deterministic, same every session).
import { mulberry32, pick } from '../util.js';

export const RARITY = {
  common: { name: 'Common', color: '#9aa3ad', price: 800 },
  uncommon: { name: 'Uncommon', color: '#5fcf3a', price: 1000 },
  rare: { name: 'Rare', color: '#36a8ff', price: 1200 },
  epic: { name: 'Epic', color: '#c45cff', price: 1500 },
  legendary: { name: 'Legendary', color: '#ffb52e', price: 2000 },
};
const RKEYS = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const SKIN_TONES = [0xffdbb5, 0xf1c29a, 0xd9a273, 0xb57a4e, 0x8d5a3a, 0x5e3a24, 0xffe0cc, 0xc98e63];
const PALETTE = [0xe74c3c, 0xc0392b, 0x3498db, 0x2c3e50, 0x27ae60, 0x16a085, 0xf1c40f, 0xf39c12, 0x9b59b6, 0x8e44ad,
  0xecf0f1, 0x95a5a6, 0x34495e, 0x1abc9c, 0xe67e22, 0xd35400, 0xff6fb5, 0x6c5ce7, 0x00cec9, 0x2d3436, 0xfdcb6e, 0xa29bfe,
  0x55efc4, 0xff7675, 0x0984e3, 0x6ab04c, 0x222222, 0xffffff, 0x7f8c8d, 0xb33939];
const HAIR = [0x2b1a10, 0x5a3a1f, 0xd9b26f, 0xf5e6a8, 0x8c2f1e, 0x111111, 0xbdbdbd, 0xff5fa2, 0x3fa9ff, 0x6fe36f, 0xffffff, 0xff8a00];

export const HATS = ['none', 'hair', 'beanie', 'tricorn', 'bandana', 'captain', 'cowboy', 'helmet', 'crown', 'catears',
  'horns', 'tophat', 'headphones', 'mohawk', 'ponytail', 'bucket', 'hood', 'antenna', 'chef', 'viking'];
export const BACKS = ['none', 'backpack', 'cape', 'wings', 'sheath', 'tank', 'quiver', 'parrot', 'shell'];
export const FACES = ['none', 'eyepatch', 'beard', 'mask', 'goggles', 'glasses', 'scar', 'mustache'];
export const TOPS = ['plain', 'stripe', 'vest', 'emblem', 'sash', 'armor', 'hoodie', 'coat'];

const ADJ = ['Coral', 'Midnight', 'Salty', 'Thunder', 'Velvet', 'Cosmic', 'Rusty', 'Golden', 'Neon', 'Frost', 'Ember', 'Shadow',
  'Lucky', 'Jade', 'Crimson', 'Breezy', 'Stormy', 'Sunny', 'Iron', 'Pixel', 'Mystic', 'Tidal', 'Wild', 'Royal', 'Sly'];
const NOUN = ['Corsair', 'Buccaneer', 'Deckhand', 'Navigator', 'Gunner', 'Lookout', 'Quartermaster', 'Rogue', 'Ranger', 'Captain',
  'Swashbuckler', 'Drifter', 'Scout', 'Raider', 'Mariner', 'Trickster', 'Knight', 'Pilot', 'Brawler', 'Wanderer', 'Sentinel',
  'Outlaw', 'Smuggler', 'Voyager', 'Marauder', 'Bandit', 'Hunter', 'Rebel', 'Sailor', 'Cadet'];

function makeSkin(i) {
  const r = mulberry32(9001 + i * 7919);
  const hat = HATS[Math.floor(r() * HATS.length)];
  const back = r() < 0.65 ? BACKS[1 + Math.floor(r() * (BACKS.length - 1))] : 'none';
  const face = r() < 0.45 ? FACES[1 + Math.floor(r() * (FACES.length - 1))] : 'none';
  const top = TOPS[Math.floor(r() * TOPS.length)];
  let score = (hat !== 'none' && hat !== 'hair' ? 1 : 0) + (back !== 'none' ? 1 : 0) + (face !== 'none' ? 1 : 0) + (top !== 'plain' ? 1 : 0);
  if (['crown', 'wings', 'viking', 'armor', 'captain', 'parrot'].some(k => k === hat || k === back || k === top)) score += 1;
  const rarity = RKEYS[Math.min(4, Math.max(0, score - (r() < 0.3 ? 1 : 0)))];
  const adj = ADJ[i % ADJ.length], noun = NOUN[(i * 7 + Math.floor(i / ADJ.length)) % NOUN.length];
  return {
    id: 'skin' + i,
    idx: i,
    name: adj + ' ' + noun,
    rarity,
    skin: pick(SKIN_TONES, r),
    shirt: pick(PALETTE, r), pants: pick(PALETTE, r), shoes: pick([0x222222, 0x5a3a1f, 0xffffff, 0xc0392b, 0x2c3e50, 0xf1c40f], r),
    accent: pick(PALETTE, r), accent2: pick(PALETTE, r),
    hair: pick(HAIR, r), hat, back, face, top,
    gloves: r() < 0.35, boots: r() < 0.4, sleeves: r() < 0.5, shorts: r() < 0.3,
    bodyScale: 0.95 + r() * 0.12,
  };
}

export const SKINS = [];
for (let i = 0; i < 150; i++) SKINS.push(makeSkin(i));
export const skinById = (id) => SKINS.find(s => s.id === id) || SKINS[0];
