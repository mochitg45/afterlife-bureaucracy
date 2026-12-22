import * as THREE from 'three';
import { arch, C, T, type Builder, type Kit } from '../../kit';
import { head, near, TAU } from '../common';
import { stage } from './stage';

/** Weekly events, first half: the paperwork, the planets and the days off. */
const drawers = ({ b, L }: Kit, x: number, z: number, h: number, c: string, open = -1, w = .8) => { b.box(x, 0, z, w, h, .7, c, T.metal); const n = Math.round(h / .5); for (let i = 0; i < n; i++) { const o = i === open ? .32 : .02; b.box(x, .06 + i * (h / n), z + .34 + o / 2, w - .12, h / n - .08, o + .04, c, T.metal); b.box(x, .06 + i * (h / n) + h / n * .5, z + .38 + o, .24, .05, .05, L === 1 ? '#7d7478' : C.brass, T.metal); if (i === open) b.papers(x, h / n * (i + 1) - .1, z + .5, w - .3, .25, .3, i); } };
const stacks = ({ b }: Kit, at: [number, number, number][]) => { for (const [i, [x, z, h]] of at.entries()) for (let j = 0; j < Math.ceil(h / .4); j++) b.papers(x + Math.sin(i * 3 + j * 1.7) * .05, j * .4, z + Math.cos(i * 2 + j) * .04, .62, Math.min(.4, h - j * .4), .52, i + j); };
const strew = ({ b, L }: Kit, n: number) => { for (let i = 0; i < n * L; i++) b.box((i * 4.37) % 11 + .5, .004, (i * 2.71) % 9.8 + .5, .32, .012, .42, C.paper, 0, { y: i * 1.3 }); };
const sock = (b: Builder, x: number, y: number, z: number, c: string, c2: string, s = 1, side = 1) => { b.box(x, y - .42 * s, z, .2 * s, .42 * s, .1, c, 0); b.box(x + .09 * s * side, y - .52 * s, z, .38 * s, .18 * s, .12, c, 0); b.box(x, y - .1 * s, z, .23 * s, .1 * s, .12, c2, 0); b.box(x, y - .3 * s, z, .21 * s, .06 * s, .11, c2, 0); };

const greatBacklog = stage({
  id: 'event-great-backlog', base: 'aisle',
  crew: { 'w-temp': ['judge', { say: 'b_zzz', every: 5, puff: [3.8, 1.5, 5.5] }], 'w-stapler': ['b', { say: 'b_clip', every: 3, puff: [3.8, 1.3, 2.6], jolt: 'siren', for: 1.4 }], 'w-imp': ['d', { say: 'b_ok', every: 4, carry: 'stack' }] },
  exit: { wear: [], speed: 2.4, y: (_x, z) => Math.max(0, 1.6 - z) * .7, shrink: 1.2, fade: .4 },
  more: { heapA: [1, [11.0, 3.6, 11.9, 6.0]], heapB: [1, [.1, 7.6, 1.2, 10.2]], heapC: [2, [6.9, .1, 7.7, .9]] },
  shell: (k) => ({ trim: k.by('#5f636b', '#565b66', '#4e5564'), floor: k.by('#8f9298', '#878c96', '#7f8696'), wall: k.by('#8b8f96', '#838995', '#7b8494'), wallT: T.panel }),
  paint: (k) => ({ body: k.by('#8a7a66', '#6f7784', '#5f6b80'), top: k.by('#b09a7c', '#a8adb5', '#c0a070'), panel: k.by('#7a6c5a', '#808998', '#6f7d96'), trim: k.by('#6d6a6a', '#d8443a', C.brass) }),
  tops: { judge(k, x, y, z) { for (let i = 0; i < 4; i++) k.b.papers(x - 1 + i * .6, y, z, .46, .3 + ((i * 3) % 4) * .18, .46, i); }, b(k, x, y, z) { k.b.papers(x - .3, y, z, .4, .5, .4, 1); }, d(k, x, y, z) { k.b.papers(x - .3, y, z, .5, .6, .46, 2); k.b.papers(x + .35, y, z, .4, .25, .42, 3); } },
  rope: ['#9a9184', '#d8443a', '#d8443a'], lamps: { 1: [[4.6, 4.6, 1.8]], 2: [[2.2, 4.6, 1.8], [5.6, 4.6, 1.8]], 3: [[2.2, 4.6, 1.8], [5.6, 4.6, 1.8]] },
  dress(k, [x0, , x1]) {
    const { b, bare, L } = k, gx = (x0 + x1) / 2;
    // one drawer big enough to take a soul
    b.box(gx, 0, .3, 2.1, 4.6, .6, '#5f7a94', T.metal); b.box(gx, 0, .8, 1.9, .3, 1.0, '#7d98b0', T.metal); b.box(gx, .3, 1.24, 1.9, .5, .1, '#8fa9c0', T.metal); bare.box(gx, .3, .62, 1.7, 1.7, .03, '#26303c', 0); for (let i = 0; i < 2; i++) { b.box(gx, 2.35 + i * 1.08, .62, 1.9, .98, .08, '#7d98b0', T.metal); b.box(gx, 2.75 + i * 1.08, .7, .7, .12, .1, C.brass, T.metal); b.box(gx, 3.0 + i * 1.08, .68, .6, .22, .04, C.paper, 0); }
    for (let i = 0; i < k.by(5, 8, 8); i++) drawers(k, .5 + i * .84, .38, 1.9 + ((i * 7) % 4) * .5, ['#8a929c', '#7a8694', '#98948a'][i % 3], i % 3 === 1 ? 2 : -1); for (let i = 0; i < k.by(5, 8, 8); i++) b.papers(.5 + i * .84, 1.9 + ((i * 7) % 4) * .5, .38, .6, .25 + ((i * 5) % 4) * .22, .5, i);
    stacks(k, [[11.45, 4.0, 1.7], [11.5, 4.7, 2.3], [11.4, 5.4, 1.3], [.5, 8.0, 1.2], [.65, 8.7, 1.8], [.5, 9.5, .9], ...(L > 1 ? [[7.3, .5, 2.4]] as [number, number, number][] : [])]); if (L > 1) drawers(k, 11.5, 1.0, 2.2, '#8a929c', 1);
    b.cyl(11.3, 4.7 - .4, .2, .12, .16, .16, '#5a4a46', T.metal, 10); bare.ball(11.3, 4.62, .2, .22, '#ff5a44', T.glow, {}, 12); strew(k, 14);
  },
  look: {
    floor: { 1: 1, 2: 1, 3: 2 }, floor2: '#6d737e', hemi: ['#f0f2f6', '#7a7f8a', 1.95], sun: ['#ffe6c8', 1.35], motes: [1, .98, .9], ram: head('#d8443a', C.brass, '#5f6b80', C.brass), pools: [[11.3, 4.4, 1, 3.4, '#ff5a44', .8]],
    parts: () => [{ at: [6, 5, 2], ink: false, build(b) { b.box(0, 0, 0, .34, .02, .44, C.paper, 0); }, move(m, t) { const u = (t * .16) % 1; m.position.set(4 + Math.sin(t * 1.4) * 1.6, 5 - u * 5, 4.2); m.rotation.x = Math.sin(t * 2) * .6; m.rotation.y = t; } }],
    tint: () => [.97, .98, 1.02],
    glow(g, t, s) { const f = Math.max(0, Math.sin(t * (s.jolt.siren ? 12 : 4))); g(11.3, 4.7, .4, 2.6, 2.6, 1, .25, .15, .25 + f * .6); g(9.2, .05, 1.8, 2.4, 2, .6, .8, 1, .2, 0, 1); },
    life(dt, puff) { if (Math.random() < dt * .8) puff('paper', Math.random() * 10, 5, 1 + Math.random() * 5, 1, { v: .5, vy: -.9, life: 4.5, s: .007, vr: 1.6, drag: 0 }); },
    gone(_e, puff) { puff('paper', 9.2, 1.3, 1.4, 7, { v: 2.4, vy: 3, g: 3, life: 1.1, s: .009, vr: 4 }); },
  },
});

