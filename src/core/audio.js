// 全部音乐与音效由 WebAudio 实时合成，没有任何采样文件。曲子为本作原创。
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 旋律：每个字符一个十六分音符。'.'=延续/休止，数字与字母=音阶级数
const DEG = '0123456789abcdef';
const SONGS = {
  title: { bpm: 76, root: 62, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, 2, 7, 11]], mel: ['5...7...8.....7.', '4.......2...4...', '5...7...9.....8.', '7...............'], lead: 'bell', pad: 0.9, bass: 0.35, arp: 0.35, drum: 0 },
  meadow: { bpm: 112, root: 62, scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [7, 11, 14, 17], [0, 4, 7, 14], [-3, 0, 4, 9], [2, 5, 9, 12], [7, 11, 14, 17]],
    mel: ['4..6..7.9...7...', '8..7..5.7.......', '9..8..7.4...5...', '6..4..2.4.......', '4..6..7.b...9...', 'b..9..8.7...4...', '5.7.8...a..9..8.', '6...7...6...4...'], lead: 'pluck', pad: 0.5, bass: 0.8, arp: 0.5, drum: 0.75, swing: 0.06 },
  cave: { bpm: 100, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 3, 7, 10], [0, 3, 7, 14], [-4, 0, 3, 7], [-2, 2, 5, 9]], mel: ['7.....4.....2...', '........4.5.7...', '9.....7.....5...', '....4...5...6...', '7.....b.....9...', '....7...5.7.....', '9...7...5...4...', '6.......4.......'], lead: 'bell', pad: 0.7, bass: 0.8, arp: 0.7, drum: 0.7, beatFx: 1 },
  chase: { bpm: 100, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], chords: [[0, 3, 7, 12], [0, 3, 7, 12], [-4, 0, 3, 8], [-2, 2, 5, 10]], mel: ['7.7.9.7.b...9.7.', '7.7.9.7.5...4...', '9.9.b.9.c...b.9.', '8.8.a.8.6...5...'], lead: 'saw', pad: 0.6, bass: 1, arp: 0.9, drum: 1, double: 1 },
  tower: { bpm: 124, root: 60, scale: [0, 2, 3, 5, 7, 9, 10], chords: [[0, 3, 7, 10], [5, 9, 12, 15], [-2, 2, 5, 9], [3, 7, 10, 14], [0, 3, 7, 14], [5, 9, 12, 17], [-4, 0, 3, 7], [-5, -1, 2, 7]],
    mel: ['4.4.7..6..4.2...', '3..5..7.9...7...', '6.6.8..7..5.3...', '4..6..9.b...9...', '7.7.b..9..7.4...', 'a..9..7.5...7...', '9.8.7.5.4...2...', '3...4...6...8...'], lead: 'pluck', pad: 0.5, bass: 0.85, arp: 0.65, drum: 0.85, clock: 1 },
  boss: { bpm: 140, root: 55, scale: [0, 2, 3, 5, 7, 8, 11], chords: [[0, 3, 7, 12], [0, 3, 8, 12], [-4, 0, 3, 8], [-5, -1, 2, 7], [5, 8, 12, 15], [0, 3, 7, 12], [-4, 0, 3, 8], [-1, 2, 5, 7]],
    mel: ['7.....7.8.7.4...', '7.....7.9...8...', 'c.b.9...7.8.9...', '8...6...4...6...', 'a.....a.b.a.7...', '9.8.7...4...7...', '9.9.b.9.c...e...', 'd...b...8...6...'], lead: 'saw', pad: 0.7, bass: 1, arp: 0.8, drum: 1, double: 1 },
  end: { bpm: 84, root: 62, scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 4, 7, 11], [7, 11, 14, 17], [-3, 0, 4, 7], [5, 9, 12, 16]], mel: ['7...8...9.....b.', '9...8...6.......', '7...9...b.....c.', 'b...9...7.......'], lead: 'bell', pad: 1, bass: 0.5, arp: 0.5, drum: 0.25 },
};

export class Audio {
  constructor() { this.ok = false; this.vol = { music: 0.75, sfx: 0.85 }; this.song = null; this.combo = 0; this.comboT = 0; }

