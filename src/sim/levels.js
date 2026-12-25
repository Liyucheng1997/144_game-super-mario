import { LevelBuilder } from './builder.js';

const cache = {};
export function getLevel(i) { return cache[i] || (cache[i] = [meadow, cave, tower, summit][i]()); }

export const CHAPTERS = [
  { name: '风起草海', sub: '第一章', desc: '浮岛、晨光与一头迁徙的风鲸', color: '#7fd6a4' },
  { name: '回声晶洞', sub: '第二章', desc: '水晶随节拍呼吸，黑潮在身后涨起', color: '#5fd0ff' },
  { name: '云顶钟塔', sub: '第三章', desc: '沿着停摆的巨钟盘旋而上', color: '#ffb067' },
  { name: '蚀月之巅', sub: '终章', desc: '夺回被吞下的群星', color: '#c79bff' },
];

// ============================================================ 第一章：风起草海
function meadow() {
  const L = new LevelBuilder({
    id: 0, name: '风起草海', theme: 'meadow', style: 'meadow', bpm: 112, killY: -15, minX: -9, spawn: { x: 0, y: 0.2 },
    path: [[30, 0], [55, 48], [50, -62], [60, 58], [60, 40], [70, -70], [60, 45]],
  });
  L.ground([[-14, 1.2], [-8, 0.2], [0, 0], [8, 0.7], [15, 1.9], [21, 1.4], [27, 1.4]], { bottom: -9 });
  L.hint(-9, 9, '【←】【→】 移动　【空格】 跳跃，按得越久跳得越高');
  L.starLine(6, 1.6, 12, 2.7, 5);
  L.murk(20, 16, 25);
  L.hint(13, 27, '踩在墨团头上，它会把你弹得更高');
  L.starArc(27.5, 31.5, 3.2, 1.6, 5);
  L.ground([[31.5, 1.6], [36, 2.4], [42, 2.2], [47, 3]], { bottom: -7 });
  L.box(36.5, 5.1, 2.6, 3.4);
  L.plat(41, 7.6, 3.4);
  L.starLine(41.5, 8.6, 43.8, 8.6, 3);
  L.box(46, 11.2, 2.6, 0.9, { style: 'ruin' });
  L.core(47.3, 12.4);
  L.murk(43, 40.5, 46, { yHint: 4 });
  L.hint(41, 53, '【Shift】 或 【J】 流星冲刺，可以配合方向键斜冲');
  L.starLine(49, 4.6, 53.5, 4.6, 4);

  L.ground([[55.5, 2.8], [62, 4.2], [68, 3.4], [74, 4.6], [79.5, 5]], { bottom: -8 });
  L.check(57.5);
  L.murk(64, 60, 66); L.murk(69, 66, 72);
  L.starArc(61, 68, 5.4, 1.4, 6);
  L.crystalWall(74.5, 4.6, 4.4);
  L.box(73.2, 9.9, 2.6, 0.9);
  L.hint(70, 77.5, '用冲刺撞碎水晶');
  L.box(78.2, 15.6, 1.3, 7.2);
  L.hint(77.6, 84, '贴着墙往墙上推，再按跳跃：蹬墙跳');
  L.starLine(81.2, 7.5, 81.2, 13, 4);
  L.ground([[83, 13], [88, 13.6], [95, 12.6], [101, 12.4], [105, 12.4]], { bottom: -6 });
  L.ground([[79.5, 5], [81, 5], [83, 5]], { bottom: -8 });
  L.murk(92, 88, 98);
  L.starLine(88, 14.9, 95, 14, 5);
  L.spring(103, 12.4, 26);
  L.plat(107.5, 19.6, 3.6);
  L.starLine(108, 20.6, 110.5, 20.6, 3);
  L.moth(114.2, 20.6, { resp: true }); L.moth(118.2, 21.8, { resp: true });
  L.plat(121.5, 22.6, 3.4);
  L.core(123.2, 24);
  L.mover([[107, 11.6], [116.5, 11.6]], { w: 3.6, speed: 3.6 });
  L.starArc(108, 119, 13, 1.4, 7);

  L.ground([[121.5, 11.4], [128, 12], [135, 10.4], [142, 6.4], [150, 5], [157, 4.6]], { bottom: -9 });
  L.check(124);
  L.urchin(131, 127.5, 135);
  L.hint(124, 134, '带刺的家伙踩不得，用冲刺撞飞它');
  L.starLine(136, 11, 148, 6.6, 9);
  L.murk(145, 142, 149); L.murk(151, 149, 155);
  L.check(154);
  L.hint(151, 160, '风鲸会等你跳上它的背');

  const whale = L.mover([[159.5, 3.4], [175, 5], [192, 8.5], [208, 6], [226, 9], [242, 8]], { w: 11, h: 1.2, speed: 8.2, mode: 'once', trig: true, style: 'whale' });
  whale.isWhale = true;
  L.starArc(176, 188, 8, 3, 8);
  L.moth(186, 11.4); L.moth(199, 10.6, { ay: 1.5 });
  L.crystalWall(212, 7.6, 7, 1.2);
  L.starLine(203, 9.8, 210, 9.4, 5);
  L.moth(219, 11.8, { resp: true });
  L.core(219, 17.2);
  L.starArc(224, 238, 11, 3.2, 9);
  L.moth(232, 13);
  L.hint(166, 180, '站稳了，前面有灰蛾和水晶');

  L.ground([[256, 8], [262, 8.6], [268, 7.8], [276, 9.4], [283, 12], [290, 12.6], [302, 12.6]], { bottom: -10 });
  L.check(258.5);
  L.starArc(262, 272, 9.6, 1.4, 6);
  L.murk(266, 263, 271); L.urchin(273, 270, 278);
  L.starLine(277, 11.4, 285, 13.8, 6);
  L.goal(294);
  L.cam(-14, 14, { yaw: 0.16, dist: 17, h: 2.4 });
  L.cam(20, 40, { yaw: -0.1, dist: 19 });
  L.cam(76, 86, { dist: 21, h: 2.4 });
  L.cam(101, 122, { dist: 23, h: 1.5, yaw: 0.18 });
  L.cam(134, 152, { yaw: -0.3, dist: 20, h: 3.2 });
  L.cam(158, 250, { dist: 26, h: 3, yaw: 0.26 });
  L.cam(284, 310, { dist: 23, h: 4, yaw: -0.16 });
  L.prop('arch', 34, 0, { z: -13, s: 1.5 });
  L.prop('beacon', 297.5, 12.6, { z: -5 });
  L.mood(-20, 'dawn'); L.mood(150, 'noon'); L.mood(262, 'gold');
  return L;
}

