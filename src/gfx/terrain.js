// 地形网格：把逻辑折线长成有厚度、有岩层、有草檐的浮岛 / 洞窟 / 钟塔石台
import * as THREE from 'three';
import { mat, fbm, rng } from './materials.js';
import { bend, mergeVertices } from './kit.js';
import { heightAt } from '../sim/builder.js';

const PARS = 'attribute vec3 aS; varying vec3 vS;';
export function terrainMaterial(theme) {
  if (theme === 'meadow') return mat({
    roughness: 0.92, rim: 0.22, bump: 0.55, key: 'meadow', vertPars: PARS, vert: 'vS=aS;', fragPars: 'varying vec3 vS;',
    frag: `{ vec3 wn=normalize(cross(dFdx(vWP),dFdy(vWP))); float n=fbm3(vWP*1.1), n2=vn3(vWP*3.7);
      float drip=.32+.55*vn2(vec2(vS.x*1.7,vS.z*1.7))+.35*vn2(vec2(vS.x*5.,vS.z*5.+9.));
      float g=smoothstep(drip+.07,drip-.05,vS.y);
      vec3 gA=mix(vec3(.13,.36,.09),vec3(.42,.62,.13),smoothstep(.25,.75,n)); gA=mix(gA,vec3(.62,.7,.2),smoothstep(.62,.9,n2)*.35);
      float st=vS.y*.95+fbm2(vec2(vS.x*.22,vS.y*.3))*1.7; float band=fract(st); float id=floor(st);
      vec3 r=mix(vec3(.42,.31,.235),vec3(.62,.47,.34),h21(vec2(id,3.))); r=mix(r,vec3(.36,.33,.36),smoothstep(3.,11.,vS.y)*.75);
      r*=.7+.5*n; r*=mix(.62,1.,smoothstep(0.,.16,band)); r+=vec3(.12,.09,.05)*smoothstep(.8,.98,band);
      r=mix(r,vec3(.2,.3,.1),smoothstep(.58,.8,fbm3(vWP*.6+5.))*.65*smoothstep(8.,0.,vS.y));
      r*=mix(.55,1.,smoothstep(drip-.1,drip+.55,vS.y));
      diffuseColor.rgb=mix(r,gA*(.8+.3*smoothstep(drip,0.,vS.y)),g); }`,
  });
  if (theme === 'cave') return mat({
    roughness: 0.62, rim: 0.4, bump: 0.8, key: 'cave', vertPars: PARS, vert: 'vS=aS;', fragPars: 'varying vec3 vS;',
    frag: `float moss; { float n=fbm3(vWP*.9), n2=vn3(vWP*4.);
      float drip=.12+.5*vn2(vec2(vS.x*1.9,vS.z*2.))+.4*vn2(vec2(vS.x*6.,vS.z*6.));
      moss=smoothstep(drip+.06,drip-.06,vS.y);
      vec3 r=mix(vec3(.12,.17,.3),vec3(.3,.34,.52),n); r=mix(r,vec3(.3,.2,.42),smoothstep(.5,.8,fbm3(vWP*.35+2.))*.7);
      float v=smoothstep(.016,.0,abs(fbm3(vWP*.4+9.)-.5))*smoothstep(.4,2.,vS.y)*smoothstep(.5,.68,vn3(vWP*.11+4.));
      diffuseColor.rgb=mix(r*(.7+.5*n2),mix(vec3(.03,.3,.32),vec3(.1,.55,.45),n2),moss); moss=moss*.3+v*.55; }`,
    glow: 'outgoingLight+=mix(vec3(.05,.75,.85),vec3(.6,.3,1.),smoothstep(.35,.65,vn3(vWP*.05)))*moss*(.35+.3*uBeat);',
  });
  return mat({ // tower
    roughness: 0.8, rim: 0.3, bump: 0.22, key: 'tower', vertPars: PARS, vert: 'vS=aS;', fragPars: 'varying vec3 vS;',
    frag: `{ vec2 q; float top=smoothstep(.06,.0,vS.y); if(vS.y<.05) q=vec2(vS.x/1.5,vS.z/1.1); else q=vec2((fwidth(vS.x)<1e-4?vS.z:vS.x)/1.5,vS.y/.72); q.x+=step(1.,mod(q.y,2.))*.5; vec2 f=fract(q),id=floor(q);
      float e=min(min(f.x,1.-f.x)*1.5,min(f.y,1.-f.y)*.72); float mo=smoothstep(.02,.06,e); float r=h21(id+7.);
      vec3 c=mix(vec3(.5,.43,.5),vec3(.74,.64,.62),r); c=mix(c,vec3(.44,.5,.6),step(.82,r)*.7); c*=.78+.4*fbm3(vWP*1.4); c*=mix(.42,1.,mo); c=mix(c,c*1.18,top);
      c*=mix(.5,1.,smoothstep(.0,.9,abs(vS.y-.36)+.45)); diffuseColor.rgb=c; }`,
  });
}

