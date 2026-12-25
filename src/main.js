import * as THREE from 'three';
import { World, STEP } from './sim/world.js';
import { getLevel } from './sim/levels.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { Post } from './gfx/post.js';
import { Atmosphere, angDiff } from './gfx/sky.js';
import { Stage } from './gfx/stage.js';
import { Hero } from './gfx/hero.js';
import { FX } from './gfx/fx.js';
import { U } from './gfx/materials.js';
import { UI } from './ui/ui.js';

const SAVE = 'starcap-v2', lerp = (a, b, t) => a + (b - a) * t, damp = (k, dt) => 1 - Math.exp(-k * dt);
const SONG = ['meadow', 'cave', 'tower', 'boss'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Game {
  constructor() {
    this.canvas = document.getElementById('view');
    const r = (this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.5, 900);
    this.post = new Post(r); this.sky = new Atmosphere(this.scene, r, this.post);
    this.input = new Input(); this.audio = new Audio();
    this.prog = { unlocked: 0, levels: [] }; this.qSet = 'auto'; this.easy = false; this.autoQ = 2; this.scaleQ = 1; this.load();
    this.iris = document.getElementById('iris'); this.mode = 'boot'; this.t = 0; this.shake = 0; this.dashK = 0; this.hurtK = 0; this.flash = 0; this.rate = 1;
    this.c = { s: 0, y: 1, yaw: 0, dist: 18, h: 2.6, look: 0, hd: 0 }; this.hp = new THREE.Vector3(); this.tmp = new THREE.Vector3();
    this.ui = new UI(this);
    this.input.any = (a) => { this.audio.unlock(); if (this.mode !== 'play') this.ui.nav(a); };
    addEventListener('pointerdown', () => this.audio.unlock()); addEventListener('resize', () => this.resize()); addEventListener('blur', () => { if (this.mode === 'play' && !this.test) this.action('pause'); });
    document.addEventListener('visibilitychange', () => { if (!this.audio.ok || this.test) return; document.hidden ? this.audio.ctx.suspend() : this.audio.ctx.resume(); });
    this.resize();
  }
  load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s) { this.prog = s.prog || this.prog; this.qSet = s.q ?? 'auto'; this.easy = !!s.easy; Object.assign(this.audio.vol, s.vol); } } catch { /* 存档损坏时从头开始 */ } }
  save() { try { localStorage.setItem(SAVE, JSON.stringify({ prog: this.prog, q: this.qSet, easy: this.easy, vol: this.audio.vol })); } catch { /* 隐私模式下忽略 */ } }
  setQuality(q) { this.qSet = q === 'auto' ? 'auto' : Number(q); this.autoQ = 2; this.scaleQ = 1; this.resize(); this.save(); }
  setEasy(v) { this.easy = v; if (this.world) this.world.easy = v; this.save(); }
  resize() {
    const w = innerWidth, h = innerHeight, q = this.qSet === 'auto' ? this.autoQ : this.qSet; this.post.quality = q; this.sky.setQuality(q);
    const cap = [0.75, 1, 1.5][q] * this.scaleQ, dpr = Math.min(devicePixelRatio || 1, cap, 2600 / Math.max(w, 1)); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.post.setSize(w, h, dpr);
    this.cam.aspect = w / h; this.cam.fov = w / h < 1.3 ? 46 : 34; this.cam.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- 场景切换
  build(i) {
    this.stage?.dispose(); if (this.hero) { this.scene.remove(this.hero.root, this.hero.scarf.mesh, this.hero.light); } if (this.fx) this.scene.remove(this.fx.add.mesh, this.fx.norm.mesh, this.fx.trail.mesh);
    this.li = i; const L = (this.level = getLevel(i)); this.world = new World(L, { easy: this.easy }); this.fx = new FX(this.scene); this.stage = new Stage(L, this.world, this.scene, this.sky, this.fx); this.hero = new Hero(this.scene);
    this.moodI = -1; this.reborn = false; this.sky.set(L.moods[0].name, true); const p = this.world.d.p; this.c = { s: p.x + 1, y: p.y + 1.2, yaw: 0.2, dist: 18, h: 2.6, look: 0, hd: this.stage.path.frame(p.x).h }; this.sky.camDir = this.c.hd; this.goalT = 0; this.rate = 1; this.stepD = 0;
  }
  /** 预热：把整关的材质全部画一遍，避免游玩中途因编译着色器而卡顿 */
  warm() { const st = []; this.scene.traverse((o) => { st.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); this.r.setRenderTarget(this.post.main); this.r.render(this.scene, this.cam); for (const [o, v, f] of st) { o.visible = v; o.frustumCulled = f; }
    this.post.render(this.scene, this.cam, U.uSunDir.value); const gl = this.r.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); /* 回读一个像素，等显卡真正编译完再揭幕 */ }
  async wipe(fn, hold = 60) { this.busy = true; this.irisAt(); this.iris.classList.remove('open'); await wait(this.test ? 0 : 580); const bt = document.getElementById('boot'); bt?.classList.remove('off'); await wait(40); await fn(); this.frame(1 / 60, true); this.warm(); bt?.classList.add('off'); await wait(this.test ? 0 : hold); this.irisAt(); this.iris.classList.add('open'); this.busy = false; }
  irisAt() { this.tmp.copy(this.hp); this.tmp.y += 0.8; this.tmp.project(this.cam); const s = this.mode === 'play' && Math.abs(this.tmp.x) < 1; this.iris.style.setProperty('--x', s ? `${(this.tmp.x * 0.5 + 0.5) * 100}%` : '50%'); this.iris.style.setProperty('--y', s ? `${(0.5 - this.tmp.y * 0.5) * 100}%` : '50%'); }

  title() {
    if (this.li !== 0) this.build(0); else { this.world = new World(this.level); this.stage.world = this.world; this.sky.set('gold', true); }
    this.mode = 'title'; document.body.classList.remove('playing'); const p = this.world.d.p; p.x = 46.75; p.y = 3; p.ground = true; for (const e of this.world.d.ents) if (e.k === 'murk') e.on = false; this.sky.set('gold', true); this.audio.play('title'); this.ui.show('title'); this.hero.scarf.init = false; this.c.s = 46;
  }
  start(i) {
    this.build(i); this.mode = 'play'; document.body.classList.add('playing'); this.ui.show('hud'); this.ui.cache = {}; this.ui.card(i); this.audio.play(SONG[i]); this.input.clear(); this.intro = i === 3 ? 0 : 2.6; if (i === 3) this.audio.fx('roar');
  }
  action(a, d = {}) {
    if (this.busy) return;
    switch (a) {
      case 'start': return void this.wipe(() => this.start(Math.min(this.prog.unlocked, 3)));
      case 'play': return void this.wipe(() => this.start(+d.i));
      case 'chapters': this.ui.chapters(this.prog); this.ui.show('chapters'); break;
      case 'settings': this.prev = this.ui.state; this.ui.show('settings'); break;
      case 'closeSettings': this.ui.show(...this.prev.split(',')); break;
      case 'title': if (this.mode === 'title') this.ui.show('title'); else this.wipe(() => this.title()); break;
      case 'quit': this.audio.pause(false); this.wipe(() => this.title()); break;
      case 'pause': if (this.mode === 'play' && !this.world.d.finished) { this.mode = 'pause'; this.audio.pause(true); this.ui.show('hud', 'pause'); } break;
      case 'resume': this.mode = 'play'; this.audio.pause(false); this.ui.show('hud'); this.input.clear(); break;
      case 'retry': this.action('resume'); this.wipe(() => { this.world.respawn(); }); break;
      case 'replay': this.wipe(() => this.start(this.li)); break;
      case 'next': this.wipe(() => this.start(Math.min(3, this.li + 1))); break;
    }
  }

  // ---------------------------------------------------------------- 主循环
  run() { let last = performance.now(), acc = 0, n = 0; const loop = (now) => { if (this.test) return; requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (this.mode === 'boot') return; this.frame(Math.min(0.05, raw)); if (this.qSet === 'auto' && !document.hidden && raw < 0.25) { acc += raw; if (++n >= 90) { const a = acc / n; if (a > 0.0215) { if (this.scaleQ > 0.75) this.scaleQ -= 0.15; else if (this.autoQ > 0) { this.autoQ--; this.scaleQ = 1; } this.resize(); } acc = n = 0; } } }; requestAnimationFrame(loop); }

  frame(dt, still) {
    this.input.poll(); if (this.mode === 'play' && this.input.hit('pause')) this.action('pause'); else if (this.mode === 'pause' && this.input.hit('pause')) this.action('resume');
    if (this.mode === 'play' && this.input.hit('retry') && !this.busy && !this.world.d.p.dead) this.action('retry');
    const W = this.world; let sdt = dt * this.rate;
    if (this.mode === 'pause') sdt = 0;
    if (this.mode === 'play' && !still && this.tape) { // 录像回放：逐子步严格复现求解器
      const inp = this.tape(W), n = Math.max(1, Math.round(sdt / STEP)); for (let i = 0; i < n; i++) W.step(STEP, { ...inp, jumpP: inp.jumpP && !i, dashP: inp.dashP && !i, downP: false }); for (const e of W.ev) this.event(e); W.ev.length = 0; this.intro = 0; this.flow(dt);
    } else if (this.mode === 'play' && !still) {
      const bp = this.audio.beatPos(); if (bp !== null && bp > 0 && this.level.id === 1 && !this.test) { let e = (((bp - W.d.beat) % 8) + 12) % 8 - 4; W.d.beat += Math.abs(e) > 0.6 ? e : e * Math.min(1, dt * 3); }
      const inp = this.input.read(); if (inp.jumpP) this.pj = 1; if (inp.dashP) this.pd = 0.12; if (inp.downP) this.pw = 1;
      if (this.busy || this.intro > 1.6) { inp.x = 0; this.pj = this.pd = this.pw = 0; }
      const n = Math.max(1, Math.ceil(sdt / STEP - 1e-6)), h = sdt / n;
      for (let i = 0; i < n; i++) { const live = W.d.freeze <= 0; const useDash = this.pd > 0 && W.d.p.dashOk && W.d.p.dcool <= 0; W.step(h, { x: inp.x, y: inp.y, jump: inp.jump, jumpP: !!this.pj, dashP: live && useDash, downP: live && !!this.pw }); if (live) { this.pj = this.pw = 0; if (useDash) this.pd = 0; } }
      this.pd = Math.max(0, (this.pd || 0) - dt); if (W.d.freeze <= 0) this.pw = 0;
      this.intro = Math.max(0, (this.intro || 0) - dt);
      for (const e of W.ev) this.event(e); W.ev.length = 0;
      this.flow(dt);
    }
    if (this.mode === 'title') W.d.t += dt;
    this.t += sdt; U.uTime.value += sdt; const bt = W.d.beat % 1; U.uBeat.value = Math.pow(1 - bt, 3);
    this.view(sdt, dt); this.post.g.uTime.value = this.t; this.r.info.reset(); this.post.render(this.scene, this.cam, U.uSunDir.value);
  }

  flow(dt) {
    const d = this.world.d, p = d.p;
    let m = 0; this.level.moods.forEach((q, i) => { if (p.x >= q.x) m = i; }); if (m !== this.moodI && !this.reborn) { this.moodI = m; this.sky.set(this.level.moods[m].name); }
    const hint = this.level.hints.find((h) => p.x > h.x0 && p.x < h.x1); this.ui.hintEl.classList.toggle('top', !!d.boss); this.ui.hint(d.finished || this.intro > 0.4 || (d.boss && d.clock > 14) ? null : hint?.text); this.ui.hud(d, d.boss);
    if (d.finished) {
      this.goalT += dt; if (this.goalT > (this.li === 3 ? 6 : 3.4) && !this.shown) { this.shown = true; const o = this.prog.levels[this.li] || {}, best = !o.best || d.clock < o.best; this.prog.levels[this.li] = { best: best ? d.clock : o.best, stars: Math.max(o.stars || 0, d.stars), cores: d.cores.map((c, i) => c || !!o.cores?.[i]) }; this.prog.unlocked = Math.max(this.prog.unlocked, Math.min(3, this.li + 1)); this.save(); this.mode = 'result'; if (this.li === 3) { this.ui.ending(this.prog); this.ui.show('end'); } else { this.ui.result(this.li, d, best && !!o.best); this.ui.show('result'); } }
    } else { this.shown = false; this.goalT = 0; }
  }

  P(e, z = 0) { return this.stage.path.map(e.x, e.y, z, this.tmp), this.tmp; }
  event(e) {
    const fx = this.fx, a = this.audio, H = this.hero, p = this.P(e), th = this.level.theme, dust = th === 'cave' ? '#5a78b0' : th === 'meadow' ? '#e8dcc0' : '#d8c0b0'; const sh = (v) => (this.shake = Math.max(this.shake, v));
    switch (e.t) {
      case 'jump': a.fx(e.big ? 'bigjump' : 'jump'); H.punch(e.big ? 0.8 : 0.5); fx.burst(p, { n: 7, v: 2.2, up: 0.6, size: 0.42, grow: 1.7, life: 0.4, color: dust, a: 0.55, smoke: 1 }); if (e.big) fx.ring(p, '#ffd080', 1.6); break;
      case 'walljump': a.fx('walljump'); H.punch(0.4); fx.burst(p, { n: 8, v: 2.5, size: 0.35, grow: 1.6, life: 0.35, color: dust, a: 0.6, smoke: 1 }); break;
      case 'land': a.fx('land', e); H.punch(-Math.min(1, e.v * 0.05)); fx.burst(p, { n: Math.min(12, e.v * 0.6), v: 2.8, up: 0.3, size: 0.4, grow: 1.8, life: 0.42, color: dust, a: 0.5, smoke: 1 }); if (th === 'meadow' && e.v > 9) fx.burst(p, { n: 6, v: 2.6, up: 2.2, g: 7, size: 0.15, grow: 1, life: 0.8, color: ['#8fc84a', '#c8e070'], solid: 1, kind: 5, spin: 14 }); break;
      case 'skid': if (Math.random() < 0.5) fx.burst(p, { n: 2, v: 1.4, up: 0.8, size: 0.36, grow: 1.6, life: 0.35, color: dust, a: 0.5, smoke: 1 }); break;
      case 'dash': a.fx('dash'); H.punch(-0.2); this.dashK = 1; fx.ring(p, '#ffb860', 1.5, 0.35); fx.burst(p, { n: 16, v: 5, size: 0.24, life: 0.45, color: ['#ffd27a', '#ff8a4a', '#fff4d0'], k: 2, kind: 3 }); sh(0.12); break;
      case 'slamStart': a.fx('slamStart'); break;
      case 'slam': a.fx('slam'); sh(0.5); H.punch(-1.4); fx.ring(p, '#ffe0a0', 3.2, 0.4); fx.burst(p, { n: 22, v: 7, up: 0.8, size: 0.55, grow: 2, life: 0.55, color: dust, a: 0.6, smoke: 1 }); fx.burst(p, { n: 14, v: 6, up: 3, g: 12, size: 0.2, life: 0.6, color: ['#ffd27a', '#fff'], k: 2 }); break;
      case 'star': a.fx('star'); fx.burst(p, { n: 7, v: 3.2, size: 0.24, life: 0.45, color: ['#ffe48a', '#ffb84a', '#fff8e0'], k: 2, kind: 3 }); fx.ring(p, '#ffd070', 0.8, 0.25, 1); break;
      case 'core': a.fx('core'); this.flash = 0.35; sh(0.2); fx.ring(p, '#fff0c0', 4, 0.8, 2.4); fx.burst(p, { n: 60, v: 9, size: 0.32, life: 1.1, color: ['#ffe48a', '#8ad8ff', '#ffb0e0', '#fff'], k: 2.4, kind: 3, drag: 3 }); break;
      case 'dashc': a.fx('dashc'); fx.ring(p, '#6affe0', 1.6, 0.35); fx.burst(p, { n: 14, v: 5, size: 0.22, life: 0.5, color: ['#6affe0', '#d0fff4'], k: 2 }); break;
      case 'heal': a.fx('heal'); fx.burst(p, { n: 16, v: 2, up: 2.5, size: 0.28, life: 0.9, color: ['#ffb050', '#ffe8a0'], k: 2 }); break;
      case 'kill': a.fx('kill', { n: this.world.d.p.combo }); sh(e.how === 'dash' ? 0.3 : 0.2); H.punch(0.6); fx.burst(p, { n: 16, v: 6, size: 0.5, grow: 0.4, life: 0.5, color: ['#3a2a6a', '#6a4ab0'], a: 0.9, smoke: 1 }); fx.burst(p, { n: 14, v: 7, size: 0.26, life: 0.5, color: ['#c89aff', '#ffe07a', '#fff'], k: 2, kind: 3 }); fx.ring(p, '#d8b0ff', 2, 0.3); break;
      case 'shatter': a.fx('shatter'); sh(0.45); this.flash = 0.12; for (let i = 0; i < 5; i++) { const q = { x: p.x, y: p.y + (i / 5 - 0.4) * e.h, z: p.z }; fx.burst(q, { n: 9, v: 9, up: 2, g: 16, size: 0.42, grow: 0.5, life: 0.9, color: ['#ff9ad8', '#b06aff', '#ffd0f0'], solid: 1, kind: 3, spin: 16 }); fx.burst(q, { n: 6, v: 6, size: 0.4, life: 0.5, color: ['#ff8ae0', '#c08aff'], k: 2 }); } break;
      case 'spring': a.fx('spring'); H.punch(1.4); fx.ring(p, '#ffd0a0', 2, 0.35); fx.burst(p, { n: 12, v: 4, up: 3, size: 0.24, life: 0.6, color: ['#ffc08a', '#fff'], k: 1.6 }); break;
      case 'crack': a.fx('crack'); fx.burst(p, { n: 6, v: 1.6, g: 9, size: 0.2, grow: 0.6, life: 0.5, color: dust, solid: 1 }); break;
      case 'crumble': a.fx('crumble'); fx.burst(p, { n: 12, v: 2.4, g: 10, spread: 0.9, sy: 0.2, size: 0.4, grow: 1.2, life: 0.7, color: dust, a: 0.6, smoke: 1 }); break;
      case 'check': a.fx('check'); p.y += 1.6; fx.burst(p, { n: 26, v: 4.5, up: 1, size: 0.28, life: 0.9, color: ['#ffc060', '#fff0c0'], k: 2.2, kind: 3 }); fx.ring(p, '#ffc870', 2.6, 0.5); break;
      case 'moverGo': if (this.level.ents[e.id]?.isWhale) { a.fx('whale'); sh(0.25); } break;
      case 'hurt': a.fx('hurt'); sh(0.7); this.hurtK = 1; H.punch(-1); fx.burst(p, { n: 16, v: 7, size: 0.3, life: 0.5, color: ['#ff6a7a', '#ffd0b0'], k: 2 }); break;
      case 'die': a.fx('die'); sh(0.6); this.hurtK = 0.8; fx.burst(p, { n: 26, v: 8, size: 0.32, life: 0.9, color: ['#ffb050', '#ff7a6a', '#fff'], k: 2, kind: 3 }); if (!this.test) { setTimeout(() => { this.irisAt(); this.iris.classList.remove('open'); }, 420); } break;
      case 'respawn': H.scarf.init = false; this.c.s = e.x + 1; this.c.y = e.y + 1.2; this.c.hd = this.stage.path.frame(e.x).h; this.sky.camDir = this.c.hd; this.frame0 = 1; setTimeout(() => { this.irisAt(); this.iris.classList.add('open'); }, 60); this.audio.fx('dashc'); break;
      case 'orb': a.fx('orb'); break; case 'orbPop': a.fx('orbPop'); fx.burst(p, { n: e.big ? 30 : 10, v: e.big ? 10 : 4, size: 0.34, life: 0.45, color: ['#ff6ad0', '#ffd0f0'], k: 2 }); break;
      case 'reflect': a.fx('reflect'); sh(0.35); this.flash = 0.18; fx.ring(p, '#ffe0a0', 2.6, 0.35, 2.4); fx.burst(p, { n: 20, v: 9, size: 0.28, life: 0.45, color: ['#ffd070', '#fff'], k: 2.4, kind: 3 }); break;
      case 'tideStart': a.fx('tide'); a.play('chase'); sh(1); break;
      case 'tideEnd': a.play('cave'); break;
      case 'goal': this.goal(e, p); break;
      case 'boss': if (e.st === 'swoop' || e.st === 'rage') { a.fx('roar'); if (e.st === 'rage') { sh(0.8); fx.ring(p, '#ff6ad0', 8, 0.8, 2); } } if (e.st === 'stun') a.fx('bosshit'); if (e.st === 'dying') { this.rate = 0.35; setTimeout(() => (this.rate = 1), 1400); a.stop(); this.flash = 0.6; } break;
      case 'bossTell': a.fx('tell'); a.fx('tell', {}); break; case 'tell': a.fx('tell'); break;
      case 'bossHit': a.fx('bosshit'); sh(0.6); fx.burst(p, { n: 40, v: 13, size: 0.4, life: 0.6, color: ['#ffd070', '#ff8ad0', '#fff'], k: 2.2, kind: 3 }); break;
      case 'bossPound': a.fx('boom'); sh(1.1); fx.ring(p, '#ff8ad0', 6, 0.5, 2); fx.burst(p, { n: 34, v: 12, up: 1, size: 0.8, grow: 2, life: 0.7, color: '#b098c0', a: 0.6, smoke: 1 }); break;
      case 'bossFall': a.fx('boom'); sh(0.9); fx.burst(p, { n: 30, v: 10, up: 1, size: 0.8, grow: 2, life: 0.8, color: '#b098c0', a: 0.6, smoke: 1 }); break;
      case 'bossHurt': a.fx('boom'); a.fx('core'); sh(1.2); this.flash = 0.7; fx.ring(p, '#fff0c0', 9, 0.8, 3); fx.burst(p, { n: 90, v: 17, size: 0.45, life: 1.2, color: ['#ffe48a', '#ff8ad0', '#8ad8ff', '#fff'], k: 2.4, kind: 3, drag: 2.4 }); break;
      case 'bossDead': a.fx('boom'); a.fx('goal'); sh(1.6); this.flash = 1; this.reborn = true; this.sky.set('reborn'); for (let i = 0; i < 4; i++) fx.ring(p, ['#ffe48a', '#8ad8ff', '#ff9ad8', '#fff'][i], 9 + i * 7, 0.9 + i * 0.3, 1.1); fx.burst(p, { n: 340, v: 26, up: 5, size: 0.55, life: 4.5, color: ['#ffe48a', '#8ad8ff', '#ffb0e0', '#fff'], k: 2.6, kind: 3, drag: 1.5, grow: 0.4 }); break;
      case 'featherHit': fx.burst(p, { n: 8, v: 4, up: 1, size: 0.4, grow: 1.5, life: 0.4, color: '#c890d8', a: 0.6, smoke: 1 }); sh(0.15); break;
    }
  }
  goal(e, p) {
    if (e.boss) { this.audio.play('end'); return; }
    this.audio.stop(); this.audio.fx('goal'); this.fx.ring(p, '#ffe0a0', 5, 0.8, 2); setTimeout(() => { this.stage.lit = true; this.flash = 0.55; this.shake = 0.6; this.audio.fx('boom'); const b = this.stage.beaconPos; for (let i = 0; i < 3; i++) this.fx.ring(b, '#ffd890', 8 + i * 8, 0.9 + i * 0.3, 2.2); this.fx.burst(b, { n: 160, v: 18, size: 0.42, life: 2.4, color: ['#ffe48a', '#ffb84a', '#fff', '#8ad8ff'], k: 2.4, kind: 3, drag: 1.8 }); this.audio.play('title'); }, this.test ? 0 : 750);
  }

  // ---------------------------------------------------------------- 画面
  view(dt, rdt) {
    const W = this.world, d = W.d, p = d.p, S = this.stage, c = this.c, path = S.path, L = this.level; const hx = path.map(p.x, p.y, 0, this.hp); U.uHero.value.copy(this.hp);
    const title = this.mode === 'title', won = d.finished;
    if (title) { this.hp.y -= 0.02; }
    this.hero.root.position.copy(this.hp); if (dt > 0) this.hero.update(dt, p, hx, { win: won && this.goalT > 0.25, sit: title, dark: L.theme === 'cave' });
    if (this.mode === 'play' && dt > 0) {
      this.tmp.copy(this.hp); this.tmp.y += 0.75; this.fx.trail.push(this.tmp, 0, 0, p.dash > 0 || p.slam > 0.12);
      if (p.dash > 0) { this.fx.burst(this.tmp, { n: 2, v: 1.5, size: 0.24, life: 0.5, color: ['#ffd27a', '#fff4d0'], k: 2, kind: 3 }); }
      if (p.ground && Math.abs(p.vx) > 5) { this.stepD += Math.abs(p.vx) * dt; if (this.stepD > 1.45) { this.stepD = 0; this.audio.fx('step'); this.fx.burst(this.hp, { n: 2, v: 0.8, up: 0.6, size: 0.28, grow: 1.8, life: 0.4, color: L.theme === 'cave' ? '#4ad8d0' : '#e8dcc0', a: 0.4, smoke: 1 }); } }
      if (p.slide && Math.random() < dt * 30) { this.tmp.copy(this.hp); this.tmp.y += 0.4; this.fx.burst(this.tmp, { n: 1, v: 0.6, up: 1, size: 0.3, grow: 1.7, life: 0.4, color: '#e8dcc8', a: 0.5, smoke: 1 }); }
    }
    // 镜头
    let z = { dist: 18, h: 2.6, yaw: 0 }, arena = false; for (const q of L.cams) if (p.x >= q.x0 && p.x <= q.x1) { z = { ...z, ...q }; arena = q.arena; }
    let ts = p.x + p.face * 1.5 + Math.max(-2.4, Math.min(2.4, p.vx * 0.22)) + (z.look || 0), ty = p.y + 1.15, k = 1;
    if (arena) { const b = d.boss; ts = lerp(22, p.x, 0.45) + (b && b.st !== 'gone' ? (b.x - 22) * 0.12 : 0); ty = Math.max(2.4, p.y * 0.4 + 3.0); z.yaw = (p.x - 22) * 0.008; if (b?.st === 'intro') { ty = 4.8; z.dist = 27; } if (b?.st === 'dying' || (b?.st === 'gone')) { ty = 5.5; z.dist = 20 + b.t * 1.5; } }
    if (won) { ts = p.x + (arena ? 0 : 3.2); ty = p.y + (arena ? 5 : 3.6 + Math.min(3, this.goalT)); z.dist = arena ? 24 : 17 + this.goalT * 1.1; z.yaw = 0.12 + Math.sin(this.goalT * 0.18) * 0.32; z.h = 0.4; k = 0.35; }
    if (p.dead > 0) { ts = c.s; ty = c.y; }
    if (title) { ts = 45.5 + Math.sin(this.t * 0.11) * 0.2; ty = 3.75; z = { dist: 7.4 + Math.sin(this.t * 0.17) * 0.4, h: 0.55, yaw: -0.3 + Math.sin(this.t * 0.09) * 0.07 }; k = 3; if (innerWidth / innerHeight < 1) ts = 47; }
    if (this.intro > 0) { const u = Math.min(1, this.intro / 2.6), e = u * u * (3 - 2 * u); z.dist += e * 17; z.yaw += e * 0.75; z.h += e * 6; ty += e * 2; }
    if (this.mode === 'pause') k = 0;
    const f = rdt * k; c.s = lerp(c.s, ts, damp(5.2, f)); const vy = ty - c.y; c.y = lerp(c.y, ty, damp(p.ground || Math.abs(vy) > 3.2 || won || arena || title ? 5.5 : 2.4, f)); c.dist = lerp(c.dist, z.dist, damp(this.intro > 0 ? 9 : 1.8, f)); c.h = lerp(c.h, z.h, damp(this.intro > 0 ? 9 : 1.8, f)); c.yaw = lerp(c.yaw, z.yaw, damp(this.intro > 0 ? 9 : 1.5, f));
    if (title && !this.tInit) { c.s = ts; c.y = ty; c.dist = z.dist; c.h = z.h; c.yaw = z.yaw; this.tInit = true; } if (!title) this.tInit = false;
    const o = {}, hh = path.map(c.s, c.y, 0, o); c.hd += angDiff(hh, c.hd) * damp(6, f || 0); const a = c.hd + c.yaw, asp = Math.max(1, 1.55 / this.cam.aspect), D = c.dist * (this.cam.fov > 40 ? 0.95 : asp);
    this.shake = Math.max(0, this.shake - rdt * 2.4); const s2 = this.shake * this.shake, tt = this.t * 31; const ox = (Math.sin(tt * 1.3) + Math.sin(tt * 2.7)) * s2 * 0.28, oy = (Math.sin(tt * 1.7 + 2) + Math.cos(tt * 2.3)) * s2 * 0.28;
    this.cam.position.set(o.x + Math.sin(a) * D + Math.cos(a) * ox, c.y + c.h + oy, o.z + Math.cos(a) * D - Math.sin(a) * ox); this.cam.lookAt(o.x + Math.cos(a) * ox, c.y + (title ? 0.1 : 0.5) + oy * 0.6, o.z - Math.sin(a) * ox); this.cam.rotateZ(ox * 0.02); this.cam.updateMatrixWorld();
    this.post.focus = this.cam.position.distanceTo(this.hp); this.post.dof = title ? 1 : 0.9;
    // 屏幕效果
    this.dashK = Math.max(0, this.dashK - rdt * 4.2); this.hurtK = Math.max(0, this.hurtK - rdt * 1.9); this.flash = Math.max(0, this.flash - rdt * 1.7); const g = this.post.g; g.uDash.value = this.dashK; g.uHurt.value = this.hurtK; g.uFlash.value = this.flash * this.flash; g.uDesat.value = lerp(g.uDesat.value, p.dead > 0 ? 0.7 : this.mode === 'pause' ? 0.5 : 0, damp(7, rdt)); this.tmp.copy(this.hp).project(this.cam); g.uCenter.value.set(this.tmp.x * 0.5 + 0.5, this.tmp.y * 0.5 + 0.55);
    this.sky.update(rdt, this.hp, c.hd); S.update(this.t, dt, this.hp, hx); this.fx.update(dt);
    if (L.theme !== 'cave') this.sky.sea.position.y = Math.min(this.sky.sea.position.y, 0);
  }
}

const game = (window.__game = new Game());
(async () => {
  await document.fonts.load('40px "ZCOOL XiaoWei"', '星帽工匠点亮群星').catch(() => {}); await wait(30);
  game.build(0); game.title(); game.frame(1 / 60, true); game.warm(); await wait(50); game.run(); document.getElementById('boot')?.classList.add('off'); game.iris.classList.add('open');
})();
