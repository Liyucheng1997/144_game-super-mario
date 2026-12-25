// 统一材质工厂：所有物体共用同一套大气雾、边缘光、风场与程序化细节。
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.5).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
  uFogA: { value: new THREE.Color(0.5, 0.7, 0.9) },
  uFogB: { value: new THREE.Color(0.7, 0.8, 0.9) },
  uFogSun: { value: new THREE.Color(1, 0.7, 0.4) },
  uFogP: { value: new THREE.Vector4(0.01, 0.03, 0, 60) }, // 密度 高度衰减 基准高度 远色起点
  uRimCol: { value: new THREE.Color(1, 1, 1) },
  uHero: { value: new THREE.Vector3() },
  uWind: { value: 1 },
  uBeat: { value: 0 },
  uDark: { value: 0 },
};

export const NOISE = /* glsl */ `
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vn2(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=.5;} return s; }
float fbm2(vec2 p){ float a=.5,s=0.; mat2 m=mat2(.8,.6,-.6,.8); for(int i=0;i<5;i++){ s+=a*vn2(p); p=m*p*2.03+3.1; a*=.5;} return s; }
`;

export const FOG_PARS = /* glsl */ `
uniform vec3 uFogA,uFogB,uFogSun,uSunDir; uniform vec4 uFogP;
vec3 applyFog(vec3 col, vec3 wp, vec3 cam){
  vec3 d=wp-cam; float dist=length(d); vec3 rd=d/max(dist,1e-3);
  float hy=(wp.y+cam.y)*.5-uFogP.z;
  float dens=uFogP.x*(0.35+exp(-max(hy,-20.)*uFogP.y));
  float low=uFogP.x*1.1*exp(-max(wp.y-uFogP.z+11.,0.)*.33);
  float f=1.-exp(-pow(dist*(dens+low),1.25));
  f=clamp(f,0.,1.);
  vec3 fc=mix(uFogA,uFogB,smoothstep(0.,uFogP.w,dist));
  float s=max(dot(rd,uSunDir),0.);
  fc+=uFogSun*(pow(s,6.)*.55+pow(s,40.)*.6);
  return mix(col,fc,f);
}
`;

/**
 * @param o 标准材质参数，外加：
 *  rim 边缘光强度；wind 风摆幅度；windH 参考高度；detail 噪声细节强度；
 *  vert/frag/normalFrag/emissive 自定义 GLSL 片段；uniforms 额外 uniform；back 透光
 */
export function mat(o = {}) {
  const { rim = 0.35, wind = 0, detail = 0, detailScale = 1, vert = '', vertPars = '', frag = '', fragPars = '', glow = '', uniforms = {}, back = 0, physical = false, bump = 0, key = '', ...std } = o;
  const m = physical ? new THREE.MeshPhysicalMaterial(std) : new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...std });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vLP; uniform float uTime,uWind,uBeat; uniform vec3 uHero; ${NOISE} ${vertPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLP = position;
        ${vert}
        ${wind ? `{ vec4 wp0=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            wp0=instanceMatrix*wp0;
          #endif
          wp0=modelMatrix*wp0;
          float k=${wind.toFixed(3)}*uWind;
          float g=vn2(wp0.xz*.09-uTime*.55);
          transformed.x+=(sin(uTime*1.7+wp0.x*.6+wp0.z*.4)*.35+g*1.3-.4)*k*max(transformed.y,0.)*.22;
          transformed.z+=(cos(uTime*1.3+wp0.x*.5)*.25)*k*max(transformed.y,0.)*.16;
        }` : ''}`)
      .replace('#include <fog_vertex>', `
        { vec4 wpp=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            wpp=instanceMatrix*wpp;
          #endif
          vWP=(modelMatrix*wpp).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vLP; uniform float uTime,uBeat,uDark; uniform vec3 uRimCol,uSunCol,uHero; ${NOISE} ${FOG_PARS} ${fragPars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${detail ? `{ float n=fbm3(vWP*${(1.3 * detailScale).toFixed(3)}); float n2=vn3(vWP*${(7.5 * detailScale).toFixed(3)});
          diffuseColor.rgb*=1.+(n-.47)*${(detail * 1.5).toFixed(3)}+(n2-.5)*${(detail * 0.35).toFixed(3)}; }` : ''}
        ${frag}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${bump ? `{ float bs=${(3.2 * detailScale).toFixed(3)}; float e=.035;
          float b0=fbm3(vWP*bs), bx=fbm3((vWP+vec3(e,0,0))*bs), by=fbm3((vWP+vec3(0,e,0))*bs), bz=fbm3((vWP+vec3(0,0,e))*bs);
          vec3 gr=vec3(bx-b0,by-b0,bz-b0)/e; normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*${(bump * 0.12).toFixed(4)}); }` : ''}`)
      .replace('#include <opaque_fragment>', `
        { vec3 Vv=normalize(vViewPosition); float ndv=saturate(dot(normal,Vv));
          vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
          vec3 sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz);
          float fr=pow(1.-ndv,3.2);
          outgoingLight+=uRimCol*fr*${rim.toFixed(3)}*(.35+.65*saturate(dot(normal,upv)*.5+.5))*(diffuseColor.rgb*.7+.3);
          ${back ? `outgoingLight+=diffuseColor.rgb*uSunCol*pow(saturate(dot(-Vv,sv)*.5+.5),3.)*${back.toFixed(3)};` : ''}
          ${glow}
        }
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vWP,cameraPosition);');
  };
  m.customProgramCacheKey = () => [rim, wind, detail, detailScale, back, bump, key, vert, frag, glow, vertPars, fragPars].join('|');
  return m;
}

/** 自定义着色器（带大气雾） */
export function shader({ vertex, fragment, uniforms = {}, ...o }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...uniforms },
    vertexShader: `varying vec3 vWP; varying vec2 vUv; varying vec3 vN; uniform float uTime,uBeat; uniform vec3 uHero; ${NOISE}\n${vertex}`,
    fragmentShader: `varying vec3 vWP; varying vec2 vUv; varying vec3 vN; uniform float uTime,uBeat,uDark; uniform vec3 uSunCol,uRimCol,uHero; ${NOISE} ${FOG_PARS}\n${fragment}`,
    ...o,
  });
}

export const VERT_BASIC = /* glsl */ `
void main(){ vUv=uv; vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
 p=modelMatrix*p; vWP=p.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*p; }`;

let glowTex;
export function softTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.55)');
  r.addColorStop(0.45, 'rgba(255,255,255,.16)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

export function halo(color, size, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size);
  return s;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// CPU 噪声，给几何体变形用
function hash(x, y, z) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(xi, yi, zi), hash(xi + 1, yi, zi), xf), L(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), xf), yf),
    L(L(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), xf), L(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), xf), yf), zf) * 2 - 1;
}
export function fbm(x, y, z, o = 3) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); x *= 2.1; y *= 2.1; z *= 2.1; a *= 0.5; } return s; }
