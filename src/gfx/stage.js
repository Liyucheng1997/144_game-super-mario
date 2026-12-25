// 舞台：把关卡数据长成完整的三维世界，并把逻辑状态映射到画面
import * as THREE from 'three';
import { Path } from '../sim/path.js';
import { heightAt } from '../sim/builder.js';
import { mat, shader, VERT_BASIC, halo, rng, fbm, U } from './materials.js';
import { at, ball, cone, cyl, lathe, merge, mesh, rbox, rock, sculpt, tint, torus, bend, starGeo, gearGeo, mergeVertices } from './kit.js';
import { buildTerrain, terrainMaterial, islandGeo, scatter } from './terrain.js';
import * as F from './flora.js';
import { makeMurk, makeUrchin, makeMoth, makeTurret, makeWhale, makeOwl } from './creatures.js';

const D = new THREE.Object3D(), V = new THREE.Vector3(), HID = new THREE.Matrix4().makeScale(0, 0, 0);
const PHASE = ['#3fe0ff', '#ff6ad5'];

export class Stage {
  constructor(level, world, scene, sky, fx) {
    Object.assign(this, { level, world, scene, sky, fx });
    this.g = new THREE.Group(); scene.add(this.g);
    this.path = level.pathObj = level.pathObj || new Path(level.path);
    this.views = new Map(); this.anim = []; this.R = rng(level.id * 77 + 5);
    this.samples = []; const x1 = Math.max(...level.terrain.map((t) => t.x1)); this.x1 = x1;
    for (let s = -30; s < x1 + 30; s += 4) { const o = {}; this.path.map(s, 0, 0, o); this.samples.push([o.x, o.z, s]); }
    this.brass = mat({ color: '#c8a46a', metalness: 0.78, roughness: 0.38, rim: 0.45, detail: 0.35, key: 'brass' });
    this.stone = mat({ color: '#a79a92', roughness: 0.9, rim: 0.3, detail: 0.7, bump: 0.6, key: 'stone', frag: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.34,.12),smoothstep(.52,.72,fbm3(vWP*.8))*.75);' });
    this.seaMode(level.theme === 'cave' ? 1 : 0, level.theme === 'cave' ? -13.5 : level.theme === 'meadow' ? -17 : -24);
    this.accent = new THREE.PointLight('#ffb050', 0, 30, 1.5); this.add(this.accent); this.src = []; // 全场固定一盏补光，光源数量不变就不会触发着色器重编译
    this.terrain(); this.boxes(); this[level.theme](); this.props(); this.entities();
  }
  lamp(parent, color, dist, x, y, z) { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); const l = { o, color: new THREE.Color(color), distance: dist, intensity: 0 }; this.src.push(l); return l; }
  light(hp) { let b = null, bs = 0; for (const l of this.src) { if (l.intensity <= 0) continue; l.o.getWorldPosition(V); const s = l.intensity / (6 + V.distanceToSquared(hp)); if (s > bs) { bs = s; b = l; } } const a = this.accent; if (!b) { a.intensity = 0; return; } b.o.getWorldPosition(a.position); a.color.copy(b.color); a.distance = b.distance; a.intensity = b.intensity; }
  seaMode(m, y) { this.sky.sea.material.uniforms.uMode.value = m; this.sky.sea.position.y = y; }
  put(o, s, y, z = 0, ry = 0) { const h = this.path.map(s, y, z, o.position); o.rotation.y = h + ry; return o; }
  add(o) { this.g.add(o); return o; }
  L(s, y, z, o = {}) { const p = {}; const h = this.path.map(s, y, z, p); return { ...p, ...o, ry: (o.ry || 0) + h }; }
  clear(x, z, r) { for (const q of this.samples) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < r * r) return false; return true; }
  floor(s) { let b = null, bd = 1e9; for (const t of this.level.terrain) { const d = s < t.x0 ? t.x0 - s : s > t.x1 ? s - t.x1 : 0; if (d < bd) { bd = d; b = t; } } return heightAt(b, s); }
  floorTop(s) { let m = -99; for (let k = -6; k <= 6; k++) m = Math.max(m, this.floorAvg(s + k * 4)); return m; }
  floorAvg(s) { let y = 0; for (let k = -3; k <= 3; k++) y += this.floor(s + k * 4); return y / 7; }

  terrain() {
    const m = terrainMaterial(this.level.theme), th = this.level.theme;
    for (const t of this.level.terrain) { const o = mesh(buildTerrain(this.level, t, th === 'tower' ? { back: 7.4, front: 2 } : th === 'summit' ? { back: 17, front: 3.2 } : {}), m); this.add(o); }
    if (th === 'tower' || th === 'summit') { // 黄铜镶边 + 托架
      const l = [];
      for (const t of this.level.terrain) {
        const y = t.pts[0][1], n = Math.ceil((t.x1 - t.x0) / 0.8), f = th === 'tower' ? 2 : 3.2;
        const strip = (yy, h, z, d) => { const g = new THREE.BoxGeometry(t.x1 - t.x0 + 0.16, h, d, n, 1, 1); g.translate((t.x0 + t.x1) / 2, yy, z); l.push(bend(g, this.path)); };
        strip(y - 0.1, 0.24, f + 0.04, 0.16); strip(y - 0.62, 0.1, f + 0.03, 0.12); strip(t.bottom + 0.1, 0.3, f + 0.05, 0.22);
        for (let s = t.x0 + 0.5; s < t.x1; s += 1.5) l.push(bend(at(ball(0.07, 8, 6), s, y - 0.38, f + 0.05), this.path));
      }
      const g = merge(l); g.computeVertexNormals(); this.add(mesh(g, this.brass));
    }
  }

  boxes() {
    for (const b of this.level.boxes) {
      const brass = b.style === 'brass', cave = this.level.theme === 'cave';
      const n = Math.ceil(b.w), g = brass ? rbox(b.w, b.h, 2.4, 0.08) : sculpt(rockBox(b.w, b.h, 2.6, b.x), () => {});
      g.translate(b.x + b.w / 2, b.y - b.h / 2, -0.1);
      const o = mesh(bend(g, this.path), brass ? this.brass : cave ? (this.caveBox ||= mat({ color: '#4a4f80', roughness: 0.6, rim: 0.6, bump: 0.8, detail: 0.7, key: 'cbox' })) : this.stone); o.geometry.computeVertexNormals(); this.add(o);
      if (!brass && !cave) this.grassPatch(b.x + 0.1, b.x + b.w - 0.1, b.y, -1.1, 1.0, 40);
      if (cave) for (let i = 0; i < 2; i++) { const c = mesh(F.crystalGeo(b.x + i, 5, 0.9), this.cm(i)); this.put(c, b.x + b.w * (0.3 + i * 0.4), b.y - b.h * (0.3 + 0.35 * i), 1.2); c.rotation.x = 1.1; this.add(c); }
      void n;
    }
    for (const p of this.level.plats) { const o = this.slab(p.w, p.style, p.x); this.put(o, p.x + p.w / 2, p.y); this.add(o); }
    for (const s of this.level.spikes) {
      const l = []; for (let i = 0; i < s.w * 4; i++) { const h = 0.5 + this.R() * 0.5; l.push(at(cone(0.15, h, 5), s.x + ((i + 0.5) / (s.w * 4)) * s.w, s.y + (s.dir * h) / 2 - 0.05, (this.R() - 0.5) * 1.8, (this.R() - 0.5) * 0.5, this.R() * 3, (this.R() - 0.5) * 0.5 + (s.dir < 0 ? Math.PI : 0))); }
      this.add(mesh(bend(merge(l), this.path), mat({ color: '#ff5c86', roughness: 0.25, rim: 1, flatShading: true, key: 'spk', glow: 'outgoingLight+=vec3(1.,.12,.32)*(.45+.25*sin(uTime*3.+vWP.x));' })));
    }
  }
  cm(i = 0) { return (this['_cm' + i] ||= [F.crystalMat('#48e0ff', '#2a48ff', 1, 'a'), F.crystalMat('#d58aff', '#6a2aff', 1, 'b'), F.crystalMat('#7dffcf', '#0f8a8a', 0.9, 'c')][i % 3]); }

  slab(w, style, seed = 0) {
    const g = new THREE.Group();
    if (style === 'brass') {
      g.add(mesh(merge([at(rbox(w, 0.2, 2.1, 0.06), 0, -0.1, 0), at(rbox(w * 0.8, 0.12, 1.7, 0.05), 0, -0.25, 0), at(cyl(0.3, 0.12, 0.35, 16), 0, -0.45, 0), ...[-1, 1].map((s) => at(torus(0.16, 0.04, 8, 20), s * (w / 2 - 0.25), -0.3, 1.02))]), this.brass));
      const l = mesh(at(rbox(w * 0.86, 0.045, 0.05, 0.02), 0, -0.1, 1.06), new THREE.MeshStandardMaterial({ color: '#ffcf80', emissive: '#ff9a3a', emissiveIntensity: 2.4 }), false); g.add(l);
    } else if (style === 'shell') {
      g.add(mesh(at(rockBox(w, 0.5, 2.2, seed), 0, -0.25, 0), (this.caveSlab ||= mat({ color: '#5a62a0', roughness: 0.4, rim: 0.8, bump: 0.6, key: 'cslab' }))));
    } else {
      const r = rockBox(w, 0.75, 2.3, seed); sculpt(r, (v) => { if (v.y < 0) { const k = 1 + v.y * 0.7; v.x *= k; v.z *= k; v.y *= 1.35; } }); g.add(mesh(at(r, 0, -0.4, 0), this.stone));
      const R = rng(seed * 7 + 3), l = []; for (let i = 0; i < w * 34; i++) l.push({ x: (R() - 0.5) * w * 0.94, y: -0.05, z: (R() - 0.5) * 2, ry: R() * 6, s: 0.5 + R() * 0.45 }); g.add(F.instanced(F.bladeGeo(), this.gm || (this.gm = F.grassMat()), l, { shadow: false }));
    }
    return g;
  }
  grassPatch(x0, x1, y, z0, z1, d) { const l = []; for (let i = 0; i < (x1 - x0) * d; i++) l.push(this.L(x0 + this.R() * (x1 - x0), y - 0.05, z0 + this.R() * (z1 - z0), { ry: this.R() * 6, s: 0.6 + this.R() * 0.5 })); this.add(F.instanced(F.bladeGeo(), this.gm || (this.gm = F.grassMat()), l, { shadow: false })); }

  // =============================================================== 第一章
  meadow() {
    const { level, R } = this, gm = (this.gm = F.grassMat());
    const fl = [F.flowerGeo('#ffffff', '#ffd24a'), F.flowerGeo('#ff8fa8', '#ffe28a'), F.flowerGeo('#a98bff', '#fff0b0'), F.flowerGeo('#ffc23a', '#a8541a')], fm = mat({ vertexColors: true, roughness: 0.8, wind: 0.9, rim: 0.2, back: 0.3, side: THREE.DoubleSide, key: 'fl' });
    const trees = F.TREES.map((t, i) => ({ f: F.foliageGeo(i * 3 + 2, t.blobs, t.n), t: F.trunkGeo(t.h, t.r, i), l: [] })), bush = F.foliageGeo(31, F.bushBlobs, 110, 0.4), bushL = [];
    const rocks = [1, 2, 3].map((i) => rock(i, 0.5, 0.75)), rl = [[], [], []];
    for (const t of level.terrain) {
      const len = t.x1 - t.x0;
      for (let a = t.x0; a < t.x1; a += 22) { // 分块便于视锥剔除
        const seg = { ...t, x0: a, x1: Math.min(t.x1, a + 22) }, l = [];
        scatter(level, Object.assign(Object.create(t), seg), 150, -6.2, 2.05, 1, (s, y, z, r) => { if (Math.abs(z) < 0.55 && r() < 0.55) return; const n = fbm(s * 0.3, z * 0.3, 4, 2); l.push(this.L(s, y - 0.05, z, { ry: r() * 6.28, s: (0.55 + r() * 0.5) * (1 + n * 0.7) * (z > 1.6 ? 0.75 : z < -2 ? 1.25 : 0.85) })); });
        const m = F.instanced(F.bladeGeo(), gm, l, { shadow: false }); this.add(m);
      }
      const buckets = [[], [], [], []];
      scatter(level, t, 7, -5.8, 1.9, 9, (s, y, z, r) => { if (Math.abs(z) < 0.7) return; const c = fbm(s * 0.16, z * 0.2, 9, 2); const k = Math.min(3, Math.max(0, Math.floor((c + 0.5) * 4))); if (r() < 0.3 + c) buckets[k].push(this.L(s, y - 0.03, z, { ry: r() * 6, s: 0.75 + r() * 0.6 })); });
      buckets.forEach((l, i) => l.length && this.add(F.instanced(fl[i], fm, l, { shadow: false })));
      if (len > 6) {
        scatter(level, t, 0.17, -6, -3.4, 22, (s, y, z, r) => { if (s < t.x0 + 1.4 || s > t.x1 - 1.4) return; const k = Math.floor(r() * 3); if (trees[k].l.some((q) => Math.abs(q.s0 - s) < 3.4)) return; trees[k].l.push(this.L(s, y - 0.12, z, { s: 0.85 + r() * 0.5, ry: r() * 6, s0: s })); });
        scatter(level, t, 0.5, -5.6, -1.7, 33, (s, y, z, r) => bushL.push(this.L(s, y - 0.1, z, { s: 0.6 + r() * 0.8, ry: r() * 6 })));
        scatter(level, t, 0.55, -5.6, 2, 44, (s, y, z, r) => { if (Math.abs(z) < 1.2) return; rl[Math.floor(r() * 3)].push(this.L(s, y, z, { s: (z > 0 ? 0.45 : 0.8) + r() * 0.8, ry: r() * 6 })); });
      }
      // 岛缘垂蔓与瀑布
      if (len > 14 && t.bottom < -5) this.waterfall(t.x0 + len * (0.3 + R() * 0.4), 0, 2.6, t);
    }
    const bark = F.barkMat(), greens = ['#7fb83f', '#5fa04a', '#c7c24a'];
    trees.forEach((t, i) => { if (!t.l.length) return; this.add(F.instanced(t.t, bark, t.l)); this.add(F.instanced(t.f, F.leafMat(greens[i]), t.l)); });
    this.add(F.instanced(bush, F.leafMat('#6aa83c', 0.4), bushL)); rl.forEach((l, i) => l.length && this.add(F.instanced(rocks[i], this.stone, l)));
    this.farIslands(terrainMaterial('meadow'), 46, greens); this.clouds(34, -10, 30); this.birds();
    this.ambient = { color: ['#fff6d0', '#ffe9a0', '#ffffff'], kind: 1, size: 0.09, rate: 9, k: 1.6 }; this.leafy = true;
  }
  waterfall(s, y, w, tr) { y = heightAt(tr, s) - 0.2;
    const g = new THREE.PlaneGeometry(w, 26, 12, 30); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / 26 + 0.5; p.setZ(i, 1.6 + Math.pow(Math.max(0, 1 - v), 0.35) * 2.6); p.setX(i, p.getX(i) * (1 + (1 - v) * 0.7) + s); p.setY(i, y - (1 - v) * 26); } bend(g, this.path); g.computeVertexNormals();
    const m = shader({ vertex: VERT_BASIC, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragment: 'void main(){ float t=1.-vUv.y; vec2 q=vec2(vUv.x*7.,vUv.y*7.+uTime*2.6); float n=fbm2(q*vec2(1.,.35)),f=vn2(q*vec2(3.,.5)); float a=smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x)*smoothstep(1.,.35,t)*smoothstep(0.,.05,t)*(.45+.55*smoothstep(.35,.7,n)); vec3 c=mix(vec3(.35,.68,.88),vec3(1.),smoothstep(.42,.75,n*.7+f*.3)); c*=.75+.35*uSunCol; gl_FragColor=vec4(applyFog(c,vWP,cameraPosition),a*.86); }' });
    const o = new THREE.Mesh(g, m); o.renderOrder = 2; this.add(o); (this.falls ||= []).push(this.L(s, y - 9, 4));
  }
  farIslands(tm, n, greens) {
    const gs = [1, 2, 3, 4].map((i) => islandGeo(i, 1)), ls = [[], [], [], []], tl = [], R = this.R;
    for (let i = 0; i < n * 3 && ls.flat().length < n; i++) {
      const q = this.samples[Math.floor(R() * this.samples.length)], a = R() * 6.28, d = 48 + R() * 140, x = q[0] + Math.cos(a) * d, z = q[1] + Math.sin(a) * d, r = 4 + Math.pow(R(), 2) * 13; if (!this.clear(x, z, r + 40)) continue;
      const y = this.floor(q[2]) - 12 + R() * 30, k = Math.floor(R() * 4); ls[k].push({ x, y, z, s: r, ry: R() * 6 });
      for (let j = 0; j < r * 1.1; j++) { const b = R() * 6.28, e = Math.sqrt(R()) * r * 0.66; tl.push({ x: x + Math.cos(b) * e, y: y + r * 0.09, z: z + Math.sin(b) * e, s: 0.8 + R() * 0.8, ry: R() * 6 }); }
    }
    ls.forEach((l, i) => l.length && this.add(F.instanced(gs[i], tm, l, { shadow: false })));
    const half = tl.filter((_, i) => i % 2), oth = tl.filter((_, i) => !(i % 2));
    [half, oth].forEach((l, i) => { if (l.length) this.add(F.instanced(F.foliageGeo(60 + i, F.TREES[i].blobs, 80, 1.5), F.leafMat(greens[i]), l, { shadow: false })); });
  }
  clouds(n, y0, y1) {
    const R = this.R, gs = [1, 2, 3].map((i) => F.cloudGeo(i * 5)), m = F.cloudMat(this.sky.u), o = [];
    for (let i = 0; i < n * 4 && o.length < n; i++) { const q = this.samples[Math.floor(R() * this.samples.length)], a = R() * 6.28, d = 60 + R() * 150, x = q[0] + Math.cos(a) * d, z = q[1] + Math.sin(a) * d, s = 3 + R() * 6; if (!this.clear(x, z, s * 3 + 34)) continue; const c = new THREE.Mesh(gs[i % 3], m); c.position.set(x, this.floor(q[2]) + y0 + R() * (y1 - y0), z); c.scale.set(s, s * 0.8, s); c.rotation.y = R() * 6; c.renderOrder = 1; this.add(c); o.push(c); }
    this.anim.push((t, dt) => { for (const c of o) c.position.x += dt * 0.35; });
  }
  birds() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, -0.25, 0, 0, 0.2, 0, 0, 0, 0, -0.12, 0.2, 0, 0, -0.25, 0, 0, 0, 0.25, 0.8, 0, 0.25, -0.8].slice(0, 18), 3));
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([0.2, 0, 0, -0.2, 0, 0, -0.1, 0, 1, 0.2, 0, 0, -0.1, 0, -1, -0.2, 0, 0], 3)); w.computeVertexNormals();
    const m = mat({ color: '#f4f6ff', side: THREE.DoubleSide, key: 'bird', vert: 'transformed.y+=abs(position.z)*sin(uTime*7.+instanceMatrix[3].x)*.6;' }), n = 26, im = new THREE.InstancedMesh(w, m, n); im.frustumCulled = false; this.add(im);
    this.anim.push((t) => { const c = this.hero; for (let i = 0; i < n; i++) { const f = i % 2, u = t * (0.09 + f * 0.03) + f * 3 + (Math.floor(i / 2) % 7) * 0.045, r = 42 + (i % 5) * 2.5 + f * 16; D.position.set((c?.x || 0) + Math.cos(u) * r, (c?.y || 0) + 9 + f * 5 + Math.sin(u * 3 + i) * 1.5 + (i % 4), (c?.z || 0) + Math.sin(u) * r); D.rotation.set(0, -u - Math.PI / 2 + Math.PI, 0); D.scale.setScalar(0.85); D.updateMatrix(); im.setMatrixAt(i, D.matrix); } im.instanceMatrix.needsUpdate = true; });
  }

  // =============================================================== 第二章
  cave() {
    const { level, R } = this, tm = terrainMaterial('cave');
    const x0 = -36, x1 = this.x1 + 26, ns = Math.ceil((x1 - x0) / 1.1), nv = 62, P = [], S = [], I = [];
    for (let i = 0; i <= ns; i++) { const s = x0 + ((x1 - x0) * i) / ns, f = this.floorAvg(s), ft = this.floorTop(s) - 0; for (let j = 0; j <= nv; j++) { const v = j / nv, y0 = f - 26 + v * (ft - f + 52); let z = -12 - fbm(s * 0.06, y0 * 0.07, 3, 4) * 9 - fbm(s * 0.22, y0 * 0.25, 7, 3) * 3.4, y = y0; const c = Math.max(0, (y0 - ft - 13) / 9); z += c * c * 9; y -= c * 2 + Math.max(0, fbm(s * 0.5, z * 0.4, 1, 2)) * c * 7; const lo = Math.max(0, (f - 9 - y0) / 14); z -= lo * 3; P.push(s, y, z); S.push(s, 2.5 + Math.abs(fbm(s * 0.1, y * 0.1, 0, 2)) * 5, z); } }
    for (let i = 0; i < ns; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I); bend(g, this.path); g.computeVertexNormals(); const wm = tm.clone(); wm.onBeforeCompile = tm.onBeforeCompile; wm.customProgramCacheKey = tm.customProgramCacheKey; wm.side = THREE.DoubleSide; const wall = new THREE.Mesh(g, wm); wall.receiveShadow = true; wall.frustumCulled = false; this.add(wall);
    // 水晶簇
    const cg = [1, 2, 3, 4].map((i) => F.crystalGeo(i, 9, 2.2, 0.7)), cl = {};
    const push = (k, m, l) => (cl[k + ',' + m] ||= []).push(l);
    for (const t of level.terrain) {
      scatter(level, t, 0.32, -6, -2.2, 3, (s, y, z, r) => push(Math.floor(r() * 4), s < 96 ? (r() < 0.75 ? 0 : 2) : s < 184 ? (r() < 0.75 ? 1 : 0) : r() < 0.6 ? 1 : 2, this.L(s, y - 0.1, z, { s: 0.6 + r() * 1.0, ry: r() * 6 })));
      scatter(level, t, 0.22, 1.35, 1.95, 4, (s, y, z, r) => push(Math.floor(r() * 4), Math.floor(r() * 3), this.L(s, y - 0.1, z, { s: 0.2 + r() * 0.22, ry: r() * 6 })));
    }
    for (let s = -20; s < this.x1 + 14; s += 5.5) { const f = this.floorAvg(s); push(Math.floor(R() * 4), s < 96 ? 0 : s < 184 ? 1 : Math.floor(R() * 2) + 1, this.L(s + R() * 4, f - 9 + R() * 17, -10.5 - R() * 2, { s: 1.6 + R() * 2.2, rx: 0.9 + R() * 0.5, ry: (R() - 0.5) * 0.9 })); }
    for (const k in cl) { const [a, b] = k.split(',').map(Number); this.add(F.instanced(cg[a], this.cm(b), cl[k], { shadow: false })); }
    // 菌菇林
    const mm = mat({ vertexColors: true, roughness: 0.5, rim: 0.8, back: 0.2, wind: 0.08, key: 'mush', glow: 'outgoingLight+=diffuseColor.rgb*(.35+.5*smoothstep(.4,1.4,vLP.y))*(.7+.45*uBeat);' });
    const cols = [['#38e0e8', '#1a5fa8'], ['#c08aff', '#5a2ab0'], ['#7dffb8', '#138a7a']], ml = cols.map(() => []), sl = cols.map(() => []);
    for (const t of level.terrain) { scatter(level, t, 0.42, -6.2, -2, 8, (s, y, z, r) => ml[Math.floor(r() * 3)].push(this.L(s, y - 0.1, z, { s: 0.7 + Math.pow(r(), 2) * 3, ry: r() * 6 }))); scatter(level, t, 1.4, -4, 1.9, 9, (s, y, z, r) => { if (Math.abs(z) > 1) sl[Math.floor(r() * 3)].push(this.L(s, y - 0.05, z, { s: 0.16 + r() * 0.28, ry: r() * 6 })); }); }
    cols.forEach((c, i) => { const q = F.mushroomGeo(i + 1, 1.3, 0.75, ...c); this.add(F.instanced(q, mm, [...ml[i], ...sl[i]])); });
    const gm = F.grassMat('#0a4a5a', '#3ad8c0', 0.5); for (const t of level.terrain) { const l = []; scatter(level, t, 30, -5.5, 2, 2, (s, y, z, r) => { if (Math.abs(z) < 0.8 || fbm(s * 0.35, z * 0.4, 2, 2) < 0) return; l.push(this.L(s, y - 0.04, z, { ry: r() * 6, s: 0.4 + r() * 0.45 })); }); if (l.length) this.add(F.instanced(F.bladeGeo(), gm, l, { shadow: false })); }
    // 钟乳石前景与光柱
    const st = []; for (let s = -16; s < this.x1 + 10; s += 7) { const f = this.floorAvg(s); if (R() < 0.6) st.push(this.L(s + R() * 5, this.floorTop(s) + 15, -6 - R() * 4, { sx: 0.8 + R(), sy: 3 + R() * 4, sz: 0.8 + R(), rx: Math.PI })); }
    this.add(F.instanced(at(rock(9, 1, 1, 2, 0.4), 0, 0, 0), mat({ color: '#4a5490', roughness: 0.7, rim: 0.6, detail: 0.8, bump: 0.8, key: 'stal' }), st));
    for (let s = 6; s < this.x1; s += 27) this.shaft(s + R() * 8, this.floorAvg(s), -5 - R() * 3, s < 96 || s > 292 ? '#7fe0ff' : s < 184 ? '#c8a0ff' : '#ff9a7a');
    this.ambient = { color: ['#6af0ff', '#c79aff', '#8affc8'], kind: 1, size: 0.1, rate: 16, k: 2.2 };
  }
  shaft(s, y, z, c) {
    const g = cyl(1.1, 3.2, 24, 24, true); const m = shader({ uniforms: { uC: { value: new THREE.Color(c) } }, vertex: VERT_BASIC, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fragment: 'uniform vec3 uC; void main(){ vec3 Vv=normalize(cameraPosition-vWP); float e=pow(abs(dot(normalize(vN),Vv)),2.2); float n=.6+.6*vn2(vec2(vUv.x*22.,uTime*.12))*vn3(vWP*.5+vec3(0.,uTime*.15,0.)); gl_FragColor=vec4(uC*e*n*smoothstep(0.,.3,vUv.y)*smoothstep(1.,.8,vUv.y)*.3,1.); }' });
    const o = new THREE.Mesh(g, m); this.put(o, s, y + 9, z); o.rotation.z = 0.16; o.renderOrder = 3; this.add(o);
  }

  // =============================================================== 第三章
  tower() {
    const { path } = this, o = {}, mid = 134; path.map(mid, 0, 0, o); const a = {}, b = {}; path.map(70, 0, 0, a); path.map(70 + 41.2 * 1.0, 0, 0, b);
    const Rr = 240 / ((600 * Math.PI) / 180), h = path.frame(mid).h; this.c = { x: o.x - Math.sin(h) * Rr, z: o.z - Math.cos(h) * Rr };
    this.towerCore(this.c, 15.7, -46, 74); this.clouds(30, -14, 26); this.spires(); this.lanterns(260);
    this.ambient = { color: ['#ffd28a', '#ffb060', '#fff0c0'], kind: 1, size: 0.08, rate: 8, k: 1.8 };
  }
  towerCore(c, r, y0, y1) {
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z); this.add(g); const H = y1 - y0;
    const wall = mat({ roughness: 0.85, rim: 0.25, bump: 0.2, key: 'twall', frag: `{ float a=atan(vLP.z,vLP.x)*${r.toFixed(1)}; vec2 q=vec2(a/1.7,vWP.y/.85); q.x+=step(1.,mod(q.y,2.))*.5; vec2 f=fract(q),id=floor(q); float e=min(min(f.x,1.-f.x)*1.7,min(f.y,1.-f.y)*.85); float rr=h21(id); vec3 c=mix(vec3(.36,.3,.42),vec3(.6,.5,.54),rr); c=mix(c,vec3(.32,.4,.52),step(.86,rr)*.8); c*=.75+.45*fbm3(vWP*.5); c*=mix(.45,1.,smoothstep(.02,.08,e)); diffuseColor.rgb=c; }` });
    const t = mesh(at(cyl(r, r + 1.2, H, 72, true), 0, (y0 + y1) / 2, 0), wall); g.add(t);
    const tr = []; for (let y = y0 + 6; y < y1; y += 8) tr.push(at(torus(r + 0.25, 0.32, 8, 72), 0, y, 0, Math.PI / 2), at(torus(r + 0.12, 0.13, 6, 72), 0, y - 0.8, 0, Math.PI / 2)); for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283; tr.push(at(rbox(0.7, H, 1.1, 0.1), Math.cos(q) * r, (y0 + y1) / 2, Math.sin(q) * r, 0, -q, 0)); } g.add(mesh(merge(tr), this.brass));
    // 发光拱窗
    const ws = new THREE.Shape(); ws.moveTo(-0.6, 0); ws.lineTo(-0.6, 1.7); ws.absarc(0, 1.7, 0.6, Math.PI, 0, true); ws.lineTo(0.6, 0); ws.closePath(); const wg = new THREE.ExtrudeGeometry(ws, { depth: 0.12, bevelEnabled: false, curveSegments: 10 }), wl = [], fl = []; const fr = new THREE.ExtrudeGeometry(ws, { depth: 0.2, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.05, bevelSegments: 2 });
    for (let y = y0 + 9; y < y1 - 3; y += 8) for (let i = 0; i < 24; i++) { if (this.R() < 0.25) continue; const q = ((i + 0.5) / 24) * 6.283; const e = { x: Math.sin(q) * (r + 0.02), y: y + 0.4, z: Math.cos(q) * (r + 0.02), ry: q }; fl.push(e); wl.push({ ...e, x: Math.sin(q) * (r + 0.2), z: Math.cos(q) * (r + 0.2) }); }
    g.add(F.instanced(fr, this.brass, fl, { shadow: false })); g.add(F.instanced(wg, mat({ color: '#3a2210', key: 'win', glow: 'outgoingLight+=vec3(1.,.5,.16)*(1.1+.6*h21(floor(vWP.xz*.7)+floor(vWP.y*.12)))*(.45+.55*step(.08,abs(vLP.x)))*(.5+.5*step(.06,abs(fract(vLP.y*1.3)-.5)));' }), wl, { shadow: false }));
    // 外露齿轮
    const gg = [gearGeo(3.4, 18, 0.5), gearGeo(2.1, 12, 0.5), gearGeo(5, 26, 0.6)], gs = []; let k = 0; for (let y = y0 + 12; y < y1 - 4; y += 6.5) for (let i = 0; i < 3; i++) { const q = k * 2.17 + i * 2.1, m = mesh(gg[k % 3], this.brass, false); m.position.set(Math.sin(q) * (r + 0.7), y, Math.cos(q) * (r + 0.7)); m.rotation.y = q; g.add(m); gs.push([m, (k % 2 ? 1 : -1) * [0.35, 0.56, 0.24][k % 3]]); k++; }
    this.anim.push((t, dt) => { for (const [m, v] of gs) m.rotateZ(v * dt); });
    // 巨型钟面
    for (const [y, q] of [[14, 2.6], [30, 5.0], [50, 1.1], [62, 3.6]]) { if (y > y1 - 6) continue; const f = this.clock(5.2); f.position.set(Math.sin(q) * (r + 1.3), y, Math.cos(q) * (r + 1.3)); f.rotation.y = q; g.add(f); }
    const roof = lathe([[r + 2, 0], [r + 1.6, 1.2], [r * 0.8, 6], [r * 0.45, 13], [r * 0.16, 22], [0, 33]].map((p) => [p[0], p[1]]), 40); if (this.level.theme === 'tower') { g.add(mesh(at(roof, 0, y1, 0), mat({ color: '#3f5f8f', roughness: 0.5, metalness: 0.3, rim: 0.5, detail: 0.4, key: 'roof', frag: 'diffuseColor.rgb*=.75+.35*step(.12,fract(vLP.y*.9))*step(.08,fract(atan(vLP.z,vLP.x)*9.));' }))); const st = mesh(starGeo(2.2, 1), new THREE.MeshStandardMaterial({ color: '#ffe6a0', emissive: '#ffb340', emissiveIntensity: 2.5 }), false); st.position.y = y1 + 34.5; g.add(st); this.anim.push((t) => (st.rotation.y = t * 0.5)); }
  }
  clock(r) {
    const g = new THREE.Group(); g.add(mesh(at(cyl(r, r, 0.4, 56), 0, 0, 0, Math.PI / 2), mat({ color: '#ffe9c0', key: 'clk', glow: 'outgoingLight+=vec3(1.,.72,.36)*(.55+.25*smoothstep(3.,.0,length(vLP.xy)));' }), false)); const l = [at(torus(r, 0.4, 12, 56), 0, 0, 0.12), at(torus(r * 0.72, 0.07, 8, 56), 0, 0, 0.26), at(ball(0.42, 16, 10), 0, 0, 0.3, 0, 0, 0, 1, 1, 0.5)]; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; l.push(at(rbox(0.16, i % 3 ? 0.65 : 1.15, 0.12, 0.03), Math.sin(a) * r * 0.86, Math.cos(a) * r * 0.86, 0.25, 0, 0, -a)); } g.add(mesh(merge(l), this.brass));
    const dk = mat({ color: '#2c2238', metalness: 0.6, roughness: 0.4, key: 'hand' }), hd = (len, w) => { const p = new THREE.Group(); p.add(mesh(at(sculpt(rbox(w, len, 0.1, 0.03), (v) => { v.x *= 1.2 - (v.y / len + 0.5) * 0.8; }), 0, len * 0.38, 0), dk)); p.position.z = 0.36; g.add(p); return p; }; const a = hd(r * 0.78, 0.26), b = hd(r * 0.52, 0.36); this.anim.push((t) => { a.rotation.z = -Math.floor(t * 2) * 0.105 - Math.min(1, (t * 2) % 1 * 6) * 0.105; b.rotation.z = -t * 0.018; }); return g;
  }
  spires() {
    const R = this.R, g = merge([at(cyl(2.4, 3, 44, 14), 0, -22, 0), at(cone(3.4, 13, 14), 0, 6.5, 0), at(torus(2.8, 0.35, 6, 20), 0, 0, 0, Math.PI / 2), at(torus(2.7, 0.25, 6, 20), 0, -9, 0, Math.PI / 2)]), m = mat({ color: '#6a5a7a', roughness: 0.8, rim: 0.4, key: 'spire', frag: 'diffuseColor.rgb*=.7+.5*fbm3(vWP*.4); if(vLP.y>.2) diffuseColor.rgb=vec3(.2,.29,.46);', glow: '{ vec2 q=vec2(atan(vLP.z,vLP.x)*3.8,vLP.y*.34); vec2 f=abs(fract(q)-.5); outgoingLight+=vec3(1.,.52,.18)*step(f.x,.13)*step(f.y,.24)*step(.45,h21(floor(q)+3.))*step(vLP.y,-1.)*1.9; }' }), l = [];
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 62 + R() * 130; l.push({ x: this.c.x + Math.cos(a) * d, y: -14 + R() * 58, z: this.c.z + Math.sin(a) * d, s: 0.8 + R() * 1.3 }); } this.add(F.instanced(g, m, l, { shadow: false }));
  }
  /** 漫天孔明灯 */
  lanterns(n) {
    const g = merge([tint(lathe([[0.2, 0], [0.3, 0.3], [0.32, 0.6], [0.2, 0.85], [0, 0.92]], 12), '#ffffff')]), R = this.R, l = []; for (let i = 0; i < n; i++) { const a = R() * 6.28, d = 56 + Math.pow(R(), 1.4) * 90; if (!this.clear(this.c.x + Math.cos(a) * d, this.c.z + Math.sin(a) * d, 36)) continue; l.push({ x: this.c.x + Math.cos(a) * d, y: R() * 110 - 25, z: this.c.z + Math.sin(a) * d, s: 0.9 + R() * 0.9 }); }
    const im = F.instanced(g, mat({ color: '#ffb060', side: THREE.DoubleSide, key: 'lan', vert: '{ float yy=instanceMatrix[3].y; float ny=mod(yy+uTime*.75+25.,110.)-25.; transformed.y+=(ny-yy)/instanceMatrix[1].y; transformed.x+=sin(uTime*.4+yy)*1.2; }', glow: 'outgoingLight+=vec3(1.,.42,.12)*(2.6-vLP.y*1.9)*(.85+.15*sin(uTime*6.+vWP.x*9.))*uLan;', fragPars: 'uniform float uLan;', uniforms: { uLan: (this.uLan = { value: 0.2 }) } }), l, { shadow: false }); im.frustumCulled = false; this.add(im);
    this.anim.push(() => { this.uLan.value += ((this.sky.cur.stars > 0.3 || this.level.theme === 'summit' ? 1 : 0.25) - this.uLan.value) * 0.02; });
  }

  // =============================================================== 终章
  summit() {
    const o = {}, h = this.path.map(22, 0, -46, o); this.c = { x: o.x, z: o.z }; const e = {}; this.path.map(22, 0, -7, e);
    const g = new THREE.Group(); g.position.set(e.x, 0, e.z); g.rotation.y = h; this.add(g);
    g.add(mesh(at(cyl(27, 24, 5, 80), 0, -2.62, 0), terrainMaterialPlain())); g.add(mesh(merge([at(torus(27, 0.42, 10, 96), 0, -0.3, 0, Math.PI / 2), at(torus(26.3, 0.2, 8, 96), 0, -2.6, 0, Math.PI / 2)]), this.brass));
    // 地面大钟
    const inl = []; for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283; inl.push(at(new THREE.BoxGeometry(i % 5 ? 0.12 : 0.34, 0.03, i % 5 ? 0.8 : 2), Math.sin(a) * 21, 0.015, Math.cos(a) * 21, 0, a, 0)); } inl.push(at(new THREE.TorusGeometry(19, 0.1, 4, 96), 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.3), at(new THREE.TorusGeometry(23, 0.14, 4, 96), 0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.3)); g.add(mesh(merge(inl), mat({ color: '#ffcf80', metalness: 0.7, roughness: 0.3, key: 'inl', glow: 'outgoingLight+=vec3(.9,.42,1.)*(.35+.6*uBeat);' }), false));
    for (let i = 0; i < 9; i++) { const a = Math.PI + ((i - 4) / 4) * 1.25, p = new THREE.Group(); p.position.set(Math.sin(a) * 23.5, 0, Math.cos(a) * 23.5); p.rotation.y = a; const br = i % 3 === 1, H = br ? 4.5 : 8.5; p.add(mesh(merge([at(cyl(0.62, 0.72, H, 14), 0, H / 2, 0), at(rbox(1.9, 0.5, 1.9, 0.08), 0, 0.25, 0), ...(br ? [at(rock(i, 0.7, 0.8), 0, H, 0)] : [at(rbox(1.8, 0.45, 1.8, 0.08), 0, H, 0)])]), this.stone)); if (!br) { const l = mesh(starGeo(0.5, 0.3), new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#c06aff', emissiveIntensity: 3 }), false); l.position.y = H + 1; p.add(l); const hl = halo('#b060ff', 4, 0.5); hl.position.y = H + 1; p.add(hl); this.anim.push((t) => { l.rotation.y = t + i; l.position.y = H + 1 + Math.sin(t * 1.5 + i) * 0.12; }); } g.add(p); }
    const rg = [[13, 40, 1.1, -34, -1, 0.07], [6.5, 22, 0.9, -29, 5, -0.14]]; for (const [r, n, w, z, y, v] of rg) { const m = mesh(gearGeo(r, n, w), this.brass, false); m.position.set(r > 10 ? 0 : 16, y, z); g.add(m); this.anim.push((t, dt) => m.rotateZ(v * dt)); }
    this.towerCore({ x: e.x, z: e.z }, 19, -70, -4.6); this.clouds(26, -16, 22); this.spires(); this.lanterns(140);
    this.ambient = { color: ['#d08aff', '#ff8ac0', '#8a9aff'], kind: 1, size: 0.1, rate: 14, k: 2 };
    this.owl = makeOwl(); this.add(this.owl.g); this.owlL = this.lamp(this.owl.g, '#ff5fae', 22, 2, 0.5, 0); this.feathers = []; this.waves = [];
    const fg = merge([tint(sculpt(cone(0.3, 2.4, 6), (v) => { v.z *= 0.3; }).rotateX(Math.PI), '#7a5fd0')]), fm = mat({ vertexColors: true, metalness: 0.5, roughness: 0.3, rim: 1.4, key: 'fea', glow: 'outgoingLight+=vec3(1.,.3,.8)*.5;' });
    for (let i = 0; i < 14; i++) { const m = mesh(fg, fm); m.visible = false; const tell = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3f8a', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); tell.visible = false; this.add(m); this.add(tell); this.feathers.push([m, tell]); }
    for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(sculpt(new THREE.CylinderGeometry(0.15, 0.75, 1.3, 20, 6, true), () => {}), shader({ vertex: VERT_BASIC, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fragment: 'void main(){ float n=fbm2(vec2(vUv.x*9.,vUv.y*3.-uTime*4.)); gl_FragColor=vec4(vec3(1.6,.4,1.2)*smoothstep(.25,.7,n+(.5-vUv.y)*.7),1.); }' })); w.scale.z = 3; w.visible = false; this.add(w); this.waves.push(w); }
  }

  // =============================================================== 摆件
  props() {
    for (const p of this.level.props) {
      if (p.k === 'gear') { const m = mesh(gearGeo(p.r + 0.35, Math.round(p.r * 5), 0.55, 0.62, p.n), this.brass); this.put(m, p.x, p.y, -1.75); this.add(m); const hub = mesh(merge([at(cyl(0.7, 0.7, 2.2, 24), 0, 0, 0, Math.PI / 2), at(cyl(0.35, 0.35, 6, 12), 0, 0, -3, Math.PI / 2)]), this.brass); this.put(hub, p.x, p.y, -1.9); this.add(hub); const h = m.rotation.y; this.anim.push(() => { m.rotation.set(0, h, 0); m.rotateZ(this.world.d.t * p.speed); }); }
      else if (p.k === 'arch') { const l = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; l.push(at(rockBox(1.5, 1.4, 1.5, i), Math.cos(a) * 5, Math.sin(a) * 5 + 3, 0, 0, 0, a)); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) l.push(at(rockBox(1.5, 1.15, 1.5, i + s * 9), s * 5, 2.4 - i * 1.15, 0)); const m = mesh(merge(l), this.stone); this.put(m, p.x, p.y - 2, p.z); m.scale.setScalar(p.s); this.add(m); const isl = mesh(islandGeo(8, 11), terrainMaterial('meadow'), false); this.put(isl, p.x, p.y - 7.8, p.z); this.add(isl); }
      else if (p.k === 'fan') { const g = new THREE.Group(); g.add(mesh(merge([at(torus(p.w / 2, 0.2, 10, 36), 0, 0, 0, Math.PI / 2), at(cyl(p.w / 2, p.w / 2 - 0.5, 1.2, 30, true), 0, -0.6, 0)]), this.brass)); const b = mesh(merge([0, 1, 2, 3, 4].map((i) => at(sculpt(rbox(p.w * 0.45, 0.06, 0.6, 0.02), (v) => { v.y += v.z * 0.45; }), Math.cos(i * 1.2566) * p.w * 0.24, 0, Math.sin(i * 1.2566) * p.w * 0.24, 0, -i * 1.2566, 0))), this.brass); g.add(b); this.anim.push((t) => (b.rotation.y = t * 11)); this.put(g, p.x, p.y); this.add(g);
        const u = this.level.updrafts[0], c = new THREE.Mesh(cyl(u.w * 0.55, u.w * 0.42, u.h, 28, true), shader({ vertex: VERT_BASIC, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fragment: 'void main(){ float n=vn2(vec2(vUv.x*26.,vUv.y*5.-uTime*3.2)); float l=smoothstep(.72,.95,n)+.12; gl_FragColor=vec4(vec3(1.,.85,.62)*l*.42*smoothstep(0.,.1,vUv.y)*smoothstep(1.,.6,vUv.y),1.); }' })); this.put(c, u.x + u.w / 2, u.y + u.h / 2); c.renderOrder = 4; this.add(c); }
      else if (p.k === 'beacon') this.beacon(p);
    }
  }
  beacon(p) {
    const g = new THREE.Group(), th = this.level.theme; this.put(g, p.x, p.y, p.z); g.position.y -= 0.1; this.add(g);
    g.add(mesh(sculpt(lathe([[2.6, -1], [2.5, 0.2], [2.0, 0.5], [1.55, 1.4], [1.25, 6], [1.15, 8.4], [1.7, 8.9], [1.75, 9.2], [0, 9.2]], 28), () => {}), mat({ color: '#e6ddd0', roughness: 0.8, rim: 0.35, bump: 0.3, detail: 0.4, key: 'bcn', frag: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.45,.58),step(.5,fract(vLP.y*.23+atan(vLP.z,vLP.x)*.159)));' })));
    g.add(mesh(merge([at(torus(1.72, 0.12, 8, 32), 0, 9.2, 0, Math.PI / 2), at(torus(1.35, 0.1, 8, 32), 0, 12.2, 0, Math.PI / 2), ...[0, 1, 2, 3, 4, 5].map((i) => at(cyl(0.06, 0.06, 3, 8), Math.cos(i * 1.047) * 1.35, 10.7, Math.sin(i * 1.047) * 1.35)), at(lathe([[1.6, 0], [1.1, 0.7], [0.3, 1.8], [0, 2.7]], 24), 0, 12.2, 0), at(torus(1.3, 0.1, 8, 24), 0, 5, 0, Math.PI / 2)]), this.brass));
    const m = new THREE.MeshStandardMaterial({ color: '#cbb890', emissive: '#ffb340', emissiveIntensity: 0.05 }), st = mesh(starGeo(0.95, 0.5), m, false); st.position.y = 10.7; g.add(st);
    const hl = halo('#ffc060', 13, 0); hl.position.y = 10.7; g.add(hl); const pl = this.lamp(g, '#ffb860', 60, 0, 10.7, 3);
    const beam = new THREE.Mesh(at(cyl(9, 0.7, 120, 32, true), 0, 60, 0), shader({ uniforms: { uOn: (this.uBeam = { value: 0 }) }, vertex: VERT_BASIC, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fragment: 'uniform float uOn; void main(){ vec3 Vv=normalize(cameraPosition-vWP); float e=pow(abs(dot(normalize(vN),Vv)),1.6); gl_FragColor=vec4(vec3(1.,.7,.34)*.6*e*pow(1.-vUv.y,1.5)*uOn*(.8+.3*vn2(vec2(vUv.x*30.,uTime))),1.); }' })); beam.position.y = 10.7; beam.visible = false; g.add(beam);
    let on = 0; this.lit = false; this.beaconPos = new THREE.Vector3(); g.updateMatrixWorld(); st.getWorldPosition(this.beaconPos);
    this.anim.push((t, dt) => { on += ((this.lit ? 1 : 0) - on) * (1 - Math.exp(-dt * 2.2)); st.rotation.y = t * (0.4 + on * 2); m.emissiveIntensity = 0.05 + on * 3.5; hl.material.opacity = on * 0.5; pl.intensity = on * 130; beam.visible = on > 0.01; this.uBeam.value = on; }); void th;
  }

  // =============================================================== 实体
  entities() {
    const { ents } = this.world.d; const stars = ents.filter((e) => e.k === 'star');
    const sm = mat({ color: '#ffe48a', roughness: 0.25, metalness: 0.3, rim: 0.6, key: 'star', glow: 'outgoingLight+=vec3(1.,.62,.16)*(1.15+.5*sin(uTime*4.+vWP.x));' });
    this.starI = new THREE.InstancedMesh(starGeo(0.27, 0.17), sm, Math.max(1, stars.length)); this.starI.frustumCulled = false; this.stars = stars.map((e) => { const o = {}; const h = this.path.map(e.x, e.y, 0, o); return { e: e.id, ...o, h }; }); this.add(this.starI);
    for (const e of ents) if (e.k !== 'star') { const v = this.view(e); if (v) { this.views.set(e.id, v); this.add(v.g); } }
    this.orbs = []; const og = new THREE.IcosahedronGeometry(0.34, 4);
    for (let i = 0; i < 26; i++) { const g = new THREE.Group(), uH = { value: 0 }; g.add(new THREE.Mesh(og, shader({ uniforms: { uHot: uH }, vertex: VERT_BASIC, fragment: 'uniform float uHot; void main(){ vec3 Vv=normalize(cameraPosition-vWP); float f=1.-max(dot(normalize(vN),Vv),0.); float n=fbm3(vWP*3.5+uTime*2.); vec3 c=mix(vec3(.12,.02,.2),vec3(2.6,.5,1.9),smoothstep(.35,.7,n+f*.45)); c=mix(c,vec3(3.,2.1,.8)*(.6+n),uHot); gl_FragColor=vec4(c+f*f*vec3(1.2,.3,1.),1.); }' }))); const h = halo('#ff4fc0', 2.1, 0.55); g.add(h); g.visible = false; this.add(g); this.orbs.push({ g, h, uH }); }
    if (this.level.tide) this.tide();
  }
  view(e) {
    const g = new THREE.Group(), lamp = (c, k = 2.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.3 });
    switch (e.k) {
      case 'murk': case 'urchin': case 'moth': case 'turret': { const m = { murk: makeMurk, urchin: makeUrchin, moth: makeMoth, turret: makeTurret }[e.k](); const yaw = { a: 0 }; return { g: m.g, up: (q, t, dt) => { m.g.visible = !!(q.on || (q.dead && q.t < 0.28)); this.put(m.g, q.x, q.y); const dir = q.k === 'moth' ? Math.sign((this.world.d.p.x - q.x) || 1) : q.dir || 1; const ty = dir > 0 ? -0.95 : -Math.PI + 0.95; yaw.a += (ty - yaw.a) * (1 - Math.exp(-dt * 9)); m.g.rotation.y += yaw.a; if (q.on) { m.g.scale.setScalar(1); m.update(q, t); } else m.g.scale.set(1.45, 0.14, 1.45); } }; }
      case 'core': { const s = mesh(starGeo(0.62, 0.42), mat({ color: '#fff0b8', roughness: 0.15, metalness: 0.2, rim: 1, key: 'core', glow: 'outgoingLight+=mix(vec3(1.,.6,.15),vec3(.5,.9,1.),.5+.5*sin(uTime*1.5+vLP.y*3.))*1.35;' })), h = halo('#ffd070', 4, 0.6), r = mesh(torus(0.95, 0.03, 8, 48), lamp('#ffe0a0', 2), false), r2 = r.clone(); g.add(s, h, r, r2); return { g, up: (q, t) => { g.visible = q.on; this.put(g, q.x, q.y + Math.sin(t * 1.6) * 0.14); s.rotation.y = t * 1.3; r.rotation.set(t * 0.9, t * 0.6, 0); r2.rotation.set(-t * 0.7, 0, t * 0.8); } }; }
      case 'dashc': { const s = mesh(new THREE.OctahedronGeometry(0.42, 0), mat({ color: '#8affea', flatShading: true, roughness: 0.1, rim: 1.4, key: 'dc', glow: 'outgoingLight+=vec3(.2,1.,.85)*(.8+.4*sin(uTime*5.));' })), h = halo('#4affe0', 2.6, 0.55), w = mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: '#8affea', wireframe: true, transparent: true, opacity: 0.35 }), false); s.scale.y = w.scale.y = 1.35; g.add(s, h, w); return { g, up: (q, t) => { this.put(g, q.x, q.y + Math.sin(t * 2.2) * 0.1); s.visible = h.visible = q.on; w.visible = !q.on; s.rotation.y = w.rotation.y = t * 1.6; } }; }
      case 'mover': case 'orbit': {
        if (e.isWhale) { const w = makeWhale(); return { g: w.g, up: (q, t) => { this.put(w.g, q.x + q.w / 2 - 0.4, q.y + 0.03); const v = q.go ? Math.atan2(q.dy, Math.max(0.001, Math.abs(q.dx))) : 0; w.g.rotation.z += ((q.go ? v * 0.25 : 0) - (w.z || 0)) * 0.03; w.update(t); this.whale = w.g; } }; }
        const s = this.slab(e.w, e.k === 'orbit' ? 'brass' : e.style, e.id); g.add(s); if (e.k === 'orbit') g.add(mesh(at(cyl(0.07, 0.07, 1.5, 8), 0, -0.2, -1.1, Math.PI / 2), this.brass));
        else if (e.style === 'brass') { const a = e.pts[0], b = e.pts[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) + 1, n = 8, q = new THREE.BoxGeometry(l, 0.12, 0.14, n); at(q, (a[0] + b[0]) / 2 + e.w / 2, (a[1] + b[1]) / 2 - 0.3, -1.4, 0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])); this.add(mesh(bend(q, this.path), this.brass)); }
        return { g, up: (q) => { this.put(g, q.x + q.w / 2, q.y); } };
      }
      case 'beat': {
        const c = PHASE[e.phase], m = mat({ color: c, transparent: true, roughness: 0.15, rim: 1, key: 'beat', fragPars: 'uniform float uOn;', uniforms: { uOn: { value: 1 } }, glow: 'float eg=1.-min(1.,min(uEW-abs(vLP.x),min(1.05-abs(vLP.z),.26-abs(vLP.y+.25)))*9.); outgoingLight=outgoingLight*(.25+.75*uOn)+diffuseColor.rgb*(uOn*(.1+.35*uBeat)+eg*.75*(.4+uOn)); diffuseColor.a=mix(.05+eg*.5,.94,uOn);' });
        const u = { value: 1 }, ew = { value: e.w / 2 }; const obc = m.onBeforeCompile; m.onBeforeCompile = (s) => { obc(s); s.uniforms.uOn = u; s.uniforms.uEW = ew; s.fragmentShader = s.fragmentShader.replace('uniform float uOn;', 'uniform float uOn,uEW;'); };
        const b = mesh(at(new THREE.BoxGeometry(e.w, 0.5, 2.1), 0, -0.25, 0), m); g.add(b);
        return { g, up: (q, t, dt) => { this.put(g, q.x + q.w / 2, q.y); const left = 4 - (this.world.d.beat % 4), warn = q.on && left < 1 ? 0.55 + 0.45 * Math.cos(left * 18) : 1; u.value += ((q.on ? warn : 0) - u.value) * (1 - Math.exp(-dt * 26)); b.castShadow = q.on; const k = q.on && q.t < 0.2 ? 1 + (0.2 - q.t) * 0.7 : 1; g.scale.set(k, 1, k); } };
      }
      case 'crumble': { const parts = []; const R = rng(e.id); for (let i = 0; i < 4; i++) { const m = mesh(rbox(e.w / 4 - 0.03, 0.34 + (i % 2) * 0.08, 1.9 - (i % 3) * 0.12, 0.05), (this.crM ||= mat({ color: this.level.theme === 'cave' ? '#7aa4e0' : '#a294b4', roughness: 0.55, rim: 0.8, bump: 0.5, key: 'crum' }))); m.position.set(-e.w / 2 + (i + 0.5) * (e.w / 4), -0.24, 0); g.add(m); parts.push([m, R() * 6]); } return { g, up: (q, t) => { this.put(g, q.x + q.w / 2, q.y); const sh = q.st === 1 ? 0.05 : 0; for (const [m, r] of parts) { m.rotation.z = sh * Math.sin(t * 50 + r); m.position.y = -0.24 + (q.st === 1 ? Math.sin(t * 61 + r) * 0.03 : 0) - (q.st === 2 ? q.t * q.t * 14 + r * q.t * 0.4 : 0); if (q.st === 2) m.rotation.set(q.t * r * 0.6, 0, q.t * (r - 3)); m.visible = q.st !== 2 || q.t < 1.4; } g.scale.setScalar(q.st === 0 && q.on ? Math.min(1, (g.scale.x || 0) + 0.08) : q.st === 2 && q.t > 1.4 ? 0.01 : g.scale.x || 1); } }; }
      case 'spring': { const c = this.level.theme === 'cave' ? ['#ff8ad0', '#8a2ab0'] : ['#ff9a5a', '#c0402a']; const cap = mesh(tint(at(lathe([[0, 0.5], [0.45, 0.46], [0.85, 0.26], [1.08, -0.02], [1.0, -0.1], [0.4, -0.02], [0, 0]], 30), 0, 0, 0), (v) => { const a = Math.atan2(v.z, v.x); return v.y > 0.02 && (Math.sin(a * 5) * Math.cos(v.y * 14) > 0.55) ? '#fff2d8' : v.y > 0 ? c[0] : c[1]; }), mat({ vertexColors: true, roughness: 0.35, rim: 0.9, key: 'spg', glow: 'outgoingLight+=diffuseColor.rgb*.25;' })), st = mesh(at(cyl(0.24, 0.36, 0.45, 16), 0, 0.2, 0), mat({ color: '#f4e6d0', rim: 0.4 })); g.add(cap, st); return { g, up: (q) => { this.put(g, q.x, q.y); const k = q.t > 0 ? Math.sin((0.4 - q.t) * 34) * q.t * 1.7 : 0; cap.position.y = 0.36 + k * 0.42; cap.scale.set(1 - k * 0.35, 1 + k * 0.8, 1 - k * 0.35); } }; }
      case 'wall': { const l = [], R = rng(e.id + 3); const wn = Math.round(e.h * 4); for (let i = 0; i < wn; i++) { const c = F.crystalGeo(e.id + i, 3, 1.3 + R() * 0.7, 0.8); l.push(at(c, (R() - 0.5) * 0.7, (i / wn) * e.h * 0.93, (R() - 0.5) * 1.5, (R() - 0.5) * 0.9, R() * 6, (R() - 0.5) * 0.9)); } const o = mesh(merge(l), F.crystalMat('#ff9ad8', '#7a3aff', 1, 'w')); g.add(o); return { g, up: (q) => { this.put(g, q.x, q.y); g.visible = q.on; } }; }
      case 'pend': { const arm = new THREE.Group(); arm.add(mesh(merge([at(cyl(0.07, 0.07, e.len, 8), 0, -e.len / 2, 0), at(torus(0.72, 0.12, 8, 28), 0, -e.len, 0)]), this.brass)); const l = [at(ball(0.62, 22, 16), 0, -e.len, 0)]; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; l.push(at(cone(0.13, 0.42, 6), Math.sin(a) * 0.86, -e.len + Math.cos(a) * 0.86, 0, 0, 0, -a)); } arm.add(mesh(merge(l), mat({ color: '#5a3a6a', metalness: 0.7, roughness: 0.3, rim: 1, key: 'pen', glow: `outgoingLight+=vec3(1.,.25,.4)*smoothstep(.75,1.05,length(vLP.xy+vec2(0.,${e.len.toFixed(2)})))*.8;` }))); g.add(arm, mesh(gearGeo(0.8, 12, 0.4), this.brass)); return { g, up: (q) => { this.put(g, q.x, q.y); arm.rotation.z = Math.sin(this.world.d.t * q.spd + q.ph) * q.amp; } }; }
      case 'check': { g.add(mesh(merge([at(cyl(0.05, 0.08, 1.9, 10), 0, 0.95, 0), at(cyl(0.3, 0.36, 0.14, 16), 0, 0.07, 0), at(torus(0.24, 0.035, 8, 24, Math.PI * 1.2), 0.24, 1.9, 0, 0, 0, 0.2), at(cyl(0.04, 0.17, 0.16, 12), 0.46, 1.75, 0), at(cyl(0.17, 0.13, 0.06, 12), 0.46, 1.27, 0)]), this.brass)); const m = lamp('#ffc060', 0.1), s = mesh(starGeo(0.15, 0.1), m, false); s.position.set(0.46, 1.5, 0); const h = halo('#ffb050', 3, 0), pl = this.lamp(g, '#ffb050', 12, 0.46, 1.6, 0.8); h.position.copy(s.position); g.add(s, h); let on = 0; return { g, up: (q, t, dt) => { this.put(g, q.x, q.y, -1.15); on += ((q.lit ? 1 : 0) - on) * (1 - Math.exp(-dt * 5)); m.emissiveIntensity = 0.1 + on * 4; h.material.opacity = on * 0.6; pl.intensity = on * 14; s.rotation.y = t * (0.4 + on * 2); s.scale.setScalar(1 + on * 0.5); } }; }
      case 'goal': { const r = mesh(torus(1.35, 0.09, 10, 48), lamp('#ffd890', 1.6), false), b = mesh(merge([at(cyl(1.7, 1.9, 0.2, 36), 0, -0.02, 0), at(torus(1.5, 0.05, 8, 36), 0, 0.1, 0, Math.PI / 2)]), this.brass), h = halo('#ffd080', 5, 0.35); r.position.y = h.position.y = 1.75; g.add(r, b, h); const st = [0, 1, 2, 3, 4].map((i) => { const s = mesh(starGeo(0.12, 0.08), lamp('#ffd070', 3), false); g.add(s); return [s, i]; }); return { g, up: (q, t) => { this.put(g, q.x, q.y); r.rotation.y = 0.5 + Math.sin(t * 0.8) * 0.45; for (const [s, i] of st) { const a = t * 1.4 + i * 1.2566; s.position.set(Math.cos(a) * 1.35, 1.75 + Math.sin(a) * 1.35, 0); s.rotation.y = t * 3; } } }; }
    }
    return null;
  }
  tide() {
    const n = 230, R = rng(99), m = mat({ color: '#0a0312', roughness: 0.25, rim: 2.2, key: 'tide', vert: '{ float a=uTime*3.+instanceMatrix[3].y; transformed*=1.+.14*sin(a+position.y*5.)+.1*sin(a*1.7+position.x*6.); }', glow: 'outgoingLight+=vec3(1.,.12,.38)*pow(1.-ndv,3.)*1.1;' }), im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), m, n); im.frustumCulled = false; im.visible = false; this.add(im);
    const q = Array.from({ length: n }, () => ({ d: Math.pow(R(), 1.4) * 15, y: -9 + R() * 25, z: -7 + R() * 9.5, r: 1.1 + R() * 1.9, p: R() * 6.28 })), ey = []; const em = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.5, 1.9) }); for (let i = 0; i < 16; i++) { const e = new THREE.Group(); for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), em); b.scale.set(0.5, 1.4, 1); b.position.set(0, 0, s * 0.34); e.add(b); } e.visible = false; this.add(e); ey.push({ e, y: -5 + R() * 16, z: 0.3 + R() * 2, p: R() * 6 }); }
    const lt = this.lamp(this.g, '#ff3060', 26, 0, 0, 0);
    this.anim.push((t) => {
      const td = this.world.d.tide, on = !!td && (td.on || td.t < 0); im.visible = on; for (const e of ey) e.e.visible = on; lt.intensity = on ? 160 : 0; if (!on) return; const f = this.floorAvg(Math.max(td.x, 180));
      q.forEach((b, i) => { const s = td.x - b.d - b.r * 0.5 + Math.sin(t * 2.4 + b.p) * 0.9 + Math.sin(b.y * 0.7 + t * 3) * 0.8; const h = this.path.map(s, f + b.y + Math.sin(t * 1.9 + b.p) * 0.5, b.z, D.position); D.rotation.set(0, h, 0); D.scale.setScalar(b.r); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }); im.instanceMatrix.needsUpdate = true;
      for (const e of ey) { this.put(e.e, td.x + 0.35 + Math.sin(t * 2.4 + e.p) * 0.5, f + e.y + Math.sin(t * 1.3 + e.p) * 0.5, e.z, -0.6); e.e.scale.setScalar((t * 0.5 + e.p) % 3 < 0.15 ? 0.05 : 1 + 0.2 * Math.sin(t * 5 + e.p)); } this.path.map(td.x + 2, f + 2, 2, lt.o.position);
    });
  }

  update(t, dt, heroPos, pathH) {
    this.hero = heroPos; const W = this.world, px = W.d.p.x; let n = 0;
    for (const s of this.stars) { const e = W.d.ents[s.e]; if (!e.on || Math.abs(e.x - px) > 60) { this.starI.setMatrixAt(n++, HID); continue; } D.position.set(s.x, s.y + Math.sin(t * 2.4 + e.x * 0.7) * 0.09, s.z); D.rotation.set(0, s.h + Math.sin(t * 2.2 + e.x * 0.5) * 0.75, Math.sin(t * 1.7 + e.x) * 0.12); D.scale.setScalar(1); D.updateMatrix(); this.starI.setMatrixAt(n++, D.matrix); }
    this.starI.instanceMatrix.needsUpdate = true;
    for (const [id, v] of this.views) { const e = W.d.ents[id], far = Math.abs(e.x - px) > (e.isWhale ? 160 : e.k === 'goal' || e.k === 'orbit' ? 120 : 62); if (far) { v.g.visible = false; continue; } if (!['murk', 'urchin', 'moth', 'turret', 'core', 'wall'].includes(e.k)) v.g.visible = true; v.up(e, t, dt); }
    let k = 0; for (const e of W.d.ents) if (e.k === 'orb' && e.on && k < this.orbs.length) { const o = this.orbs[k++]; o.g.visible = true; this.put(o.g, e.x, e.y); o.uH.value = e.refl ? 1 : 0; o.h.material.color.set(e.refl ? '#ffc050' : '#ff4fc0'); if (Math.random() < dt * 40) this.fx.burst(o.g.position, { n: 1, v: 0.4, size: 0.42, life: 0.4, color: e.refl ? '#ffb040' : '#d040ff', k: 1.6 }); } for (; k < this.orbs.length; k++) this.orbs[k].g.visible = false;
    for (const f of this.anim) f(t, dt);
    this.light(heroPos);
    if (this.owl) {
      const b = W.d.boss; this.put(this.owl.g, b.x, b.y); this.owl.update(b, t, dt, pathH); this.owlL.intensity = b.st === 'gone' ? 0 : b.st === 'stun' ? 8 : 30;
      this.feathers.forEach(([m, tl], i) => { const f = b.feathers[i]; m.visible = !!f; tl.visible = !!f && f.t < 0.95; if (f) { this.put(m, f.x, Math.max(0.6, f.y)); m.rotation.y += t * 6; this.put(tl, f.x, 7); tl.material.opacity = 0.1 + 0.22 * Math.abs(Math.sin(f.t * 16)); } });
      this.waves.forEach((m, i) => { const v = b.waves[i]; m.visible = !!v; if (v) this.put(m, v.x, 0.6); });
    }
    // 空气中的浮光
    const a = this.ambient; if (a && Math.random() < a.rate * dt * 2.4) { V.set(heroPos.x + (Math.random() - 0.5) * 30, heroPos.y - 3 + Math.random() * 10, heroPos.z + (Math.random() - 0.5) * 13); this.fx.burst(V, { n: 1, v: 0.35, up: 0.25, size: a.size, grow: 1, life: 4.5, color: a.color[Math.floor(Math.random() * a.color.length)], k: a.k, drag: 0.1, sway: 1, fin: 0.25, kind: a.kind }); }
    if (this.leafy && Math.random() < dt * 5) { V.set(heroPos.x - 14 + Math.random() * 20, heroPos.y + 5 + Math.random() * 4, heroPos.z + (Math.random() - 0.7) * 9); this.fx.burst(V, { n: 1, v: 0.5, dx: 1.8, up: -0.6, g: 0.25, size: 0.16, grow: 1, life: 5, color: Math.random() < 0.6 ? '#ffc9d6' : '#b8d860', drag: 0.05, sway: 1, solid: 1, kind: 5, spin: 5, fin: 0.1 }); }
    for (const f of this.falls || []) if (Math.random() < dt * 5 && (f.x - heroPos.x) ** 2 + (f.z - heroPos.z) ** 2 < 900) this.fx.burst({ x: f.x, y: f.y + Math.random() * 5, z: f.z }, { n: 1, v: 0.7, size: 1.4, grow: 2, life: 1.8, color: '#e8f6ff', a: 0.22, smoke: 1, spread: 1.4 });
  }
  dispose() { this.scene.remove(this.g); const geos = new Set(), mats = new Set(); this.g.traverse((o) => { if (o.geometry) geos.add(o.geometry); if (o.material) mats.add(o.material); if (o.isInstancedMesh) o.dispose(); }); geos.forEach((g) => g.dispose()); void mats; /* 不释放材质：保留已编译的着色器，切换章节更快 */ }
}

