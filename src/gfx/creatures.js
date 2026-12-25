// 敌人与巨型生物：墨团 / 刺球 / 灰蛾 / 哨灯 / 风鲸 / 蚀月枭
import * as THREE from 'three';
import { mat, halo, rng, fbm, U } from './materials.js';
import { at, ball, cone, cyl, lathe, merge, mesh, rbox, sculpt, tint, torus, starGeo, gearGeo } from './kit.js';
import { foliageGeo, leafMat, trunkGeo, barkMat, bladeGeo, grassMat, instanced } from './flora.js';

const eyeM = (c, k = 3) => new THREE.MeshStandardMaterial({ color: '#201830', emissive: c, emissiveIntensity: k, roughness: 0.3 });
const G = {}; // 共享几何体缓存
const once = (k, f) => G[k] || (G[k] = f());

const murkM = () => once('murkM', () => mat({ color: '#2c2450', roughness: 0.32, rim: 1.5, key: 'murk', vert: '{ float a=uTime*5.; transformed+=normal*(sin(position.y*9.+a)*.018+sin(position.x*7.-a*.8)*.018); }', frag: 'diffuseColor.rgb=mix(vec3(.05,.03,.13),vec3(.3,.18,.56),smoothstep(-.1,.8,vLP.y)); ' }));

export function makeMurk() {
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
  b.add(mesh(once('murkB', () => sculpt(ball(0.5, 34, 26), (v) => { const y = v.y / 0.5; if (y < 0) { v.x *= 1 - y * 0.18; v.z *= 1 - y * 0.18; v.y *= 0.72; } else { const k = 1 - Math.pow(y, 3) * 0.5; v.x *= k; v.z *= k; v.y *= 1.12; } v.y += 0.36; })), murkM()));
  const spr = mesh(once('murkS', () => merge([tint(at(cyl(0.014, 0.022, 0.2, 6), 0, 0.98, 0, 0, 0, -0.2), '#5a3f8a'), tint(at(ball(0.1, 12, 8), 0.1, 1.09, 0, 0, 0, 0.5, 1.3, 0.3, 0.75), '#b48cff'), tint(at(ball(0.08, 12, 8), -0.07, 1.1, 0, 0, 0, -0.5, 1.3, 0.3, 0.75), '#8a62e0')])), mat({ vertexColors: true, rim: 0.8, key: 'spr' })); b.add(spr);
  const em = once('murkE', () => eyeM('#ffe07a', 4.5)), eyes = [];
  for (const s of [1, -1]) { const e = mesh(ball(0.085, 14, 12), em, false); e.scale.set(0.5, 1.15, 0.8); e.position.set(0.45, 0.5, s * 0.16); b.add(e); eyes.push(e); }
  const feet = [1, -1].map((s) => { const f = mesh(once('murkF', () => sculpt(ball(0.15, 14, 10), (v) => { v.y *= 0.6; v.x *= 1.25; })), murkM()); f.position.set(0.05, 0.07, s * 0.24); g.add(f); return f; });
  return { g, update(e, t) {
    const ph = t * 8 + e.id * 1.7, h = Math.abs(Math.sin(ph)); b.position.y = h * 0.13; b.scale.set(1.08 - h * 0.12, 0.9 + h * 0.18, 1.08 - h * 0.12); b.rotation.z = Math.sin(ph) * 0.07; spr.rotation.z = Math.sin(ph - 0.6) * 0.12;
    feet[0].position.x = 0.05 + Math.sin(ph) * 0.17; feet[1].position.x = 0.05 - Math.sin(ph) * 0.17; feet[0].position.y = 0.07 + Math.max(0, Math.cos(ph)) * 0.1; feet[1].position.y = 0.07 + Math.max(0, -Math.cos(ph)) * 0.1;
    const bl = (t * 0.4 + e.id * 0.37) % 1 < 0.04 ? 0.1 : 1.15; eyes[0].scale.y = eyes[1].scale.y = bl;
  } };
}

