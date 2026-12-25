// 关卡在逻辑上是二维的 (s, y)，在画面上沿一条三维曲线展开。
// Path 负责把 (s, y, z) 映射到世界坐标：s 沿跑道方向，z 朝向镜头。
const STEP = 0.25;

export class Path {
  /** @param {Array<[number, number]>} segs [长度, 转角(度)]，正转角 = 绕着远处的中心转 */
  constructor(segs, start = -40) {
    this.start = start;
    const total = segs.reduce((a, s) => a + s[0], 0) + 80;
    const n = Math.ceil(total / STEP) + 1;
    let curv = new Float32Array(n);
    let i = Math.round(-start / STEP);
    for (const [len, deg] of segs) {
      const c = ((deg * Math.PI) / 180) / len;
      const cnt = Math.round(len / STEP);
      for (let k = 0; k < cnt && i < n; k++, i++) curv[i] = c;
    }
    for (let pass = 0; pass < 2; pass++) curv = box(curv, Math.round(7 / STEP));
    this.n = n;
    this.px = new Float32Array(n);
    this.pz = new Float32Array(n);
    this.ph = new Float32Array(n);
    let x = 0, z = 0, h = 0;
    for (let k = 0; k < n; k++) {
      this.px[k] = x; this.pz[k] = z; this.ph[k] = h;
      h += curv[k] * STEP;
      x += Math.cos(h) * STEP;
      z -= Math.sin(h) * STEP;
    }
  }

  frame(s, out = {}) {
    const f = (s - this.start) / STEP;
    const last = this.n - 1;
    if (f <= 0 || f >= last) {
      const i = f <= 0 ? 0 : last;
      const d = (f - i) * STEP;
      out.h = this.ph[i];
      out.x = this.px[i] + Math.cos(out.h) * d;
      out.z = this.pz[i] - Math.sin(out.h) * d;
      return out;
    }
    const i = Math.floor(f), t = f - i;
    out.h = this.ph[i] + (this.ph[i + 1] - this.ph[i]) * t;
    out.x = this.px[i] + (this.px[i + 1] - this.px[i]) * t;
    out.z = this.pz[i] + (this.pz[i + 1] - this.pz[i]) * t;
    return out;
  }

  /** 把 (s, y, z) 写入 out（任何有 x/y/z 的对象），返回朝向角 */
  map(s, y, z, out) {
    const f = this.frame(s, TMP);
    out.x = f.x + Math.sin(f.h) * z;
    out.y = y;
    out.z = f.z + Math.cos(f.h) * z;
    return f.h;
  }
}

const TMP = {};

function box(a, r) {
  const out = new Float32Array(a.length);
  let sum = 0;
  for (let i = -r; i < a.length; i++) {
    if (i + r < a.length) sum += a[i + r];
    if (i - r - 1 >= 0) sum -= a[i - r - 1];
    if (i >= 0) out[i] = sum / (2 * r + 1);
  }
  return out;
}
