// App bootstrap: renderer, dynamic resolution (targets 30+ FPS at 1080p on Chromebooks), lobby <-> match.
import * as THREE from 'three';
import { initMaterials } from './geo.js';
import { Profile } from './profile.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Lobby } from './ui/menu.js';
import { Game } from './game.js';

class App {
  constructor() {
    Profile.load();
    initMaterials();
    const canvas = document.getElementById('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.setPixelRatio(1);
    this.renderScale = 1; this.maxScale = 1;
    this.applyQuality(true);
    Input.init(canvas); this.applySens();
    Audio.setVolume(Profile.data.settings.volume);
    this.lobby = new Lobby(this);
    this.game = null; this.fps = 60; this.frames = 0; this.acc = 0; this.last = performance.now();
    this.pauseEl = document.getElementById('pause');
    this.pauseEl.querySelector('#resume').onclick = () => this.togglePause();
    this.pauseEl.querySelector('#leave').onclick = () => { this.togglePause(); this.endMatch(); };
    canvas.addEventListener('click', () => { if (this.game && !this.game.paused && !this.game.cheatMenu.open) { Input.lock(); Audio.init(); } });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.game && this.game.running && !this.game.over && !this.game.cheatMenu.open && !this.game.paused && !this.game.hud.wheelOpen) this.togglePause(true);
    });
    addEventListener('resize', () => this.resize());
    this.resize();
    this.lobby.show();
    document.getElementById('loading').style.display = 'none';
    requestAnimationFrame((t) => this.loop(t));
  }
  applySens() { Input.sens = Profile.data.settings.sens; }
  applyQuality(init) {
    const q = Profile.data.settings.quality;
    this.maxScale = q === 'low' ? 0.6 : q === 'medium' ? 0.8 : 1;
    this.dynamic = q === 'auto';
    // start conservative on big screens; auto mode climbs if there is headroom
    const px = innerWidth * innerHeight;
    this.renderScale = this.dynamic ? Math.min(1, Math.sqrt((1280 * 720) / px) * 1.1) : this.maxScale;
    if (!init) this.resize();
    if (this.game) this.game.applyQuality();
  }
  resize() {
    const w = Math.max(1, Math.floor(innerWidth * this.renderScale)), h = Math.max(1, Math.floor(innerHeight * this.renderScale));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.lobby.resize(); if (this.game) { this.game.renderScale = this.renderScale; this.game.resize(); }
  }
  startMatch() {
    document.getElementById('loading').style.display = 'flex';
    document.getElementById('loadingText').textContent = 'Generating island & spawning 50 bots...';
    setTimeout(() => {
      this.lobby.hide(); Audio.stopEmoteMusic();
      this.game = new Game(this.renderer, this);
      this.game.resize();
      document.getElementById('loading').style.display = 'none';
      // compile all shaders up-front => no hitch the first time something appears
      this.renderer.compile(this.game.scene, this.game.camera);
      Input.lock();
    }, 30);
  }
  endMatch() {
    if (!this.game) return;
    Input.unlock();
    this.game.dispose(); this.game = null;
    this.lobby.show();
  }
  showResults(r) { this.endMatch(); this.lobby.showResults(r); }
  togglePause(force) {
    if (!this.game) return;
    this.game.paused = force === true ? true : !this.game.paused;
    this.pauseEl.style.display = this.game.paused ? 'flex' : 'none';
    if (this.game.paused) Input.unlock(); else Input.lock();
  }
  toast(msg) {
    const t = document.getElementById('apptoast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2500);
  }
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.1) dt = 0.1;
    // FPS + dynamic resolution
    this.frames++; this.acc += dt;
    if (this.acc >= 1) {
      this.fps = this.frames / this.acc; this.frames = 0; this.acc = 0;
      if (this.dynamic && this.game) {
        let s = this.renderScale;
        if (this.fps < 33 && s > 0.45) s -= this.fps < 24 ? 0.12 : 0.06;
        else if (this.fps > 55 && s < this.maxScale) s += 0.05;
        s = Math.min(this.maxScale, Math.max(0.45, s));
        if (Math.abs(s - this.renderScale) > 0.001) { this.renderScale = s; this.resize(); }
      }
    }
    if (this.game) this.game.update(dt);
    else this.lobby.update(dt, this.renderer);
    Input.endFrame();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try { window.app = new App(); }
  catch (e) { console.error(e); document.getElementById('loadingText').textContent = 'Error: ' + e.message; }
});
