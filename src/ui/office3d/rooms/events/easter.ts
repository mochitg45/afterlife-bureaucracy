import * as THREE from 'three';
import { C, T, type Kit } from '../../kit';
import type { Part } from '../../recipe';
import { head, near } from '../common';
import { backdrop, stage } from './stage';

/** Easter: a glasshouse in blossom. The approved climb into the big egg and hatch as chicks. */
const EX = 2.4, EGGS = ['#f6b8cc', '#a9d8c8', '#c8b4ec', '#ffe08a', '#a8d0f2'], IRON = '#f7f4ea';
const egg = (b: Kit['b'], x: number, y: number, z: number, s: number, c: string, band?: string) => { b.ball(x, y, z, s, c, 0, { sy: 1.3 }, 12); if (band) b.cyl(x, y - s * .12, z, s * 1.0, s * 1.0, s * .24, band, 0, 14); };
export default stage({
  id: 'event-easter', base: 'left',
  crew: {
    'es-lamb': ['c', { say: 'b_clip', every: 5 }],
    'es-bunny': ['a', { say: 'b_egg', every: 3, puff: [5.4, 1.3, 2.6], carry: 'stack' }],
    'es-egg': ['b', { say: 'b_egg', every: 4, jolt: 'candle', for: 2 }],
    'es-chick': ['judge', { puff: [7.6, 1.5, 5.2], say: 'b_star', every: 4, jolt: 'peck', for: 1 }],
    'es-phoenix': ['d', { say: 'b_flame', every: 6, kind: 'kick', puff: [10.6, 1.4, 5.6] }],
  },
  exit: { wear: [], speed: 2.3, y: (_x, z) => Math.max(0, 2.6 - z) * .4, shrink: 1.6, fade: .4, baby: { at: [.95, .5, 3.6], from: ['chick'] } },
  more: { basket: [1, [.4, 3.1, 1.5, 4.0]], belt: [1, [.3, 5.4, 1.5, 9.9]], potA: [2, [11.1, .2, 11.9, 1.0]], bunny: [3, [11.0, 7.2, 11.9, 8.1]] },
  shell: (k) => ({ trim: k.by('#d8d2bd', '#eae6d6', '#f7f4ea'), trimT: 0, floor: k.by('#cfd0ae', '#cddcb4', '#dcecc8'), back: false, left: false }),
  paint: (k) => ({ body: k.by('#d9cba8', '#f2efe2', '#fbf9f0'), bt: k.by(T.wood, 0, 0), top: k.by('#c9b083', '#fbf8ee', '#ffffff'), panel: k.by('#c9b98f', '#bfe0c4', '#f6c9d8'), trim: k.by('#c9b083', '#e8b4c8', C.brass) }),
  tops: {
    judge({ b, L }, x, y, z) { b.papers(x - 1.0, y, z, .5, .1 + L * .07, .5, 1); for (let i = 0; i < 2 + L; i++) egg(b, x - .3 + i * .3, y + .18, z, .13, EGGS[i], EGGS[(i + 2) % 5]); },
    a({ b }, x, y, z) { for (let i = 0; i < 4; i++) b.box(x + .25, y + i * .11, z, .55 - i * .04, .1, .38, EGGS[i], 0, { y: i * .15 }); },
    b({ b }, x, y, z) { b.lathe(x + .3, y, z, [[0, 0], [.13, 0], [.05, .05], [.04, .16], [.12, .22], [0, .2]], C.brass, T.metal, 10); egg(b, x + .3, y + .38, z, .16, EGGS[2], '#ffe08a'); b.papers(x - .3, y, z, .3, .1, .36, 1); },
    c({ b }, x, y, z) { b.lathe(x, y, z, [[0, 0], [.26, 0], [.34, .18], [.3, .18], [0, .08]], '#cf9d5c', T.wood, 12); for (const u of [-.12, .12]) egg(b, x + u, y + .2, z, .12, '#fffaf0'); },
    d({ b, bare }, x, y, z) { b.lathe(x - .3, y, z, [[0, 0], [.2, 0], [.08, .06], [.08, .14], [.3, .3], [0, .22]], C.brass, T.metal, 12); bare.ball(x - .3, y + .4, z, .14, '#ff9a34', T.glow, { sy: 1.7 }, 8); b.papers(x + .4, y, z, .4, .24, .4, 2); },
  },
  rope: ['#d8cba0', '#a9d8b4', '#f0a0bc'], lamps: { 3: [[8.8, 4.7, 1.8]], shade: 'ring' },
  dress(k) {
    const { b, bare, L, foot, D } = k, iron = k.by('#c9c4ae', IRON, IRON);
    backdrop(k, 'garden');
    // the ribs of the glasshouse
    for (let i = 0; i <= 6; i++) b.box(i * 2, 0, .02, .12, 5.4, .14, iron, 0); for (const y of [0, 1.4, 5.3]) b.box(6, y, .02, 12, .13, .16, iron, 0); for (let i = 0; i <= 5; i++) b.box(.02, 0, i * 2.16, .14, 5.4, .12, iron, 0); for (const y of [0, 1.4, 5.3]) b.box(.02, y, D / 2, .16, .13, D, iron, 0);
    for (let i = 0; i < 6; i++) b.add(new THREE.TorusGeometry(.94, .05, 5, 14, Math.PI), b.mat(i * 2 + 1, 3.9, .05), iron, 0); for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(1.0, .05, 5, 14, Math.PI), b.mat(.05, 3.9, i * 2.16 + 1.08, { y: Math.PI / 2 }), iron, 0);
    // the big egg, with a door in it, on a nest
    b.lathe(EX, 0, .85, [[0, 0], [1.1, 0], [1.3, .3], [1.15, .5], [0, .4]], '#cf9d5c', T.wood, 20); egg(b, EX, 1.75, .7, 1.1, k.by('#f3d9dc', '#f6b8cc', '#f6b8cc')); b.add(new THREE.TorusGeometry(1.09, .1, 6, 28), b.mat(EX, 2.05, .7, { x: Math.PI / 2 }), '#8fd0b8', 0); b.add(new THREE.TorusGeometry(.9, .09, 6, 28), b.mat(EX, 2.52, .7, { x: Math.PI / 2 }), '#ffe08a', 0); bare.ball(EX, 1.35, 1.42, .5, '#fff3c0', T.glow, { sy: 1.25, sz: .55 }, 14); b.add(new THREE.TorusGeometry(.5, .07, 6, 20), b.mat(EX, 1.35, 1.66, { sy: 1.25 }), k.by('#b98654', C.brass, C.brass), T.metal);
    { const [x0, z0, x1, z1] = foot.basket, x = (x0 + x1) / 2, z = (z0 + z1) / 2; b.lathe(x, 0, z, [[0, 0], [.38, 0], [.5, .32], [.44, .36], [0, .34]], '#cf9d5c', T.wood, 14); b.ball(x, .36, z, .4, '#ffe9a8', 0, { sy: .35 }); }
    // the egg belt
    { const [x0, z0, x1, z1] = foot.belt, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; for (const x of [x0 + .08, x1 - .08]) { b.box(x, .46, mz, .14, .24, z1 - z0, k.by('#c9b083', '#f2efe2', '#fbf9f0'), 0); for (const z of [z0 + .2, mz, z1 - .2]) b.box(x, 0, z, .14, .46, .14, k.by('#c9b083', '#e8b4c8', C.brass), 0); } bare.box(mx, .52, mz, x1 - x0 - .2, .08, z1 - z0, '#fffaf0', 0); b.cyl(mx, -.02, z1 - .1, .14, .14, 1.2, '#e8b4c8', 0, 10, { z: Math.PI / 2 }); }
    // flowers on stands along the back, blossom above
    const tulips = (x: number, y: number, z: number, n: number) => { b.box(x, y, z, n * .22 + .16, .26, .3, ['#e2a07a', '#9cc8d8', '#f0c25e'][n % 3], 0); for (let i = 0; i < n; i++) { const u = x - n * .11 + .11 + i * .22; b.cyl(u, y + .24, z, .02, .02, .34, '#6fae5c', 0, 5); b.ball(u, y + .64, z, .1, EGGS[(i + n) % 5], 0, { sy: 1.35 }, 7); } };
    for (const [x, y] of k.by([[4.6, 1.5], [9.2, 1.5]], [[4.6, 1.5], [6.6, 1.5], [8.8, 1.5], [10.4, 2.6]], [[4.6, 1.5], [6.6, 1.5], [8.8, 1.5], [5.6, 2.7], [8.0, 2.7], [10.4, 2.6]]) as [number, number][]) { b.box(x, y - .08, .24, 1.3, .08, .44, iron, 0); tulips(x, y, .26, 4 + (Math.round(x) % 2)); }
    for (let i = 0; i < k.by(8, 24, 40); i++) { const back = i % 2, u = ((i * .377) % 1) * 11.6; b.ball(back ? u : .25, 4.95 + ((i * 7) % 5) * .13, back ? .3 : u * .9, .2 + (i % 3) * .05, i % 3 ? '#ffc0d9' : '#ff9ec4', 0, {}, 7); } if (L > 1) { b.tube([[0, 5.2, .3], [3, 5.0, .35], [6, 5.25, .3], [9.4, 5.0, .35]], .06, '#8a6048', T.wood, 12); b.tube([[.25, 5.1, .4], [.3, 4.95, 4], [.25, 5.15, 8]], .06, '#8a6048', T.wood, 10); }
    if (foot.potA) k.plant(11.5, .6, 1.3, '#e8b4c8');
    if (foot.bunny) { const x = 11.45, z = 7.7, c = '#6fae5c'; b.lathe(x, 0, z, [[0, 0], [.32, 0], [.4, .4], [0, .4]], '#e2a07a', 0, 12); b.ball(x, .7, z, .36, c, 0, {}, 9); b.ball(x, 1.22, z, .27, c, 0, {}, 9); for (const s of [-1, 1]) b.ball(x + s * .13, 1.65, z, .1, c, 0, { sy: 2.6, z: -s * .15 }, 8); }
    k.rug(3.6, 4.6, 1.5, 1.2, k.by('#c9d8a8', '#bfe0c4', '#f6c9d8')); for (let i = 0; i < k.by(8, 18, 30); i++) bare.ball((i * 4.37) % 11 + .5, .02, (i * 2.71) % 9.6 + .6, .08, i % 2 ? '#ffc0d9' : '#ffe3ee', 0, { sy: .2, sx: 1.4, y: i }, 6);
  },
  look: {
    floor: { 1: 8, 2: 8, 3: 5 }, floor2: '#a3bd8c', back: '#dff0d2', walls: [0, 0], hemi: ['#fbfff0', '#a4bc8c', 1.95], sun: ['#fff0c4', 1.75], lamp: { color: '#ffe8b0', k: .4 }, pools: [[EX, 1.6, 2.0, 3.4, '#fff0a8', .6]], motes: [1, .9, .75],
    ram: head('#f0a0bc', C.brass, '#a9d8c8', C.brass, 0),
    parts: () => {
      const out: Part[] = [];
      for (let i = 0; i < 6; i++) out.push({ at: [.9, .84, 5.5], build(b) { egg(b, 0, 0, 0, .2, EGGS[i % 5], EGGS[(i + 2) % 5]); }, move(m, t) { const u = (t * .07 + i / 6) % 1; m.position.set(.72 + (i % 2) * .36, .84, 5.6 + u * 4.0); m.rotation.x = u * 6; } });
      return out;
    },
    tint(x, z) { const f = near(x, z, EX, 1.4, 4); return [1.02, 1.01 + f * .02, .95]; },
    glow(g, t, s) { const k = s.leaving.some((x) => x.left < 2) || s.babies.some((b) => b.t < .7) ? .8 : .32 + Math.sin(t * 2) * .06; g(EX, 1.5, 1.9, 2.8, 3, 1, .92, .55, k); g(6, .05, 4.5, 9, 4, 1, 1, .8, .12, 0, 1); if (s.jolt.candle) g(8.0, 1.5, 2.8, 1.2, 1.4, 1, .85, .5, .7); },
    props(put, t) { for (let i = 0; i < 3; i++) { const a = t * .5 + i * 2.1; put('petal', 6 + Math.sin(a) * (3 + i), 2.2 + Math.sin(a * 2.3) * .4, 2 + i * 2 + Math.cos(a) * .6, .36 + Math.abs(Math.sin(t * 9 + i)) * .18, { rot: Math.sin(a) }); } },
    life(dt, puff) { if (Math.random() < dt * 1.6) puff('petal', Math.random() * 11, 5, .6 + Math.random() * 6, 1, { v: .4, vy: -.6, life: 5, s: .007, vr: 1.5, drag: 0 }); },
    gone(_e, puff) { puff('star', EX, 1.8, 1.7, 12, { v: 2.8, vy: 1.8, life: .8, s: .01 }); },
    signs(p) { p.cell('garden', 0, 0, 1024, 480, (w, h) => { p.fade(w, h, '#cfeaf4', '#eef8e4', '#fdf3e4'); for (let i = 0; i < 9; i++) { const a = i * 128 + 40; p.x.fillStyle = '#a07a60'; p.x.fillRect(a - 7, 240, 14, 130); for (let j = 0; j < 6; j++) p.dot(a + Math.cos(j) * 42, 220 + Math.sin(j) * 30, 40, i % 2 ? '#ffd0e0' : '#ffbdd4'); } for (let i = 0; i < 20; i++) p.dot(i * 54, 392, 50, ['#a8d48c', '#8fc478', '#bfe0a0'][i % 3]); p.x.fillStyle = '#9ccf80'; p.x.fillRect(0, 400, w, 90); for (let i = 0; i < 40; i++) p.dot((i * 97) % 1024, 390 + (i * 29) % 70, 7, EGGS[i % 5]); }); },
  },
});
