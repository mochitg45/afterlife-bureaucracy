import * as THREE from 'three';
import { C, T, type Kit } from '../kit';
import { makePath } from '../sim';
import type { Part, Pt, Recipe, Rect } from '../recipe';
import { crane, head, lectern, mix, near, TAU, work } from './common';

/** Limbo: an archive with no far wall. The aisles run off into fog, and so does everybody who is filed. */
const J: Pt = [6.6, 6.1], AX = 9.2, KRAFT = '#c2a982';
const roof = () => new THREE.ConeGeometry(1, .7, 4), ring = (r = .22) => new THREE.TorusGeometry(r, .04, 6, 14);
const limbo: Recipe = {
  id: 'limbo',
  plan: {
    layout({ level, crew }) {
      const f: Record<string, Rect> = {
        shelfA: [.3, 0, 4.7, .75], cabinet: [5.0, 0, 7.5, .8], shelfC: [10.6, 0, 11.4, 3.4], counter: [2.6, 5.2, 5.2, 6.0],
        ropeFront: [2.7, 10.45, 11.2, 10.55], ropeLeft: [2.65, 6.9, 2.75, 10.55], ropeMid: [5.0, 8.5, 11.2, 8.6], post: [5.4, 4.6, 6.0, 5.1],
      };
      if (level > 1) f.boxes = [.1, 6.6, 1.2, 7.7];
      if (level > 2) f.cart = [.2, 8.6, 1.5, 9.5];
      if (crew.includes('l-registrar')) f.box7 = [.7, 2.35, 2.1, 2.95];
      if (crew.includes('l-archivist')) f.index = [3.2, 2.35, 4.4, 2.9];
      if (crew.includes('l-forgotten')) f.crate = [.1, 5.45, 1.5, 6.1];
      return f;
    },
    queue: makePath([[11.7, 9.6], [3.7, 9.6], [3.7, 7.5], [J[0], 7.5], J], .6),
    cap: { 1: 6, 2: 8, 3: 9 },
    judge: 'l-lost-found',
    posts: {
      'l-registrar': work([1.4, 1.7], [.9, 1.2], { say: 'b_clip', jolt: 'box7', for: 2, every: 5, puff: [1.4, 1.4, 2.6] }),
      'l-archivist': work([3.8, 1.7], [4.6, 1.3], { every: 3, puff: [3.8, 1.5, 2.7], say: 'b_drop', jolt: 'dust', for: 1.2 }),
      'l-keeper': work([6.75, 1.5], [5.6, 1.3], { say: 'b_key', jolt: 'cabinet', for: 2.4, every: 6 }),
      'l-forgotten': work([1.2, 4.75], [.6, 3.7], { say: 'b_zzz', every: 7 }),
      'l-lost-found': work([4.0, 4.4], [5.6, 3.6], { say: 'b_sock', every: 4, puff: [3.6, 1.6, 5.5], jolt: 'halos' }),
    },
    visit: [[8.6, 7.35], [10.9, 6.5]],
    exits: [{ mark: 'up', path: makePath([J, [6.9, 4.2], [AX, 3.2], [AX, -1.6]], .8), over: [], speed: 1.7, fade: 3.4, y: (_x, _z, left) => .1 + Math.sin(left * 2) * .08, tint: (s) => mix([.95, .95, 1.05], [.8, .8, 1], Math.min(1, s.out / 5)) }],
    trot: [[8.5, 3.6], [6.0, 3.2], [2.6, 3.7], [7.4, 4.8], [9.4, 4.4], [9.6, 6.0]], barks: [0, 2],
    spots: [[2.8, 4.4, 0.1], [9.4, 4.8, 0.1], [0.1, 4.2, 1], [8.8, 0.2, 1], [7.8, 4.9, 0.1]],
  },
  look: {
    floor: { 1: 1, 2: 1, 3: 5 }, floor2: '#b9b2cc', back: '#aaa5c0',
    hemi: ['#dcd9f0', '#8a84a0', 1.95], sun: ['#e4dcf4', 1.1],
    lamp: { color: '#ffd9a0', k: .85, r: 4.5 }, walls: [1, 0],
    pools: [[3.9, 2.0, 5.6, 2.8, '#ffc878', .7]],
    fog: ['#aaa5c0', 1.9], window: [.2, 3.4, 3.4, 1.0, 1.5, 'x'], motes: [.85, .85, 1],
    build(k: Kit) {
      const { b, bare, foot, L } = k, wood = k.by('#8a7a78', '#74646c', '#5f5064'), box = [KRAFT, '#b29a7c', '#cbb795'], file = ['#a9a2b4', '#8f98ac', '#b7a59a', '#7d7690'], top = k.by('#a89684', '#9a8478', '#8a6f74');
      k.shell({ trim: k.by('#7d7480', '#6b6074', '#5a4e68'), floor: k.by('#b2acbc', '#bab4c8', '#cfcadc'), wall: k.by('#a9a3b4', '#aaa4ba', '#a7a0bc'), back: false, wains: [k.by('#8f8898', '#857d96', '#7a7092'), k.by('#7d7480', '#6b6074', '#c9a45a')] });
      // beyond the back edge: more floor, more shelves, less and less of either
      bare.box(6, -.12, -4, 12, .12, 8, '#aaa5c0', 0); bare.box(6, -1, -8, 26, 9, .1, '#aaa5c0', T.glow);
      for (const [x, z, h] of [[1.2, -2.2, 5.2], [3.7, -3.6, 5.8], [6.1, -2.0, 4.9], [11.7, -2.2, 5.6], [7.4, -5, 6.2], [11.2, -5, 6.2]]) { b.box(x, 0, z, 1.9, h, .9, '#8f88a6', 0); for (let i = 1; i < 6; i++) b.box(x, i * h / 6, z + .46, 1.7, .08, .06, '#766f90', 0); }
      const stock = (s: number) => (x: number, y: number, z: number, w: number, i: number) => { if ((i + s) % 2) k.boxes(x, y, z, w, box[(i + s) % 3], .62, .5); else k.books(x, y, z, w, file, .66, .42, i * 3 + s); };
      k.shelves(foot.shelfA, k.by(3.3, 4.2, 4.9), k.by(3, 4, 5), wood, '#5a5168', stock(0));
      { const o = foot.shelfC, h = k.by(3.2, 4.0, 4.6), x = (o[0] + o[2]) / 2, n = k.by(3, 4, 4); for (const z of [o[1] + .06, 1.7, o[3] - .06]) b.box(x, 0, z, .8, h, .12, wood, T.wood); for (let i = 0; i <= n; i++) { const y = i * (h - .1) / n; b.box(x, y, 1.7, .8, .1, 3.4, wood, T.wood); if (i < n) for (let j = 0; j < 5; j++) if ((i * 5 + j * 3) % 7) b.box(x, y + .1, .42 + j * .64, .7, .45 + (j % 3) * .1, .52, box[(i + j) % 3], 0); } }
      // the Keeper's cabinet: older than the building
      { const o = foot.cabinet, x = (o[0] + o[2]) / 2, h = k.by(3.0, 3.6, 4.2), c = k.by('#6f6478', '#5b5070', '#4c4066'), t = k.by('#9a8f86', C.brass, C.brass); b.rect(o, 0, h, c, 0); b.box(x, h, .4, 2.7, .2, .95, c, 0); if (L > 1) { b.add(roof(), b.mat(x, h + .4, .4, { y: Math.PI / 4, sx: 1.7, sz: .55 }), c, 0); b.ball(x, h + .7, .4, .13, t, T.metal); } for (const s of [-1, 1]) { b.box(x + s * .6, .22, .82, 1.05, h - .42, .06, k.by('#7d7288', '#6a5f82', '#5a4d78'), 0); b.cyl(x + s * .16, h * .46, .88, .05, .05, .3, t, T.metal, 8); } bare.box(x, .3, .87, .06, h - .6, .03, '#c9b8ff', T.glow); if (L > 2) for (const s of [-1, 1]) for (const y of [.7, 2.9]) b.add(ring(), b.mat(x + s * .62, y + .3, .88), t, T.metal); }
      // the ladder nobody came back down
      b.tube([[4.35, 0, 1.35], [4.35, k.by(3.2, 4.0, 4.7), .75]], .05, '#a58a68', T.wood, 1); b.tube([[4.85, 0, 1.35], [4.85, k.by(3.2, 4.0, 4.7), .75]], .05, '#a58a68', T.wood, 1); for (let i = 1; i < 8; i++) { const u = i / 8, h = k.by(3.2, 4.0, 4.7); b.box(4.6, u * h, 1.35 - u * .6, .5, .06, .08, '#a58a68', T.wood); }
      // lost and found: umbrellas, one glove, fourteen halos
      const y = k.counter(foot.counter, { body: wood, top, tt: T.wood, panel: k.by('#94867f', '#85788a', '#76688a'), trim: L === 3 ? C.brass : undefined });
      b.box(3.1, y, 5.6, .8, .3, .5, KRAFT, 0); for (let i = 0; i < k.by(2, 4, 6); i++) b.add(ring(.16), b.mat(2.85 + (i % 3) * .24, y + .36 + (i >> 1) * .07, 5.6, { x: 1.2, z: i * .5 }), '#ffd86a', T.glow);
      b.ball(4.75, y + .12, 5.6, .16, '#d8586a', 0, { sx: 1.3, sy: .7 }, 8); if (L > 1) { b.papers(4.4, y, 5.6, .3, .3, .4, 1); k.candle(2.5 + .25, y, 5.85, .2); }
      crane(k, J, [5.7, 4.85], 0, k.by('#8a7f86', '#8a7f9a', C.brass), T.metal, 4.4);
      if (foot.box7) { const h = k.table(foot.box7, .9, top, wood); b.papers(1.0, h, 2.65, .35, .3, .4, 2); b.papers(1.9, h, 2.65, .3, .16, .4, 1); }
      if (foot.index) { lectern(b, 3.8, 2.62, wood); k.candle(4.3, 1.0, 2.6, .24); b.cyl(4.3, 0, 2.6, .05, .05, 1.0, wood, T.wood, 6); }
      if (foot.crate) { k.crate(.5, 0, 5.78, .62, '#9a8474'); b.papers(1.1, 0, 5.78, .55, .5, .5, 3); k.candle(1.1, .5, 5.78, .2); }
      if (foot.boxes) { k.boxes(.1, 0, 6.95, 1.1, KRAFT, .55, .6); k.boxes(.2, .55, 6.95, .7, box[2], .5, .55); b.papers(.6, 0, 7.45, .7, .35, .4, 1); }
      if (foot.cart) { const o = foot.cart; b.rect(o, .2, .1, wood, T.wood); for (const x of [o[0] + .15, o[2] - .15]) for (const z of [o[1] + .1, o[3] - .1]) b.cyl(x, 0, z, .1, .1, .1, C.ink, 0, 8, { z: Math.PI / 2 }); k.boxes(.3, .3, 9.05, 1.1, box[1], .55, .6); }
      // cobwebs, a clock with no hands, a very old notice
      k.picture('clock', 0, 4.2, 5.6, 1.0, 1.0, 'x', wood); k.picture('board', 0, 3.1, 7.2, 1.3, 1.0, 'x', wood); if (L > 1) k.picture('window', 0, 3.4, 3.4, 1.2, 1.7, 'x', wood);
      k.signs.push(['web', .03, 4.7, 9.7, 1.3, 1.3, 'x']);
      if (L > 2) { k.rug(9.2, 3.0, 1.5, 6, '#6c5f8c'); k.rug(6.6, 6.1, 1.4, 1.2, '#6c5f8c'); }
      k.ropes((x, z) => (L === 1 ? k.stake(x, z, '#8a7a78') : k.post(x, z, L === 2 ? '#8f8a98' : C.brass)), k.by('#a59cae', '#7f749a', '#6c5f9c'), k.by(.04, .06, .065), 1, k.by(2.8, 2.2, 2.2));
      for (const [x, yy, z] of k.by([[4.9, 4.2, 2.4]], [[2.6, 4.4, 2.2], [8.0, 4.6, 2.2]], [[2.6, 4.4, 2.2], [7.9, 4.6, 2.2], [10.2, 4.2, 3.9]]) as [number, number, number][]) k.lamp(x, yy, z);
      if (L > 1) for (const [x, z] of [[9.2, -1.4], [9.2, -3.4]]) bare.ball(x, 4.6, z, .14, '#f4e3c8', T.glow);
    },
    ram: head('#7a7092', '#8a7f9a', '#8f6f5c', '#8a7f9a'),
    parts: () => [
      { at: [1.5, 1.0, 2.6], build(b) { b.box(0, 0, 0, .56, .34, .42, KRAFT, 0); b.box(0, .1, .22, .2, .14, .02, C.paper, 0); }, move(m, t, s) { m.visible = !!s.foot.box7; const j = s.jolt.box7 ?? 0; m.position.y = 1.0 + (j ? Math.abs(Math.sin(t * 5)) * .16 : 0); m.rotation.y = j ? Math.sin(t * 5) * .3 : 0; } },
      { at: [1.5, 1.36, 2.6], build(b) { b.box(0, 0, 0, .6, .09, .46, KRAFT, 0); }, move(m, t, s) { m.visible = !!s.foot.box7; const j = s.jolt.box7 ?? 0; m.position.y = 1.36 + (j ? .28 + Math.abs(Math.sin(t * 5)) * .16 : 0); m.rotation.z = j ? .3 : 0; } },
    ] satisfies Part[],
    tint(x, z) { const l = near(x, z, 3.9, 5, 3.5), f = Math.max(0, 1 - z / 3) * .25; return mix([.93 + l * .1, .91 + l * .05, .98 - l * .05], [.78, .77, .92], f); },
    glow(g, t, s) {
      const w = Math.sin(t * .5) * .3;
      g(AX + w, 1.7, 0, 4.4, 4.2, .66, .64, .8, .42); g(5.5 - w, 2.6, .3, 9, 1.8, .6, .58, .74, .1); g(AX - w, .08, 2.6, 4.2, 5.4, .68, .66, .82, .3, 0, 1); g(6 + w, .3, 8.9, 8, 1.4, .62, .6, .78, .12);
      if (s.jolt.cabinet) g(6.25, 1.9, 1.0, 1.4, 4.6, .74, .6, 1, .75);
    },
    props(put, t, s) {
      for (let i = 0; i < 3; i++) { const u = (t * .05 + i / 3) % 1; put('puff', 11.5 - u * 9, .35 + Math.sin(t * .6 + i * 2) * .12, 1.2 + i * .5, 1.5 + i * .3, { a: Math.sin(u * Math.PI) * .22, tint: [.8, .78, .95] }); }
      if (s.jolt.dust) for (let i = 0; i < 4; i++) put('puff', 3.5 + i * .2, 1.6 + ((t * .8 + i * .3) % 1) * .8, 2.7, .3, { a: .5, tint: [.85, .82, .85] });
    },
    life(dt, puff) { if (Math.random() < dt * .5) puff('paper', 1 + Math.random() * 6, 4.6, .8, 1, { v: .3, vy: -.6, life: 3.4, s: .006, vr: 1.2, drag: 0 }); },
    signs(p) {
      const { x } = p;
      p.cell('clock', 0, 0, 240, 240, () => { p.dot(120, 120, 116, C.ink); p.dot(120, 120, 104, '#e6e0ea'); for (let i = 0; i < 12; i++) { x.save(); x.translate(120, 120); x.rotate(i * TAU / 12); x.fillStyle = '#6b6074'; x.fillRect(-4, -96, 8, i % 3 ? 14 : 26); x.restore(); } p.dot(120, 120, 9, C.ink); });
      p.cell('board', 260, 0, 338, 260, (w, h) => { x.fillStyle = '#97876f'; x.fillRect(0, 0, w, h); for (const [a, b, c, d, r] of [[24, 30, 110, 130, -.07], [160, 24, 140, 90, .04], [170, 136, 100, 100, -.03], [40, 176, 96, 60, .06]]) { x.save(); x.translate(a, b); x.rotate(r); x.fillStyle = C.ink; x.fillRect(-2, -2, c + 4, d + 4); x.fillStyle = '#e9e2d0'; x.fillRect(0, 0, c, d); x.fillStyle = '#a59a94'; for (let y = 16; y < d - 8; y += 15) x.fillRect(10, y, c - 24, 4); x.restore(); } });
      p.cell('window', 620, 0, 260, 368, (w, h) => { p.fade(w, h, '#8f8ab0', '#b9b2d0', '#dcd6e6'); p.dot(180, 90, 40, '#eae6f4'); p.clouds(w, 290, '#c9c3dc', 1); p.bars(w, h, 2, 3, '#5f5470', 13); });
      p.cell('web', 0, 260, 256, 256, () => { x.strokeStyle = 'rgba(245,242,255,.75)'; x.lineWidth = 3; for (let i = 0; i <= 5; i++) { const a = i * Math.PI / 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); x.stroke(); } for (const r of [70, 130, 190, 236]) { x.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * Math.PI / 10; if (i) x.quadraticCurveTo(Math.cos(a - .157) * r * .86, Math.sin(a - .157) * r * .86, Math.cos(a) * r, Math.sin(a) * r); else x.moveTo(r, 0); } x.stroke(); } });
    },
  },
};
export default limbo;
