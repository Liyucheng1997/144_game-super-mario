// 终章 Boss「蚀月枭」：吞下群星的机械巨鸟。把它射出的蚀球冲刺弹回去，打晕后踩头顶的星核。
import { T, approach } from './world.js';

export const ARENA = { x0: 2, x1: 42, cx: 22, y: 0 };

export function makeBoss(phase = 0) {
  return {
    x: ARENA.cx, y: 17, vx: 0, vy: 0, st: 'intro', t: 0, phase, hp: 3 - phase, guard: 2, orbHit: 0,
    face: -1, shots: 0, next: 0, feathers: [], waves: [], tx: 0, hurtT: 0, dead: false, moves: 0,
  };
}

const ORDER = [
  ['volley', 'swoop', 'volley'],
  ['volley', 'rain', 'swoop', 'volley'],
  ['volley', 'pound', 'rain', 'volley', 'swoop'],
];

function go(w, b, st) { b.st = st; b.t = 0; b.shots = 0; w.emit('boss', b.x, b.y, { st }); }

export function stepBoss(w, h) {
  const b = w.d.boss, p = w.d.p;
  b.t += h;
  b.hurtT = Math.max(0, b.hurtT - h);
  const px = p.x, py = p.y + 0.7;
  if (b.st !== 'swoop' && b.st !== 'stun' && b.st !== 'dying') b.face = Math.sign(px - b.x) || b.face;

  // 蚀球弹回命中
  if (b.orbHit) {
    b.orbHit = 0;
    if (!['stun', 'dying', 'gone', 'intro'].includes(b.st)) {
      b.guard--; b.hurtT = 0.35;
      w.emit('bossHit', b.x, b.y, { guard: b.guard });
      if (b.guard <= 0) { go(w, b, 'stun'); b.vy = 3; w.d.freeze = 0.14; }
    }
  }

  const hover = (tx, ty, k = 2.2) => { b.x += (tx - b.x) * Math.min(1, k * h); b.y += (ty - b.y) * Math.min(1, k * h); };

  switch (b.st) {
    case 'intro':
      hover(ARENA.cx + 6, 8.2 + Math.sin(b.t * 2) * 0.4, 1.3);
      if (b.t > 3.4) go(w, b, 'volley');
      break;
    case 'volley': {
      const side = b.moves % 2 ? -1 : 1;
      hover(ARENA.cx + side * 9, 7.4 + Math.sin(b.t * 2.2) * 0.8);
      const gap = [1.15, 0.95, 0.8][b.phase], n = [3, 4, 5][b.phase];
      if (b.t > 1.3 + b.shots * gap && b.shots < n) {
        b.shots++;
        const ax = px - b.x, ay = py - b.y, l = Math.hypot(ax, ay) || 1, v = 9.5 + b.phase * 1.2;
        w.orb(b.x + (ax / l) * 1.6, b.y + (ay / l) * 1.6, (ax / l) * v, (ay / l) * v, undefined, { ghost: true, life: 4.5 });
        if (b.phase >= 1 && b.shots % 2 === 0) for (const da of [-0.32, 0.32]) {
          const c = Math.cos(da), s = Math.sin(da);
          w.orb(b.x + (ax / l) * 1.6, b.y + (ay / l) * 1.6, ((ax * c - ay * s) / l) * v, ((ax * s + ay * c) / l) * v, undefined, { ghost: true, life: 4.5 });
        }
      }
      if (b.t > 1.3 + n * gap + 0.7) nextMove(w, b);
      break;
    }
    case 'swoop': {
      const dir = b.tx || (b.tx = b.x > ARENA.cx ? -1 : 1);
      b.face = dir;
      const sx = dir > 0 ? ARENA.x0 - 3 : ARENA.x1 + 3;
      if (b.t < 1.35) { hover(sx, 5.2, 3.4); if (b.shots === 0 && b.t > 0.8) { b.shots = 1; w.emit('bossTell', b.x, 2, { dir }); } }
      else {
        const u = (b.t - 1.35) / 1.45;
        b.x = sx + dir * u * (ARENA.x1 - ARENA.x0 + 6);
        b.y = 1.55 + 3.6 * Math.pow(Math.abs(u - 0.5) * 2, 3);
        if (Math.abs(px - b.x) < 1.9 && py < b.y + 1.3 && py > b.y - 1.9) w.hurt(b.x, 'boss');
        if (u >= 1) { b.tx = 0; nextMove(w, b); }
      }
      break;
    }
    case 'rain': {
      hover(ARENA.cx, 10.5, 2);
      const n = 6 + b.phase * 2;
      if (b.t > 0.9 && b.shots < n && b.t > 0.9 + b.shots * 0.42) {
        const off = b.shots % 2 ? (w.rnd() - 0.5) * 16 : 0;
        const fx = Math.max(ARENA.x0 + 1, Math.min(ARENA.x1 - 1, px + p.vx * 0.35 + off));
        b.feathers.push({ x: fx, y: 13, t: 0 }); b.shots++;
        w.emit('tell', fx, 0);
      }
      if (b.t > 0.9 + n * 0.42 + 1.3) nextMove(w, b);
      break;
    }
    case 'pound': {
      if (b.t < 1.1) hover(px, 9.5, 5);
      else if (b.y > 1.9 && b.shots === 0) b.y = Math.max(1.9, b.y - 32 * h);
      else if (b.shots === 0) {
        b.shots = 1; b.tx = b.t;
        b.waves.push({ x: b.x, dir: 1, t: 0 }, { x: b.x, dir: -1, t: 0 });
        w.emit('bossPound', b.x, 0);
      } else if (b.t > b.tx + 1.3) { b.tx = 0; nextMove(w, b); }
      if (Math.abs(px - b.x) < 1.9 && Math.abs(py - b.y) < 2) w.hurt(b.x, 'boss');
      break;
    }
    case 'stun': {
      b.vy -= 38 * h; b.y = Math.max(1.7, b.y + b.vy * h);
      b.x = approach(b.x, Math.max(ARENA.x0 + 4, Math.min(ARENA.x1 - 4, b.x)), 8 * h);
      if (b.y <= 1.7 && b.vy < -5) { w.emit('bossFall', b.x, 0); }
      if (b.y <= 1.7) b.vy = 0;
      const top = b.y + 1.55;
      if (Math.abs(px - b.x) < 1.9 && p.y < top && p.y + T.h > b.y - 1.6) {
        if (p.dash > 0 || (p.vy < 0 && p.y > b.y + 0.2)) {
          b.hp--; b.hurtT = 0.6; w.d.freeze = 0.2;
          w.emit('bossHurt', b.x, b.y + 1, { hp: b.hp });
          p.vy = 17; p.vx = (Math.sign(px - b.x) || 1) * 9; p.lock = 0.25; p.dash = 0; p.slam = 0; p.dashOk = true; p.ground = false; p.inv = 1;
          b.feathers.length = 0; b.waves.length = 0;
          if (b.hp <= 0) { go(w, b, 'dying'); for (const e of w.d.ents) if (e.k === 'orb') e.on = false; }
          else { b.phase = 3 - b.hp; b.guard = 2; b.moves = 0; go(w, b, 'rage'); }
        }
      }
      if (b.t > 6) { b.guard = 2; go(w, b, 'rage'); }
      break;
    }
    case 'rage':
      hover(ARENA.cx, 9, 2.4);
      if (b.t > 1.7) go(w, b, 'volley');
      break;
    case 'dying':
      b.y = approach(b.y, 7, 2.4 * h); b.x = approach(b.x, ARENA.cx, 3 * h);
      if (b.t > 3.6) { go(w, b, 'gone'); b.dead = true; w.emit('bossDead', b.x, b.y); }
      break;
    case 'gone':
      if (b.t > 2.2 && !w.d.finished) { w.d.finished = true; w.d.finishT = 0; w.emit('goal', p.x, p.y, { boss: true }); }
      break;
  }

  for (const f of b.feathers) {
    f.t += h;
    if (f.t > 0.75) f.y -= 30 * h;
    if (f.t > 0.75 && Math.abs(f.x - px) < 0.75 && Math.abs(f.y - py) < 1.1) w.hurt(f.x, 'feather');
    if (f.y <= 0.3 && !f.hit) { f.hit = true; w.emit('featherHit', f.x, 0); }
  }
  b.feathers = b.feathers.filter((f) => f.y > -1.5);
  for (const v of b.waves) {
    v.t += h; v.x += v.dir * 12 * h;
    if (Math.abs(v.x - px) < 0.7 && p.y < 1.0) w.hurt(v.x, 'wave');
  }
  b.waves = b.waves.filter((v) => v.x > ARENA.x0 - 3 && v.x < ARENA.x1 + 3);
}

function nextMove(w, b) {
  b.moves++;
  const o = ORDER[b.phase];
  b.tx = 0;
  go(w, b, o[b.moves % o.length]);
}
