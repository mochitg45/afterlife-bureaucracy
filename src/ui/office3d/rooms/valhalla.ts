import * as THREE from 'three';
import { C, T, type Builder, type Kit } from '../kit';
import { makePath } from '../sim';
import type { Part, Pt, Recipe, Rect } from '../recipe';
import { chest, crane, ease, head, mug, near, work } from './common';

/** Valhalla: a mead hall with a front desk made from a longship. The approved put a helmet on and walk the rainbow bridge out of the roof. */
const J: Pt = [7.0, 5.9], RX = 10.2, RAIN = ['#e8574a', '#f29a3c', '#f6d34e', '#7cc46a', '#5aa9dc', '#8a6fc8'];
function shield(b: Builder, x: number, y: number, z: number, r: number, c: string, c2: string, f: 'x' | 'z') {
  const t = f === 'z' ? { x: Math.PI / 2 } : { z: Math.PI / 2 }, o = (d: number): [number, number, number] => (f === 'z' ? [x, y, z + d] : [x + d, y, z]);
  b.cyl(...o(0), r, r, .1, c, T.wood, 22, t); b.add(new THREE.TorusGeometry(r, .055, 6, 24), b.mat(o(.05)[0], y + .05, o(.05)[2], f === 'z' ? {} : { y: Math.PI / 2 }), '#8f979c', T.metal); b.cyl(...o(.06), r * .52, r * .52, .05, c2, 0, 18, t); b.ball(o(.12)[0], y + .05, o(.12)[2], r * .24, C.brass, T.metal, {}, 9);
}
const valhalla: Recipe = {
  id: 'valhalla',
  plan: {
    layout({ level, crew }) {
      const f: Record<string, Rect> = {
        hearth: [2.8, 0, 5.0, 1.2], ship: [1.3, 4.85, 4.8, 5.7], bridge: [9.4, 0, 11.0, 4.2], post: [5.9, 4.3, 6.4, 4.75],
        ropeTop: [.9, 7.95, 3.0, 8.05], ropeFront: [.9, 10.45, 4.4, 10.55], ropeMid: [4.4, 8.4, 4.5, 10.55], ropeRight: [7.9, 6.6, 8.0, 8.3], feast: [5.4, 9.0, 9.8, 9.9],
      };
      if (level > 1) { f.chestA = [.1, 3.0, 1.0, 3.8]; f.benchA = [5.7, 10.15, 9.5, 10.5]; }
      if (level > 2) f.brazier = [11.2, 9.2, 11.9, 9.9];
      if (crew.includes('v-skald')) f.verse = [1.2, 2.3, 2.2, 2.85];
      if (crew.includes('v-quartermaster')) { f.mead = [5.15, 0, 7.15, .8]; }
      if (crew.includes('v-valkyrie')) f.horn = [8.4, 1.5, 9.1, 2.1];
      if (crew.includes('v-einherjar')) f.stump = [.1, 6.9, .8, 7.6];
      return f;
    },
    queue: makePath([[.1, 9.3], [3.7, 9.3], [3.7, 7.3], [J[0], 7.3], J], .6),
    cap: { 1: 5, 2: 6, 3: 7 },
    judge: 'v-shieldmaiden',
    posts: {
      'v-skald': work([1.5, 1.65], [.7, 1.2], { say: 'b_note', jolt: 'verse', for: 2.5, every: 4, carry: 'paper' }),
      'v-quartermaster': work([5.95, 1.65], [7.7, .9], { say: 'b_horn', jolt: 'mead', for: 1.6, every: 4, kind: 'drop', puff: [5.7, 1.0, 1.0], carry: 'stack' }),
      'v-valkyrie': work([8.1, 3.0], [8.0, 1.2], { say: 'b_horn', jolt: 'horn', for: 1.4, every: 6 }),
      'v-shieldmaiden': work([2.9, 4.1], [4.9, 3.3], { say: 'b_star', every: 4, puff: [3.1, 1.6, 5.2], jolt: 'axe' }),
      'v-einherjar': work([1.5, 6.75], [.8, 6.0], { say: 'b_ok', every: 5, jolt: 'spar', for: 1.2, kind: 'kick', puff: [.6, 1.0, 7.3], carry: 'paper' }),
    },
    visit: [[9.3, 7.4], [11.2, 6.4]],
    exits: [{ mark: 'up', path: makePath([J, [9.0, 5.4], [RX, 4.7], [RX, .1]], .7), over: ['bridge'], wear: ['helm'], speed: 2.3, y: (_x, z) => ease(z, 4.4, -.6) * 3.1, fade: 1.0, tint: (s) => (s.z < 1.8 ? [1.18, 1.14, 1.1] : null) }],
    trot: [[6.8, 3.6], [2.6, 3.3], [7.0, 3.6], [8.6, 5.1], [8.6, 6.2]], barks: [1, 3],
    spots: [[4.2, 4.8, 0.1], [9.4, 4.8, 0.1], [6.8, 4.8, 0.1], [11.4, 0.2, 9.9], [8.2, 0.2, 10.4]],
  },
  look: {
    floor: { 1: 0, 2: 0, 3: 8 }, floor2: '#5b4a40',
    hemi: ['#ffe9c8', '#8a6a50', 1.85], sun: ['#ffd9a0', 1.5],
    lamp: { color: '#ffc06a', k: .75 },
    pools: [[3.9, 1.2, 1.7, 4.6, '#ff8a3a', 1.2], [RX, 3.2, 1.4, 4, '#cfe0ff', .7]],
    window: [7.9, 3.9, .2, 1.1, 1.4, 'z'], motes: [1, .75, .4],
    build(k: Kit) {
      const { b, bare, foot, L } = k, wood = k.by('#9a6f48', '#8a5c38', '#74452c'), dark = k.by('#7a5638', '#5f3f2a', '#4c3024'), green = k.by('#8a9468', '#6f8f62', '#4f7a5c'), iron = '#6d6a6a';
      k.shell({ trim: dark, floor: k.by('#b58a5e', '#a87848', '#a89684'), wall: k.by('#b08458', '#a07048', '#925f3e'), wallT: T.log });
      for (const x of [.15, 8.9, 11.85]) b.box(x, 0, .16, .32, 5.4, .34, dark, T.wood); for (const z of [2.9, 7.0, 10.6]) b.box(.16, 0, z, .34, 5.4, .32, dark, T.wood);
      // hearth
      const hx = 3.9; b.box(hx, 0, .55, 2.2, 1.7, 1.1, '#9a948c', T.stone); b.box(hx, 1.7, .55, 2.5, .24, 1.3, wood, T.wood); b.box(hx, 1.94, .45, 1.7, 3.4, .9, '#8a847c', T.stone);
      bare.box(hx, .12, 1.12, 1.4, 1.2, .04, '#4a2a20', 0); for (const u of [-.2, .2]) b.cyl(hx + u, .14, 1.28, .1, .1, 1.0, '#6b4128', T.wood, 8, { z: Math.PI / 2, y: u }); b.lathe(hx, .7, 1.3, [[0, 0], [.2, .02], [.28, .2], [.24, .38], [.28, .42], [0, .36]], '#4a4448', T.metal, 12);
      shield(b, hx - .02, 2.9, .95, .5, '#4f8a6a', '#f0c25e', 'z'); if (L > 1) { shield(b, .1, 3.7, 5.0, .55, '#b5403a', '#f3e3b8', 'x'); shield(b, .1, 3.7, 8.6, .55, '#4a78a8', '#f0c25e', 'x'); }
      // the front desk is a longship
      const o = foot.ship, y = 1.15, sx = (o[0] + o[2]) / 2, sz = (o[1] + o[3]) / 2; b.box(sx, 0, sz, o[2] - o[0] - .5, y, .66, wood, T.wood);
      for (let i = 0; i < 3; i++) b.box(sx, .24 + i * .3, o[3] - .05 + i * .02, o[2] - o[0] - .2 + i * .12, .2, .1, [dark, wood, dark][i], T.wood); b.box(sx, y, sz, o[2] - o[0] + .1, .14, .95, k.by('#b98a5a', '#a87848', '#94633f'), T.wood); if (L > 1) bare.box(sx + .1, y + .145, sz, 1.7, .02, .6, green, T.cloth);
      const X = o[2] + .02; b.tube([[X - .15, .2, sz], [X + .28, 1.0, sz], [X + .2, 1.7, sz], [X + .32, 2.25, sz]], .15, wood, T.wood, 12, 8); b.ball(X + .42, 2.4, sz, .24, wood, T.wood, { sx: 1.35 }); b.box(X + .72, 2.24, sz, .36, .16, .26, wood, T.wood); b.ball(X + .5, 2.5, sz + .2, .055, '#ffd35c', T.glow, {}, 6); for (let i = 0; i < 4; i++) b.add(new THREE.ConeGeometry(.08, .24, 6), b.mat(X + .02 + (i > 2 ? .2 : 0), 1.35 + i * .36, sz, { z: 1.1 - i * .2 }), L === 3 ? C.brass : '#d8b45a', L === 3 ? T.metal : 0);
      b.tube([[o[0] + .1, .2, sz], [o[0] - .22, 1.0, sz], [o[0] - .12, 1.75, sz], [o[0] + .16, 1.9, sz]], .13, wood, T.wood, 10, 8);
      if (L > 1) for (const [i, x] of [2.0, 3.0, 4.0].entries()) shield(b, x, .55, o[3] + .06, .31, ['#b5403a', '#f0c25e', '#4a78a8'][i], '#f3e3b8', 'z');
      b.papers(1.8, y + .14, 5.25, .5, .2 + L * .06, .5, 1); b.scroll(2.4, y + .14, 5.4, .55, .2); mug(b, 4.2, y + .14, 5.35, '#c9a878', 1.3); if (L > 1) mug(b, 4.5, y + .14, 5.1, '#a87848', 1.3);
      crane(k, J, [6.15, 4.52], 0, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood, 4.4);
      // Bifrost: six planks of light
      for (let i = 0; i < 6; i++) { const x = foot.bridge[0] + .13 + i * .267; for (let j = 0; j < 12; j++) { const z = 4.2 - j * .35, h = ease(z - .17, 4.4, -.6) * 3.1; bare.box(x, h - .12, z - .175, .267, .12, .38, RAIN[i], T.glow, { x: -.0 }); } }
      for (const s of [0, 1]) { const x = foot.bridge[0] + s * 1.6; b.tube([0, .25, .5, .75, 1].map((u) => [x, ease(4.2 - u * 4.1, 4.4, -.6) * 3.1 + .06, 4.2 - u * 4.1]), .07, L === 1 ? '#d8c08a' : C.brass, T.metal, 10); if (L > 1) for (const u of [0, .5]) { const z = 4.2 - u * 4.1; b.cyl(x, ease(z, 4.4, -.6) * 3.1, z, .06, .06, .8, C.brass, T.metal, 8); b.ball(x, ease(z, 4.4, -.6) * 3.1 + .88, z, .12, C.brass, T.metal, {}, 8); } }
      k.gate(RX, 2.75, L === 1 ? dark : C.brass, L === 1 ? T.wood : T.metal, '#e6f0ff', 1.7, 2.4);
      // mead: barrels on a rack, taps out
      if (foot.mead) { for (let i = 0; i < 2; i++) { k.barrel(5.65 + i * 1.0, .1, .5, .46, .8, '#a0683c', iron, true); b.cyl(5.65 + i * 1.0, .42, .95, .05, .05, .16, C.brass, T.metal, 8, { x: Math.PI / 2 }); } if (L > 1) k.barrel(6.15, .92, .5, .44, .8, '#96603a', iron, true); if (L > 2) { b.box(6.15, 2.55, .22, 2.2, .09, .4, dark, T.wood); for (let i = 0; i < 5; i++) mug(b, 5.35 + i * .4, 2.64, .25, i % 2 ? '#c9a878' : '#a87848', 1.3); } }
      if (foot.verse) { b.box(1.7, 0, 2.58, .9, .12, .5, dark, T.wood); b.cyl(1.7, .1, 2.58, .16, .12, .85, wood, T.wood, 8); b.box(1.7, .95, 2.58, .95, .08, .55, wood, T.wood, { x: .25 }); b.box(1.7, 1.03, 2.6, .8, .04, .42, C.paper, 0, { x: .25 }); }
      if (foot.horn) { b.cyl(8.75, 0, 1.8, .28, .22, .14, dark, T.wood, 10); b.cyl(8.75, .1, 1.8, .06, .06, 1.1, dark, T.wood, 8); }
      if (foot.stump) { b.cyl(.45, 0, 7.25, .32, .3, 1.3, '#c9a466', T.wood, 12); b.ball(.45, 1.55, 7.25, .3, '#d8b878', 0); b.cyl(.45, 1.68, 7.25, .32, .24, .2, iron, T.metal, 12); b.tube([[.05, 1.05, 7.25], [.9, 1.05, 7.25]], .07, '#a87848', T.wood, 1); }
      // the feast at the front
      { const f = foot.feast, h = k.table(f, .8, wood, dark); for (let i = 0; i < k.by(2, 4, 6); i++) mug(b, 5.8 + i * .68, h, 9.35 + (i % 2) * .28, i % 2 ? '#c9a878' : '#a87848', 1.25); b.ball(7.3, h + .18, 9.45, .32, '#b9683a', 0, { sy: .65 }); b.cyl(7.3, h, 9.45, .44, .5, .05, '#cfc6b4', 0, 14); if (L > 1) { b.lathe(8.5, h, 9.45, [[0, 0], [.2, 0], [.34, .16], [0, .1]], '#8f979c', T.metal, 12); for (let i = 0; i < 4; i++) b.ball(8.38 + (i % 2) * .22, h + .2 + (i > 2 ? .12 : 0), 9.4 + (i >> 1) * .12, .12, ['#c8402f', '#8fb04a'][i % 2], 0, {}, 7); k.candle(6.4, h, 9.42, .35); k.candle(9.35, h, 9.42, .35); } if (foot.benchA) { b.rect(foot.benchA, .42, .1, wood, T.wood); for (const x of [6.0, 9.2]) b.box(x, 0, 10.32, .14, .42, .3, dark, T.wood); } }
      if (foot.chestA) chest(b, .55, 0, 3.4, .85); if (L > 2) chest(b, .55, .72, 3.4, .7, '#a0683c', C.brass);
      if (foot.brazier) { b.lathe(11.55, 0, 9.55, [[0, 0], [.3, 0], [.08, .1], [.08, .7], [.34, .95], [.3, .95], [0, .85]], iron, T.metal, 10); for (const [u, v] of [[0, 0], [-.12, .08], [.13, .04]]) bare.ball(11.55 + u, 1.12, 9.55 + v, .16, u ? '#ff9a34' : '#ffd35c', T.glow, { sy: 1.7 }, 8); }
      k.picture('window', 7.9, 3.9, 0, 1.2, 1.5, 'z', dark); if (L > 1) k.picture('raven', 6.0, 4.1, 0, 1.3, 1.5, 'z', wood);
      if (L > 2) { for (const z of [5.0, 8.6]) { b.tube([[.2, 4.5, z - .7], [.35, 4.7, z], [.2, 4.5, z + .7]], .06, C.brass, T.metal, 6); } bare.box(3.9, .006, 2.2, 2.4, .02, 1.5, '#8a6a50', 0); k.rug(7.0, 5.9, 1.5, 1.2, '#8f2f35'); }
      bare.cyl(1.1, 0, 9.3, .85, .85, .02, k.by('#a98455', '#8a6246', '#7a4a3a'), 0, 18); if (L > 1) b.ball(1.95, .1, 9.0, .2, '#8a6246', 0, { sy: .6 }, 8);
      k.ropes((x, z) => { b.cyl(x, 0, z, .2, .16, .1, dark, T.wood, 10); b.cyl(x, .1, z, .08, .07, .95, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood, 8); b.ball(x, 1.14, z, .14, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood, { sx: 1.15 }, 8); if (L > 1) for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(.045, .14, 5), b.mat(x + s * .08, 1.28, z), L === 3 ? C.brass : wood, T.wood); }, k.by('#c9a873', '#b98a5a', '#b5403a'), k.by(.05, .075, .075), 1, k.by(2.4, 2.1, 2.1));
      for (const [x, yy, z] of k.by([[4.6, 4.4, 1.8]], [[4.6, 4.5, 1.8], [8.4, 4.7, 1.6]], [[4.6, 4.5, 1.9], [8.6, 4.6, 1.6], [2.4, 4.5, 3.4]]) as [number, number, number][]) k.lamp(x, yy, z);
    },
    ram: head('#8f2f35', C.brass, '#8a5c38', C.brass),
    parts: () => [
      // the horn that starts a shift
      { at: [8.75, 1.3, 1.8], build(b) { b.tube([[-.42, .3, 0], [-.2, .02, 0], [.15, -.02, 0], [.45, .3, 0]], .1, '#e6cf9f', 0, 10, 8); b.lathe(.45, .28, 0, [[.1, 0], [.22, .2], [.18, .2], [0, .06]], C.brass, T.metal, 12); }, move(m, t, s) { m.visible = !!s.foot.horn; m.rotation.z = s.jolt.horn ? .25 + Math.sin(t * 24) * .05 : 0; } },
      { at: [2.1, 1.75, 5.15], build(b) { b.cyl(0, -.42, 0, .035, .035, .9, '#7a5638', T.wood, 6); b.box(.14, .2, 0, .3, .3, .06, '#c4ccd0', T.metal); }, move(m, t, s) { m.visible = s.crewIds.includes('v-shieldmaiden'); m.rotation.z = s.jolt.axe ? Math.sin(t * 14) * .25 : .1; } },
    ] satisfies Part[],
    tint(x, z) { const f = near(x, z, 3.9, 1.8, 4.5), r = near(x, z, RX, 1.6, 3); return [1 + f * .08 + r * .04, .96 - f * .03 + r * .06, .89 - f * .12 + r * .16]; },
    glow(g, t, s) {
      const f = 1 + Math.sin(t * 9) * .06 + Math.sin(t * 5.3) * .05, br = 1 + Math.sin(t * 1.6) * .08;
      g(3.9, .75, 1.4, 2.8 * f, 2.6 * f, 1, .52, .15, .75); g(4.0, .05, 2.3, 3.8, 2.6, 1, .55, .2, .28 * f, 0, 1); g(RX, 4.0, .5, 3.8 * br, 3.6 * br, .8, .88, 1, .5); g(RX - .2, 1.2, 2.6, 2.4, 3.6, .8, .85, 1, .18 * br, 1);
      if (t) { const u = (t * .4) % 1.6; if (u < 1) g(RX, ease(4.2 - u * 4.1, 4.4, -.6) * 3.1 + .1, 4.2 - u * 4.1, 1.9, .9, 1, 1, 1, .5 * Math.sin(u * Math.PI)); }
      if (s.foot.brazier) g(11.55, 1.1, 9.6, 1.6 * f, 1.8 * f, 1, .55, .15, .55);
    },
    props(put, t, s) {
      put('flame', 3.75, .5 + Math.sin(t * 9) * .04, 1.35, .95 + Math.sin(t * 11) * .08); put('flame', 4.1, .44 + Math.sin(t * 8 + 1) * .04, 1.36, .75 + Math.sin(t * 13) * .08, { flip: true });
      if (s.jolt.verse) for (let i = 0; i < 2; i++) { const u = (t * .5 + i / 2) % 1; put('note', 2.1 + Math.sin(t * 2 + i * 3) * .2, 1.8 + u * 1.4, 2.4, .5, { a: Math.min(1, u * 5, (1 - u) * 3) }); }
      if (s.jolt.mead) { const u = (t * 2.5) % 1; put('drop', 5.65, .85 - u * .6, 1.1, .4, { tint: [1.5, .95, .35], a: 1 - u * .5 }); }
    },
    life(dt, puff) { if (Math.random() < dt * 3) puff('ember', 3.5 + Math.random() * .8, .9, 1.4, 1, { v: .3, vy: 1.3, life: 1.2, s: .004, vr: 3, drag: .2 }); if (Math.random() < dt * 2) puff('star', RX - .7 + Math.random() * 1.4, 1 + Math.random() * 2, 1 + Math.random() * 2, 1, { v: .1, vy: .6, life: 1.3, s: .005, vr: 2, drag: .2 }); },
    gone(e, puff) { puff('star', e.x, 3.9, .6, 12, { v: 2.8, vy: 1.6, life: .9, s: .011 }); },
    signs(p) {
      const { x } = p;
      p.cell('window', 0, 0, 300, 375, (w, h) => { p.fade(w, h, '#5a7ea8', '#a9c8dc', '#e6eef4'); for (const [a, y, r] of [[50, 330, 90], [170, 350, 110], [270, 330, 80]]) p.shape('#dfeaf2', 0, () => { x.moveTo(a - r, 400); x.lineTo(a, y - 110); x.lineTo(a + r, 400); }); x.strokeStyle = '#4c3024'; x.lineWidth = 7; for (let i = -6; i < 9; i++) { x.beginPath(); x.moveTo(i * 60, 0); x.lineTo(i * 60 + 375, 375); x.moveTo(i * 60, 375); x.lineTo(i * 60 + 375, 0); x.stroke(); } });
      // a raven with a form in its beak
      p.cell('raven', 320, 0, 312, 360, (w, h) => { x.fillStyle = '#b5403a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f0c25e'; x.lineWidth = 12; x.strokeRect(20, 20, w - 40, h - 40); p.shape('#2b2430', 6, () => { x.moveTo(70, 250); x.quadraticCurveTo(80, 110, 170, 100); x.quadraticCurveTo(240, 96, 236, 150); x.quadraticCurveTo(230, 250, 130, 262); x.lineTo(60, 300); }); p.shape('#f0c25e', 5, () => { x.moveTo(226, 128); x.lineTo(284, 150); x.lineTo(228, 162); }); p.dot(200, 134, 9, '#fff'); p.dot(202, 134, 4, C.ink); x.save(); x.translate(246, 168); x.rotate(.15); x.fillStyle = '#fbf3dc'; x.fillRect(-20, 0, 54, 74); x.fillStyle = '#8a7a68'; for (let i = 0; i < 4; i++) x.fillRect(-12, 12 + i * 15, 38, 5); x.restore(); });
    },
  },
};
export default valhalla;
