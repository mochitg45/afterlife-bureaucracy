import { C, T, type Kit } from '../../kit';
import type { Part } from '../../recipe';
import { head, near } from '../common';
import { backdrop, stage } from './stage';

/** Summer: the desk has moved to the beach. The approved jump off the jetty with a swim ring on. */
const board = ({ b }: Kit, x: number, z: number, c: string, c2: string, ry = 0) => { b.ball(x, 1.35, z, .42, c, 0, { sy: 3.2, sz: .2, y: ry, z: .08 }, 14); b.box(x, .3, z + .07, .1, 2.1, .06, c2, 0, { y: ry, z: .08 }); };
export default stage({
  id: 'event-summer', base: 'drop',
  crew: {
    'sm-mermaid': ['a', { say: 'b_ok', every: 4, puff: [1.5, 1.3, 2.7] }],
    'sm-crab': ['judge', { say: 'b_clip', every: 3, puff: [5.4, 1.5, 4.9] }],
    'sm-surfer': ['b', { say: 'b_star', every: 5 }],
    'sm-sun': ['c', { say: 'b_coffee', every: 6, jolt: 'sun', for: 2.5 }],
    'sm-lifeguard': ['d', { say: 'b_drop', every: 5, carry: 'paper' }],
  },
  exit: { wear: ['ring'], speed: 2.3, y: (x) => { if (x < 8.5) return 0; if (x < 9.15) return .5; const u = (x - 9.15) / 1.45; return Math.max(-.45, .5 + 2.6 * u - 4.6 * u * u); }, fade: .35 },
  more: { palmA: [1, [.1, .1, .7, .7]], palmB: [2, [11.3, .1, 11.9, .7]], hutA: [2, [4.2, 2.45, 4.4, 2.65]], hutB: [2, [6.0, 2.45, 6.2, 2.65]], castle: [2, [.1, 9.0, 1.0, 9.9]], cooler: [3, [9.0, 3.6, 9.9, 4.2]] },
  shell: () => ({ trim: '#e2bf86', trimT: 0, floor: '#f6dca6', back: false, left: false, hole: [9.2, 6.3, 11.7, 9.2] }),
  paint: (k) => ({ body: k.by('#c0a07a', '#7fa8a8', '#5f9fa8'), top: k.by('#d8b98a', '#e0b27a', '#d99a5c'), tt: T.wood, panel: k.by('#b0926c', '#a8cfc8', '#f0b070'), trim: k.by('#a8876a', '#e8d8b0', C.brass) }),
  tops: {
    judge({ b, L }, x, y, z) { for (let i = 0; i < L; i++) { b.ball(x - 1.4 + i * .42, y + .2, z, .2, '#8a5a3c', 0, {}, 9); b.cyl(x - 1.4 + i * .42, y + .34, z, .13, .13, .03, '#fffaf0', 0, 10); b.cyl(x - 1.34 + i * .42, y + .36, z, .02, .02, .28, ['#e2526d', '#5fa8e0', '#ffd04a'][i], 0, 5, { z: -.3 }); } b.papers(x + .15, y, z, .5, .12, .5, 1); },
    a({ b }, x, y, z) { b.cyl(x + .3, y, z, .2, .26, .36, '#e2526d', 0, 12); b.papers(x - .3, y, z, .4, .14, .36, 1); },
    b({ b, L }, x, y, z) { b.papers(x - .25, y, z, .4, .1, .36, 1); if (L > 1) b.lathe(x + .3, y, z, [[0, 0], [.1, 0], [.12, .3], [.05, .4], [0, .42]], '#5fc0b8', 0, 9); },
    c({ b, L }, x, y, z) { for (let i = 0; i < 1 + L; i++) { const u = x - .5 + i * .34; b.cyl(u, y, z, .1, .13, .34, ['#ffb04a', '#ff7aa2', '#8fe0a0', '#ffe08a'][i], T.glow, 10); b.cyl(u + .05, y + .3, z, .015, .015, .24, '#fff', 0, 4, { z: -.3 }); } },
    d({ b }, x, y, z) { b.box(x - .4, y, z, .5, .3, .34, '#fffaf0', 0); b.box(x - .4, y + .1, z + .18, .22, .07, .02, '#d8443a', 0); b.box(x - .4, y + .03, z + .18, .07, .21, .02, '#d8443a', 0); b.papers(x + .35, y, z, .4, .1, .36, 1); },
  },
  rope: ['#d8c090', '#f3e6c4', '#ff9a7a'], post: (k) => (x, z) => { k.b.cyl(x, 0, z, .1, .09, 1.05, '#a87b4c', T.wood, 8); k.b.cyl(x, .84, z, .115, .115, .14, '#f3e6c4', 0, 8); if (k.L > 1) k.b.ball(x, 1.13, z, .11, k.L > 2 ? '#ff9a7a' : '#f3e6c4', 0, { sy: .7 }, 8); }, crane: '#a87b4c', lamps: {},
  dress(k, [x0, z0, x1, z1]) {
    const { b, bare, L, foot } = k, px = (x0 + x1) / 2, pz = (z0 + z1) / 2, wood = k.by('#b08a62', '#b98f64', '#c4935f');
    backdrop(k, 'sea');
    // the lagoon, and the jetty
    bare.box(px, -.62, pz, x1 - x0, .1, z1 - z0, '#4fc4cc', T.glow); bare.box(px, -.55, z0 - .05, x1 - x0, .5, .1, '#d9b27a', 0); bare.box(x0 - .05, -.55, pz, .1, .5, z1 - z0, '#cfa56c', 0); for (const [x, z, w] of [[10, 7.1, .8], [11, 8.3, .9], [10.3, 8.7, .6]]) bare.box(x, -.51, z, w, .01, .07, '#dffaf6', T.glow);
    for (let i = 0; i < 20; i++) { const u = i / 20 * 4, s = Math.floor(u), f = u - s, x = s === 0 ? x0 + f * (x1 - x0) : s === 1 ? x1 : s === 2 ? x1 - f * (x1 - x0) : x0, z = s === 0 ? z0 : s === 1 ? z0 + f * (z1 - z0) : s === 2 ? z1 : z1 - f * (z1 - z0); if (!(s === 3 && Math.abs(z - 6.9) < .5)) b.ball(x, .04, z, .17 + (i % 3) * .05, ['#e8cfa0', '#c9b79a', '#f0dcb4'][i % 3], 0, { sy: .7 }, 7); }
    for (const x of [8.55, 9.5]) for (const z of [6.68, 7.12]) b.cyl(x, x > 9 ? -.6 : 0, z, .06, .06, x > 9 ? 1.0 : .4, '#8a6a48', T.wood, 7); for (let i = 0; i < 6; i++) b.box(8.5 + i * .24, .38, 6.9, .2, .1, .64, wood, T.wood);
    // a thatched bar behind the counter
    const c = [0, 2.7], hx = 5.2; if (L > 1) { for (const x of [4.3, 6.1]) b.cyl(x, 0, 2.55, .08, .08, 3.4, '#a87b4c', T.wood, 8); for (let i = 0; i < 7; i++) b.box(hx - 1.15 + i * .38, 3.35, c[1] + .05, .42, .14, 1.5, i % 2 ? '#d8b46a' : '#c9a052', T.wood, { x: .35, z: (i % 3 - 1) * .03 }); k.bulbs([hx - 1.2, 3.3, c[1] + .8], [hx + 1.3, 3.3, c[1] + .8], 9, ['#ffe08a', '#ff9a7a', '#8fe0ff'], .2); }
    k.palm(.45, .45, k.by(3.2, 3.9, 4.2)); if (foot.palmB) k.palm(11.6, .4, 3.7);
    board(k, 3.0, .45, '#ff8f7a', '#fff6e4'); if (L > 1) { board(k, 3.95, .5, '#5fc0c8', '#ffe08a', .15); board(k, 4.85, .45, '#ffd35c', '#e2526d', -.1); }
    // parasol over the back desk, lifeguard chair, castle, starfish
    if (foot.desk_c) { b.cyl(9.1, 0, .75, .05, .05, 3.6, '#fffaf0', 0, 8); b.lathe(9.1, 3.35, .75, [[1.35, 0], [.9, .34], [.4, .55], [0, .62]], '#ff8f7a', 0, 10); for (let i = 0; i < 5; i++) b.tube([[9.1, 3.98, .75], [9.1 + Math.cos(i * 1.256) * .9, 3.72, .75 + Math.sin(i * 1.256) * .9], [9.1 + Math.cos(i * 1.256) * 1.36, 3.37, .75 + Math.sin(i * 1.256) * 1.36]], .06, '#fffaf0', 0, 5, 5); }
    if (foot.castle) { const x = .55, z = 9.45; b.box(x, 0, z, .8, .34, .7, '#e6c584', 0); for (const [u, v, h] of [[-.28, -.2, .7], [.28, -.2, .62], [0, .1, .8]]) { b.cyl(x + u, 0, z + v, .16, .14, h, '#ecd096', 0, 8); b.cyl(x + u, h, z + v, .17, 0.02, .2, '#d9b06a', 0, 8); } b.cyl(x, 1.0, z + .1, .012, .012, .3, C.ink, 0, 4); b.box(x + .1, 1.18, z + .1, .2, .13, .02, '#e2526d', 0); }
    if (foot.cooler) { const o = foot.cooler; b.rect(o, 0, .55, '#5fa8e0', 0); b.box((o[0] + o[2]) / 2, .55, (o[1] + o[3]) / 2, .94, .12, .64, '#fffaf0', 0); }
    for (let i = 0; i < k.by(4, 9, 14); i++) { const x = (i * 4.37) % 8 + .5, z = (i * 2.91) % 9.4 + .8; if (i % 3) b.ball(x, .03, z, .1, ['#fff0e0', '#ffc8b0'][i % 2], 0, { sy: .5 }, 7); else for (let j = 0; j < 5; j++) b.box(x + Math.cos(j * 1.256) * .09, .01, z + Math.sin(j * 1.256) * .09, .2, .05, .08, '#ff9a7a', 0, { y: -j * 1.256 }); }
    if (L > 1) k.rug(1.5, 4.0, 1.7, 1.0, '#5fc0b8'); if (L > 2) { k.rug(7.3, 6.3, 1.4, 1.1, '#ff9a7a'); k.bulbs([0, 4.9, .2], [6, 4.7, .2], 16, ['#ffe08a', '#ff9a7a', '#8fe0ff'], .6); k.bulbs([6, 4.7, .2], [12, 4.9, .2], 16, ['#ffe08a', '#ff9a7a', '#8fe0ff'], .6); }
  },
  look: {
    floor: { 1: 6, 2: 6, 3: 6 }, floor2: '#e6bf80', back: '#8fd8e4', walls: [0, 0], hemi: ['#fff6e0', '#d8b48a', 2.1], sun: ['#ffe2a8', 1.95], pools: [[10.2, 2.4, 1.4, 4, '#ffd070', .5]], motes: [1, .95, .8],
    ram: head('#ff8f7a', C.brass, '#a87b4c', '#a87b4c'),
    parts: () => [{ at: [5.6, 1.9, .3], build(b) { b.box(0, 0, 0, .8, .2, .3, '#8a5a3c', T.wood); b.cyl(0, .2, 0, .02, .02, .9, C.ink, 0, 4); b.box(.22, .35, 0, .42, .55, .02, '#fffaf0', 0); }, move(m, t) { m.position.set((t * .16) % 14 - 1, 1.72 + Math.sin(t * 1.3) * .04, .05); m.scale.setScalar(.7); m.rotation.z = Math.sin(t * 1.3) * .06; } }] satisfies Part[],
    tint(x, z) { const f = near(x, z, 10.4, 7.6, 2.5); return [1.04 - f * .06, 1.0, .92 + f * .1]; },
    glow(g, t, s) { g(6.4, 1.9, .1, 6, 2.4, 1, .75, .4, .3); for (let i = 0; i < 4; i++) g(9.7 + i * .5, -.45, 6.9 + ((i * 1.7) % 2), .7 + Math.sin(t * 2 + i * 2) * .3, .16, 1, 1, .95, .5, 0, 1); if (s.jolt.sun) g(10.2, 1.7, 1.3, 4.6, 4.6, 1, .85, .35, .55); },
    life(dt, puff) { if (Math.random() < dt * .9) puff('puffball', 9.6 + Math.random() * 1.7, -.4, 6.8 + Math.random() * 2, 1, { v: .1, vy: .7, life: 1.6, s: .006, grow: .004, vr: 0, drag: .2 }); },
    gone(e, puff) { puff('drop', e.x, -.3, e.z, 14, { v: 2.2, vy: 4.6, g: 10, life: .8, s: .011 }); puff('puffball', e.x, -.2, e.z, 5, { v: 1.2, vy: 1.4, life: .8, s: .01 }); },
    signs(p) { p.cell('sea', 0, 0, 1024, 480, (w, h) => { p.fade(w, h, '#7fd4e6', '#ffd9b0', '#ffb890'); p.dot(560, 262, 46, '#fff2b0'); p.dot(560, 262, 74, 'rgba(255,240,170,.35)'); for (const [a, y, s] of [[160, 90, .8], [700, 60, 1], [900, 130, .6]]) for (let i = 0; i < 5; i++) p.dot(a + i * 34 * s, y + (i % 2) * 12, 26 * s, '#fff2e4'); p.x.fillStyle = '#3fb4c4'; p.x.fillRect(0, 280, w, 200); p.x.fillStyle = '#58c8d0'; p.x.fillRect(0, 330, w, 150); p.x.fillStyle = '#8ae0dc'; p.x.fillRect(0, 392, w, 90); p.x.strokeStyle = 'rgba(255,255,255,.75)'; p.x.lineWidth = 5; for (let i = 0; i < 26; i++) { const a = (i * 137) % 1000, y = 296 + (i * 23) % 130; p.x.beginPath(); p.x.moveTo(a, y); p.x.quadraticCurveTo(a + 22, y - 9, a + 46, y); p.x.stroke(); } p.shape('#6fa860', 0, () => { p.x.moveTo(760, 282); p.x.quadraticCurveTo(840, 200, 940, 282); }); p.x.fillStyle = '#fff6e0'; p.x.fillRect(0, 430, w, 8); p.x.fillStyle = '#f6dca6'; p.x.fillRect(0, 438, w, 50); }); },
  },
});
