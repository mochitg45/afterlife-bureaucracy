import * as THREE from 'three';
import { arch, C, T, type Kit } from '../kit';
import { hopUp, makePath, steps, W } from '../sim';
import type { Sim, Script, Walker } from '../sim';
import type { P3, Path, Pt, Recipe, Rect } from '../recipe';

/** Intake: the first office. A line that folds once round the ropes, a big press, stairs up and stairs down. */
type V3 = P3;
/** Centre of the Arrivals door on the left wall: where the line comes in. */
const DOOR = 9.55, TAU = Math.PI * 2;
/** The judging spot, under the big stamp. */
const J: Pt = [6.1, 5.7];
const STAIRS = { x0: 8.8, x1: 10.8, z0: 0, z1: 3, h: 1.8, n: 5 };
const PIT = { x0: 9.9, x1: 11.9, z0: 7, z1: 8.8, h: 1.9, n: 5 };
const HOME = { dave: [3.95, 2.95], seraphine: [1.6, 1.65], gary: [1.62, 6.3], auditor: [6.95, 1.2] } satisfies Record<string, Pt>;
const ROW1 = 9.55, ROW2 = 7.2, SX = (STAIRS.x0 + STAIRS.x1) / 2, PZ = (PIT.z0 + PIT.z1) / 2;
const UP: Path = makePath([J, [SX, J[1]], [SX, 3.4], [SX, -0.4]], 0.7), DOWN: Path = makePath([J, [9.4, J[1]], [9.4, PZ], [PIT.x1, PZ]], 0.45);

// Each person is a little loop: `yield seconds` waits, `yield [x, z]` walks there around the furniture.
function* dave(w: Walker, s: Sim): Script {
  for (;;) {
    const goal = s.served + 6;
    while (s.served < goal) yield 0.4;                                     // judges with the big press
    yield 0.6;
    while (s.aisle) yield 0.3;
    s.aisle = w.id; w.away = true;                                         // one at a time along the back wall
    yield [4.25, 1.4]; yield 0.7; w.carry = 'stack'; s.puff('rustle', 4.25, 1.3, 0.7); yield 0.3; // fetches blank forms
    yield HOME.dave as Pt; w.carry = null; w.away = false; s.aisle = null; s.puff('drop', 3.7, 1.7, 4.3);
  }
}
function* seraphine(w: Walker, s: Sim): Script {
  for (;;) {
    yield 1.2 + s.rnd();
    yield [1.05, 2.45]; yield 0.4; w.carry = 'folder'; s.puff('rustle', 0.9, 1.5, 3.1); yield 0.3;  // takes a case file off the printer
    while (s.aisle) yield 0.3;
    s.aisle = w.id;
    // she keeps to the two drawers on the left: the others are behind Dave's head
    const [x0, , x1] = s.foot.cabinets, cols = Math.round((x1 - x0) / 0.78), col = Math.floor(s.rnd() * 2);
    const dx = x0 + (col + 0.5) * (x1 - x0) / cols, row = s.level === 1 ? 1 : 2;
    yield [dx, 1.5]; w.rise = row === 2 ? 1.0 : 0.25; yield 0.7;            // floats up to the top drawer
    s.drawer = { col, cols, row, t: 0, open: 1 }; yield 0.55; w.carry = null; s.puff('rustle', dx, 1.8, 1.0); yield 0.6;
    if (s.drawer) s.drawer.open = 0;
    yield 0.4; w.rise = 0; yield 0.5;
    yield HOME.seraphine as Pt; s.aisle = null;
    if (s.rnd() < 0.4) s.say(w, 'b_ok');
  }
}
function* gary(w: Walker, s: Sim): Script {
  for (let n = 0; ; n++) {
    s.say(w, 'b_coffee', 2.2); yield 4.2 + s.rnd() * 1.5;                   // the union-mandated coffee
    yield [1.8, 4.2]; yield 0.4;                                          // inspects the printer
    if (n % 3 === 1) { w.kick = 0.35; yield 0.2; s.jolt.printer = 1.4; s.puff('kick', 0.9, 1.4, 3.8); yield 0.5; s.reactTo(w, 'true'); yield 1.6; }
    w.carry = 'paper'; s.puff('rustle', 0.9, 1.6, 3.8); yield 0.5;
    yield [2.4, 5.1]; yield 0.4; w.carry = null; s.puff('drop', 3.1, 1.6, 4.7); yield 0.3;
    yield HOME.gary as Pt;
  }
}
function* auditor(w: Walker, s: Sim): Script {
  for (;;) {
    yield 3 + s.rnd() * 1.5;
    yield [8.25, 4.35]; yield 1.0;                                        // watches the line from the end of the desk
    const from = s.souls[1] ?? s.souls[0];
    if (from) { s.ev.push({ type: 'bribe', from, to: w }); yield 0.75; w.carry = 'env'; s.reactTo(w, 'happy'); yield 0.9; } else yield 1;
    yield [7.95, 1.3]; yield 0.5;
    if (w.carry) { w.carry = null; s.say(w, 'b_coin'); s.puff('coin', 7.8, 1.7, 0.8); }
    yield 0.8;                                                            // into the safe
    yield HOME.auditor as Pt;
  }
}

