// 粒子与冲刺拖尾
import * as THREE from 'three';
import { FOG_PARS, U } from './materials.js';

const MAX = 1800;
class Pool {
  constructor(scene, additive) {
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const A = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aP = A('aP', 4); this.aC = A('aC', 4); this.aV = A('aV', 4);
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: U,
      vertexShader: `attribute vec4 aP,aC,aV; varying vec4 vC; varying vec2 vU; varying float vK; varying vec3 vWP;
        void main(){ vC=aC; vU=position.xy*2.; vK=aV.w; vec4 c=viewMatrix*vec4(aP.xyz,1.); vec3 vv=(viewMatrix*vec4(aV.xyz,0.)).xyz; vec2 q=position.xy*aP.w; float l=length(vv.xy);
          if(aV.w<1.5&&l>.01){ vec2 d=vv.xy/l; float s=1.+min(l*.06,3.5); q=d*position.x*aP.w*s+vec2(-d.y,d.x)*position.y*aP.w/sqrt(s); }
          else if(aV.w>2.5){ float a=aV.x; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; }
          c.xy+=q; vWP=aP.xyz; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec4 vC; varying vec2 vU; varying float vK; varying vec3 vWP; ${FOG_PARS}
        void main(){ float r=length(vU); float a;
          if(vK<1.5) a=exp(-r*r*4.5)*smoothstep(1.,.75,r)+smoothstep(.22,.0,r)*.8;
          else if(vK<2.5) a=smoothstep(1.,.35,r)*.8;
          else if(vK<3.5){ vec2 p=abs(vU); float d=p.x*p.y*18.+r*.9; a=smoothstep(1.,.1,d); }
          else if(vK<4.5) a=smoothstep(.12,.0,abs(r-.84))*1.2;
          else { vec2 p=vU; a=step(length(vec2(p.x,p.y*2.2)-vec2(0.,.3*p.x*p.x)),.75); }
          if(a*vC.a<.004) discard; ${additive ? 'gl_FragColor=vec4(vC.rgb*a*vC.a,1.);' : 'gl_FragColor=vec4(applyFog(vC.rgb,vWP,cameraPosition),a*vC.a);'} }`,
    });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5; scene.add(this.mesh);
    this.p = []; g.instanceCount = 0;
  }
  update(dt) {
    const P = this.p; let n = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i]; q.t += dt; if (q.t >= q.life) continue;
      q.vy -= q.g * dt; const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.sway) { q.x += Math.sin(q.t * 2.3 + q.sway) * dt * 0.5; q.y += Math.cos(q.t * 1.9 + q.sway) * dt * 0.2; }
      P[n++] = q;
    }
    P.length = n; const a = this.aP.array, c = this.aC.array, v = this.aV.array, m = Math.min(n, MAX);
    for (let i = 0; i < m; i++) {
      const q = P[i], u = q.t / q.life, k = i * 4, fade = Math.min(1, u / (q.fin || 0.04)) * (1 - Math.pow(u, q.fp || 2));
      a[k] = q.x; a[k + 1] = q.y; a[k + 2] = q.z; a[k + 3] = q.s0 + (q.s1 - q.s0) * (1 - (1 - u) * (1 - u));
      c[k] = q.r; c[k + 1] = q.gr; c[k + 2] = q.b; c[k + 3] = q.a * fade; v[k] = q.kind > 2 ? q.rot + q.spin * q.t : q.vx; v[k + 1] = q.vy; v[k + 2] = q.vz; v[k + 3] = q.kind;
    }
    this.g.instanceCount = m; for (const at of [this.aP, this.aC, this.aV]) { at.clearUpdateRanges(); at.addUpdateRange(0, m * 4); at.needsUpdate = true; }
  }
}

const COLS = {};
const col = (h) => COLS[h] || (COLS[h] = new THREE.Color(h));

