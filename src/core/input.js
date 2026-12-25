// 键盘 / 手柄 / 触屏 统一输入
const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'jump', KeyK: 'jump', KeyZ: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyJ: 'dash', KeyX: 'dash', Escape: 'pause', KeyP: 'pause', KeyR: 'retry', Enter: 'ok' };
export class Input {
  constructor() {
    this.k = {}; this.edge = {}; this.pad = {}; this.touch = {}; this.last = 'key';
    addEventListener('keydown', (e) => { const a = MAP[e.code]; if (!a) return; if (e.target.tagName === 'INPUT') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.edge[a] = true; if (e.code === 'KeyW' || e.code === 'ArrowUp') this.edge.jump = true; } this.k[e.code] = true; this.last = 'key'; this.any?.(a); });
    addEventListener('keyup', (e) => { this.k[e.code] = false; }); addEventListener('blur', () => { this.k = {}; });
    if (matchMedia('(pointer: coarse)').matches) this.makeTouch();
  }
  down(a) { for (const c in MAP) if (MAP[c] === a && this.k[c]) return true; return !!this.pad[a] || !!this.touch[a]; }
  hit(a) { const v = !!this.edge[a]; this.edge[a] = false; return v; }
  poll() {
    const g = navigator.getGamepads?.(); const p = g && [...g].find(Boolean); if (!p) return; const o = this.pad, b = (i) => !!p.buttons[i]?.pressed, n = { l: b(14) || p.axes[0] < -0.35, r: b(15) || p.axes[0] > 0.35, u: b(12) || p.axes[1] < -0.5, d: b(13) || p.axes[1] > 0.5, jump: b(0) || b(1), dash: b(2) || b(3) || b(5) || b(7), pause: b(9), ok: b(0) };
    for (const k in n) { if (n[k] && !o[k]) { this.edge[k] = true; this.last = 'pad'; this.any?.(k); } } this.pad = n;
  }
  read() {
    const x = (this.down('r') ? 1 : 0) - (this.down('l') ? 1 : 0), y = (this.down('u') ? 1 : 0) - (this.down('d') ? 1 : 0);
    return { x, y, jump: this.down('jump') || (this.last === 'key' && this.down('u')), jumpP: this.hit('jump'), dashP: this.hit('dash'), downP: this.hit('d') };
  }
  clear() { this.edge = {}; }
  makeTouch() {
    document.body.classList.add('touch'); const w = document.getElementById('touch');
    for (const [a, t] of [['l', '◀'], ['r', '▶'], ['d', '▼'], ['dash', '冲'], ['jump', '跳']]) { const b = document.createElement('button'); b.className = 'tb tb-' + a; b.textContent = t; const on = (e) => { e.preventDefault(); this.touch[a] = true; this.edge[a] = true; b.classList.add('on'); this.any?.(a); }, off = (e) => { e.preventDefault(); this.touch[a] = false; b.classList.remove('on'); }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); w.appendChild(b); }
  }
}
