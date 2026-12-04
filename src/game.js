// One battle-royale match: world, 50 bots + player, storm, airship drop, HUD, cheats, token reveal.
import * as THREE from 'three';
import { World, POIS } from './world/map.js';
import { MAP_HALF } from './world/terrain.js';
import { GeoBuilder, MAT } from './geo.js';
import { Loot } from './systems/loot.js';
import { FX } from './systems/fx.js';
import { Storm } from './systems/storm.js';
import { Combat } from './systems/combat.js';
import { Player } from './entities/player.js';
import { Bot, botName } from './entities/bot.js';
import { SKINS, skinById } from './entities/skins.js';
import { EmoteSystem, emoteById } from './entities/emotes.js';
import { HUD } from './ui/hud.js';
import { CheatMenu } from './ui/cheats.js';
import { TokenReveal } from './ui/reveal.js';
import { Profile, TOKEN_ODDS } from './profile.js';
import { Audio } from './audio.js';
import { Input } from './input.js';

export const BOT_COUNT = 50;
const SKY = 0x9fd6ff;

class Airship {
  constructor(scene) {
    const a = Math.random() * Math.PI * 2, off = (Math.random() - 0.5) * 300;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz * off, pz = dx * off;
    this.from = new THREE.Vector3(px - dx * 820, 230, pz - dz * 820);
    this.to = new THREE.Vector3(px + dx * 820, 230, pz + dz * 820);
    this.pos = this.from.clone(); this.t = 0; this.dur = 52; this.active = true; this.canJump = false; this.forceDrop = false;
    // original airship: striped balloon + wooden gondola + fins + propeller
    const g = new GeoBuilder();
    g.sphere(0xf2f2f2, 0, 6, 0, 5.5, 5, 13, 2);
    for (let i = -2; i <= 2; i++) g.box(0xe04a3a, 0, 6, i * 4.5, 11.2, 10.2, 1.4);
    g.box(0x7a5230, 0, -0.5, 0, 4, 2.2, 9); g.box(0x5a3a1f, 0, -1.7, 0, 4.4, 0.4, 9.6);
    for (const s of [-1, 1]) { g.box(0x333333, s * 1.6, 2.2, 3, 0.15, 4.5, 0.15); g.box(0x333333, s * 1.6, 2.2, -3, 0.15, 4.5, 0.15); }
    g.box(0xe04a3a, 0, 6, -13, 0.4, 6, 4); g.box(0xe04a3a, 0, 6, -13, 8, 0.4, 4);
    g.box(0xffd23f, 0, 11.3, 0, 1.2, 0.6, 18);
    g.box(0x222222, 0, -0.5, -5.5, 0.3, 3, 0.3);
    this.mesh = new THREE.Mesh(g.build(), MAT.vc);
    this.mesh.lookAt(dx, 0, dz);
    this.prop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 0.2), new THREE.MeshLambertMaterial({ color: 0x333333 }));
    this.prop.position.set(0, -0.5, -5.7); this.mesh.add(this.prop);
    scene.add(this.mesh);
  }
  update(dt) {
    if (!this.active) return;
    this.t += dt; const k = this.t / this.dur;
    this.pos.lerpVectors(this.from, this.to, k);
    this.mesh.position.copy(this.pos); this.prop.rotation.z += dt * 25;
    this.canJump = Math.hypot(this.pos.x, this.pos.z) < 640 || k > 0.25;
    this.forceDrop = k > 0.82;
    if (k >= 1) { this.active = false; this.mesh.visible = false; }
  }
}