  unlock() {
    if (this.ok) { if (this.ctx.state === 'suspended' && !this.paused) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC({ latencyHint: 'interactive' }));
    this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.master.connect(comp); comp.connect(c.destination); this.master.gain.value = 0.85;
    this.mus = c.createGain(); this.duck = c.createGain(); this.lpf = c.createBiquadFilter(); this.lpf.type = 'lowpass'; this.lpf.frequency.value = 18000; this.mus.connect(this.duck); this.duck.connect(this.lpf); this.lpf.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(2.6, 2.4); const rg = c.createGain(); rg.gain.value = 0.55; this.rev.connect(rg); rg.connect(this.master);
    this.mr = c.createGain(); this.mr.gain.value = 0.34; this.lpf.connect(this.mr); this.mr.connect(this.rev); this.sr = c.createGain(); this.sr.gain.value = 0.22; this.sfx.connect(this.sr); this.sr.connect(this.rev);
    this.dly = c.createDelay(1); this.dg = c.createGain(); this.dg.gain.value = 0.32; this.dly.connect(this.dg); this.dg.connect(this.dly); this.dly.connect(this.duck);
    const n = c.sampleRate, b = (this.noise = c.createBuffer(1, n, n)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.ok = true; this.setVol(); if (this.want) this.play(this.want);
    this.timer = setInterval(() => this.tick(), 25);
  }
  impulse(len, k) { const c = this.ctx, n = c.sampleRate * len, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, k) * (i < 400 ? i / 400 : 1); } return b; }
  setVol() { if (!this.ok) return; const t = this.ctx.currentTime; this.mus.gain.setTargetAtTime(this.vol.music * 0.8, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); }
  pause(p) { this.paused = p; if (!this.ok) return; const t = this.ctx.currentTime; this.lpf.frequency.setTargetAtTime(p ? 420 : 18000, t, 0.08); }

  play(name) {
    this.want = name; if (!this.ok) return;
    if (this.song === name) return;
    this.song = name; this.S = SONGS[name]; this.stepN = 0; const t = this.ctx.currentTime;
    this.mus.gain.cancelScheduledValues(t); this.mus.gain.setTargetAtTime(0.0001, t, 0.09); this.mus.gain.setTargetAtTime(this.vol.music * 0.8, t + 0.42, 0.1);
    this.t0 = t + 0.45; this.next = this.t0; this.dly.delayTime.setValueAtTime(Math.min(0.95, (60 / this.S.bpm) * 0.75), t);
  }
  stop() { this.want = null; if (!this.ok) return; this.song = null; this.S = null; this.mus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25); }
  /** 当前音乐拍位（供节拍地台对齐） */
  beatPos() { return this.ok && this.S && this.ctx.state === 'running' && !this.paused ? ((this.ctx.currentTime - this.t0) * this.S.bpm) / 60 : null; }

  tick() {
    if (!this.S || this.ctx.state !== 'running') return;
    const sp = 60 / this.S.bpm / 4; if (this.next < this.ctx.currentTime - 0.3) { const k = Math.ceil((this.ctx.currentTime - this.next) / sp); this.stepN += k; this.next += k * sp; }
    while (this.next < this.ctx.currentTime + 0.14) { this.seq(this.stepN, this.next + (this.stepN % 2 ? (this.S.swing || 0) * sp * 2 : 0), sp); this.stepN++; this.next += sp; }
  }
  seq(n, t, sp) {
    const S = this.S, st = n % 16, bar = Math.floor(n / 16), ch = S.chords[bar % S.chords.length], R = S.root, sec = Math.floor(bar / 8) % 4;
    if (st === 0 && S.pad) this.pad(ch.map((c) => R + c), t, sp * 16, S.pad);
    if (S.bass) { const pat = S.double ? [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0] : [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]; if (pat[st]) this.bass(R - 24 + ch[0] + (st === 10 && !S.double ? 7 : st === 13 ? 12 : 0), t, sp * (S.double ? 1.2 : 3), S.bass); }
    if (S.arp && (sec !== 3 || S.double)) { const seq = [0, 2, 1, 3, 2, 1, 3, 2], k = seq[(st + bar) % 8]; if (st % 2 === 0 || S.double || sec === 2) this.pluck(R + 12 + ch[k % ch.length], t, sp * 2, S.arp * (st % 4 === 0 ? 0.085 : 0.05), 2600, true); }
    const m = S.mel[bar % S.mel.length], c = m[st];
    if (c !== '.' && (sec !== 0 || S.drum < 0.5 || S.double || bar % 8 > 3 || bar < 4)) { let len = 1; while (st + len < 16 && m[st + len] === '.') len++; const d = DEG.indexOf(c), sc = S.scale, note = R + sc[d % sc.length] + 12 * Math.floor(d / sc.length); this.lead(S.lead, note, t, sp * Math.min(len, 6), 0.15); if (sec === 2) this.lead('bell', note + 12, t + sp * 0.03, sp * 2, 0.045); }
    if (S.drum) {
      const D = S.drum; const fill = bar % 8 === 7 && st >= 12;
      if (st % 8 === 0 || (S.double && st % 4 === 0) || (st === 10 && sec % 2)) this.kick(t, D); if (st === 4 || st === 12 || (fill && st % 1 === 0)) this.snare(t, D * (fill && st !== 12 ? 0.5 : 0.9));
      if (st % 2 === 0) this.hat(t, D * (st % 4 === 2 ? 0.5 : 0.24), st % 8 === 6 ? 0.12 : 0.035); else if (S.double) this.hat(t, D * 0.15, 0.025);
    }
    if (S.beatFx) { if (st % 4 === 0) { const b = Math.floor(n / 4) % 8; this.fm(R + 24 + (b < 4 ? 0 : 7), t, 0.14, b % 4 === 0 ? 0.09 : 0.03, 3.5, 2); } }
    if (S.clock && st % 4 === 0) this.click(t, st % 8 === 0 ? 2400 : 1800, 0.06);
  }

  env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  osc(type, f, t, dur, dest, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
  g(dest) { const g = this.ctx.createGain(); g.connect(dest); return g; }
  f(type, fr, q, dest) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q; f.connect(dest); return f; }
  nz(t, dur, dest, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; s.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05); return s; }

  pad(ns, t, d, v) { const g = this.g(this.mus), f = this.f('lowpass', 500, 0.6, g); f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1300, t + d * 0.5); f.frequency.linearRampToValueAtTime(500, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.036 * v, t + d * 0.25); g.gain.setValueAtTime(0.036 * v, t + d * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + d * 1.12); for (const n of ns) { this.osc('sawtooth', mtof(n), t, d * 1.12, f, -7); this.osc('sawtooth', mtof(n), t, d * 1.12, f, 8); this.osc('sine', mtof(n - 12), t, d * 1.12, f); } }
  bass(n, t, d, v) { const g = this.g(this.mus), f = this.f('lowpass', 380, 5, g); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(160, t + d); this.env(g, t, 0.008, 0.24 * v, d); this.osc('sawtooth', mtof(n), t, d, f); this.osc('sine', mtof(n), t, d, g); }
  pluck(n, t, d, v, cut = 3000, dl) { const g = this.g(this.mus), f = this.f('lowpass', cut, 2, g); f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(400, t + d); if (dl) g.connect(this.dly); this.env(g, t, 0.004, v, d); this.osc('triangle', mtof(n), t, d, f); this.osc('square', mtof(n), t, d, f, 4).detune.value = 5; }
  fm(n, t, d, v, ratio = 3.01, idx = 3, dest = this.mus) { const c = this.ctx, g = this.g(dest); this.env(g, t, 0.003, v, d); const o = this.osc('sine', mtof(n), t, d, g), mg = c.createGain(); mg.gain.setValueAtTime(mtof(n) * idx, t); mg.gain.exponentialRampToValueAtTime(1, t + d * 0.6); mg.connect(o.frequency); this.osc('sine', mtof(n) * ratio, t, d, mg); return g; }
  lead(k, n, t, d, v) {
    if (k === 'bell') { const g = this.fm(n + 12, t, d * 1.8 + 0.5, v * 0.75, 2, 1.1); g.connect(this.dly); this.fm(n, t, d * 1.5 + 0.4, v * 0.45, 1, 0.6); }
    else if (k === 'pluck') { this.pluck(n + 12, t, d + 0.25, v * 0.95, 4200, true); this.fm(n + 12, t, d + 0.2, v * 0.35, 4, 0.7); }
    else { const g = this.g(this.mus), f = this.f('lowpass', 2600, 2, g); g.connect(this.dly); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.42, t + 0.02); g.gain.setTargetAtTime(0.0001, t + d * 0.85, 0.06); for (const de of [-9, 0, 9]) this.osc('sawtooth', mtof(n + 12), t, d + 0.3, f, de); }
  }
  kick(t, v) { const g = this.g(this.mus); this.env(g, t, 0.002, 0.52 * v, 0.24); const o = this.osc('sine', 150, t, 0.26, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); this.duck.gain.setValueAtTime(0.8, t); this.duck.gain.linearRampToValueAtTime(1, t + 0.18); }
  snare(t, v) { const g = this.g(this.mus), f = this.f('bandpass', 1900, 0.7, g); this.env(g, t, 0.001, 0.2 * v, 0.15); this.nz(t, 0.18, f); const q = this.g(this.mus); this.env(q, t, 0.001, 0.12 * v, 0.09); this.osc('triangle', 200, t, 0.1, q); }
  hat(t, v, d) { const g = this.g(this.mus), f = this.f('highpass', 7800, 0.7, g); this.env(g, t, 0.001, 0.12 * v, d); this.nz(t, d, f); }
  click(t, fr, v) { const g = this.g(this.mus); this.env(g, t, 0.001, v, 0.03); this.osc('square', fr, t, 0.03, g); }

  // ---------------------------------------------------------------- 音效
  tone(type, f0, f1, d, v, o = {}) { const t = this.ctx.currentTime + (o.at || 0), g = this.g(this.sfx); this.env(g, t, o.a ?? 0.004, v, d); const q = this.osc(type, f0, t, d, o.cut ? this.f('lowpass', o.cut, 1, g) : g); q.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); }
  hiss(type, f0, f1, d, v, o = {}) { const t = this.ctx.currentTime + (o.at || 0), g = this.g(this.sfx), f = this.f(type, f0, o.q ?? 1, g); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); this.env(g, t, o.a ?? 0.004, v, d); this.nz(t, d, f); }
  fx(name, o = {}) {
    if (!this.ok || this.ctx.state !== 'running') return; const now = this.ctx.currentTime, B = (n, at, d, v, r = 2, i = 1.4) => this.fm(n, now + at, d, v, r, i, this.sfx);
    switch (name) {
      case 'jump': this.tone('triangle', 260, 620, 0.16, 0.2); this.hiss('bandpass', 700, 1800, 0.12, 0.05); break;
      case 'bigjump': this.tone('triangle', 240, 980, 0.28, 0.24); this.hiss('bandpass', 500, 3200, 0.26, 0.1); break;
      case 'walljump': this.tone('triangle', 330, 740, 0.15, 0.2); this.hiss('highpass', 2200, 900, 0.08, 0.1); break;
      case 'step': this.hiss('bandpass', 420 + Math.random() * 260, 200, 0.05, 0.06); break;
      case 'land': this.hiss('lowpass', 700, 120, 0.12, Math.min(0.24, (o.v || 8) * 0.012)); break;
      case 'dash': this.hiss('bandpass', 900, 5200, 0.24, 0.3, { q: 1.6 }); this.tone('sawtooth', 180, 720, 0.2, 0.08, { cut: 2200 }); B(86, 0, 0.35, 0.05); break;
      case 'slamStart': this.tone('triangle', 720, 300, 0.12, 0.14); break;
      case 'slam': this.tone('sine', 150, 36, 0.34, 0.55); this.hiss('lowpass', 1800, 120, 0.3, 0.34); break;
      case 'star': { if (now - this.comboT > 0.9) this.combo = 0; this.comboT = now; const sc = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], n = 79 + sc[Math.min(this.combo++, 10)]; B(n, 0, 0.3, 0.1, 2, 0.8); B(n + 7, 0.05, 0.3, 0.05, 2, 0.6); break; }
      case 'core': [74, 78, 81, 86, 90, 93].forEach((n, i) => B(n, i * 0.075, 0.9, 0.12)); break;
      case 'dashc': B(84, 0, 0.35, 0.12); B(91, 0.06, 0.4, 0.1); break;
      case 'kill': this.hiss('bandpass', 1400, 300, 0.16, 0.26); this.tone('square', 420, 90, 0.16, 0.12, { cut: 1500 }); B(76 + Math.min(12, (o.n || 0) * 2), 0.02, 0.2, 0.08); break;
      case 'spring': this.tone('sine', 180, 860, 0.34, 0.3); this.tone('triangle', 360, 1500, 0.3, 0.1); break;
      case 'shatter': for (let i = 0; i < 9; i++) B(84 + Math.random() * 24, i * 0.022, 0.3, 0.06, 3.7, 2); this.hiss('highpass', 5200, 1800, 0.35, 0.2); break;
      case 'crack': this.hiss('bandpass', 2600, 700, 0.12, 0.16); break;
      case 'crumble': this.hiss('lowpass', 900, 120, 0.4, 0.26); break;
      case 'check': [69, 74, 78, 81].forEach((n, i) => B(n, i * 0.09, 0.8, 0.12)); break;
      case 'heal': [81, 85, 88].forEach((n, i) => B(n, i * 0.06, 0.5, 0.09)); break;
      case 'hurt': this.tone('sawtooth', 420, 90, 0.3, 0.24, { cut: 1600 }); this.hiss('lowpass', 2400, 200, 0.25, 0.3); break;
      case 'die': [0, 1, 2, 3].forEach((i) => this.tone('triangle', 520 / (1 + i * 0.28), 240 / (1 + i * 0.28), 0.24, 0.2, { at: i * 0.13 })); break;
      case 'orb': this.tone('sine', 900, 320, 0.22, 0.12); break;
      case 'reflect': B(88, 0, 0.5, 0.2, 1.5, 3); this.tone('sawtooth', 300, 1800, 0.2, 0.14, { cut: 4200 }); break;
      case 'orbPop': this.hiss('bandpass', 1600, 400, 0.12, 0.12); break;
      case 'ui': B(81, 0, 0.12, 0.07); break;
      case 'ok': B(76, 0, 0.25, 0.1); B(83, 0.07, 0.4, 0.1); break;
      case 'goal': [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => { B(n, i * 0.1, 1.8, 0.13); B(n + 12, i * 0.1 + 0.03, 1.5, 0.06); }); this.hiss('highpass', 1200, 9000, 1.4, 0.08, { a: 0.7 }); break;
      case 'roar': this.tone('sawtooth', 150, 48, 1.3, 0.34, { cut: 900, a: 0.12 }); this.tone('sawtooth', 224, 66, 1.2, 0.22, { cut: 1200, a: 0.1 }); this.hiss('bandpass', 700, 240, 1.2, 0.32, { a: 0.1 }); break;
      case 'boom': this.tone('sine', 110, 28, 0.8, 0.7); this.hiss('lowpass', 2600, 80, 0.8, 0.5); break;
      case 'bosshit': this.tone('square', 240, 70, 0.3, 0.26, { cut: 2200 }); this.hiss('bandpass', 2200, 500, 0.3, 0.34); B(67, 0, 0.6, 0.18, 1.41, 5); break;
      case 'tell': this.tone('sine', 1250, 1250, 0.09, 0.07); break;
      case 'whale': [0, 0.55].forEach((a) => { this.tone('sine', 150, 310, 0.8, 0.2, { at: a, a: 0.25 }); this.tone('sine', 226, 420, 0.75, 0.09, { at: a, a: 0.25 }); }); break;
      case 'tide': this.tone('sawtooth', 70, 42, 1.8, 0.4, { cut: 420, a: 0.35 }); this.hiss('lowpass', 300, 1200, 1.8, 0.4, { a: 0.6 }); break;
    }
  }
}
