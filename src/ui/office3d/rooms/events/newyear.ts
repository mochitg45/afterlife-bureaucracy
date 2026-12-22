import * as THREE from 'three';
import { C, T, type Kit } from '../../kit';
import type { Part } from '../../recipe';
import { head, TAU } from '../common';
import { backdrop, stage } from './stage';

/** New Year: a roof terrace at a minute to midnight. The approved are fired off with the rockets. */
const CX = 9.6, CY = 3.4;
export default stage({
  id: 'event-newyear', base: 'centre',
  crew: {
    'ny-time': ['a', { puff: [1.6, 1.3, 2.6], say: 'b_star', every: 5, jolt: 'clock', for: 2 }],
    'ny-baby': ['judge', { say: 'b_drop', every: 5 }],
    'ny-party': ['b', { say: 'b_star', every: 3, jolt: 'confetti', for: 1.2 }],
    'ny-firework': ['c', { say: 'b_flame', every: 4, jolt: 'fuse', for: 1.4, puff: [8.4, 1.3, 2.6] }],
    'ny-resolution': ['d', { say: 'b_ok', every: 4, jolt: 'gym', for: 2 }],
  },
  exit: { wear: ['party'], speed: 2.6, y: (_x, z) => (z > 2.4 ? 0 : ((2.4 - z) / 2) ** 2 * 5.2 + .55 * Math.min(1, (2.4 - z) * 3)), fade: .5, tint: (s) => (s.z < 2.4 ? [1.3, 1.1, .8] : null) },
  more: { tree1: [2, [.1, 7.2, .8, 7.9]], tree2: [2, [11.2, 6.8, 11.9, 7.5]], stage: [3, [.1, 9.0, 1.7, 10.4]] },
  shell: (k) => ({ trim: k.by('#6a5f6a', '#5a4e68', '#463d62'), trimT: T.stone, floor: k.by('#8f8898', '#867f98', '#7a7398'), back: false, left: false }),
  paint: (k) => ({ body: k.by('#7a5f52', '#3a3468', '#2f2a62'), bt: k.by(T.wood, T.cloth, T.cloth), top: k.by('#a8876a', '#5a4a8a', '#4a3f86'), panel: k.by('#8f7058', '#8a3f7a', '#8a2f6a'), trim: C.brass }),
  tops: {
    judge({ b, L }, x, y, z) { for (let i = 0; i < 2 + L * 2; i++) { const u = x - 1.2 + (i % 4) * .24, v = z - .15 + Math.floor(i / 4) * .28; b.lathe(u, y, v, [[0, 0], [.07, 0], [.015, .03], [.015, .18], [.06, .24], [.055, .46], [0, .3]], '#ffe9a8', T.glow, 8); } for (let i = 0; i < L; i++) b.add(new THREE.ConeGeometry(.13, .36, 10), b.mat(x + .1 + i * .34, y + .18, z), ['#e2526d', '#5fa8e0', '#6fc36a'][i], 0); b.papers(x + 1.2, y, z, .4, .2, .5, 1); },
    a({ b }, x, y, z) { b.lathe(x + .2, y, z, [[0, 0], [.1, 0], [.11, .3], [.06, .36], [.05, .44], [0, .46]], '#fff6ea', 0, 10); b.box(x - .3, y, z, .4, .06, .36, '#8fd0e8', 0); },
    b({ b }, x, y, z) { b.cyl(x, y, z, .2, .12, .42, '#ffd04a', 0, 12, { z: .3 }); b.papers(x - .35, y, z, .24, .08, .3, 1); },
    c({ b, L }, x, y, z) { for (let i = 0; i < 1 + L; i++) { const u = x - .32 + i * .24, c = ['#e2526d', '#5fa8e0', '#ffd04a', '#6fc36a'][i]; b.cyl(u, y + .16, z, .08, .08, .4, c, 0, 8); b.add(new THREE.ConeGeometry(.11, .2, 8), b.mat(u, y + .66, z), '#fff6ea', 0); } },
    d({ b }, x, y, z) { b.cyl(x - .3, y + .1, z - .35, .035, .035, .7, '#c4ccd0', T.metal, 6, { x: Math.PI / 2 }); for (const s of [-1, 1]) b.cyl(x - .3, y + .02, z + s * .26, .17, .17, .12, '#3a3448', 0, 12, { x: Math.PI / 2 }); b.papers(x + .4, y, z, .5, .3, .5, 2); },
  },
  rope: ['#b7a9c9', '#d9b04a', '#ffd35c'], lamps: {},
  dress(k, [x0, , x1, z1]) {
    const { b, bare, L, foot, D } = k, gx = (x0 + x1) / 2, gold = k.by('#b89a6a', C.brass, C.brass), gt = L === 1 ? T.wood : T.metal;
    backdrop(k, 'sky');
    // railing round the terrace
    for (let i = 0; i <= 12; i++) { if (Math.abs(i - gx) > 1.2) b.box(i, 0, .06, .08, 1.0, .08, '#3a3458', T.metal); if (i < 11) b.box(.06, 0, i, .08, 1.0, .08, '#3a3458', T.metal); } for (const [a, e] of [[0, x0], [x1, 12]]) for (const y of [.5, 1.0]) b.box((a + e) / 2, y, .06, e - a, .08, .1, y > .9 ? gold : '#3a3458', T.metal); for (const y of [.5, 1.0]) b.box(.06, y, D / 2, .1, .08, D, y > .9 ? gold : '#3a3458', T.metal);
    // launch pad with a rocket either side
    b.box(gx, 0, z1 / 2, x1 - x0, .28, z1, '#6a5f86', T.stone); b.cyl(gx, .28, .8, .72, .66, .2, '#d8443a', 0, 20); bare.cyl(gx, .49, .8, .46, .46, .02, '#ffe08a', T.glow, 18);
    for (const s of [-1, 1]) { const x = gx + s * 1.02, h = k.by(1.0, 1.5, 1.8), c = s < 0 ? '#5fa8e0' : '#e2526d'; b.cyl(x, .5, .7, .2, .2, h, '#fff6ea', 0, 14); b.cyl(x, .5 + h * .3, .7, .21, .21, h * .22, c, 0, 14); b.add(new THREE.ConeGeometry(.27, .55, 14), b.mat(x, .5 + h + .27, .7), c, 0); for (let i = 0; i < 3; i++) b.box(x + Math.cos(i * 2.1) * .2, .35, .7 + Math.sin(i * 2.1) * .2, .22, .4, .06, c, 0, { y: -i * 2.1 }); }
    // the clock tower, almost there
    const w = k.by(2.3, 2.7, 2.9); b.box(CX, 0, -.55, w, 5.6, .8, k.by('#7a5f4a', '#8a5f3e', '#9a6a3c'), T.wood); for (const s of [-1, 1]) b.box(CX + s * (w / 2 - .1), 0, -.12, .26, 5.6, .26, gold, gt); b.box(CX, 1.15, -.1, w, .2, .3, gold, gt); b.box(CX, 5.2, -.1, w + .3, .24, .5, gold, gt); if (L > 1) b.add(new THREE.ConeGeometry(w * .72, 1.4, 4), b.mat(CX, 6.1, -.5, { y: Math.PI / 4 }), '#4a3f62', 0);
    b.add(new THREE.TorusGeometry(1.06, .11, 8, 32), b.mat(CX, CY, -.08), gold, T.metal); k.signs.push(['clock', CX, CY, -.05, 2.05, 2.05, 'z']);
    // strings of bulbs, streamers, palms, a small stage with a mirror ball
    const c = ['#ffe08a', '#ff9ac0', '#8fe0ff', '#b8f0a0']; k.bulbs([0, 4.4, .1], [4.2, 4.0, .1], 12, c, .5); k.bulbs([4.2, 4.0, .1], [8.2, 4.6, .1], 12, c, .5); if (L > 1) { k.bulbs([.1, 4.4, .1], [.1, 4.2, 5.4], 14, c, .5); k.bulbs([.1, 4.2, 5.4], [.1, 4.4, 10.8], 14, c, .5); for (const [x, y, z] of [[4.2, 4.2, .1], [.1, 4.3, 5.4]]) b.cyl(x, 0, z, .06, .06, y, '#3a3458', T.metal, 8); }
    for (const n of ['tree1', 'tree2'] as const) if (foot[n]) k.plant((foot[n][0] + foot[n][2]) / 2, (foot[n][1] + foot[n][3]) / 2, 1.35, '#8a3f7a');
    if (foot.stage) { const x = .9, z = 9.7; b.cyl(x, 0, z, .8, .8, .24, '#8a2f6a', T.wood, 20); b.cyl(x, .24, z, .03, .03, 1.1, '#c4ccd0', T.metal, 6); b.ball(x, 1.42, z, .12, '#3a3448', 0); }
    k.rug(gx, 3.9, 1.5, 4.4, k.by('#6f5f86', '#8a2f6a', '#b5305a'));
    for (let i = 0; i < k.by(16, 34, 60); i++) bare.box((i * 5.37) % 11.4 + .3, .004, (i * 3.71) % (D - .8) + .4, .16, .012, .09, ['#e2526d', '#ffd04a', '#5fa8e0', '#6fc36a'][i % 4], T.glow, { y: i });
  },
  look: {
    floor: { 1: 8, 2: 8, 3: 8 }, floor2: '#5a5278', back: '#1f2450', walls: [0, 0], hemi: ['#b9b8f0', '#5a4f80', 1.9], sun: ['#ffe0b0', 1.35], pools: [[6, 2, 1.4, 4, '#ffc870', .9], [CX, 3.4, 1.6, 5, '#ffe2a0', 1.0], [2, 3.6, 2, 5, '#ff9ad0', .5]], motes: [1, .85, .5],
    ram: head('#8a2f6a', C.brass, '#3a3468', C.brass, 0),
    parts: () => [
      { at: [CX, CY, .02], ink: false, build(b) { b.box(0, 0, 0, .1, .56, .03, C.ink, T.glow); }, move(m, t) { m.rotation.z = .035 - (t * .002) % .03; } },
      { at: [CX, CY, .05], ink: false, build(b) { b.box(0, 0, 0, .06, .84, .03, C.ink, T.glow); }, move(m, t, s) { m.rotation.z = s.jolt.clock ? -t * 6 : .16 + Math.sin(t * 6.28) * .02; } },
      { at: [2.6, 4.35, 1.0], build(b) { b.ball(0, 0, 0, .34, '#c8d4e8', T.metal, {}, 12); b.cyl(0, .3, 0, .015, .015, 1.4, '#3a3458', 0, 4); }, move(m, t) { m.rotation.y = t; } },
    ] satisfies Part[],
    tint: () => [.98, .94, 1.04],
    glow(g, t, s) {
      g(CX, CY, .1, 3.2, 3.2, 1, .88, .5, .32 + Math.sin(t * 3) * .05); g(6, 1, .9, 2.6, 2.4, 1, .7, .3, .35 + (s.jolt.fuse ? .3 : 0));
      // fireworks: each one a ring of sparks that opens and falls
      for (let i = 0; i < 3; i++) { const u = (t * .42 + i / 3) % 1, n = Math.floor(t * .42 + i / 3), x = 1.6 + ((n * 2.7 + i * 2.3) % 6), y = 3.9 + ((n * 1.3 + i) % 1.1), c = [[1, .5, .6], [.5, .8, 1], [1, .85, .4], [.6, 1, .6]][(n + i) % 4]; if (u < .7 && t) for (let j = 0; j < 9; j++) { const a = j / 9 * TAU, r = Math.sqrt(u) * 1.15; g(x + Math.cos(a) * r, y + Math.sin(a) * r - u * u * .6, .15, .42, .42, c[0], c[1], c[2], (1 - u / .7) * 1.0); } }
      for (let i = 0; i < 5; i++) { const a = t * .5 + i * 1.25; g(2.6 + Math.cos(a) * 2.6, .04, 3.4 + Math.sin(a) * 1.8, .7, .5, [1, .5, 1][i % 3], .7, 1, .3, 0, 1); }
    },
    life(dt, puff) { if (Math.random() < dt * 4) puff(['bit_r', 'bit_y', 'bit_b', 'bit_g'][Math.floor(Math.random() * 4)], Math.random() * 11.5, 5, .5 + Math.random() * 7, 1, { v: .5, vy: -.7, life: 5, s: .007, vr: 5, drag: 0 }); },
    gone(e, puff) { for (const f of ['bit_r', 'bit_y', 'bit_b', 'star']) puff(f, e.x, 4.6, .8, 7, { v: 4.4, vy: 2, g: 4, life: 1.2, s: .01, vr: 8 }); },
    signs(p) {
      const { x } = p;
      p.cell('sky', 0, 0, 1024, 480, (w, h) => { p.fade(w, h, '#151a42', '#2c3576', '#5b5aa8', '#a07ac0'); for (let i = 0; i < 70; i++) p.dot((i * 151) % 1024, (i * 67) % 300, 1.5 + (i % 3), '#fff6d8'); p.clouds(w, 400, '#6a68b0', 1.4); p.clouds(w, 440, '#8a7cc0', 1.2); x.fillStyle = '#2a2a5e'; for (let i = 0; i < 16; i++) { const q = 30 + (i * 37) % 50; x.fillRect(i * 66, 450 - q, 54, 80); } x.fillStyle = '#ffd98a'; for (let i = 0; i < 40; i++) x.fillRect(12 + (i * 79) % 1000, 430 + (i * 13) % 40, 7, 9); });
      p.cell('clock', 0, 500, 300, 300, () => { p.dot(150, 150, 148, '#ffe9b0'); p.dot(150, 150, 120, '#fff8e0'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; p.dot(150 + Math.cos(a) * 128, 150 + Math.sin(a) * 128, 11, '#fffdf0', 4); } p.dot(150, 150, 12, C.ink); p.star(150, 60, 17, '#e0a844', 5, 3); });
    },
  },
});
