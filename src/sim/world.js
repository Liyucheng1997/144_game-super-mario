// 纯逻辑世界：不依赖渲染，可在 Node 里直接跑（tools/solve.mjs 用它验证关卡可通关）。
import { heightAt } from './builder.js';
import { stepBoss, makeBoss } from './boss.js';

export const STEP = 1 / 120;

export const T = {
  hw: 0.34, h: 1.42,
  run: 9.4, accel: 78, decel: 92, turn: 130, airAccel: 58, airDecel: 24,
  jumpV: 17.4, gUp: 44, gHang: 27, gDown: 60, cut: 0.45, maxFall: 24,
  coyote: 0.1, buffer: 0.13,
  dashV: 24, dashT: 0.165, dashEnd: 12.5, dashCool: 0.28,
  wallSlide: 3.4, wallVx: 10.2, wallVy: 16.6, wallLock: 0.15,
  slamV: 33, maxHp: 3, inv: 1.4,
};

const DYNAMIC_SOLID = new Set(['mover', 'orbit', 'beat', 'crumble', 'wall']);
const BUCKET = 10;

export class World {
  constructor(level, opts = {}) {
    this.level = level;
    this.easy = !!opts.easy;
    this.ev = [];
    this.d = {
      t: 0, beat: 0, freeze: 0, stars: 0, heal: 0, cores: [false, false, false], deaths: 0,
      hits: 0, check: null, tide: null, finished: false, finishT: 0, clock: 0, seed: 7,
      ents: level.ents.map((e, i) => this.initEnt({ ...e, id: i })),
      p: null, boss: null,
    };
    for (const e of this.d.ents) if (e.y0 === undefined) { e.x0 = e.x; e.y0 = e.y; }
    this.buckets = new Map();
    const put = (kind, o, x0, x1) => {
      for (let b = Math.floor((x0 - 1) / BUCKET); b <= Math.floor((x1 + 1) / BUCKET); b++) {
        if (!this.buckets.has(b)) this.buckets.set(b, { terrain: [], boxes: [], plats: [], spikes: [] });
        this.buckets.get(b)[kind].push(o);
      }
    };
    for (const t of level.terrain) put('terrain', t, t.x0, t.x1);
    for (const k of ['boxes', 'plats', 'spikes']) for (const o of level[k]) put(k, o, o.x, o.x + o.w);
    for (const e of this.d.ents) if (['murk', 'urchin', 'turret', 'check', 'goal'].includes(e.k)) e.y = e.y0 = this.groundBelow(e.x, e.yHint ?? 999);
    this.d.p = this.newPlayer(level.spawn.x, level.spawn.y);
    this.dyn = this.d.ents.filter((e) => DYNAMIC_SOLID.has(e.k)).map((e) => e.id);
    if (level.boss) this.d.boss = makeBoss();
  }

  near(x) { return this.buckets.get(Math.floor(x / BUCKET)) || EMPTY; }

  initEnt(e) {
    e.t = 0; e.on = true; e.dx = 0; e.dy = 0;
    if (e.k === 'mover') { e.u = e.offset || 0; e.dir = 1; e.go = !e.trig; }
    if (e.k === 'orbit') { e.x = e.cx + Math.cos(e.a0) * e.r - e.w / 2; e.y = e.cy + Math.sin(e.a0) * e.r; }
    if (e.k === 'murk' || e.k === 'urchin') e.dir = -1;
    return e;
  }

  newPlayer(x, y) {
    return {
      x, y, vx: 0, vy: 0, face: 1, ground: false, gid: -1, coy: 0, buf: 0, hp: T.maxHp, inv: 0,
      dash: 0, dashOk: true, dcool: 0, ddx: 1, ddy: 0, wall: 0, slide: false, lock: 0, slam: 0, slamT: 0,
      dead: 0, jumpHeld: false, airT: 0, ctrl: true, combo: 0, land: 0, runT: 0, slope: 0, idle: 0,
    };
  }

  save() {
    const d = this.d;
    return { ...d, p: { ...d.p }, ents: d.ents.map((e) => ({ ...e })), boss: d.boss && structuredClone(d.boss), cores: [...d.cores], tide: d.tide && { ...d.tide } };
  }
  load(s) { this.d = s; this.d = this.save(); this.ev.length = 0; }

