// 主角「星帽工匠」：全程序建模 + 程序动画 + 布料围巾
import * as THREE from 'three';
import { mat, halo, U } from './materials.js';
import { at, ball, cyl, cone, torus, lathe, rbox, sculpt, tint, merge, mesh, starGeo } from './kit.js';

const COL = { cap: '#1f7f96', capDk: '#14566b', brass: '#d9a441', skin: '#ffc295', hair: '#3b2f5c', coat: '#f2a92e', coatDk: '#c9721f', pant: '#3a3f63', boot: '#4f7a45', sole: '#3b2a24', strap: '#6b3f2a', cream: '#fff0d2', glove: '#2a8a92' };
const lerp = (a, b, t) => a + (b - a) * t;

export class Hero {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.squash = new THREE.Group(); this.root.add(this.squash);
    this.body = new THREE.Group(); this.squash.add(this.body);
    const vc = mat({ vertexColors: true, roughness: 0.72, rim: 0.7, key: 'hero', glow: 'outgoingLight+=diffuseColor.rgb*.1;' });
    const skin = mat({ color: COL.skin, roughness: 0.55, rim: 0.5, back: 0.05 });
    const brass = mat({ color: COL.brass, roughness: 0.28, metalness: 0.85, rim: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: '#17131f', roughness: 0.18 });
    this.lampMat = new THREE.MeshStandardMaterial({ color: '#ffdf9a', emissive: '#ffb347', emissiveIntensity: 3.2, roughness: 0.3 });
    this.mats = [vc, skin, brass];

    // 躯干：连帽短衣
    const torso = (this.torso = new THREE.Group()); torso.position.y = 0.5; this.body.add(torso);
    const coat = tint(sculpt(lathe([[0, -0.09], [0.2, -0.1], [0.275, -0.075], [0.262, 0.02], [0.232, 0.15], [0.19, 0.29], [0.115, 0.36], [0, 0.375]], 32), (v) => { v.z *= 0.92; if (v.y < 0) v.x *= 1.03; }), (v) => (v.y < -0.045 ? COL.cream : v.y > 0.26 ? '#f8c354' : COL.coat));
    const parts = [coat];
    parts.push(tint(at(torus(0.165, 0.07, 14, 30), -0.01, 0.32, 0, Math.PI / 2 + 0.05, 0.14, 0, 1, 1, 0.95), '#e2433a')); parts.push(tint(at(ball(0.07, 12, 10), -0.17, 0.31, 0.03), '#c9322e'));
    parts.push(tint(at(ball(0.17, 20, 14), -0.17, 0.26, 0, 0, 0, 0.3, 0.72, 0.95, 1), COL.coatDk));
    parts.push(tint(at(torus(0.262, 0.03, 8, 32), 0, 0.02, 0, Math.PI / 2, 0, 0, 1, 0.93, 1), COL.strap));
    parts.push(tint(at(rbox(0.1, 0.12, 0.13, 0.03), 0.09, -0.01, 0.235, 0, 0.3, 0), COL.strap));
    for (const y of [0.09, 0.17, 0.25]) parts.push(tint(at(ball(0.021, 10, 8), 0.243 - (y - 0.09) * 0.27, y, 0), COL.brass));
    torso.add(mesh(merge(parts), vc));
    torso.add(mesh(at(rbox(0.05, 0.075, 0.085, 0.02), 0.262, 0.02, 0), brass));