const taxSeason = stage({
  id: 'event-tax-season', base: 'side',
  crew: { 'w-temp': ['judge', { say: 'b_coin', every: 4, puff: [6.8, 1.5, 4.8] }], 'w-stapler': ['b', { say: 'b_clip', every: 3, jolt: 'abacus', for: 1.6 }], 'w-imp': ['d', { say: 'b_coin', every: 5, puff: [5.9, 1.4, 2.5], kind: 'drop' }] },
  exit: { wear: ['coin'], speed: 2.0, fade: 1.1 },
  more: { gateA: [1, [1.5, 6.6, 1.9, 7.0]], safe: [2, [.1, 3.0, 1.0, 4.2]], bin: [1, [1.9, 8.3, 2.7, 9.1]], abacus: [1, [5.6, .1, 9.2, .8]] },
  shell: (k) => ({ trim: k.by('#6a5f52', '#4f5f54', '#3f5a4c'), floor: k.by('#a29a8a', '#96927f', '#7f8a78'), wall: k.by('#a8a294', '#9aa896', '#87a08c'), wallT: k.by(T.plaster, T.panel, T.panel), wains: [k.by('#867c6c', '#5a7264', '#44685a'), k.by('#9c9080', '#a8875a', C.brass)] }),
  paint: (k) => ({ body: k.by('#7f6a50', '#5f4a38', '#4f3a2c'), top: k.by('#a88c68', '#3f6a54', '#2f6a50'), tt: k.by(T.wood, T.cloth, T.cloth), panel: k.by('#8f7858', '#6f5844', '#5f4636'), trim: C.brass }),
  tops: {
    judge({ b, bare, L }, x, y, z) { b.papers(x - 1, y, z, .46, .3 + L * .12, .46, 1); b.cyl(x - .2, y, z - .1, .14, .16, .06, C.brass, T.metal, 10); b.cyl(x - .2, y, z - .1, .025, .025, .5, C.brass, T.metal, 6); bare.cyl(x - .2, y + .42, z - .1, .13, .13, .5, '#4fc07a', T.glow, 12, { z: Math.PI / 2 }); b.tube([[x + .4, y + .03, z + .3], [x + .55, y + .02, z + .44], [x + .5, .5, z + .48], [x + .6, .08, z + .6], [x + 1.0, .04, z + .9]], .05, C.paper, 0, 12, 4); },
    b({ b }, x, y, z) { b.box(x, y, z - .1, .8, .6, .06, '#8a5c38', T.wood); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) b.ball(x - .28 + j * .12 + (j > 2 ? .1 : 0), y + .1 + i * .13, z - .03, .055, ['#d8443a', '#e0a844', '#3f8a5c', '#4a78a8'][i], 0, {}, 6); },
    d({ b }, x, y, z) { for (let i = 0; i < 4; i++) b.cyl(x - .5 + i * .2, y, z, .09, .09, .1 + i * .08, C.brass, T.metal, 10); b.papers(x + .45, y, z, .4, .4, .4, 1); },
  },
  rope: ['#a8987c', '#b08a4a', '#c8a04a'], lamps: { 1: [[4.6, 5.1, 1.6]], 2: [[4.6, 5.1, 1.6], [10.1, 5.3, 2.6]], 3: [[4.6, 5.1, 1.6], [10.1, 5.3, 2.6]] },
  dress(k) {
    const { b, L, foot } = k, fr = k.by('#7f6a50', '#5f4a38', C.brass), ft = L === 3 ? T.metal : T.wood;
    k.door(5.7, fr, ft, '#ffe9a8', 1.6, 2.9); k.gate(10.7, 0, fr, ft, '#4a5a52', 1.6, 3.0);
    // an abacus for the whole department
    for (const x of [5.75, 9.05]) b.box(x, 0, .45, .26, 3.7, .4, '#7a4c30', T.wood); for (const y of [.25, 1.95, 3.6]) b.box(7.4, y, .45, 3.5, .2, .36, '#8a5c38', T.wood); for (let i = 0; i < 6; i++) { const y = .72 + i * .28 + (i > 3 ? .62 : 0) + (i > 3 ? -.0 : 0); b.cyl(7.4, y - 1.6, .45, .025, .025, 3.2, C.brass, T.metal, 6, { z: Math.PI / 2 }); for (let j = 0; j < 9; j++) b.ball(6.1 + j * .27 + (j > (i * 3) % 7 + 1 ? .42 : 0), y, .45, .15, ['#d8443a', '#e0a844', '#3f8a5c', '#4a78a8', '#d8443a', '#e0a844'][i], 0, { sx: .78 }, 9); }
    b.cyl(1.7, 0, 6.8, .14, .18, 1.1, '#8a929c', T.metal, 12); k.signs.push(['calendar', 2.6, 3.7, .06, 1.6, 1.8, 'z']); b.box(2.6, 4.55, .06, 1.7, .2, .1, '#d8443a', 0); 
    for (let i = 0; i < k.by(3, 5, 5); i++) { const x = .55 + i * .84; drawers(k, x, .38, 1.5 + (i % 2) * .5, ['#6f8a78', '#7f7a68'][i % 2], i === 1 ? 1 : -1); b.papers(x, 1.5 + (i % 2) * .5, .38, .5, .2 + (i % 3) * .16, .44, i); }
    // receipts, metres of them
    for (let i = 0; i < k.by(2, 4, 4); i++) { const x = [.8, 4.5, 5.2, 9.5][i]; b.tube([[x, 5.1, .3], [x + .15, 4.4, .4], [x - .1, 3.7, .35], [x + .1, 3.1, .45]], .07, C.paper, 0, 10, 4); } k.signs.push(['receipt', .04, 3.4, 1.4, .9, 2.6, 'x']); if (L > 1) k.signs.push(['receipt', .04, 3.5, 3.2, .9, 2.6, 'x']);
    b.cyl(2.3, 0, 8.7, .3, .36, .7, '#7a6c5a', T.metal, 12); for (let i = 0; i < 5; i++) b.ball(2.2 + (i % 3) * .1, .74, 8.6 + (i % 2) * .16, .14, C.paper, 0, {}, 5);
    if (foot.safe) { b.rect(foot.safe, 0, 1.4, '#4f6a5c', T.metal); b.cyl(.55, .7, 4.24, .24, .24, .08, C.brass, T.metal, 16, { x: Math.PI / 2 }); k.b.papers(.5, 1.4, 3.6, .5, .3, .5, 1); } k.rug(4.4, 6.0, 1.5, 1.1, k.by('#8f8470', '#3f6a54', '#2f6a50')); strew(k, 6);
  },
  look: {
    floor: { 1: 0, 2: 2, 3: 2 }, floor2: '#6f7264', hemi: ['#f4f2e6', '#7f8072', 1.9], sun: ['#ffe4bc', 1.35], lamp: { color: '#c8ffd0', k: .7, glow: [.6, 1, .7] }, motes: [1, .95, .75], ram: head('#2f6a50', C.brass, '#4f3a2c', C.brass), pools: [[1.0, 1.6, 5.7, 3.4, '#ffe08a', .8]],
    parts: () => [{ at: [1.7, .85, 6.8], build(b) { for (let i = 0; i < 3; i++) b.cyl(Math.cos(i * TAU / 3) * .38, 0, Math.sin(i * TAU / 3) * .38, .04, .04, .7, '#c4ccd0', T.metal, 6, { z: Math.PI / 2, y: -i * TAU / 3 }); }, move(m, t, s) { m.rotation.y = s.leaving.some((x) => x.x < 2.8 && x.x > .6) ? t * 5 : 0; } }],
    tint: () => [1, .99, .93], glow(g, t) { g(.4, 1.5, 5.7, 2.4, 3.6, 1, .85, .45, .45 + Math.sin(t * 2) * .05); g(6.6, 1.7, 4.8, 1.8, 1.4, .5, 1, .6, .35); },
    gone(e, puff) { puff('coin', e.x, 1.2, e.z + .4, 7, { v: 2, vy: 3.4, g: 8, life: .9, s: .009, vr: 4 }); },
    signs(p) { const { x } = p; p.cell('calendar', 0, 0, 340, 380, (w, h) => { x.fillStyle = C.paper; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9ac90'; x.lineWidth = 4; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { x.strokeRect(22 + i * 60, 60 + j * 60, 54, 54); if (i + j * 5 < 17) { x.strokeStyle = '#d8443a'; x.beginPath(); x.moveTo(32 + i * 60, 70 + j * 60); x.lineTo(66 + i * 60, 104 + j * 60); x.moveTo(66 + i * 60, 70 + j * 60); x.lineTo(32 + i * 60, 104 + j * 60); x.stroke(); x.strokeStyle = '#b9ac90'; } } x.strokeStyle = '#d8443a'; x.lineWidth = 9; x.beginPath(); x.arc(169, 267, 38, 0, TAU); x.stroke(); }); p.cell('receipt', 360, 0, 160, 480, (w, h) => { p.shape(C.paper, 0, () => { x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h - 16); for (let i = 8; i >= 0; i--) x.lineTo(i * w / 8, h - (i % 2) * 18); }); x.fillStyle = '#a89c86'; for (let i = 0; i < 17; i++) { x.fillRect(18, 24 + i * 25, 50 + (i * 31) % 34, 7); x.fillRect(118, 24 + i * 25, 24, 7); } }); },
  },
});

const retrograde = stage({
  id: 'event-retrograde', base: 'turnback',
  crew: { 'w-temp': ['judge', { say: 'b_star', every: 5 }], 'w-stapler': ['b', { say: 'b_star', every: 4, jolt: 'spin', for: 2 }], 'w-imp': ['d', { say: 'b_zzz', every: 6 }] },
  exit: { wear: [], speed: 1.9, y: (_x, z) => Math.max(0, 3 - z) * .35, spin: 7, shrink: 2.2, fade: .5, tint: (s) => (s.z < 3 ? [.8, .85, 1.35] : null) },
  more: { orrery: [1, [8.0, 3.9, 9.6, 5.2]], globe: [1, [.2, 6.4, 1.1, 7.3]] },
  shell: (k) => ({ trim: k.by('#3a3a66', '#33336a', '#2b2b66'), floor: k.by('#4f5488', '#474c8c', '#3f4490'), wall: k.by('#3f4680', '#363d80', '#2d3580'), wallT: T.cloth }),
  paint: (k) => ({ body: k.by('#5f5a86', '#3f3f7a', '#34347a'), top: k.by('#7f7aa0', '#5a5aa0', '#4a4aa0'), panel: k.by('#6f6a92', '#5252a0', '#4646a8'), trim: k.by('#8a86a8', '#c8a85a', C.brass) }),
  tops: { judge({ b, bare, L }, x, y, z) { b.box(x - .7, y, z, .9, .03, .6, '#2b2f66', 0); for (let i = 0; i < 6; i++) bare.ball(x - 1 + (i * .37) % .7, y + .04, z - .2 + (i * .23) % .4, .03, '#ffe08a', T.glow, {}, 5); b.lathe(x + .3, y, z, [[0, 0], [.18, 0], [.12, .08], [0, .08]], C.brass, T.metal, 12); bare.ball(x + .3, y + .28, z, .22, '#b8a0ff', T.glow, {}, 14); if (L > 1) b.papers(x + .95, y, z, .4, .2, .4, 1); }, b({ b }, x, y, z) { b.papers(x, y, z, .6, .24, .4, 1); }, d({ b }, x, y, z) { b.cyl(x, y + .1, z, .09, .06, .8, C.brass, T.metal, 10, { z: 1.2 }); b.papers(x + .5, y, z, .36, .2, .4, 1); } },
  rope: ['#6f6a92', '#6a6ad0', '#8a7af0'], lamps: { 2: [[5.7, 5.1, 1.6]], 3: [[5.7, 5.1, 1.6], [1.0, 5.0, 2.2]], shade: 'ring', bulb: '#e8dcff' },
  dress(k, [x0, , x1]) {
    const { b, bare, L, foot } = k, gx = (x0 + x1) / 2, gold = k.by('#8a86a8', '#c8a85a', C.brass);
    b.add(new THREE.TorusGeometry(1.15, .15, 10, 36), b.mat(gx, 1.5, .25), gold, T.metal); k.signs.push(['spiral', gx, 1.5, .2, 2.3, 2.3, 'z']); b.box(gx, 0, .5, 2.2, .24, 1.0, '#5a5a9a', T.stone); for (let i = 0; i < 12; i++) b.ball(gx + Math.cos(i * TAU / 12) * 1.15, 1.5 + Math.sin(i * TAU / 12) * 1.15, .4, .09, i % 3 ? gold : '#b8a0ff', T.metal, {}, 7);
    k.signs.push(['zodiac', 9.6, 3.9, .04, 2.3, 2.3, 'z']); if (L > 1) k.signs.push(['moons', 3.0, 4.2, .04, 2.6, .95, 'z']); k.signs.push(['chart', .04, 3.5, 4, 2.8, 2, 'x']);
    for (let i = 0; i < 24 * L; i++) { const back = i % 3, u = ((i * .618) % 1) * 11.6 + .2, y = .8 + ((i * .37) % 1) * 4.2; bare.ball(back ? u : .04, y, back ? .04 : u * .9, .03 + (i % 4) * .012, i % 5 ? '#fff3c8' : '#a8d0ff', T.glow, {}, 5); }
    { const g = foot.globe, x = (g[0] + g[2]) / 2, z = (g[1] + g[3]) / 2; b.lathe(x, 0, z, [[0, 0], [.34, 0], [.08, .1], [.08, .5], [0, .5]], gold, T.metal, 12); b.ball(x, .95, z, .42, '#4a8ac8', 0, {}, 16); b.add(new THREE.TorusGeometry(.5, .04, 6, 24), b.mat(x, .95, z, { z: .4 }), gold, T.metal); }
    b.lathe(8.8, 0, 4.55, [[0, 0], [.72, 0], [.72, .16], [.5, .26], [.16, .4], [.12, 1.5], [.24, 1.62], [0, 1.66]], gold, T.metal, 20); // the orrery's foot; its planets are the moving parts
    k.rug(5.2, 6.7, 1.7, 1.2, k.by('#4a4a86', '#5a4aa8', '#6a4ac0'));
  },
  look: {
    floor: { 1: 0, 2: 1, 3: 5 }, floor2: '#343a78', back: '#1d2050', hemi: ['#c8ccff', '#4a4a90', 1.95], sun: ['#e4d8ff', 1.2], lamp: { color: '#c8b0ff', k: .8, glow: [.8, .7, 1] }, pools: [[6.4, 1.6, 1.3, 4, '#9a7aff', 1.1], [8.8, 2.2, 4.8, 3, '#ffd35c', .5]], motes: [.85, .85, 1], ram: head('#6a4ac0', C.brass, '#34347a', C.brass),
    parts: () => [
      ...[[.6, '#e0a06a', .17, 1.1], [.95, '#8ad0c8', .22, .7], [1.3, '#e08aa8', .17, .45]].map(([r, c, s, v]) => ({ at: [8.8, 1.95, 4.55] as [number, number, number], build(b: Builder) { b.ball(r as number, 0, 0, s as number, c as string, 0, {}, 12); b.add(new THREE.TorusGeometry(r as number, .018, 5, 36), b.mat(0, 0, 0, { x: Math.PI / 2 }), '#c8a85a', T.metal); }, move(m: THREE.Object3D, t: number, st: { jolt: Record<string, number> }) { m.rotation.x = .16; m.rotation.y = -t * (v as number) * (st.jolt.spin ? 5 : 1); } })),
      { at: [8.8, 1.95, 4.55], build(b) { b.ball(0, 0, 0, .36, '#ffd35c', T.glow, {}, 14); }, move() {} },
    ],
    tint(x, z) { const f = near(x, z, 6.4, 1, 4); return [.95, .94, 1.08 + f * .08]; },
    glow(g, t) { g(6.4, 1.5, .5, 3.4, 3.4, .65, .5, 1, .55 + Math.sin(t * 2) * .1); g(6.4, .05, 2.2, 3, 3, .6, .5, 1, .3, 0, 1); g(8.8, 1.95, 4.7, 1.9, 1.9, 1, .85, .4, .55); for (let i = 0; i < 7; i++) g((i * 1.93) % 11 + .4, 2 + (i * .83) % 3, .15, .45, .45, 1, 1, .9, Math.max(0, Math.sin(t * 1.7 + i * 2)) * .8); },
    gone(_e, puff) { puff('star', 6.4, 1.5, .9, 12, { v: 2.8, vy: .4, life: 1, s: .01, vr: 6 }); },
    signs(p) {
      const { x } = p, line = (pts: number[][], c: string) => { x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); for (const [a, b] of pts) p.star(a, b, 12, '#ffe9a8', 4, 0); };
      p.cell('spiral', 0, 0, 300, 300, () => { p.dot(150, 150, 146, '#5a3ac0'); for (let i = 0; i < 90; i++) { const a = i * .33, r = i * 1.6; p.dot(150 + Math.cos(a) * r, 150 + Math.sin(a) * r, 3 + i * .09, i % 3 ? '#a88aff' : '#fff0ff'); } p.dot(150, 150, 20, '#fff6ff'); });
      p.cell('zodiac', 310, 0, 320, 320, () => { x.strokeStyle = '#d8b86a'; x.lineWidth = 7; for (const r of [152, 112, 56]) { x.beginPath(); x.arc(160, 160, r, 0, TAU); x.stroke(); } for (let i = 0; i < 12; i++) { const a = i * TAU / 12; x.beginPath(); x.moveTo(160 + Math.cos(a) * 112, 160 + Math.sin(a) * 112); x.lineTo(160 + Math.cos(a) * 152, 160 + Math.sin(a) * 152); x.stroke(); p.star(160 + Math.cos(a + .26) * 132, 160 + Math.sin(a + .26) * 132, 13, '#fff3c8', i % 2 ? 4 : 5, 0); } p.dot(160, 160, 32, '#ffd35c'); });
      p.cell('chart', 640, 0, 350, 250, (w, h) => { x.fillStyle = '#262c66'; x.fillRect(0, 0, w, h); line([[40, 60], [95, 40], [140, 90], [110, 150], [50, 130], [40, 60]], '#a8b8ff'); line([[200, 50], [240, 100], [300, 80], [310, 150], [250, 200], [240, 100]], '#ffb0d0'); });
      p.cell('moons', 640, 260, 350, 128, () => { for (let i = 0; i < 5; i++) { p.dot(38 + i * 69, 64, 28, '#f4eec8'); if (i !== 2) p.dot(38 + i * 69 + (i - 2) * 13, 64, 26, '#363d80'); } });
    },
  },
});

const lostSocks = stage({
  id: 'event-lost-socks', base: 'across',
  crew: { 'w-temp': ['judge', { say: 'b_sock', every: 4 }], 'w-stapler': ['b', { say: 'b_sock', every: 3, kind: 'drop', puff: [5.3, 1.3, 2.5] }], 'w-imp': ['d', { say: 'b_ok', every: 5, jolt: 'tumble', for: 2 }] },
  exit: { wear: [], speed: 2.2, y: (x, z) => 1.15 * Math.max(0, Math.min(1, (6.6 - x) / 1.4)) + (z < 2.4 ? (2.4 - z) * .3 : 0), spin: 9, shrink: 1.4, fade: .4 },
  more: { basketA: [1, [11.0, 6.4, 11.9, 7.3]], basketB: [1, [.1, 7.6, 1.0, 8.5]], tub: [2, [9.3, 6.4, 10.2, 7.3]] },
  shell: (k) => ({ trim: k.by('#8f86a8', '#9088b8', '#8a7cc0'), trimT: 0, floor: k.by('#cfc8dc', '#d4cce8', '#ddd4f4'), wall: k.by('#c2b6d4', '#c4b6e0', '#c0aee8'), wallT: k.by(T.plaster, T.stripe, T.stripe), wains: [k.by('#a89cc0', '#e8e2f6', '#f4effc'), k.by('#b8acc8', '#9a8cd0', '#8a78d0')] }),
  paint: (k) => ({ body: k.by('#a898b8', '#e4dcf4', '#f6f1ff'), bt: 0, top: k.by('#c8b8c8', '#9a8cd0', '#8a78d0'), panel: k.by('#b8a8c4', '#cabcec', '#c8b8f4'), trim: k.by('#8f86a8', '#ffd35c', C.brass) }),
  tops: { judge({ b, L }, x, y, z) { for (let i = 0; i < 2 + L; i++) { b.ball(x - 1.1 + i * .36, y + .13, z, .16, ['#e2526d', '#5fa8e0', '#ffd04a', '#6fc36a', '#ff9a4a'][i], 0, {}, 9); b.ball(x - 1.0 + i * .36, y + .2, z + .08, .09, '#fffaf0', 0, {}, 7); } }, b({ b }, x, y, z) { b.lathe(x, y, z, [[0, 0], [.3, 0], [.38, .2], [.33, .2], [0, .08]], '#cf9d5c', T.wood, 12); b.ball(x - .1, y + .22, z, .15, '#5fa8e0', 0, {}, 7); b.ball(x + .14, y + .22, z, .14, '#ff9ab0', 0, {}, 7); }, d({ b }, x, y, z) { b.papers(x - .4, y, z, .5, .22, .46, 1); b.box(x + .3, y, z, .3, .5, .24, '#5fa8e0', 0); b.box(x + .3, y + .5, z, .16, .1, .16, '#fffaf0', 0); } },
  rope: ['#b8acc8', '#ff9ab0', '#8a78d0'], lamps: { 1: [[10.8, 5.0, 2.2]], 2: [[10.8, 5.0, 2.2], [.9, 5.1, 4.4]], 3: [[10.8, 5.0, 2.2], [.9, 5.1, 4.4]] },
  dress(k, [x0, , x1]) {
    const { b, bare, L } = k, gx = (x0 + x1) / 2, P = ['#e2526d', '#5fa8e0', '#ffd04a', '#6fc36a', '#ff9a4a', '#b07ae0', '#fff6ea'];
    const washer = (x: number, w: number, h: number, big = false) => { b.box(x, 0, .5, w, h, .95, '#f6f3fb', 0); b.box(x, h - .4, .99, w - .14, .3, .04, '#b8b0d0', 0); b.cyl(x - w * .3, h - .25, 1.0, .08, .08, .08, '#ff9ab0', 0, 10, { x: Math.PI / 2 }); const r = w * .36, y = big ? 1.25 : h * .42; b.add(new THREE.TorusGeometry(r, .1, 8, 28), b.mat(x, y, 1.0), '#9a94b0', T.metal); bare.cyl(x, y, .98, r, r, .04, big ? '#8fd8f4' : '#6fa8c8', T.glow, 24, { x: Math.PI / 2 }); if (!big) for (let i = 0; i < 4; i++) b.ball(x + Math.cos(i * 1.7) * r * .5, y - r * .3 + Math.sin(i * 1.7) * r * .3, .99, .1, P[(i + Math.round(x)) % 6], 0, { sz: .3 }, 6); };
    // the one that eats them: as tall as the wall
    b.box(gx, 0, .75, 3.1, 4.5, 1.5, '#f6f3fb', 0); b.box(gx, 3.75, 1.52, 2.9, .55, .06, '#b8b0d0', 0); for (const [i, u] of [-1.1, -.7, .95].entries()) b.cyl(gx + u, 4.02, 1.56, .16, .16, .12, ['#ff9ab0', '#ffd04a', '#8a78d0'][i], 0, 14, { x: Math.PI / 2 }); b.add(new THREE.TorusGeometry(1.2, .2, 10, 36), b.mat(gx, 2.05, 1.52), '#9a94b0', T.metal); bare.cyl(gx, 2.05, 1.5, 1.15, 1.15, .04, '#8fd8f4', T.glow, 30, { x: Math.PI / 2 }); b.box(gx + 1.36, 1.8, 1.6, .16, .5, .2, '#9a94b0', T.metal);
    for (let i = 0; i < k.by(2, 3, 4); i++) washer(4.6 + i * 1.3, 1.15, 1.6);
    // the line they ride over on
    b.cyl(6.9, 0, 4.9, .09, .09, 4.2, '#a08860', T.wood, 8); b.tube([[6.9, 4.1, 4.9], [4.4, 3.7, 4.0], [2.1, 4.2, 1.6]], .03, '#8f86a8', 0, 12, 4);
    for (const [y, z, n] of k.by([[3.6, .35, 5]], [[3.3, .35, 7], [4.4, .35, 5]], [[3.3, .35, 8], [4.5, .35, 8]]) as number[][]) { const w = 5.4; b.tube([[4, y + .2, z], [4 + w / 2, y - .1, z], [4 + w, y + .2, z]], .025, '#8f86a8', 0, 14, 4); for (let i = 0; i < n; i++) { const u = (i + .5) / n; sock(b, 4 + u * w, y + .15 - Math.sin(u * Math.PI) * .25, z, P[(i * 3) % 7], P[(i * 5 + 2) % 7], 1.1, i % 2 ? 1 : -1); } }
    b.tube([[.3, 4.5, .4], [.35, 4.1, 5], [.3, 4.5, 9.8]], .025, '#8f86a8', 0, 14, 4); for (let i = 0; i < k.by(5, 9, 11); i++) { const u = (i + .5) / k.by(5, 9, 11); b.box(.32, 3.75 - Math.sin(u * Math.PI) * .32 + .3, .4 + u * 9.4, .1, .44, .22, P[(i * 3 + 1) % 7], 0); b.box(.32, 3.72 - Math.sin(u * Math.PI) * .32 + .22, .5 + u * 9.4, .12, .17, .4, P[(i * 3 + 1) % 7], 0); }
    for (const [x, z] of [[11.45, 6.85], [.55, 8.05]]) { b.lathe(x, 0, z, [[0, 0], [.34, 0], [.46, .6], [.4, .62], [0, .5]], '#cf9d5c', T.wood, 14); for (let i = 0; i < 6; i++) b.ball(x + Math.cos(i * 2.1) * .2, .64 + (i % 3) * .08, z + Math.sin(i * 2.1) * .2, .17, P[i], 0, { sy: .8 }, 7); } if (k.foot.tub) { b.cyl(9.75, 0, 6.85, .44, .38, .5, '#8fc8e8', T.metal, 16); for (let i = 0; i < 6; i++) b.ball(9.75 + Math.cos(i) * .24, .56, 6.85 + Math.sin(i) * .24, .16, '#ffffff', 0, {}, 7); }
    k.rug(7.4, 5.8, 1.6, 1.1, k.by('#b0a4c8', '#ffc4d4', '#ff9ab0')); for (let i = 0; i < 3 * L; i++) { const x = (i * 4.37) % 10 + .8, z = (i * 2.91) % 9 + 1; b.box(x, .01, z, .16, .06, .36, P[i % 7], 0, { y: i }); b.box(x + .08, .01, z + .16, .3, .06, .16, P[i % 7], 0, { y: i }); }
  },
  look: {
    floor: { 1: 1, 2: 2, 3: 2 }, floor2: '#b8acd8', hemi: ['#fbf8ff', '#a89cc8', 1.95], sun: ['#fff0dc', 1.4], pools: [[2.1, 2, 2.2, 4, '#a0e0ff', .9]], motes: [1, 1, 1], ram: head('#ff9ab0', C.brass, '#8a78d0', C.brass, 0),
    parts: () => [{ at: [2.1, 2.05, 1.56], build(b) { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; sock(b, Math.cos(a) * .62, Math.sin(a) * .62 + .2, 0, ['#e2526d', '#ffd04a', '#6fc36a', '#b07ae0', '#ff9a4a'][i], '#fff6ea', .95); } }, move(m, t, s) { m.rotation.z = -t * (s.jolt.tumble || s.leaving.some((x) => x.z < 2) ? 9 : 2.4); } }],
    tint: () => [1.01, .98, 1.04], glow(g, t) { g(2.1, 2.05, 1.7, 3.4, 3.4, .55, .85, 1, .35 + Math.sin(t * 3) * .06); g(2.1, .05, 2.8, 2.8, 2, .5, .8, 1, .2, 0, 1); },
    life(dt, puff) { if (Math.random() < dt * 1.4) puff('puffball', 1.4 + Math.random() * 1.4, 2.4, 1.8, 1, { v: .3, vy: .8, life: 2.6, s: .005, grow: .003, vr: 0, drag: .1 }); },
    gone(_e, puff) { puff('sock', 2.1, 2.2, 1.9, 5, { v: 2.6, vy: 3, g: 5, life: 1.1, s: .011, vr: 5 }); puff('puffball', 2.1, 2, 1.9, 8, { v: 1.8, vy: 1.6, life: .9, s: .008 }); },
  },
});

