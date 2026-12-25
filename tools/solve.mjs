// 用束搜索在 Node 里真正“玩通”每一关，证明关卡可达；并输出操作录像供浏览器回放。
import { World, STEP } from '../src/sim/world.js';
import { getLevel } from '../src/sim/levels.js';
import { writeFileSync, mkdirSync } from 'node:fs';

const DT = 12; // 每个宏动作 12 个子步 = 0.1s
const ACTS = [
  { x: 1 }, { x: 1, jump: 1 }, { x: 1, dash: 1 }, { x: 0 }, { x: -1 }, { x: -1, jump: 1 },
  { x: 1, dash: 1, y: 1 }, { x: 0, dash: 1, y: 1 }, { x: 0, jump: 1 },
];
const SHAFTS = { 0: [[77, 84, 5, 0.6]], 1: [[122, 129, -4, 0.6], [15, 21, 0, 0.4], [248, 256, 4, 0.5]], 2: [[17, 32, 0, 0.6], [44, 50.5, 8, 0.6], [95, 102, 20, 0.6], [114, 133, 34, 0.6], [174, 180, 52, 0.6], [189, 206, 60, 0.4]] };
const arg = process.argv[2];
const list = arg !== undefined ? [Number(arg)] : [0, 1, 2];
const WIDTH = Number(process.argv[3] || 260);
mkdirSync('tools/tapes', { recursive: true });

for (const li of list) {
  const lvl = getLevel(li);
  const w = new World(lvl);
  const route = lvl.ents.filter((e) => e.k === 'check' || e.k === 'goal').map((e) => e.x);
  let beam = [{ s: w.save(), tape: null, prev: { x: 0 }, score: 0 }];
  let win = null, best = 0, stall = 0;
  const t0 = Date.now();
  for (let depth = 0; depth < 2600 && !win; depth++) {
    const next = new Map();
    for (const n of beam) {
      for (let ai = 0; ai < ACTS.length; ai++) {
        const a = ACTS[ai];
        // 跳跃：允许“继续按住”或“重新按下”
        const variants = a.jump && n.prev.jump ? [false, true] : [true];
        for (const edge of variants) {
          w.load(n.s);
          let dead = false;
          for (let i = 0; i < DT; i++) {
            w.step(STEP, { x: a.x, y: a.y || 0, jump: !!a.jump, jumpP: !!a.jump && edge && i === 0, dashP: !!a.dash && i === 0, downP: false });
            if (w.d.p.dead > 0) { dead = true; break; }
          }
          w.ev.length = 0;
          if (dead) continue;
          const p = w.d.p;
          const score = value(w, lvl);
          const key = `${Math.round(p.x * 1.2)},${Math.round(p.y * 1.2)},${Math.round(p.vy / 7)},${p.dashOk ? 1 : 0},${Math.round(p.vx / 7)}`;
          const old = next.get(key);
          if (old && old.score >= score) continue;
          next.set(key, { s: w.save(), tape: { a: ai, e: edge ? 1 : 0, p: n.tape }, prev: a, score });
          if (w.d.finished) { win = next.get(key); break; }
        }
        if (win) break;
      }
      if (win) break;
    }
    if (win) break;
    const arr = [...next.values()].sort((a, b) => b.score - a.score);
    beam = arr.slice(0, WIDTH);
    for (let k = 0; k < WIDTH / 3 && arr.length > WIDTH; k++) beam.push(arr[WIDTH + Math.floor(Math.random() * (arr.length - WIDTH))]);
    if (!beam.length) break;
    const bx = beam[0].score;
    if (bx > best + 0.5) { best = bx; stall = 0; } else if (++stall > 130) break;
  }
  if (!win) {
    const p = beam[0]?.s.p;
    console.log(`关卡 ${li + 1} ✗ 卡在 x=${p?.x.toFixed(1)} y=${p?.y.toFixed(1)}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    process.exitCode = 1; continue;
  }
  const tape = []; for (let t = win.tape; t; t = t.p) tape.push([t.a, t.e]); tape.reverse();
  writeFileSync(`tools/tapes/level${li}.json`, JSON.stringify({ dt: DT, acts: ACTS, tape }));
  console.log(`关卡 ${li + 1} ✓ 通关 游戏内 ${win.s.clock.toFixed(1)}s 受伤 ${win.s.hits} 星屑 ${win.s.stars}  (求解 ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

function value(w, lvl) {
  const p = w.d.p;
  let v = p.x + p.hp * 1.5 + (p.ground ? 0.4 : 0);
  // 需要先向上再向右的竖井：高度给分
  for (const s of SHAFTS[lvl.id] || []) if (p.x > s[0] && p.x < s[1]) v += (p.y - s[2]) * s[3];
  return v;
}