let plainM; function terrainMaterialPlain() { return (plainM = mat({ color: '#8f8296', roughness: 0.75, rim: 0.3, bump: 0.2, key: 'arena', frag: '{ float r=length(vLP.xz),a=atan(vLP.z,vLP.x); vec2 q=vec2(r/2.3,a*floor(r/2.3+1.)*1.4); vec2 f=fract(q); float e=min(min(f.x,1.-f.x)*2.3,min(f.y,1.-f.y)*1.6); diffuseColor.rgb*=(.7+.5*h21(floor(q)))*mix(.45,1.,smoothstep(.02,.08,e))*(.8+.4*fbm3(vWP*.7)); }' })); }
function rockBox(w, h, d, seed) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.ceil(w * 2.2)), Math.max(2, Math.ceil(h * 2.2)), Math.max(2, Math.ceil(d * 2.2)));
  return sculpt(mergeKeep(g), (v) => { const ex = Math.max(0, Math.abs(v.x) - (w / 2 - 0.16)), ey = Math.max(0, Math.abs(v.y) - (h / 2 - 0.16)), ez = Math.max(0, Math.abs(v.z) - (d / 2 - 0.16)); const c = ex * ey + ey * ez + ex * ez; v.x -= Math.sign(v.x) * c * 1.6; v.y -= Math.sign(v.y) * c * 1.6; v.z -= Math.sign(v.z) * c * 1.6; const n = fbm(v.x * 1.1 + seed * 3.3, v.y * 1.1, v.z * 1.1, 3) * 0.22, top = v.y > h / 2 - 0.05; v.x += n * (Math.abs(v.x) > w / 2 - 0.2 ? 0.5 : 0); if (!top) v.y += n * 0.4; v.z += n; });
}
function mergeKeep(g) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); }