// ============================================================ 第二章：回声晶洞
function cave() {
  const L = new LevelBuilder({
    id: 1, name: '回声晶洞', theme: 'cave', style: 'cave', platStyle: 'shell', bpm: 100, killY: -17, minX: -9, spawn: { x: 0, y: 0.2 },
    path: [[24, 0], [60, -46], [50, 60], [60, 44], [60, -66], [60, 40], [60, -30]],
  });
  L.ground([[-14, 0.6], [-6, 0], [6, 0.4], [12, 0], [18.5, 0.2]], { bottom: -12 });
  L.starArc(4, 11, 1.8, 1, 5);
  L.murk(11, 8, 14);
  L.spring(16.6, 0.2, 25);
  L.starLine(17.4, 5, 18.6, 9.4, 4);
  L.ground([[20.5, 8], [26, 8.6], [31, 7.8], [35, 8]], { bottom: -12 });
  L.murk(27, 23, 31); L.murk(32, 28, 34);
  L.crumble(37.4, 8.6); L.crumble(42, 9.6); L.crumble(46.6, 9.0);
  L.hint(33, 44, '水晶桥承不住太久');
  L.starArc(37, 49, 10.8, 1.2, 7);
  L.ground([[51, 8], [56, 8.4], [63.5, 8]], { bottom: -12 });
  L.check(53);
  L.hint(54, 72, '发光的地台随着节拍交替出现，听着鼓点跳');
  L.beat(65.6, 9.2, 3.4, 0); L.beat(71, 10.6, 3.4, 1); L.beat(76.4, 12, 3.4, 0); L.beat(81.6, 13.2, 3.2, 1);
  L.starLine(67.3, 10.8, 67.3, 11.8, 2); L.starLine(72.7, 12.2, 72.7, 13.2, 2); L.starLine(78.1, 13.6, 78.1, 14.6, 2);
  L.dashc(78.2, 17.2); L.core(78.2, 21);
  L.ground([[86.5, 14], [92, 14.6], [99, 14]], { bottom: -20 });
  L.urchin(93, 89, 97);
  L.starLine(101.6, 13, 101.6, 0, 9);
  L.box(104.8, 16, 1.6, 13);
  L.ground([[99, -4], [106, -3.6], [112, -4], [120, -4], [128.5, -4]], { bottom: -20 });
  L.check(103);
  L.spike(111, -4, 3.4);
  L.beat(110.7, -1.2, 3.6, 0);
  L.turret(121.5);
  L.hint(106, 121, '对准飞来的蚀球冲刺，把它弹回去');
  L.box(123.6, 11.2, 1.3, 9.6);
  L.starLine(126.7, -1, 126.7, 9, 6);
  L.ground([[128.5, 9.6], [134, 10.2], [140, 9.6], [146.5, 10]], { bottom: -20 });
  L.check(131);
  L.murk(136, 133, 139); L.murk(141, 138, 145);
  L.beat(149, 10.8, 3.2, 0); L.moth(154.4, 12.4, { ay: 1.2 });
  L.beat(155.8, 11.6, 3.2, 1); L.beat(161.4, 13, 3.2, 0); L.beat(167.2, 12, 3.2, 1);
  L.dashc(165.2, 16); L.core(165.6, 19.6);
  L.starArc(150, 171, 13.4, 2, 9);
  L.ground([[173.5, 10], [180, 10.4], [186, 10], [195, 7], [205, 3.6], [211, 3.6]], { bottom: -18 });
  L.check(177);
  L.tide = { trigger: 186, speed: 7.6, end: 290 };
  L.hint(184, 200, '黑潮来了，快跑！');
  L.starLine(189, 10.2, 205, 5.2, 8);
  L.ground([[215, 3.6], [220, 4], [228, 3.6]], { bottom: -18 });
  L.crystalWall(221.5, 4, 5);
  L.murk(225.5, 223.5, 227);
  L.starArc(211, 215, 5.2, 1, 3);
  L.crumble(230.6, 4.2, 2.8); L.crumble(235.6, 5, 2.8); L.crumble(240.6, 5, 2.8);
  L.starLine(232, 6, 242, 6.8, 5);
  L.ground([[245.5, 4.6], [250, 4.6], [252.4, 4.6]], { bottom: -18 });
  L.spring(250.6, 4.6, 26);
  L.starLine(251.4, 8, 253.4, 13.6, 4);
  L.ground([[255, 12.4], [260, 12.8], [268, 12.2]], { bottom: -18 });
  L.crystalWall(262.5, 12.7, 5);
  L.starLine(269.5, 13.8, 274.5, 13.8, 4);
  L.dashc(272.2, 14.2);
  L.core(272.2, 18.4);
  L.ground([[277.5, 11.6], [286, 12], [292, 11.6], [312, 11.6]], { bottom: -18 });
  L.goal(304);
  L.cam(-14, 12, { yaw: -0.16, dist: 17 });
  L.cam(63, 87, { dist: 21, h: 1.4 });
  L.cam(98, 106, { dist: 20, h: -0.5 });
  L.cam(146, 174, { dist: 22, yaw: 0.2 });
  L.cam(187, 290, { dist: 24, yaw: 0.12, look: -3.4 });
  L.cam(292, 312, { dist: 22, h: 3.4 });
  L.prop('beacon', 307.5, 11.6, { z: -5 });
  L.mood(-20, 'cave'); L.mood(96, 'deep'); L.mood(184, 'tide'); L.mood(290, 'cave');
  return L;
}