    // 背上的星灯
    const pack = (this.pack = new THREE.Group()); pack.position.set(-0.31, 0.12, 0); torso.add(pack);
    pack.add(mesh(merge([tint(at(rbox(0.13, 0.26, 0.3, 0.05), 0.045, -0.01, 0), COL.strap), tint(at(cyl(0.03, 0.03, 0.34, 10), 0.03, -0.15, 0, Math.PI / 2, 0, 0), COL.cream)]), vc));
    pack.add(mesh(merge([at(cyl(0.115, 0.125, 0.035, 18), -0.09, -0.13, 0), at(cyl(0.06, 0.12, 0.06, 18), -0.09, 0.14, 0), at(torus(0.05, 0.012, 8, 20), -0.09, 0.2, 0), ...[0, 1, 2, 3].map((i) => at(cyl(0.01, 0.01, 0.25, 6), -0.09 + Math.cos(i * 1.57 + 0.78) * 0.105, 0, Math.sin(i * 1.57 + 0.78) * 0.105))]), brass));
    const star = (this.lampStar = mesh(at(starGeo(0.085, 0.06), 0, 0, 0), this.lampMat, false)); star.position.set(-0.09, 0, 0); pack.add(star);
    pack.add(mesh(at(cyl(0.1, 0.1, 0.23, 18, true), -0.09, 0, 0), new THREE.MeshStandardMaterial({ color: '#fff3d0', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }), false));
    this.lampHalo = halo('#ffb347', 1.0, 0.4); this.lampHalo.position.set(-0.12, 0, 0); pack.add(this.lampHalo);
    this.light = new THREE.PointLight('#ffb35a', 7, 9, 1.7); scene.add(this.light); // 灯不挂在身上：受伤闪烁时若光源消失，会触发全场着色器重编译