  rnd() { this.d.seed = (this.d.seed * 16807) % 2147483647; return this.d.seed / 2147483647; }
  emit(t, x, y, o) { this.ev.push({ t, x, y, ...o }); }

  groundBelow(x, y) {
    let best = -999;
    const b = this.near(x);
    for (const t of b.terrain) if (x >= t.x0 && x <= t.x1) { const h = heightAt(t, x); if (h <= y + 0.5 && h > best) best = h; }
    for (const s of b.boxes) if (x >= s.x && x <= s.x + s.w && s.y <= y + 0.5 && s.y > best) best = s.y;
    for (const s of b.plats) if (x >= s.x && x <= s.x + s.w && s.y <= y + 0.5 && s.y > best) best = s.y;
    return best;
  }

  beatOn(phase, beat = this.d.beat) { return Math.floor((((beat % 8) + 8) % 8) / 4) === phase; }

  step(h, inp) {
    const d = this.d, p = d.p;
    if (d.freeze > 0) { d.freeze -= h; if (inp.jumpP) p.buf = T.buffer; return; }
    this.held = inp.jump;
    d.t += h;
    if (!d.finished) d.clock += h;
    d.beat += (h * this.level.bpm) / 60;
    this.stepPlatforms(h);
    if (p.dead > 0) {
      p.dead -= h;
      p.vy -= 40 * h; p.y += p.vy * h; p.x += p.vx * h;
      if (p.dead <= 0) this.respawn();
      return;
    }
    if (d.finished) { d.finishT += h; inp = NOINPUT; }
    this.stepPlayer(h, inp);
    this.stepEnts(h);
    if (d.boss) stepBoss(this, h);
    this.stepTide(h);
    if (p.y < this.killAt(p.x) && !p.dead) this.kill('fall');
  }

  killAt(x) {
    const k = this.level.killY;
    return typeof k === 'function' ? k(x) : k;
  }

  // ---------------------------------------------------------------- 平台
  stepPlatforms(h) {
    const d = this.d, p = d.p;
    for (const id of this.dyn) {
      const e = d.ents[id];
      const ox = e.x, oy = e.y;
      if (e.k === 'mover') {
        if (e.trig && !e.go && p.gid === id) { e.go = true; this.emit('moverGo', e.x + e.w / 2, e.y, { id }); }
        if (e.go) {
          const len = polyLen(e.pts);
          if (e.mode === 'pingpong') {
            const T0 = (len / e.speed) * 2;
            const ph = (((d.t + (e.offset || 0)) / T0) % 1);
            const u = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
            polyAt(e.pts, u * len, e);
          } else {
            e.ramp = Math.min(1, (e.ramp || 0) + h * 0.9);
            e.u = Math.min(len, e.u + e.speed * e.ramp * h);
            polyAt(e.pts, e.u, e);
          }
        }
      } else if (e.k === 'orbit') {
        const a = e.a0 + d.t * e.speed;
        e.x = e.cx + Math.cos(a) * e.r - e.w / 2;
        e.y = e.cy + Math.sin(a) * e.r;
      } else if (e.k === 'beat') {
        const on = this.beatOn(e.phase);
        if (on !== e.on) { e.on = on; e.t = 0; } else e.t += h;
      } else if (e.k === 'crumble') {
        if (e.st === 1) { e.t += h; if (e.t > 0.5) { e.st = 2; e.on = false; e.t = 0; this.emit('crumble', e.x + e.w / 2, e.y, { id }); } }
        else if (e.st === 2) { e.t += h; if (e.t > 2.6) { e.st = 0; e.on = true; e.t = 0; } }
        else if (p.gid === id) { e.st = 1; e.t = 0; this.emit('crack', e.x + e.w / 2, e.y, { id }); }
      }
      e.dx = e.x - ox; e.dy = e.y - oy;
    }
    if (p.gid >= 0 && p.ground) {
      const e = d.ents[p.gid];
      if (e.on) { p.x += e.dx; p.y += e.dy; }
    }
  }

