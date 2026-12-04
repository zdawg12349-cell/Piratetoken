// 110+ original emotes: hand-made signature emotes + procedurally combined dances.
// Each emote writes bone rotations into a pose (see character.js for bone axes).
import { mulberry32 } from '../util.js';

const S = Math.sin, C = Math.cos, PI = Math.PI, ab = Math.abs;
const tri = (x) => 1 - 4 * ab((x % 1 + 1) % 1 - 0.5); // triangle wave -1..1

// ---------- leg moves ----------
const LEGS = {
  bounce(P, b, a = 1) { const k = ab(S(PI * b)); P.lift = -0.09 * k * a; P.thL[0] = P.thR[0] = -0.35 * k * a; P.shL[0] = P.shR[0] = 0.7 * k * a; },
  shuffle(P, b) { const s = S(PI * b); P.side = s * 0.12; P.thL[2] = 0.25 + s * 0.15; P.thR[2] = -0.25 + s * 0.15; P.lift = -0.06 * ab(C(PI * b)); P.shL[0] = P.shR[0] = 0.3; },
  kick(P, b) { const s = S(PI * b), L = s > 0; const k = ab(s); if (L) { P.thL[0] = -1.2 * k; P.shL[0] = 0.2; } else { P.thR[0] = -1.2 * k; P.shR[0] = 0.2; } P.lift = 0.05 * k; },
  march(P, b) { const s = S(PI * b); P.thL[0] = -Math.max(0, s) * 1.2; P.shL[0] = Math.max(0, s) * 1.4; P.thR[0] = -Math.max(0, -s) * 1.2; P.shR[0] = Math.max(0, -s) * 1.4; },
  sway(P, b) { const s = S(PI * b); P.hips[2] = s * 0.18; P.spine[2] = -s * 0.22; P.side = s * 0.06; P.thL[2] = 0.1; P.thR[2] = -0.1; },
  jack(P, b) { const k = ab(S(PI * b)); P.thL[2] = 0.45 * k; P.thR[2] = -0.45 * k; P.lift = 0.15 * k; },
  squat(P, b) { const k = (1 - C(2 * PI * b * 0.5)) * 0.5; P.lift = -0.4 * k; P.thL[0] = P.thR[0] = -1.1 * k; P.shL[0] = P.shR[0] = 1.8 * k; P.thL[2] = 0.3 * k; P.thR[2] = -0.3 * k; },
  twist(P, b) { const s = S(PI * b * 2); P.hips[1] = s * 0.5; P.spine[1] = -s * 0.4; P.lift = -0.12 - ab(s) * 0.05; P.thL[0] = P.thR[0] = -0.4; P.shL[0] = P.shR[0] = 0.8; },
  heel(P, b) { const s = S(PI * b); P.thL[0] = s > 0 ? 0.3 * s : 0; P.shL[0] = s > 0 ? 0 : 0.1; P.thR[0] = s < 0 ? -0.3 * s : 0; P.lift = -0.03; P.hips[1] = s * 0.15; },
  still(P) { P.thL[2] = 0.05; P.thR[2] = -0.05; },
};
// ---------- arm moves ----------
const ARMS = {
  pump(P, b) { const s = S(PI * b); P.uaL[2] = 2.6 + s * 0.3; P.faL[2] = 0.2; P.uaR[2] = -1.0 - Math.max(0, s) * 1.6; P.faR[0] = -1.2; },
  wave(P, b) { P.uaR[2] = -2.4; P.faR[2] = S(PI * b * 2) * 0.6; P.uaL[2] = 0.15; },
  clap(P, b) { const k = ab(S(PI * b)); P.uaL[0] = -1.2; P.uaR[0] = -1.2; P.uaL[1] = 0.2 + k * 0.6; P.uaR[1] = -0.2 - k * 0.6; P.faL[0] = -0.6; P.faR[0] = -0.6; },
  windmill(P, b) { const a = PI * b; P.uaL[0] = -a; P.uaR[0] = -a - PI; P.faL[0] = 0; P.faR[0] = 0; },
  robot(P, b) { const q = Math.floor(b * 2) % 4; const L = [[-1.57, 0], [-1.57, -1.57], [0, -1.57], [-0.8, -0.8]][q]; P.uaL[0] = L[0]; P.faL[0] = L[1]; P.uaR[0] = L[1]; P.faR[0] = L[0]; P.head[1] = [0.4, 0, -0.4, 0][q]; },
  point(P, b) { const s = S(PI * b); if (s > 0) { P.uaR[2] = -2.6; P.uaR[0] = -0.4; P.uaL[2] = 0.3; P.faL[0] = -1.4; } else { P.uaR[2] = -0.5; P.uaR[0] = 0.3; P.uaR[1] = 0; P.uaL[2] = 0.2; P.faL[0] = -1.4; } P.hips[2] = s * 0.1; },
  flex(P, b) { const k = 0.8 + ab(S(PI * b)) * 0.2; P.uaL[2] = 1.5; P.faL[0] = -1.9 * k; P.uaR[2] = -1.5; P.faR[0] = -1.9 * k; P.uaL[1] = -0.3; P.uaR[1] = 0.3; },
  swim(P, b) { const a = PI * b; P.uaL[0] = -1.2 + S(a) * 0.9; P.uaR[0] = -1.2 - S(a) * 0.9; P.uaL[2] = 0.6; P.uaR[2] = -0.6; P.faL[0] = -0.4; P.faR[0] = -0.4; },
  roof(P, b) { const k = ab(S(PI * b)); P.uaL[2] = 1.8 + k * 0.8; P.uaR[2] = -1.8 - k * 0.8; P.faL[0] = -1.2; P.faR[0] = -1.2; P.head[0] = -0.2 * k; },
  hips(P, b) { P.uaL[2] = 0.7; P.uaR[2] = -0.7; P.faL[0] = -1.6; P.faR[0] = -1.6; P.uaL[1] = 0.6; P.uaR[1] = -0.6; P.head[2] = S(PI * b) * 0.15; },
  roll(P, b) { const a = PI * b * 2; P.uaL[0] = -1.3; P.uaR[0] = -1.3; P.faL[0] = -1.6 + S(a) * 0.4; P.faR[0] = -1.6 - S(a) * 0.4; P.uaL[1] = 0.6 + C(a) * 0.2; P.uaR[1] = -0.6 + C(a) * 0.2; },
  sprinkle(P, b) { const s = tri(b * 0.5); P.uaL[0] = -1.5; P.uaL[1] = s * 0.8; P.faL[0] = -0.2; P.uaR[2] = -0.6; P.faR[0] = -2.0; P.spine[1] = s * 0.3; },
  shake(P, b) { const s = S(PI * b * 4); P.uaL[2] = 2.3 + s * 0.2; P.uaR[2] = -2.3 - s * 0.2; P.faL[2] = s * 0.3; P.faR[2] = s * 0.3; },
  disco(P, b) { const s = S(PI * b); P.uaR[2] = s > 0 ? -2.6 : -0.3; P.uaR[0] = s > 0 ? 0 : -0.6; P.uaL[2] = s > 0 ? 0.2 : 0.3; P.uaL[0] = s > 0 ? 0 : 0.2; P.hips[1] = s * 0.25; },
};
const MODS = {
  none() { },
  spin(P, b, t) { P.spin = t * 4; },
  headbob(P, b) { P.head[0] = ab(S(PI * b)) * 0.35 - 0.1; },
  lean(P, b) { P.spine[0] = 0.25 + S(PI * b * 0.5) * 0.1; },
  hop(P, b) { P.lift += ab(S(PI * b)) * 0.18; },
};

