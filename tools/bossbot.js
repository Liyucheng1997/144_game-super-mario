// 会打蚀月枭的机器人：弹回蚀球 → 躲避 → 踩星核。浏览器与 Node 共用。
export function bossBot(skill = 1) {
  let held = 0;
  return (w) => {
    const d = w.d, p = d.p, b = d.boss, o = { x: 0, y: 0, jump: held > 0, jumpP: false, dashP: false, downP: false }; held--;
    const jump = (n = 14) => { if (p.ground || p.wall) { o.jump = o.jumpP = true; held = n; } }, cy = p.y + 0.7;
    if (!b || d.finished) return o;
    if (b.st === 'stun') { const dx = b.x - p.x; if (Math.abs(dx) > 5) o.x = Math.sign(dx); else { o.x = Math.sign(dx); if (p.ground) jump(20); else if (p.vy < 0 && p.y > b.y + 1 && Math.abs(dx) > 1) o.x = Math.sign(dx); } return o; }
    let best = null, bd = 1e9; for (const e of d.ents) if (e.k === 'orb' && e.on && !e.refl) { const l = Math.hypot(e.x - p.x, e.y - cy); if (l < bd) { bd = l; best = e; } }
    if (best && bd < 3.1 * skill && p.dashOk && p.dcool <= 0) { const dx = best.x - p.x, dy = best.y - cy; o.x = Math.abs(dx) > 0.7 ? Math.sign(dx) : 0; o.y = Math.abs(dy) > 0.9 ? Math.sign(dy) : 0; o.dashP = true; return o; }
    if (b.st === 'swoop' && b.t > 1.2) { const dx = b.x - p.x; if (Math.abs(dx) < 5.5 && Math.sign(dx) === -Math.sign(b.face)) { if (p.dashOk) { o.x = Math.sign(dx); o.dashP = Math.abs(dx) < 3.2; } } return o; }
    if (b.st === 'rain') { const near = b.feathers.find((f) => Math.abs(f.x - p.x) < 1.6 && f.t < 1.2); o.x = near ? Math.sign(p.x - near.x || 1) : p.x > 34 ? -1 : p.x < 10 ? 1 : p.face; return o; }
    if (b.st === 'pound') { if (b.t < 1.3) o.x = p.x > 22 ? -1 : 1; for (const v of b.waves) if (Math.abs(v.x - p.x) < 2.8 && Math.sign(p.x - v.x) === v.dir) jump(12); return o; }
    const tx = 22 - Math.sign(b.x - 22) * 3; if (Math.abs(tx - p.x) > 1.5) o.x = Math.sign(tx - p.x);
    return o;
  };
}
