// 植被与自然物：草、花、树、蘑菇、水晶、云
import * as THREE from 'three';
import { mat, rng, fbm, shader, VERT_BASIC, U } from './materials.js';
import { at, ball, cone, cyl, lathe, merge, mesh, rock, sculpt, tint, mergeVertices } from './kit.js';

const D = new THREE.Object3D();
export function instanced(geo, material, list, { shadow = true, colors = false } = {}) {
  const im = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((l, i) => { D.position.set(l.x, l.y, l.z); D.rotation.set(l.rx || 0, l.ry || 0, l.rz || 0); const s = l.s ?? 1; D.scale.set(l.sx ?? s, l.sy ?? s, l.sz ?? s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); if (colors) im.setColorAt(i, l.c); });
  im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere();
  return im;
}

// ---- 草
let bladeG;
export function bladeGeo() {
  if (bladeG) return bladeG;
  const P = [], N = [], seg = 3, I = []; let b = 0;
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1, ox = Math.cos(a * 1.7) * 0.05, oz = Math.sin(a * 1.7) * 0.05, h = 0.42 + k * 0.1, w = 0.032, bx = Math.cos(a) * 0.14, bz = Math.sin(a) * 0.14;
    for (let i = 0; i <= seg; i++) { const t = i / seg, ww = w * (1 - t * t), x = ox + bx * t * t, z = oz + bz * t * t; P.push(x - Math.sin(a) * ww, h * t, z + Math.cos(a) * ww, x + Math.sin(a) * ww, h * t, z - Math.cos(a) * ww); N.push(bx, 0.9, bz + 0.25, bx, 0.9, bz + 0.25); if (i < seg) I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); b += 2; }
  }
  bladeG = new THREE.BufferGeometry(); bladeG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bladeG.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); bladeG.setIndex(I);
  return bladeG;
}
export function grassMat(a = '#3f8a1c', b = '#c4e650', glow = 0) {
  return mat({
    side: THREE.DoubleSide, roughness: 0.85, rim: 0.12, back: 0.32, wind: 0.95, key: 'grass' + a + glow,
    vert: `#ifdef USE_INSTANCING
      { vec3 w=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 d=w-uHero; float r=length(d.xz); float k=smoothstep(1.25,.1,r)*smoothstep(1.3,.2,abs(d.y)); transformed.xz+=normalize(d.xz+1e-3)*k*transformed.y*1.5; transformed.y*=1.-k*.6; }
      #endif`,
    frag: `diffuseColor.rgb=mix(uGA,uGB,smoothstep(.0,.5,vLP.y+(vn2(vWP.xz*.45)-.5)*.32)); diffuseColor.rgb*=.8+.4*vn2(vWP.xz*.16+7.);`,
    fragPars: 'uniform vec3 uGA,uGB;', uniforms: { uGA: { value: new THREE.Color(a) }, uGB: { value: new THREE.Color(b) } },
    glow: glow ? `outgoingLight+=diffuseColor.rgb*smoothstep(.1,.5,vLP.y)*${glow.toFixed(2)};` : '',
  });
}

// ---- 花
export function flowerGeo(petal, center) {
  const p = [tint(at(cyl(0.012, 0.016, 0.42, 5), 0, 0.21, 0), '#4f8a34')];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.push(tint(at(ball(0.06, 8, 6), Math.cos(a) * 0.07, 0.43, Math.sin(a) * 0.07, 0, -a, 0.25, 1.15, 0.28, 0.75), petal)); }
  p.push(tint(at(ball(0.04, 8, 6), 0, 0.445, 0), center));
  return merge(p);
}

