// 天空、云海与各章节的光照氛围。
import * as THREE from 'three';
import { U, NOISE, shader, VERT_BASIC } from './materials.js';

const C = (h) => new THREE.Color(h);
const m = (o) => ({
  sun: C(o.sun), sunI: o.sunI, dir: new THREE.Vector3(...o.dir).normalize(), hemiA: C(o.hemi[0]), hemiB: C(o.hemi[1]), hemiI: o.hemiI,
  zen: C(o.sky[0]), mid: C(o.sky[1]), hor: C(o.sky[2]), fogA: C(o.fog[0]), fogB: C(o.fog[1]), fogSun: C(o.fogSun || '#000000'), fogP: new THREE.Vector4(...o.fogP),
  rim: C(o.rim), cloud: o.cloud ?? 0.5, cloudA: C(o.cloudCol[0]), cloudB: C(o.cloudCol[1]), stars: o.stars || 0, aurora: o.aurora || 0, moon: o.moon || 0, exp: o.exp ?? 1, bloom: o.bloom ?? 0.5,
  sat: o.sat ?? 1.08, con: o.con ?? 1.04, tint: new THREE.Vector3(...(o.tint || [1, 1, 1])), shadow: new THREE.Vector3(...(o.shadow || [0, 0, 0])), rays: o.rays ?? 0.6, env: o.env ?? 0.55, seaA: C(o.sea[0]), seaB: C(o.sea[1]), sunDisk: o.sunDisk ?? 1, eclipse: o.eclipse || 0,
});