  // ---------------------------------------------------------------- 玩家
  stepPlayer(h, inp) {
    const d = this.d, p = d.p;
    let ix = inp.x;
    if (!p.ctrl) ix = 0;
    p.inv = Math.max(0, p.inv - h);
    p.dcool = Math.max(0, p.dcool - h);
    p.lock = Math.max(0, p.lock - h);
    p.land = Math.max(0, p.land - h);
    p.slamT = Math.max(0, p.slamT - h);
    p.buf = inp.jumpP ? T.buffer : Math.max(0, p.buf - h);
    p.coy = p.ground ? T.coyote : Math.max(0, p.coy - h);
    p.airT = p.ground ? 0 : p.airT + h;
    if (p.ground) { p.dashOk = true; p.combo = 0; }
    p.idle = p.ground && !ix && Math.abs(p.vx) < 0.5 ? p.idle + h : 0;

    // 冲刺
    if (inp.dashP && p.dashOk && p.dcool <= 0 && p.dash <= 0 && p.ctrl) {
      let dx = ix, dy = p.ground && inp.y < 0 ? 0 : inp.y;
      if (!dx && !dy) dx = p.face;
      const l = Math.hypot(dx, dy) || 1;
      p.ddx = dx / l; p.ddy = dy / l;
      p.dash = T.dashT; p.dashOk = false; p.dcool = T.dashT + T.dashCool; p.slam = 0;
      if (p.ddx) p.face = Math.sign(p.ddx);
      p.ground = false; p.gid = -1; p.coy = 0;
      d.freeze = 0.035;
      this.emit('dash', p.x, p.y + 0.7, { dx: p.ddx, dy: p.ddy });
      return;
    }

    if (p.dash > 0) {
      p.dash -= h;
      p.vx = p.ddx * T.dashV; p.vy = p.ddy * T.dashV;
      if (p.buf > 0 && this.nearGround(p)) { // 冲刺跳：保留动量
        p.dash = 0; p.vx = p.ddx * 16; this.jump(p, T.jumpV * 0.92);
      } else if (p.dash <= 0) {
        p.vx = p.ddx * T.dashEnd; p.vy = p.ddy > 0 ? p.ddy * 10 : p.ddy * 14;
      }
    } else if (p.slam > 0) {
      p.vx = approach(p.vx, ix * 3, 60 * h);
      if (p.slam < 0.12) { p.slam += h; p.vy = 3; } else p.vy = -T.slamV;
    } else {
      // 水平
      if (p.lock > 0) ix *= 0.15;
      const target = ix * T.run;
      if (ix) {
        const turning = Math.sign(p.vx) === -Math.sign(ix) && Math.abs(p.vx) > 1;
        const over = Math.abs(p.vx) > T.run && !turning;
        const a = over ? (p.ground ? 30 : 9) : p.ground ? (turning ? T.turn : T.accel) : T.airAccel;
        if (turning && p.ground && Math.abs(p.vx) > 7 && p.face !== Math.sign(ix)) this.emit('skid', p.x, p.y);
        p.vx = approach(p.vx, target, a * h);
        if (p.lock <= 0) p.face = Math.sign(ix);
      } else p.vx = approach(p.vx, 0, (p.ground ? T.decel : p.lock > 0 ? 0 : T.airDecel) * h);

      // 重力
      if (!p.ground) {
        const g = p.vy > 2.6 ? T.gUp : p.vy > -2.6 && inp.jump ? T.gHang : T.gDown;
        p.vy = Math.max(-T.maxFall, p.vy - g * h);
        if (p.jumpHeld && !inp.jump && p.vy > 0) { p.vy *= T.cut; p.jumpHeld = false; }
        if (p.vy <= 0) p.jumpHeld = false;
      }
      // 上升气流
      for (const u of this.level.updrafts) {
        if (p.x > u.x && p.x < u.x + u.w && p.y > u.y && p.y < u.y + u.h) {
          p.vy = approach(p.vy, 11, 95 * h); p.dashOk = true; p.draft = 0.1;
        }
      }
      // 贴墙
      const w = p.wall;
      p.slide = false;
      if (!p.ground && w && p.vy < 0 && Math.sign(ix) === w) {
        p.slide = true;
        p.vy = Math.max(p.vy, -T.wallSlide);
        p.face = w;
      }
      // 起跳
      if (p.buf > 0) {
        if (p.coy > 0) this.jump(p, p.slamT > 0 ? T.jumpV * 1.24 : T.jumpV);
        else if (w) {
          p.vx = -w * T.wallVx; p.vy = T.wallVy; p.face = -w; p.lock = T.wallLock;
          p.buf = 0; p.jumpHeld = true; p.slide = false; p.wall = 0;
          this.emit('walljump', p.x + w * 0.35, p.y + 0.6, { dir: -w });
        }
      }
      // 下砸
      if (inp.downP && !p.ground && p.airT > 0.08 && p.ctrl) {
        p.slam = 0.001; p.vx *= 0.3; this.emit('slamStart', p.x, p.y + 0.7);
      }
    }
    this.moveX(p, p.vx * h);
    this.moveY(p, p.vy * h);
    if (p.ground) p.runT += Math.abs(p.vx) * h;
  }

