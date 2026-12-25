// 关卡搭建器：关卡文件用它描述地形、机关、敌人，产出纯数据。
export class LevelBuilder {
  constructor(meta) {
    Object.assign(this, {
      terrain: [], boxes: [], plats: [], spikes: [], ents: [],
      cams: [], hints: [], updrafts: [], props: [], moods: [],
      bpm: 112, killY: -16, spawn: { x: 0, y: 1 },
    }, meta);
  }

  /** 起伏地形；pts 为 [x, y] 折线，bottom 为底部高度 */
  ground(pts, o = {}) {
    const ys = pts.map((p) => p[1]);
    const t = { pts, x0: pts[0][0], x1: pts[pts.length - 1][0], bottom: Math.min(...ys) - 8, style: this.style, ...o };
    this.terrain.push(t);
    return t;
  }
  /** 实心块：x 左边、y 顶面 */
  box(x, y, w, h, o = {}) { this.boxes.push({ x, y, w, h, style: 'ruin', ...o }); return this; }
  /** 单向平台 */
  plat(x, y, w, o = {}) { this.plats.push({ x, y, w, h: 0.4, style: this.platStyle || 'plank', ...o }); return this; }
  spike(x, y, w, o = {}) { this.spikes.push({ x, y, w, h: 0.7, dir: 1, ...o }); return this; }
  add(k, x, y, o = {}) { const e = { k, x, y, ...o }; this.ents.push(e); return e; }

  mover(pts, o = {}) {
    return this.add('mover', pts[0][0], pts[0][1], { pts, speed: 3, w: 3, h: 0.5, mode: 'pingpong', style: this.platStyle || 'plank', ...o });
  }
  /** 齿轮：一圈平台绕中心旋转 */
  gear(cx, cy, r, n, speed, w = 2.6) {
    this.props.push({ k: 'gear', x: cx, y: cy, r, n, speed });
    for (let i = 0; i < n; i++) this.add('orbit', cx + r, cy, { cx, cy, r, a0: (i / n) * Math.PI * 2, speed, w, h: 0.4, style: 'gearplate' });
    return this;
  }
  beat(x, y, w, phase) { return this.add('beat', x, y, { w, h: 0.5, phase }); }
  crumble(x, y, w = 2.4) { return this.add('crumble', x, y, { w, h: 0.45 }); }
  spring(x, y, power = 25) { return this.add('spring', x, y, { power }); }
  crystalWall(x, y, h = 4, w = 1.1) { return this.add('wall', x, y, { w, h }); }
  star(x, y) { return this.add('star', x, y); }
  starLine(x0, y0, x1, y1, n) {
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1); this.star(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); }
    return this;
  }
  starArc(x0, x1, y, h, n) {
    for (let i = 0; i < n; i++) { const t = i / (n - 1); this.star(x0 + (x1 - x0) * t, y + Math.sin(t * Math.PI) * h); }
    return this;
  }
  core(x, y) { return this.add('core', x, y, { idx: this.ents.filter((e) => e.k === 'core').length }); }
  dashc(x, y) { return this.add('dashc', x, y); }
  murk(x, a, b, o = {}) { return this.add('murk', x, 0, { a, b, spd: 1.9, ...o }); }
  urchin(x, a, b, o = {}) { return this.add('urchin', x, 0, { a, b, spd: 2.6, ...o }); }
  moth(x, y, o = {}) { return this.add('moth', x, y, { ax: 0, ay: 0.7, spd: 1.6, ...o }); }
  turret(x, o = {}) { return this.add('turret', x, 0, { every: 2.6, range: 17, ...o }); }
  pendulum(x, y, len, o = {}) { return this.add('pend', x, y, { len, amp: 1.0, spd: 1.9, r: 0.95, ph: 0, ...o }); }
  check(x) { return this.add('check', x, 0); }
  goal(x) { return this.add('goal', x, 0); }
  cam(x0, x1, o) { this.cams.push({ x0, x1, ...o }); return this; }
  hint(x0, x1, text) { this.hints.push({ x0, x1, text }); return this; }
  updraft(x, y, w, h) { this.updrafts.push({ x, y, w, h }); return this; }
  prop(k, x, y, o = {}) { this.props.push({ k, x, y, ...o }); return this; }
  mood(x, name) { this.moods.push({ x, name }); return this; }
}

export function heightAt(t, x) {
  const p = t.pts;
  if (x <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (x <= p[i][0]) {
      const a = p[i - 1], b = p[i];
      let u = (x - a[0]) / (b[0] - a[0]);
      u = u * u * (3 - 2 * u);
      return a[1] + (b[1] - a[1]) * u;
    }
  }
  return p[p.length - 1][1];
}
