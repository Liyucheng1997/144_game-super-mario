// 自制后期管线：HDR + MSAA → AO → 景深 → 多级辉光 → 体积光 → 电影调色。
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const DEPTH = `uniform sampler2D tDepth; uniform float uNear,uFar;
float lin(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float ld(vec2 uv){ return lin(texture2D(tDepth,uv).x); }`;

const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false });
const u = (v) => ({ value: v });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.quality = 2; // 0 低 1 中 2 高
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    const near = (this.near = u(0.5)), far = (this.far = u(900));
    this.px = u(new THREE.Vector2());

    this.mAO = pass(`${DEPTH}
      uniform vec2 uPx; uniform float uProj;
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ float d=ld(vUv); if(d>150.){ gl_FragColor=vec4(1.); return; }
        float ao=0.; float a0=h(gl_FragCoord.xy)*6.283;
        vec2 dx=vec2(uPx.x*1.5,0.),dy=vec2(0.,uPx.y*1.5);
        float sx=ld(vUv+dx)-d, sx2=d-ld(vUv-dx), sy=ld(vUv+dy)-d, sy2=d-ld(vUv-dy);
        float gx=(abs(sx)<abs(sx2)?sx:sx2)/dx.x, gy=(abs(sy)<abs(sy2)?sy:sy2)/dy.y;
        for(int i=0;i<14;i++){ float t=(float(i)+.5)/14.; float a=a0+float(i)*2.3999; float rad=1.25*t*uProj/d;
          vec2 o=vec2(cos(a),sin(a)*uPx.y/uPx.x)*rad; float s=ld(vUv+o);
          float pred=d+gx*o.x+gy*o.y; float df=pred-s;
          ao+=smoothstep(.04,.45,df)*(1.-smoothstep(1.,3.2,df)); }
        ao=1.-ao/14.; gl_FragColor=vec4(mix(pow(ao,1.7),1.,smoothstep(60.,150.,d))); }`,
    { tDepth: u(null), uNear: near, uFar: far, uPx: u(new THREE.Vector2()), uProj: u(1) });

    this.mBlurAO = pass(`uniform sampler2D tA; uniform vec2 uPx; void main(){ float s=0.; for(int x=-2;x<2;x++) for(int y=-2;y<2;y++) s+=texture2D(tA,vUv+(vec2(x,y)+.5)*uPx).r; gl_FragColor=vec4(s/16.); }`, { tA: u(null), uPx: u(new THREE.Vector2()) });

    // 景深：背景轻微虚化，前景明显虚化
    this.mCoc = pass(`${DEPTH} uniform sampler2D tC; uniform float uFocus,uDof;
      void main(){ float d=ld(vUv); vec3 c=texture2D(tC,vUv).rgb; c=min(c,vec3(12.));
        float nearC=smoothstep(uFocus*.62,uFocus*.22,d); float farC=smoothstep(uFocus*1.9,uFocus*7.,d)*.62*step(d,uFar*.9);
        gl_FragColor=vec4(c,(nearC>farC?nearC:-farC)*uDof); }`, { tDepth: u(null), tC: u(null), uNear: near, uFar: far, uFocus: u(18), uDof: u(1) });
    this.mDof = pass(`uniform sampler2D tA; uniform vec2 uPx;
      void main(){ vec4 c0=texture2D(tA,vUv); vec3 s=c0.rgb; float w=1.; float mx=abs(c0.a);
        for(int i=1;i<30;i++){ float t=sqrt(float(i)/30.); float a=float(i)*2.3999; vec2 o=vec2(cos(a),sin(a))*t*9.;
          vec4 c=texture2D(tA,vUv+o*uPx); float r=c.a>0.?c.a:min(-c.a,max(-c0.a,0.)); float k=smoothstep(t*.9-.12,t*.9+.12,r);
          s+=c.rgb*k; w+=k; mx=max(mx,max(c.a,0.)*k); }
        gl_FragColor=vec4(s/w,mx); }`, { tA: u(null), uPx: u(new THREE.Vector2()) });

    this.mPre = pass(`uniform sampler2D tA; uniform vec2 uPx; uniform float uTh;
      vec3 f(vec2 o){ vec3 c=min(texture2D(tA,vUv+o*uPx).rgb,vec3(24.)); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(uTh,uTh*2.2,l)/(1.+l*.12); }
      void main(){ gl_FragColor=vec4((f(vec2(-.5,-.5))+f(vec2(.5,-.5))+f(vec2(-.5,.5))+f(vec2(.5,.5)))*.25,1.); }`, { tA: u(null), uPx: u(new THREE.Vector2()), uTh: u(1.0) });
    this.mDown = pass(`uniform sampler2D tA; uniform vec2 uPx;
      vec3 t(float x,float y){ return texture2D(tA,vUv+vec2(x,y)*uPx).rgb; }
      void main(){ vec3 e=t(0.,0.); vec3 c=e*.125+(t(-2.,2.)+t(2.,2.)+t(-2.,-2.)+t(2.,-2.))*.03125+(t(0.,2.)+t(-2.,0.)+t(2.,0.)+t(0.,-2.))*.0625+(t(-1.,1.)+t(1.,1.)+t(-1.,-1.)+t(1.,-1.))*.125; gl_FragColor=vec4(c,1.); }`, { tA: u(null), uPx: u(new THREE.Vector2()) });
    this.mUp = pass(`uniform sampler2D tA; uniform vec2 uPx; uniform float uK;
      vec3 t(float x,float y){ return texture2D(tA,vUv+vec2(x,y)*uPx).rgb; }
      void main(){ gl_FragColor=vec4((t(0.,0.)*4.+(t(0.,1.)+t(0.,-1.)+t(1.,0.)+t(-1.,0.))*2.+t(-1.,1.)+t(1.,1.)+t(-1.,-1.)+t(1.,-1.))/16.*uK,1.); }`, { tA: u(null), uPx: u(new THREE.Vector2()), uK: u(1) });
    this.mUp.blending = THREE.CustomBlending; this.mUp.blendSrc = THREE.OneFactor; this.mUp.blendDst = THREE.OneFactor; this.mUp.transparent = true;

    this.mRays = pass(`uniform sampler2D tC,tDepth; uniform vec2 uSun; uniform float uAmt; uniform float uAspect;
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec2 d=(uSun-vUv)/36.*.85; vec2 p=vUv+d*h(gl_FragCoord.xy); vec3 s=vec3(0.); float w=1.;
        for(int i=0;i<36;i++){ if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){ float sky=step(.99999,texture2D(tDepth,p).x); vec2 q=(p-uSun)*vec2(uAspect,1.); s+=min(texture2D(tC,p).rgb,vec3(3.))*sky*w*exp(-dot(q,q)*3.); } p+=d; w*=.965; }
        gl_FragColor=vec4(s/36.*uAmt,1.); }`, { tC: u(null), tDepth: u(null), uSun: u(new THREE.Vector2()), uAmt: u(1), uAspect: u(1.7) });

    this.g = {
      tC: u(null), tAO: u(null), tDof: u(null), tBloom: u(null), tRays: u(null), uAO: u(0.85), uBloom: u(0.6), uExp: u(1), uTime: u(0), uSat: u(1.06), uCon: u(1.04),
      uTint: u(new THREE.Vector3(1, 1, 1)), uShadow: u(new THREE.Vector3(0, 0, 0)), uVig: u(0.32), uDash: u(0), uHurt: u(0), uFlash: u(0), uAspect: u(1.7), uDofOn: u(1), uAOOn: u(1), uDesat: u(0), uCenter: u(new THREE.Vector2(0.5, 0.45)),
      uDepthT: u(null),
    };
    this.mFinal = pass(`uniform sampler2D tC,tAO,tDof,tBloom,tRays; uniform float uAO,uBloom,uExp,uTime,uSat,uCon,uVig,uDash,uHurt,uFlash,uAspect,uDofOn,uAOOn,uDesat; uniform vec3 uTint,uShadow; uniform vec2 uCenter;
      vec3 aces(vec3 v){ mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        v=a*v; vec3 n=v*(v+.0245786)-.000090537, d=v*(.983729*v+.4329510)+.238081; return clamp(b*(n/d),0.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 scene(vec2 uv){ vec3 c=texture2D(tC,uv).rgb; if(uAOOn>.5) c*=mix(1.,texture2D(tAO,uv).r,uAO);
        if(uDofOn>.5){ vec4 b=texture2D(tDof,uv); c=mix(c,b.rgb,smoothstep(.04,.3,b.a)); } return c; }
      void main(){ vec2 q=vUv-.5; vec2 cdir=vUv-uCenter; vec3 c;
        float ca=uDash*.006+uHurt*.012;
        if(ca>.0002){ vec3 s=vec3(0.); for(int i=0;i<7;i++){ float t=float(i)/6.; vec2 o=cdir*t*(uDash*.045+uHurt*.03); s+=vec3(scene(vUv-o-cdir*ca).r,scene(vUv-o).g,scene(vUv-o+cdir*ca).b); } c=s/7.; }
        else c=scene(vUv);
        c+=texture2D(tBloom,vUv).rgb*uBloom; c+=texture2D(tRays,vUv).rgb;
        c*=uExp*uTint;
        float vg=dot(q*vec2(uAspect*.62,1.),q*vec2(uAspect*.62,1.)); c*=1.-uVig*smoothstep(.12,.75,vg)*1.6;
        c=aces(c*1.5);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c+=uShadow*(1.-smoothstep(0.,.45,l));
        c=mix(vec3(l),c,uSat*(1.-uDesat)); c=mix(vec3(.5),c,uCon);
        c=mix(c,vec3(.9,.12,.18)*(.3+l),uHurt*.55*smoothstep(.05,.5,vg));
        c=mix(c,vec3(1.,.97,.9),uFlash);
        c=pow(max(c,0.),vec3(1./2.2));
        c+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.014;
        gl_FragColor=vec4(c,1.); }`, this.g);
    this.sunNDC = new THREE.Vector3();
    this.rayAmt = 0.5;
    this.focus = 18;
    this.dof = 1;
  }

  setSize(w, h, ratio) {
    const W = Math.max(2, Math.round(w * ratio)), H = Math.max(2, Math.round(h * ratio));
    if (this.W === W && this.H === H && this.builtQ === this.quality) return;
    this.dispose();
    this.W = W; this.H = H; this.builtQ = this.quality;
    const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.quality >= 1 ? 4 : 0, depthTexture: dt });
    const mk = (d, o = half) => new THREE.WebGLRenderTarget(Math.max(1, Math.ceil(W / d)), Math.max(1, Math.ceil(H / d)), o);
    const byte = { depthBuffer: false };
    this.ao = mk(2, byte); this.ao2 = mk(2, byte);
    this.coc = mk(2); this.dofRT = mk(2);
    this.rays = mk(4);
    this.mips = []; for (let i = 0, d = 2; i < 6; i++, d *= 2) this.mips.push(mk(d));
    this.rts = [this.main, this.ao, this.ao2, this.coc, this.dofRT, this.rays, ...this.mips];
    this.g.uAspect.value = W / H;
  }
  dispose() { for (const t of this.rts || []) { t.depthTexture?.dispose(); t.dispose(); } this.rts = null; }

  blit(m, rt, clear = true) {
    this.quad.material = m;
    this.r.setRenderTarget(rt);
    const ac = this.r.autoClear; this.r.autoClear = clear;
    this.r.render(this.qs, this.cam);
    this.r.autoClear = ac;
  }

  render(scene, camera, sunDir) {
    const { main, g } = this, q = this.quality;
    this.near.value = camera.near; this.far.value = camera.far;
    this.r.setRenderTarget(main);
    this.r.clear();
    this.r.render(scene, camera);

    g.tC.value = main.texture;
    g.uAOOn.value = q >= 1 ? 1 : 0; g.uDofOn.value = q >= 2 && this.dof > 0 ? 1 : 0;
    if (q >= 1) {
      this.mAO.uniforms.tDepth.value = main.depthTexture;
      this.mAO.uniforms.uPx.value.set(1 / this.W, 1 / this.H);
      this.mAO.uniforms.uProj.value = camera.projectionMatrix.elements[0] * 0.5;
      this.blit(this.mAO, this.ao);
      this.mBlurAO.uniforms.tA.value = this.ao.texture; this.mBlurAO.uniforms.uPx.value.set(1 / this.ao.width, 1 / this.ao.height);
      this.blit(this.mBlurAO, this.ao2);
      g.tAO.value = this.ao2.texture;
    }
    if (q >= 2 && this.dof > 0) {
      const c = this.mCoc.uniforms; c.tDepth.value = main.depthTexture; c.tC.value = main.texture; c.uFocus.value = this.focus; c.uDof.value = this.dof;
      this.blit(this.mCoc, this.coc);
      this.mDof.uniforms.tA.value = this.coc.texture; this.mDof.uniforms.uPx.value.set(1 / this.coc.width, 1 / this.coc.height);
      this.blit(this.mDof, this.dofRT);
      g.tDof.value = this.dofRT.texture;
    }
    // 辉光
    const m = this.mips;
    this.mPre.uniforms.tA.value = main.texture; this.mPre.uniforms.uPx.value.set(1 / this.W, 1 / this.H);
    this.blit(this.mPre, m[0]);
    for (let i = 1; i < m.length; i++) { this.mDown.uniforms.tA.value = m[i - 1].texture; this.mDown.uniforms.uPx.value.set(1 / m[i - 1].width, 1 / m[i - 1].height); this.blit(this.mDown, m[i]); }
    for (let i = m.length - 1; i > 0; i--) { this.mUp.uniforms.tA.value = m[i].texture; this.mUp.uniforms.uPx.value.set(1 / m[i].width, 1 / m[i].height); this.mUp.uniforms.uK.value = 0.85; this.blit(this.mUp, m[i - 1], false); }
    g.tBloom.value = m[0].texture;
    // 体积光
    this.sunNDC.copy(sunDir).multiplyScalar(400).add(camera.position).project(camera);
    const vis = this.sunNDC.z < 1 ? Math.max(0, 1.6 - Math.max(Math.abs(this.sunNDC.x), Math.abs(this.sunNDC.y))) : 0;
    const rr = this.mRays.uniforms; rr.tC.value = main.texture; rr.tDepth.value = main.depthTexture;
    rr.uSun.value.set(this.sunNDC.x * 0.5 + 0.5, this.sunNDC.y * 0.5 + 0.5); rr.uAmt.value = this.rayAmt * Math.min(1, vis); rr.uAspect.value = g.uAspect.value;
    this.blit(this.mRays, this.rays);
    g.tRays.value = this.rays.texture;
    this.blit(this.mFinal, null);
  }
}
