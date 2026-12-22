import * as THREE from 'three';
import { arch, C, T, type Builder } from '../../kit';
import type { Part } from '../../recipe';
import { head, near } from '../common';
import { stage } from './stage';

/** Valentine: the love-letter sorting hall. Pipes hiss overhead, and whoever is approved goes up on a heart balloon. */
const heart = (b: Builder, x: number, y: number, z: number, s: number, c: string, t = 0) => { for (const q of [-1, 1]) b.ball(x + q * s * .42, y + s * .3, z, s * .5, c, t, { sz: .45 }, 10); b.add(new THREE.ConeGeometry(s * .84, s * 1.05, 14), b.mat(x, y - s * .38, z, { x: Math.PI, sz: .45 }), c, t); };
const PIPE = '#f2b3bd';
export default stage({
  id: 'event-valentine', base: 'centre',
  crew: {
    'vl-heart': ['a', { say: 'b_heart', every: 4 }],
    'vl-cupid': ['judge', { say: 'b_heart', every: 4, jolt: 'arrow', for: 1 }],
    'vl-dove': ['b', { every: 4, carry: 'env', puff: [3.7, 1.4, 2.6], say: 'b_ok' }],
    'vl-chocolatier': ['c', { say: 'b_gift', every: 5, kind: 'drop', puff: [8.4, 1.3, 2.6] }],
    'vl-matchmaker': ['d', { say: 'b_clip', every: 5, jolt: 'match', for: 2 }],
  },
  exit: { wear: ['balloon'], speed: 1.9, y: (_x, z) => Math.max(0, 5 - z) ** 1.35 * .42, fade: 1, tint: () => [1.04, .97, .98] },
  more: { vaseA: [2, [4.0, .1, 4.5, .6]], vaseB: [2, [7.5, .1, 8.0, .6]], sofa: [3, [.2, 7.2, 1.3, 9.2]] },
  shell: (k) => ({ trim: k.by('#c9929a', '#b56a78', '#9c4a5e'), trimT: 0, floor: k.by('#efd9cf', '#fbe8e4', '#fdf0ee'), wall: k.by('#e9b9b6', '#e59fa8', '#d98494'), wallT: k.by(T.plaster, T.stripe, T.stripe), wains: [k.by('#d3979a', '#b9566a', '#a03f58'), k.by('#e6c4b4', C.brass, C.brass)] }),
  paint: (k) => ({ body: k.by('#c98f8a', '#b9566a', '#a03f58'), bt: 0, top: k.by('#e8c9b4', '#fbeeea', '#fff6f4'), panel: k.by('#dba8a2', '#d9788a', '#c65a74'), trim: C.brass }),
  tops: {
    judge({ b, L }, x, y, z) { for (let i = 0; i < 3; i++) { b.papers(x - 1.1 + i * .55, y, z, .42, .1 + ((i * 2 + L) % 3) * .1, .4, i); heart(b, x - 1.1 + i * .55, y + .16 + ((i * 2 + L) % 3) * .1, z + .1, .09, '#c8324e'); } b.cyl(x + .75, y, z, .16, .12, .3, '#fff6f4', 0, 10); for (let i = 0; i < 3; i++) b.ball(x + .67 + i * .09, y + .42 + (i % 2) * .08, z, .11, '#d8324e', 0, {}, 7); },
    a({ b, L }, x, y, z) { b.cyl(x - .3, y, z, .17, .2, .4, '#b98654', T.wood, 10); for (let i = 0; i < 2 + L; i++) { b.cyl(x - .38 + i * .07, y + .3, z, .015, .015, .5, '#8a5c38', 0, 4); heart(b, x - .38 + i * .07, y + .86, z, .07, '#d8324e'); } b.papers(x + .4, y, z, .3, .1, .3, 1); },
    b({ b }, x, y, z) { b.box(x, y, z, .7, .34, .38, '#c8324e', 0); b.box(x, y + .34, z, .74, .07, .42, '#a0243c', 0); b.box(x, y + .2, z + .2, .4, .05, .03, '#3a1a24', 0); },
    c({ b, L }, x, y, z) { heart(b, x - .22, y + .1, z + .05, .3, '#8f2f45'); for (let i = 0; i < L; i++) b.cyl(x + .3 + (i % 2) * .1, y + i * .12, z, .19 - i * .03, .19 - i * .03, .12, ['#6b3a28', '#8a4f34', '#f3dcc0'][i], 0, 12); },
    d({ b, L }, x, y, z) { b.papers(x + .5, y, z, .5, .2 + L * .06, .5, 1); },
  },
  rope: ['#d9a5a0', '#d8586a', '#c8324e'], lamps: { 1: [[2.6, 4.4, 1.7]], 2: [[2.4, 4.4, 1.7], [9.6, 4.4, 1.7]], 3: [[2.4, 4.4, 1.7], [9.6, 4.4, 1.7]], bulb: '#ffd9c0' },
  dress(k, [, , , z1]) {
    const { b, bare, L, foot } = k, gold = k.by('#d8ae92', C.brass, C.brass);
    // steps to a tall window with a heart in it
    for (let i = 0; i < 2; i++) b.box(6, i * .24, (z1 - i * .5) / 2, 2.6 - i * .2, .24, z1 - i * .5, k.by('#ecd0c0', '#fdf3f0', '#ffffff'), 0); if (L > 1) bare.box(6, .49, .5, 1.3, .02, .9, '#c8324e', T.cloth);
    b.add(arch(2.3, 4.1, .24, .2), b.mat(6, .5, 0), gold, L === 1 ? T.wood : T.metal); k.signs.push(['window', 6, 2.55, .1, 2.3, 4.1, 'z']);
    // walls of little brass letterboxes
    for (const [x0, n] of [[.5, k.by(3, 5, 5)], [8.6, k.by(3, 5, 5)]]) for (let i = 0; i < n; i++) for (let j = 0; j < k.by(2, 3, 4); j++) { const x = x0 + i * .6 + .2, y = 2.1 + j * .62; b.box(x, y, .06, .54, .56, .14, k.by('#d9a58c', '#d8a24a', '#e0a844'), L === 1 ? T.wood : T.metal); heart(b, x, y + .3, .16, .1, '#c8324e'); }
    // glass pipes across the ceiling, with letters in them
    const run = (pts: [number, number, number][]) => { b.tube(pts, .17, PIPE, T.metal, 18, 8); for (const p of [pts[0], pts[pts.length - 1]]) b.ball(p[0], p[1], p[2], .23, gold, T.metal, {}, 9); };
    run([[.4, 5.0, 1.0], [2.4, 5.3, 1.1], [4.2, 4.9, 1.2], [4.4, 4.1, 1.2]]); if (L > 1) { run([[11.6, 5.0, 1.0], [9.8, 5.3, 1.1], [8.0, 5.0, 1.2], [7.7, 4.2, 1.2]]); run([[.3, 4.7, 2.0], [.35, 5.0, 4.4], [.3, 4.6, 6.6], [.4, 3.7, 7.2]]); }
    for (let i = 0; i < k.by(1, 3, 3); i++) { const z = .5 + i * 3.4; b.tube([[.2, 4.4, z], [.3, 3.9, z + 1.6], [.2, 4.4, z + 3.2]], .02, '#a03f58', 0, 8, 4); for (let j = 0; j < 5; j++) heart(b, .28, 4.4 - Math.sin((j + .5) / 5 * Math.PI) * .52 - .12, z + (j + .5) * .64, .15, j % 2 ? '#fff0f0' : '#d8324e'); }
    for (const n of ['vaseA', 'vaseB'] as const) if (foot[n]) { const x = (foot[n][0] + foot[n][2]) / 2; b.lathe(x, 0, .4, [[0, 0], [.2, 0], [.3, .4], [.16, .8], [.22, .95], [0, .9]], '#fff6f4', 0, 14); for (let i = 0; i < 7; i++) b.ball(x + Math.cos(i * 2.4) * .2, 1.12 + (i % 3) * .14, .4 + Math.sin(i * 2.4) * .16, .15, i % 3 ? '#d8324e' : '#ff9ab0', 0, {}, 7); }
    k.picture('lovers', 0, 2.95, 2.6, 1.3, 1.3, 'x', gold, L === 1 ? T.wood : T.metal);
    if (foot.sofa) { const o = foot.sofa, z = (o[1] + o[3]) / 2; b.box(.75, .1, z, 1.0, .4, 1.9, '#c8324e', T.cloth); b.box(.35, .1, z, .3, 1.15, 1.9, '#a0243c', 0); for (const s of [-1, 1]) b.box(.8, .1, z + s * .92, 1.0, .72, .2, '#a0243c', 0); heart(b, .7, .82, z, .26, '#ff9ab0'); }
    k.rug(6, 4.0, 1.4, 5.0, k.by('#d9a5a0', '#d8586a', '#c8324e'));
    for (let i = 0; i < k.by(8, 18, 30); i++) bare.ball((i * 4.37) % 11 + .5, .02, (i * 2.71) % 9.6 + .6, .09, i % 2 ? '#e8607a' : '#ff9ab0', 0, { sy: .2, sx: 1.3, y: i }, 6);
  },
  look: {
    floor: { 1: 1, 2: 5, 3: 5 }, floor2: '#e8b4b4', hemi: ['#fff0ee', '#c08a92', 1.95], sun: ['#ffd9c4', 1.5], lamp: { color: '#ffc0a0', k: .55 }, pools: [[6, 2.8, 1.4, 4.4, '#ffd0a0', .7]], motes: [1, .7, .75],
    ram: head('#c8324e', C.brass, '#a03f58', C.brass, 0),
    parts: () => [
      { at: [.7 + 2.6, 5.1, 1.35], build(b) { b.box(0, 0, 0, .34, .22, .05, C.paper, 0); b.ball(0, .11, .03, .05, '#c8324e', 0, {}, 6); }, move(m, t) { const u = (t * .4) % 1.6; m.visible = u < 1; m.position.set(.6 + u * 3.6, 5.05 + Math.sin(u * Math.PI) * .25, 1.36); } },
      { at: [10.4, 1.45, 3.5], build(b) { heart(b, -.2, .2, 0, .2, '#d8324e'); heart(b, .22, .2, 0, .2, '#ff9ab0'); }, move(m, t, s) { m.visible = !!s.foot.desk_d; m.scale.setScalar(s.jolt.match ? 1 + Math.abs(Math.sin(t * 7)) * .35 : 1); } },
    ] satisfies Part[],
    tint(x, z) { const f = near(x, z, 6, 1, 4); return [1.02 + f * .05, .95 + f * .02, .97]; },
    glow(g, t) { g(6, 2.8, .4, 4.2, 4.6, 1, .72, .6, .4 + Math.sin(t * 1.5) * .05); g(6, .05, 2.8, 3.4, 4, 1, .7, .6, .22, 0, 1); },
    props(put, t, s) { if (s.jolt.arrow) { const u = 1 - s.jolt.arrow; put('heart', 3.4 + u * 2.4, 2 + Math.sin(u * 3) * .6, 4.3, .6, { rot: u * 2 }); } for (let i = 0; i < 2; i++) { const u = (t * .12 + i * .5) % 1; put('heart', 3 + i * 6 + Math.sin(t + i) * .3, 1 + u * 3.6, 1.1, .4, { a: Math.sin(u * Math.PI) * .8, rot: Math.sin(t * 2 + i) * .2 }); } },
    gone(e, puff) { puff('heart', e.x, 4.3, .8, 9, { v: 2.4, vy: 1.6, life: 1, s: .012, vr: 1 }); },
    signs(p) {
      p.cell('window', 0, 0, 330, 590, (w, h) => { p.fade(w, h, '#ffb0a8', '#ffd3b0', '#fff0cc'); p.clouds(w, 470, '#ffe4e0', 1); p.dot(165, 400, 60, '#fff3c0'); p.x.save(); p.x.globalAlpha = .85; p.heart(165, 170, 92, '#e2526d', 10); p.x.restore(); p.x.strokeStyle = '#a03f58'; p.x.lineWidth = 11; for (const u of [82, 165, 248]) { p.x.beginPath(); p.x.moveTo(u, 290); p.x.lineTo(u, h); p.x.stroke(); } for (const v of [290, 390, 490]) { p.x.beginPath(); p.x.moveTo(0, v); p.x.lineTo(w, v); p.x.stroke(); } });
      p.cell('lovers', 350, 0, 260, 260, (w, h) => { p.x.fillStyle = '#fbe3da'; p.x.fillRect(0, 0, w, h); for (const [a, r] of [[85, -.12], [175, .12]]) { p.x.save(); p.x.translate(a, 140); p.x.rotate(r); p.shape('#eef8ff', 6, () => { p.x.arc(0, -10, 42, Math.PI, 0); p.x.lineTo(42, 70); p.x.lineTo(20, 52); p.x.lineTo(0, 72); p.x.lineTo(-20, 52); p.x.lineTo(-42, 70); p.x.closePath(); }); p.dot(-13, -8, 6, C.ink); p.dot(13, -8, 6, C.ink); p.x.restore(); } p.heart(130, 50, 24, '#d8324e', 5); });
    },
  },
});