const printerExorcism = stage({
  id: 'event-printer-exorcism', base: 'altar',
  crew: { 'w-temp': ['judge', { say: 'b_drop', every: 4, kind: 'drop', puff: [8.9, 1.5, 5.0] }], 'w-stapler': ['b', { say: 'b_flame', every: 5, jolt: 'curse', for: 2 }], 'w-imp': ['d', { say: 'b_clip', every: 4 }] },
  exit: { wear: [], speed: 2.0, y: (_x, z) => Math.max(0, 2.6 - z) * .5, shrink: 1.8, spin: 5, fade: .4, tint: (s) => (s.z < 5 ? [.7, 1.35, .7] : null) },
  more: { ring: [1, [11.0, 6.3, 11.8, 7.1]], boxA: [2, [10.2, 8.4, 11.6, 9.8]] },
  shell: (k) => ({ trim: k.by('#3f4a48', '#374844', '#2f463f'), floor: k.by('#5f6b68', '#566862', '#4c645c'), wall: k.by('#5a6866', '#506660', '#46625a'), wallT: T.brick }),
  paint: (k) => ({ body: k.by('#5f5a52', '#4a5a56', '#3f5650'), top: k.by('#8a8070', '#7f9088', '#8fa89c'), panel: k.by('#6f685e', '#5a6e68', '#4c6a62'), trim: k.by('#8a8070', '#8fd8a0', C.brass) }),
  tops: { judge(k, x, y, z) { k.b.papers(x - 1, y, z, .46, .35, .46, 1); k.candle(x - .4, y, z - .1, .3); k.b.lathe(x + .2, y, z, [[0, 0], [.12, 0], [.14, .24], [.06, .32], [.06, .44], [0, .44]], '#5fa8c8', T.glow, 10); if (k.L > 1) k.candle(x + .8, y, z, .24); }, b({ b }, x, y, z) { b.box(x, y, z, .7, .34, .4, '#d8d4c8', 0); b.papers(x, y + .34, z, .4, .08, .3, 1); }, d(k, x, y, z) { k.b.papers(x - .4, y, z, .5, .3, .46, 1); k.candle(x + .35, y, z, .26); } },
  rope: ['#6f7a74', '#6fbf80', '#7ae08a'], post: (k) => (x, z) => { k.post(x, z, k.by('#6d7470', '#5f706a', C.brass), T.metal); if (k.L > 1) k.bare.ball(x, 1.36, z, .07, '#9affa8', T.glow, { sy: 1.8 }, 7); },
  lamps: { 1: [[8.2, 5.1, 2.0]], 2: [[1.6, 5.1, 2.0], [8.2, 5.1, 2.0]], 3: [[1.6, 5.1, 2.0], [8.2, 5.1, 2.0]] },
  dress(k, [x0, , x1]) {
    const { b, bare, L, foot } = k, gx = (x0 + x1) / 2;
    // the printer
    b.box(gx, 0, .85, 3.0, .5, 1.6, '#4f5a58', 0); b.box(gx, .5, .85, 3.3, 2.6, 1.6, '#c8c8b8', 0); b.box(gx, 3.1, .7, 2.9, .5, 1.3, '#a8aa9c', 0); b.box(gx, 3.6, .5, 1.9, .8, .1, C.paper, 0, { x: -.2 }); bare.box(gx, .7, 1.67, 2.4, 1.2, .04, '#8affa0', T.glow); for (const s of [-1, 1]) { bare.add(new THREE.ConeGeometry(.3, .5, 3), b.mat(gx + s * .75, 2.55, 1.68, { z: s * .5 }), '#c8ffd0', T.glow); b.add(new THREE.ConeGeometry(.24, .9, 8), b.mat(gx + s * 1.3, 4.0, .8, { z: -s * .3 }), '#d8443a', 0); } for (let i = 0; i < 7; i++) { b.add(new THREE.ConeGeometry(.14, .36, 4), b.mat(gx - 1.02 + i * .34, 1.76, 1.72, { x: Math.PI }), '#fffaf0', 0); if (i < 6) b.add(new THREE.ConeGeometry(.12, .28, 4), b.mat(gx - .85 + i * .34, .82, 1.72), '#fffaf0', 0); }
    for (const s of [-1, 1]) b.tube([[gx + s * 1.6, 1.4, .6], [gx + s * 1.9, .7, .8], [gx + s * 1.7, .05, 1.8], [gx + s * 2.0, .05, 2.6]], .06, '#33403c', 0, 10, 6);
    // the circle, and candles round it
    bare.add(new THREE.TorusGeometry(1.4, .045, 5, 40), b.mat(gx, .03, 3.7, { x: Math.PI / 2 }), '#8affa0', T.glow); bare.add(new THREE.TorusGeometry(1.1, .03, 5, 40), b.mat(gx, .03, 3.7, { x: Math.PI / 2 }), '#8affa0', T.glow); for (let i = 0; i < 10; i++) bare.ball(gx + Math.cos(i * TAU / 10) * 1.25, .03, 3.7 + Math.sin(i * TAU / 10) * 1.25, .06, '#c8ffd0', T.glow, {}, 6); for (const [x, z] of k.by([[4.5, 4.6], [7.4, 2.7]], [[4.5, 4.6], [7.4, 2.7], [4.4, 3.1]], [[4.5, 4.6], [7.4, 2.7], [4.4, 3.1], [4.9, 5.3]]) as [number, number][]) k.candle(x, 0, z, .34);
    for (let i = 0; i < k.by(1, 2, 2); i++) { const x = [8.6, 11.2][i]; b.box(x, 0, .45, 1.2, 1.1, .8, ['#a8aa9c', '#8f9a94'][i % 2], 0); b.box(x, 1.1, .4, 1.0, .3, .6, '#7f8a84', 0); b.papers(x, 1.4, .4, .5, .1, .4, i); if (i % 2) b.box(x, .5, .9, .9, .1, .06, '#e0c84a', 0, { z: .5 }); }
    k.signs.push(['seal', 3.0, 3.8, .04, 1.2, 1.7, 'z']); k.signs.push(['seal', 9.4, 3.8, .04, 1.2, 1.7, 'z']); k.signs.push(['seal', .04, 3.4, 3.2, 1.2, 1.7, 'x']); if (L > 1) k.signs.push(['seal', .04, 3.5, 6.4, 1.2, 1.7, 'x']); for (let i = 0; i < 2 * L; i++) { const x = 1 + i * 1.9; b.tube([[x, 5.2, .3], [x + .6, 4.7, .5], [x + 1.3, 5.2, .3]], .04, '#33403c', 0, 8, 5); }
    { const o = foot.ring, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2; b.cyl(x, 0, z, .3, .34, .8, '#8a929c', T.stone, 10); b.cyl(x, .8, z, .42, .3, .2, '#a8b0b4', T.stone, 12); bare.cyl(x, .96, z, .32, .32, .05, '#7fd8f0', T.glow, 14); } if (foot.boxA) { for (const [x, y, z, r, c] of [[10.6, 0, 8.8, .2, '#a8aa9c'], [11.1, 0, 9.4, -.4, '#8f9a94'], [10.8, .6, 9.1, .7, '#b8b8a8']] as [number, number, number, number, string][]) { b.box(x, y, z, .9, .6, .7, c, 0, { y: r }); b.box(x, y + .6, z, .5, .12, .3, C.paper, 0, { y: r }); } } strew(k, 8);
  },
  look: {
    floor: { 1: 8, 2: 8, 3: 8 }, floor2: '#3f544c', hemi: ['#d4f0dc', '#4f6a60', 1.85], sun: ['#e8ffe0', 1.1], lamp: { color: '#ffd9a0', k: .6 }, pools: [[6, 1.6, 2.6, 5.5, '#5aff80', 1.3]], motes: [.6, 1, .7], ram: head('#4fa868', C.brass, '#3f5650', '#8fd8a0'),
    tint(x, z) { const f = near(x, z, 6, 2.4, 5); return [.95 - f * .12, 1.0 + f * .08, .95 - f * .06]; },
    glow(g, t, s) { const f = 1 + Math.sin(t * 11) * .07 + Math.sin(t * 5) * .08, m = s.jolt.curse ? 1.5 : 1; g(6, 1.6, 1.9, 4.6 * f, 4 * f, .35, 1, .45, .6 * m); g(6, .05, 3.7, 4.6 * f, 4.2 * f, .3, 1, .4, .4 * m, 0, 1); },
    props(put, t) { for (let i = 0; i < 3; i++) { const u = (t * .22 + i / 3) % 1; put('paper', 6 + Math.sin(t * 1.4 + i * 2) * 1.2, 1.2 + u * 3, 2 + Math.cos(t + i) * .5, .6, { a: 1 - u, rot: t * 2 + i, tint: [.8, 1.2, .8] }); } },
    gone(_e, puff) { puff('puffball', 6, 1.6, 2.2, 8, { v: 2.4, vy: 1.6, life: .8, s: .01 }); puff('paper', 6, 1.6, 2.2, 5, { v: 2.8, vy: 3, g: 5, life: 1, s: .009, vr: 5 }); },
    signs(p) { p.cell('seal', 0, 0, 180, 255, (w, h) => { p.x.fillStyle = '#f0e4b8'; p.x.fillRect(0, 0, w, h); p.x.strokeStyle = '#c8402f'; p.x.lineWidth = 8; p.x.strokeRect(14, 14, w - 28, h - 28); p.x.lineWidth = 7; p.x.beginPath(); p.x.arc(90, 90, 40, 0, TAU); p.x.stroke(); p.star(90, 90, 30, '#c8402f', 5, 0); p.x.beginPath(); for (let i = 0; i < 40; i++) p.x.lineTo(90 + Math.sin(i * .5) * 34, 150 + i * 1.8); p.x.stroke(); }); },
  },
});

