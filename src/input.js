// Keyboard / mouse state with pointer lock.
export const Input = {
  keys: new Set(), pressed: new Set(), released: new Set(),
  mdx: 0, mdy: 0, wheel: 0,
  buttons: [false, false, false], clicked: [false, false, false],
  locked: false, canvas: null, sens: 1,
  init(canvas) {
    this.canvas = canvas;
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (['Tab', 'Space', 'ControlLeft', 'KeyB', 'KeyM', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(e.code) && this.locked) e.preventDefault();
      if (e.code === 'Tab') e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); this.released.add(e.code); });
    addEventListener('mousemove', (e) => { if (this.locked) { this.mdx += e.movementX; this.mdy += e.movementY; } });
    addEventListener('mousedown', (e) => { if (this.locked) { this.buttons[e.button] = true; this.clicked[e.button] = true; } });
    addEventListener('mouseup', (e) => { this.buttons[e.button] = false; });
    addEventListener('wheel', (e) => { if (this.locked) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.buttons = [false, false, false]; }
    });
    addEventListener('blur', () => { this.keys.clear(); this.buttons = [false, false, false]; });
  },
  lock() { if (!this.locked && this.canvas.requestPointerLock) { try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => this.canvas.requestPointerLock()); } catch (e) { this.canvas.requestPointerLock(); } } },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  down(c) { return this.keys.has(c); },
  hit(c) { return this.pressed.has(c); },
  up(c) { return this.released.has(c); },
  endFrame() { this.pressed.clear(); this.released.clear(); this.mdx = 0; this.mdy = 0; this.wheel = 0; this.clicked = [false, false, false]; },
};