// ---------- handcrafted signature emotes ----------
const HAND = [
  { id: 'loser_sign', name: 'Loser Sign', rarity: 'uncommon', bpm: 120, desc: 'Starter',
    fn(P, b) { // L on forehead + side-to-side hop
      P.uaR[0] = -2.3; P.uaR[1] = 0.6; P.faR[0] = -2.0; P.faR[2] = 0.4; P.head[0] = -0.1;
      const s = S(PI * b); P.side = s * 0.15; P.lift = ab(s) * 0.12; P.thL[2] = 0.15 + Math.max(0, s) * 0.5; P.thR[2] = -0.15 + Math.min(0, s) * 0.5;
      P.uaL[2] = 0.5 + ab(s) * 0.3; P.spine[2] = -s * 0.1;
    } },
  { id: 'buddy_bounce', name: 'Buddy Bounce', rarity: 'rare', bpm: 128, desc: 'Starter',
    fn(P, b) { // arm swing two-step with a shoulder pop on every 4th beat
      const s = S(PI * b), bar = Math.floor(b) % 4;
      P.uaL[0] = s * 1.0 - 0.2; P.uaR[0] = -s * 1.0 - 0.2; P.faL[0] = -0.9; P.faR[0] = -0.9;
      P.side = s * 0.1; P.hips[1] = s * 0.25; P.lift = -ab(C(PI * b)) * 0.07;
      P.thL[0] = -Math.max(0, s) * 0.5; P.thR[0] = -Math.max(0, -s) * 0.5; P.shL[0] = Math.max(0, s) * 0.7; P.shR[0] = Math.max(0, -s) * 0.7;
      if (bar === 3) { P.uaL[2] = 1.2; P.uaR[2] = -1.2; P.chest[1] = s * 0.4; }
      P.head[2] = s * 0.12;
    } },
  { id: 'hornpipe', name: 'Hornpipe Jig', rarity: 'epic', bpm: 140, desc: 'A sailor\'s classic',
    fn(P, b) { P.uaL[0] = -0.2; P.uaL[2] = 1.4; P.faL[0] = -1.9; P.uaR[0] = -0.2; P.uaR[2] = -1.4; P.faR[0] = -1.9; LEGS.kick(P, b); MODS.hop(P, b); } },
  { id: 'spyglass', name: 'Spyglass', rarity: 'rare', bpm: 70, desc: 'Land ho!',
    fn(P, b) { P.uaR[0] = -1.6; P.faR[0] = -1.4; P.uaR[1] = 0.5; P.uaL[0] = -1.5; P.faL[0] = -1.2; P.uaL[1] = -0.2; P.head[1] = S(PI * b * 0.5) * 0.6; P.spine[1] = P.head[1] * 0.5; P.thL[0] = -0.4; P.shL[0] = 0.4; } },
  { id: 'treasure_dig', name: 'Treasure Dig', rarity: 'epic', bpm: 90,
    fn(P, b) { const k = (S(PI * b) + 1) / 2; P.spine[0] = 0.5 + k * 0.4; P.uaL[0] = -0.5 - k * 1.5; P.uaR[0] = -0.5 - k * 1.5; P.faL[0] = -0.4; P.faR[0] = -0.4; P.lift = -0.15; P.thL[0] = P.thR[0] = -0.6; P.shL[0] = P.shR[0] = 0.9; } },
  { id: 'plank_walk', name: 'Plank Walk', rarity: 'rare', bpm: 80,
    fn(P, b) { LEGS.march(P, b * 0.5); P.uaL[2] = 1.5 + S(PI * b) * 0.3; P.uaR[2] = -1.5 + S(PI * b) * 0.3; P.spine[2] = S(PI * b) * 0.15; } },
  { id: 'victory_flex', name: 'Victory Flex', rarity: 'uncommon', bpm: 100,
    fn(P, b) { ARMS.flex(P, b); LEGS.bounce(P, b, 0.5); P.chest[0] = -0.15; } },
  { id: 'shrug', name: 'Whatever', rarity: 'common', bpm: 90, oneShot: 2.0,
    fn(P, b, t) { const k = S(Math.min(1, t / 1.5) * PI); P.uaL[2] = 0.4; P.uaR[2] = -0.4; P.faL[0] = -1.4 * k; P.faR[0] = -1.4 * k; P.faL[1] = -0.9 * k; P.faR[1] = 0.9 * k; P.lift = 0.04 * k; P.head[2] = 0.2 * k; } },
  { id: 'laugh', name: 'Belly Laugh', rarity: 'common', bpm: 160,
    fn(P, b) { P.spine[0] = -0.2 + ab(S(PI * b)) * 0.15; P.uaL[0] = -0.6; P.uaR[0] = -0.6; P.faL[0] = -1.2; P.faR[0] = -1.2; P.head[0] = -0.3 + ab(S(PI * b)) * 0.1; } },
  { id: 'facepalm', name: 'Oh No', rarity: 'common', bpm: 60, oneShot: 2.2,
    fn(P, b, t) { const k = Math.min(1, t * 2); P.uaR[0] = -2.0 * k; P.faR[0] = -2.2 * k; P.head[0] = 0.4 * k; P.spine[0] = 0.15 * k; } },
  { id: 'hello', name: 'Ahoy There', rarity: 'common', bpm: 100, fn(P, b) { ARMS.wave(P, b); P.head[2] = 0.1; } },
  { id: 'salute', name: 'Aye Aye', rarity: 'common', bpm: 60, oneShot: 2.0, fn(P, b, t) { const k = Math.min(1, t * 3); P.uaR[2] = -1.4 * k; P.uaR[0] = -0.4 * k; P.faR[0] = -2.2 * k; P.chest[0] = -0.1; } },
  { id: 'robot', name: 'Clockwork', rarity: 'rare', bpm: 110, fn(P, b) { ARMS.robot(P, b); LEGS.still(P); P.lift = Math.floor(b * 2) % 2 ? -0.03 : 0; } },
  { id: 'spin_win', name: 'Spin to Win', rarity: 'epic', bpm: 130, fn(P, b, t) { ARMS.roof(P, b); P.spin = t * 6; LEGS.bounce(P, b, 0.6); } },
  { id: 'cannonball', name: 'Cannonball', rarity: 'legendary', bpm: 120, fn(P, b) { const ph = (b * 0.5) % 1; const k = S(ph * PI); P.lift = k * 0.9; P.thL[0] = P.thR[0] = -1.6 * k; P.shL[0] = P.shR[0] = 2.2 * k; P.uaL[0] = P.uaR[0] = -1.2 * k; P.faL[0] = P.faR[0] = -1.8 * k; P.spin = ph * PI * 2; } },
  { id: 'sea_shanty', name: 'Sea Shanty', rarity: 'legendary', bpm: 110, fn(P, b) { P.uaL[2] = 1.3; P.faL[0] = -1.8; P.uaR[2] = -2.5 + S(PI * b) * 0.3; LEGS.sway(P, b); MODS.headbob(P, b); } },
];

