// Lobby: 3D character stage, Locker (150 outfits + emotes / wheel), Item Shop (20-min rotation), Settings, Results.
import * as THREE from 'three';
import { CharacterModel } from '../entities/character.js';
import { SKINS, skinById, RARITY } from '../entities/skins.js';
import { EMOTES, emoteById, EmoteSystem } from '../entities/emotes.js';
import { GeoBuilder, MAT } from '../geo.js';
import { Profile, currentShop, TOKEN_ODDS } from '../profile.js';
import { fmtTime } from '../util.js';
import { Audio } from '../audio.js';
import { drawMedallion } from './reveal.js';

const RC = (r) => RARITY[r]?.color || '#999';

export class Lobby {
  constructor(app) {
    this.app = app;
    // ---------- 3D stage ----------
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2a4a);
    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x2a2040, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fd0ff, 1.4); rim.position.set(-3, 2, -3); scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
    this.camera.position.set(0, 1.25, 7.6); this.camera.lookAt(0, 0.95, 0);
    const g = new GeoBuilder();
    g.cyl(0x2c3e66, 0, -0.15, 0, 1.6, 1.7, 0.3, 32); g.cyl(0xffc83d, 0, 0.005, 0, 1.62, 1.62, 0.02, 32); g.cyl(0x3a5088, 0, 0.02, 0, 1.45, 1.45, 0.02, 32);
    for (let i = 0; i < 60; i++) { const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 8; g.box(0x2a3d6a, Math.cos(a) * r * 1.4, Math.random() * 4 - 1, -5 - Math.abs(Math.sin(a)) * r, 0.6, 0.6 + Math.random() * 3, 0.6); }
    scene.add(new THREE.Mesh(g.build(), MAT.vc));
    this.model = new CharacterModel(skinById(Profile.data.skin));
    scene.add(this.model.group);
    this.anim = { speed: 0 }; this.emoteId = null; this.emoteT = 0; this.rot = 0.35;
    // ---------- DOM ----------
    const root = document.createElement('div'); root.id = 'lobby';
    root.innerHTML = `
      <div class="topbar">
        <div class="logo">PLUNDER<span>ROYALE</span></div>
        <nav><button data-tab="play" class="on">PLAY</button><button data-tab="locker">LOCKER</button><button data-tab="shop">ITEM SHOP</button><button data-tab="settings">SETTINGS</button></nav>
        <div class="wallet"><span class="pa" id="paBadge"></span><span class="coin">🪙 <b id="coins">0</b></span></div>
      </div>
      <div class="tab play on" data-pane="play">
        <div class="playside">
          <div class="skinname" id="skinName"></div>
          <div class="playbox">
            <div class="mode">SOLO · ZERO BUILD · 50 BOTS</div>
            <div class="diffpick" id="diffPick"><button data-d="easy">EASY</button><button data-d="normal">NORMAL</button><button data-d="hard">HARD</button></div>
            <button class="playbtn" id="playBtn">PLAY</button>
            <div class="odds">Pirate Token drop chance: <b>1 in ${TOKEN_ODDS.toLocaleString()}</b> per chest · press <b>M</b> in-game for the cheat menu</div>
          </div>
          <div class="statsbox" id="statsBox"></div>
        </div>
        <div class="controls"><b>Controls</b> WASD move · Mouse aim · LMB shoot · RMB aim · SHIFT sprint · CTRL crouch · SPACE jump/glide · E search/pick up · R reload · 1-6 slots · G drop · B emote wheel · TAB map · M cheats · ESC pause</div>
      </div>
      <div class="tab locker" data-pane="locker">
        <div class="subnav"><button data-sub="skins" class="on">OUTFITS</button><button data-sub="emotes">EMOTES</button></div>
        <div class="lpane skins on" data-lp="skins"><div class="lhead" id="skinCount"></div><div class="grid" id="skinGrid"></div></div>
        <div class="lpane emotes" data-lp="emotes">
          <div class="lhead">Emote wheel — click a slot, then click an emote to put it there. Click an emote to preview it.</div>
          <div class="wheelslots" id="wheelSlots"></div>
          <div class="grid em" id="emoteGrid"></div>
        </div>
      </div>
      <div class="tab shop" data-pane="shop">
        <div class="shophead"><h2>ITEM SHOP</h2><div class="reset">New items in <b id="shopTimer">--:--</b></div></div>
        <div class="pabanner" id="paBanner"></div>
        <div id="shopBody"></div>
      </div>
      <div class="tab settings" data-pane="settings">
        <div class="setbox">
          <label>Bot difficulty <select id="setDiff"><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select></label>
          <label>Graphics quality <select id="setQ"><option value="auto">Auto (dynamic resolution, targets 30+ FPS)</option><option value="low">Low (Chromebook)</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <label>Field of view <input type="range" id="setFov" min="65" max="100"> <i id="setFovV"></i></label>
          <label>Mouse sensitivity <input type="range" id="setSens" min="0.2" max="3" step="0.05"> <i id="setSensV"></i></label>
          <label>Volume <input type="range" id="setVol" min="0" max="1" step="0.05"></label>
          <label><input type="checkbox" id="setFps"> Show FPS counter</label>
          <button class="danger" id="resetBtn">Reset profile (new random starter skin)</button>
        </div>
      </div>
      <div class="results" id="results"></div>`;
    document.getElementById('ui').appendChild(root);
    this.root = root;
    root.querySelectorAll('nav button').forEach(b => b.onclick = () => { Audio.init(); Audio.click(); this.tab(b.dataset.tab); });
    root.querySelectorAll('.subnav button').forEach(b => b.onclick = () => { root.querySelectorAll('.subnav button').forEach(x => x.classList.toggle('on', x === b)); root.querySelectorAll('.lpane').forEach(p => p.classList.toggle('on', p.dataset.lp === b.dataset.sub)); });
    root.querySelectorAll('#diffPick button').forEach(b => b.onclick = () => { Profile.data.settings.botDiff = b.dataset.d; Profile.save(); this.refresh(); Audio.init(); Audio.click(); });
    root.querySelector('#playBtn').onclick = () => { Audio.init(); app.startMatch(); };
    this.thumbs = new Map(); this.thumbQueue = [];
    this.selWheel = 0;
    this.initSettings();
    this.refresh();
    this.medalURL = drawMedallion(96).toDataURL();
  }
  show() { this.root.style.display = 'block'; this.visible = true; this.refresh(); this.setSkin(Profile.data.skin); }
  hide() { this.root.style.display = 'none'; this.visible = false; }
  tab(name) {
    this.root.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    this.root.querySelectorAll('.tab').forEach(p => p.classList.toggle('on', p.dataset.pane === name));
    this.cur = name;
    this.root.classList.toggle('wide', name === 'locker' || name === 'shop');
    if (name === 'locker') this.buildLocker();
    if (name === 'shop') this.buildShop();
  }
  setSkin(id) { this.model.setSkin(skinById(id)); }
  preview(id) { this.emoteId = id; this.emoteT = 0; const e = emoteById(id); Audio.init(); Audio.startEmoteMusic(e.bpm, id.length * 3 + e.name.length); clearTimeout(this._pv); this._pv = setTimeout(() => { this.emoteId = null; Audio.stopEmoteMusic(); }, 6000); }
  refresh() {
    const d = Profile.data, s = skinById(d.skin);
    this.root.querySelector('#coins').textContent = d.pirateAccess ? '∞ (Pirate Access)' : d.coins.toLocaleString();
    this.root.querySelector('#paBadge').innerHTML = d.pirateAccess ? `<img src="${this.medalURL || ''}"> PIRATE SHOP ACCESS` : '';
    this.root.querySelector('#skinName').innerHTML = `<small style="color:${RC(s.rarity)}">${RARITY[s.rarity].name.toUpperCase()} OUTFIT</small>${s.name}`;
    this.root.querySelectorAll('#diffPick button').forEach(b => b.classList.toggle('on', b.dataset.d === (d.settings.botDiff || 'normal')));
    const sd = this.root.querySelector('#setDiff'); if (sd) sd.value = d.settings.botDiff || 'normal';
    const st = d.stats;
    this.root.querySelector('#statsBox').innerHTML = `<div><b>${st.wins}</b>wins</div><div><b>${st.kills}</b>elims</div><div><b>${st.matches}</b>matches</div><div><b>${st.chests}</b>chests</div><div><b>${st.tokens}</b>pirate tokens</div><div><b>${d.ownedSkins.length}</b>/150 outfits</div>`;
  }
  // ---------- locker ----------
  buildLocker() {
    const d = Profile.data;
    const grid = this.root.querySelector('#skinGrid');
    this.root.querySelector('#skinCount').textContent = `${d.ownedSkins.length} / ${SKINS.length} outfits owned — locked ones can be bought in the Item Shop when they rotate in`;
    grid.innerHTML = '';
    const order = [...SKINS].sort((a, b) => (Profile.ownsSkin(b.id) - Profile.ownsSkin(a.id)) || (a.idx - b.idx));
    for (const s of order) {
      const own = Profile.ownsSkin(s.id);
      const c = document.createElement('div'); c.className = 'card' + (own ? '' : ' locked') + (d.skin === s.id ? ' eq' : '');
      c.style.setProperty('--rc', RC(s.rarity));
      c.innerHTML = `<img data-skin="${s.id}" alt=""><span>${s.name}</span>${own ? '' : '<i>🔒</i>'}`;
      c.onclick = () => { this.setSkin(s.id); if (own) { d.skin = s.id; Profile.save(); this.buildLocker(); this.refresh(); Audio.click(); } };
      grid.appendChild(c);
      this.requestThumb(s.id, c.querySelector('img'));
    }
    this.buildEmoteLocker();
  }
  buildEmoteLocker() {
    const d = Profile.data;
    const ws = this.root.querySelector('#wheelSlots'); ws.innerHTML = '';
    d.wheel.forEach((id, i) => {
      const b = document.createElement('button'); b.className = 'wslot' + (i === this.selWheel ? ' on' : '');
      const e = id ? emoteById(id) : null;
      b.innerHTML = `<b>${i + 1}</b>${e ? `<span style="color:${RC(e.rarity)}">${e.name}</span>` : '<span class="empty">empty</span>'}`;
      b.onclick = () => { this.selWheel = i; this.buildEmoteLocker(); };
      b.oncontextmenu = (ev) => { ev.preventDefault(); d.wheel[i] = null; Profile.save(); this.buildEmoteLocker(); };
      ws.appendChild(b);
    });
    const grid = this.root.querySelector('#emoteGrid'); grid.innerHTML = '';
    const list = [...EMOTES].sort((a, b) => Profile.ownsEmote(b.id) - Profile.ownsEmote(a.id));
    for (const e of list) {
      const own = Profile.ownsEmote(e.id);
      const c = document.createElement('div'); c.className = 'card em' + (own ? '' : ' locked') + (d.wheel.includes(e.id) ? ' eq' : '');
      c.style.setProperty('--rc', RC(e.rarity));
      c.innerHTML = `<div class="eic">${emoteIcon(e)}</div><span>${e.name}</span>${own ? '' : '<i>🔒</i>'}`;
      c.onclick = () => { this.preview(e.id); if (own) { const prev = d.wheel.indexOf(e.id); if (prev >= 0) d.wheel[prev] = null; d.wheel[this.selWheel] = e.id; this.selWheel = (this.selWheel + 1) % 8; Profile.save(); this.buildEmoteLocker(); } };
      grid.appendChild(c);
    }
  }
  requestThumb(id, img) {
    if (this.thumbs.has(id)) { img.src = this.thumbs.get(id); return; }
    this.thumbQueue.push({ id, img });
  }
  processThumbs() {
    if (!this.thumbQueue.length) return;
    if (!this.thumbR) {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160;
      this.thumbR = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: true });
      this.thumbS = new THREE.Scene();
      this.thumbS.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.6));
      const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(1, 2, 3); this.thumbS.add(l);
      this.thumbC = new THREE.PerspectiveCamera(30, 128 / 160, 0.1, 20); this.thumbC.position.set(0.6, 1.25, 4.2); this.thumbC.lookAt(0, 1.0, 0);
      this.thumbM = new CharacterModel(SKINS[0]); this.thumbS.add(this.thumbM.group);
      this.thumbM.group.rotation.y = 0.35;
      this.thumbM.animate(1, { speed: 0 }, EmoteSystem);
    }
    for (let k = 0; k < 6 && this.thumbQueue.length; k++) {
      const { id, img } = this.thumbQueue.shift();
      if (this.thumbs.has(id)) { img.src = this.thumbs.get(id); continue; }
      this.thumbM.setSkin(skinById(id)); this.thumbM.animate(1, { speed: 0 }, EmoteSystem);
      this.thumbR.render(this.thumbS, this.thumbC);
      const url = this.thumbR.domElement.toDataURL('image/png');
      this.thumbs.set(id, url); img.src = url;
      for (const q of this.thumbQueue) if (q.id === id) q.img.src = url;
    }
  }
  // ---------- shop ----------
  buildShop() {
    const shop = currentShop(); this.shopRot = shop.rotation;
    const d = Profile.data, free = d.pirateAccess;
    const pb = this.root.querySelector('#paBanner');
    pb.innerHTML = free ? `<img src="${this.medalURL}"><div><b>PIRATE SHOP ACCESS ACTIVE</b><span>Everything in the shop is FREE — every rotation.</span></div><button id="claimAll">CLAIM ALL</button>`
      : `<img src="${this.medalURL}" class="dim"><div><b>FIND THE PIRATE TOKEN</b><span>1 in ${TOKEN_ODDS.toLocaleString()} chests hides it. Find it and the WHOLE shop is yours for free.</span></div>`;
    pb.classList.toggle('on', free);
    if (free) pb.querySelector('#claimAll').onclick = () => { const n = Profile.claimShop(); Audio.pickup(); this.buildShop(); this.refresh(); this.app.toast(n ? `Claimed ${n} item(s)!` : 'You already own everything in this rotation'); };
    const body = this.root.querySelector('#shopBody'); body.innerHTML = '';
    for (const sec of ['Featured', 'Daily', 'Emotes']) {
      const h = document.createElement('h3'); h.textContent = sec.toUpperCase(); body.appendChild(h);
      const grid = document.createElement('div'); grid.className = 'grid shopgrid' + (sec === 'Featured' ? ' big' : '');
      for (const it of shop.items.filter(i => i.section === sec)) {
        const own = Profile.owns(it);
        const c = document.createElement('div'); c.className = 'card shop' + (own ? ' owned' : '');
        c.style.setProperty('--rc', RC(it.rarity));
        c.innerHTML = (it.type === 'skin' ? `<img data-skin="${it.id}">` : `<div class="eic">${emoteIcon(it.ref)}</div>`) +
          `<span>${it.name}</span><em>${it.type === 'skin' ? 'Outfit' : 'Emote'}</em><div class="price">${own ? 'OWNED' : free ? '<s>🪙 ' + it.price + '</s> FREE' : '🪙 ' + it.price}</div>`;
        c.onmouseenter = () => { if (it.type === 'skin') this.setSkin(it.id); else this.preview(it.id); };
        c.onmouseleave = () => { if (it.type === 'skin') this.setSkin(Profile.data.skin); };
        c.onclick = () => {
          const r = Profile.buy(it);
          if (r === 'ok' || r === 'free') { Audio.pickup(); this.app.toast(`${it.name} added to your locker!`); this.buildShop(); this.refresh(); }
          else if (r === 'poor') this.app.toast('Not enough Doubloons — win matches or find the Pirate Token!');
        };
        grid.appendChild(c);
        if (it.type === 'skin') this.requestThumb(it.id, c.querySelector('img'));
      }
      body.appendChild(grid);
    }
  }
  // ---------- settings ----------
  initSettings() {
    const s = Profile.data.settings, $ = (id) => this.root.querySelector('#' + id);
    $('setDiff').value = s.botDiff || 'normal'; $('setDiff').onchange = () => { s.botDiff = $('setDiff').value; Profile.save(); };
    $('setQ').value = s.quality; $('setFov').value = s.fov; $('setSens').value = s.sens; $('setVol').value = s.volume; $('setFps').checked = s.showFps;
    const upd = () => { $('setFovV').textContent = s.fov; $('setSensV').textContent = s.sens.toFixed(2); };
    $('setQ').onchange = () => { s.quality = $('setQ').value; Profile.save(); this.app.applyQuality(); };
    $('setFov').oninput = () => { s.fov = +$('setFov').value; upd(); Profile.save(); };
    $('setSens').oninput = () => { s.sens = +$('setSens').value; upd(); Profile.save(); this.app.applySens(); };
    $('setVol').oninput = () => { s.volume = +$('setVol').value; Audio.setVolume(s.volume); Profile.save(); };
    $('setFps').onchange = () => { s.showFps = $('setFps').checked; Profile.save(); };
    $('resetBtn').onclick = () => { const b = $('resetBtn'); if (b.dataset.armed) { Profile.reset(); location.reload(); } else { b.dataset.armed = '1'; b.textContent = 'Click again to confirm reset'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Reset profile (new random starter skin)'; }, 3000); } };
    upd();
  }
  showResults(r) {
    const el = this.root.querySelector('#results');
    el.innerHTML = `<div class="rbox ${r.win ? 'win' : ''}"><h1>${r.win ? '#1 PLUNDER KING!' : 'MATCH OVER'}</h1>
      <div class="place">#${r.place}<small> / 51</small></div>
      <div class="rstats"><div><b>${r.kills}</b>eliminations</div><div><b>+${r.coins}</b>doubloons</div></div>
      ${r.killer ? `<p>Eliminated by <b>${r.killer}</b></p>` : ''}
      <button class="playbtn" id="resBack">CONTINUE</button></div>`;
    el.style.display = 'flex';
    el.querySelector('#resBack').onclick = () => { el.style.display = 'none'; this.refresh(); };
  }
  resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }
  update(dt, renderer) {
    // shop timer + rotation refresh
    this.tick = (this.tick || 0) - dt;
    if (this.tick <= 0) {
      this.tick = 0.5;
      const shop = currentShop();
      const el = this.root.querySelector('#shopTimer'); if (el) el.textContent = fmtTime((shop.endsAt - Date.now()) / 1000);
      if (this.cur === 'shop' && this.shopRot !== shop.rotation) { this.buildShop(); if (Profile.data.pirateAccess) { Profile.claimShop(); this.app.toast('New Item Shop! Pirate Access claimed it all for free.'); } }
    }
    this.processThumbs();
    // character
    const wide = this.cur === 'locker' || this.cur === 'shop';
    const tx = wide ? 2.35 : -0.9;
    this.model.group.position.x += (tx - this.model.group.position.x) * Math.min(1, dt * 6);
    this.rot += dt * 0.25;
    this.model.group.rotation.y = Math.sin(this.rot) * 0.5 + (wide ? -0.35 : 0.25);
    const st = this.anim; st.emote = this.emoteId; st.emoteT = (this.emoteT += dt);
    this.model.animate(dt, st, EmoteSystem);
    renderer.render(this.scene, this.camera);
  }
}

function emoteIcon(e) {
  const icons = ['💃', '🕺', '🤸', '🙌', '👏', '🎵', '⚡', '🔥', '🌊', '🏴‍☠️', '⚓', '🦜', '💥', '🌀', '✨', '🎶'];
  if (e.id === 'loser_sign') return '🫵';
  if (e.id === 'buddy_bounce') return '🤝';
  let h = 0; for (const ch of e.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return icons[h % icons.length];
}