export class FX {
  constructor(scene) { this.add = new Pool(scene, true); this.norm = new Pool(scene, false); this.trail = new Trail(scene); }
  /** @param o n 数量 v 速度 up 上抛 g 重力 life size color kind(1 光点 2 烟 3 星芒 4 环 5 叶) */
  burst(p, o) {
    const pool = o.smoke || o.solid ? this.norm : this.add, n = o.n ?? 10;
    if (pool.p.length > MAX) return;
    for (let i = 0; i < n; i++) {
      const c = col(Array.isArray(o.color) ? o.color[i % o.color.length] : o.color || '#ffffff'), k = o.k ?? 1;
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1, dz = (Math.random() * 2 - 1) * (o.flat ?? 0.6); const l = Math.hypot(dx, dy, dz) || 1, v = (o.v ?? 4) * (0.35 + Math.random() * 0.65);
      const j = o.spread ?? 0.15, s = (o.size ?? 0.3) * (0.6 + Math.random() * 0.8);
      pool.p.push({ x: p.x + (Math.random() - 0.5) * j * 2, y: p.y + (Math.random() - 0.5) * j * 2 * (o.sy ?? 1), z: p.z + (Math.random() - 0.5) * j * 2, vx: (dx / l) * v + (o.dx || 0), vy: (dy / l) * v + (o.up || 0), vz: (dz / l) * v + (o.dz || 0), g: o.g ?? 0, drag: o.drag ?? 2, t: 0, life: (o.life ?? 0.6) * (0.6 + Math.random() * 0.7), s0: s, s1: s * (o.grow ?? 0.1), r: c.r * k, gr: c.g * k, b: c.b * k, a: o.a ?? 1, kind: o.kind ?? (o.smoke ? 2 : 1), rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * (o.spin ?? 4), sway: o.sway ? Math.random() * 6.28 + 0.1 : 0, fin: o.fin, fp: o.fp });
    }
  }
  ring(p, color, size, life = 0.45, k = 1.6) { this.burst(p, { n: 1, v: 0, spread: 0, size: size * 0.22, grow: 4.8, life, color, k, kind: 4, spin: 0 }); }
  update(dt) { this.add.update(dt); this.norm.update(dt); this.trail.update(dt); }
}

/** 冲刺流星拖尾：随位置历史生成的发光带 */
class Trail {
  constructor(scene) {
    this.N = 34; this.h = []; const g = (this.g = new THREE.BufferGeometry()); this.pos = new Float32Array(this.N * 6); this.a = new Float32Array(this.N * 4); const I = [];
    for (let i = 0; i < this.N; i++) { this.a[i * 4 + 1] = 1; this.a[i * 4 + 3] = -1; if (i < this.N - 1) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(this.a, 2)); g.setIndex(I);
    this.c = { value: new THREE.Color('#ffb060') };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uC: this.c }, vertexShader: 'attribute vec2 aA; varying vec2 vA; void main(){ vA=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vA; uniform vec3 uC; uniform float uTime; void main(){ float e=max(0.,1.-abs(vA.y)); float s=.65+.35*sin(vA.y*22.+uTime*30.); gl_FragColor=vec4((uC*pow(e,1.4)*1.5*s+vec3(1.,.95,.8)*pow(e,7.)*2.2)*vA.x*vA.x,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
  }
  push(p, nx, nz, on) { this.h.unshift({ x: p.x, y: p.y, z: p.z, t: on ? 0 : 1 }); if (this.h.length > this.N) this.h.pop(); }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.N; i++) {
      const q = this.h[Math.min(i, this.h.length - 1)]; if (!q) break; if (i < this.h.length) q.t += dt * 2.9;
      const l = Math.max(0, 1 - q.t); if (l > 0) any = true; const n = this.h[Math.min(i + 1, this.h.length - 1)], m = this.h[Math.max(0, Math.min(i, this.h.length - 1) - 1)] || q;
      let dx = m.x - n.x, dy = m.y - n.y, dz = m.z - n.z; const L = Math.hypot(dx, dy, dz) || 1, hor = Math.hypot(dx, dz) / L, w = 0.52 * l; const ux = -(dx / L) * (dy / L), uy = hor || 1, uz = -(dz / L) * (dy / L);
      const b = i * 6; this.pos[b] = q.x + ux * w; this.pos[b + 1] = q.y + uy * w; this.pos[b + 2] = q.z + uz * w; this.pos[b + 3] = q.x - ux * w; this.pos[b + 4] = q.y - uy * w; this.pos[b + 5] = q.z - uz * w; this.a[i * 4] = this.a[i * 4 + 2] = l;
    }
    this.mesh.visible = any; this.g.attributes.position.needsUpdate = true; this.g.attributes.aA.needsUpdate = true;
  }
}