export function makeUrchin() {
  const g = new THREE.Group(), b = new THREE.Group(); b.position.y = 0.52; g.add(b);
  b.add(mesh(once('urB', () => ball(0.4, 28, 20)), once('urM', () => mat({ color: '#4a1f4a', roughness: 0.35, rim: 1.2, key: 'ur' }))));
  const sp = once('urS', () => { const l = [], n = 34; for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), c = cone(0.075, 0.36, 7); tint(c, (v) => (v.y > 0.02 ? '#ff5c8a' : '#6a2a5c')); c.applyQuaternion(q); c.translate(d.x * 0.52, d.y * 0.52, d.z * 0.52); l.push(c); } return merge(l); });
  b.add(mesh(sp, once('urSM', () => mat({ vertexColors: true, roughness: 0.3, rim: 0.8, key: 'urs', glow: 'outgoingLight+=vec3(1.,.12,.3)*smoothstep(.5,.72,length(vLP))*(.7+.4*sin(uTime*4.));' }))));
  const em = once('urE', () => eyeM('#ff6a7a', 5)), ey = new THREE.Group(); ey.position.y = 0.52; g.add(ey);
  for (const s of [1, -1]) { const e = mesh(ball(0.08, 12, 10), em, false); e.scale.set(0.5, 0.75, 1); e.rotation.x = s * 0.5; e.position.set(0.4, 0.06, s * 0.15); ey.add(e); }
  return { g, update(e, t) { b.rotation.z -= 0.075; b.position.y = 0.52 + Math.abs(Math.sin(t * 6 + e.id)) * 0.05; } };
}

export function makeMoth() {
  const g = new THREE.Group();
  const bodyM = once('moM', () => mat({ vertexColors: true, roughness: 0.95, rim: 1.0, key: 'moth' }));
  g.add(mesh(once('moB', () => merge([tint(at(sculpt(ball(0.27, 22, 16), (v) => { const n = 1 + fbm(v.x * 9, v.y * 9, v.z * 9, 2) * 0.3; v.multiplyScalar(n); }), 0.12, 0.42, 0), '#cfc0e8'), tint(at(ball(0.24, 18, 14), -0.22, 0.34, 0, 0, 0, 0.35, 1.5, 0.85, 0.85), (v) => (Math.sin(v.x * 30) > 0 ? '#7c6aa8' : '#a893d0')), ...[1, -1].map((s) => tint(at(sculpt(cyl(0.01, 0.022, 0.34, 6), (v) => { v.x += v.y * v.y * 0.8; }), 0.3, 0.72, s * 0.12, s * 0.4, 0, -0.4), '#5a4a80')), ...[1, -1].map((s) => tint(at(ball(0.045, 8, 6), 0.4, 0.88, s * 0.19), '#ffd98a'))])), bodyM));
  const em = once('moE', () => eyeM('#8affe0', 4));
  for (const s of [1, -1]) { const e = mesh(ball(0.075, 12, 10), em, false); e.position.set(0.33, 0.47, s * 0.12); g.add(e); }
  const wingG = once('moW', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.25, 0.5, 0.75, 0.95, 0.95, 0.65); s.bezierCurveTo(1.05, 0.35, 0.7, 0.1, 0.42, -0.02); s.bezierCurveTo(0.75, -0.2, 0.62, -0.62, 0.35, -0.55); s.bezierCurveTo(0.12, -0.48, 0.02, -0.2, 0, 0); const q = new THREE.ShapeGeometry(s, 14); q.rotateX(-Math.PI / 2); q.rotateY(Math.PI / 2); return q; });
  const wm = once('moWM', () => mat({ color: '#8d7cc4', side: THREE.DoubleSide, roughness: 0.8, rim: 0.4, back: 0.5, key: 'mw', frag: 'float e1; { vec2 p=vLP.xz; float d=length(abs(p)-vec2(.36,.58)); e1=smoothstep(.17,.14,d)-smoothstep(.1,.07,d)+smoothstep(.045,.03,d); diffuseColor.rgb=mix(vec3(.24,.18,.42),vec3(.72,.62,.9),smoothstep(.1,.9,length(p))); diffuseColor.rgb*=.75+.4*step(.5,fract(atan(p.x,p.y)*7.)); }', glow: 'outgoingLight+=vec3(.3,1.,.8)*e1*1.7;' }));
  const w = [1, -1].map((s) => { const q = mesh(wingG, wm); q.position.set(0.05, 0.5, s * 0.1); q.scale.z = 1; if (s > 0) q.rotation.y = Math.PI; const h = new THREE.Group(); h.position.copy(q.position); q.position.set(0, 0, 0); h.add(q); g.add(h); return [h, s]; });
  return { g, update(e, t) { const f = Math.sin(t * 15 + e.id) * 0.85 + 0.25; for (const [h, s] of w) h.rotation.x = -s * f; g.rotation.z = Math.sin(t * 2 + e.id) * 0.1; } };
}