    // 头
    const neck = (this.neck = new THREE.Group()); neck.position.set(0.01, 0.35, 0); torso.add(neck);
    const head = (this.head = new THREE.Group()); head.position.y = 0.245; neck.add(head);
    const hg = sculpt(ball(0.29, 40, 30), (v) => { const y = v.y / 0.29; if (y < 0) { v.x *= 1 + y * 0.1; v.z *= 1 + y * 0.06; } v.y *= 0.93; if (v.x > 0 && y < 0.1 && y > -0.75) { v.z *= 1.05; v.x *= 1.02; } });
    head.add(mesh(hg, skin));
    head.add(mesh(merge([at(ball(0.026, 14, 10), 0.292, -0.05, 0, 0, 0, 0, 1, 0.85, 1.05), at(ball(0.05, 14, 12), -0.05, -0.04, 0.28, 0, 0, 0, 0.8, 1.15, 0.5), at(ball(0.05, 14, 12), -0.05, -0.04, -0.28, 0, 0, 0, 0.8, 1.15, 0.5)]), skin));
    this.eyes = [];
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }), glint = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5) });
    const iris = new THREE.MeshStandardMaterial({ color: '#2f6f86', roughness: 0.15 });
    for (const s of [1, -1]) {
      const e = new THREE.Group(); const a = s * 0.44;
      e.position.set(Math.cos(a) * 0.268, 0.012, Math.sin(a) * 0.268 + s * 0.004); e.rotation.y = -a;
      const w = mesh(ball(0.076, 20, 16), white, false); w.scale.set(0.36, 1.18, 0.86); e.add(w);
      const pup = new THREE.Group(); pup.position.set(0.013, -0.004, -s * 0.008);
      const ir = mesh(ball(0.056, 18, 14), iris, false); ir.scale.set(0.42, 1.2, 0.86); pup.add(ir);
      const p = mesh(ball(0.041, 16, 12), dark, false); p.scale.set(0.42, 1.2, 0.86); p.position.x = 0.012; pup.add(p);
      const g1 = mesh(ball(0.0165, 10, 8), glint, false); g1.position.set(0.028, 0.028, 0.016); pup.add(g1);
      const g2 = mesh(ball(0.008, 8, 6), glint, false); g2.position.set(0.028, -0.024, -0.014); pup.add(g2);
      e.add(pup); e.userData.pup = pup; head.add(e); this.eyes.push(e);
      const brow = mesh(at(rbox(0.02, 0.022, 0.1, 0.01), 0, 0, 0), new THREE.MeshStandardMaterial({ color: COL.hair, roughness: 0.9 }), false);
      brow.position.set(Math.cos(a) * 0.284, 0.118, Math.sin(a) * 0.284); brow.rotation.y = -a; head.add(brow); (this.brows ||= []).push(brow);
      const blush = mesh(new THREE.CircleGeometry(0.042, 16), new THREE.MeshBasicMaterial({ color: '#ff8f78', transparent: true, opacity: 0.35, depthWrite: false }), false);
      const ba = s * 0.68; blush.position.set(Math.cos(ba) * 0.294, -0.082, Math.sin(ba) * 0.3); blush.rotation.y = Math.PI / 2 - ba; head.add(blush);
    }
    this.mouth = mesh(at(torus(0.038, 0.0085, 8, 16, Math.PI), 0, 0, 0, 0, Math.PI / 2, 0), new THREE.MeshStandardMaterial({ color: '#8a3a34', roughness: 0.6 }), false);
    this.mouth.position.set(0.281, -0.105, 0); this.mouth.rotation.x = Math.PI; head.add(this.mouth);
    this.mouthO = mesh(ball(0.036, 14, 10), new THREE.MeshStandardMaterial({ color: '#7a2a2a', roughness: 0.6 }), false); this.mouthO.position.set(0.27, -0.118, 0); this.mouthO.scale.set(0.4, 1, 1); this.mouthO.visible = false; head.add(this.mouthO);
    // 头发
    const hair = [at(sculpt(ball(0.302, 28, 20), (v) => { if (v.x > 0.02) v.x = 0.02 + (v.x - 0.02) * 0.25; if (v.y < -0.16) v.y = -0.16; }), -0.025, 0.02, 0)];
    const spike = (x, y, z, rx, ry, rz, l = 0.17, r = 0.062) => { const g = cone(r, l, 8); sculpt(g, (v) => { const t = v.y / l + 0.5; v.x += t * t * 0.045; }); hair.push(at(g, x, y, z, rx, ry, rz)); };
    for (let i = 0; i < 7; i++) { const a = 2.0 + (i / 6) * 2.28; spike(Math.cos(a) * 0.27, -0.1 - (i % 2) * 0.03, Math.sin(a) * 0.27, Math.sin(a) * 2.2, 0, -Math.cos(a) * 2.2 + 0.1, 0.19); }
    for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.092; spike(0.262 - z * z * 1.9, 0.1 - Math.abs(z) * 0.12, z, z * 1.9, 0, -2.86 - (i % 2) * 0.16, 0.17, 0.06); }
    for (const s of [1, -1]) { spike(0.12, 0.0, s * 0.262, s * 2.95, 0, 0.12, 0.22, 0.058); spike(0.04, -0.02, s * 0.282, s * 2.85, 0, -0.05, 0.2, 0.055); }
    head.add(mesh(merge(hair), mat({ color: COL.hair, roughness: 0.5, rim: 0.7 })));
    // 星帽
    const cap = (this.cap = new THREE.Group()); cap.position.set(-0.02, 0.135, 0); cap.rotation.z = 0.1; head.add(cap);
    const crown = sculpt(ball(0.345, 40, 24), (v) => {
      const a = Math.atan2(v.z, v.x), rr = Math.hypot(v.x, v.z);
      if (v.y < 0) { v.y *= 0.22; const k = 1 - Math.min(1, -v.y / 0.07) * 0.14; v.x *= k; v.z *= k; } else v.y *= 0.66;
      const pan = 1 + Math.abs(Math.sin(a * 4)) * 0.035 * (rr / 0.345); v.x *= pan; v.z *= pan; v.x -= v.y * 0.32; v.y += -v.x * 0.12;
    });
    const capG = [tint(crown, (v) => (v.y < 0.0 ? COL.capDk : v.y > 0.14 ? '#2f9ab0' : COL.cap)), tint(at(torus(0.3, 0.034, 10, 36), 0, -0.012, 0, Math.PI / 2), COL.capDk), tint(at(ball(0.035, 12, 8), -0.07, 0.245, 0), COL.brass)];
    const brim = sculpt(at(cyl(0.21, 0.215, 0.03, 30), 0.185, -0.035, 0, 0, 0, -0.16, 1, 1, 1.12), (v) => { v.y -= v.z * v.z * 0.55; });
    capG.push(tint(brim, COL.capDk));
    cap.add(mesh(merge(capG), vc));
    const badge = mesh(starGeo(0.072, 0.045), new THREE.MeshStandardMaterial({ color: '#ffd35a', emissive: '#ffae2a', emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3 })); badge.position.set(0.292, 0.115, 0); badge.rotation.set(0, Math.PI / 2, 0); cap.add(badge);
    for (const s of [1, -1]) {
      const g = new THREE.Group(); g.position.set(0.225, 0.035, s * 0.18); g.rotation.y = -s * 0.68; g.rotation.z = 0.16; cap.add(g);
      g.add(mesh(at(torus(0.062, 0.02, 10, 24), 0.05, 0, 0, 0, Math.PI / 2, 0), brass)); g.add(mesh(at(cyl(0.062, 0.07, 0.06, 20, true), 0.02, 0, 0, 0, 0, Math.PI / 2), brass));
      g.add(mesh(at(ball(0.057, 18, 12), 0.035, 0, 0, 0, 0, 0, 0.45, 1, 1), new THREE.MeshPhysicalMaterial({ color: '#7fd8e8', roughness: 0.05, metalness: 0.1, clearcoat: 1, emissive: '#1a6f86', emissiveIntensity: 0.3 })));
    }

    // 四肢
    const limb = (r0, r1, l, c) => tint(at(sculpt(new THREE.CapsuleGeometry(1, l / ((r0 + r1) / 2), 6, 16), (v) => { }), 0, 0, 0, 0, 0, 0, (r0 + r1) / 2), c);
    this.arms = [1, -1].map((s) => {
      const sh = new THREE.Group(); sh.position.set(0, 0.255, s * 0.2); torso.add(sh);
      sh.add(mesh(at(limb(0.075, 0.07, 0.12, COL.coat), 0, -0.085, 0), vc));
      const el = new THREE.Group(); el.position.y = -0.175; sh.add(el);
      el.add(mesh(merge([at(limb(0.066, 0.06, 0.07, COL.coat), 0, -0.05, 0), tint(at(torus(0.062, 0.026, 8, 18), 0, -0.11, 0, Math.PI / 2), COL.cream)]), vc));
      const hand = merge([tint(at(ball(0.078, 18, 14), 0, -0.175, 0, 0, 0, 0, 1, 1.05, 0.86), COL.glove), tint(at(ball(0.033, 10, 8), 0.055, -0.16, -s * 0.03, 0, 0, 0, 1.3, 1, 1), COL.skin), ...[-1, 0, 1].map((i) => tint(at(ball(0.028, 10, 8), 0.028, -0.235, i * 0.036, 0, 0, 0, 1, 1.25, 1), COL.skin))]);
      el.add(mesh(hand, vc));
      return { sh, el, s };
    });
    this.legs = [1, -1].map((s) => {
      const hip = new THREE.Group(); hip.position.set(0, 0.475, s * 0.105); this.body.add(hip);
      hip.add(mesh(at(limb(0.105, 0.09, 0.09, COL.pant), 0, -0.08, 0), vc));
      const kn = new THREE.Group(); kn.position.y = -0.19; hip.add(kn);
      kn.add(mesh(at(limb(0.085, 0.08, 0.07, COL.pant), 0, -0.05, 0), vc));
      const ft = new THREE.Group(); ft.position.y = -0.165; kn.add(ft);
      const boot = [tint(at(cyl(0.098, 0.09, 0.13, 20), 0, 0.02, 0), COL.boot), tint(at(torus(0.095, 0.026, 8, 20), 0, 0.085, 0, Math.PI / 2), '#6b9a5c'), tint(at(sculpt(ball(0.125, 22, 16), (v) => { if (v.y < -0.03) v.y = -0.03; v.x *= 1.28; v.y *= 0.92; }), 0.045, -0.055, 0), COL.boot), tint(at(sculpt(cyl(0.128, 0.132, 0.045, 24), (v) => { v.x *= 1.28; }), 0.045, -0.098, 0), COL.sole)];
      ft.add(mesh(merge(boot), vc));
      return { hip, kn, ft, s };
    });

    this.pose = { lean: 0, y: 0, tw: 0, th0: 0, th1: 0, kn0: 0, kn1: 0, ft0: 0, ft1: 0, sh0: 0, sh1: 0, el0: 0.3, el1: 0.3, ab0: 0.15, ab1: 0.15, hz: 0, hy: 0, roll: 0 };
    this.yaw = 0; this.sy = 1; this.sv = 0; this.blink = 2; this.t = 0; this.land = 0; this.warm = 1;
    this.scarf = new Scarf(scene);
    scene.add(this.root);
  }

  /** 弹性压缩：k>0 拉长 k<0 压扁 */
  punch(k) { this.sv += k * 14; }

  update(dt, p, hx, o = {}) {
    this.t += dt;
    const t = this.t, q = this.pose, P = {};
    const sp = Math.abs(p.vx), air = !p.ground && !o.forceGround;
    let k = 20, face = 0.66;
    P.lean = 0; P.y = 0; P.tw = 0; P.roll = 0; P.hz = 0; P.hy = 0; P.ft0 = P.ft1 = 0; P.ab0 = P.ab1 = 0.16;
    let mouth = 'smile', eyeSq = 1;
    if (o.win) {
      const h = Math.sin(t * 7); P.th0 = 0.25; P.th1 = -0.2; P.kn0 = -0.35; P.kn1 = -0.2; P.sh0 = 2.7 + h * 0.12; P.sh1 = 2.5 - h * 0.12; P.el0 = P.el1 = 0.15; P.ab0 = P.ab1 = 0.85; P.y = Math.max(0, h) * 0.13; P.hz = 0.12; face = 1.15; mouth = 'open';
    } else if (o.sit) {
      P.th0 = 1.45; P.th1 = 1.38; P.kn0 = -1.25 + Math.sin(t * 1.6) * 0.22; P.kn1 = -1.2 - Math.sin(t * 1.6) * 0.22; P.sh0 = -0.5; P.sh1 = -0.45; P.el0 = P.el1 = 0.12; P.ab0 = P.ab1 = 0.3; P.lean = 0.12; P.hz = 0.16 + Math.sin(t * 0.7) * 0.05; P.hy = Math.sin(t * 0.33) * 0.35; face = 0.55; P.y = -0.3;
    } else if (p.dead > 0) {
      P.th0 = 0.8; P.th1 = -0.6; P.kn0 = P.kn1 = -0.7; P.sh0 = 2.6; P.sh1 = 2.2; P.el0 = P.el1 = 0.4; P.ab0 = P.ab1 = 0.7; P.roll = t * 9; mouth = 'open'; eyeSq = 0.4;
    } else if (p.dash > 0) {
      k = 46; P.lean = -1.12; P.th0 = -0.35; P.th1 = -0.1; P.kn0 = -0.3; P.kn1 = -0.75; P.sh0 = 2.75; P.sh1 = -0.7; P.el0 = 0.1; P.el1 = 0.3; P.hz = 0.75; eyeSq = 0.75; P.y = 0.08;
      if (p.ddy) P.lean += p.ddy * 0.85;
    } else if (p.slam > 0) {
      k = 34; if (p.slam < 0.12) { P.lean = -0.6; P.th0 = 1.9; P.th1 = 1.8; P.kn0 = P.kn1 = -2.1; P.sh0 = P.sh1 = 1; P.el0 = P.el1 = 1.4; P.roll = -(p.slam / 0.12) * 6.28; } else { P.th0 = 0.12; P.th1 = -0.05; P.kn0 = -0.1; P.kn1 = -0.1; P.sh0 = 2.9; P.sh1 = 2.9; P.el0 = P.el1 = 0.15; P.hz = -0.35; }
      mouth = 'open';
    } else if (p.slide) {
      P.lean = 0.12; P.th0 = 1.0; P.th1 = 0.35; P.kn0 = -1.5; P.kn1 = -0.7; P.sh0 = 2.0; P.sh1 = 1.2; P.el0 = 0.4; P.el1 = 0.5; P.hy = 0.5; face = 0.25;
    } else if (air) {
      const up = Math.max(-1, Math.min(1, p.vy / 12));
      if (up > 0.05) { P.lean = -0.12; P.th0 = 1.25 * up + 0.2; P.kn0 = -1.45 * up - 0.3; P.th1 = -0.35; P.kn1 = -0.45; P.sh0 = 2.75 * up - 0.2; P.sh1 = -0.8; P.el0 = 0.1; P.el1 = 0.7; P.ab0 = 0.35; P.ab1 = 0.4; P.hz = 0.16; mouth = 'open'; }
      else { const f = -up, w = Math.sin(t * 17) * 0.16 * f; P.lean = -0.04; P.th0 = 0.6; P.kn0 = -0.8; P.th1 = -0.25; P.kn1 = -0.5; P.sh0 = 0.3 + w; P.sh1 = 0.2 - w; P.el0 = P.el1 = 0.25; P.ab0 = P.ab1 = 0.9 + f * 0.9 + w; P.hz = -0.18; }
    } else if (sp > 0.8) {
      const r = Math.min(1, sp / 9.4), ph = p.runT * (2.45 - r * 0.35), s = Math.sin(ph), c = Math.cos(ph);
      k = 60; const A = 0.45 + r * 0.72;
      P.th0 = s * A + 0.14; P.th1 = -s * A + 0.14; P.kn0 = -(0.18 + Math.max(0, c + 0.25) * 1.35 * (0.4 + r * 0.6)); P.kn1 = -(0.18 + Math.max(0, -c + 0.25) * 1.35 * (0.4 + r * 0.6));
      P.ft0 = s * 0.35; P.ft1 = -s * 0.35;
      P.sh0 = -s * A * 0.85 - 0.3; P.sh1 = s * A * 0.85 - 0.3; P.el0 = 1.0 + s * -0.25; P.el1 = 1.0 + s * 0.25; P.ab0 = P.ab1 = 0.34;
      P.lean = -0.1 - r * 0.2; P.y = Math.abs(c) * 0.085 * r - 0.01; P.tw = s * 0.24; P.hz = 0.1 + r * 0.1; P.hy = -s * 0.12;
      if (Math.sign(p.vx) !== p.face && sp > 3) { P.lean = 0.42; P.th0 = 0.9; P.th1 = 0.35; P.kn0 = -0.3; P.kn1 = -0.6; P.sh0 = P.sh1 = 0.9; k = 24; }
    } else {
      const b = Math.sin(t * 2.3); P.th0 = 0.1; P.th1 = -0.1; P.kn0 = P.kn1 = -0.04; P.ft0 = -0.06; P.ft1 = 0.14; P.sh0 = 0.05 + b * 0.05; P.sh1 = -0.02 + b * 0.05; P.el0 = P.el1 = 0.32; P.y = b * 0.008 - 0.004; k = 14; face = 0.62;
      if (p.idle > 2.5) { const w = Math.sin((p.idle - 2.5) * 0.9); P.hy = w * 0.6; P.hz = Math.max(0, -w) * 0.15; if (p.idle % 9 > 6.4) { P.sh1 = 2.4; P.el1 = 1.2 + Math.sin(t * 9) * 0.25; } }
    }
    if (p.land > 0 && !air) { P.y -= p.land * 0.55; P.kn0 -= p.land * 3; P.kn1 -= p.land * 3; P.th0 += p.land * 1.6; P.th1 += p.land * 1.6; }
    const a = 1 - Math.exp(-dt * k);
    for (const n in P) q[n] = n === 'roll' ? P[n] : lerp(q[n], P[n], a);
    this.body.position.y = q.y + (p.slam > 0 && p.slam < 0.12 ? 0 : 0);
    this.torso.rotation.set(0, q.tw, q.lean); this.torso.position.y = 0.5;
    const hipSh = -q.lean * 0.0;
    this.squash.rotation.z = 0;
    if (q.roll) { this.squash.position.y = 0.7; this.body.position.y -= 0.7; this.squash.rotation.z = q.roll; } else this.squash.position.y = 0;
    this.legs.forEach((l, i) => { l.hip.rotation.z = q['th' + i] + hipSh + q.lean * (p.dash > 0 ? 1 : 0.15); l.kn.rotation.z = q['kn' + i]; l.ft.rotation.z = q['ft' + i]; });
    this.arms.forEach((m, i) => { m.sh.rotation.set(-m.s * q['ab' + i] * Math.max(-1, Math.min(1, Math.cos(q['sh' + i]) * 3)), 0, q['sh' + i]); m.el.rotation.z = q['el' + i]; });
    this.neck.rotation.set(0, -q.tw * 0.8 + q.hy, q.hz - q.lean * 0.55);
    this.pack.rotation.z = Math.sin(t * 9) * 0.05 * Math.min(1, sp / 9) - p.vy * 0.006;
    this.cap.position.y = 0.135 + Math.max(0, -p.vy) * 0.0016;
    // 脸
    this.blink -= dt; if (this.blink < 0) this.blink = 1.8 + Math.random() * 3.2;
    const bl = this.blink < 0.13 ? 0.08 : eyeSq;
    for (const e of this.eyes) { e.scale.y = lerp(e.scale.y, bl, 1 - Math.exp(-dt * 40)); e.userData.pup.position.z = Math.sin(t * 0.6) * 0.006; }
    this.mouthO.visible = mouth === 'open'; this.mouth.visible = !this.mouthO.visible;
    // 朝向：转身时经过镜头一侧
    const ty = p.face > 0 ? -face : -Math.PI + face;
    this.yaw = lerp(this.yaw, ty, 1 - Math.exp(-dt * (p.dash > 0 ? 40 : 17)));
    this.root.rotation.y = hx + this.yaw;
    // 弹簧挤压
    this.sv += (1 - this.sy) * 520 * dt; this.sv *= Math.exp(-dt * 15); this.sy += this.sv * dt; this.sy = Math.max(0.55, Math.min(1.5, this.sy));
    let st = this.sy; if (air && p.dash <= 0) st += Math.min(0.14, Math.abs(p.vy) * 0.005); if (p.slam > 0.12) st = 1.25;
    this.squash.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
    if (p.ground && Math.abs(p.slope) > 0.02 && sp < 1) this.root.rotation.z = 0;
    // 灯与围巾颜色 = 冲刺是否可用
    this.warm = lerp(this.warm, p.dashOk ? 1 : 0, 1 - Math.exp(-dt * 16));
    const w = this.warm;
    LC.setRGB(lerp(0.35, 1, w), lerp(0.75, 0.62, w), lerp(1.3, 0.22, w));
    this.lampMat.emissive.copy(LC); this.lampHalo.material.color.copy(LC); this.light.color.copy(LC);
    this.light.intensity = (o.dark ? 34 : 4) * (0.92 + Math.sin(t * 13) * 0.04); this.light.distance = o.dark ? 17 : 8;
    this.lampStar.rotation.y = t * 1.6;
    this.root.visible = !(p.inv > 0 && !p.dead && Math.floor(t * 22) % 2 === 0 && !o.win);
    this.root.updateMatrixWorld(true);
    const lx = -0.4 * p.face; this.light.position.set(this.root.position.x + Math.cos(hx) * lx + Math.sin(hx) * 3.4, this.root.position.y + 2, this.root.position.z - Math.sin(hx) * lx + Math.cos(hx) * 3.4);
    this.neck.getWorldPosition(NV); BK.set(-0.13, 0.02, 0).applyQuaternion(this.torso.getWorldQuaternion(QQ)); NV.add(BK);
    this.scarf.update(dt, NV, hx, p, w, t);
    this.scarf.mesh.visible = this.root.visible;
  }
}
const LC = new THREE.Color(), NV = new THREE.Vector3(), BK = new THREE.Vector3(), QQ = new THREE.Quaternion();

