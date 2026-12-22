import * as THREE from 'three';
import { C, T, type Kit } from '../kit';
import { makePath } from '../sim';
import type { Part, Pt, Recipe, Rect } from '../recipe';
import { crane, ease, head, near, TAU, work } from './common';

/** Reincarnation: a greenhouse of an office round one big wheel. The approved spin away at its hub and land in the basket as somebody small. */
const J: Pt = [8.0, 5.3], WX = 6.6, WY = 2.75, BASKET: Rect = [4.95, 1.75, 6.05, 2.65];
const WOOD = '#a9764a';
const reincarnation: Recipe = {
  id: 'reincarnation',
  plan: {
    layout({ level, crew }) {
      const f: Record<string, Rect> = {
        wheel: [5.5, 0, 7.7, .9], basket: BASKET, counter: [2.1, 5.15, 4.9, 5.95], post: [9.1, 4.7, 9.7, 5.2],
        ropeIn: [.9, 6.35, 3.9, 6.45], bedA: [4.9, 7.0, 5.7, 8.3], bedB: [7.3, 7.4, 8.5, 8.4], ropeFront: [2.6, 10.45, 11.0, 10.55], ropeRight: [10.95, 6.0, 11.05, 10.55], ropeLeft: [2.5, 8.2, 2.6, 10.55],
      };
      if (level > 1) { f.potA = [.1, .1, .8, .8]; f.potB = [11.2, .1, 11.9, .8]; }
      if (level > 2) f.pond = [.2, 8.9, 1.8, 10.3];
      if (crew.includes('r-accountant')) f.scales = [.9, 2.35, 2.3, 3.0];
      if (crew.includes('r-actuary')) f.odds = [3.2, 2.25, 4.6, 2.8];
      if (crew.includes('r-wheel')) f.tools = [10.9, 2.2, 11.8, 3.2];
      if (crew.includes('r-bodhisattva')) f.dais = [.1, 4.9, 1.5, 5.6];
      return f;
    },
    queue: makePath([[.1, 7.2], [3.5, 7.2], [3.5, 9.5], [9.7, 9.5], [9.7, 6.6], [J[0], 6.6], J], .6),
    cap: { 1: 7, 2: 9, 3: 11 },
    judge: 'r-placement',
    posts: {
      'r-accountant': work([1.6, 1.7], [.9, 1.1], { say: 'b_clip', jolt: 'scales', for: 2, every: 4, puff: [1.6, 1.5, 2.6] }),
      'r-actuary': work([3.9, 1.6], [2.8, 1.2], { say: 'b_star', jolt: 'odds', for: 1.4, every: 4, puff: [3.9, 1.3, 2.5] }),
      'r-wheel': work([10.3, 2.6], [10.4, .9], { say: 'b_drop', jolt: 'squeak', for: 1.6, every: 5, kind: 'kick', puff: [9.8, 1.2, 1.6] }),
      'r-placement': work([3.6, 4.35], [5.4, 3.4], { say: 'b_paw', every: 4, puff: [3.4, 1.5, 5.4] }),
      'r-bodhisattva': work([1.1, 4.1], [.6, 3.4], { say: 'b_leaf', every: 7, carry: 'paper' }),
    },
    visit: [[6.5, 7.75], [11.0, 5.0]],
    exits: [{
      mark: 'up', path: makePath([J, [7.4, 3.4], [WX, 1.6], [WX, .75]], .6), over: ['wheel'], wear: ['halo'], speed: 2.4,
      y: (_x, z) => ease(z, 4.6, 1.2) * 1.55, spin: 2.2, shrink: 1.8, fade: .4,
      baby: { at: [5.5, .62, 2.3], from: ['chick', 'kitten', 'puppy', 'bunny', 'piglet', 'frog'] },
    }],
    trot: [[6.2, 4.3], [6.0, 6.2], [5.6, 3.2], [8.9, 3.4], [6.4, 3.2]], barks: [1, 3],
    spots: [[2.8, 3.9, .1], [9.6, 4.0, .1], [.1, 3.8, 6.8], [11.5, .2, 9.4], [6.2, .2, 4.4]],
  },
  look: {
    floor: { 1: 0, 2: 0, 3: 9 }, floor2: '#e9d9a8',
    hemi: ['#f4ffe8', '#a5b48c', 2.15], sun: ['#fff0b8', 1.95],
    lamp: { color: '#ffe3a0', k: .5 },
    pools: [[WX, 2.6, 2, 4.4, '#ffeeb0', .6]],
    window: [.2, 3.6, 6.9, 1.7, 1.9, 'x'], motes: [.95, 1, .6],
    build(k: Kit) {
      const { b, bare, foot, L } = k, mint = k.by('#b9cdaa', '#a9d3b0', '#9ccfae'), sage = k.by('#94ab86', '#7fb08c', '#5f9f80'), wood = k.by('#b98a5c', WOOD, '#8f5c38'), pots = ['#c4714c', '#e7dcc4', '#7fb0a8'];
      k.shell({ trim: k.by('#c8a878', '#c39a66', '#a8763f'), floor: k.by('#c79f70', '#cfa777', '#8dbb92'), wall: mint, wallT: T.stripe, wains: [sage, k.by('#d9c69e', '#eadfbd', '#f3e6bf')] });
      // the frame the wheel turns in
      for (const s of [-1, 1]) { b.box(WX + s * .95, 0, .62, .24, 2.9, .3, wood, T.wood); b.box(WX + s * 1.0, 0, .5, .5, .22, .8, wood, T.wood); } b.box(WX, 0, .5, 2.2, .3, .7, wood, T.wood); b.box(WX, WY - .1, .62, 2.1, .2, .2, wood, T.wood);
      bare.cyl(WX, WY, .12, 1.95, 1.95, .04, k.by('#d9e2c0', '#e9efc8', '#f6efc0'), 0, 36, { x: Math.PI / 2 });
      // the newborns' basket
      const [x0, z0, x1, z1] = foot.basket, bx = (x0 + x1) / 2, bz = (z0 + z1) / 2; b.lathe(bx, 0, bz, [[0, 0], [.42, 0], [.56, .34], [.6, .36], [.56, .42], [0, .42]], '#cf9d5c', T.wood, 16); b.ball(bx, .42, bz, .46, '#fff3dc', 0, { sy: .4 }); b.tube([[bx - .52, .36, bz], [bx, 1.3, bz - .3], [bx + .52, .36, bz]], .05, '#b98246', T.wood, 10);
      // Pemberton's counter, with the catalogue of available animals
      const y = k.counter(foot.counter, { body: sage, bt: 0, top: wood, tt: T.wood, panel: k.by('#a9c09a', '#94c2a0', '#74b092'), trim: L === 3 ? C.brass : undefined });
      b.box(2.6, y, 5.5, .62, .06, .46, '#4a3a38', 0); b.box(2.6, y + .06, 5.5, .54, .03, .38, C.paper, 0);
      for (let i = 0; i < k.by(2, 3, 4); i++) { const x = 3.5 + i * .36; b.box(x, y, 5.5, .26, .06, .26, C.brass, T.metal); b.ball(x, y + .2, 5.5, .13, ['#e0a85c', '#f4f0e8', '#b98a6a', '#f0b8c0'][i], 0, {}, 8); b.ball(x, y + .4, 5.52, .1, ['#e0a85c', '#f4f0e8', '#b98a6a', '#f0b8c0'][i], 0, {}, 8); for (const s of [-1, 1]) b.ball(x + s * .07, y + .5, 5.5, .04, ['#c98a40', '#d8cfc4', '#8a6248', '#d890a0'][i], 0, {}, 6); }
      crane(k, J, [9.4, 4.95], 0, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood, 4.4);
      // the planted bed the line walks round
      k.rug(6.5, 7.7, 1.5, 1.2, k.by('#a98455', '#d98a5a', '#f0c25e'));
      for (const n of ['bedA', 'bedB']) {
        const q = foot[n], qx = (q[0] + q[2]) / 2, qz = (q[1] + q[3]) / 2; bare.box(qx, .02, qz, q[2] - q[0] - .1, .16, q[3] - q[1] - .1, '#7a5638', 0);
        for (const v of [q[1], q[3]]) b.box(qx, 0, v, q[2] - q[0] + .12, .3, .12, wood, T.wood); for (const u of [q[0], q[2]]) b.box(u, 0, qz, .12, .3, q[3] - q[1], wood, T.wood);
        for (let i = 0; i < k.by(2, 4, 5); i++) { const x = q[0] + .2 + (i % 2) * (q[2] - q[0] - .4), z = q[1] + .2 + (i >> 1) * .36; if (L > 1 && i % 3) { b.cyl(x, .16, z, .025, .025, .5, '#5f9a63', 0, 5); b.ball(x, .72, z, .14, ['#f5a5b8', '#ffd35c', '#c8a5e8'][i % 3], 0, {}, 8); b.ball(x, .74, z + .1, .06, '#fff3c0', 0, {}, 6); } else for (const s of [-1, 0, 1]) b.ball(x + s * .1, .34, z, .15, s ? '#5f9a63' : '#76b06c', 0, { sy: 1.4, z: -s * .5 }, 7); }
      }
      // shelves of plants and portraits of past customers
      for (const [x, yy] of k.by([[2.0, 3.0]], [[1.7, 3.0], [3.9, 3.5]], [[1.7, 2.9], [3.9, 3.0], [2.8, 4.15]]) as Pt[]) { b.box(x, yy, .24, 1.5, .09, .44, wood, T.wood); k.plant(x - .45, .26, .42, pots[0], 0, undefined, yy + .09); if (L > 1) k.plant(x + .42, .26, .36, pots[1], 0, ['#8fc06a', '#6aa85a'], yy + .09); }
      k.picture('kitten', 9.0, 3.9, 0, .8, .9, 'z', wood); k.picture('puppy', 10.1, 3.5, 0, .8, .9, 'z', wood); if (L > 1) k.picture('bunny', 11.2, 3.9, 0, .8, .9, 'z', wood); if (L > 2) { k.picture('chick', 9.55, 4.75, 0, .7, .7, 'z', C.brass, T.metal); k.picture('frog', 10.7, 4.8, 0, .7, .7, 'z', C.brass, T.metal); }
      k.picture('window', 0, 3.6, 6.9, 1.9, 2.0, 'x', '#f3ead0', 0); k.picture('cycle', 0, 3.5, 2.6, 1.5, 1.5, 'x', wood);
      if (foot.potA) { k.plant(.45, .45, 1.25, pots[2]); k.plant(11.55, .45, 1.35, pots[0]); }
      if (foot.pond) { const o = foot.pond, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2; bare.cyl(x, .0, z, .72, .72, .1, '#8fd4d8', T.glow, 20); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; b.ball(x + Math.cos(a) * .74, .08, z + Math.sin(a) * .66, .17, ['#c9c4b4', '#b4ae9e'][i % 2], 0, { sy: .7 }, 7); } for (const [u, v] of [[-.25, .1], [.2, -.2]]) { b.cyl(x + u, .11, z + v, .19, .19, .03, '#6fb060', 0, 10); b.ball(x + u, .2, z + v, .08, '#f7b8d0', 0, {}, 7); } }
      if (foot.odds) { const h = k.table(foot.odds, .95, wood, wood); b.papers(3.5, h, 2.5, .4, .1 + L * .05, .4, 1); for (const [x, c, r] of [[4.05, '#f4efe2', .3], [4.33, '#d8483a', -.2]] as [number, string, number][]) b.box(x, h, 2.55, .2, .2, .2, c, 0, { y: r }); }
      if (foot.tools) { b.rect(foot.tools, 0, .8, k.by('#8a6a4c', '#c8503c', '#c8503c'), L === 1 ? T.wood : 0); b.box(11.35, .8, 2.7, .96, .08, 1.04, '#5a4a46', 0); b.lathe(11.15, .88, 2.6, [[0, 0], [.16, 0], [.18, .2], [.04, .32], [.03, .5], [0, .5]], '#8f979c', T.metal, 10); b.tube([[11.4, .92, 2.9], [11.55, .96, 2.5]], .04, '#8f979c', T.metal, 2); }
      if (foot.dais) { const o = foot.dais; b.rect(o, 0, .22, '#d8483a', T.cloth); for (let i = 0; i < 1 + L; i++) k.candle(.35 + i * .3, .22, 5.35, .22 + (i % 2) * .12); b.lathe(1.2, .22, 5.15, [[0, 0], [.14, 0], [.2, .14], [.18, .16], [0, .1]], C.brass, T.metal, 12); }
      if (foot.scales) { const h = k.table(foot.scales, .9, wood, wood); b.lathe(1.6, h, 2.7, [[0, 0], [.2, 0], [.15, .07], [.04, .12], [.035, .85], [0, .9]], C.brass, T.metal, 10); }
      k.rug(.95, 7.2, 1.6, 1.1, k.by('#a98455', '#5f9f80', '#d98a5a'));
      k.ropes((x, z) => (L === 1 ? k.stake(x, z, wood) : k.post(x, z, L === 2 ? wood : C.brass, L === 2 ? T.wood : T.metal)), k.by('#c9a873', '#6fae72', '#5f9f6a'), k.by(.04, .07, .075), 1, k.by(2.6, 2.1, 2.1));
      if (L > 1) for (const n of ['ropeFront', 'ropeRight'] as const) { const o = foot[n]; for (let i = 0; i < 9; i++) { const u = (i + .5) / 9; b.ball(o[0] + (o[2] - o[0]) * u, .92 - Math.abs(Math.sin(u * 12)) * .15, o[1] + (o[3] - o[1]) * u, .1, i % 3 ? '#8fc86a' : '#f5a5b8', 0, {}, 6); } }
      for (const [x, yy, z] of k.by([[3.4, 4.6, 1.6]], [[3.0, 4.7, 1.8], [9.4, 4.7, 1.8]], [[4.6, 4.7, 2.2], [9.2, 4.6, 2.2]]) as [number, number, number][]) k.lamp(x, yy, z);
    },
    ram: head('#5f9f80', C.brass, '#b9804e', '#c39a66'),
    parts(L) {
      const out: Part[] = [{ at: [WX, WY, .95], build(b) {
        const c = L === 1 ? '#a57a4e' : '#8f5c38', g = L === 1 ? '#a98f5c' : C.brass;
        b.add(new THREE.TorusGeometry(1.62, .16, 8, 40), b.mat(0, 0, 0), c, 0); b.add(new THREE.TorusGeometry(1.0, .07, 6, 30), b.mat(0, 0, 0), g, T.metal);
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; b.box(Math.cos(a) * .85, Math.sin(a) * .85 - .06, 0, 1.6, .12, .12, c, 0, { z: a }); b.ball(Math.cos(a) * 1.86, Math.sin(a) * 1.86, 0, .11, g, T.metal, {}, 8); b.cyl(Math.cos(a) * 1.62, Math.sin(a) * 1.62 - .02, .16, .11, .11, .05, ['#f5a5b8', '#ffd35c', '#8fc86a', '#8fd0e8'][i % 4], 0, 10, { x: Math.PI / 2 }); }
        b.cyl(0, -.12, 0, .4, .4, .26, g, T.metal, 18, { x: Math.PI / 2 }); b.cyl(0, -.05, .14, .2, .2, .12, '#fff3c4', T.glow, 14, { x: Math.PI / 2 });
      }, move: (() => { let a = 0, was = 0; return (m, t, s) => { const d = Math.max(0, Math.min(.1, t - was)), fast = s.leaving.some((x) => x.left < 2.4) || s.babies.some((x) => x.t < .8); was = t; a -= d * (fast ? 6 : s.jolt.squeak ? 1.8 : .35); m.rotation.z = a; }; })() }];
      out.push({ at: [1.6, 1.72, 2.7], build(b) { b.tube([[-.45, 0, 0], [0, .06, 0], [.45, 0, 0]], .03, C.brass, T.metal, 6); for (const s of [-1, 1]) { b.cyl(s * .45, -.42, 0, .012, .012, .42, C.brass, T.metal, 4); b.lathe(s * .45, -.5, 0, [[0, 0], [.1, .01], [.19, .1], [0, .07]], C.brass, T.metal, 10); } b.ball(-.45, -.36, 0, .09, '#fff6e0', 0, {}, 7); b.ball(.45, -.36, 0, .08, '#5a4a52', 0, {}, 7); }, move(m, t, s) { m.visible = !!s.foot.scales; m.rotation.z = Math.sin(t * (s.jolt.scales ? 5 : .9)) * (s.jolt.scales ? .3 : .08); } });
      out.push({ at: [4.2, 1.4, 2.5], build(b) { b.box(0, -.1, 0, .2, .2, .2, '#ffd35c', 0); for (const [x, y] of [[-.05, .05], [.05, -.05]]) b.ball(x, y, .1, .025, C.ink, 0, {}, 5); }, move(m, t, s) { const j = s.jolt.odds ?? 0; m.visible = !!s.foot.odds && j > 0; m.position.y = 1.2 + Math.abs(Math.sin(t * 6)) * .7; m.rotation.z = t * 9; } });
      return out;
    },
    tint(x, z) { const h = near(x, z, WX, 1.5, 4); return [1 + h * .06, 1.02 + h * .04, .95]; },
    glow(g, t, s) {
      const spin = s.leaving.some((x) => x.left < 2.4) || s.babies.some((x) => x.t < .8), k = spin ? .75 : .26 + Math.sin(t * 1.5) * .05;
      g(WX, WY, .9, 4.4, 4.4, 1, .92, .5, k); g(.4, 3.4, 6.9, 2.2, 3.2, 1, .95, .6, .22); g(2.2, .06, 7.6, 3.6, 2.4, 1, .95, .6, .16, 0, 1); g(5.5, .8, 2.2, 1.8, 1.5, 1, .9, .5, .2);
    },
    props(put, t, s) { if (s.jolt.squeak) for (let i = 0; i < 2; i++) put('note', 8.3 + i * .35, 3.6 + ((t * 1.5 + i * .5) % 1) * .5, 1, .4, { rot: .3 - i * .6, a: .9 }); for (let i = 0; i < 2; i++) { const a = t * .7 + i * 3; put('petal', 6.5 + Math.sin(a) * 2.2, 1.6 + Math.sin(a * 2.3) * .3, 7.4 + Math.cos(a) * .8, .32 + Math.abs(Math.sin(t * 9 + i)) * .16, { rot: Math.sin(a) }); } },
    life(dt, puff) { if (Math.random() < dt * 1.1) puff('leaf', 1 + Math.random() * 10, 4.4, .6 + Math.random() * 3, 1, { v: .3, vy: -.5, life: 3.6, s: .007, vr: 1.5, drag: 0 }); },
    gone(_e, puff) { puff('star', WX, WY, 1.1, 14, { v: 3, vy: 1.5, life: .8, s: .011 }); },
    images: ['kitten', 'puppy', 'bunny', 'chick', 'frog'].map((n) => `art/anim/reborn/${n}.webp`),
    signs(p) {
      const { x } = p;
      ['kitten', 'puppy', 'bunny', 'chick', 'frog'].forEach((n, i) => p.cell(n, i * 204, 0, 200, 225, (w, h) => { x.fillStyle = ['#f7dcc4', '#d8e8f0', '#e6dcf0', '#dff0d0', '#f6ecc0'][i]; x.fillRect(0, 0, w, h); const im = p.images[i]; if (im) { const s = Math.min(180 / im.width, 190 / im.height); x.drawImage(im, 100 - im.width * s / 2, 215 - im.height * s, im.width * s, im.height * s); } }));
      p.cell('window', 0, 240, 400, 420, (w, h) => { p.fade(w, h, '#a8dcf0', '#e4f6e0', '#fff4c0'); p.dot(300, 90, 46, '#fff3b0'); for (let i = 0; i < 7; i++) p.dot(i * 70, 380, 70, ['#8fc86a', '#7ab860', '#a0d47c'][i % 3]); p.bars(w, h, 2, 2, '#f3ead0', 18); });
      // round and round: egg, chick, wings, egg
      p.cell('cycle', 420, 240, 320, 320, (w, h) => { x.fillStyle = '#fbf3dc'; x.fillRect(0, 0, w, h); x.lineWidth = 12; x.strokeStyle = '#5f9f80'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(160, 160, 100, i * TAU / 3 + .45, (i + 1) * TAU / 3 - .45); x.stroke(); const a = (i + 1) * TAU / 3 - .45; p.arrow(160 + Math.cos(a) * 100, 160 + Math.sin(a) * 100, 20, a + Math.PI, '#5f9f80'); } p.shape('#fff', 6, () => x.ellipse(260, 160, 24, 32, 0, 0, TAU)); p.dot(110, 247, 28, '#ffd35c', 6); p.dot(102, 242, 4, C.ink); p.dot(118, 242, 4, C.ink); for (const s of [-1, 1]) p.shape('#fff', 5, () => x.ellipse(110 + s * 20, 74, 22, 12, s * -.5, 0, TAU)); p.heart(160, 160, 28, '#f08a9a'); });
    },
  },
};
export default reincarnation;
