// Persistent player profile + rotating Item Shop (new rotation every 20 minutes).
import { SKINS, RARITY } from './entities/skins.js';
import { EMOTES } from './entities/emotes.js';
import { mulberry32 } from './util.js';

const KEY = 'plunder_royale_profile_v1';
export const ROTATION_MS = 20 * 60 * 1000;
export const TOKEN_ODDS = 13750;

function fresh() {
  const start = SKINS[Math.floor(Math.random() * SKINS.length)].id;
  return {
    name: 'You', coins: 1500,
    ownedSkins: [start], ownedEmotes: ['loser_sign', 'buddy_bounce'],
    skin: start, wheel: ['loser_sign', 'buddy_bounce', null, null, null, null, null, null],
    pirateAccess: false, tokenFoundAt: null, claimedRotations: [],
    stats: { matches: 0, wins: 0, kills: 0, chests: 0, tokens: 0 },
    settings: { botDiff: 'normal', quality: 'auto', fov: 80, sens: 1, volume: 0.6, showFps: true },
    cheats: { esp: false, espBoxes: true, espNames: true, espHealth: true, espLines: false, espChests: false, aimbot: false, aimKey: 'rmb', fov: 160, smooth: 3, bone: 'head', ptOdds: false, ptCount: 3, ptOpened: 0 },
  };
}

export const Profile = {
  data: null,
  load() {
    try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); const f = fresh(); this.data = { ...f, ...d, stats: { ...f.stats, ...d.stats }, settings: { ...f.settings, ...d.settings }, cheats: { ...f.cheats, ...d.cheats } }; } } catch (e) { }
    if (!this.data) this.data = fresh();
    this.save();
    return this.data;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { } },
  reset() { this.data = fresh(); this.save(); },
  ownsSkin(id) { return this.data.ownedSkins.includes(id); },
  ownsEmote(id) { return this.data.ownedEmotes.includes(id); },
  grant(item) {
    if (item.type === 'skin' && !this.ownsSkin(item.id)) this.data.ownedSkins.push(item.id);
    if (item.type === 'emote' && !this.ownsEmote(item.id)) {
      this.data.ownedEmotes.push(item.id);
      const free = this.data.wheel.indexOf(null); if (free >= 0) this.data.wheel[free] = item.id;
    }
  },
  owns(item) { return item.type === 'skin' ? this.ownsSkin(item.id) : this.ownsEmote(item.id); },
  buy(item) {
    if (this.owns(item)) return 'owned';
    if (this.data.pirateAccess) { this.grant(item); this.save(); return 'free'; }
    if (this.data.coins < item.price) return 'poor';
    this.data.coins -= item.price; this.grant(item); this.save(); return 'ok';
  },
  // Pirate Shop Access: the WHOLE shop becomes free (current rotation auto-claimed; every future rotation free too)
  unlockPirateAccess() {
    this.data.pirateAccess = true; this.data.tokenFoundAt = Date.now(); this.data.stats.tokens++;
    this.claimShop(); this.save();
  },
  claimShop() {
    const shop = currentShop(); let n = 0;
    for (const it of shop.items) if (!this.owns(it)) { this.grant(it); n++; }
    if (!this.data.claimedRotations.includes(shop.rotation)) this.data.claimedRotations.push(shop.rotation);
    this.save(); return n;
  },
};

const EPRICE = { common: 200, uncommon: 300, rare: 500, epic: 800, legendary: 1000 };
export function currentShop(now = Date.now()) {
  const rotation = Math.floor(now / ROTATION_MS);
  const r = mulberry32(rotation * 2654435761);
  const pickN = (arr, n, filter = () => true) => {
    const pool = arr.filter(filter), out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return out;
  };
  const featured = pickN(SKINS, 4, s => s.rarity === 'legendary' || s.rarity === 'epic');
  const daily = pickN(SKINS, 6, s => !featured.includes(s));
  const emotes = pickN(EMOTES, 8, e => e.id !== 'loser_sign' && e.id !== 'buddy_bounce');
  const items = [
    ...featured.map(s => ({ type: 'skin', id: s.id, name: s.name, rarity: s.rarity, price: RARITY[s.rarity].price, section: 'Featured', ref: s })),
    ...daily.map(s => ({ type: 'skin', id: s.id, name: s.name, rarity: s.rarity, price: RARITY[s.rarity].price, section: 'Daily', ref: s })),
    ...emotes.map(e => ({ type: 'emote', id: e.id, name: e.name, rarity: e.rarity, price: EPRICE[e.rarity], section: 'Emotes', ref: e })),
  ];
  return { rotation, items, endsAt: (rotation + 1) * ROTATION_MS };
}
