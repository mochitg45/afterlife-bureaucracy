import * as THREE from 'three';
import { C, T, type Kit } from '../../kit';
import type { Part } from '../../recipe';
import { head, near, TAU } from '../common';
import { stage } from './stage';

/** Christmas: the workshop. Gifts ride past on a belt, the tree fills the back, and the approved go up the chimney with a bow on. */
const FX = 2.4, TREE = 6.7, BELT = [.3, 5.0, 1.5, 9.9] as [number, number, number, number], GIFT = ['#c8402f', '#3f8a5c', '#4a78a8', '#e0a844', '#8a5fb0'];
const candy = ({ b }: Kit, x: number, z: number, h: number) => { b.cyl(x, 0, z, .17, .17, h, '#fff4ea', 0, 12); for (let i = 0; i < h / .5; i++) b.add(new THREE.TorusGeometry(.155, .065, 6, 14), b.mat(x, .25 + i * .5, z, { x: Math.PI / 2 - .5 }), '#d8443a', 0); };
export default stage({
  id: 'event-christmas', base: 'left',
  crew: {
    'xm-nick': ['a', { say: 'b_clip', every: 4, puff: [5.4, 1.3, 2.6] }],
    'xm-elf': ['judge', { say: 'b_gift', every: 3, kind: 'drop', puff: [7.6, 1.5, 5.2], jolt: 'wrap', for: 1 }],
    'xm-reindeer': ['b', { say: 'b_star', every: 5, carry: 'env', puff: [7.7, 1.2, 2.6] }],
    'xm-krampus': ['c', { say: 'b_clip', every: 6, jolt: 'coal' }],
    'xm-snowman': ['d', { say: 'b_ok', every: 7 }],
  },
  exit: { wear: ['bow'], speed: 2.4, y: (_x, z) => (z > 1.5 ? 0 : (1.5 - z) * .5), shrink: 1.2, fade: .5, tint: (s) => (s.z < 2.4 ? [1.15, .95, .75] : null) },
  more: { belt: [1, BELT], post: [2, [11.0, .3, 11.8, 1.0]] },
  shell: (k) => ({ trim: k.by('#8a5f3e', '#74492c', '#643c26'), floor: k.by('#b98a5c', '#b07c4c', '#a86f42'), wall: k.by('#a9784c', '#9c683e', '#8f5a36'), wallT: T.log }),
  paint: (k) => ({ body: k.by('#9a6a42', '#8a4a32', '#7c2f2a'), top: k.by('#c79a66', '#b98654', '#c08a52'), tt: T.wood, panel: k.by('#a87848', '#3f7a52', '#2f6b48'), trim: C.brass }),
  tops: {
    judge({ b, L }, x, y, z) { b.box(x - .15, y, z, 1.4, .03, .6, '#fbf3dc', 0); b.cyl(x + .55, y + .02, z - .3, .09, .09, .62, '#fbf3dc', 0, 10, { x: Math.PI / 2 }); b.box(x - .15, y - .75, z + .44, .5, .8, .03, '#fbf3dc', 0); for (let i = 0; i < 4; i++) b.box(x - .55 + i * .24, y + .035, z, .14, .01, .4, '#a5493a', 0); if (L > 1) { b.lathe(x + .95, y, z, [[0, 0], [.14, 0], [.15, .26], [0, .24]], '#c8402f', 0, 10); b.cyl(x + .95, y + .22, z, .12, .12, .06, '#fffaf0', 0, 10); } },
    a(k, x, y, z) { k.gift(x + .25, y, z, .42, GIFT[1], '#f0c25e'); k.b.cyl(x - .35, y, z, .1, .1, .3, '#c8402f', 0, 10, { z: Math.PI / 2 }); },
    b(k, x, y, z) { k.b.papers(x - .25, y, z, .4, .2 + k.L * .08, .4, 1); k.b.papers(x + .3, y, z, .36, .15, .36, 2); },
    c(k, x, y, z) { k.sack(11.45, 2.9, .75, '#5a5058', '#c8402f'); k.b.lathe(x, y, z, [[0, 0], [.2, 0], [.26, .22], [0, .18]], '#6d6a6a', T.metal, 10); for (const [u, v] of [[-.08, 0], [.1, .05], [0, -.08]]) k.b.ball(x + u, y + .24, z + v, .11, '#2b2428', 0, {}, 6); },
    d({ b, L }, x, y, z) { for (let i = 0; i < 1 + L; i++) b.box(x - .5 + i * .32, y + (i % 2) * .02, z, .28, .28, .28, '#bfe6f6', 0, { y: i * .4 }); },
  },
  rope: ['#c9a873', '#3f7a48', '#c8402f'], post: (k) => (x, z) => { k.b.cyl(x, 0, z, .24, .2, .1, C.brass, k.L === 1 ? T.wood : T.metal, 10); if (k.L === 1) { k.b.cyl(x, .1, z, .07, .07, 1.0, '#b98654', T.wood, 8); k.b.ball(x, 1.16, z, .11, '#c8402f', 0); } else { k.b.cyl(x, .1, z, .075, .075, .95, '#fff4ea', 0, 8); for (let i = 0; i < 4; i++) k.b.cyl(x, .18 + i * .24, z, .085, .085, .1, '#d8443a', 0, 8); k.b.ball(x, 1.15, z, .13, C.brass, T.metal); } },
  lamps: { 1: [[8.8, 4.5, 1.6]], 2: [[4.4, 4.6, 1.8], [9.4, 4.5, 1.8]], 3: [[4.4, 4.6, 1.8], [9.4, 4.5, 1.8]], shade: 'lantern' },
  dress(k) {
    const { b, bare, L, foot } = k, brick = '#a5563f';
    // the hearth and its chimney: the way out
    b.box(FX - 1.12, 0, .6, .42, 2.0, 1.2, brick, T.brick); b.box(FX + 1.12, 0, .6, .42, 2.0, 1.2, brick, T.brick); b.box(FX, 0, .12, 1.9, 2.0, .2, '#4a2a22', T.brick); b.box(FX, 2.0, .6, 2.9, .24, 1.4, k.by('#8a5f3e', '#74492c', '#643c26'), T.wood); b.box(FX, 2.24, .45, 2.0, 3.2, .9, brick, T.brick);
    for (const s of [-.35, .35]) { b.cyl(FX + s, -.38, .5, .11, .11, 1.1, '#6b4128', T.wood, 8, { z: Math.PI / 2, y: s }); }
    for (let i = 0; i < k.by(2, 4, 5); i++) { const x = FX - 1.0 + i * (2.0 / k.by(1, 3, 4)), c = ['#c8402f', '#3f8a5c', '#e0a844'][i % 3]; b.box(x, 1.5, 1.32, .2, .5, .1, c, 0); b.box(x + .07, 1.42, 1.32, .32, .16, .1, c, 0); b.box(x, 1.92, 1.33, .25, .12, .13, '#fffaf0', 0); }
    k.candle(FX - .9, 2.24, 1.0, .3); k.candle(FX + .9, 2.24, 1.0, .3); { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.ball(FX + Math.cos(a) * .48, 3.55 + Math.sin(a) * .48, .98, .16, i % 2 ? '#3f7a48' : '#4f9158', 0, {}, 7); } b.ball(FX, 3.08, 1.1, .14, '#c8402f', 0); }
    // the tree
    const h = k.by(3.4, 4.6, 5.0), r = k.by(1.0, 1.35, 1.5); k.fir(TREE, 0, .95 - .25, h, r, 5);
    for (let i = 0; i < k.by(14, 30, 44); i++) { const u = (i + .5) / k.by(14, 30, 44), a = i * 2.4, q = r * (1.02 - u * .86), y = h * .24 + u * h * .7; if (Math.sin(a) > -.35) { if (i % 3) bare.ball(TREE + Math.cos(a) * q, y, .7 + Math.sin(a) * q, .06, ['#ffe08a', '#ff9a7a', '#9ae0ff'][i % 3], T.glow, {}, 6); else b.ball(TREE + Math.cos(a) * q, y, .7 + Math.sin(a) * q, .12, GIFT[i % 4], 0, {}, 8); } }
    { const y = h + .12; for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * TAU / 5; bare.box(TREE + Math.cos(a) * .15, y + Math.sin(a) * .15 - .09, .72, .3, .18, .08, '#ffd35c', T.glow, { z: a }); } }
    // the belt
    const [x0, z0, x1, z1] = foot.belt, mx = (x0 + x1) / 2; for (const x of [x0 + .08, x1 - .08]) { b.box(x, .5, (z0 + z1) / 2, .14, .2, z1 - z0, k.by('#9a7a58', '#6d6a6a', C.brass), L === 1 ? T.wood : T.metal); for (const z of [z0 + .2, (z0 + z1) / 2, z1 - .2]) b.box(x, 0, z, .14, .5, .14, '#5a4a46', 0); } bare.box(mx, .56, (z0 + z1) / 2, x1 - x0 - .2, .08, z1 - z0, '#4a4248', 0); for (let i = 0; i < 13; i++) b.cyl(mx, .12, z0 + .2 + i * .38, .07, .07, .95, '#7d7478', T.metal, 6, { z: Math.PI / 2 }); b.box(mx, .5, z0 - .12, 1.3, 1.5, .3, '#c8402f', 0); bare.box(mx, .66, z0 + .04, .95, .95, .03, '#3a2422', 0);
    // gift shelves on the right of the back wall, and the post box
    if (L > 1) { for (const y of [2.6, 3.7]) { b.box(9.9, y, .24, 2.9, .1, .46, '#74492c', T.wood); for (let i = 0; i < 5; i++) k.gift(8.75 + i * .57, y + .1, .26, .34 + (i % 2) * .08, GIFT[(i + (y > 3 ? 2 : 0)) % 5], i % 2 ? '#fff4ea' : '#f0c25e', 0, .7 + (i % 3) * .15); } const o = foot.post, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2; b.cyl(x, 0, z, .36, .36, 1.5, '#c8402f', 0, 16); b.cyl(x, 1.5, z, .42, .3, .18, '#a83428', 0, 16); b.box(x, 1.15, z + .34, .34, .08, .06, '#2b2024', 0); candy(k, 4.55, .3, 5.2); candy(k, 8.35, .25, 5.2); }
    k.gift(5.75, 0, 1.0 - .55, .5, GIFT[0], '#f0c25e'); if (L > 1) k.gift(7.95, 0, .5, .56, GIFT[2], '#fff4ea', .3);
    if (L === 1) k.picture('window', 9.3, 3.5, 0, 1.3, 1.6, 'z', '#74492c');
    k.picture('window', 0, 3.4, 3.2, 1.6, 1.9, 'x', '#74492c'); if (L > 1) k.picture('window', 0, 3.4, 7.4, 1.6, 1.9, 'x', '#74492c');
    for (let i = 0; i < k.by(2, 4, 4); i++) { const x = .25 + i * k.by(5.8, 2.9, 2.9), w = k.by(5.8, 2.9, 2.9); k.garland([x, 5.15, .5], [x + w, 5.15, .5], .45); if (L > 1) k.bulbs([x, 5.0, .7], [x + w, 5.0, .7], 9, ['#ffe08a'], .5); }
    if (L > 1) { k.garland([.35, 5.1, .5], [.35, 5.1, 5], .5); k.garland([.35, 5.1, 5], [.35, 5.1, 9.8], .5); k.bulbs([.45, 4.9, .5], [.45, 4.9, 9.8], 18, ['#ffe08a', '#ff8a7a', '#8fe0a0'], .4); k.rug(3.7, 4.0, 1.6, 1.3, '#9c3a30'); }
    k.rug(5.2, 6.1, 1.4, 1.1, k.by('#8f6a45', '#9c3a30', '#2f6b48')); k.sack(4.3, .55, .7); if (L > 2) { k.sack(10.6, 8.0 - .4, .8); k.b.papers(10.6, .95, 7.6, .3, .1, .3, 2); }
  },
  look: {
    floor: { 1: 0, 2: 0, 3: 0 }, hemi: ['#ffe6c4', '#8a5f48', 1.75], sun: ['#ffcf90', 1.45], lamp: { color: '#ffb968', k: .8 }, pools: [[FX, .9, 1.5, 4.4, '#ff7a2a', 1.3], [TREE, 2.4, 1.8, 3.6, '#ffdc8a', .6]], motes: [1, .85, .5],
    ram: head('#c8402f', C.brass, '#2f6b48', C.brass),
    window: [.2, 3.4, 3.2, 1.5, 1.8, 'x'],
    parts: () => {
      const [x0, z0, x1, z1] = BELT, out: Part[] = [];
      for (let i = 0; i < 4; i++) out.push({ at: [(x0 + x1) / 2, .64, z0], build(b) { const s = .46 + (i % 2) * .1, c = GIFT[i], r = i % 2 ? '#fff4ea' : '#f0c25e'; b.box(0, 0, 0, s, s * .8, s, c, 0); b.box(0, 0, 0, s * 1.03, s * .81, .1, r, 0); b.box(0, 0, 0, .1, s * .81, s * 1.03, r, 0); for (const q of [-1, 1]) b.ball(q * .08, s * .88, 0, .08, r, 0, {}, 6); }, move(m, t) { const u = (t * .09 + i / 4) % 1; m.position.z = z0 + u * (z1 - z0 - .3); m.visible = u > .02; } });
      return out;
    },
    tint(x, z) { const f = near(x, z, FX, 1.4, 4.5); return [1.02 + f * .08, .95 - f * .02, .87 - f * .12]; },
    glow(g, t) { const f = 1 + Math.sin(t * 9) * .06 + Math.sin(t * 5.3) * .05; g(FX, .7, 1.0, 2.6 * f, 2.6 * f, 1, .52, .15, .7); g(FX, .05, 2.2, 3.6, 2.6, 1, .55, .2, .3 * f, 0, 1); g(TREE, 2.6, 1.4, 4.2, 5, 1, .84, .5, .22 + Math.sin(t * 2.2) * .05); },
    props(put, t) { put('flame', FX - .25, .18 + Math.sin(t * 9) * .04, .75, 1.05 + Math.sin(t * 11) * .08); put('flame', FX + .3, .12 + Math.sin(t * 8 + 1) * .04, .76, .85 + Math.sin(t * 13) * .08, { flip: true }); },
    life(dt, puff) { if (Math.random() < dt * 3) puff('ember', FX - .5 + Math.random(), .7, .9, 1, { v: .2, vy: 1.4, life: 1, s: .004, vr: 3, drag: .2 }); if (Math.random() < dt * 2) puff('star', TREE - 1 + Math.random() * 2, 1 + Math.random() * 3, 1.8, 1, { v: .1, vy: .2, life: 1, s: .005, vr: 2, drag: .2 }); },
    gone(_e, puff) { puff('star', FX, 1.4, 1.3, 9, { v: 2, vy: 3, life: .9, s: .01 }); puff('ember', FX, 1, 1.2, 8, { v: 1.6, vy: 3, life: .8, s: .008 }); puff('puff', FX, 1.2, 1.3, 3, { v: .8, vy: 1.6, life: .7, s: .009, grow: .01 }); },
    signs(p) { p.cell('window', 0, 0, 320, 380, (w, h) => { p.fade(w, h, '#22306a', '#4a5fa0', '#a9b8dc'); p.dot(230, 80, 34, '#fff3c4'); for (let i = 0; i < 26; i++) p.dot((i * 83) % 320, (i * 57) % 300, 3 + i % 4, '#ffffff'); p.shape('#eef4ff', 0, () => { p.x.moveTo(0, 380); p.x.lineTo(0, 310); p.x.quadraticCurveTo(100, 270, 180, 316); p.x.quadraticCurveTo(260, 350, 320, 300); p.x.lineTo(320, 380); }); p.shape('#2f5a4a', 0, () => { p.x.moveTo(60, 320); p.x.lineTo(95, 210); p.x.lineTo(130, 320); }); p.bars(w, h, 2, 3, '#74492c', 13); }); },
  },
});