// ---- 树：叶簇卡片 + 球形法线，呈现手绘般的蓬松树冠
let leafTex;
function leafTexture() {
  if (leafTex) return leafTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = rng(5);
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 92, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 20 + R() * 16, v = 190 + R() * 65;
    g.save(); g.translate(x, y); g.rotate(a + (R() - 0.5) * 1.6); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.restore();
  }
  leafTex = new THREE.CanvasTexture(c); leafTex.anisotropy = 4; leafTex.colorSpace = THREE.SRGBColorSpace;
  return leafTex;
}
export function foliageGeo(seed, blobs, count = 260, size = 0.62) {
  const R = rng(seed), P = [], N = [], UV = [], I = [], C = []; let b = 0;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const tot = blobs.reduce((s, q) => s + q[3] ** 2, 0), minY = Math.min(...blobs.map((q) => q[1] - q[3])), maxY = Math.max(...blobs.map((q) => q[1] + q[3]));
  for (const [bx, by, bz, br] of blobs) {
    const m = Math.round((count * br * br) / tot);
    for (let i = 0; i < m; i++) {
      n.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); if (n.lengthSq() > 1 || n.lengthSq() < 0.02) { i--; continue; } n.normalize();
      const rr = br * (0.72 + R() * 0.33); v.set(bx + n.x * rr, by + n.y * rr * 0.86, bz + n.z * rr);
      const a = R() * 6.28, s = size * (0.7 + R() * 0.7); t1.set(Math.cos(a), Math.sin(a), 0); t2.set(-Math.sin(a), Math.cos(a), (R() - 0.5) * 0.9); t1.z = (R() - 0.5) * 0.9;
      const sh = 0.5 + 0.5 * ((v.y - minY) / (maxY - minY));
      for (const [i1, i2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P.push(v.x + (t1.x * i1 + t2.x * i2) * s * 0.5, v.y + (t1.y * i1 + t2.y * i2) * s * 0.5, v.z + (t1.z * i1 + t2.z * i2) * s * 0.5 + n.z * 0.1); N.push(n.x * 0.9, n.y + 0.25, n.z * 0.9 + 0.15); UV.push(i1 * 0.5 + 0.5, i2 * 0.5 + 0.5); C.push(sh, sh, sh); }
      I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); b += 4;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
export function leafMat(color, back = 0.5) {
  return mat({ map: leafTexture(), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, color, roughness: 0.9, rim: 0.18, back, wind: 0.24, key: 'leaf',
    frag: 'diffuseColor.rgb*=.82+.42*vn3(vWP*.9); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.12,.55),smoothstep(.55,.9,vn3(vWP*.33+3.))*.6);' });
}
export function trunkGeo(h, r, seed, lean = 0.3) {
  const g = new THREE.CylinderGeometry(r * 0.5, r, h, 12, 10); g.translate(0, h / 2, 0);
  sculpt(g, (v) => { const t = v.y / h, a = Math.atan2(v.z, v.x); const flare = 1 + Math.pow(1 - t, 5) * 1.1 * (1 + 0.35 * Math.sin(a * 5 + seed)); v.x *= flare; v.z *= flare; v.x += Math.sin(t * 2.2 + seed) * lean * t; v.z += Math.cos(t * 1.7 + seed) * lean * 0.5 * t; });
  return g;
}
export const barkMat = () => mat({ color: '#7a5640', roughness: 0.95, rim: 0.25, bump: 0.6, detail: 0.6, key: 'bark', frag: 'diffuseColor.rgb*=.7+.5*vn2(vec2(atan(vLP.z,vLP.x)*5.,vLP.y*.8)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.32,.1),smoothstep(.55,.8,vn3(vWP*1.3))*.6);' });
export const TREES = [
  { h: 3.4, r: 0.32, blobs: [[0, 4.2, 0, 1.7], [-1.35, 3.6, 0.2, 1.15], [1.4, 3.8, -0.1, 1.2], [0.3, 5.3, 0, 1.15], [0.2, 3.6, 1, 1.05]], n: 420 },
  { h: 4.8, r: 0.3, blobs: [[0, 5.2, 0, 1.35], [0.15, 6.5, 0, 1.0], [-0.8, 4.5, 0.3, 0.95], [0.9, 4.7, 0.2, 0.95]], n: 330 },
  { h: 2.3, r: 0.24, blobs: [[0, 2.8, 0, 1.15], [0.9, 2.6, 0.1, 0.8], [-0.85, 2.5, 0.2, 0.75]], n: 240 },
];
export const bushBlobs = [[0, 0.42, 0, 0.62], [0.62, 0.34, 0.1, 0.46], [-0.6, 0.32, 0.05, 0.44]];

// ---- 发光菌菇
export function mushroomGeo(seed, h = 1, cap = 0.6, colA = '#3ad8e0', colB = '#1a5a9a') {
  const st = new THREE.CylinderGeometry(cap * 0.16, cap * 0.26, h, 10, 6); st.translate(0, h / 2, 0);
  sculpt(st, (v) => { const t = v.y / h; v.x += Math.sin(t * 1.8 + seed) * 0.12 * h * t; });
  const ox = Math.sin(1.8 + seed) * 0.12 * h;
  const c = lathe([[0, cap * 0.62], [cap * 0.35, cap * 0.56], [cap * 0.75, cap * 0.32], [cap, -0.02], [cap * 0.94, -cap * 0.1], [cap * 0.5, cap * 0.05], [0, cap * 0.08]], 24);
  return merge([tint(st, (v) => (v.y > h * 0.5 ? '#cfe9ff' : '#7f96c8')), tint(at(c, ox, h, 0, 0, 0, -ox * 0.6), (v) => (v.y - h > cap * 0.2 ? colA : colB))]);
}
// ---- 水晶
export function crystalGeo(seed, n = 7, h = 2, spread = 0.5) {
  const R = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const hh = h * (i ? 0.35 + R() * 0.5 : 1), r = hh * (0.11 + R() * 0.05), a = R() * 6.28, q = i ? 0.25 + R() * spread : 0;
    const g = new THREE.CylinderGeometry(r * 0.82, r * 0.7, hh, 6, 1); g.translate(0, hh / 2, 0); const tip = new THREE.ConeGeometry(r * 0.82, r * 2.3, 6, 1); tip.translate(0, hh + r * 1.15, 0);
    for (const k of [g, tip]) out.push(at(k, Math.cos(a) * q * h * 0.25, -0.1, Math.sin(a) * q * h * 0.25, Math.sin(a) * q * 0.9, a, -Math.cos(a) * q * 0.9));
  }
  const f = merge(out); f.deleteAttribute('uv'); f.computeVertexNormals(); return f;
}
export function crystalMat(a = '#48e0ff', b = '#3a4cff', k = 1, key = '') {
  return mat({ color: a, roughness: 0.12, metalness: 0.05, flatShading: true, rim: 1.1, key: 'crys' + key, fragPars: 'uniform vec3 uCB; uniform float uCK;', uniforms: { uCB: { value: new THREE.Color(b) }, uCK: { value: k } },
    frag: 'diffuseColor.rgb=mix(uCB,diffuseColor.rgb,smoothstep(.0,1.6,vLP.y+vn3(vWP*2.)*.6));',
    glow: 'outgoingLight+=diffuseColor.rgb*uCK*(.3+.55*pow(ndv,2.)+.35*uBeat+.3*vn3(vWP*3.+uTime*.3))*(.7+.5*sin(uTime*.9+vWP.x*.3+vWP.y*.5));' });
}

// ---- 体积感积云（用于远景）
export function cloudGeo(seed) {
  const R = rng(seed), l = [];
  const n = 8 + Math.floor(R() * 5);
  for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5, r = (0.75 + R() * 0.55) * (1.15 - Math.abs(u) * 1.25); l.push(at(new THREE.IcosahedronGeometry(r, 3), u * 6, r * 0.45 + R() * 0.5 * (1 - Math.abs(u) * 2), (R() - 0.5) * 1.5)); }
  let g = merge(l); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3);
  sculpt(g, (v) => { const f = 1 + fbm(v.x * 0.9 + seed, v.y * 0.9, v.z * 0.9, 4) * 0.38; v.x *= 0.96 + f * 0.04; v.y *= f; v.z *= f; if (v.y < 0) v.y *= 0.25; });
  return g;
}
export const cloudMat = (sky) => shader({
  uniforms: { uCloudA: sky.uCloudA, uCloudB: sky.uCloudB }, vertex: VERT_BASIC, transparent: true, depthWrite: true,
  fragment: `uniform vec3 uCloudA,uCloudB; void main(){ vec3 n=normalize(vN),V=normalize(cameraPosition-vWP); float nn=fbm3(vWP*.16); n=normalize(n+(nn-.5)*1.1); float l=dot(n,uSunDir)*.5+.5; float t=pow(max(dot(-V,uSunDir),0.),4.); float fr=1.-max(dot(normalize(vN),V),0.);
    vec3 c=mix(uCloudB,uCloudA,smoothstep(.18,.82,l+n.y*.18)); c+=uSunCol*(t*fr*1.1+pow(fr,3.)*.12); float a=smoothstep(1.,.62,fr+nn*.12); gl_FragColor=vec4(applyFog(c,vWP,mix(vWP,cameraPosition,.45)),a); }`,
});