// dir 相对镜头：x 右、y 上、z 朝镜头（负 = 在画面深处，可见太阳与逆光）
export const MOODS = {
  dawn: m({ sun: '#ffd9a0', sunI: 3.6, dir: [-0.55, 0.42, 0.42], hemi: ['#a9d8ff', '#6d8f5a'], hemiI: 0.9, sky: ['#1a62c8', '#3f9fec', '#a4d8f4'], fog: ['#74bbec', '#a6d6f0'], fogSun: '#ffc890', fogP: [0.0038, 0.03, 0, 170], rim: '#ffe9c4', cloud: 0.55, cloudCol: ['#fff8ee', '#86b4e4'], exp: 1.0, bloom: 0.42, sea: ['#fff6ea', '#7aaee0'], rays: 0.5, shadow: [0.0, 0.006, 0.018] }),
  noon: m({ sun: '#fff0cf', sunI: 4.0, dir: [0.35, 0.72, 0.42], hemi: ['#9fd4ff', '#7aa062'], hemiI: 0.95, sky: ['#1257be', '#3494ea', '#98d2f6'], fog: ['#70b8ee', '#a8d8f4'], fogSun: '#ffd9a0', fogP: [0.0036, 0.03, 0, 200], rim: '#ffffff', cloud: 0.6, cloudCol: ['#ffffff', '#93b8e0'], exp: 1.0, bloom: 0.4, sea: ['#ffffff', '#88b2e0'], rays: 0.45, shadow: [0, 0.005, 0.02] }),
  gold: m({ sun: '#ffb35c', sunI: 4.4, dir: [0.75, 0.3, -0.12], hemi: ['#b7b6ec', '#a97b52'], hemiI: 0.95, sky: ['#2f62c4', '#e79a94', '#ffd08a'], fog: ['#cfa0b4', '#ffc79a'], fogSun: '#ff9440', fogP: [0.0052, 0.03, 0, 160], rim: '#ffd28a', cloud: 0.6, cloudCol: ['#ffe2b8', '#b586a8'], exp: 1.0, bloom: 0.55, sea: ['#ffe0b0', '#b48bb4'], rays: 0.7, tint: [1.03, 1, 0.97] }),
  cave: m({ sun: '#8fd8ff', sunI: 1.5, dir: [-0.25, 0.9, 0.3], hemi: ['#4d8fd0', '#3a2a66'], hemiI: 1.0, sky: ['#050b20', '#0d2746', '#1b4a6c'], fog: ['#12385c', '#2a7a98'], fogSun: '#1c5c80', fogP: [0.0125, 0.02, -4, 110], rim: '#7fe3ff', cloud: 0, cloudCol: ['#1a3a5a', '#0a1830'], exp: 1.15, bloom: 0.75, sea: ['#2de0e6', '#0b3d66'], rays: 0.3, env: 0.5, shadow: [0.006, 0.0, 0.03], sunDisk: 0 }),
  deep: m({ sun: '#c7a4ff', sunI: 1.5, dir: [0.3, 0.85, 0.35], hemi: ['#7a68d8', '#20264e'], hemiI: 1.0, sky: ['#0a0722', '#221650', '#46307e'], fog: ['#2c2068', '#7250b8'], fogSun: '#503090', fogP: [0.0125, 0.02, -6, 105], rim: '#c8a8ff', cloud: 0, cloudCol: ['#2a2050', '#100828'], exp: 1.15, bloom: 0.75, sea: ['#b06cff', '#2a1a66'], rays: 0.3, env: 0.5, shadow: [0.012, 0.0, 0.03], sunDisk: 0 }),
  tide: m({ sun: '#ff9f7a', sunI: 1.9, dir: [0.7, 0.6, 0.35], hemi: ['#8a6cc0', '#3a1c3c'], hemiI: 0.9, sky: ['#0c0618', '#38163c', '#8c3a50'], fog: ['#401c44', '#a34c5c'], fogSun: '#b04a3a', fogP: [0.0125, 0.02, -4, 110], rim: '#ffb08a', cloud: 0, cloudCol: ['#2a2050', '#100828'], exp: 1.12, bloom: 0.75, sea: ['#ff7a5a', '#4a1840'], rays: 0.3, env: 0.45, sunDisk: 0 }),
  sunset: m({ sun: '#ffa764', sunI: 4.2, dir: [-0.62, 0.36, 0.3], hemi: ['#a99be0', '#8c5a4a'], hemiI: 0.95, sky: ['#2c3f96', '#d9709a', '#ffc27a'], fog: ['#c58aa8', '#ffbf8c'], fogSun: '#ff8a40', fogP: [0.0062, 0.02, 0, 170], rim: '#ffcf96', cloud: 0.62, cloudCol: ['#ffc9a0', '#8a5a9c'], exp: 1.0, bloom: 0.55, sea: ['#ffc49a', '#8c5c9e'], rays: 0.75 }),
  dusk: m({ sun: '#ff9ab0', sunI: 2.8, dir: [-0.5, 0.42, 0.4], hemi: ['#8a92e8', '#5a4070'], hemiI: 1.05, sky: ['#141c5c', '#5a4aa8', '#f08aa0'], fog: ['#6a5aa8', '#d88ab0'], fogSun: '#d86a80', fogP: [0.0062, 0.018, 20, 170], rim: '#d8b8ff', cloud: 0.55, cloudCol: ['#e8a0c0', '#4a4490'], stars: 0.45, exp: 1.05, bloom: 0.6, sea: ['#e8a4c4', '#4c4694'], rays: 0.5 }),
  night: m({ sun: '#a8c4ff', sunI: 2.6, dir: [0.42, 0.62, 0.42], hemi: ['#5a7ae0', '#3a2c60'], hemiI: 1.05, sky: ['#050a2c', '#16286c', '#4a58a8'], fog: ['#28387c', '#5a6ab8'], fogSun: '#4a60b0', fogP: [0.006, 0.014, 40, 170], rim: '#b4d0ff', cloud: 0.42, cloudCol: ['#8a9ce0', '#1c2460'], stars: 1, aurora: 1, moon: 1, exp: 1.12, bloom: 0.7, sea: ['#8a9ce4', '#1e2868'], rays: 0.35, shadow: [0, 0.0, 0.02] }),
  eclipse: m({ sun: '#c9a0ff', sunI: 2.7, dir: [-0.38, 0.66, 0.46], hemi: ['#6c62d8', '#4a2458'], hemiI: 1.05, sky: ['#05041c', '#1d1250', '#5c3486'], fog: ['#2e2260', '#62408c'], fogSun: '#8a3a70', fogP: [0.0056, 0.02, 0, 170], rim: '#e0b0ff', cloud: 0.45, cloudCol: ['#a868b8', '#241048'], stars: 0.35, aurora: 0, moon: 0, eclipse: 1, exp: 1.1, bloom: 0.7, sea: ['#a86cc0', '#2a1450'], rays: 0.4 }),
  reborn: m({ sun: '#ffd49a', sunI: 3.4, dir: [-0.4, 0.5, 0.42], hemi: ['#8aa0ff', '#a8708a'], hemiI: 1.05, sky: ['#071048', '#2c3fa4', '#e88a86'], fog: ['#4a50a8', '#c0829c'], fogSun: '#ff9a60', fogP: [0.0054, 0.02, 0, 180], rim: '#fff0d0', cloud: 0.34, cloudCol: ['#ffc8b0', '#4c4a9c'], stars: 1.5, aurora: 1.5, exp: 1.05, bloom: 0.65, sea: ['#ffdcc0', '#8c80cc'], rays: 0.7 }),
};