  nearGround(p) { return p.y - this.groundBelow(p.x, p.y + 0.1) < 0.35; }

  jump(p, v) {
    p.vy = v; p.buf = 0; p.coy = 0; p.ground = false; p.gid = -1; p.jumpHeld = true;
    if (p.vx > T.run && p.dash > 0) p.dash = 0;
    this.emit('jump', p.x, p.y, { big: v > T.jumpV * 1.1 });
  }

  solidRects(x, fn) {
    const b = this.near(x), d = this.d;
    for (const s of b.boxes) if (fn(s, null)) return true;
    for (const id of this.dyn) {
      const e = d.ents[id];
      if (e.k === 'wall' && e.on && Math.abs(e.x - x) < 4) { TMPR.x = e.x - e.w / 2; TMPR.y = e.y + e.h; TMPR.w = e.w; TMPR.h = e.h; if (fn(TMPR, e)) return true; }
    }
    return false;
  }

  moveX(p, dx) {
    p.x += dx;
    p.wall = 0;
    const L = this.level;
    if (L.minX !== undefined && p.x < L.minX) { p.x = L.minX; p.vx = 0; }
    if (L.maxX !== undefined && p.x > L.maxX) { p.x = L.maxX; p.vx = 0; }
    const REACH = 0.06;
    this.solidRects(p.x, (s, e) => {
      const top = s.y, bot = s.y - s.h;
      if (p.y >= top - 0.02 || p.y + T.h <= bot + 0.02) return;
      const l = s.x - T.hw, r = s.x + s.w + T.hw;
      if (p.x > l - REACH && p.x < r + REACH) {
        const fromLeft = p.x < s.x + s.w / 2;
        const inside = p.x > l && p.x < r;
        if (e && p.dash > 0 && p.x > l - 0.4 && p.x < r + 0.4) {
          e.on = false; e.t = 0; this.d.freeze = 0.05; p.dashOk = true;
          this.emit('shatter', e.x, e.y + e.h / 2, { h: e.h, w: e.w, id: e.id, dir: Math.sign(p.ddx) });
          return;
        }
        if (inside) {
          // 台阶容差
          if (top - p.y < 0.3 && p.vy <= 0 && !e) return;
          p.x = fromLeft ? l : r;
          if (Math.sign(p.vx) === (fromLeft ? 1 : -1)) p.vx = 0;
        }
        if (!e) p.wall = fromLeft ? 1 : -1;
      }
    });
    for (const t of this.near(p.x).terrain) {
      if (p.y + T.h <= t.bottom) continue;
      const ext = T.hw * 0.9;
      const hl = t.pts[0][1], hr = t.pts[t.pts.length - 1][1];
      if (p.x < t.x0 - ext + 1e-6 || (p.x < t.x0 + 0.5 && p.y < hl - 0.45)) {
        if (p.x > t.x0 - T.hw - REACH && p.y < hl - 0.3) {
          if (p.x > t.x0 - T.hw) { p.x = t.x0 - T.hw; if (p.vx > 0) p.vx = 0; }
          p.wall = 1;
        }
      } else if (p.x > t.x1 + ext - 1e-6 || (p.x > t.x1 - 0.5 && p.y < hr - 0.45)) {
        if (p.x < t.x1 + T.hw + REACH && p.y < hr - 0.3) {
          if (p.x < t.x1 + T.hw) { p.x = t.x1 + T.hw; if (p.vx < 0) p.vx = 0; }
          p.wall = -1;
        }
      }
    }
  }

