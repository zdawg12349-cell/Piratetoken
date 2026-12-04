# Plunder Royale

An original browser battle royale (zero build, solo, 50 bots), tuned to run smoothly on Chromebooks.

**Play:** open `index.html` (top of the repo) in Chrome. It is the whole game built from the `src` folders into one file, so it works offline and straight from a downloaded zip.

## Features
- 1.4 km island with 10 named locations: pirate cove with a beached ship, town, castle, cabins, industrial yard, stilt huts, mansion, docks, outpost, cliffs
- 50 AI bots that drop, loot chests, rotate with the storm and fight each other and you
- Weapons in 5 rarities: assault rifle, SMG, pump and tactical shotguns, sniper, pistol, rocket launcher, cutlass. Heals: bandages, med kit, small and big shield potions, Golden Grog
- Shrinking storm (7 phases), airship drop with skydive and glider, fall damage, swimming
- 150 original outfits (you start with 1 random one), 116 emotes (you start with **Loser Sign** and **Buddy Bounce**), emote wheel (B)
- Item Shop that rotates every 20 minutes, Doubloons earned from matches
- **Pirate Token**: every chest has a 1 in 13,750 chance. Finding it plays the Pirate Shop Access reveal and makes the whole Item Shop free (every rotation)
- **Cheat menu (M)**: ESP (boxes, names, health, snap lines, chest ESP), Aimbot (FOV, smoothing, head or body, hold RMB or always on), **PT Odds** (pick N chests; after N, the next chest has the token)

## Performance
- Static world is merged into chunked meshes (about 30 draw calls); characters are 1 skinned mesh each
- Dynamic resolution (Auto) keeps the frame rate at 30+; Low, Medium and High presets are available
- Game logic costs about 1 ms per frame (measured headless)

## Build
```
npm install
node tools/build.mjs   # -> dist/index.html
```
