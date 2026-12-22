import * as THREE from 'three';
import { arch, C, T, type Kit } from '../../kit';
import type { Part } from '../../recipe';
import { head, jar, near, TAU } from '../common';
import { stage } from './stage';

/** Halloween: a haunted hall. Two stairs curl round a small black door, and the door is hungry. */
const PUMP = '#f0842a';
const pumpkin = ({ b, bare }: Kit, x: number, y: number, z: number, s: number, lit = true) => { for (let i = 0; i < 6; i++) b.ball(x + Math.cos(i * TAU / 6) * s * .3, y, z + Math.sin(i * TAU / 6) * s * .3, s * .72, i % 2 ? PUMP : '#e0701f', 0, { sy: .95 }, 8); b.cyl(x, y + s * .6, z, s * .12, s * .08, s * .3, '#5f7a3c', 0, 6); if (lit) { for (const q of [-1, 1]) bare.add(new THREE.ConeGeometry(s * .16, s * .24, 3), b.mat(x + q * s * .3, y + s * .2, z + s * 1.02), '#ffe08a', T.glow); bare.box(x, y - s * .22, z + s * 1.02, s * .8, s * .18, .05, '#ffe08a', T.glow); } };
export default stage({
  id: 'event-halloween', base: 'centre',
  crew: {
    'hw-pumpkin': ['a', { puff: [1.4, 1.4, 2.6], say: 'b_ok', every: 4 }],
    'hw-ghost': ['judge', { say: 'b_clip', every: 4 }],
    'hw-mummy': ['b', { say: 'b_clip', every: 5, puff: [3.7, 1.4, 2.6], carry: 'stack' }],
    'hw-vampire': ['c', { say: 'b_coin', every: 5, jolt: 'potion', for: 2 }],
    'hw-headless': ['d', { say: 'b_ok', every: 3, puff: [10.6, 1.3, 3.5] }],
  },
  exit: { wear: [], speed: 2.3, y: (_x, z) => Math.sin(z * 2) * .06 + .08, fade: 1.4, shrink: 1.0, tint: (s) => (s.z < 3 ? [.8, .7, 1.15] : null) },
  more: { cauldron: [2, [.2, 7.4, 1.4, 8.6]], pump: [1, [11.0, 6.4, 11.8, 7.2]], cat: [3, [11.0, 4.9, 11.8, 5.6]] },
  shell: (k) => ({ trim: k.by('#4a3a4a', '#3f2f48', '#352645'), floor: k.by('#6f5f78', '#665680', '#5f4d82'), wall: k.by('#6a5878', '#5f4a80', '#543c80'), wallT: k.by(T.plaster, T.stripe, T.stripe), wains: [k.by('#54424c', '#4a3444', '#432c44'), k.by('#6a5560', '#7a5a6a', '#b98a3c')] }),
  paint: (k) => ({ body: k.by('#5f4a48', '#523a40', '#46303c'), top: k.by('#7a605a', '#6b4a4a', '#5f3f48'), tt: T.wood, panel: k.by('#6b5450', '#634450', '#5a3a50'), trim: k.by('#8a7a6a', '#b98a3c', C.brass) }),
  tops: {
    judge(k, x, y, z) { const { b, L } = k; b.papers(x - 1.1, y, z, .5, .15 + L * .1, .5, 1); b.box(x - .4, y, z, .6, .03, .44, C.paper, 0, { y: .1 }); k.candle(x + .2, y, z - .1, .3, '#d8cfe0'); b.ball(x + .75, y + .2, z, .2, '#efe6d6', 0, {}, 9); b.box(x + .75, y, z + .05, .22, .14, .22, '#efe6d6', 0); for (const s of [-1, 1]) b.ball(x + .75 + s * .08, y + .22, z + .17, .05, C.ink, 0, {}, 6); },
    a({ b }, x, y, z) { b.papers(x - .3, y, z, .4, .24, .4, 1); b.lathe(x + .35, y, z, [[0, 0], [.12, 0], [.12, .16], [0, .16]], '#6b4a8a', 0, 9); },
    b({ b, L }, x, y, z) { for (let i = 0; i < 1 + L; i++) { b.box(x + (i % 2) * .06, y + i * .16, z, .7, .15, .42, ['#c2a982', '#b29a7c'][i % 2], 0); b.box(x + (i % 2) * .06, y + i * .16, z, .12, .155, .43, '#c8324e', 0); } },
    c({ b, L }, x, y, z) { for (let i = 0; i < 1 + L; i++) jar(b, x - .32 + i * .22, y, z, ['#9ae06a', '#c86ae0', '#ff8a4a', '#6ac8e0'][i], '#5f4a48', .7); },
    d({ b, L }, x, y, z) { for (let i = 0; i < 2 + L; i++) b.box(x - .6 + i * .3, y + .01 * i, z, .4, .03, .5, C.paper, 0, { y: (i % 3 - 1) * .3 }); b.lathe(x + .65, y, z, [[0, 0], [.1, 0], [.11, .12], [0, .14]], '#33355a', 0, 8); },
  },
  rope: ['#6f5f86', '#7a3f9a', '#8a3fb0'], post: (k) => (x, z) => { k.post(x, z, k.by('#5f5260', '#5a4a62', '#6a5480'), T.metal); if (k.L > 1) k.bare.ball(x, 1.36, z, .07, '#ffb04a', T.glow, { sy: 1.8 }, 7); }, crane: '#5a4a62',
  lamps: {},
  dress(k, [x0, , x1]) {
    const { b, bare, L, foot } = k, wood = k.by('#5f4a48', '#4a343c', '#3f2a38'), gold = k.by('#8a7a6a', '#b98a3c', C.brass);
    // the door that eats
    b.add(arch(1.7, 2.3, .3, .2), b.mat(6, 0, 0), '#4a4458', T.stone); bare.add(arch(1.7, 2.3, .05, 0), b.mat(6, 0, .04), '#8a4ae0', T.glow); bare.add(arch(1.2, 1.8, .05, 0), b.mat(6, 0, .1), '#c79aff', T.glow); for (let i = 0; i < 5; i++) b.add(new THREE.ConeGeometry(.12, .4, 6), b.mat(6 - .56 + i * .28, 1.95 - Math.abs(i - 2) * .12, .24, { x: Math.PI }), '#efe6d6', 0);
    // stairs up both sides to a landing over it
    b.box(6, 2.55, .45, 3.6, .2, .9, wood, T.wood); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const y = 2.3 - i * .38, x = 6 + s * (2.0 + i * .24), z = .4 + i * .02; if (y > 0) b.box(x, 0, z, .3, y + .2, .8, wood, T.wood); } b.tube([[6 + s * 1.8, 3.4, .85], [6 + s * 2.6, 2.7, .86], [6 + s * 3.4, 1.3, .88]], .06, gold, T.metal, 8); for (let i = 0; i < 4; i++) b.cyl(6 + s * (1.9 + i * .42), 2.6 - i * .56, .86, .035, .035, .75, gold, T.metal, 6); b.cyl(6 + s * 1.8, 2.7, .86, .07, .07, .9, wood, T.wood, 8); } for (let i = 0; i < 7; i++) b.cyl(4.5 + i * .5, 2.72, .86, .035, .035, .7, gold, T.metal, 6); b.box(6, 3.4, .86, 3.4, .08, .1, gold, T.metal);
    // the round window
    b.add(new THREE.TorusGeometry(.95, .11, 8, 28), b.mat(6, 4.55, .08), gold, T.metal); k.signs.push(['moon', 6, 4.55, .12, 1.8, 1.8, 'z']);
    // portraits, and one of them blinks
    for (const [x, y, n] of [[1.2, 3.6, 0], [2.6, 4.3, 1], ...(L > 1 ? [[9.6, 4.2, 1], [11, 3.5, 0]] : []), ...(L > 2 ? [[1.3, 4.9, 1], [10.9, 4.8, 0]] : [])] as number[][]) k.picture(n ? 'ghostB' : 'ghostA', x, y, 0, .8, 1.0, 'z', gold, L === 1 ? T.wood : T.metal);
    k.picture('ghostA', 0, 3.6, 2.4, .9, 1.1, 'x', gold, T.wood); if (L > 1) { k.picture('ghostB', 0, 3.8, 4.4, .9, 1.1, 'x', gold, T.metal); for (const z of [.9, 6.3]) { b.box(.14, 0.2, z, .16, 5.1, .7, '#6a2f8a', T.cloth); b.box(.2, 2.4, z, .2, .16, .74, gold, T.metal); } }
    k.signs.push(['web', 1.0, 4.6, .03, 1.5, 1.5, 'z']); k.signs.push(['web', .03, 4.6, 9.9, 1.4, 1.4, 'x']);
    // pumpkins: a chandelier of them, and the ones that did not fit
    if (L === 1) { b.cyl(2.8, 4.9, 1.9, .02, .02, 2, C.ink, 0, 4); pumpkin(k, 2.8, 4.6, 1.9, .34); k.lamps.push([2.8, 4.5, 1.9]); } else for (const cx of k.by([4.5], [4.5], [4.5, 8.5])) { b.cyl(cx, 4.9, 1.9, .03, .03, 2, C.ink, 0, 4); b.add(new THREE.TorusGeometry(.75, .05, 6, 20), b.mat(cx, 4.75, 1.9, { x: Math.PI / 2 }), '#3a2f3c', T.metal); for (let i = 0; i < 5; i++) pumpkin(k, cx + Math.cos(i * TAU / 5 + .3) * .75, 4.55, 1.9 + Math.sin(i * TAU / 5 + .3) * .6, .24); k.lamps.push([cx, 4.5, 1.9]); }
    pumpkin(k, 11.4, .42, 6.8, .52); if (L > 1) pumpkin(k, 4.1, .3, .5 + .75, .3);
    if (foot.cauldron) { const x = .8, z = 8.0; b.lathe(x, .1, z, [[0, 0], [.4, .02], [.58, .35], [.5, .68], [.58, .76], [.5, .76], [0, .6]], '#6a6078', T.metal, 16); bare.cyl(x, .72, z, .47, .47, .04, '#9ae06a', T.glow, 16); for (const a of [0, 2, 4]) b.cyl(x + Math.cos(a) * .3, 0, z + Math.sin(a) * .3, .06, .06, .2, '#3a3440', T.metal, 6); }
    if (foot.cat) { const x = 11.4, z = 5.25; b.box(x, 0, z, .6, .7, .6, wood, T.wood); b.ball(x, .95, z, .24, '#2b2430', 0, { sy: 1.1 }, 9); b.ball(x, 1.32, z + .05, .2, '#2b2430', 0, {}, 9); for (const s of [-1, 1]) { b.add(new THREE.ConeGeometry(.07, .16, 5), b.mat(x + s * .11, 1.52, z + .05), '#2b2430', 0); bare.ball(x + s * .08, 1.35, z + .23, .035, '#c8f06a', T.glow, {}, 6); } }
    k.rug(6, 3.9, 1.5, 4.8, k.by('#5a4468', '#6a2f8a', '#7a2f9a'));
  },
  look: {
    floor: { 1: 0, 2: 2, 3: 2 }, floor2: '#463a66', hemi: ['#c9b8ff', '#5a4a7a', 2.2], sun: ['#e0c8ff', 1.05], lamp: { color: '#ff9a3a', k: 1.0, glow: [1, .6, .2], r: 6.5 }, pools: [[6, 1.2, 1.2, 4, '#a05aff', 1.1], [.9, 1.2, 8, 2.6, '#8ae05a', .6]], motes: [.8, .6, 1],
    ram: head('#8a3fb0', '#b98a3c', '#46303c', '#6a5480'),
    parts: () => [{ at: [3, 3.6, 2.4], build(b) { b.ball(0, 0, 0, .12, '#2b2430', 0, {}, 7); for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(.12, .42, 3), b.mat(s * .24, .04, 0, { z: s * 1.7, sz: .3 }), '#3a2f48', 0); }, move(m, t) { m.position.set(6 + Math.sin(t * .6) * 4.4, 3.7 + Math.sin(t * 2.3) * .4, 2.6 + Math.cos(t * .6) * .9); m.rotation.z = Math.sin(t * 14) * .3; } }] satisfies Part[],
    tint(x, z) { const f = near(x, z, 6, 1, 4); return [.97 - f * .1, .9 - f * .08, 1.05 + f * .06]; },
    glow(g, t, s) { const br = 1 + Math.sin(t * 1.9) * .1; g(6, 1.1, .5, 3 * br, 3.4 * br, .62, .35, 1, s.leaving.some((x) => x.left < 1.6) ? .95 : .55); g(6, .05, 2.2, 3.4, 3.4, .6, .35, 1, .35, 0, 1); g(6, 4.4, .4, 1.7, 1.7, .7, .75, 1, .3); g(11.4, .5, 7.4, 1.6, 1.4, 1, .6, .15, .4 + Math.sin(t * 7) * .08); if (s.foot.cauldron) g(.8, 1.0, 8, 1.8, 1.6, .55, 1, .35, .45 + (s.jolt.potion ? .3 : 0)); },
    props(put, t, s) { for (let i = 0; i < 3; i++) { const u = (t * .06 + i / 3) % 1; put('puff', 11.5 - u * 11, .3, 3 + i * 2.6, 1.3, { a: Math.sin(u * Math.PI) * .16, tint: [.75, .65, 1] }); } if (s.foot.cauldron) { const u = (t * .7) % 1; put('puffball', .75 + Math.sin(t * 3) * .15, .9 + u * .8, 8.05, .3 + u * .3, { a: 1 - u, tint: [.7, 1.2, .5] }); } },
    gone(_e, puff) { puff('smoke', 6, 1.1, .9, 6, { v: 1.4, vy: 1.2, life: .8, s: .011, grow: .012 }); puff('star', 6, 1.2, .9, 6, { v: 2, vy: 1.4, life: .7, s: .009 }); },
    signs(p) {
      const { x } = p, ghost = (bg: string, eyes: number) => (w: number, h: number) => { p.fade(w, h, bg, '#2a2040'); p.shape('#f4f2ff', 7, () => { x.arc(100, 105, 52, Math.PI, 0); x.lineTo(152, 226); x.lineTo(126, 204); x.lineTo(100, 228); x.lineTo(74, 204); x.lineTo(48, 226); x.closePath(); }); if (eyes) { p.dot(82, 104, 9, C.ink); p.dot(118, 104, 9, C.ink); p.dot(100, 134, 10, C.ink); } else { x.lineWidth = 6; x.strokeStyle = C.ink; for (const u of [82, 118]) { x.beginPath(); x.arc(u, 100, 9, 0, Math.PI); x.stroke(); } x.beginPath(); x.arc(100, 122, 14, .2, Math.PI - .2); x.stroke(); } };
      p.cell('ghostA', 0, 0, 200, 250, ghost('#5a4a86', 1)); p.cell('ghostB', 210, 0, 200, 250, ghost('#7a4a6a', 0));
      p.cell('moon', 420, 0, 300, 300, (w, h) => { x.beginPath(); x.arc(150, 150, 150, 0, TAU); x.clip(); p.fade(w, h, '#3a2f8a', '#6a5ac8', '#a88ae0'); p.dot(150, 140, 82, '#f4f0ff'); p.dot(180, 120, 14, '#dcd4f4'); p.dot(125, 165, 18, '#dcd4f4'); p.clouds(w, 240, '#5a4aa8', .8); x.strokeStyle = '#46303c'; x.lineWidth = 10; x.beginPath(); x.moveTo(150, 0); x.lineTo(150, 300); x.moveTo(0, 150); x.lineTo(300, 150); x.stroke(); });
      p.cell('web', 740, 0, 256, 256, () => { x.strokeStyle = 'rgba(235,228,255,.7)'; x.lineWidth = 3; for (let i = 0; i <= 5; i++) { const a = i * Math.PI / 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); x.stroke(); } for (const r of [70, 130, 190, 236]) { x.beginPath(); x.moveTo(r, 0); for (let i = 1; i <= 5; i++) { const a = i * Math.PI / 10; x.quadraticCurveTo(Math.cos(a - .157) * r * .86, Math.sin(a - .157) * r * .86, Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); } });
    },
  },
});