export function makeTurret() {
  const g = new THREE.Group(), brass = once('tuM', () => mat({ color: '#a87a3c', metalness: 0.8, roughness: 0.35, rim: 0.6, key: 'tu' }));
  g.add(mesh(once('tuB', () => merge([...[0, 1, 2].map((i) => at(cyl(0.035, 0.05, 0.62, 8), Math.cos(i * 2.09 + 0.5) * 0.24, 0.27, Math.sin(i * 2.09 + 0.5) * 0.24, Math.sin(i * 2.09 + 0.5) * 0.5, 0, -Math.cos(i * 2.09 + 0.5) * 0.5)), at(cyl(0.2, 0.14, 0.12, 18), 0, 0.58, 0)])), brass));
  const h = new THREE.Group(); h.position.y = 0.95; g.add(h);
  h.add(mesh(once('tuH', () => merge([at(sculpt(ball(0.36, 28, 20), (v) => { if (v.x > 0.2) v.x = 0.2; }), 0, 0, 0), at(torus(0.29, 0.05, 10, 30), 0.2, 0, 0, 0, Math.PI / 2), at(cone(0.1, 0.24, 10), -0.05, 0.42, 0), at(gearGeo(0.24, 10, 0.05), 0, 0, 0.36), at(gearGeo(0.24, 10, 0.05), 0, 0, -0.36)])), brass));
  const em = eyeM('#ff5fae', 2), eye = mesh(ball(0.24, 22, 16), em, false); eye.scale.x = 0.45; eye.position.x = 0.19; h.add(eye);
  const pu = mesh(ball(0.09, 14, 10), new THREE.MeshBasicMaterial({ color: '#1a0818' }), false); pu.scale.set(0.4, 1.5, 0.7); pu.position.x = 0.29; h.add(pu);
  const hl = halo('#ff4fa0', 1.6, 0.4); hl.position.x = 0.3; h.add(hl);
  return { g, update(e, t) { const c = Math.min(1, e.t / e.every); em.emissiveIntensity = 1 + c * c * 7; hl.scale.setScalar(0.8 + c * c * 1.8); h.rotation.z = Math.sin(t * 1.4) * 0.08; h.position.x = c > 0.93 ? 0.08 : c < 0.08 ? -0.16 * (1 - c / 0.08) : 0; pu.scale.y = 1.5 - c; } };
}