  moveY(p, dy) {
    const was = p.ground, oy = p.y;
    p.y += dy;
    let landY = -Infinity, gid = -1, slope = 0;
    const down = p.vy <= 0.01;
    const ext = T.hw * 0.9;
    const b = this.near(p.x);
    for (const t of b.terrain) {
      if (p.x < t.x0 - ext || p.x > t.x1 + ext) continue;
      const top = heightAt(t, p.x);
      if (down && p.y <= top + (was ? 0.28 : 0) && p.y > top - 0.6) {
        if (top > landY) { landY = top; gid = -1; slope = (heightAt(t, p.x + 0.3) - heightAt(t, p.x - 0.3)) / 0.6; }
      } else if (p.vy > 0 && oy + T.h <= t.bottom + 0.05 && p.y + T.h > t.bottom && p.y < t.bottom) {
        p.y = t.bottom - T.h; p.vy = 0; this.emit('bump', p.x, p.y + T.h);
      } else if (!down && p.y < top && p.y > top - 0.5 && p.x > t.x0 && p.x < t.x1) p.y = Math.max(p.y, top);
    }
    for (const s of b.boxes) {
      if (p.x <= s.x - T.hw + 0.02 || p.x >= s.x + s.w + T.hw - 0.02) continue;
      const bot = s.y - s.h;
      if (down && p.y <= s.y + (was ? 0.06 : 0) && oy >= s.y - 0.35) { if (s.y > landY) { landY = s.y; gid = -1; slope = 0; } }
      else if (p.vy > 0 && p.y + T.h > bot && oy + T.h <= bot + 0.05) {
        const il = p.x + T.hw - s.x, ir = s.x + s.w - (p.x - T.hw);
        if (il < 0.32) p.x = s.x - T.hw; else if (ir < 0.32) p.x = s.x + s.w + T.hw;
        else { p.y = bot - T.h; p.vy = 0; if (p.dash > 0 && p.ddy > 0) p.dash = 0; this.emit('bump', p.x, p.y + T.h); }
      }
    }
    if (down) {
      for (const s of b.plats) {
        if (p.x <= s.x - ext || p.x >= s.x + s.w + ext) continue;
        if (oy >= s.y - 0.06 && p.y <= s.y + (was ? 0.06 : 0) && s.y > landY) { landY = s.y; gid = -1; slope = 0; }
      }
      for (const id of this.dyn) {
        const e = this.d.ents[id];
        if (!e.on || e.k === 'wall') continue;
        if (p.x <= e.x - ext || p.x >= e.x + e.w + ext) continue;
        const prevTop = p.gid === id ? e.y : e.y - e.dy;
        if (oy >= prevTop - 0.12 && p.y <= e.y + (was && p.gid === id ? 0.1 : 0) && e.y > landY) { landY = e.y; gid = id; slope = 0; }
      }
    }
    if (landY > -Infinity) {
      const impact = -p.vy;
      p.y = landY; p.vy = 0; p.ground = true; p.gid = gid; p.slope = slope;
      if (!was) {
        if (p.slam > 0) {
          p.slam = 0; p.slamT = 0.22; p.land = 0.3; this.d.freeze = 0.045;
          this.emit('slam', p.x, p.y);
          this.shock(p.x, p.y);
        } else if (impact > 3) { p.land = Math.min(0.22, impact * 0.011); this.emit('land', p.x, p.y, { v: impact }); }
      }
    } else { p.ground = false; p.gid = -1; p.slope = 0; }
  }

  shock(x, y) {
    for (const e of this.d.ents) {
      if (!e.on || !KILLABLE.has(e.k) || e.dead) continue;
      if (Math.abs(e.x - x) < 2.6 && Math.abs(e.y - y) < 1.8) this.killEnt(e, 'shock');
    }
  }