const intake: Recipe = {
  id: 'intake',
  plan: {
    layout({ level, crew }) {
      const f: Record<string, Rect> = {
        desk: [2.9, 3.9, 7.5, 4.9],
        forms: [3.75, 0, 4.75, 0.8],
        cabinets: [0.45, 0, level === 1 ? 1.95 : level === 2 ? 2.75 : 3.55, 0.85],
        stairs: [STAIRS.x0, 0, STAIRS.x1, STAIRS.z1],
        pit: [PIT.x0, PIT.z0, PIT.x1, PIT.z1],
        printer: [0.1, 3.0, 1.4, 4.0],
        ropeMid: [5, 8.35, 7.3, 8.45],
        ropeTop: [7.05, 6.35, 8.85, 6.45],
        ropeRight: [8.8, 6.35, 8.9, 10.55],
        ropeFront: [level === 1 ? 5 : 1.1, 10.45, 8.9, 10.55],
      };
      if (level > 1) { f.ropeLeft = [5, 6.45, 5.1, 8.4]; f.plant = [0.1, 4.55, 0.7, 5.15]; }
      if (level > 2) f.scales = [11.05, 0.1, 11.9, 0.95];
      if (crew.includes('gary')) f.coffee = [0, 5.35, 0.9, 7.15];
      if (crew.includes('auditor')) { f.ledger = [6.2, 1.75, 7.8, 2.4]; f.safe = [7.35, 0, 8.25, 0.8]; }
      return f;
    },
    queue: makePath([[0.1, ROW1], [8.05, ROW1], [8.05, ROW2], [J[0], ROW2], J], 0.6),
    cap: { 1: 5, 2: 7, 3: 9 },
    posts: {
      dave: { at: HOME.dave as Pt, flip: true, errand: dave, idle: [5, { carry: 'stack', puff: ['rustle', 3.7, 1.7, 4.3] }, 1.2, { carry: null, puff: ['drop', 3.7, 1.7, 4.3] }] }, // at his desk Dave faces the press
      seraphine: { at: HOME.seraphine as Pt, errand: seraphine, idle: [4, { carry: 'folder' }, 1.5, { carry: null, say: 'b_ok' }] },
      gary: { at: HOME.gary as Pt, errand: gary, idle: [1, { say: 'b_coffee' }, 5] },
      auditor: { at: HOME.auditor as Pt, errand: auditor, idle: [5, { say: 'b_coin', puff: ['coin', 7.8, 1.7, 0.8] }, 2] },
    },
    // the lounge rug, and the landing between Heaven and Hell
    visit: [[3.55, 6.8], [10.85, 4.5]],
    exits: [
      { mark: 'up', path: UP, over: ['stairs'], wear: ['wings', 'halo'], y(_x, z) { const q = (STAIRS.z1 + 0.25 - z) / (STAIRS.z1 - 0.45) * STAIRS.n; return steps(q, STAIRS.n, STAIRS.h) + hopUp(q, STAIRS.n); }, fade: 1.3, tint: (s) => (s.z < 1 ? [1.25, 1.2, 1.05] : null) },
      { mark: 'down', path: DOWN, over: ['pit'], wear: ['horns', 'fire'], y(x) { const q = (x - PIT.x0 + 0.1) / (PIT.x1 - PIT.x0 - 0.1) * PIT.n; return -steps(q, PIT.n, PIT.h) + hopUp(q, PIT.n); }, tint: (s) => { if (s.y >= -0.2) return null; const d = Math.min(1, -s.y / 1.6); return [1, 0.82 - d * 0.3, 0.7 - d * 0.4]; } },
    ],
    trot: [[4.3, 7.7], [2.2, 5.2], [2.35, 3.2], [5.4, 2.7], [8.3, 3.2], [5.4, 2.7], [2.35, 3.2], [2.5, 7.9]], barks: [0, 4],
    judge: 'dave',
    spots: [[2.6, 4.7, 0.1], [7.6, 4.5, 0.1], [0.1, 4.2, 3.2], [10.4, 0.2, 10.1], [8.2, 0.3, 4.2]],
  },
  look: {
    floor: { 1: 0, 2: 1, 3: 2 }, floor2: '#a2b8a8',
    lamp: { color: '#ffc873', k: 0.74 },
    pools: [[9.8, 3.0, 1.4, 4.4, '#ffd98a', 0.95], [11.0, -0.3, 7.9, 2.6, '#ff6a2a', 0.6], [0.9, 1.6, 9.55, 2.6, '#7fb0ff', 0.5]],
    window: [0.2, 3.4, 1.9, 1.3, 1.6, 'x'],
    images: ['art/chars/dave.webp'],
    build(k: Kit) {
    const { b, bare, signs, lamps, L, foot, D } = k, wood = ['', '#a57a4e', C.wood, '#7c3f28'][L], top = ['', '#bf955f', C.top, '#a5603a'][L], brass = L === 1 ? '#9a8c74' : C.brass, wallC = ['', '#e6d8b8', '#f5e8cc', '#f8ebcb'][L], green = ['', '#93a283', C.green, '#5f9377'][L];
    // shell
    const slab = ['', '#cba97c', '#ddd0b8', '#efe5cd'][L];
    for (const r of [[0, 0, W, PIT.z0], [0, PIT.z0, PIT.x0, PIT.z1], [PIT.x1, PIT.z0, W, PIT.z1], [0, PIT.z1, W, D]] as Rect[]) bare.rect(r, -.12, .12, slab, T.floor);
    b.box(W / 2 - .1, -2.3, D + .1, W + .6, 2.16, .2, C.dark, T.wood); b.box(W + .1, -2.3, D / 2, .2, 2.16, D + .4, C.dark, T.wood);
    b.box(W / 2 - .1, -.16, D + .12, W + .64, .2, .26, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood); b.box(W + .12, -.16, D / 2, .26, .2, D + .3, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood);
    bare.box(W / 2 - .15, -.1, -.18, W + .4, 5.5, .34, wallC, T.plaster); bare.box(-.18, -.1, D / 2, .34, 5.5, D, wallC, T.plaster);
    b.box(W / 2 - .15, 5.36, -.18, W + .5, .18, .5, wood, T.wood); b.box(-.18, 5.36, D / 2, .5, .18, D + .1, wood, T.wood); b.box(-.18, -.12, D + .04, .36, 5.5, .1, wood, T.wood); b.box(W + .04, -.12, -.18, .1, 5.5, .36, wood, T.wood);
    const wains = (x0: number, x1: number) => { bare.box((x0 + x1) / 2, 0, .03, x1 - x0, 1.75, .07, green, T.panel); b.box((x0 + x1) / 2, 1.72, .07, x1 - x0, .14, .14, C.greenCap, 0); b.box((x0 + x1) / 2, 0, .06, x1 - x0, .2, .12, C.greenCap, 0); };
    const wainsL = (z0: number, z1: number) => { bare.box(.03, 0, (z0 + z1) / 2, .07, 1.75, z1 - z0, green, T.panel); b.box(.07, 1.72, (z0 + z1) / 2, .14, .14, z1 - z0, C.greenCap, 0); b.box(.06, 0, (z0 + z1) / 2, .12, .2, z1 - z0, C.greenCap, 0); };
    wains(0, STAIRS.x0); wains(STAIRS.x1, W); wainsL(0, DOOR - 1.1); if (D > DOOR + 2) wainsL(DOOR + 1.1, D);
    // arrivals door (left wall)
    const lm = (y: number, z: number, x = 0) => b.mat(x, y, z, { y: Math.PI / 2 });
    bare.add(arch(1.75, 3.3, .04, 0), lm(0, DOOR, .01), '#6f8fc4', T.glow); b.add(arch(1.75, 3.3, .16, .2), lm(0, DOOR), wood, T.wood);
    signs.push(['arrivals', .1, 4.3, DOOR, 1.5, 1.2, 'x']);
    // heaven: a real flight of steps to a glowing arch
    const sx = (STAIRS.x0 + STAIRS.x1) / 2, sw = STAIRS.x1 - STAIRS.x0, run = (STAIRS.z1 - .45) / STAIRS.n, rise = STAIRS.h / STAIRS.n;
    for (let i = 0; i < STAIRS.n; i++) { const z1 = STAIRS.z1 - i * run; b.box(sx, i * rise, z1 / 2, sw, rise, z1, L === 1 ? '#d3b688' : C.stone, L === 1 ? T.wood : 0); if (L > 1) { bare.box(sx, (i + 1) * rise, z1 - run / 2, 1.15, .03, run, '#e9b64c', T.cloth); bare.box(sx, i * rise, z1 + .01, 1.15, rise, .03, '#d79f38', T.cloth); } }
    bare.add(arch(1.6, 2.65, .05, 0), b.mat(sx, STAIRS.h, .02), '#fff3c4', T.glow); b.add(arch(1.6, 2.65, .2, .2), b.mat(sx, STAIRS.h, 0), L === 1 ? wood : C.brass, L === 1 ? T.wood : T.metal);
    signs.push(['heaven', sx, 4.95, .26, 1.7, 1.2, 'z']);
    if (L > 1) for (const x of [STAIRS.x0 + .12, STAIRS.x1 - .12]) { for (const i of [0, 2, 4]) { b.cyl(x, i * rise + rise, STAIRS.z1 - i * run - .2, .055, .055, .95, C.brass, T.metal, 8); b.ball(x, i * rise + rise + 1, STAIRS.z1 - i * run - .2, .12, C.brass, T.metal); } b.tube([[x, rise + .85, STAIRS.z1 - .2], [x, 5 * rise + .85, STAIRS.z1 - 4 * run - .2]], .05, C.brass, T.metal, 2); }
    // hell: a stairwell cut into the floor
    const pz = (PIT.z0 + PIT.z1) / 2, pd = PIT.z1 - PIT.z0, pr = (PIT.x1 - PIT.x0 - .1) / PIT.n, ph = PIT.h / PIT.n;
    bare.box((PIT.x0 + PIT.x1) / 2, -2.25, pz, PIT.x1 - PIT.x0, .1, pd, '#ff7a2c', T.glow); bare.box((PIT.x0 + PIT.x1) / 2, -2.2, PIT.z0 - .05, PIT.x1 - PIT.x0 + .1, 2.1, .1, '#6e2a22', 0); bare.box(PIT.x1 + .04, -2.2, pz, .08, 2.1, pd, '#7d2a20', 0);
    for (let i = 0; i < PIT.n; i++) { const x0 = PIT.x0 + i * pr; b.box(x0 + pr / 2, -2.2, pz, pr, 2.2 - (i + 1) * ph, pd, ['#8a4a3c', '#9c4a34', '#b4502c', '#d0622a', '#f0863a'][i], 0); bare.box(x0 + .05, -(i + 1) * ph + .004, pz, .09, .02, pd - .1, '#ffc27a', T.glow); }
    const rim = [[(PIT.x0 + PIT.x1) / 2, PIT.z0 - .06, PIT.x1 - PIT.x0 + .24, .14], [(PIT.x0 + PIT.x1) / 2, PIT.z1 + .06, PIT.x1 - PIT.x0 + .24, .14], [PIT.x1 + .03, pz, .12, pd]];
    for (const [x, z, w, d] of rim) b.box(x, 0, z, w, .12, d, L === 1 ? '#5a4a44' : '#7a2f25', 0);
    for (const x of [PIT.x0 + .1, 10.9, PIT.x1]) { b.cyl(x, .1, PIT.z0 - .06, .06, .05, 1.0, '#54403c', T.metal, 8); b.add(new THREE.ConeGeometry(.1, .28, 8), b.mat(x, 1.22, PIT.z0 - .06), '#54403c', T.metal); } b.box(10.9, .75, PIT.z0 - .06, 2, .07, .07, '#54403c', T.metal);
    b.box(10.9, 1.3, PIT.z0 - .1, 1.75, 1.25, .1, '#7a2f25', T.wood); signs.push(['hell', 10.9, 1.925, PIT.z0 - .03, 1.65, 1.15, 'z']);
    // judging desk
    const q0 = foot.desk, kx = (q0[0] + q0[2]) / 2, kz = (q0[1] + q0[3]) / 2, kw = q0[2] - q0[0], kd = q0[3] - q0[1];
    if (L === 1) { for (const x of [q0[0] + .15, kx, q0[2] - .15]) for (const z of [q0[1] + .15, q0[3] - .15]) b.box(x, 0, z, .18, 1.1, .18, wood, T.wood); b.box(kx, .55, q0[3] - .1, kw - .1, .5, .08, wood, T.wood); }
    else { b.box(kx, 0, kz, kw - .16, 1.1, kd - .16, wood, T.wood); b.box(kx, 0, kz, kw, .16, kd, C.dark, T.wood); const n = 4, pw = (kw - .4) / n; for (let i = 0; i < n; i++) { b.box(q0[0] + .2 + pw * (i + .5), .26, q0[3] - .08, pw - .2, .68, .06, L === 3 ? '#8d4a2f' : '#9a6540', T.wood); if (L === 3) b.ball(q0[0] + .2 + pw * (i + .5), .6, q0[3] - .03, .09, C.brass, T.metal); } }
    b.box(kx, 1.1, kz, kw + .14, .14, kd + .14, top, T.wood); if (L === 3) b.box(kx, 1.06, kz, kw + .08, .05, kd + .08, C.brass, T.metal);
    const Y = 1.24;
    b.box(3.35, Y, 4.35, .8, .1, .62, C.red, 0); if (L > 1) { b.box(7.2, Y, 4.6, .34, .3, .3, C.red, 0); b.papers(6.05 + 1.15, Y + .3, 4.6, .28, .12, .24, 1); }; b.papers(3.35, Y + .1, 4.35, .66, .16 + L * .1, .5, 1); if (L > 1) b.scroll(3.4, Y + .36 + (L - 1) * .1, 4.4, .7, .2);
    b.papers(4.15, Y, 4.5, .7, .1, .5, 2); b.scroll(4.2, Y + .1, 4.62, .6, -.25);
    b.lathe(4.75, Y, 4.6, [[0, 0], [.13, 0], [.14, .1], [.07, .15], [.08, .2], [0, .2]], '#33355a', 0, 10);
    // the press that holds the big stamp
    b.box(J[0], Y, 4.4, .8, .16, .62, brass, T.metal); b.cyl(J[0], Y + .16, 4.35, .13, .11, 3.05, brass, T.metal, 12); b.ball(J[0], 4.48, 4.35, .2, brass, T.metal);
    b.box(J[0], 4.32, 5.1, .2, .2, 1.6, brass, T.metal); b.cyl(J[0], 4.2, J[1], .2, .2, .44, brass, T.metal, 12); b.tube([[J[0], 3.1, 4.35], [J[0], 3.75, 4.65], [J[0], 4.32, 5.25]], .06, brass, T.metal, 8);
    // filing cabinets
    const cb = foot.cabinets, cols = Math.round((cb[2] - cb[0]) / .78), cw = (cb[2] - cb[0]) / cols, rows = L === 1 ? 2 : 3, chh = rows * .92;
    for (let i = 0; i < cols; i++) { const x = cb[0] + cw * (i + .5); b.box(x, 0, .4, cw - .02, chh + .08, .78, C.cab, 0); for (let r = 0; r < rows; r++) { b.box(x, r * .92 + .08, .8, cw - .12, .82, .06, C.cabFace, 0); b.box(x, r * .92 + .56, .85, .3, .17, .04, C.paper, 0); b.box(x, r * .92 + .32, .87, .3, .07, .08, brass, T.metal); } b.papers(x, chh + .08, .4, .5, .16 + ((i * 5) % 3) * .13, .42, i); if (i % 2) b.scroll(x, chh + .27 + ((i * 5) % 3) * .13, .42, .55, .3); }
    // blank forms shelf
    const fm = foot.forms; b.rect(fm, 0, 1.45, wood, T.wood); b.box((fm[0] + fm[2]) / 2, .25, .8, .8, .45, .04, C.dark, T.wood); b.box((fm[0] + fm[2]) / 2, .82, .8, .8, .45, .04, C.dark, T.wood); b.papers((fm[0] + fm[2]) / 2, .27, .78, .66, .3, .1, 0); b.papers((fm[0] + fm[2]) / 2, .84, .78, .66, .24, .1, 0); b.papers(fm[0] + .3, 1.45, .4, .46, .34, .5, 1); b.papers(fm[0] + .73, 1.45, .42, .42, .2, .48, 3);
    // clock case and employee of the month
    b.cyl(6.75, 3.95 - .14, .14, .78, .74, .28, wood, T.wood, 28, { x: Math.PI / 2 }); b.cyl(6.75, 3.95 - .03, .3, .66, .66, .06, C.paper, 0, 28, { x: Math.PI / 2 });
    signs.push(['clock', 6.75, 3.95, .34, 1.24, 1.24, 'z']); b.box(6.75, 2.45, .12, .62, .95, .22, wood, T.wood); b.box(6.75, 2.53, .22, .42, .74, .04, '#4b2f20', 0);
    if (L > 1) { b.box(5.25, 2.6, .07, 1.05, 1.35, .1, L === 3 ? C.brass : wood, L === 3 ? T.metal : T.wood); signs.push(['eotm', 5.25, 3.28, .14, .88, 1.18, 'z']); }
    b.box(.07, 2.5, 4.2, .1, 1.35, 1.7, wood, T.wood); signs.push(['board', .14, 3.17, 4.2, 1.5, 1.15, 'x']);
    if (L > 1) { b.box(.08, 2.35, 1.9, .14, 2.1, 1.75, wood, T.wood); signs.push(['window', .17, 3.4, 1.9, 1.5, 1.85, 'x']); }
    if (L === 1) signs.push(['crack', 3.4, 4.0, .02, 1.3, 1.3, 'z']);
    // queue ropes
    const post = (x: number, z: number) => { if (L === 1) { b.cyl(x, 0, z, .22, .18, .1, wood, T.wood, 10); b.cyl(x, .1, z, .06, .06, 1.0, wood, T.wood, 8); b.ball(x, 1.14, z, .1, wood, T.wood); } else { b.lathe(x, 0, z, [[0, 0], [.27, 0], [.27, .06], [.1, .13], [.055, .2], [.055, 1.0], [.1, 1.03], [.1, 1.09], [0, 1.09]], C.brass, T.metal, 12); b.ball(x, 1.17, z, .12, C.brass, T.metal); } };
    const done = new Set<string>();
    for (const n of ['ropeMid', 'ropeTop', 'ropeRight', 'ropeFront', 'ropeLeft']) { const r = foot[n]; if (!r) continue; const hz = r[2] - r[0] > r[3] - r[1], a = hz ? [r[0], (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, r[1]], e = hz ? [r[2], a[1]] : [a[0], r[3]], len = Math.hypot(e[0] - a[0], e[1] - a[1]), c = Math.max(1, Math.round(len / (L === 1 ? 2.3 : 1.7)));
      for (let i = 0; i <= c; i++) { const x = a[0] + (e[0] - a[0]) * i / c, z = a[1] + (e[1] - a[1]) * i / c, id = Math.round(x * 2.5) + '_' + Math.round(z * 2.5); if (!done.has(id)) { done.add(id); post(x, z); }
        if (i < c) { const x2 = a[0] + (e[0] - a[0]) * (i + 1) / c, z2 = a[1] + (e[1] - a[1]) * (i + 1) / c, p = (t: number): V3 => [x + (x2 - x) * t, 1.0 - Math.sin(Math.PI * t) * .3, z + (z2 - z) * t]; b.tube([p(0), p(.25), p(.5), p(.75), p(1)], L === 1 ? .04 : .065, L === 1 ? '#c9a873' : L === 3 ? '#a03345' : C.rope, T.cloth, 8); } } }
    if (L > 1) bare.box(1.0, .005, DOOR, 1.7, .02, 1.25, L === 3 ? '#a03345' : '#6f8a78', T.cloth);
    if (L === 3) { bare.box(8, .005, J[1], 5.1, .02, 1.05, '#a03345', T.cloth); bare.box(sx, .008, 4.4, 1.15, .02, 2.8, '#e9b64c', T.cloth); }
    else if (L === 2) bare.box(J[0], .005, J[1], 1.35, .02, 1.05, '#a65a48', T.cloth);
    // the lounge rug, where a visiting card stands; plants
    if (L > 1) bare.box(3.45, .005, 6.75, 2.5, .02, 1.7, L === 3 ? '#4f7f74' : '#a98455', T.cloth);
    if (foot.plant) k.plant(.4, 4.85, .85, L === 3 ? C.brass : '#b8694a', L === 3 ? T.metal : 0);
    // Gary's coffee corner
    if (foot.coffee) {
      if (L === 1) { b.box(.45, 0, 6.25, .8, 1.0, 1.5, '#b88a58', T.wood); b.box(.45, .45, 6.25, .84, .08, 1.54, C.dark, T.wood); } else { b.box(.44, 0, 6.25, .84, 1.12, 1.76, wood, T.wood); for (const z of [5.82, 6.68]) b.box(.87, .2, z, .05, .72, .7, L === 3 ? '#8d4a2f' : '#9a6540', T.wood); b.box(.46, 1.12, 6.25, .92, .1, 1.86, C.stone, 0); }
      const y = L === 1 ? 1 : 1.22;
      if (L === 1) { b.lathe(.45, y, 5.95, [[0, 0], [.26, 0], [.28, .2], [.18, .42], [.05, .46], [0, .52]], '#7f8a90', T.metal, 12); b.tube([[.62, y + .2, 5.95], [.8, y + .28, 5.95], [.86, y + .42, 5.95]], .04, '#7f8a90', T.metal, 4); }
      else { b.box(.42, y, 5.85, .62, .95, .78, L === 3 ? C.brass : '#8e4436', L === 3 ? T.metal : 0); b.box(.7, y + .1, 5.85, .1, .42, .56, '#3a2c2a', 0); b.box(.44, y + .95, 5.85, .72, .1, .86, '#5b4334', 0); b.lathe(.76, y + .02, 5.85, [[0, 0], [.13, 0], [.15, .18], [.1, .28], [0, .28]], '#6b3a22', 0, 10); if (L === 3) { b.cyl(.42, y + 1.05, 5.85, .2, .14, .3, C.brass, T.metal, 12); b.ball(.42, y + 1.42, 5.85, .12, C.brass, T.metal); } }
      for (let i = 0; i < 2 + L; i++) b.cyl(.62 - (i % 2) * .3, y, 6.47 + Math.floor(i / 2) * .27, .09, .1, .2, i % 2 ? '#e7c98f' : '#c96a4e', 0, 10);
      signs.push(['union', .13, 3.35, 6.25, 1.35, 1.6, 'x']); b.box(.06, 2.5, 6.25, .08, 1.7, 1.45, wood, T.wood);
    }
    // the Auditor's private nook
    if (foot.ledger) {
      const q = foot.ledger, x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2, w = q[2] - q[0]; b.box(x, .98, z, w, .12, q[3] - q[1], top, T.wood); for (const s of [-1, 1]) b.box(x + s * (w / 2 - .25), 0, z, .42, .98, .54, wood, T.wood); if (L > 1) b.box(x, .3, z + .1, w - .8, .66, .08, wood, T.wood); 
      b.box(6.62, 1.1, 2.08, .5, .1, .36, '#7a3040', 0, { y: .15 }); for (let i = 0; i < 1 + L; i++) b.cyl(7.12 + (i % 2) * .2, 1.1, 1.98 + Math.floor(i / 2) * .16, .085, .085, .1 + (i % 3) * .1, C.brass, T.metal, 10);
      if (L > 1) { b.cyl(7.58, 1.1, 2.05, .1, .1, .05, C.brass, T.metal, 10); b.cyl(7.58, 1.15, 2.05, .025, .025, .36, C.brass, T.metal, 6); b.box(7.5, 1.48, 2.08, .46, .13, .22, '#3f8a5c', 0); }
      const s = foot.safe, u = (s[0] + s[2]) / 2; b.rect(s, 0, 1.35, '#5f6a78', 0); b.box(u, .14, .82, .72, 1.05, .06, '#74808e', 0); b.cyl(u - .1, .72 - .04, .88, .17, .17, .08, brass, T.metal, 14, { x: Math.PI / 2 }); b.box(u + .24, .6, .88, .07, .3, .07, brass, T.metal); if (L > 1) for (let i = 0; i < 3; i++) b.box(u - .22 + i * .2, 1.35 + (i % 2) * .0, .4, .34, .16, .2, C.brass, T.metal, { y: i * .3 });
    }
    if (foot.scales) { const x = 11.45, z = .52; b.box(x, 0, z, .8, .55, .8, C.stone, 0); b.lathe(x, .55, z, [[0, 0], [.26, 0], [.2, .1], [.07, .2], [.05, 1.5], [.1, 1.55], [0, 1.7]], C.brass, T.metal, 12); b.tube([[x - .5, 2.02, z + .1], [x, 2.12, z], [x + .4, 1.86, z - .1]], .045, C.brass, T.metal, 6); for (const [q, y, e] of [[-.5, 2.02, .1], [.4, 1.86, -.1]]) { b.cyl(x + q, y - .62, z + e, .02, .02, .62, C.brass, T.metal, 5); b.lathe(x + q, y - .74, z + e, [[0, 0], [.15, .02], [.27, .14], [0, .1]], C.brass, T.metal, 12); } }
    if (L === 3) { // pneumatic post along the wall
      b.tube([[.5, 4.85, .28], [2, 4.85, .28], [3.6, 4.85, .28]], .13, '#a9d3c0', T.metal, 4, 8); b.tube([[3.6, 4.85, .28], [4.1, 4.75, .28], [4.25, 4.2, .28], [4.25, 2.95, .28]], .13, '#a9d3c0', T.metal, 10, 8); for (const [x, y] of [[.6, 4.85], [2.1, 4.85], [3.5, 4.85]]) b.cyl(x, y - .06, .28, .18, .18, .12, C.brass, T.metal, 10, { z: Math.PI / 2 }); b.cyl(4.25, 2.8, .28, .22, .18, .2, C.brass, T.metal, 10);
      b.box(8.05, 2.35, .06, .8, 2.3, .06, '#a03345', T.cloth); b.box(8.05, 4.62, .1, 1.0, .09, .1, C.brass, T.metal); signs.push(['banner', 8.05, 3.55, .11, .7, 1.0, 'z']);
    }
    // hanging lamps
    for (const [x, y, z] of (L === 1 ? [[4.0, 4.5, 1.3]] : L === 2 ? [[2.6, 4.55, 1.3], [8.2, 4.6, 1.4]] : [[2.4, 4.55, 1.3], [5.55, 4.75, 1.2], [8.35, 4.6, 1.3]]) as V3[]) {
      b.cyl(x, y + .55, z, .025, .025, 2.6, '#4b3426', 0, 6); if (L > 1) b.lathe(x, y, z, [[.52, .1], [.5, .16], [.3, .34], [.12, .44], [.1, .58], [0, .6]], C.brass, T.metal, 18); else b.cyl(x, y + .28, z, .08, .06, .24, '#4b3426', 0, 8);
      bare.ball(x, y + .06, z, .19, '#ffe9a8', T.glow); lamps.push([x, y, z]);
    }
    },
    ram(ram, L) {
      const brass = L === 1 ? '#9a8c74' : C.brass;
      ram.cyl(0, 0, 0, .64, .64, .2, C.red, 0, 22); ram.cyl(0, .2, 0, .6, .5, .12, L === 3 ? C.brass : '#8a3323', L === 3 ? T.metal : 0, 22); ram.lathe(0, .32, 0, [[.2, 0], [.16, .16], [.26, .42], [.24, .62], [.1, .74], [0, .76]], L === 1 ? '#b98654' : C.wood, T.wood, 14); ram.cyl(0, 1.0, 0, .075, .075, 1.9, brass, T.metal, 8);
    },
    parts(L) {
      const brass = L === 1 ? '#9a8c74' : C.brass, pc = ['', '#b9ae97', '#9fb0b8', '#e6dcc4'][L];
      return [
        { at: [0, 0, 0], build(dr) { dr.box(0, 0, 0, .66, .8, .08, C.cabFace, 0); dr.box(0, .5, .05, .3, .17, .04, C.paper, 0); dr.box(0, .26, .07, .3, .07, .08, brass, T.metal); dr.box(0, .06, -.36, .6, .6, .7, '#6e7a68', 0); dr.box(0, .6, -.36, .5, .14, .56, C.paper, T.paper); },
          move(m, _t, s) { const d = s.drawer; m.visible = !!d; if (d) { const c = s.foot.cabinets, cw = (c[2] - c[0]) / d.cols; m.position.set(c[0] + cw * (d.col + 0.5), d.row * 0.92 + 0.08, 0.82 + d.t * 0.55); } } },
        { at: [0.76, 0, 3.5], build(pr) { pr.box(0, 0, 0, 1.2, .9, .85, pc, 0); pr.box(0, .1, .43, 1.0, .34, .05, '#6c7c80', 0); pr.box(0, .9, 0, 1.26, .16, .9, '#64757c', 0); pr.box(-.12, 1.06, -.05, .9, .12, .7, pc, 0); pr.box(-.1, 1.16, -.28, .62, .5, .05, C.paper, 0, { x: -.35 }); pr.box(.12, .56, .55, .7, .05, .36, '#5a6a70', 0, { x: .2 }); pr.box(.12, .62, .53, .5, .04, .32, C.paper, 0, { x: .2 }); pr.box(.46, 1.07, .28, .2, .06, .12, '#4aa06a', T.glow); },
          move(m, t, s) { const j = s.jolt.printer ?? 0; m.rotation.z = j ? Math.sin(t * 40) * 0.04 * j : 0; m.position.y = j ? Math.abs(Math.sin(t * 23)) * 0.08 * j : 0; } },
        { at: [6.75, 3.95, 0.36], ink: false, build(h) { h.box(0, 0, 0, .07, .3, .03, C.ink, T.glow); }, move(m, t) { m.rotation.z = -t * 0.35 / 12 - 2.1; } },
        { at: [6.75, 3.95, 0.38], ink: false, build(h) { h.box(0, 0, 0, .045, .44, .03, C.ink, T.glow); }, move(m, t) { m.rotation.z = -t * 0.35; } },
        { at: [6.75, 3.2, 0.27], ink: false, build(pe) { pe.cyl(0, -.5, 0, .015, .015, .5, C.brass, T.metal, 5); pe.cyl(0, -.58, 0, .11, .11, .04, C.brass, T.metal, 14, { x: Math.PI / 2 }); }, move(m, t) { m.rotation.z = Math.sin(t * 2.6) * 0.3; } },
      ];
    },
    /** Sprites pick up the light they stand in, so they sit in the same room as the furniture. */
    tint(x, z) {
      const h = Math.max(0, 1 - Math.hypot(x - 9.8, z - 1.6) / 4), f = Math.max(0, 1 - Math.hypot(x - 10.8, z - 7.9) / 2.6), b = Math.max(0, 1 - Math.hypot(x, z - 9.55) / 2.2);
      return [1 + h * 0.08 - b * 0.14, 0.975 + h * 0.05 - f * 0.2 - b * 0.06, 0.93 - h * 0.06 - f * 0.36 + b * 0.08];
    },
    glow(g, t, s) {
      const hx = SX, br = 1 + Math.sin(t * 1.7) * 0.08;
      g(hx, 3.2, 0.35, 4.6 * br, 4 * br, 1, 0.86, 0.5, 0.6); g(hx - 0.4, 1.85, 0.9, 1, 3.4, 1, 0.9, 0.6, 0.16 * br, 1); g(hx + 0.35, 1.85, 1.1, 0.8, 3, 1, 0.9, 0.6, 0.14 / br, 1); g(hx, 0.06, 3.5, 3.2, 2, 1, 0.8, 0.4, 0.22, 0, 1);
      g(11.1, -1.2, 7.9, 2.2 * br, 1.8, 1, 0.4, 0.08, 0.5); g(10.8, -0.7, 8, 1.9, 2.7, 1, 0.32, 0.08, 0.2 * br, 1); g(0.25, 1.6, 9.6, 2.4, 3.6, 0.4, 0.6, 1, 0.4);
      // a capsule in the pneumatic post
      if (s.level === 3 && t) { const u = (t * 0.45) % 3; if (u < 1) { const c = u < 0.75 ? [0.5 + u / 0.75 * 3.6, 4.85] : [4.25, 4.85 - (u - 0.75) * 7]; g(c[0], c[1], 0.45, 0.8, 0.5, 1, 0.8, 0.3, 1); } }
    },
    life(dt, puff) {
      if (Math.random() < dt * 3) puff('ember', PIT.x0 + 0.4 + Math.random() * 1.2, -0.8, 7.4 + Math.random(), 1, { v: 0.15, vy: 1.1, life: 1.5, s: 0.0045, vr: 3, drag: 0.2 });
      if (Math.random() < dt * 2) puff('star', 9.1 + Math.random() * 1.4, 2 + Math.random(), 0.7 + Math.random(), 1, { v: 0.1, vy: 0.7, life: 1.4, s: 0.005, vr: 2, drag: 0.2 });
    },
    gone(e, puff) {
      if (e.v === 'up') puff('star', e.x, 3.2, 0.5, 9, { v: 2.4, vy: 1.4, life: 0.8, s: 0.01 });
      else { puff('ember', e.x - 0.4, -0.6, e.z, 9, { v: 1.8, vy: 3.4, life: 0.8, s: 0.01 }); puff('smoke', e.x - 0.4, -0.4, e.z, 3, { v: 0.6, vy: 1.6, life: 0.8, s: 0.009, grow: 0.01 }); }
    },
    signs(p) {
      const x = p.x, portrait = p.images[0];
    // Arrivals: a ghost coming in
    p.cell('arrivals', 0, 0, 320, 256, (w, h) => {
      p.plate(w, h, '#2d5a7a', '#e0a844'); p.arrow(82, 130, 46, Math.PI / 2, '#ffd76a');
      p.shape('#eef8ff', 8, () => { x.arc(214, 108, 50, Math.PI, 0); x.lineTo(264, 200); x.lineTo(238, 180); x.lineTo(214, 202); x.lineTo(190, 180); x.lineTo(164, 200); x.closePath(); });
      for (const e of [198, 232]) p.shape(C.ink, 0, () => x.arc(e, 112, 8, 0, TAU));
    });
    // Heaven: wings and a halo, going up
    p.cell('heaven', 340, 0, 340, 240, (w, h) => {
      p.plate(w, h, '#fff6df', '#e0a844');
      for (const s of [-1, 1]) p.shape('#ffffff', 8, () => { x.moveTo(170 + s * 26, 176); x.quadraticCurveTo(170 + s * 60, 60, 170 + s * 130, 66); x.quadraticCurveTo(170 + s * 136, 104, 170 + s * 104, 116); x.quadraticCurveTo(170 + s * 104, 146, 170 + s * 72, 150); x.quadraticCurveTo(170 + s * 60, 180, 170 + s * 26, 176); });
      p.arrow(170, 142, 52, 0, '#f0b93c'); x.beginPath(); x.ellipse(170, 60, 44, 13, 0, 0, TAU); x.lineWidth = 20; x.strokeStyle = C.ink; x.stroke(); x.lineWidth = 10; x.strokeStyle = '#ffd04a'; x.stroke();
    });
    // Hell: a flame, going down
    p.cell('hell', 690, 0, 330, 230, (w, h) => {
      p.plate(w, h, '#8e2c1f', '#d9622e'); p.arrow(88, 116, 52, Math.PI, '#ffcf5e');
      const fire = (s: number, col: string, line: number) => p.shape(col, line, () => { x.moveTo(222, 30 + (1 - s) * 90); x.bezierCurveTo(222 + 20 * s, 80, 222 + 66 * s, 96, 222 + 56 * s, 150); x.bezierCurveTo(222 + 48 * s, 208, 222 - 48 * s, 208, 222 - 56 * s, 150); x.bezierCurveTo(222 - 60 * s, 116, 222 - 28 * s, 110, 222 - 30 * s, 74 + (1 - s) * 60); x.bezierCurveTo(222 - 8 * s, 84, 222, 60, 222, 30 + (1 - s) * 90); });
      fire(1, '#ff7a2c', 8); fire(.55, '#ffd35c', 0);
    });
    p.cell('clock', 0, 270, 220, 220, (w) => { x.translate(w / 2, w / 2); p.shape(C.ink, 0, () => x.arc(0, 0, 108, 0, TAU)); p.shape('#fbf3dc', 0, () => x.arc(0, 0, 98, 0, TAU)); x.fillStyle = C.ink; for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * Math.PI / 6); x.fillRect(-(i % 3 ? 3 : 6), -90, i % 3 ? 6 : 12, i % 3 ? 14 : 24); x.restore(); } });
    // Employee of the eon: Dave, a rosette and five stars
    p.cell('eotm', 230, 270, 200, 268, (w, h) => {
      x.fillStyle = '#f3e3b8'; x.fillRect(0, 0, w, h); x.fillStyle = '#7aa583'; x.fillRect(14, 14, w - 28, 188); if (portrait) x.drawImage(portrait, 8, 20, 184, 184); x.fillStyle = '#f3e3b8'; x.fillRect(0, 202, w, 70);
      for (let i = 0; i < 5; i++) p.shape('#e0a02c', 4, () => { for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 7 : 16; x.lineTo(28 + i * 36 + Math.cos(a) * r, 234 + Math.sin(a) * r); } x.closePath(); });
    });
    p.cell('board', 440, 270, 330, 253, (w, h) => {
      x.fillStyle = '#c99a62'; x.fillRect(0, 0, w, h);
      for (const [a, b, c1, d, r, col] of [[18, 22, 120, 96, -.05, '#fbf3dc'], [168, 18, 88, 112, .06, '#fbf3dc'], [34, 142, 96, 84, .05, '#f6df8e'], [150, 150, 156, 74, -.03, '#dfeedd'], [268, 34, 46, 60, -.08, '#f3b8a0']] as [number, number, number, number, number, string][]) {
        x.save(); x.translate(a, b); x.rotate(r); x.fillStyle = C.ink; x.fillRect(-2, -2, c1 + 4, d + 4); x.fillStyle = col; x.fillRect(0, 0, c1, d); x.fillStyle = '#6e5a4a'; for (let y = 18; y < d - 8; y += 16) x.fillRect(10, y, c1 - 20 - (y % 3) * 8, 5); p.shape('#c4452f', 0, () => x.arc(c1 / 2, 2, 8, 0, TAU)); x.restore();
      }
    });
    // Gary's corner: the mug that means a union break
    p.cell('union', 0, 560, 240, 284, (w, h) => {
      x.fillStyle = '#b13c2a'; x.fillRect(0, 0, w, h); p.shape('#ffe9bd', 0, () => x.arc(120, 142, 100, 0, TAU)); x.beginPath(); x.arc(166, 164, 28, -1.4, 1.4); x.lineWidth = 26; x.strokeStyle = C.ink; x.stroke(); x.lineWidth = 12; x.strokeStyle = '#c96a4e'; x.stroke();
      p.shape('#c96a4e', 8, () => x.roundRect(68, 118, 100, 94, 14)); x.lineWidth = 9; x.strokeStyle = '#8a6a4a'; for (const s of [92, 120, 148]) { x.beginPath(); x.moveTo(s, 100); x.quadraticCurveTo(s - 14, 86, s, 74); x.quadraticCurveTo(s + 12, 64, s, 54); x.stroke(); }
    });
    p.cell('window', 250, 560, 260, 320, (w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a4a86'); g.addColorStop(.6, '#8a78b8'); g.addColorStop(1, '#f0b8a0'); x.fillStyle = g; x.fillRect(0, 0, w, h); p.shape('#fff3c4', 0, () => x.arc(186, 78, 34, 0, TAU)); for (const [a, b, r] of [[40, 262, 40], [90, 250, 48], [150, 268, 42], [214, 256, 50], [20, 296, 40], [120, 300, 50], [200, 304, 44]]) p.shape('rgba(255,240,230,.85)', 0, () => x.arc(a, b, r, 0, TAU)); x.fillStyle = '#fff'; for (const [a, b] of [[40, 50], [90, 100], [120, 36], [60, 150], [220, 150]]) x.fillRect(a, b, 5, 5); x.fillStyle = '#6b4128'; x.fillRect(w / 2 - 8, 0, 16, h); x.fillRect(0, h / 2 - 8, w, 16); });
    p.cell('crack', 520, 560, 200, 200, () => { x.strokeStyle = 'rgba(110,84,64,.75)'; x.lineWidth = 5; x.beginPath(); x.moveTo(20, 10); x.lineTo(60, 60); x.lineTo(52, 100); x.lineTo(110, 140); x.lineTo(120, 190); x.moveTo(60, 60); x.lineTo(110, 70); x.lineTo(140, 40); x.moveTo(110, 140); x.lineTo(160, 130); x.stroke(); });
    p.cell('banner', 730, 560, 140, 200, () => { x.strokeStyle = x.fillStyle = '#f0c25e'; x.lineWidth = 9; x.beginPath(); x.moveTo(70, 24); x.lineTo(70, 160); x.moveTo(20, 54); x.lineTo(120, 54); x.stroke(); x.beginPath(); x.arc(20, 90, 20, 0, Math.PI); x.fill(); x.beginPath(); x.arc(120, 90, 20, 0, Math.PI); x.fill(); x.fillRect(40, 156, 60, 14); });
    },
  },
};
export default intake;
