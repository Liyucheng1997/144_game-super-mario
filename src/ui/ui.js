import './ui.css';
import '@fontsource/zcool-xiaowei/index.css';
import { CHAPTERS } from '../sim/levels.js';

const star = (c = '') => `<svg class="st ${c}" viewBox="0 0 32 32"><path d="M16 3.500l3.700 8 8.700 1-6.500 5.900 1.700 8.600L16 22.700 8.400 27l1.700-8.600-6.500-5.900 8.700-1z"/></svg>`;
const flame = '<svg class="fl" viewBox="0 0 24 30"><path class="a" d="M12 1c1 6 8 9 8 17a8 8 0 0 1-16 0c0-4 2.500-5.500 3.500-9 1.500 1 2 2.500 2 4C11 10 12.500 6 12 1z"/><path class="b" d="M12 14c.5 3 3.500 4 3.500 7.500a3.500 3.500 0 0 1-7 0c0-2 1.500-3 2-4.500.7.600.9 1 .9 1.700.6-1.200.8-2.700.6-4.700z"/></svg>';
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
const keys = (t) => t.replace(/【(.+?)】/g, '<kbd>$1</kbd>');

export class UI {
  constructor(game) {
    this.g = game; const u = (this.u = document.getElementById('ui'));
    u.innerHTML = `
      <section class="title" data-s="title">
        <div class="logo"><p class="kick">STARCAP TINKERER</p><h1><span>星</span><span>帽</span><span>工</span><span>匠</span></h1><p class="sub">点亮群星</p></div>
        <nav class="menu">
          <button data-a="start"><b>开始旅程</b></button><button data-a="chapters"><b>选择章节</b></button><button data-a="settings"><b>设置</b></button>
        </nav>
        <p class="foot"><kbd>←</kbd><kbd>→</kbd> 移动 <kbd>空格</kbd> 跳跃 <kbd>Shift</kbd> 冲刺 <kbd>↓</kbd> 空中下砸，支持手柄</p>
      </section>
      <section class="chap" data-s="chapters"><h2>选择章节</h2><div class="cards"></div><button class="back" data-a="title">返回</button></section>
      <section class="panel" data-s="settings"><div class="box"><h2>设置</h2>
        <label>音乐<input type="range" min="0" max="1" step="0.05" data-v="music"></label>
        <label>音效<input type="range" min="0" max="1" step="0.05" data-v="sfx"></label>
        <label>画质<span class="seg" data-v="q"><i data-q="auto">自动</i><i data-q="2">高</i><i data-q="1">中</i><i data-q="0">低</i></span></label>
        <label>轻松模式<span class="seg" data-v="easy"><i data-e="0">关</i><i data-e="1">开</i></span></label><p class="note">轻松模式下受伤不减灯火，适合慢慢看风景</p>
        <button data-a="closeSettings">完成</button></div></section>
      <section class="hud" data-s="hud"><div class="hp">${flame.repeat(3)}</div><div class="cnt">${star()}<b>0</b></div><div class="cores">${star('big').repeat(3)}</div><div class="hint"></div>
        <div class="boss"><span>蚀月枭</span><div class="bar"><i></i><i></i><i></i></div></div></section>
      <section class="card"><p></p><h2></h2><em></em></section>
      <section class="panel" data-s="pause"><div class="box"><h2>歇一会儿</h2><button data-a="resume">继续</button><button data-a="retry">回到上一盏灯</button><button data-a="settings">设置</button><button data-a="quit">回到标题</button></div></section>
      <section class="panel res" data-s="result"><div class="box"><p class="rs"></p><h2></h2><div class="rc"></div><dl></dl><button data-a="next">继续前进</button><button class="ghost" data-a="replay">再玩一次</button></div></section>
      <section class="end" data-s="end"><h2>群星归位</h2><p>蚀月散去，每一颗星都回到了自己的位置。<br>小工匠重新点上灯，继续往前走。</p><dl></dl><button data-a="title">回到标题</button></section>`;
    this.q = (s) => u.querySelector(s); this.hintEl = this.q('.hint'); this.state = ''; this.cache = {};
    u.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { game.audio.unlock(); game.audio.fx('ui'); game.action(b.dataset.a, b.dataset); } const q = e.target.closest('[data-q]'); if (q) { game.setQuality(q.dataset.q); this.sync(); } const z = e.target.closest('[data-e]'); if (z) { game.setEasy(z.dataset.e === '1'); this.sync(); } });
    u.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (b && b !== this.hov) { this.hov = b; b.focus({ preventScroll: true }); } });
    u.addEventListener('input', (e) => { const v = e.target.dataset.v; if (v) { game.audio.vol[v] = +e.target.value; game.audio.setVol(); game.save(); } });
    this.sync();
  }
  sync() { const g = this.g; for (const v of ['music', 'sfx']) this.q(`[data-v=${v}]`).value = g.audio.vol[v]; this.u.querySelectorAll('[data-q]').forEach((i) => i.classList.toggle('on', i.dataset.q === String(g.qSet))); this.u.querySelectorAll('[data-e]').forEach((i) => i.classList.toggle('on', i.dataset.e === (g.easy ? '1' : '0'))); }
  show(...names) { this.state = names.join(); this.u.querySelectorAll('[data-s]').forEach((s) => s.classList.toggle('on', names.includes(s.dataset.s))); const s = this.u.querySelector(`[data-s="${names[names.length - 1]}"]`), b = s?.querySelector('button:not([disabled])'); if (b && names[0] !== 'hud' || names.length > 1) setTimeout(() => s.classList.contains('on') && b?.focus({ preventScroll: true }), 50); else document.activeElement?.blur(); }
  /** 键盘/手柄在菜单里移动焦点 */
  nav(a) { const s = [...this.u.querySelectorAll('section.on')].pop(); if (!s) return; const b = [...s.querySelectorAll('button:not([disabled])')]; if (!b.length) return; let i = b.indexOf(document.activeElement); if (a === 'd' || a === 'r') i = (i + 1) % b.length; else if (a === 'u' || a === 'l') i = (i - 1 + b.length) % b.length; else if (a === 'jump' && this.g.input.last === 'pad') { b[Math.max(0, i)].click(); return; } else return; b[i].focus(); this.g.audio.fx('ui'); }
  chapters(prog) { this.q('.cards').innerHTML = CHAPTERS.map((c, i) => { const p = prog.levels[i], lock = i > prog.unlocked; return `<button class="ch" data-a="play" data-i="${i}" ${lock ? 'disabled' : ''} style="--c:${c.color}"><span class="art a${i}"></span><small>${c.sub}</small><b>${lock ? '尚未点亮' : c.name}</b><em>${lock ? '先完成前一章' : c.desc}</em><span class="cs">${i < 3 ? [0, 1, 2].map((k) => star('big' + (p?.cores?.[k] ? ' on' : ''))).join('') : ''}${p?.best ? `<i>${time(p.best)}</i>` : ''}</span></button>`; }).join(''); }
  hud(d, boss) {
    const c = this.cache, p = d.p; if (c.hp !== p.hp) { this.u.querySelectorAll('.fl').forEach((f, i) => { const on = i < p.hp; if (f.classList.contains('off') === on) { f.classList.toggle('off', !on); f.classList.remove('pop'); void f.getBoundingClientRect(); f.classList.add('pop'); } }); c.hp = p.hp; }
    if (c.st !== d.stars) { const n = this.q('.cnt'); n.querySelector('b').textContent = d.stars; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); c.st = d.stars; }
    const k = d.cores.join(); if (c.co !== k) { this.u.querySelectorAll('.cores .st').forEach((s, i) => s.classList.toggle('on', d.cores[i])); c.co = k; }
    const bk = boss ? boss.hp + ',' + (boss.st === 'intro' || boss.st === 'gone' ? 0 : 1) : ''; if (c.bk !== bk) { const b = this.q('.boss'); b.classList.toggle('on', !!boss && !bk.endsWith('0')); if (boss) b.querySelectorAll('i').forEach((i, n) => i.classList.toggle('off', n >= boss.hp)); this.q('.cores').style.display = boss ? 'none' : ''; c.bk = bk; }
  }
  hint(t) { if (this.cache.h === t) return; this.cache.h = t; this.hintEl.classList.toggle('on', !!t); if (t) this.hintEl.innerHTML = keys(t); }
  card(i) { const c = this.q('.card'), q = CHAPTERS[i]; c.querySelector('p').textContent = q.sub; c.querySelector('h2').textContent = q.name; c.querySelector('em').textContent = q.desc; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
  result(i, d, best) { const r = this.q('.res'); r.querySelector('.rs').textContent = CHAPTERS[i].sub; r.querySelector('h2').textContent = '灯塔已点亮'; r.querySelector('.rc').innerHTML = d.cores.map((c, k) => star('big' + (c ? ' on' : '')).replace('<svg', `<svg style="animation-delay:${0.3 + k * 0.22}s"`)).join(''); r.querySelector('dl').innerHTML = `<dt>星屑</dt><dd>${d.stars}</dd><dt>用时</dt><dd>${time(d.clock)}${best ? '<small>新纪录</small>' : ''}</dd><dt>跌倒</dt><dd>${d.deaths}</dd>`; }
  ending(p) { let c = 0, t = 0; for (const l of p.levels) if (l) { c += (l.cores || []).filter(Boolean).length; t += l.best || 0; } this.q('.end dl').innerHTML = `<dt>星核</dt><dd>${c} / 9</dd><dt>最佳总用时</dt><dd>${time(t)}</dd>`; }
}