  killEnt(e, how) {
    e.dead = true; e.on = false; e.t = 0;
    this.emit('kill', e.x, e.y + 0.45, { how, k: e.k, id: e.id });
  }

  bounce(p, held) {
    p.vy = held ? 18.6 : 14.5; p.jumpHeld = held; p.dashOk = true; p.dash = 0; p.slam = 0; p.ground = false; p.gid = -1; p.combo++;
    p.coy = 0;
  }

  hurt(srcX, why) {
    const p = this.d.p;
    if (p.inv > 0 || p.dash > 0 || p.dead || this.d.finished) return false;
    this.d.hits++;
    if (!this.easy) p.hp--;
    if (p.hp <= 0) { this.kill(why); return true; }
    p.inv = T.inv; p.slam = 0; p.dash = 0;
    p.vx = (Math.sign(p.x - srcX) || 1) * 8.5; p.vy = 10; p.lock = 0.2; p.ground = false; p.gid = -1; p.jumpHeld = false;
    this.d.freeze = 0.09;
    this.emit('hurt', p.x, p.y + 0.7, { hp: p.hp });
    return true;
  }

  kill(why) {
    const p = this.d.p;
    if (p.dead > 0) return;
    this.d.deaths++;
    p.dead = 1.05; p.hp = 0; p.dash = 0; p.slam = 0;
    p.vx = why === 'fall' ? 0 : -p.face * 3; p.vy = why === 'fall' ? -8 : 13;
    this.emit('die', p.x, p.y + 0.7, { why });
  }

  respawn() {
    const d = this.d;
    const c = d.check !== null ? d.ents[d.check] : null;
    const x = c ? c.x : this.level.spawn.x, y = c ? c.y + 0.1 : this.level.spawn.y;
    d.p = this.newPlayer(x, y);
    d.p.inv = 0.8;
    d.tide = null;
    for (const e of d.ents) {
      if (KILLABLE.has(e.k)) { if (e.k === 'orb') e.on = false; else { e.on = true; e.dead = false; e.x = e.x0; e.y = e.y0; e.t = 0; } }
      if (e.k === 'mover' && e.trig) { e.go = false; e.u = 0; e.ramp = 0; polyAt(e.pts, 0, e); }
      if (e.k === 'crumble') { e.st = 0; e.on = true; e.t = 0; }
      if (e.k === 'wall') { e.on = true; }
    }
    d.ents = d.ents.filter((e) => e.k !== 'orb');
    if (d.boss) d.boss = makeBoss(d.boss.phase);
    this.emit('respawn', x, y);
  }