// ---------------------------------------------------------------- 风鲸
export function makeWhale(L = 17) {
  const g = new THREE.Group();
  const swim = '{ float u=smoothstep(2.,-9.5,position.x); transformed.y+=sin(uTime*1.5+position.x*.28)*u*u*1.1; }';
  const m = mat({ color: '#5b88b4', roughness: 0.55, rim: 0.75, key: 'whale', vert: swim,
    frag: `{ float b=smoothstep(-.25,-.75,vLP.y/2.6+abs(vLP.z)*.05); vec3 top=mix(vec3(.1,.22,.42),vec3(.22,.42,.62),fbm3(vLP*.8)); vec3 bel=vec3(.82,.86,.86); bel*=.72+.28*smoothstep(.2,.5,abs(fract(vLP.z*2.6)-.5)*2.); diffuseColor.rgb=mix(top,bel,b); float sp=smoothstep(.72,.8,vn3(vLP*2.2+3.))*(1.-b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.82,.92),sp*.55); }`,
    glow: 'outgoingLight+=vec3(.35,.85,1.)*smoothstep(.79,.86,vn3(vLP*3.1+8.))*step(-.6,vLP.y)*(.5+.5*sin(uTime+vLP.x))*1.2;' });
  // 身体：沿长轴的半径曲线，背部压平以便站立
  const N = 72, R = 40, P = [], I = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = 8.6 - u * L; const r = 3.0 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.62) * 0.985 + 0.012)), 0.72) * (1 - 0.12 * u) + 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.02));
    for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2; let y = Math.cos(a) * r * 0.95, z = Math.sin(a) * r * 1.02; if (y > 0) y *= 0.42; y -= 1.05 * Math.min(1, r / 2.2) + (r < 2.2 ? (1 - r / 2.2) * 0.35 : 0) - 0.02; if (u < 0.3 && y < -1) y -= (0.3 - u) * 1.2; P.push(x, y, z); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setIndex(I); bg.computeVertexNormals();
  const parts = [bg];
  const fin = (w, l, sweep) => { const s = new THREE.Shape(); s.moveTo(0.6 * w, 0); s.quadraticCurveTo(0.7 * w - sweep * 0.4, l * 0.6, -sweep, l); s.quadraticCurveTo(-sweep * 0.7 - 0.2 * w, l * 0.45, -0.6 * w, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.14, bevelSegments: 3, curveSegments: 14 }); e.rotateX(Math.PI / 2); e.deleteAttribute('uv'); return e; };
  for (const s of [1, -1]) { const t = fin(1.5, 3.4, 2.1); if (s < 0) t.scale(1, 1, -1), t.index || flip(t); parts.push(at(t, -7.9, -0.95, 0, 0, 0, 0.06)); }
  const all = merge(parts.map((p) => { p.deleteAttribute('uv'); return p; }));
  g.add(mesh(all, m));
  const fins = [1, -1].map((s) => { const h = new THREE.Group(); h.position.set(2.6, -2.35, s * 1.75); const f = fin(1.7, 4.6, 2.6); if (s < 0) { f.scale(1, 1, -1); flip(f); } h.add(mesh(f, m)); g.add(h); return [h, s]; });
  const ew = new THREE.MeshStandardMaterial({ color: '#0e1424', roughness: 0.08 });
  for (const s of [1, -1]) { const e = mesh(ball(0.34, 20, 16), ew, false); e.position.set(5.6, -1.6, s * 2.68); e.scale.z = 0.6; g.add(e); const k = mesh(ball(0.085, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), false); k.position.set(5.72, -1.47, s * 2.86); g.add(k); }
  // 背上的小花园
  const R1 = rng(4), bl = []; for (let i = 0; i < 520; i++) { const z = -2 + R1() * 3.6, x = -4.6 + R1() * 9.6; if (Math.abs(z) < 0.35 && R1() < 0.6) continue; bl.push({ x, y: -0.06 - Math.pow(Math.abs(z) / 2.6, 2) * 0.75, z, ry: R1() * 6, s: 0.5 + R1() * 0.7 }); }
  g.add(instanced(bladeGeo(), grassMat('#3f7a4a', '#a8e08a'), bl, { shadow: false }));
  const tree = new THREE.Group(); tree.position.set(-3.9, -0.35, -1.5); tree.scale.setScalar(0.62); tree.add(mesh(trunkGeo(2.3, 0.26, 2), barkMat()), mesh(foliageGeo(8, [[0.4, 2.8, 0, 1.3], [1.3, 2.5, 0.2, 0.85], [-0.6, 2.4, 0.2, 0.85]], 260), leafMat('#ff9fb8', 0.6))); g.add(tree);
  return { g, update(t) { for (const [h, s] of fins) { h.rotation.x = s * (0.45 + Math.sin(t * 1.5) * 0.32); h.rotation.y = s * 0.15; } tree.rotation.z = Math.sin(t) * 0.02; } };
}
function flip(g) { const p = g.attributes.position; if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const q = a[i]; a[i] = a[i + 1]; a[i + 1] = q; } } else for (let i = 0; i < p.count; i += 3) for (const k of Object.keys(g.attributes)) { const A = g.attributes[k]; for (let c = 0; c < A.itemSize; c++) { const j = i * A.itemSize + c, l = (i + 1) * A.itemSize + c, q = A.array[j]; A.array[j] = A.array[l]; A.array[l] = q; } } g.computeVertexNormals(); }