export function buildTerrain(level, t, o = {}) {
  const { theme } = level, rough = theme !== 'tower' && theme !== 'summit';
  const len = t.x1 - t.x0, front = o.front ?? 2.3, back = o.back ?? (theme === 'tower' ? 3.6 : 6.5);
  const ds = rough ? 0.42 : 0.8;
  const ns = Math.max(4, Math.ceil(len / ds)), nz = rough ? 16 : 8;
  const maxTop = Math.max(...t.pts.map((p) => p[1]));
  const H = maxTop - t.bottom, ny = Math.max(4, Math.ceil(H / (rough ? 0.42 : 0.8)));
  const P = [], S = [], I = [];
  const seed = t.x0 * 0.13;
  const put = (s, d, z) => { // d 为距地表深度比例 0..1
    const top = heightAt(t, s);
    let y = top - d * (top - t.bottom), x = s, zz = z;
    const depth = top - y;
    if (rough) {
      const u = (s - t.x0) / len, edge = Math.min(u, 1 - u) * len;
      if (depth < 0.02) { // 顶面
        const k = Math.max(0, Math.abs(z + 0.1) - 1.05);
        y += (z < 0 ? k * 0.1 : -k * k * 0.16) + fbm(x * 0.35, 0, z * 0.45 + seed, 2) * Math.min(1, k) * 0.7;
      }
      const c = Math.max(0, (d - 0.45) / 0.55), taper = c * c * (theme === 'meadow' ? 0.85 : 0.35);
      const am = Math.min(1, depth / 0.7);
      const nf = fbm(x * 0.28 + seed, y * 0.42, z * 0.3, 4), nl = fbm(x * 0.8, y * 1.3 + seed, z * 0.8, 3);
      zz = z * (1 - taper) - taper * 1.6 + (z > 0 ? 1 : -1) * (nf * 1.5 + nl * 0.5) * am * (z > 0 ? 1 : 0.5) ;
      if (z > 0 && depth > 0.02) zz -= am * 0.35 * (Math.sin(y * 2.1 + nf * 5) * 0.5 + 0.5);
      const mid = (t.x0 + t.x1) / 2;
      x += (mid - x) * taper * 0.55 + nl * 0.3 * am * Math.min(1, edge * 0.7) + (edge < 0.05 ? (x < mid ? 1 : -1) * Math.min(0.55, Math.abs(nf * 1.1 + nl * 0.7)) * am : 0);
      if (d > 0.97) y -= (Math.min(1, edge / 6) * 2.6 + nf * 2.2) * (theme === 'meadow' ? 1 : 0.4);
      if (z > front - 0.02 && depth < 0.02) y -= 0.06;
    }
    P.push(x, y, zz); S.push(s, depth, z);
    return P.length / 3 - 1;
  };
  const grid = (na, nb, fn, flip) => {
    const b = P.length / 3;
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) fn(i / na, j / nb);
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = b + j * (na + 1) + i, c = a + na + 1; if (flip) I.push(a, a + 1, c, a + 1, c + 1, c); else I.push(a, c, a + 1, a + 1, c, c + 1); }
  };
  const Z = (v) => -back + v * (front + back);
  grid(ns, nz, (u, v) => put(t.x0 + u * len, 0, Z(v)), false);
  grid(ns, ny, (u, v) => put(t.x0 + u * len, v, front), false);
  grid(nz, ny, (u, v) => put(t.x0, v, Z(u)), false);
  grid(nz, ny, (u, v) => put(t.x1, v, Z(u)), true);
  if (rough) grid(ns, nz, (u, v) => put(t.x0 + u * len, 1, Z(v)), true);
  else grid(ns, 1, (u, v) => put(t.x0 + u * len, 1, Z(v)), true);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I);
  if (rough) { // 只在位置上焊接以得到平滑法线，但保留 aS
    bend(g, level.pathObj);
    smoothNormals(g);
  } else { bend(g, level.pathObj); const q = g.toNonIndexed(); q.computeVertexNormals(); g = q; }
  return g;
}

function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 200)},${Math.round(p.getY(i) * 200)},${Math.round(p.getZ(i) * 200)}`;
    const e = map.get(k); if (e) { e.x += n.getX(i); e.y += n.getY(i); e.z += n.getZ(i); e.i.push(i); } else map.set(k, { x: n.getX(i), y: n.getY(i), z: n.getZ(i), i: [i] });
  }
  for (const e of map.values()) if (e.i.length > 1) { const l = Math.hypot(e.x, e.y, e.z) || 1; for (const i of e.i) n.setXYZ(i, e.x / l, e.y / l, e.z / l); }
}

/** 背景浮岛：上平下尖 */
export function islandGeo(seed, r = 1) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 5).deleteAttribute('uv').deleteAttribute('normal'));
  const p = g.attributes.position, S = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const rr = Math.hypot(x, z);
    const n = fbm(x * 1.6 + seed * 9, y * 1.6, z * 1.6 + seed, 4);
    const rim = 1 + n * 0.55; x *= rim; z *= rim;
    let d = 0;
    if (y > 0) { y = y * 0.12 + fbm(x * 1.8 + seed, 1, z * 1.8, 3) * 0.13; } else { d = -y; y = -Math.pow(-y, 1.25) * (1.15 + n * 1.3) * (1.05 - rr * 0.25); const st = Math.sin(y * 14 + n * 6) * 0.035; x *= 1 + st; z *= 1 + st; }
    p.setXYZ(i, x * r, y * r, z * r); S[i * 3] = x * r * 1.0; S[i * 3 + 1] = d < 0.03 ? 0 : d * r * 1.2; S[i * 3 + 2] = z * r;
  }
  g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); g.computeVertexNormals();
  return g;
}

/** 沿跑道布置的点：返回 {s,y,z} 列表 */
export function scatter(level, t, density, z0, z1, seed, fn) {
  const R = rng(seed + Math.round(t.x0 * 13)), n = Math.floor((t.x1 - t.x0) * density);
  for (let i = 0; i < n; i++) {
    const s = t.x0 + 0.15 + R() * (t.x1 - t.x0 - 0.3), z = z0 + R() * (z1 - z0);
    let y = heightAt(t, s);
    if (level.theme !== 'tower') { const k = Math.max(0, Math.abs(z + 0.1) - 1.05); y += (z < 0 ? k * 0.1 : -k * k * 0.16) + fbm(s * 0.35, 0, z * 0.45 + t.x0 * 0.13, 2) * Math.min(1, k) * 0.7; }
    fn(s, y, z, R);
  }
}