  // ---------------------------------------------------------------- 实体
  stepEnts(h) {
    const d = this.d, p = d.p, cx = p.x, cy = p.y + 0.7;
    const L = this.level;
    // 尖刺
    for (const s of this.near(p.x).spikes) {
      const y0 = s.dir > 0 ? s.y : s.y - s.h;
      if (p.x + 0.22 > s.x && p.x - 0.22 < s.x + s.w && p.y < y0 + s.h - 0.12 && p.y + T.h > y0 + 0.12) this.hurt(p.x + p.face, 'spike');
    }
    for (let i = 0; i < d.ents.length; i++) {
      const e = d.ents[i];
      if (Math.abs(e.x - cx) > 42) continue;
      switch (e.k) {
        case 'star': case 'core': case 'dashc': {
          if (!e.on) { if (e.k === 'dashc') { e.t += h; if (e.t > 2.4) { e.on = true; e.t = 0; } } break; }
          const r = e.k === 'star' ? 1.0 : 1.15;
          const dx = e.x - cx, dy = e.y - cy;
          if (dx * dx + dy * dy < r * r) this.take(e);
          break;
        }
        case 'spring':
          e.t = Math.max(0, e.t - h);
          if (Math.abs(p.x - e.x) < 1.05 && p.y < e.y + 0.75 && p.y > e.y - 0.2 && p.vy <= 0 && !(p.dash > 0)) {
            const v = p.slam > 0 ? e.power * 1.12 : e.power;
            p.y = e.y + 0.75; p.vy = v; p.ground = false; p.gid = -1; p.dashOk = true; p.jumpHeld = false; p.slam = 0; p.coy = 0; e.t = 0.4;
            this.emit('spring', e.x, e.y + 0.6, { id: e.id });
          }
          break;
        case 'murk': case 'urchin': {
          if (!e.on) { e.t += h; break; }
          e.x += e.dir * e.spd * h;
          if (e.x < e.a) { e.x = e.a; e.dir = 1; } else if (e.x > e.b) { e.x = e.b; e.dir = -1; }
          e.y = this.groundBelow(e.x, e.y0 + 3);
          this.touch(e, 0.62, 0.95, e.k === 'murk');
          break;
        }
        case 'moth': {
          if (!e.on) { e.t += h; if (e.resp && e.t > 2.2) { e.on = true; e.dead = false; e.t = 0; } break; }
          const a = d.t * e.spd + (e.ph || 0);
          e.x = e.x0 + Math.sin(a) * e.ax; e.y = e.y0 + Math.sin(a * 1.3) * e.ay;
          this.touch(e, 0.75, 0.9, true);
          break;
        }
        case 'turret': {
          if (!e.on) { e.t += h; break; }
          e.dir = Math.sign(cx - e.x) || 1;
          if (Math.abs(cx - e.x) < e.range && Math.abs(cy - e.y) < 9) {
            e.t += h;
            if (e.t > e.every) {
              e.t = 0;
              this.orb(e.x + e.dir * 0.8, e.y + 0.95, e.dir * 7.5, e.aim ? ((cy - e.y - 0.9) / Math.abs(cx - e.x)) * 7.5 : 0, e.id);
            }
          }
          this.touch(e, 0.62, 1.25, true);
          break;
        }
        case 'orb': this.stepOrb(e, h, cx, cy); break;
        case 'pend': {
          const a = Math.sin(d.t * e.spd + e.ph) * e.amp;
          const bx = e.x + Math.sin(a) * e.len, by = e.y - Math.cos(a) * e.len;
          const dx = bx - cx, dy = by - cy;
          if (dx * dx + dy * dy < (e.r + 0.4) ** 2) this.hurt(bx, 'pend');
          break;
        }
        case 'check':
          if (Math.abs(e.x - cx) < 1.4 && Math.abs(e.y - p.y) < 3 && d.check !== i) {
            const first = !e.lit; e.lit = true;
            if (d.check === null || d.ents[d.check].x < e.x) { d.check = i; if (p.hp < T.maxHp) p.hp++; this.emit('check', e.x, e.y, { id: i, first }); }
          }
          break;
        case 'goal':
          if (cx > e.x - 0.6 && p.ground && !d.finished && Math.abs(p.y - e.y) < 4) { d.finished = true; d.finishT = 0; p.vx = 0; this.emit('goal', e.x, e.y, { id: i }); }
          break;
      }
    }
    if (d.ents.length > L.ents.length + 40) d.ents = d.ents.filter((e, i) => i < L.ents.length || e.on);
  }

  orb(x, y, vx, vy, src, o = {}) {
    const e = { k: 'orb', x, y, vx, vy, on: true, t: 0, life: 5, src, id: this.d.ents.length, refl: false, ...o };
    this.d.ents.push(e);
    this.emit('orb', x, y);
    return e;
  }

