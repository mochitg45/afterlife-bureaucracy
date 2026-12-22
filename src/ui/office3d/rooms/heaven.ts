import { arch, C, T, type Kit } from '../kit';
import { makePath } from '../sim';
import type { Pt, Recipe, Rect } from '../recipe';
import { ease, harp, head, lectern, near, TAU, work } from './common';

/** Heaven: a cloud with a counter on it. The gate stands open at the back, the seal hangs from a cloud of its own, and everybody approved flies. */
const J: Pt = [6, 6.2], GX = 6;
const heaven: Recipe = {
  id: 'heaven',
  plan: {
    layout({ level, crew }) {
      const f: Record<string, Rect> = {
        steps: [4.7, 0, 7.3, 1.5], counter: [1.5, 4.95, 4.8, 5.75],
        ropeFront: [2.55, 10.45, 11.2, 10.55], ropeLeft: [2.5, 6.9, 2.6, 10.55], ropeMid: [4.7, 8.5, 11.2, 8.6],
      };
      if (level > 1) { f.colA = [4.0, .1, 4.5, .6]; f.colB = [7.5, .1, 8.0, .6]; }
      if (level > 2) f.fountain = [.2, 7.6, 1.5, 8.9];
      if (crew.includes('h-cherub')) f.staples = [.7, 2.3, 2.1, 2.95];
      if (crew.includes('h-harpist')) f.harp = [2.5, .2, 3.3, .8];
      if (crew.includes('h-gatekeeper')) f.list = [7.95, 2.4, 8.85, 2.95];
      if (crew.includes('h-seraph')) f.board = [9.9, 3.15, 11.7, 3.9];
      return f;
    },
    queue: makePath([[11.7, 9.6], [3.6, 9.6], [3.6, 7.5], [J[0], 7.5], J], 0.6),
    cap: { 1: 6, 2: 7, 3: 9 },
    judge: 'h-archangel',
    posts: {
      'h-cherub': work([1.4, 1.65], [.8, .8], { jolt: 'stapler', for: .8, say: 'b_note', puff: [1.5, 1.4, 2.7], every: 3 }),
      'h-harpist': work([3.7, 1.7], [2.4, 1.5], { jolt: 'harp', for: 3, say: 'b_note', every: 4, carry: 'paper' }),
      'h-gatekeeper': work([8.4, 1.75], [9.2, .8], { say: 'b_key', jolt: 'keys', for: 1.2, puff: [8.4, 1.4, 2.7] }),
      'h-archangel': work([3.2, 4.15], [1.2, 4.0], { say: 'b_clip', puff: [2.8, 1.6, 5.3], jolt: 'clips', every: 4 }),
      'h-seraph': work([10.5, 2.45], [11.3, 1.2], { say: 'b_ok', jolt: 'gavel', for: .7, kind: 'drop', puff: [10.8, 1.3, 3.5], every: 6 }),
    },
    visit: [[8.7, 6.7], [10.9, 5.9]],
    exits: [{ mark: 'up', path: makePath([J, [6, 2.4], [GX, -.4]], .6), over: ['steps'], wear: ['wings', 'halo'], speed: 2.4, y: (_x, z) => ease(z, 5.8, 1.2) * 2.1, fade: 1.2, tint: (s) => (s.z < 1.6 ? [1.22, 1.18, 1.05] : null) }],
    trot: [[7.4, 5.3], [9.4, 4.7], [7.2, 3.4], [4.9, 3.4], [5.2, 5.2], [7.4, 7.9]], barks: [1, 4],
    spots: [[3.4, 4.6, 0.1], [9.4, 4.8, 0.1], [0.1, 2.4, 5.8], [6.2, 4.8, 0.1], [0.8, 4, 0.1]],
  },
  look: {
    floor: { 1: 3, 2: 3, 3: 3 }, floor2: '#c9d8ee',
    hemi: ['#f4f8ff', '#b6c4e0', 1.95], sun: ['#ffe8b8', 1.55],
    lamp: { color: '#ffe2a0', k: .5, glow: [1, .88, .55] },
    pools: [[GX, 3, 1.2, 5.5, '#ffe6a6', .6]],
    window: [10, 3.75, .2, 1.5, 2.2, 'z'], motes: [1, .95, .75],
    build(k: Kit) {
      const { b, bare, signs, foot, D, L } = k, gold = L === 1 ? '#d9b877' : C.brass, gt = L === 1 ? T.wood : T.metal, teal = k.by('#a9cbc9', '#8cc3c4', '#79b8bd'), marble = k.by('#efe4cf', '#f3f0ec', '#fbf9f6');
      k.shell({ trim: k.by('#e6d8bd', '#f4efe6', '#ffffff'), trimT: 0, floor: '#ffffff', wall: k.by('#f0eee4', '#f6f4ee', '#fbfaf6'), wains: [teal, gold], backGap: [4.6, 7.4] });
      // the gate: open sky behind two leaves of gold
      bare.box(GX, -.1, -.5, 3.4, 5.6, .1, '#ffffff', T.glow); signs.push(['sky', GX, 2.9, -.4, 3.1, 5.2, 'z']);
      for (let i = 0; i < 3; i++) b.box(GX, i * .3, (1.5 - i * .42) / 2, 2.6 - i * .16, .3, 1.5 - i * .42, marble, 0);
      b.add(arch(2.6, 4.0, .3, .22), b.mat(GX, .85, -.2), gold, gt);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = GX + s * (1.3 + i * .02), z = .1 + i * .24; b.cyl(x, .3, z, .035, .035, 2.6 - i * .22, gold, T.metal, 6); b.ball(x, 2.95 - i * .22, z, .07, gold, T.metal, {}, 8); }
      if (L > 1) for (const n of ['colA', 'colB']) { const o = foot[n]; k.column((o[0] + o[2]) / 2, .35, 5.2, .21, marble, gold); }
      // clouds: at the walls, along the front edge, and the one the seal hangs from
      for (const [x, y, z, r] of [[J[0] - .45, 4.72, J[1], .34], [J[0], 4.85, J[1] - .1, .46], [J[0] + .48, 4.74, J[1], .36], [J[0] + .1, 4.62, J[1] + .25, .3]]) b.ball(x, y, z, r, '#ffffff', 0, { sy: .75 }, 10);
      for (let i = 0; i < 15; i++) bare.ball(i * .86, -.25, D + .16, .5 + (i % 3) * .13, i % 2 ? '#ffffff' : '#f1f5fd', 0, { sy: .75 }, 10);
      for (let i = 0; i < 13; i++) bare.ball(12.1, -.3, i * .95, .5 + (i % 3) * .1, i % 2 ? '#ffffff' : '#f1f5fd', 0, { sy: .75 }, 10);
      for (const [x, z, r] of [[.3, 4.1, .4], [.15, 6.6, .45], [9.5, .25, .4], [11.8, .4, .5], [.2, 9.8, .5]]) bare.ball(x, .02, z, r, '#ffffff', 0, { sy: .6 }, 10);
      // Bev's counter: one tray for each wing
      const q = foot.counter, y = k.counter(q, { body: marble, bt: 0, top: L === 1 ? '#e2cfa6' : '#ffffff', panel: k.by('#fff', '#dfeef0', '#e6f2f3'), trim: gold });
      for (let i = 0; i < k.by(2, 4, 6); i++) { const x = 1.9 + i * .47; b.box(x, y, 5.3, .38, .05, .52, ['#8fc6c9', '#f0c98a'][i % 2], 0); b.box(x, y + .05, 5.32, .3, .04 + (i % 3) * .06, .42, C.paper, T.paper); b.box(x, y + .1 + (i % 3) * .06, 5.12, .16, .05, .07, gold, T.metal); }
      b.scroll(4.4, y, 5.55, .5, .2);
      // shelves of prayers along the left wall
      for (const [yy, z, w] of [[2.55, 2.2, 2.3], [3.55, 2.2, 2.3], ...(L > 1 ? [[2.75, 5.6, 2.2]] : [])] as number[][]) { b.box(.25, yy, z, .5, .09, w, gold, gt); for (let i = 0; i < 4 + L; i++) { const u = z - w / 2 + .25 + i * (w - .5) / (3 + L); b.cyl(.28, yy + .1, u, .1, .1, .42, i % 3 ? C.paper : '#cfe6ea', 0, 8, { z: Math.PI / 2 }); if (i % 2) b.cyl(.28, yy + .28, u + .1, .09, .09, .4, C.paper, 0, 8, { z: Math.PI / 2 }); } }
      if (foot.staples) { const h = k.table(foot.staples, .95, marble, gold, 0); b.papers(1.95, h, 2.65, .3, .14 + L * .06, .4, 1); b.papers(.92, h, 2.62, .3, .3, .4, 2); }
      if (foot.harp) { harp(b, 2.6, 0, .5, k.by(.95, 1.15, 1.3), gold); b.box(3.05, 1.3, .1, .6, .5, .14, marble, 0); }
      if (foot.list) { lectern(b, 8.4, 2.65, gold, gt); b.box(9.4, 2.4, .08, 1.3, 1.3, .1, k.by('#cbb48a', teal, teal), T.wood); for (let i = 0; i < 4 + L * 2; i++) { const x = 8.95 + (i % 5) * .23, yy = 3.3 - Math.floor(i / 5) * .55; b.cyl(x, yy, .16, .05, .05, .03, gold, T.metal, 8, { x: Math.PI / 2 }); b.box(x, yy - .3, .16, .035, .28, .03, gold, T.metal); b.box(x + .05, yy - .28, .16, .08, .035, .03, gold, T.metal); } }
      if (foot.board) { const yy = k.counter(foot.board, { body: marble, bt: 0, top: '#ffffff', trim: gold }, .95); for (const x of [10.15, 10.45, 11.45]) b.papers(x, yy, 3.6, .22, .05, .3, x); b.cyl(10.95, yy, 3.55, .14, .14, .07, '#b98654', T.wood, 12); }
      if (L > 1) { k.picture('window', 10, 3.75, 0, 1.5, 2.2, 'z', gold, T.metal); k.picture('wings', 3.35, 3.9, 0, 1.3, 1.0, 'z', gold, T.metal); }
      if (L > 2) { const o = foot.fountain, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2; b.lathe(x, 0, z, [[0, 0], [.62, 0], [.64, .5], [.52, .5], [.5, .36], [0, .36]], marble, 0, 18); b.lathe(x, .36, z, [[.1, 0], [.08, .7], [.36, .84], [.3, .84], [0, .8]], marble, 0, 14); bare.cyl(x, .38, z, .5, .5, .03, '#a8dcf0', T.glow, 18); bare.cyl(x, 1.2, z, .28, .28, .03, '#a8dcf0', T.glow, 14); k.rug(6, 4.3, 1.5, 4.9, '#8cc3c4'); }
      else if (L > 1) k.rug(6, 6.2, 1.5, 1.2, '#8cc3c4');
      k.ropes((x, z) => (L === 1 ? k.stake(x, z, '#e2cfa6') : k.post(x, z, C.brass)), k.by('#e8dcc0', '#7fc0c2', '#6bb3b8'), k.by(.04, .06, .065), 1, k.by(2.8, 2.2, 2.2));
      for (const [x, yy, z] of k.by([[2.6, 4.5, 1.6]], [[2.4, 4.5, 1.6], [9.2, 4.5, 1.6]], [[2.2, 4.4, 1.6], [8.9, 4.5, 1.6], [11, 4.4, 2.2]]) as [number, number, number][]) k.lamp(x, yy, z, C.brass, '#fff0c0', 'ring');
    },
    ram: head('#7fc0c2', C.brass, '#fbf7ee', C.brass, 0),
    parts: (L, sim) => [
      ...(sim.foot.staples ? [{ at: [1.42, 1.02, 2.62] as [number, number, number], build(b: Kit['b']) { b.box(0, .16, 0, .74, .12, .2, '#d8586a', 0); b.box(0, .1, 0, .7, .06, .16, '#8a8f98', T.metal); }, move: (m: { rotation: { z: number } }, t: number, s: typeof sim) => { const j = s.jolt.stapler ?? 0; m.rotation.z = j ? .32 * Math.abs(Math.sin(t * 9)) : .2; } }] : []),
      ...(sim.foot.board ? [{ at: [10.95, 1.32, 3.5] as [number, number, number], build(b: Kit['b']) { b.cyl(0, -.12, 0, .1, .1, .26, '#8a5a34', T.wood, 10, { x: 0 }); b.box(.3, -.03, 0, .46, .06, .06, '#8a5a34', T.wood); }, move: (m: { rotation: { z: number } }, t: number, s: typeof sim) => { const j = s.jolt.gavel ?? 0; m.rotation.z = j ? .9 * Math.abs(Math.sin(t * 9)) : .15; } }] : []),
      { at: [J[0] + 1.9, 4.6, 1.4], build(b) { for (const [x, y, r] of [[-.4, 0, .28], [0, .1, .38], [.42, 0, .26]]) b.ball(x, y, 0, r, '#ffffff', 0, { sy: .7 }, 8); }, move(m, t) { m.position.x = 7.6 + Math.sin(t * .13) * 2.6; m.position.y = 4.75 + Math.sin(t * .5) * .1; m.visible = L > 1; } },
    ],
    tint(x, z) { const h = near(x, z, GX, 1, 5); return [1 + h * .1, 1 + h * .05, 1.02 - h * .06]; },
    glow(g, t) { const br = 1 + Math.sin(t * 1.4) * .07; g(GX, 2.7, .4, 4.6 * br, 4.2 * br, 1, .92, .66, .42); for (const [x, w] of [[-.8, .9], [0, 1.2], [.8, .8]]) g(GX + x, 1.9, 1.1 + Math.abs(x) * .3, w, 3.0, 1, .94, .7, .13 * br, 1); g(GX, .06, 3.4, 4, 4, 1, .92, .66, .2, 0, 1); },
    props(put, t, s) {
      if (s.jolt.harp) for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1; put('note', 3.0 + Math.sin(t * 2 + i * 2) * .3, 2.1 + u * 1.5, .9, .5, { a: Math.min(1, u * 5, (1 - u) * 3), rot: Math.sin(t * 3 + i) * .3 }); }
      if (s.jolt.keys) put('key', 8.4 + Math.sin(t * 6) * .1, 1.75, 2.7, .6, { rot: Math.sin(t * 9) * .5 });
    },
    life(dt, puff) { if (Math.random() < dt * 2.5) puff('star', GX - 1.2 + Math.random() * 2.4, 1.4 + Math.random() * 2, .6, 1, { v: .15, vy: .5, life: 1.6, s: .005, vr: 2, drag: .2 }); },
    gone(e, puff) { puff('star', e.x, 3.2, .5, 9, { v: 2.4, vy: 1.4, life: .8, s: .01 }); },
    signs(p) {
      const { x } = p;
      p.cell('sky', 0, 0, 420, 700, (w, h) => { p.fade(w, h, '#8fd0f0', '#cdeaf6', '#fff2c8', '#ffffff'); p.dot(210, 330, 130, 'rgba(255,248,214,.8)'); p.clouds(w, 520, '#ffffff', 1.5); x.strokeStyle = '#e0b45a'; x.lineWidth = 7; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(70 + i * 35, 540); x.lineTo(70 + i * 35, 420 - Math.sin(i / 8 * Math.PI) * 60); x.stroke(); } });
      p.cell('window', 440, 0, 300, 440, (w, h) => { p.fade(w, h, '#a7dcf2', '#e6f6fb', '#fff6da'); p.clouds(w, 330, '#ffffff', 1.2); for (let i = 0; i < 6; i++) { x.fillStyle = ['rgba(255,196,120,.45)', 'rgba(130,200,205,.45)', 'rgba(255,170,180,.4)'][i % 3]; x.beginPath(); x.moveTo(150, 170); x.arc(150, 170, 130, i * TAU / 6, (i + 1) * TAU / 6); x.fill(); } p.dot(150, 170, 40, '#fff3c4', 6); p.bars(w, h, 2, 3, '#e0a844', 12); });
      p.cell('wings', 440, 460, 340, 260, (w, h) => { p.plate(w, h, '#dff0f2', '#e0a844'); for (const s of [-1, 1]) p.shape('#ffffff', 8, () => { x.moveTo(170 + s * 16, 196); x.quadraticCurveTo(170 + s * 50, 70, 170 + s * 126, 66); x.quadraticCurveTo(170 + s * 130, 120, 170 + s * 92, 136); x.quadraticCurveTo(170 + s * 70, 190, 170 + s * 16, 196); }); x.beginPath(); x.ellipse(170, 62, 42, 12, 0, 0, TAU); x.lineWidth = 11; x.strokeStyle = '#e8ab2e'; x.stroke(); });
    },
  },
};
export default heaven;
