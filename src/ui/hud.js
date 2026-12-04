// In-match HUD (DOM, throttled updates) + ESP canvas + minimap + emote wheel + big map.
import * as THREE from 'three';
import { RAR_CSS, AMMO } from '../entities/weapons.js';
import { MAP_HALF } from '../world/terrain.js';
import { POIS } from '../world/map.js';
import { fmtTime, clamp } from '../util.js';
import { emoteById } from '../entities/emotes.js';
import { Input } from '../input.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class HUD {
  constructor(game) {
    this.game = game;
    const root = document.createElement('div'); root.id = 'hud';
    root.innerHTML = `
      <canvas id="esp"></canvas>
      <div id="scope"></div>
      <div id="stormTint"></div>
      <div id="dmgDir"></div>
      <div class="crosshair"><i></i><i></i><i></i><i></i><b></b></div>
      <div class="hitmarker"></div>
      <div id="dmgNums"></div>
      <div class="topright">
        <canvas id="minimap" width="200" height="200"></canvas>
        <div class="stats"><span id="alive">👤 51</span><span id="kills">💀 0</span></div>
        <div class="storm"><span id="stormLabel">STORM FORMING</span> <b id="stormTime">0:00</b></div>
      </div>
      <div class="killfeed" id="killfeed"></div>
      <div class="toast" id="toast"></div>
      <div class="bigmsg" id="bigmsg"></div>
      <div class="prompt" id="prompt"><div class="ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" /></svg></div><span class="key">E</span><span id="promptText">Search</span></div>
      <div class="usebar" id="usebar"><div></div><span></span></div>
      <div class="bottomleft">
        <div class="bar shield"><div id="shieldFill"></div><span id="shieldNum">0</span></div>
        <div class="bar health"><div id="hpFill"></div><span id="hpNum">100</span></div>
      </div>
      <div class="bottomright">
        <div class="ammo" id="ammo"></div>
        <div class="slots" id="slots"></div>
        <div class="reserves" id="reserves"></div>
      </div>
      <div class="pirateBadge" id="pirateBadge">🏴‍☠️ PIRATE SHOP ACCESS</div>
      <div class="cheatTag" id="cheatTag"></div>
      <div class="fps" id="fps"></div>
      <div class="hint" id="hint">SPACE jump from the airship · M cheats · B emotes · TAB map · E interact</div>
      <div id="wheel"><div class="wheelInner"></div><div class="wheelCenter">EMOTES</div></div>
      <div id="bigmap"><canvas width="700" height="700"></canvas></div>`;
    document.getElementById('ui').appendChild(root);
    this.root = root;
    const $ = (id) => root.querySelector('#' + id);
    this.el = { alive: $('alive'), kills: $('kills'), stormLabel: $('stormLabel'), stormTime: $('stormTime'), killfeed: $('killfeed'), toast: $('toast'), bigmsg: $('bigmsg'),
      prompt: $('prompt'), promptText: $('promptText'), usebar: $('usebar'), shieldFill: $('shieldFill'), shieldNum: $('shieldNum'), hpFill: $('hpFill'), hpNum: $('hpNum'),
      ammo: $('ammo'), slots: $('slots'), reserves: $('reserves'), fps: $('fps'), scope: $('scope'), storm: $('stormTint'), dmgDir: $('dmgDir'), dmgNums: $('dmgNums'),
      badge: $('pirateBadge'), cheatTag: $('cheatTag'), wheel: $('wheel'), bigmap: $('bigmap'), hint: $('hint') };
    this.cross = root.querySelector('.crosshair'); this.hitEl = root.querySelector('.hitmarker');
    this.ring = root.querySelector('.prompt circle');
    this.esp = $('esp'); this.espCtx = this.esp.getContext('2d');
    this.mini = $('minimap').getContext('2d');
    this.bigCtx = this.el.bigmap.querySelector('canvas').getContext('2d');
    this.mapImg = game.world.terrain.renderMap(256);
    this.bigImg = game.world.terrain.renderMap(512);
    this.slotEls = [];
    for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'slot'; d.innerHTML = `<span class="n">${i + 1}</span><span class="nm"></span><span class="ct"></span>`; this.el.slots.appendChild(d); this.slotEls.push(d); }
    this.t = 0; this.toastT = 0; this.bigT = 0; this.hitT = 0;
    this.dmgPool = []; for (let i = 0; i < 24; i++) { const d = document.createElement('div'); d.className = 'dmg'; this.el.dmgNums.appendChild(d); this.dmgPool.push({ el: d, t: 0, pos: new THREE.Vector3() }); }
    this.dmgI = 0;
    this.wheelOpen = false; this.wheelSel = -1; this.mapOpen = false;
    this.buildWheel();
    this.resize();
  }
  destroy() { this.root.remove(); }
  resize() { this.esp.width = innerWidth; this.esp.height = innerHeight; }
  blockingUI() { return this.wheelOpen || this.game.cheatMenu.open || this.game.paused; }
  buildWheel() {
    const inner = this.el.wheel.querySelector('.wheelInner'); inner.innerHTML = '';
    const wheel = this.game.profile.wheel;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 - Math.PI / 2;
      const d = document.createElement('div'); d.className = 'wseg';
      d.style.left = (50 + Math.cos(a) * 36) + '%'; d.style.top = (50 + Math.sin(a) * 36) + '%';
      const e = wheel[i] ? emoteById(wheel[i]) : null;
      d.innerHTML = e ? `<b style="color:${RAR_CSS[e.rarity]}">${i + 1}</b><span>${e.name}</span>` : `<b>${i + 1}</b><span class="empty">empty</span>`;
      inner.appendChild(d);
    }
    this.wsegs = [...inner.children];
  }
  toast(msg, dur = 2) { this.el.toast.textContent = msg; this.el.toast.style.opacity = msg ? 1 : 0; this.toastT = dur; }
  big(msg, dur = 2.5, cls = '') { this.el.bigmsg.innerHTML = msg; this.el.bigmsg.className = 'bigmsg show ' + cls; this.bigT = dur; }
  feed(html) {
    const d = document.createElement('div'); d.innerHTML = html; this.el.killfeed.prepend(d);
    while (this.el.killfeed.children.length > 6) this.el.killfeed.lastChild.remove();
    setTimeout(() => d.classList.add('fade'), 5000); setTimeout(() => d.remove(), 6000);
  }
  hitMarker(head, kill) { this.hitEl.className = 'hitmarker show' + (head ? ' head' : '') + (kill ? ' kill' : ''); this.hitT = 0.18; }
  damageNumber(actor, n, head, shield) {
    const p = this.dmgPool[this.dmgI++ % this.dmgPool.length];
    p.t = 0.9; actor.headPos(p.pos); p.pos.y += 0.4; p.pos.x += (Math.random() - 0.5) * 0.6;
    p.el.textContent = n; p.el.className = 'dmg show' + (head ? ' head' : '') + (shield ? ' shield' : '');
  }
  damageIndicator(from) {
    const pl = this.game.player; const a = Math.atan2(from.x - pl.pos.x, from.z - pl.pos.z);
    const rel = a - (pl.yaw + Math.PI);
    this.el.dmgDir.style.transform = `translate(-50%,-50%) rotate(${-rel}rad)`; this.el.dmgDir.style.opacity = 1;
    this.dmgDirT = 0.8;
  }
  flashStorm() { this.el.storm.style.opacity = 0.55; this.stormT = 0.5; }
  setScope(on) { if (this._scope !== on) { this._scope = on; this.el.scope.style.display = on ? 'block' : 'none'; this.cross.style.display = on ? 'none' : ''; } }
  update(dt, fps) {
    const g = this.game, p = g.player; this.t += dt;
    // fast stuff every frame
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.el.toast.style.opacity = 0; }
    if (this.bigT > 0) { this.bigT -= dt; if (this.bigT <= 0) this.el.bigmsg.className = 'bigmsg'; }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) this.hitEl.className = 'hitmarker'; }
    if (this.dmgDirT > 0) { this.dmgDirT -= dt; this.el.dmgDir.style.opacity = Math.max(0, this.dmgDirT / 0.8); }
    if (this.stormT > 0) { this.stormT -= dt; } this.el.storm.style.opacity = g.storm.outside(p.pos.x, p.pos.z) && p.phase === 'ground' ? (0.25 + Math.max(0, this.stormT || 0) * 0.6) : 0;
    const cam = g.camera, W = innerWidth, H = innerHeight;
    for (const d of this.dmgPool) {
      if (d.t <= 0) continue; d.t -= dt; d.pos.y += dt * 0.8;
      _v.copy(d.pos).project(cam);
      if (d.t <= 0 || _v.z > 1) { d.el.className = 'dmg'; continue; }
      d.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * W}px,${(-_v.y * 0.5 + 0.5) * H}px) scale(${0.8 + d.t * 0.4})`;
      d.el.style.opacity = Math.min(1, d.t * 3);
    }
    // crosshair spread
    const it = p.held; const sp = it?.kind === 'weapon' ? (p.ads ? it.def.adsSpread : it.def.spread) * p.bloom : 0.01;
    const px = clamp(sp * H * 0.9, 4, 80);
    if (Math.abs((this._cs || 0) - px) > 0.5) { this.cross.style.setProperty('--s', px + 'px'); this._cs = px; }
    // interaction prompt
    const tg = p.interactTarget;
    if (tg) {
      this.el.prompt.style.display = 'flex';
      if (tg.type === 'chest') { this.el.promptText.textContent = 'Search Chest (hold)'; this.ring.style.strokeDashoffset = 94 * (1 - p.interactT / (p.interactNeed || 0.45)); }
      else { const itm = tg.drop.item; this.el.promptText.innerHTML = `Pick up <b style="color:${RAR_CSS[itm.rarity]}">${itm.name}${itm.count > 1 ? ' x' + itm.count : ''}</b>`; this.ring.style.strokeDashoffset = 94; }
    } else this.el.prompt.style.display = 'none';
    if (p.useT > 0) { this.el.usebar.style.display = 'block'; this.el.usebar.firstChild.style.width = (100 * (1 - p.useT / p.useMax)) + '%'; this.el.usebar.lastChild.textContent = p.useItem?.name + ' ' + p.useT.toFixed(1) + 's'; }
    else if (p.reloadT > 0) { this.el.usebar.style.display = 'block'; this.el.usebar.firstChild.style.width = (100 * (1 - p.reloadT / p.held.reloadTime)) + '%'; this.el.usebar.lastChild.textContent = 'Reloading ' + p.reloadT.toFixed(1) + 's'; }
    else this.el.usebar.style.display = 'none';
    // ESP every frame when enabled
    this.drawESP();
    // wheel / map interaction
    this.updateWheel(dt);
    this.updateBigMap();
    // throttled DOM (10 Hz)
    this.slow = (this.slow || 0) - dt; if (this.slow > 0) return; this.slow = 0.1;
    this.el.alive.textContent = '👤 ' + g.aliveCount();
    this.el.kills.textContent = '💀 ' + p.kills;
    this.el.stormLabel.textContent = g.storm.label; this.el.stormTime.textContent = fmtTime(g.storm.timeLeft);
    this.el.hpFill.style.width = clamp(p.hp, 0, 100) + '%'; this.el.hpNum.textContent = Math.ceil(Math.max(0, p.hp));
    this.el.shieldFill.style.width = clamp(p.shield, 0, 100) + '%'; this.el.shieldNum.textContent = Math.ceil(p.shield);
    for (let i = 0; i < 6; i++) {
      const s = p.slots[i], el = this.slotEls[i];
      el.classList.toggle('sel', p.sel === i);
      el.style.setProperty('--rc', s ? (RAR_CSS[s.rarity] || '#aaa') : 'transparent');
      el.children[1].textContent = s ? (s.kind === 'weapon' ? s.def.short : s.kind === 'pickaxe' ? 'CUTLASS' : s.name.replace('Small Shield Potion', 'Mini Shield').replace('Shield Potion', 'Shield')) : '';
      el.children[2].textContent = s ? (s.kind === 'weapon' ? s.ammoIn : s.kind === 'consumable' ? 'x' + s.count : '') : '';
    }
    if (it?.kind === 'weapon') this.el.ammo.innerHTML = `<b>${it.ammoIn}</b> / ${p.ammo[it.def.ammo]} <small style="color:${RAR_CSS[it.rarity]}">${it.name}</small>`;
    else this.el.ammo.innerHTML = it ? `<small>${it.name}</small>` : '';
    this.el.reserves.innerHTML = Object.keys(AMMO).map(k => `<span style="--c:#${AMMO[k].color.toString(16).padStart(6, '0')}">${p.ammo[k]}</span>`).join('');
    this.el.fps.textContent = g.settings.showFps ? `${Math.round(fps)} FPS · ${Math.round(g.renderScale * 100)}% res` : '';
    this.el.badge.style.display = g.profile.pirateAccess ? 'block' : 'none';
    const c = g.cheats; const tags = [];
    if (c.esp) tags.push('ESP'); if (c.aimbot) tags.push('AIMBOT'); if (c.ptOdds) tags.push(`PT ODDS ${c.ptOpened}/${c.ptCount}`);
    this.el.cheatTag.textContent = tags.join(' · ');
    this.el.hint.style.opacity = p.phase === 'bus' || g.time < 25 ? 1 : 0;
    this.drawMinimap();
  }
  drawMinimap() {
    const g = this.game, p = g.player, c = this.mini, S = 200;
    const view = 240; // world units shown
    const sc = S / view, cx = p.pos.x, cz = p.pos.z;
    c.save(); c.clearRect(0, 0, S, S);
    c.beginPath(); c.rect(0, 0, S, S); c.clip();
    const k = 256 / (MAP_HALF * 2);
    c.imageSmoothingEnabled = true;
    c.drawImage(this.mapImg, (cx - view / 2 + MAP_HALF) * k, (cz - view / 2 + MAP_HALF) * k, view * k, view * k, 0, 0, S, S);
    const toM = (x, z) => [(x - cx) * sc + S / 2, (z - cz) * sc + S / 2];
    const st = g.storm;
    // storm outside overlay
    c.fillStyle = 'rgba(140,40,220,0.35)'; c.beginPath(); c.rect(0, 0, S, S);
    const [scx, scz] = toM(st.cx, st.cz); c.arc(scx, scz, st.r * sc, 0, Math.PI * 2, true); c.fill('evenodd');
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); const [nx, nz] = toM(st.nx, st.nz); c.arc(nx, nz, st.nr * sc, 0, Math.PI * 2); c.stroke();
    // ESP on minimap
    if (g.cheats.esp) { c.fillStyle = '#ff3b3b'; for (const a of g.actors) if (a !== p && a.alive && a.phase !== 'bus') { const [x, z] = toM(a.pos.x, a.pos.z); c.fillRect(x - 2, z - 2, 4, 4); } }
    // player arrow
    c.translate(S / 2, S / 2); c.rotate(-p.yaw); c.fillStyle = '#ffe14d'; c.strokeStyle = '#000'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  updateBigMap() {
    const open = Input.down('Tab') && !this.game.cheatMenu.open;
    if (open !== this.mapOpen) { this.mapOpen = open; this.el.bigmap.style.display = open ? 'flex' : 'none'; }
    if (!open) return;
    const g = this.game, c = this.bigCtx, S = 700, k = S / (MAP_HALF * 2), toM = (x, z) => [(x + MAP_HALF) * k, (z + MAP_HALF) * k];
    c.drawImage(this.bigImg, 0, 0, S, S);
    const st = g.storm;
    c.fillStyle = 'rgba(140,40,220,0.35)'; c.beginPath(); c.rect(0, 0, S, S); const [sx, sz] = toM(st.cx, st.cz); c.arc(sx, sz, st.r * k, 0, Math.PI * 2, true); c.fill('evenodd');
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); const [nx, nz] = toM(st.nx, st.nz); c.arc(nx, nz, st.nr * k, 0, Math.PI * 2); c.stroke();
    c.font = 'bold 13px sans-serif'; c.textAlign = 'center';
    for (const poi of POIS) { const [x, z] = toM(poi.x, poi.z); c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(poi.name.toUpperCase(), x + 1, z + 1); c.fillStyle = '#fff'; c.fillText(poi.name.toUpperCase(), x, z); }
    if (g.bus && g.bus.active) { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.setLineDash([8, 6]); c.beginPath(); const [ax, az] = toM(g.bus.from.x, g.bus.from.z), [bx, bz] = toM(g.bus.to.x, g.bus.to.z); c.moveTo(ax, az); c.lineTo(bx, bz); c.stroke(); c.setLineDash([]); }
    if (g.cheats.esp) { c.fillStyle = '#ff3b3b'; for (const a of g.actors) if (a !== g.player && a.alive && a.phase !== 'bus') { const [x, z] = toM(a.pos.x, a.pos.z); c.fillRect(x - 2.5, z - 2.5, 5, 5); } }
    const [px, pz] = toM(g.player.pos.x, g.player.pos.z);
    c.save(); c.translate(px, pz); c.rotate(-g.player.yaw); c.fillStyle = '#ffe14d'; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  updateWheel(dt) {
    const p = this.game.player;
    if (Input.hit('KeyB') && !this.game.cheatMenu.open && p.phase === 'ground' && p.alive) { this.wheelOpen = true; this.wheelSel = -1; this.wx = 0; this.wy = 0; this.buildWheel(); this.el.wheel.style.display = 'flex'; }
    if (!this.wheelOpen) return;
    this.wx += Input.mdx; this.wy += Input.mdy;
    const m = Math.hypot(this.wx, this.wy);
    if (m > 140) { this.wx *= 140 / m; this.wy *= 140 / m; }
    if (m > 30) { const a = Math.atan2(this.wy, this.wx) + Math.PI / 2; this.wheelSel = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; }
    for (let i = 0; i < 8; i++) { if (Input.hit('Digit' + (i + 1))) { this.wheelSel = i; this.closeWheel(true); return; } }
    this.wsegs.forEach((s, i) => s.classList.toggle('on', i === this.wheelSel));
    if (Input.up('KeyB') || Input.clicked[0]) this.closeWheel(true);
    if (Input.hit('Escape')) this.closeWheel(false);
  }
  closeWheel(play) {
    this.wheelOpen = false; this.el.wheel.style.display = 'none';
    const id = this.game.profile.wheel[this.wheelSel];
    if (play && id) this.game.playerEmote(id);
  }
  drawESP() {
    const g = this.game, c = g.cheats, ctx = this.espCtx;
    if (!c.esp) { if (this._espDrawn) { ctx.clearRect(0, 0, this.esp.width, this.esp.height); this._espDrawn = false; } return; }
    this._espDrawn = true;
    const W = this.esp.width, H = this.esp.height, cam = g.camera, p = g.player;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 1.5;
    for (const a of g.actors) {
      if (a === p || !a.alive || a.phase === 'bus') continue;
      const dist = a.pos.distanceTo(p.pos); if (dist > 500) continue;
      _v.set(a.pos.x, a.pos.y - 0.05, a.pos.z).project(cam); if (_v.z > 1) continue;
      _w.set(a.pos.x, a.pos.y + 2.05, a.pos.z).project(cam);
      const x0 = (_v.x * 0.5 + 0.5) * W, y0 = (-_v.y * 0.5 + 0.5) * H, y1 = (-_w.y * 0.5 + 0.5) * H;
      const h = Math.max(6, y0 - y1), w = h * 0.45;
      if (x0 < -50 || x0 > W + 50) continue;
      const vis = a._losP;
      const col = vis ? '#ff3b3b' : '#ffb02e';
      if (c.espBoxes) { ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeRect(x0 - w / 2 - 1, y1 - 1, w + 2, h + 2); ctx.strokeStyle = col; ctx.strokeRect(x0 - w / 2, y1, w, h); }
      if (c.espHealth) {
        const hx = x0 - w / 2 - 5; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(hx - 1, y1 - 1, 4, h + 2);
        ctx.fillStyle = '#4cff4c'; const hh = h * a.hp / 100; ctx.fillRect(hx, y1 + h - hh, 2, hh);
        if (a.shield > 0) { ctx.fillStyle = '#3aa0ff'; const sh = h * a.shield / 100; ctx.fillRect(hx - 4, y1 + h - sh, 2, sh); }
      }
      if (c.espNames) { ctx.fillStyle = '#fff'; ctx.fillText(`${a.name} [${Math.round(dist)}m]`, x0, y1 - 5); const it = a.held; if (it && it.kind === 'weapon') { ctx.fillStyle = RAR_CSS[it.rarity]; ctx.fillText(it.def.short, x0, y0 + 13); } }
      if (c.espLines) { ctx.strokeStyle = col + '99'; ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(x0, y0); ctx.stroke(); }
    }
    if (c.espChests) {
      ctx.fillStyle = '#ffd34a';
      for (const ch of g.loot.chests) {
        if (ch.opened) continue; const d = Math.hypot(ch.x - p.pos.x, ch.z - p.pos.z); if (d > 150) continue;
        _v.set(ch.x, ch.y + 0.6, ch.z).project(cam); if (_v.z > 1) continue;
        const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H; ctx.fillText(`▣ Chest ${Math.round(d)}m`, x, y);
      }
    }
    if (c.aimbot) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, c.fov, 0, Math.PI * 2); ctx.stroke(); }
  }
}