const LEG_KEYS = Object.keys(LEGS), ARM_KEYS = Object.keys(ARMS), MOD_KEYS = Object.keys(MODS);
const ADJ = ['Funky', 'Breezy', 'Cosmic', 'Salty', 'Turbo', 'Groovy', 'Smooth', 'Jolly', 'Wobbly', 'Electric', 'Tidal', 'Lucky',
  'Mega', 'Sneaky', 'Bouncy', 'Golden', 'Rapid', 'Retro', 'Wild', 'Sunny', 'Stormy', 'Hyper', 'Lazy', 'Royal', 'Neon'];
const NOUN = ['Shuffle', 'Stomp', 'Groove', 'Bop', 'Jig', 'Shimmy', 'Strut', 'Wiggle', 'Twist', 'Hop', 'Sway', 'Step',
  'Boogie', 'Swing', 'Rumba', 'Wobble', 'Stride', 'Glide', 'Slide', 'Jam', 'Pop', 'Rock', 'Roll', 'Skip', 'Tap'];
const RAR = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

function genEmotes() {
  const list = HAND.map(e => ({ ...e }));
  const r = mulberry32(4242);
  const used = new Set(list.map(e => e.name));
  let n = 0;
  while (list.length < 116 && n < 5000) {
    n++;
    const leg = LEG_KEYS[Math.floor(r() * LEG_KEYS.length)], arm = ARM_KEYS[Math.floor(r() * ARM_KEYS.length)], mod = MOD_KEYS[Math.floor(r() * MOD_KEYS.length)];
    const key = leg + arm + mod; if (used.has(key)) continue;
    const name = ADJ[Math.floor(r() * ADJ.length)] + ' ' + NOUN[Math.floor(r() * NOUN.length)];
    if (used.has(name)) continue;
    used.add(key); used.add(name);
    const bpm = [90, 100, 110, 120, 128, 135, 145][Math.floor(r() * 7)];
    const mirror = r() < 0.5;
    const rarity = RAR[Math.min(4, Math.floor(r() * 3) + (mod !== 'none' ? 1 : 0) + (r() < 0.15 ? 1 : 0))];
    list.push({ id: 'e_' + key, name, rarity, bpm, mirror,
      fn(P, b, t) { LEGS[leg](P, b); ARMS[arm](P, b); MODS[mod](P, b, t); } });
  }
  return list;
}

export const EMOTES = genEmotes();
export const emoteById = (id) => EMOTES.find(e => e.id === id) || EMOTES[0];

const MIRROR_PAIRS = [['uaL', 'uaR'], ['faL', 'faR'], ['thL', 'thR'], ['shL', 'shR']];
export const EmoteSystem = {
  apply(id, t, P) {
    const e = typeof id === 'string' ? emoteById(id) : id;
    const b = t * e.bpm / 60;
    e.fn(P, b, t);
    if (e.mirror) {
      for (const [l, r] of MIRROR_PAIRS) { const a = P[l], c = P[r]; for (let i = 0; i < 3; i++) { const tmp = a[i]; a[i] = c[i]; c[i] = tmp; } a[1] = -a[1]; a[2] = -a[2]; c[1] = -c[1]; c[2] = -c[2]; }
      for (const k of ['hips', 'spine', 'chest', 'head']) { P[k][1] = -P[k][1]; P[k][2] = -P[k][2]; }
      P.side = -P.side; P.spin = -P.spin;
    }
  },
};