export class Game {
  constructor(renderer, app) {
    this.renderer = renderer; this.app = app;
    this.profile = Profile.data; this.settings = this.profile.settings; this.cheats = this.profile.cheats;
    this.emotes = EmoteSystem;
    this.time = 0; this.running = true; this.paused = false; this.over = false; this.renderScale = app.renderScale;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(SKY);
    this.applyQuality();
    this.camera = new THREE.PerspectiveCamera(80, innerWidth / innerHeight, 0.1, this.fogFar + 60);
    scene.add(new THREE.HemisphereLight(0xdff0ff, 0x6a7a4a, 1.25));
    const sun = new THREE.DirectionalLight(0xfff0d6, 1.9); sun.position.set(0.5, 1, 0.35); scene.add(sun);
    this.revealLight = new THREE.PointLight(0xffc040, 0, 16, 1.6); scene.add(this.revealLight);
    this.buildSky();
    this.world = new World(scene);
    this.fx = new FX(scene); this.fx.setScale(innerHeight * app.renderScale);
    this.loot = new Loot(this);
    this.storm = new Storm(scene, this.world.terrain);
    this.storm.onShrink = () => { this.hud.big('STORM IS SHRINKING', 2.5, 'storm'); };
    this.combat = new Combat(this);
    this.bus = new Airship(scene);
    // actors
    this.actors = [];
    this.player = new Player(this, skinById(this.profile.skin), this.profile.name);
    this.actors.push(this.player);
    for (let i = 0; i < BOT_COUNT; i++) {
      const skin = SKINS[Math.floor(Math.random() * SKINS.length)];
      this.actors.push(new Bot(this, skin, botName(i + Math.floor(Math.random() * 500))));
    }
    this.hud = new HUD(this);
    this.cheatMenu = new CheatMenu(this);
    this.reveal = new TokenReveal(this);
    this.shakeT = 0; this.losI = 0;
    this.hud.big('BOARD THE AIRSHIP<br><small>Press SPACE to jump · find chests · last one standing wins</small>', 4);
    this.chestsOpened = 0;
  }
  applyQuality() {
    const q = this.settings.quality;
    this.fogFar = q === 'low' ? 260 : q === 'medium' ? 360 : q === 'high' ? 500 : 400;
    this.scene.fog = new THREE.Fog(SKY, this.fogFar * 0.35, this.fogFar);
    if (this.camera) { this.camera.far = this.fogFar + 60; this.camera.updateProjectionMatrix(); }
  }
  buildSky() {
    // clouds merged into one mesh (fog disabled so they read in the distance)
    const g = new GeoBuilder();
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = 200 + Math.random() * 900, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 170 + Math.random() * 80;
      for (let k = 0; k < 4; k++) g.sphere(0xffffff, x + (Math.random() - 0.5) * 40, y + Math.random() * 8, z + (Math.random() - 0.5) * 25, 18 + Math.random() * 14, 8 + Math.random() * 5, 14 + Math.random() * 8, 1);
    }
    const m = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9 }));
    this.scene.add(m);
  }
  aliveCount() { let n = 0; for (const a of this.actors) if (a.alive) n++; return n; }
  saveCheats() { Profile.save(); }
  shake(a) { this.shakeT = Math.max(this.shakeT, a); }
  playerEmote(id) {
    const p = this.player; if (p.phase !== 'ground' || !p.alive) return;
    p.startEmote(id); const e = emoteById(id); Audio.startEmoteMusic(e.bpm, id.length * 3 + e.name.length);
    this.hud.toast(e.name, 1.5);
  }
  // ---------- chest + Pirate Token logic ----------
  // decided once per chest, the moment the player starts searching it
  rollToken(chest) {
    if (chest.tokenRoll !== undefined) return chest.tokenRoll;
    const c = this.cheats;
    let token = false;
    if (this.reveal.active) token = false;
    else if (c.ptOdds) {
      if (c.ptOpened >= c.ptCount) { token = true; c.ptOpened = 0; }
      else c.ptOpened++;
    } else token = Math.random() < 1 / TOKEN_ODDS;
    chest.tokenRoll = token;
    this.cheatMenu.refresh();
    return token;
  }
  openChestByPlayer(chest) {
    const token = this.rollToken(chest);
    this.profile.stats.chests++;
    if (token && !this.reveal.active) this.reveal.start(chest);
    else this.loot.openChest(chest, true);
    this.cheatMenu.refresh(); Profile.save();
  }
  onTokenFound() { Profile.unlockPirateAccess(); this.hud.feed(`<b style="color:#ffd34a">${this.player.name}</b> found <b style="color:#ffd34a">PIRATE SHOP ACCESS</b>`); }
  onElimination(victim, killer) {
    const w = killer && killer.held && killer.held.kind === 'weapon' ? killer.held.def.short : killer ? 'CUTLASS' : 'STORM';
    const kn = killer && killer !== victim ? killer.name : null;
    this.hud.feed(kn ? `<b class="${killer.isPlayer ? 'me' : ''}">${kn}</b> <i>[${w}]</i> <b class="${victim.isPlayer ? 'me' : ''}">${victim.name}</b>` : `<b class="${victim.isPlayer ? 'me' : ''}">${victim.name}</b> <i>was lost to the ${killer ? 'fall' : 'storm'}</i>`);
    if (killer && killer.isPlayer && victim !== killer) { Audio.elim(); this.hud.big(`ELIMINATED <span class="hl">${victim.name}</span>`, 1.8, 'elim'); }
    if (victim.isPlayer) {
      this.endMatch(false, victim.placement, killer);
    } else if (this.aliveCount() === 1 && this.player.alive) this.endMatch(true, 1, null);
  }
  endMatch(win, place, killer) {
    if (this.over) return; this.over = true;
    const p = this.player, st = this.profile.stats;
    st.matches++; st.kills += p.kills; if (win) st.wins++;
    const coins = 50 + p.kills * 25 + (win ? 300 : Math.max(0, 52 - place) * 4);
    this.profile.coins += coins; Profile.save();
    Audio.stopEmoteMusic();
    setTimeout(() => {
      if (win) { this.hud.big('#1 <span class="hl">PLUNDER KING!</span>', 6, 'win'); p.startEmote('victory_flex'); }
      else this.hud.big(`ELIMINATED — #${place}`, 4, 'dead');
    }, win ? 200 : 600);
    setTimeout(() => this.app.showResults({ win, place: win ? 1 : place, kills: p.kills, coins, killer: killer ? killer.name : null }), win ? 6000 : 3500);
  }
  update(dt) {
    if (!this.running) return;
    if (Input.hit('KeyM')) this.cheatMenu.toggle();
    if (Input.hit('Escape') && !this.cheatMenu.open && !this.hud.wheelOpen) this.app.togglePause();
    if (this.paused) { this.render(); return; }
    this.time += dt;
    this.bus.update(dt);
    if (!this.bus.active && this.player.phase === 'bus') { this.player.phase = 'dive'; this.player.vel.set(0, -10, 0); }
    this.storm.update(dt);
    this.player.update(dt);
    // bots with distance LOD
    const pp = this.player.pos;
    for (let i = 1; i < this.actors.length; i++) {
      const a = this.actors[i];
      const far = a.pos.distanceToSquared(pp) > 250 * 250;
      a.update(dt, far);
    }
    this.combat.update(dt);
    this.loot.update(dt, this.camera.position);
    this.fx.update(dt);
    // line-of-sight cache for ESP colouring / aimbot (a few actors per frame)
    for (let k = 0; k < 4; k++) {
      this.losI = (this.losI + 1) % this.actors.length; const a = this.actors[this.losI];
      if (a === this.player || !a.alive) continue;
      const c = this.camera.position;
      a._losP = this.world.col.lineOfSight(c.x, c.y, c.z, a.pos.x, a.pos.y + 1.5, a.pos.z);
      a._los = a._losP;
    }
    // models
    const camPos = this.camera.position;
    for (const a of this.actors) {
      if (!a.alive && a.deadT > 2.5) { if (a.model.group.visible) a.model.group.visible = false; continue; }
      if (a === this.player) { a.updateModel(dt, a.model.group.visible); continue; }
      const d2 = a.pos.distanceToSquared(camPos);
      a.updateModel(dt, d2 < this.fogFar * this.fogFar && a.phase !== 'bus');
    }
    this.reveal.update(dt);
    this.render();
    this.hud.update(dt, this.app.fps);
  }
  render() {
    if (this.shakeT > 0) {
      this.shakeT -= 1 / 60; const s = this.shakeT * 0.25;
      this.camera.position.x += (Math.random() - 0.5) * s; this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.renderer.render(this.scene, this.camera);
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.hud.resize(); if (this.reveal.active) this.reveal.resize();
    this.fx.setScale(innerHeight * this.app.renderScale);
  }
  dispose() {
    this.running = false; Audio.stopEmoteMusic();
    this.hud.destroy(); this.cheatMenu.root.remove(); this.reveal.root.remove();
    this.scene.traverse(o => { if (o.geometry && !o.isSkinnedMesh) o.geometry.dispose(); });
  }
}