  stepOrb(e, h, cx, cy) {
    if (!e.on) return;
    e.t += h; e.x += e.vx * h; e.y += e.vy * h;
    if (e.t > e.life) { e.on = false; this.emit('orbPop', e.x, e.y); return; }
    const p = this.d.p, dx = e.x - cx, dy = e.y - cy, dd = dx * dx + dy * dy;
    if (!e.refl) {
      if (dd < 0.95 ** 2 * (p.dash > 0 ? 2.6 : 1)) {
        if (p.dash > 0) {
          e.refl = true; e.t = 0; e.life = 3; p.dashOk = true; p.dcool = 0; this.d.freeze = 0.08;
          this.emit('reflect', e.x, e.y);
          let tx = e.src !== undefined && this.d.ents[e.src] ? this.d.ents[e.src] : null;
          if (this.d.boss) tx = this.d.boss;
          const ax = tx ? tx.x - e.x : -e.vx, ay = tx ? tx.y + 0.6 - e.y : 0, l = Math.hypot(ax, ay) || 1;
          e.vx = (ax / l) * 22; e.vy = (ay / l) * 22;
        } else if (dd < 0.75 ** 2) { if (this.hurt(e.x, 'orb')) { e.on = false; this.emit('orbPop', e.x, e.y); } }
      }
    } else {
      if (this.d.boss) {
        const b = this.d.boss, ax = b.x - e.x, ay = b.y - e.y, l = Math.hypot(ax, ay) || 1;
        e.vx = (ax / l) * 24; e.vy = (ay / l) * 24;
        if (l < 1.8) { e.on = false; b.orbHit = (b.orbHit || 0) + 1; this.emit('orbPop', e.x, e.y, { big: true }); }
      }
      for (const o of this.d.ents) if (o.on && !o.dead && KILLABLE.has(o.k) && o.k !== 'orb' && (o.x - e.x) ** 2 + (o.y + 0.5 - e.y) ** 2 < 1.4) { this.killEnt(o, 'orb'); e.on = false; }
    }
    if (e.on && !e.ghost) for (const s of this.near(e.x).boxes) if (e.x > s.x && e.x < s.x + s.w && e.y < s.y && e.y > s.y - s.h) { e.on = false; this.emit('orbPop', e.x, e.y); }
  }

  /** 玩家与敌人接触 */
  touch(e, r, hgt, stompable) {
    const p = this.d.p;
    if (Math.abs(p.x - e.x) > r + T.hw || p.y > e.y + hgt || p.y + T.h < e.y) return;
    if (p.dash > 0) {
      this.killEnt(e, 'dash'); p.dashOk = true; p.dcool = 0; this.d.freeze = 0.06; p.combo++;
      return;
    }
    if (stompable && p.vy < 1 && p.y > e.y + hgt * 0.35) {
      this.killEnt(e, 'stomp'); this.d.freeze = 0.055;
      p.y = e.y + hgt; this.bounce(p, this.held);
      return;
    }
    this.hurt(e.x, e.k);
  }

  take(e) {
    const d = this.d, p = d.p;
    e.on = false; e.t = 0;
    if (e.k === 'star') {
      d.stars++; d.heal++;
      if (d.heal >= 30) { d.heal = 0; if (p.hp < T.maxHp) { p.hp++; this.emit('heal', p.x, p.y + 1); } }
    } else if (e.k === 'core') d.cores[e.idx] = true;
    else { p.dashOk = true; p.dcool = 0; d.freeze = 0.03; }
    this.emit(e.k, e.x, e.y, { id: e.id, idx: e.idx });
  }

  // ---------------------------------------------------------------- 蚀潮追逐
  stepTide(h) {
    const def = this.level.tide, d = this.d, p = d.p;
    if (!def) return;
    if (!d.tide) { if (p.x > def.trigger && p.x < def.end) { d.tide = { x: def.trigger - 15, t: 0, on: true }; this.emit('tideStart', p.x, p.y); } return; }
    if (!d.tide.on) return;
    d.tide.t += h;
    const gap = p.x - d.tide.x;
    const v = (gap < 5 ? def.speed * 0.78 : def.speed) * Math.min(1, d.tide.t / 1.6) + Math.max(0, gap - 8.5) * 2.2;
    d.tide.x += v * h;
    if (d.tide.x > def.end || p.x > def.end + 6) { d.tide.on = false; this.emit('tideEnd', d.tide.x, p.y); }
    else if (p.x < d.tide.x + 0.5) this.kill('tide');
  }
}

export const KILLABLE = new Set(['murk', 'urchin', 'moth', 'turret', 'orb']);
const EMPTY = { terrain: [], boxes: [], plats: [], spikes: [] };
const TMPR = { x: 0, y: 0, w: 0, h: 0 };
export const NOINPUT = { x: 0, y: 0, jump: false, jumpP: false, dashP: false, downP: false };

export function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
function polyLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }
function polyAt(pts, d, out) {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l || i === pts.length - 1) {
      const u = Math.min(1, d / l);
      out.x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u;
      out.y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u;
      return;
    }
    d -= l;
  }
}
