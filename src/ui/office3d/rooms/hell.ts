import * as THREE from 'three';
import { C, T, type Kit } from '../kit';
import { makePath } from '../sim';
import type { Part, Pt, Recipe, Rect } from '../recipe';
import { head, jar, mug, near, shake, work } from './common';

/** Hell: a hot, busy workshop. The furnace is fed on the left; on the right everyone rejected takes the springboard into the lava. */
const J: Pt = [7.3, 6.3], PIT: Rect = [9.2, 6.3, 11.7, 9.2], LAVA = -.95;
const hell: Recipe = {
  id: 'hell',
  plan: {
    layout({ level, crew }) {
      const f: Record<string, Rect> = {
        counter: [4.4, 4.55, 8.1, 5.35], pit: PIT, plank: [8.4, 6.6, 9.2, 7.2], furnace: [2.4, 0, 4.6, 1.3],
        ropeTop: [.9, 6.25, 5.2, 6.35], ropeIn: [.9, 8.1, 3.2, 8.2], ropeSide: [3.1, 8.2, 3.2, 10.55], ropeFront: [3.1, 10.45, 8.3, 10.55], ropeRight: [8.25, 7.7, 8.35, 10.55], ropeMid: [5.2, 6.3, 5.3, 8.6],
      };
      if (level > 1) f.coal = [.2, .2, 1.1, 1.2];
      if (level > 2) f.idol = [10.9, 9.7, 11.6, 10.4];
      if (crew.includes('d-steward')) f.forks = [6.0, 0, 8.4, .55];
      if (crew.includes('d-duke')) f.duke = [9.3, 1.95, 11.2, 2.7];
      if (crew.includes('d-hr')) f.hr = [.6, 5.1, 2.4, 5.75];
      return f;
    },
    queue: makePath([[.1, 7.2], [4.2, 7.2], [4.2, 9.6], [J[0], 9.6], J], .6),
    cap: { 1: 6, 2: 7, 3: 8 },
    judge: 'd-imp',
    posts: {
      'd-foreman': work([1.5, 1.8], [.6, 2.6], { jolt: 'furnace', for: 1.6, say: 'b_flame', kind: 'kick', puff: [3.5, 1.2, 1.7], every: 4, carry: 'paper' }),
      'd-steward': work([7.1, 1.6], [8.7, .9], { jolt: 'forks', say: 'b_star', for: 1, puff: [7.2, 2.4, .7] }),
      'd-duke': work([10.2, 1.25], [11.5, 3.3], { say: 'b_zzz', every: 5, jolt: 'cup' }),
      'd-imp': work([5.9, 3.75], [8.0, 3.5], { say: 'b_clip', jolt: 'jars', for: 1.5, puff: [5.2, 1.8, 4.9], every: 4 }),
      'd-hr': work([1.5, 4.35], [2.9, 3.4], { say: 'b_clip', puff: [1.6, 1.4, 5.4], every: 5, carry: 'env' }),
    },
    visit: [[8.95, 4.95], [11.0, 4.6]],
    exits: [{
      mark: 'down', path: makePath([J, [8.3, 6.75], [9.2, 6.95], [10.5, 7.6]], .3), over: ['pit', 'plank'], wear: ['horns', 'fire'], speed: 2.5,
      y: (x) => { if (x < 8.5) return 0; if (x < 9.15) return .55 + Math.abs(Math.sin((x - 8.5) * 9)) * .25; const u = (x - 9.15) / 1.35; return .55 + 3.4 * u - 5.1 * u * u; },
      fade: .25, tint: (s) => (s.x > 9.2 ? [1, .72, .55] : null),
    }],
    trot: [[6.4, 7.6], [5.9, 9], [6.2, 3.3], [4.4, 3.2], [2.9, 5.3], [6.3, 5.9]], barks: [1, 3],
    spots: [[4.4, 4.8, 0.1], [8.6, 4.8, 0.1], [1.8, 4.2, 0.1], [9.8, 0.2, 7.6], [11.4, 0.2, 9.9]],
  },
  look: {
    floor: { 1: 8, 2: 4, 3: 4 }, floor2: '#ff7a2c',
    hemi: ['#ffd9c0', '#7a3a34', 1.75], sun: ['#ffb27a', 1.35],
    lamp: { color: '#ff9a4a', k: .8, glow: [1, .55, .2] },
    pools: [[3.5, 1.4, 1.9, 5, '#ff7a2a', 1.3], [10.5, .2, 7.7, 4.4, '#ff6a22', 1.2]],
    window: [10.5, 4.1, .2, 1.5, .8, 'z'], motes: [1, .55, .2],
    build(k: Kit) {
      const { b, bare, foot, L } = k, iron = '#4a4248', dark = '#3b3338', trim = k.by('#7a6a68', '#c98a3c', C.brass), wall = k.by('#8f4f42', '#93392f', '#8a2c2a');
      k.shell({ trim: k.by('#5b4642', '#4c3a3c', '#44323a'), trimT: L === 1 ? T.wood : T.metal, floor: k.by('#8d6a60', '#a24a38', '#98352f'), wall, wallT: T.brick, hole: PIT });
      // the pit: rock sides, lava, a rim of stones and a plank to bounce on
      const [x0, z0, x1, z1] = PIT, px = (x0 + x1) / 2, pz = (z0 + z1) / 2;
      bare.box(px, LAVA - .1, pz, x1 - x0, .1, z1 - z0, '#ff8a2c', T.glow); bare.box(px, LAVA, z0 - .05, x1 - x0, -LAVA, .1, '#6a2620', 0); bare.box(x0 - .05, LAVA, pz, .1, -LAVA, z1 - z0, '#5a211d', 0);
      for (const [x, z, r] of [[9.8, 7.1, .34], [11.0, 8.2, .42], [10.7, 6.8, .22], [10.0, 8.6, .3]]) { bare.cyl(x, LAVA, z, r, r, .02, '#ffd35c', T.glow, 14); }
      for (let i = 0; i < 26; i++) { const u = i / 26 * 4, s = Math.floor(u), f = u - s, x = s === 0 ? x0 + f * (x1 - x0) : s === 1 ? x1 : s === 2 ? x1 - f * (x1 - x0) : x0, z = s === 0 ? z0 : s === 1 ? z0 + f * (z1 - z0) : s === 2 ? z1 : z1 - f * (z1 - z0); if (!(s === 3 && Math.abs(z - 6.9) < .45)) b.box(x, 0, z, .42, .18 + (i % 3) * .06, .36, ['#6e4a48', '#5d3d3f', '#7d5450'][i % 3], 0, { y: i }); }
      for (const x of [8.55, 8.95]) b.box(x, 0, 6.9, .12, .42, .5, iron, T.metal); b.box(9.0, .42, 6.9, 1.5, .1, .56, '#a5673c', T.wood); b.box(9.62, .53, 6.9, .22, .02, .5, '#f0c25e', 0);
      // furnace
      const f = foot.furnace, fx = (f[0] + f[2]) / 2; b.box(fx, 0, .62, 2.3, 2.5, 1.2, '#74453e', T.stone); b.box(fx, 2.5, .55, 1.9, .3, 1.0, '#5f3733', T.stone); b.cyl(fx, 2.8, .5, .36, .3, 2.7, iron, T.metal, 14); b.cyl(fx, 3.4, .5, .4, .4, .12, trim, T.metal, 14);
      bare.cyl(fx, .62, 1.24, .62, .62, .04, '#ffb13a', T.glow, 22, { x: Math.PI / 2 }); b.add(new THREE.TorusGeometry(.66, .1, 8, 24), b.mat(fx, .64 + .0, 1.27), iron, T.metal); for (const u of [-.3, 0, .3]) b.box(fx + u, .1, 1.32, .06, 1.1, .06, iron, T.metal);
      for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(.14, .5, 8), b.mat(fx + s * .62, 1.62, 1.1, { z: -s * .5 }), '#e6cf9f', 0); for (const s of [-1, 1]) bare.box(fx + s * .26, 1.68, 1.24, .24, .12, .05, '#ffd35c', T.glow, { z: s * .35 });
      if (foot.coal) for (let i = 0; i < 9; i++) b.ball(.4 + (i % 3) * .28, .15 + (i > 5 ? .28 : 0), .42 + Math.floor(i % 9 / 3) * .26, .2, i % 4 ? '#3a3236' : '#ff7a2c', i % 4 ? 0 : T.glow, {}, 6);
      // the iron counter, forks on every panel
      const y = k.counter(foot.counter, { body: dark, bt: 0, top: k.by('#8a5a44', '#5a4a4e', '#54424a'), panel: k.by('#6b4638', '#5a2a2c', '#5e2428'), trim, n: 3 });
      if (L > 1) for (const x of [5.1, 6.25, 7.4]) { b.box(x, .4, 5.33, .05, .56, .04, trim, T.metal); b.box(x, .72, 5.33, .3, .05, .04, trim, T.metal); for (const u of [-.13, .13]) b.box(x + u, .74, 5.33, .05, .24, .04, trim, T.metal); }
      for (let i = 0; i < k.by(3, 4, 6); i++) jar(b, 4.7 + (i % 3) * .42, y, 4.72 + Math.floor(i / 3) * .4, ['#ffb14a', '#ff7a4a', '#c9e06a'][i % 3], iron, .95);
      b.papers(6.4, y, 4.95, .5, .1 + L * .08, .55, 2); k.gantry(J, 4.95, y, L === 1 ? '#6b5a58' : iron);
      // Malphas counts the forks
      if (foot.forks) { b.box(7.2, 2.7, .12, 2.3, .14, .16, k.by('#8a5a44', iron, trim), L === 1 ? T.wood : T.metal); b.rect(foot.forks, 0, .5, dark, 0); for (let i = 0; i < k.by(4, 6, 7); i++) { const x = 6.25 + i * k.by(.6, .37, .31), c = i % 3 === 2 ? '#d8483a' : k.by('#7d7478', '#8e868c', '#c9a45a'); b.cyl(x, .5, .32, .035, .035, 2.1, c, T.metal, 6); b.box(x, 2.6, .32, .24, .05, .05, c, T.metal); for (const u of [-.1, 0, .1]) b.add(new THREE.ConeGeometry(.035, .34, 5), b.mat(x + u, 2.8, .32), c, T.metal); } }
      // the Duke's desk: far too many coffees
      if (foot.duke) { const yy = k.counter(foot.duke, { body: k.by('#6b4638', '#5a2a2c', '#54222c'), top: k.by('#8a5a44', '#45343a', '#3f2c36'), trim, n: 2 }, 1.0); for (let i = 0; i < 2 + L * 2; i++) mug(b, 9.55 + (i % 4) * .24, yy, 2.12 + Math.floor(i / 4) * .26, ['#f3e6d0', '#c8402f', '#7d7478'][i % 3]); b.papers(10.8, yy, 2.32, .5, .5, .5, 1); b.papers(10.82, yy + .5, 2.3, .46, .3 + L * .06, .46, 3); }
      // Lilith's exit interviews
      if (foot.hr) { const yy = k.counter(foot.hr, { body: k.by('#7b4a3a', '#6e2c34', '#6b2436'), top: k.by('#a0694a', '#4a3a40', '#43313c'), trim, n: 2 }, .95); b.papers(.95, yy, 5.42, .44, .22, .4, 2); b.box(2.0, yy, 5.42, .36, .2, .26, '#e8a6b4', 0); b.box(2.0, yy + .2, 5.42, .16, .12, .1, '#ffffff', 0, { z: .3 }); b.papers(1.5, yy, 5.5, .4, .05, .3, 1); }
      // grates in the wall with fire behind
      for (const [x, yy] of k.by([[1.4, 4.1]], [[1.4, 4.2], [10.3, 4.1]], [[1.4, 4.2], [10.3, 4.1]]) as Pt[]) { bare.box(x, yy - .4, .02, 1.5, .8, .06, '#ff9a34', T.glow); for (let i = 0; i < 6; i++) b.box(x - .65 + i * .26, yy - .42, .08, .08, .84, .08, iron, T.metal); b.box(x, yy - .5, .06, 1.7, .12, .14, iron, T.metal); b.box(x, yy + .38, .06, 1.7, .12, .14, iron, T.metal); }
      k.picture('chart', 0, 3.6, 7.6, 1.7, 1.25, 'x', k.by('#8a5a44', iron, trim), L === 1 ? T.wood : T.metal);
      if (L > 1) { k.picture('duke', 0, 3.7, 2.7, 1.1, 1.4, 'x', trim, T.metal); k.rug(1.0, 7.2, 1.7, 1.2, '#7c1f2c'); }
      if (L > 2) { k.rug(7.3, 6.3, 1.5, 1.3, '#7c1f2c'); const x = 11.25, z = 10.05; b.box(x, 0, z, .66, .7, .66, dark, 0); b.ball(x, 1.0, z, .3, '#c8402f', 0); for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(.09, .36, 7), b.mat(x + s * .2, 1.34, z, { z: -s * .35 }), C.brass, T.metal); for (const zz of [1.9, 4.9, 9.9]) { b.box(.12, 3.0, zz, .2, .5, .1, C.brass, T.metal); bare.ball(.34, 3.62, zz, .15, '#ffb13a', T.glow, { sy: 1.7 }); } }
      k.ropes((x, z) => (L === 1 ? k.stake(x, z, '#6b4a42') : k.post(x, z, L === 2 ? '#8a7f86' : C.brass)), k.by('#7d6258', '#5b2f45', '#b5303a'), k.by(.045, .06, .065), 1, k.by(2.4, 2.1, 1.9));
      for (const [x, yy, z] of k.by([[5.6, 4.4, 1.4]], [[5.6, 4.4, 1.5], [8.8, 4.4, 1.5]], [[5.5, 4.4, 1.5], [8.7, 4.5, 1.4], [11.2, 4.3, 2.6]]) as [number, number, number][]) k.lamp(x, yy, z, k.by(iron, iron, C.brass), '#ffb04a', 'lantern');
    },
    ram: head('#3f3438', '#b5303a', '#6b2a2c', '#8a7f86', 0),
    parts: (_L, sim) => {
      const out: Part[] = [{ at: [3.5, .66, 1.36], ink: false, build(b) { b.cyl(0, -.02, 0, .4, .4, .03, '#fff0a0', T.glow, 18, { x: Math.PI / 2 }); }, move(m, t, s) { m.scale.setScalar((s.jolt.furnace ? 1.5 : 1) * (1 + Math.sin(t * 9) * .06)); } }];
      if (sim.foot.counter) out.push({ at: [4.9, 1.66, 4.72], build(b) { b.cyl(-.2, 0, 0, .15, .15, .08, '#8a7f86', T.metal, 10); b.cyl(.22, 0, 0, .15, .15, .08, '#8a7f86', T.metal, 10); }, move(m, t, s) { const j = s.jolt.jars ?? 0; m.position.y = 1.66 + (j ? Math.abs(Math.sin(t * 17)) * .2 : 0); m.rotation.z = shake(j, t) * 3; } });
      return out;
    },
    tint(x, z) { const h = Math.max(near(x, z, 10.5, 7.7, 3), near(x, z, 3.5, 1.6, 3.5)); return [1 + h * .1, .94 - h * .06, .88 - h * .16]; },
    glow(g, t, s) {
      const br = 1 + Math.sin(t * 2.3) * .08, f = s.jolt.furnace ? 1.5 : 1;
      g(3.5, .8, 1.5, 3.6 * br * f, 3.2 * br * f, 1, .5, .12, .55); g(3.6, .06, 2.4, 3.6, 2.6, 1, .5, .14, .3 * br * f, 0, 1);
      g(10.4, -.4, 7.7, 3.4 * br, 2.6, 1, .42, .1, .5); g(10.3, .4, 7.6, 2.2, 2.6, 1, .4, .1, .18 * br, 1); g(10.3, .07, 7.6, 3.6, 4, 1, .4, .1, .2, 0, 1);
    },
    props(put, t, s) {
      if (s.jolt.forks) put('star', 6.4 + ((t * 1.6) % 1) * 1.7, 2.7, .6, .7, { rot: t * 2 });
      if (s.jolt.cup) put('zzz', 11.0, 2.9 + Math.sin(t * 2) * .1, 1.3, .6);
    },
    life(dt, puff) {
      if (Math.random() < dt * 5) puff('ember', 9.7 + Math.random() * 1.8, -.5, 6.7 + Math.random() * 2.2, 1, { v: .2, vy: 1.4, life: 1.7, s: .005, vr: 3, drag: .2 });
      if (Math.random() < dt * 2) puff('ember', 3 + Math.random(), 1, 1.6, 1, { v: .4, vy: 1.2, life: 1.2, s: .004, vr: 3, drag: .2 });
      if (Math.random() < dt * 1.2) puff('smoke', 3.5, 1.4, 1.3, 1, { v: .1, vy: .8, life: 1.4, s: .004, grow: .006, drag: .2 });
    },
    gone(e, puff) { puff('ember', e.x, -.5, e.z, 16, { v: 2.4, vy: 5, g: 9, life: .9, s: .012 }); puff('smoke', e.x, -.3, e.z, 4, { v: .8, vy: 1.8, life: .9, s: .01, grow: .012 }); },
    signs(p) {
      const { x } = p;
      // the screams chart: up and to the right
      p.cell('chart', 0, 0, 408, 300, (w, h) => { x.fillStyle = '#f3dfc0'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9b98e'; for (let i = 1; i < 6; i++) x.fillRect(30, i * 46, w - 60, 4); x.lineWidth = 14; x.strokeStyle = '#c8402f'; x.beginPath(); x.moveTo(40, 250); x.lineTo(120, 200); x.lineTo(180, 224); x.lineTo(260, 120); x.lineTo(300, 140); x.lineTo(366, 40); x.stroke(); p.arrow(362, 44, 30, .6, '#c8402f'); p.dot(90, 80, 38, '#e9b64c', 6); p.dot(78, 72, 5, C.ink); p.dot(102, 72, 5, C.ink); p.dot(90, 94, 13, C.ink); });
      p.cell('duke', 420, 0, 240, 306, (w, h) => { p.fade(w, h, '#6b2436', '#3a1f2c'); p.photo(0, -8, 40, 256, 256); });
    },
    images: ['art/chars/vassago.webp'],
  },
};
export default hell;