// ---------------------------------------------------------------- 蚀月枭
export function makeOwl() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const steel = mat({ vertexColors: true, metalness: 0.55, roughness: 0.38, rim: 1.1, key: 'owl' });
  const gold = mat({ color: '#e0a548', metalness: 0.9, roughness: 0.25, rim: 0.6, key: 'owlg' });
  body.add(mesh(tint(sculpt(ball(1.35, 40, 30), (v) => { v.y *= 1.12; v.x *= 0.92; if (v.y < 0) { const k = 1 + v.y * 0.16; v.x *= k; v.z *= k; } }), '#2a2150'), steel));
  // 层叠羽甲
  const plate = sculpt(ball(0.3, 10, 8), (v) => { v.z *= 0.24; v.y *= 1.35; if (v.y < 0) v.x *= 1 + v.y * 1.1; });
  const pl = [], R = rng(3);
  for (let r = 0; r < 8; r++) { const y = 1.05 - r * 0.32, rr = Math.sqrt(Math.max(0.05, 1 - (y / 1.5) ** 2)) * 1.3, n = Math.round(rr * 13); for (let i = 0; i < n; i++) { const a = ((i + (r % 2) * 0.5) / n) * Math.PI * 2; if (Math.cos(a) > 0.62 && r > 0 && r < 6) continue; const q = plate.clone(); tint(q, (v) => (v.y < -0.18 ? '#c79a4a' : r % 3 === 0 ? '#5a4796' : '#3d3274')); pl.push(at(q, Math.cos(a) * rr * 0.93, y, Math.sin(a) * rr, 0.0, Math.PI / 2 - a, 0).translate(0, 0, 0)); } }
  body.add(mesh(merge(pl), steel));
  // 胸腔里的星核
  const core = mesh(starGeo(0.42, 0.26), new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffb03a', emissiveIntensity: 2.6 }), false); core.position.set(1.16, -0.05, 0); core.rotation.y = Math.PI / 2; body.add(core);
  const coreH = halo('#ffb040', 3.2, 0.55); coreH.position.set(1.4, -0.05, 0); body.add(coreH);
  const cage = []; for (let i = -2; i <= 2; i++) cage.push(at(torus(0.78, 0.035, 8, 24, Math.PI), 0.86, -0.05, i * 0.24, 0, 0, -Math.PI / 2, 0.75 - Math.abs(i) * 0.06, 1 - Math.abs(i) * 0.13, 1)); cage.push(at(torus(0.72, 0.07, 10, 36), 1.0, -0.05, 0, 0, Math.PI / 2)); body.add(mesh(merge(cage), gold));
  // 头
  const head = new THREE.Group(); head.position.set(0.22, 1.42, 0); body.add(head);
  head.add(mesh(tint(sculpt(ball(0.98, 36, 26), (v) => { v.y *= 0.82; v.x *= 0.9; }), '#3a2f70'), steel));
  const tufts = []; for (const s of [1, -1]) for (let i = 0; i < 3; i++) tufts.push(tint(at(sculpt(cone(0.17 - i * 0.03, 1.0 - i * 0.2, 7), (v) => { v.z *= 0.45; }), -0.05 - i * 0.17, 0.82 - i * 0.05, s * (0.56 + i * 0.1), s * (0.55 + i * 0.16), 0, 0.35 + i * 0.12), i === 1 ? '#c79a4a' : '#4d3f8c')); head.add(mesh(merge(tufts), steel));
  head.add(mesh(at(sculpt(cone(0.2, 0.62, 10), (v) => { v.x += (0.31 - v.y) ** 2 * -0.3; }), 0.98, -0.2, 0, 0, 0, -2.5), gold));
  const eyeMat = eyeM('#ff4f9a', 4.5), eyes = [];
  for (const s of [1, -1]) {
    const e = new THREE.Group(); e.position.set(0.72, 0.1, s * 0.41); e.rotation.y = -s * 0.36; head.add(e);
    e.add(mesh(at(torus(0.39, 0.075, 10, 32), 0, 0, 0, 0, Math.PI / 2), gold));
    const gr = mesh(at(gearGeo(0.36, 14, 0.07), 0, 0, 0, 0, Math.PI / 2), gold); gr.position.x = 0.02; e.add(gr);
    const b = mesh(ball(0.25, 20, 16), eyeMat, false); b.scale.x = 0.45; b.position.x = 0.09; e.add(b);
    const p = mesh(ball(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: '#12041a' }), false); p.scale.set(0.4, 1.7, 0.75); p.position.x = 0.19; e.add(p);
    const h = halo('#ff3f8a', 1.7, 0.5); h.position.x = 0.35; e.add(h);
    const lid = mesh(at(sculpt(ball(0.43, 20, 14), (v) => { if (v.y < 0) v.y = 0; }), 0, 0, 0), gold); lid.scale.x = 0.55; lid.position.x = 0.02; e.add(lid);
    eyes.push({ gr, lid, p, h });
  }
  const crown = new THREE.Group(); crown.position.set(-0.02, 0.82, 0); head.add(crown);
  crown.add(mesh(merge([at(torus(0.36, 0.05, 8, 28), 0, 0, 0, Math.PI / 2), ...[0, 1, 2, 3, 4, 5].map((i) => at(cone(0.06, 0.32, 6), Math.cos(i * 1.047) * 0.36, 0.17, Math.sin(i * 1.047) * 0.36))]), gold));
  const cst = mesh(starGeo(0.26, 0.16), new THREE.MeshStandardMaterial({ color: '#fff0b0', emissive: '#ffc23a', emissiveIntensity: 1.5 }), false); cst.position.y = 0.34; crown.add(cst);
  const cH = halo('#ffd060', 2.6, 0.0); cH.position.y = 0.34; crown.add(cH);
  // 翅膀：三节骨架，每节挂羽刃
  const wings = [1, -1].map((s) => {
    const mk = (len, n, l0, l1) => { const p = [tint(at(cyl(0.1, 0.13, len, 10), 0, 0, (s * len) / 2, Math.PI / 2), '#c79a4a')]; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, L = l0 + (l1 - l0) * u; for (const [w, c, dz, k] of [[0.36, '#3a2f7a', 0, 1], [0.25, '#8a6fe0', 0.07, 0.6]]) { const f = sculpt(cone(w, L * k, 6), (v) => { v.x *= 0.14; }); p.push(tint(at(f, -(L * k) / 2 - 0.02, dz, s * u * len, Math.PI, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationX(0)), c)); } } return mesh(merge(p), steel); };
    const a = new THREE.Group(); a.position.set(-0.15, 0.62, s * 1.05); body.add(a); a.add(mk(1.7, 5, 1.5, 2.1));
    const b = new THREE.Group(); b.position.z = s * 1.7; a.add(b); b.add(mk(1.8, 6, 2.1, 2.3));
    const c = new THREE.Group(); c.position.z = s * 1.8; b.add(c); c.add(mk(1.6, 6, 2.3, 1.5));
    return { a, b, c, s };
  });
  const tail = []; for (let i = -2; i <= 2; i++) tail.push(tint(at(sculpt(cone(0.26, 1.7, 6), (v) => { v.z *= 0.8; v.x *= 0.2; }), -1.25, -1.05, i * 0.24, i * 0.12, 0, 2.2), i % 2 ? '#7a5fd0' : '#2f2660')); body.add(mesh(merge(tail), steel));
  const claws = []; for (const s of [1, -1]) for (let i = -1; i <= 1; i++) claws.push(at(sculpt(cone(0.085, 0.5, 7), (v) => { v.x += v.y * v.y * 0.7; }), 0.25 + (i ? 0 : 0.12), -1.62, s * 0.48 + i * 0.16, 0, 0, -2.6)); body.add(mesh(merge(claws), gold));
  let yaw = 0, flash = 0, cr = 0;
  return { g, update(b, t, dt, hx) {
    const st = b.st, stun = st === 'stun', gone = st === 'gone';
    g.visible = !gone;
    flash = Math.max(0, flash - dt * 4); if (b.hurtT > 0.3) flash = 1;
    let fl = Math.sin(t * 3.4), span = 0, tilt = 0;
    if (st === 'swoop') { fl = 0.25 + Math.sin(t * 9) * 0.06; tilt = b.t > 1.35 ? -0.35 : 0.3; } else if (st === 'pound') { fl = b.t < 1.1 ? Math.sin(t * 13) : 1.1; } else if (stun) { fl = -1.0 + Math.sin(t * 2) * 0.05; span = 0.5; tilt = -0.25 + Math.sin(t * 9) * 0.03; } else if (st === 'dying') { fl = Math.sin(t * 24) * 0.5; tilt = Math.sin(t * 31) * 0.15; }
    for (const w of wings) { w.a.rotation.x = -w.s * (fl * 0.62 + 0.18); w.b.rotation.x = -w.s * (Math.sin(t * 3.4 - 0.7) * (stun ? 0.05 : 0.5) + (stun ? -0.4 : 0)); w.c.rotation.x = -w.s * (Math.sin(t * 3.4 - 1.4) * (stun ? 0.05 : 0.55)); w.a.rotation.y = w.s * span; }
    const ty = b.face > 0 ? -0.75 : -Math.PI + 0.75; yaw += (ty - yaw) * (1 - Math.exp(-dt * 6)); g.rotation.set(0, hx + yaw, 0); body.rotation.z = tilt; body.rotation.x = st === 'dying' ? Math.sin(t * 27) * 0.1 : 0;
    head.rotation.z = Math.sin(t * 1.3) * 0.08 - (stun ? 0.4 : 0); head.rotation.x = stun ? Math.sin(t * 5) * 0.16 : Math.sin(t * 0.8) * 0.12;
    core.rotation.x = t * 0.8; const angry = st === 'rage' || st === 'intro' ? 1 : 0;
    for (const e of eyes) { e.gr.rotation.x = t * (1.4 + angry * 5); const lid = stun ? 0.25 : 1.15 - angry * 0.25; e.lid.rotation.z += (lid - e.lid.rotation.z) * 0.15; e.h.material.opacity = stun ? 0.1 : 0.5 + angry * 0.4; e.p.scale.y = st === 'volley' ? 0.8 : 1.7; }
    eyeMat.emissiveIntensity = stun ? 0.7 : 4.5 + angry * 5;
    cr += ((stun ? 1 : 0) - cr) * 0.1; cst.scale.setScalar(1 + cr * (0.9 + Math.sin(t * 8) * 0.15)); cst.rotation.y = t * 2; cH.material.opacity = cr * 0.9; cst.material.emissiveIntensity = 1.5 + cr * 4;
    steel.emissive.setRGB(flash * 1.5, flash * 0.8, flash * 1.2);
  } };
}