const casualFriday = stage({
  id: 'event-casual-friday', base: 'drop',
  crew: { 'w-temp': ['judge', { say: 'b_coffee', every: 5 }], 'w-stapler': ['c', { say: 'b_note', every: 4, jolt: 'music', for: 2 }], 'w-imp': ['d', { say: 'b_coffee', every: 4, kind: 'drop', puff: [1.5, 1.4, 5.4] }] },
  exit: { wear: [], speed: 2.0, y: (x) => (x > 8.5 ? .5 * Math.max(0, 1 - (x - 9.3) * 1.2) : 0), shrink: .5, fade: .9 },
  more: { palmA: [1, [.1, .1, .7, .7]], hamA: [2, [3.1, .2, 3.4, .5]], hamB: [2, [6.0, .2, 6.3, .5]], cooler: [3, [9.0, 3.6, 9.9, 4.2]] },
  shell: (k) => ({ trim: k.by('#a87a4c', '#b57a42', '#c07a38'), floor: k.by('#e6b878', '#ecb970', '#f2ba68'), wall: k.by('#e8a668', '#f0a45a', '#f7a04c'), wallT: k.by(T.plaster, T.panel, T.panel), wains: [k.by('#c98a52', '#c8783a', '#c86a2c'), k.by('#b0804e', '#e8c88a', '#ffe0a0')], hole: [9.2, 6.3, 11.7, 9.2] }),
  paint: (k) => ({ body: k.by('#a87a50', '#8a5a34', '#7a4a28'), top: k.by('#d0a26a', '#4fb8a8', '#3fb0a4'), panel: k.by('#b88a5a', '#a8703e', '#e0a050'), trim: C.brass }),
  tops: { judge({ b, L }, x, y, z) { b.cyl(x - 1.2, y, z, .12, .12, .3, '#fffaf0', 0, 12); b.papers(x - .5, y, z, .4, .1, .4, 1); if (L > 1) b.box(x + .2, y, z, .7, .36, .3, '#d8443a', 0); if (L > 1) for (const s of [-1, 1]) b.cyl(x + .2 + s * .2, y + .18, z + .15, .11, .11, .05, '#3a3448', 0, 12, { x: Math.PI / 2 }); }, c({ b }, x, y, z) { b.ball(x, y + .2, z, .22, '#8a5a3c', 0, {}, 9); b.cyl(x, y + .36, z, .15, .15, .03, '#fffaf0', 0, 10); b.papers(x + .5, y, z, .3, .08, .3, 1); }, d({ b, L }, x, y, z) { b.box(x - .4, y, z, .5, .6, .4, '#5a5058', T.metal); b.cyl(x - .4, y + .05, z + .24, .1, .1, .16, '#fffaf0', 0, 10); for (let i = 0; i < L; i++) b.cyl(x + .15 + i * .24, y, z, .09, .08, .18, ['#e2526d', '#5fa8e0', '#ffd04a'][i], 0, 10); } },
  rope: ['#d8b480', '#4fb8a8', '#ff8f5a'], post: (k) => (x, z) => { k.b.cyl(x, 0, z, .1, .09, 1.05, '#a87b4c', T.wood, 8); k.b.ball(x, 1.13, z, .11, k.by('#d8b480', '#4fb8a8', '#ff8f5a'), 0, {}, 8); },
  lamps: { 1: [[7.2, 5.1, 2]], 2: [[3.1, 4.9, 2], [7.2, 5.1, 2]], 3: [[3.1, 4.9, 2], [7.2, 5.1, 2]], shade: 'lantern' },
  dress(k, [x0, z0, x1, z1]) {
    const { b, bare, L, foot } = k, px = (x0 + x1) / 2, pz = (z0 + z1) / 2;
    // a hatch in the floor, straight out to the sunset
    bare.box(px, -.7, pz, x1 - x0, .1, z1 - z0, '#ff9a5a', T.glow); bare.box(px, -.7, z0 - .05, x1 - x0, .75, .1, '#ffb070', T.glow); bare.box(x0 - .05, -.7, pz, .1, .75, z1 - z0, '#ff8f50', T.glow); bare.box(px, -.64, pz + .5, x1 - x0, .02, 1.5, '#ffc870', T.glow); bare.cyl(px + .1, -.6, pz + .3, .65, .65, .02, '#fff0a8', T.glow, 24); for (const [a, c, w, d] of [[px, z0 - .04, x1 - x0 + .2, .14], [px, z1 + .04, x1 - x0 + .2, .14], [x1 + .04, pz, .14, z1 - z0]]) b.box(a, 0, c, w, .14, d, '#fff0d0', 0); b.box(x0 - .04, 0, 8.3, .14, .14, 1.8, '#fff0d0', 0); for (let i = 0; i < 5; i++) b.box(8.5 + i * .2, .1 + i * .04, 6.9, .18, .1, .62, '#a87b4c', T.wood);
    k.palm(.45, .45, 3.8); for (let i = 0; i < k.by(2, 3, 3); i++) drawers(k, 1.4 + i * .84, .38, 1.4, ['#4fb8a8', '#e8c88a', '#e2706a'][i], i === 1 ? 1 : -1); k.b.papers(1.4, 1.4, .38, .5, .3, .4, 1);
    if (foot.hamA) { for (const x of [3.25, 6.15]) b.cyl(x, 0, .35, .07, .07, 2.6, '#8a5a34', T.wood, 8); for (let i = 0; i < 9; i++) { const u = i / 8, w = .7; b.box(3.4 + u * 2.6, 1.9 - Math.sin(u * Math.PI) * .7, .5, .34, .08, w, i % 2 ? '#fff0d0' : '#4fb8a8', 0); } b.ball(3.9, 1.72, .5, .2, '#ff8f5a', 0, { sy: .7 }, 8); } else k.picture('sunset', 4.6, 3.1, 0, 2.2, 1.4, 'z', '#a87b4c');
    if (L > 1) k.picture('sunset', 4.7, 3.7, 0, 2.6, 1.5, 'z', '#fff0d0'); k.picture('sunset', 0, 3.3, 3.4, 2.0, 1.4, 'x', L > 1 ? '#fff0d0' : '#a87b4c');
    b.cyl(9.0, 0, .75, .05, .05, 3.6, '#fffaf0', 0, 8); b.lathe(9.0, 3.35, .75, [[1.35, 0], [.9, .34], [.4, .55], [0, .62]], '#4fb8a8', 0, 10); for (let i = 0; i < 5; i++) b.tube([[9.0, 3.98, .75], [9.0 + Math.cos(i * 1.256) * .9, 3.72, .75 + Math.sin(i * 1.256) * .9], [9.0 + Math.cos(i * 1.256) * 1.36, 3.37, .75 + Math.sin(i * 1.256) * 1.36]], .06, '#fffaf0', 0, 5, 5);
    if (foot.cooler) { b.rect(foot.cooler, 0, .55, '#e2706a', 0); b.box(9.45, .55, 3.9, .94, .12, .64, '#fffaf0', 0); } if (L > 1) { k.bulbs([0, 5.0, .2], [6, 4.8, .2], 14, ['#ffe08a', '#ff9a7a', '#8fe0c8'], .4); k.bulbs([6, 4.8, .2], [12, 5.0, .2], 14, ['#ffe08a', '#ff9a7a', '#8fe0c8'], .4); } k.rug(7.3, 6.3, 1.4, 1.0, k.by('#d89a5a', '#4fb8a8', '#ff8f5a')); if (L > 1) k.rug(1.5, 4.0, 1.7, 1.0, '#ffe0a0');
  },
  look: {
    floor: { 1: 0, 2: 0, 3: 6 }, floor2: '#d89a4c', hemi: ['#fff0d4', '#c88a5a', 1.95], sun: ['#ffd49a', 1.7], pools: [[10.4, .8, 7.7, 4, '#ff9a4a', 1.1]], motes: [1, .85, .6], ram: head('#ff8f5a', C.brass, '#7a4a28', '#a87b4c'),
    tint(x, z) { const f = near(x, z, 10.4, 7.8, 4); return [1.05 + f * .06, .97, .88 - f * .05]; }, glow(g, t) { g(10.4, .1, 7.7, 3.6, 3, 1, .65, .3, .5 + Math.sin(t * 1.6) * .06, 0, 1); g(10.4, .8, 7.7, 3.4, 2.4, 1, .65, .3, .3); },
    props(put, t, s) { if (s.jolt.music) for (let i = 0; i < 2; i++) put('note', 9.6 + i * 1.1 + Math.sin(t * 3 + i) * .2, 3 + ((t * .8 + i * .5) % 1), 1.4, .6, { rot: Math.sin(t * 4 + i) * .3 }); },
    gone(e, puff) { puff('star', e.x, .4, e.z, 8, { v: 1.8, vy: 2.4, life: .9, s: .01 }); },
    signs(p) { p.cell('sunset', 0, 0, 420, 260, (w, h) => { p.fade(w, h, '#ff9a7a', '#ffc070', '#ffe09a'); p.dot(220, 150, 46, '#fff4c0'); p.x.fillStyle = '#3fa8b0'; p.x.fillRect(0, 160, w, 100); p.x.fillStyle = '#ffd98a'; for (let i = 0; i < 5; i++) p.x.fillRect(190 - i * 6, 170 + i * 14, 60 + i * 12, 5); p.shape('#7a4a3a', 0, () => { p.x.moveTo(60, 260); p.x.quadraticCurveTo(90, 160, 70, 80); p.x.lineTo(82, 80); p.x.quadraticCurveTo(108, 170, 84, 260); }); for (let i = 0; i < 6; i++) { p.x.strokeStyle = '#4f8a5a'; p.x.lineWidth = 11; p.x.beginPath(); p.x.moveTo(76, 80); p.x.quadraticCurveTo(76 + Math.cos(i * 1.05) * 40, 60 + Math.sin(i * 1.05) * 20, 76 + Math.cos(i * 1.05) * 66, 88 + Math.sin(i * 1.05) * 34); p.x.stroke(); } }); },
  },
});

export { greatBacklog, taxSeason, retrograde, lostSocks, printerExorcism, casualFriday };