// ============================================================ 第三章：云顶钟塔
function tower() {
  const L = new LevelBuilder({
    id: 2, name: '云顶钟塔', theme: 'tower', style: 'tower', platStyle: 'brass', bpm: 124, minX: -7, spawn: { x: 0, y: 0.2 },
    path: [[14, 0], [240, 600], [40, 0]], towerFrom: 14, towerTurn: 600,
  });
  const g = (x0, x1, y, o) => L.ground([[x0, y], [(x0 + x1) / 2, y], [x1, y]], { bottom: y - 3.2, ...o });
  g(-10, 17, 0, { bottom: -10 });
  L.starArc(4, 12, 1.6, 1.2, 6);
  L.turret(13.5);
  L.gear(24, 4.4, 5, 5, 0.55);
  L.starArc(20, 28, 9.8, 1.4, 5);
  g(32, 44, 8);
  L.check(34);
  L.murk(39, 36, 43);
  L.mover([[45.4, 8], [45.4, 16]], { w: 3, speed: 3.2 });
  L.starLine(46.9, 10, 46.9, 17, 4);
  g(50, 64, 16);
  L.pendulum(56, 24.6, 7.2, { spd: 1.9 }); L.pendulum(61, 24.6, 7.2, { spd: 1.9, ph: 1.7 });
  L.hint(48, 62, '看准钟摆的空当');
  L.box(52, 20.6, 2.4, 0.6, { style: 'brass' }); L.box(47.4, 23, 2, 0.6, { style: 'brass' });
  L.core(48.4, 24.4);
  L.check(66.8);
  g(65.6, 69, 17);
  L.crumble(71, 18.2); L.crumble(75.2, 19.8); L.crumble(79.4, 21.4);
  L.starLine(72.2, 20, 80.6, 23.2, 5);
  L.moth(77.8, 23.4, { ax: 1.4 });
  g(83.6, 95, 22);
  L.urchin(89, 86, 93);
  L.check(85.2);
  L.prop('fan', 98.6, 20.6, { w: 4 });
  L.updraft(96.6, 19.5, 4, 15.5);
  L.hint(91, 97, '上升气流会托起你');
  L.starLine(98.6, 24, 98.6, 35, 6);
  g(102, 114, 34);
  L.check(103.8);
  L.turret(111.6);
  L.box(105.6, 38.6, 2.2, 0.6, { style: 'brass' });
  L.gear(123, 40, 7, 6, -0.45, 2.8);
  L.core(123, 40);
  L.starArc(117, 129, 48.2, 1.2, 6);
  g(132.6, 144, 45);
  L.check(134.4);
  L.urchin(139, 136.4, 142.6);
  L.mover([[145.6, 45], [150.6, 47.4]], { w: 2.8, speed: 2.8 });
  L.pendulum(153.6, 57, 7.6, { spd: 1.7 });
  L.mover([[156.6, 48.6], [161.6, 51]], { w: 2.8, speed: 2.8, offset: 1 });
  L.starLine(147, 48, 162, 53.4, 7);
  g(166, 176, 52);
  L.check(167.8);
  L.murk(172, 169.4, 174.6);
  L.box(174.8, 63, 1.2, 8.2, { style: 'brass' });
  g(179.4, 190, 60.4, { bottom: 48 });
  g(176, 179.4, 52, { bottom: 48 });
  L.starLine(177.7, 54.5, 177.7, 61, 5);
  L.turret(187.6);
  L.moth(193.2, 62.4, { resp: true, ay: 0.4 }); L.moth(197.2, 64, { resp: true, ay: 0.4 }); L.moth(201.2, 65.6, { resp: true, ay: 0.4 });
  L.dashc(195.4, 66.6);
  L.starLine(193.2, 64.4, 201.2, 67.6, 5);
  L.core(197.4, 70.6);
  L.mover([[191.6, 59.6], [201.8, 63.4]], { w: 3, speed: 3 });
  g(205, 226, 65.6);
  L.check(207);
  L.goal(218);
  L.killY = (x) => (x < 30 ? -12 : Math.max(-12, towerFloor(x) - 13));
  L.cam(-10, 12, { dist: 18, yaw: 0.2, h: 3 });
  L.cam(18, 31, { dist: 23 });
  L.cam(44, 50, { dist: 22 });
  L.cam(96, 102, { dist: 23 });
  L.cam(115, 132, { dist: 27, h: 0 });
  L.cam(144, 166, { dist: 23 });
  L.cam(190, 205, { dist: 23 });
  L.cam(206, 230, { dist: 24, h: 3, yaw: -0.1 });
  L.prop('beacon', 221.5, 65.6, { z: -4 });
  L.mood(-20, 'sunset'); L.mood(84, 'dusk'); L.mood(150, 'night');
  return L;
}
const FLOOR = [[30, 8], [50, 16], [84, 22], [100, 20], [104, 34], [133, 45], [166, 52], [190, 60], [205, 65]];
function towerFloor(x) { let y = 0; for (const [fx, fy] of FLOOR) if (x >= fx) y = fy; return y; }

// ============================================================ 终章：蚀月之巅
function summit() {
  const L = new LevelBuilder({
    id: 3, name: '蚀月之巅', theme: 'summit', style: 'tower', platStyle: 'brass', bpm: 140, killY: -14, minX: 1, maxX: 43, spawn: { x: 8, y: 0.2 },
    path: [[44, 60]], boss: true,
  });
  L.ground([[-2, 0], [22, 0], [46, 0]], { bottom: -5 });
  L.plat(7, 3.9, 4.4); L.plat(32.6, 3.9, 4.4); L.plat(19.6, 5.4, 4.8);
  L.starLine(8, 5.2, 10.4, 5.2, 3); L.starLine(33.6, 5.2, 36, 5.2, 3);
  L.hint(-2, 60, '冲刺撞向蚀球，把它弹回给蚀月枭；打晕后踩它头顶的星核');
  L.cam(-10, 60, { dist: 25, h: 2.6, arena: true });
  L.mood(-20, 'eclipse');
  return L;
}
