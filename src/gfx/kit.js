// 建模工具箱：圆角、雕刻、合并、弯曲
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fbm } from './materials.js';

export { mergeGeometries, mergeVertices };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();

export function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  M4.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  return g.applyMatrix4(M4);
}
export const rbox = (w, h, d, r = 0.08, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
export const cyl = (a, b, h, s = 20, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
export const cone = (r, h, s = 12) => new THREE.ConeGeometry(r, h, s, 1);
export const torus = (r, t, a = 10, b = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const lathe = (pts, s = 28) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), s);

/** 逐顶点雕刻：fn(v) 就地修改 */
export function sculpt(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}
/** 给几何体整体上色（可用函数按位置渐变） */
export function tint(g, c) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3), col = new THREE.Color(), v = new THREE.Vector3();
  const fn = typeof c === 'function' ? c : null;
  if (!fn) col.set(c);
  for (let i = 0; i < p.count; i++) { if (fn) { v.fromBufferAttribute(p, i); col.set(fn(v, i)); } a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function merge(list) {
  const keep = ['position', 'normal', 'color', 'uv'];
  const all = keep.filter((k) => list.every((g) => g.attributes[k]));
  return mergeGeometries(list.map((g) => {
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (!all.includes(k)) q.deleteAttribute(k);
    return q;
  }), false);
}
export function mesh(g, m, shadow = true) { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; return o; }
export function rock(seed, r = 1, sy = 0.8, detail = 2, amp = 0.55) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(r, detail).deleteAttribute('uv').deleteAttribute('normal'));
  sculpt(g, (v) => { const n = 1 + fbm(v.x * 1.1 / r + seed * 7.1, v.y * 1.1 / r, v.z * 1.1 / r + seed, 3) * amp; v.multiplyScalar(n); v.y *= sy; });
  const f = g.toNonIndexed(); f.computeVertexNormals();
  return f;
}
/** 把“直线空间” (s,y,z) 的几何体沿跑道弯曲 */
export function bend(g, path) {
  const p = g.attributes.position, o = {};
  for (let i = 0; i < p.count; i++) { path.map(p.getX(i), p.getY(i), p.getZ(i), o); p.setXYZ(i, o.x, o.y, o.z); }
  return g;
}
export function starShape(r = 1, k = 0.5, n = 5, round = 0.12) {
  const s = new THREE.Shape(), pts = [];
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r * k : r; pts.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
    const p1 = b.clone().lerp(a, round), p2 = b.clone().lerp(c, round);
    if (i === 0) s.moveTo(p1.x, p1.y); else s.lineTo(p1.x, p1.y);
    s.quadraticCurveTo(b.x, b.y, p2.x, p2.y);
  }
  s.closePath();
  return s;
}
export function starGeo(r = 1, depth = 0.3, k = 0.52) {
  const g = new THREE.ExtrudeGeometry(starShape(r, k), { depth: depth * 0.3, bevelEnabled: true, bevelThickness: depth * 0.45, bevelSize: r * 0.13, bevelSegments: 4, curveSegments: 5 });
  g.center(); return g;
}
export function gearGeo(r, teeth, w, hole = 0.55, spokes = 5) {
  const s = new THREE.Shape(), th = r * 0.13;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, d = (Math.PI * 2) / teeth;
    const P = (q, t) => [Math.cos(a + d * t) * q, Math.sin(a + d * t) * q];
    if (i === 0) s.moveTo(...P(r - th, 0)); else s.lineTo(...P(r - th, 0));
    s.lineTo(...P(r - th, 0.22)); s.lineTo(...P(r + th * 0.5, 0.34)); s.lineTo(...P(r + th * 0.5, 0.66)); s.lineTo(...P(r - th, 0.78));
  }
  s.closePath();
  const ri = r * 0.2, ro = r * (hole + 0.2);
  for (let i = 0; i < spokes; i++) {
    const h = new THREE.Path(), a0 = (i / spokes) * Math.PI * 2 + 0.14, a1 = ((i + 1) / spokes) * Math.PI * 2 - 0.14;
    h.absarc(0, 0, ro, a0, a1, false); h.absarc(0, 0, ri * 1.5, a1 - 0.12, a0 + 0.12, true); h.closePath(); s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: w * 0.14, bevelSize: r * 0.014, bevelSegments: 2, curveSegments: 14 });
  g.translate(0, 0, -w / 2);
  return g;
}
