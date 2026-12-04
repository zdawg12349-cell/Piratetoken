// Cheat menu (press M): ESP, Aimbot, PT Odds.
import { Input } from '../input.js';
import { TOKEN_ODDS } from '../profile.js';

export class CheatMenu {
  constructor(game) {
    this.game = game; this.open = false;
    const c = game.cheats;
    const root = document.createElement('div'); root.id = 'cheats';
    root.innerHTML = `
      <div class="cm-head"><span>☠ CHEAT MENU</span><small>press M to close</small></div>
      <div class="cm-sec">
        <label class="tg"><input type="checkbox" data-k="esp"><span>ESP</span></label>
        <div class="cm-sub">
          <label><input type="checkbox" data-k="espBoxes"> Boxes</label>
          <label><input type="checkbox" data-k="espNames"> Names + distance + weapon</label>
          <label><input type="checkbox" data-k="espHealth"> Health / shield bars</label>
          <label><input type="checkbox" data-k="espLines"> Snap lines</label>
          <label><input type="checkbox" data-k="espChests"> Chest ESP</label>
        </div>
      </div>
      <div class="cm-sec">
        <label class="tg"><input type="checkbox" data-k="aimbot"><span>AIMBOT</span></label>
        <div class="cm-sub">
          <label>Activation <select data-k="aimKey"><option value="rmb">Hold right mouse (ADS)</option><option value="always">Always on</option></select></label>
          <label>Target <select data-k="bone"><option value="head">Head</option><option value="chest">Body</option></select></label>
          <label>FOV <input type="range" min="40" max="600" step="10" data-k="fov"> <i data-v="fov"></i>px</label>
          <label>Smoothing <input type="range" min="0" max="10" step="0.5" data-k="smooth"> <i data-v="smooth"></i></label>
        </div>
      </div>
      <div class="cm-sec pt">
        <label class="tg"><input type="checkbox" data-k="ptOdds"><span>PT ODDS</span></label>
        <div class="cm-sub">
          <label>Open <input type="number" min="0" max="500" data-k="ptCount" style="width:70px"> chest(s), then the <b>next</b> chest drops the Pirate Token.</label>
          <div class="ptprog"><div></div></div>
          <div class="ptinfo"></div>
          <button class="cm-btn" data-act="resetpt">Reset chest counter</button>
        </div>
        <div class="cm-odds">Without PT Odds every chest has a <b>1 in ${TOKEN_ODDS.toLocaleString()}</b> chance.</div>
      </div>`;
    document.getElementById('ui').appendChild(root);
    this.root = root;
    root.querySelectorAll('[data-k]').forEach(el => {
      const k = el.dataset.k;
      if (el.type === 'checkbox') el.checked = !!c[k]; else el.value = c[k];
      el.addEventListener('input', () => {
        const v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? parseFloat(el.value) || 0 : el.value;
        if (k === 'ptCount' || (k === 'ptOdds' && v)) { c.ptOpened = 0; }
        c[k] = v; this.refresh(); game.saveCheats();
      });
    });
    root.querySelector('[data-act="resetpt"]').onclick = () => { c.ptOpened = 0; this.refresh(); game.saveCheats(); };
    this.refresh();
  }
  refresh() {
    const c = this.game.cheats;
    this.root.querySelectorAll('[data-v]').forEach(el => el.textContent = c[el.dataset.v]);
    this.root.querySelectorAll('.cm-sec').forEach(sec => { const t = sec.querySelector('.tg input'); sec.classList.toggle('on', t.checked); });
    const left = Math.max(0, c.ptCount - c.ptOpened);
    this.root.querySelector('.ptprog div').style.width = (c.ptCount ? Math.min(100, c.ptOpened / c.ptCount * 100) : 100) + '%';
    this.root.querySelector('.ptinfo').innerHTML = c.ptOdds
      ? (left > 0 ? `Opened <b>${c.ptOpened}</b> / ${c.ptCount} — open <b>${left}</b> more, then the next chest has the token.` : `<b style="color:#ffd34a">READY!</b> Your next chest has the Pirate Token.`)
      : 'Disabled';
  }
  toggle() {
    this.open = !this.open;
    this.root.style.display = this.open ? 'block' : 'none';
    if (this.open) { this.refresh(); Input.unlock(); } else if (this.game.running && !this.game.paused) Input.lock();
  }
}
