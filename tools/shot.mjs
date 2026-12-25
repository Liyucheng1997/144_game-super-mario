// 无头浏览器试玩截图：node tools/shot.mjs <关卡> <秒,秒,...> <输出目录> [宽x高]
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
const [, , lvArg, times = '1', out = 'shots', size = '1600x900'] = process.argv; mkdirSync(out, { recursive: true });
const [w, h] = size.split('x').map(Number), url = process.env.URL || 'http://127.0.0.1:5173/';
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
await page.addInitScript(() => {
  let el = null;
  const fire = () => setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')));
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => el });
  Element.prototype.requestPointerLock = function () { el = this; fire(); return Promise.resolve(); };
  Document.prototype.exitPointerLock = function () { if (el) { el = null; fire(); } };
});
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[' + m.type() + ']', m.text().slice(0, 900)); }); page.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 900)));
await page.goto(url); await page.waitForFunction(() => window.__game?.mode === 'title', null, { timeout: 60000 });
if (lvArg === 'title') { for (const t of times.split(',').map(Number)) { await page.waitForTimeout(t * 1000); await page.screenshot({ path: `${out}/title_${t}.png` }); } await b.close(); process.exit(); }
const lv = Number(lvArg), tp = `tools/tapes/level${lv}.json`, tape = existsSync(tp) ? JSON.parse(readFileSync(tp)) : null;
await page.evaluate(() => document.getElementById('boot').remove());
await page.evaluate(async ([lv, tape]) => {
  const g = window.__game; g.test = true; g.start(lv); g.intro = 0; g.iris.style.display = 'none'; let i = 0, sub = 0;
  if (lv === 3) { const m = await import('/tools/bossbot.js'); g.tape = m.bossBot(1); } else if (tape) g.tape = () => { const q = tape.tape[i], a = q ? tape.acts[q[0]] : { x: 0 }; const f = sub === 0; if (++sub >= tape.dt / 2) { sub = 0; i++; } return { x: a.x, y: a.y || 0, jump: !!a.jump, jumpP: !!a.jump && !!q[1] && f, dashP: !!a.dash && f, downP: false }; }; else g.tape = () => ({ x: 0, y: 0 });
}, [lv, tape]);
if (process.env.NOUI) await page.addStyleTag({ content: '#ui{display:none!important}' });
if (process.env.CLOSE) await page.evaluate((c) => { const g = window.__game, [d, yaw, h] = c.split(',').map(Number), v = g.view.bind(g); g.view = (a, b) => { v(a, b); const s = g.world.d.p.x, o = {}; const hh = g.stage.path.map(s, g.world.d.p.y + 0.8, 0, o) + yaw; g.cam.position.set(o.x + Math.sin(hh) * d, o.y + h, o.z + Math.cos(hh) * d); g.cam.lookAt(o.x, o.y, o.z); g.cam.updateMatrixWorld(); g.post.focus = d; }; document.getElementById('ui').style.display = 'none'; }, process.env.CLOSE);
let cur = 0;
for (const t of times.split(',').map(Number)) {
  const info = await page.evaluate(async (n) => { const g = window.__game; const rs = performance.now(); for (let i = 0; i < n; i++) { g.frame(1 / 60); if (i % 30 === 0) await new Promise((r) => setTimeout(r)); } const d = g.world.d; return { x: d.p.x.toFixed(1), y: d.p.y.toFixed(1), hp: d.p.hp, stars: d.stars, fin: d.finished, calls: g.r.info.render.calls, tris: g.r.info.render.triangles, ms: ((performance.now() - rs) / n).toFixed(1) }; }, Math.round((t - cur) * 60)); cur = t;
  await page.screenshot({ path: `${out}/l${lv}_${t}.png` }); console.log(t + 's', JSON.stringify(info));
}
await b.close();