export class Atmosphere {
  constructor(scene, renderer, post) {
    this.scene = scene; this.r = renderer; this.post = post;
    this.cur = clone(MOODS.dawn); this.name = null;
    this.camDir = 0;
    const u = (this.u = {
      uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uCloudA: { value: new THREE.Color() }, uCloudB: { value: new THREE.Color() },
      uCloud: { value: 0.5 }, uStars: { value: 0 }, uAurora: { value: 0 }, uMoon: { value: 0 }, uMoonDir: { value: new THREE.Vector3(0.3, 0.4, -1).normalize() }, uDisk: { value: 1 }, uEcl: { value: 0 }, uRot: { value: 0 },
    });
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true,
      uniforms: { ...U, ...u },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uTime,uCloud,uStars,uAurora,uMoon,uDisk,uEcl; uniform vec3 uZen,uMid,uHor,uCloudA,uCloudB,uSunDir,uSunCol,uMoonDir; ${NOISE}
        float star(vec3 d,float s,float th){ vec3 p=d*s,i=floor(p),f=fract(p)-.5; float h=h31(i); if(h<th) return 0.; vec3 o=vec3(h31(i+3.),h31(i+7.),h31(i+11.))-.5; float r=length(f-o*.6); return smoothstep(.11,.0,r)*(.4+.6*sin(uTime*(1.+h*3.)+h*90.))*(h-th)/(1.-th)*2.2; }
        void main(){ vec3 d=normalize(vD); float y=d.y;
          vec3 c=mix(uHor,uMid,smoothstep(-.02,.28,y)); c=mix(c,uZen,smoothstep(.16,.75,y)); c=mix(c,uHor*.96,smoothstep(.0,-.2,y));
          float s=max(dot(d,uSunDir),0.);
          c+=uSunCol*(pow(s,8.)*.16+pow(s,60.)*.35+pow(s,900.)*3.+smoothstep(.99955,.99975,s)*14.)*uDisk;
          if(uStars>.01){ float a=smoothstep(-.03,.12,y)*uStars; float mw=pow(max(0.,1.-abs(dot(d,normalize(vec3(.5,.55,.6))))*2.4),2.)*fbm3(d*5.+3.);
            c+=(star(d,70.,.93)+star(d,130.,.95)*.8+star(d,34.,.965)*1.7)*a*vec3(.85,.92,1.15)+mw*vec3(.42,.38,.85)*a*.7; }
          if(uAurora>.01&&y>.02){ vec2 q=d.xz/(y+.22); float e=0.; vec3 ac=vec3(0.); for(int i=0;i<4;i++){ float fi=float(i); vec2 w=q*(.75+fi*.06)+vec2(uTime*.018,fi*.1); float n=fbm2(w+fbm2(w*1.4+uTime*.03)*1.2); float r=pow(1.-abs(n-.5)*2.,9.)*(.55+.45*vn2(vec2(q.x*9.+uTime*.4,fi))); ac+=r*mix(vec3(.12,1.,.62),vec3(.55,.25,1.),fi/3.+y*.5); }
            c+=ac*.34*uAurora*smoothstep(.03,.3,y)*smoothstep(1.,.5,y); }
          if(uMoon>.01){ float md=dot(d,uMoonDir); float dsk=smoothstep(.99775,.99795,md); vec3 mp=d-uMoonDir*md; float cr=fbm3(mp*70.+4.); c=mix(c,vec3(1.9,1.95,2.2)*(.62+.6*cr),dsk*uMoon); c+=vec3(.5,.6,1.)*(pow(max(md,0.),180.)*.55+pow(max(md,0.),24.)*.14)*uMoon; }
          if(uEcl>.01){ float md=dot(d,uMoonDir); float ang=acos(clamp(md,-1.,1.)); float R=.17; vec3 mp=normalize(d-uMoonDir*md+1e-5); float ph=atan(mp.y,mp.x+mp.z); float cor=exp(-max(ang-R,0.)*9.)*(.6+.8*vn2(vec2(ph*4.,uTime*.12))+.5*vn2(vec2(ph*13.,-uTime*.2)));
            c+=vec3(1.5,.55,1.35)*cor*uEcl*step(R*.98,ang)*.8; c=mix(c,vec3(.012,.004,.03),smoothstep(R+.004,R-.004,ang)*uEcl); c+=vec3(2.6,1.4,2.2)*exp(-abs(ang-R)*150.)*uEcl; }
          if(uCloud>.01&&y>-.05){ vec2 q=d.xz/(y+.16)*1.15+vec2(uTime*.006,0.); float n=fbm2(q+fbm2(q*2.)*.35); float cv=smoothstep(1.-uCloud*.78,1.-uCloud*.78+.32,n+.12);
            float lit=smoothstep(-.18,.22,fbm2(q+uSunDir.xz*.22)-n+.05); vec3 cc=mix(uCloudA,uCloudB,lit*.75)+uSunCol*pow(s,10.)*.45; c=mix(c,cc,cv*smoothstep(-.02,.22,y)*.86); }
          gl_FragColor=vec4(c,1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.skyMat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(3072, 3072);
    const sc = this.sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 190;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.055; this.sun.shadow.radius = 2.5;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    scene.add(this.sun, this.sun.target, this.hemi);

    this.pm = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(this.dome.geometry, this.skyMat.clone());
    this.envDome.material.uniforms = { ...this.skyMat.uniforms };
    this.envDome.frustumCulled = false;
    this.envScene.add(this.envDome);

    this.sea = makeSea(this);
    scene.add(this.sea);
  }

  setQuality(q) {
    const s = q >= 2 ? 3072 : q === 1 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== s) { this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }

  set(name, instant) {
    if (this.name === name && !instant) return;
    this.name = name; this.target = MOODS[name];
    if (instant) { this.cur = clone(this.target); this.apply(); this.bakeEnv(); } else this.envT = 1.6;
  }

  bakeEnv() {
    const d = this.u.uDisk.value; this.u.uDisk.value = 0.25;
    const rt = this.pm.fromScene(this.envScene, 0, 0.1, 10);
    this.u.uDisk.value = d;
    this.env?.dispose(); this.env = rt; this.scene.environment = rt.texture;
  }

  apply() {
    const c = this.cur, u = this.u;
    u.uZen.value.copy(c.zen); u.uMid.value.copy(c.mid); u.uHor.value.copy(c.hor); u.uCloudA.value.copy(c.cloudA); u.uCloudB.value.copy(c.cloudB);
    u.uCloud.value = c.cloud; u.uStars.value = c.stars; u.uAurora.value = c.aurora; u.uMoon.value = c.moon; u.uDisk.value = c.sunDisk; u.uEcl.value = c.eclipse;
    U.uSunCol.value.copy(c.sun); U.uFogA.value.copy(c.fogA); U.uFogB.value.copy(c.fogB); U.uFogSun.value.copy(c.fogSun); U.uFogP.value.copy(c.fogP); U.uRimCol.value.copy(c.rim);
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI; this.hemi.color.copy(c.hemiA); this.hemi.groundColor.copy(c.hemiB); this.hemi.intensity = c.hemiI;
    this.scene.environmentIntensity = c.env;
    const g = this.post.g; g.uExp.value = c.exp; g.uBloom.value = c.bloom; g.uSat.value = c.sat; g.uCon.value = c.con; g.uTint.value.copy(c.tint); g.uShadow.value.copy(c.shadow);
    this.post.rayAmt = c.rays;
    this.sea.material.uniforms.uSeaA.value.copy(c.seaA); this.sea.material.uniforms.uSeaB.value.copy(c.seaB);
  }

  update(dt, focus, camH) {
    if (this.target) { lerpMood(this.cur, this.target, 1 - Math.exp(-dt * 1.1)); this.apply(); }
    if (this.envT > 0) { this.envT -= dt; if (this.envT <= 0) this.bakeEnv(); }
    // 太阳方向随跑道缓慢转动，保证主体始终有好光
    this.camDir += angDiff(camH, this.camDir) * (1 - Math.exp(-dt * 0.8));
    const d = this.cur.dir, c = Math.cos(this.camDir), s = Math.sin(this.camDir);
    U.uSunDir.value.set(d.x * c + d.z * s, d.y, -d.x * s + d.z * c).normalize();
    const mx = this.cur.eclipse > 0.5 ? -0.27 : 0.3; this.u.uMoonDir.value.set(mx * c - 0.95 * s, this.cur.eclipse > 0.5 ? 0.13 : 0.15, -mx * s - 0.95 * c).normalize();
    const snap = 0.25;
    this.sun.target.position.set(Math.round(focus.x / snap) * snap, Math.round(focus.y / snap) * snap, Math.round(focus.z / snap) * snap);
    this.sun.position.copy(this.sun.target.position).addScaledVector(U.uSunDir.value, 90);
    this.sea.position.x = Math.round(focus.x / 8) * 8; this.sea.position.z = Math.round(focus.z / 8) * 8;
  }
}

function makeSea() {
  const g = new THREE.PlaneGeometry(760, 760, 190, 190); g.rotateX(-Math.PI / 2);
  const ma = shader({
    uniforms: { uSeaA: { value: new THREE.Color() }, uSeaB: { value: new THREE.Color() }, uMode: { value: 0 } },
    vertex: `uniform float uMode; float hgt(vec2 p){ vec2 q=p*.035+vec2(uTime*.02,uTime*.008); float n=fbm2(q)*.65+fbm2(q*2.7+4.)*.35; return pow(n,1.35)*15.; }
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vUv=w.xz;
        if(uMode<.5){ float h=hgt(w.xz); float e=1.6; vN=normalize(vec3(h-hgt(w.xz+vec2(e,0.)),e*.9,h-hgt(w.xz+vec2(0.,e)))); w.y+=h-6.; } else { vN=vec3(0.,1.,0.); w.y+=sin(w.x*.12+uTime)*.12; }
        vWP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: `uniform vec3 uSeaA,uSeaB; uniform float uMode;
      void main(){ vec3 V=normalize(cameraPosition-vWP); vec3 c;
        if(uMode<.5){ vec3 n=normalize(vN); float nn=fbm2(vUv*.22+uTime*.03); float l=saturate(dot(n,uSunDir)*.55+.45+(nn-.5)*.5); c=mix(uSeaB*.82,uSeaA,smoothstep(.32,.86,l)); c+=uSunCol*pow(max(dot(-V,uSunDir),0.),5.)*.35; }
        else { vec2 p=vUv; float a=fbm2(p*.35+vec2(uTime*.12,0.)),b=fbm2(p*.6-vec2(0.,uTime*.1)); vec3 n=normalize(vec3((a-.5)*.7,1.,(b-.5)*.7)); float f=pow(1.-max(dot(n,V),0.),3.); float w=smoothstep(.02,.0,abs(vn2(p*.9+a*2.)-.5))*.6; c=mix(uSeaB*.32,uSeaA*.8,f)+uSeaA*w*.7+uSeaA*pow(max(a*b*2.6-.35,0.),2.)*1.6; }
        gl_FragColor=vec4(applyFog(c,vWP,cameraPosition),1.); }`.replace(/saturate\(/g, 'clamp01('),
  });
  ma.fragmentShader = ma.fragmentShader.replace('void main', 'void main').replace('uniform vec3 uSeaA', 'float clamp01(float x){return clamp(x,0.,1.);}\nuniform vec3 uSeaA');
  const s = new THREE.Mesh(g, ma);
  s.frustumCulled = false; s.position.y = -20;
  return s;
}

export function angDiff(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
function clone(o) { const r = {}; for (const k in o) r[k] = typeof o[k] === 'number' ? o[k] : o[k].clone(); return r; }
function lerpMood(a, b, t) { for (const k in a) { if (typeof a[k] === 'number') a[k] += (b[k] - a[k]) * t; else a[k].lerp(b[k], t); } }