/** Verlet 围巾：两条飘带 */
class Scarf {
  constructor(scene) {
    this.n = 15; this.strips = [0, 1].map((i) => ({ len: i ? 0.088 : 0.115, pts: Array.from({ length: this.n }, () => ({ p: new THREE.Vector3(), o: new THREE.Vector3() })), w: i ? 0.05 : 0.066, z: i ? -0.05 : 0.03, ph: i * 1.7 }));
    const V = this.n * 2 * 2, g = (this.g = new THREE.BufferGeometry());
    this.pos = new Float32Array(V * 3); this.u = new Float32Array(V);
    const idx = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i < this.n; i++) { const b = (s * this.n + i) * 2; this.u[b] = this.u[b + 1] = i / (this.n - 1); if (i < this.n - 1) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(this.u, 1)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3)); g.setIndex(idx);
    this.uc = { value: new THREE.Color() };
    this.m = mat({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.75, rim: 0.5, back: 0.35, vertPars: 'attribute float aU; varying float vU;', vert: 'vU=aU;', fragPars: 'varying float vU; uniform vec3 uScarf;', frag: 'diffuseColor.rgb=mix(uScarf,uScarf*vec3(1.1,.62,.5),vU); { float st=step(.82,vU)*step(fract((vU-.82)*22.),.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.6),st); }', glow: 'outgoingLight+=uScarf*(.12+.85*pow(vU,3.));', uniforms: { uScarf: this.uc }, key: 'scarf' });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.castShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.init = false;
  }
  update(dt, a, h, p, warm, t) {
    this.uc.value.setRGB(lerp(0.13, 0.93, warm), lerp(0.42, 0.2, warm), lerp(0.95, 0.13, warm));
    if (this.init && a.distanceToSquared(this.strips[0].pts[0].p) > 9) this.init = false;
    const tx = Math.cos(h), tz = -Math.sin(h), nx = Math.sin(h), nz = Math.cos(h), d = Math.min(dt, 1 / 30);
    this.strips.forEach((s, si) => {
      if (!this.init) s.pts.forEach((q, i) => { q.p.copy(a); q.p.x -= tx * i * s.len * p.face; q.p.z -= tz * i * s.len * p.face; q.o.copy(q.p); });
      const steps = 2, hh = d / steps;
      for (let k = 0; k < steps; k++) {
        s.pts.forEach((q, i) => {
          if (!i) return;
          const u = i / this.n, vx = (q.p.x - q.o.x) * 0.95, vy = (q.p.y - q.o.y) * 0.95, vz = (q.p.z - q.o.z) * 0.95;
          q.o.copy(q.p);
          const w = Math.sin(t * 6.3 + i * 0.75 + s.ph), wind = -p.face * (11 + Math.abs(p.vx) * 1.6) * (0.7 + u);
          q.p.x += vx + (tx * wind + nx * w * 5 * u) * hh * hh; q.p.y += vy + (-4.5 + w * 12 * u + (p.ground ? 1.5 : 0)) * hh * hh; q.p.z += vz + (tz * wind + nz * w * 5 * u) * hh * hh;
        });
        for (let it = 0; it < 6; it++) {
          s.pts[0].p.copy(a); s.pts[0].p.x += nx * s.z; s.pts[0].p.z += nz * s.z;
          for (let i = 1; i < this.n; i++) { const A = s.pts[i - 1].p, B = s.pts[i].p; DV.subVectors(B, A); const l = DV.length() || 1e-4, f = (l - s.len) / l; if (i === 1) B.addScaledVector(DV, -f); else { A.addScaledVector(DV, f * 0.5); B.addScaledVector(DV, -f * 0.5); } }
        }
      }
      for (let i = 0; i < this.n; i++) {
        const q = s.pts[i].p, b = (si * this.n + i) * 6, u = i / (this.n - 1), w = s.w * (0.7 + u * 0.8) , tw = Math.sin(t * 3.1 + i * 0.5 + s.ph) * 0.5;
        const ux = nx * Math.sin(tw), uy = Math.cos(tw), uz = nz * Math.sin(tw);
        this.pos[b] = q.x + ux * w; this.pos[b + 1] = q.y + uy * w; this.pos[b + 2] = q.z + uz * w; this.pos[b + 3] = q.x - ux * w; this.pos[b + 4] = q.y - uy * w; this.pos[b + 5] = q.z - uz * w;
      }
    });
    this.init = true;
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}
const DV = new THREE.Vector3();
