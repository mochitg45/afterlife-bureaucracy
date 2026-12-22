import type { OfficeLevel } from './office';

/**
 * The Intake office as a pure simulation: no rendering, no DOM, no store. It only acts out what
 * the store already decided, so nothing here can pay, delay or lose a stamp.
 * Units: x right, z toward the viewer, y up; one unit is about one floor tile.
 */
export type Pt = [number, number];
/** [x0, z0, x1, z1] on the floor. */
export type Rect = [number, number, number, number];
export type Verdict = 'up' | 'down';

export const W = 12;
export const STEP = 1 / 60;
/** Floor depth, and the extra strip at the front that Cerberus patrols. */
export const DEPTH = 10.9;
export const BEAT = 1.9;
export const depthFor = (premium: boolean) => DEPTH + (premium ? BEAT : 0);
/** The judging spot, under the big stamp. */
export const J: Pt = [6.1, 5.7];
/** Spacing in the line; the first in line keeps a little more. */
export const GAP = 1.4;
export const GAP0 = 1.6;
export const QUEUE_CAP: Record<OfficeLevel, number> = { 1: 5, 2: 7, 3: 9 };
export const STAIRS = { x0: 8.8, x1: 10.8, z0: 0, z1: 3, h: 1.8, n: 5 };
export const PIT = { x0: 9.9, x1: 11.9, z0: 7, z1: 8.8, h: 1.9, n: 5 };
/** Where the two visiting cards stand: the lounge rug, and the landing between Heaven and Hell. */
export const VISIT: Pt[] = [[3.3, 6.75], [11.1, 3.6]];
export const HOME: Record<string, Pt> = { dave: [3.75, 2.95], seraphine: [1.6, 1.65], gary: [1.62, 6.3], auditor: [6.95, 1.2] };

export interface Layout { level: OfficeLevel; crew: readonly string[]; cards?: number }

/** Every solid thing on the floor. The furniture is built from these same rectangles, so what is drawn is what is walked around. */
export function layout({ level, crew, cards = 0 }: Layout): Record<string, Rect> {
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
  for (let i = 0; i < cards; i++) { const [x, z] = VISIT[i]; f[`card${i}`] = [x - 0.3, z - 0.3, x + 0.3, z + 0.3]; }
  return f;
}

// ---------- paths ----------
export interface Path { len: number; at(d: number): [x: number, z: number, dx: number, dz: number] }

/** A polyline with rounded corners, resampled so position is a plain lookup by distance walked. */
export function makePath(pts: Pt[], r = 0.5): Path {
  const out: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const q = Math.min(r, la / 2, lc / 2);
    const p0: Pt = [b[0] + (a[0] - b[0]) / la * q, b[1] + (a[1] - b[1]) / la * q];
    const p1: Pt = [b[0] + (c[0] - b[0]) / lc * q, b[1] + (c[1] - b[1]) / lc * q];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  const s = [0];
  for (let i = 1; i < out.length; i++) s.push(s[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const len = s[s.length - 1];
  return {
    len,
    at(d) {
      d = Math.max(0, Math.min(len, d));
      let i = 1;
      while (i < s.length - 1 && s[i] < d) i++;
      const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), a = out[i - 1], b = out[i];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, b[0] - a[0], b[1] - a[1]];
    },
  };
}
const ROW1 = 9.55, ROW2 = 7.2;
export const QUEUE = makePath([[0.1, ROW1], [8.05, ROW1], [8.05, ROW2], [J[0], ROW2], J], 0.6);
const SX = (STAIRS.x0 + STAIRS.x1) / 2, PZ = (PIT.z0 + PIT.z1) / 2;
export const OUT: Record<Verdict, Path> = {
  up: makePath([J, [SX, J[1]], [SX, 3.4], [SX, -0.4]], 0.7),
  down: makePath([J, [9.4, J[1]], [9.4, PZ], [PIT.x1, PZ]], 0.45),
};
/** Height of a soul on its exit: it hops from step to step. */
export function outY(v: Verdict, x: number, z: number): number {
  const up = v === 'up', n = up ? STAIRS.n : PIT.n, run = up ? STAIRS.z1 - 0.45 : PIT.x1 - PIT.x0 - 0.1, h = up ? STAIRS.h : PIT.h;
  const p = Math.max(0, Math.min(n, (up ? STAIRS.z1 + 0.25 - z : x - PIT.x0 + 0.1) / run * n));
  if (p <= 0) return 0;
  const i = Math.min(n - 1, Math.floor(p)), t = p - i, e = Math.min(1, t * 2);
  return (up ? 1 : -1) * (i + e * e * (3 - 2 * e)) * h / n + Math.sin(Math.min(1, t) * Math.PI) * 0.14;
}

// ---------- finding a way round the furniture ----------
const CELL = 0.2, NX = Math.round(W / CELL), NZ = Math.round((DEPTH + BEAT) / CELL), R = 0.34;
type Cell = [number, number];
const free = (g: Uint8Array, x: number, z: number) => x >= 0 && z >= 0 && x < NX && z < NZ && !g[z * NX + x];
export function grid(f: Record<string, Rect>, depth: number, r = R): Uint8Array {
  const g = new Uint8Array(NX * NZ), solid = Object.values(f);
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const px = (x + 0.5) * CELL, pz = (z + 0.5) * CELL;
    const out = px < r || pz < r || px > W - r || pz > depth - r;
    if (out || solid.some((o) => Math.hypot(Math.max(o[0] - px, 0, px - o[2]), Math.max(o[1] - pz, 0, pz - o[3])) < r)) g[z * NX + x] = 1;
  }
  return g;
}
const cell = (p: Pt): Cell => [Math.max(0, Math.min(NX - 1, Math.floor(p[0] / CELL))), Math.max(0, Math.min(NZ - 1, Math.floor(p[1] / CELL)))];
function nearestFree(g: Uint8Array, c: Cell): Cell {
  if (free(g, ...c)) return c;
  let best = c, bd = 1e9;
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) if (free(g, x, z)) {
    const d = (x - c[0]) ** 2 + (z - c[1]) ** 2;
    if (d < bd) { bd = d; best = [x, z]; }
  }
  return best;
}
function clear(g: Uint8Array, a: Pt, b: Pt): boolean {
  const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.05) || 1;
  for (let i = 0; i <= n; i++) if (!free(g, ...cell([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]))) return false;
  return true;
}
const DIRS: Cell[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** A* on the floor grid, then the corners it does not need are pulled out. */
export function route(g: Uint8Array, from: Pt, to: Pt): Pt[] | null {
  const S = nearestFree(g, cell(from)), T = nearestFree(g, cell(to)), id = (c: Cell) => c[1] * NX + c[0];
  const cost = new Float32Array(NX * NZ).fill(1e9), prev = new Int32Array(NX * NZ).fill(-1), open: [number, number][] = [[0, id(S)]];
  cost[id(S)] = 0;
  while (open.length) {
    // ponytail: linear scan instead of a heap; the grid is 60x64 and routes are found a few times a minute
    let m = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
    const [, c] = open.splice(m, 1)[0];
    if (c === id(T)) break;
    const x = c % NX, z = (c - x) / NX;
    for (const [dx, dz] of DIRS) {
      if (!free(g, x + dx, z + dz) || (dx && dz && (!free(g, x + dx, z) || !free(g, x, z + dz)))) continue;
      const n = c + dx + dz * NX, k = cost[c] + (dx && dz ? 1.414 : 1);
      if (k < cost[n] - 1e-4) { cost[n] = k; prev[n] = c; open.push([k + Math.hypot(T[0] - x - dx, T[1] - z - dz), n]); }
    }
  }
  if (prev[id(T)] < 0 && id(S) !== id(T)) return null;
  const p: Pt[] = [];
  for (let c = id(T); c >= 0; c = prev[c]) p.unshift([(c % NX + 0.5) * CELL, (Math.floor(c / NX) + 0.5) * CELL]);
  if (free(g, ...cell(from))) p[0] = from;
  if (free(g, ...cell(to))) p[p.length - 1] = to;
  const out: Pt[] = [p[0]];
  let i = 0;
  while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !clear(g, p[i], p[j])) j--; out.push(p[j]); i = j; }
  return out;
}

// ---------- the office ----------
export type Kind = 'staff' | 'card' | 'premium' | 'pet';
type Script = Generator<number | Pt, void, void>;
export interface Walker {
  id: string; kind: Kind; art: string; rarity?: string;
  x: number; z: number; y: number; face: number; ct: number;
  react: { clip: 'happy' | 'true' | 'bark'; t: number } | null;
  path: Pt[] | null; dest: Pt; dist: number; moving: boolean; speed: number;
  carry: string | null; bubble: string | null; bt: number; pop: number;
  wait: number; drop: number; fly: number; rise: number; kick: number; away: boolean;
  script: Script | null;
}
export interface Soul {
  id: number; face: string; s: number; v0: number; x: number; z: number; y: number; dir: number; walk: number; sq: number; moving: boolean;
  gold: boolean; v?: Verdict; out: number; hold: number; mark: number; gone: boolean;
}
export type SimEvent =
  | { type: 'stamp'; v: Verdict; tapped: boolean; golden: boolean }
  | { type: 'gone'; v: Verdict; x: number; y: number; z: number }
  | { type: 'poof' | 'rustle' | 'drop' | 'coin' | 'kick'; x: number; y: number; z: number }
  | { type: 'bribe'; from: Soul; to: Walker }
  | { type: 'relayout'; levelUp: boolean };

export interface SimState { level: OfficeLevel; crew: string[]; cards?: { id: string; art: string; rarity: string }[]; premium?: string; pet?: string }
export interface SimOpts {
  seed?: number;
  /** Everyone keeps to their station and only the player's stamps move the line. */
  still?: boolean;
  /** Face ids for the line; the front soul's comes from setFront. */
  faces?: readonly string[];
}

export class Sim {
  level: OfficeLevel; crewIds: string[] = [];
  t = 0; souls: Soul[] = []; leaving: Soul[] = []; crew: Walker[] = []; cards: Walker[] = [];
  premium: Walker | null = null; pet: Walker | null = null;
  ev: SimEvent[] = []; served = 0;
  ram = { y: 1, st: 'up' as 'up' | 'wind' | 'fall' | 'hold' | 'rise', t: 0, tapped: false };
  drawer: { col: number; cols: number; row: number; t: number; open: number } | null = null;
  /** Seconds the printer still shakes after Gary's kick. */
  jolt = 0;
  foot!: Record<string, Rect>; depth = DEPTH;
  /** Stamps the player made that the big stamp has not shown yet; true = golden. */
  private taps: boolean[] = [];
  private grid!: Uint8Array;
  private aisle: string | null = null;
  private rush = 0; private dwell = 0; private ids = 0; private lastUp = false;
  private front: string | null = null;
  private rnd: () => number;
  private still: boolean;
  private faces: readonly string[];

  constructor(state: SimState, { seed = 7, still = false, faces = ['a-01'] }: SimOpts = {}) {
    let a = seed;
    this.rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.still = still; this.faces = faces; this.level = state.level;
    this.set(state);
    this.ev.length = 0;
    for (const w of this.walkers()) w.drop = 0;
    // open with a line already waiting, instead of an empty room
    for (let i = 0; i < QUEUE_CAP[this.level]; i++) this.spawn(QUEUE.len - (i ? GAP0 + (i - 1) * GAP : 0));
  }

  /** Everyone who is not a soul. */
  walkers(): Walker[] { return [...this.crew, ...this.cards, ...(this.premium ? [this.premium] : []), ...(this.pet ? [this.pet] : [])]; }

  /** Takes on a new roster or level. People already here carry on with what they were doing. */
  set(s: SimState): void {
    const levelUp = s.level > this.level, cards = s.cards ?? [];
    this.level = s.level; this.crewIds = s.crew; this.depth = depthFor(!!s.premium);
    this.foot = layout({ level: s.level, crew: s.crew, cards: cards.length });
    this.grid = grid(this.foot, this.depth);
    const keep = (list: Walker[], id: string) => list.find((w) => w.id === id);
    for (const w of this.crew) if (!s.crew.includes(w.id)) { this.poof(w); if (this.aisle === w.id) this.aisle = null; }
    this.crew = s.crew.filter((id) => HOME[id]).map((id) => keep(this.crew, id) ?? this.arrive(id, 'staff', id, HOME[id], (w) => this.job(w)));
    if (!s.crew.includes('seraphine')) this.drawer = null;
    this.cards = cards.map((c, i) => {
      const old = keep(this.cards, c.id), w = old ?? this.arrive(c.id, 'card', c.art, VISIT[i], () => null);
      [w.x, w.z] = VISIT[i]; w.rarity = c.rarity; w.face = i ? -1 : 1;
      return w;
    });
    const one = (cur: Walker | null, id: string | undefined, kind: Kind, at: Pt, script: (w: Walker) => Script) =>
      !id ? null : cur?.id === id ? cur : this.arrive(id, kind, id, at, script);
    this.premium = one(this.premium, s.premium, 'premium', [7, DEPTH + 1.2], (w) => this.patrol(w));
    this.pet = one(this.pet, s.pet, 'pet', [2.5, 7.9], (w) => this.trot(w));
    if (this.pet) this.pet.speed = 1.75;
    if (this.premium) this.premium.speed = 1.5;
    // furniture may have landed on somebody: step them to the nearest free tile and route again
    for (const w of this.walkers()) {
      if (w.kind === 'card') continue;
      if (!free(this.grid, ...cell([w.x, w.z]))) { const c = nearestFree(this.grid, cell([w.x, w.z])); w.x = (c[0] + 0.5) * CELL; w.z = (c[1] + 0.5) * CELL; }
      if (w.path) this.send(w, w.dest);
    }
    while (this.souls.length > QUEUE_CAP[this.level]) this.souls.pop();
    this.ev.push({ type: 'relayout', levelUp });
  }

  /** The soul on the Now Serving card: whoever is next once the stamps already made have landed. */
  setFront(face: string | null): void { this.front = face; }

  /** A stamp the player made. The payout is already banked; this only plays it, and never falls more than a few behind. */
  tap(golden = false): void {
    if (this.taps.length < 4) this.taps.push(golden);
    else if (golden) this.taps[this.taps.length - 1] = true;
    this.rush = 1.1;
  }

  /** A tap on somebody: they answer, with a nod in passing if they are on their way somewhere. */
  poke(id: string): void {
    const w = this.walkers().find((x) => x.id === id);
    if (w?.moving && w.kind === 'staff') this.say(w, 'b_ok');
    else if (w) this.reactTo(w, w.kind === 'pet' || w.kind === 'premium' ? 'bark' : this.rnd() < 0.7 ? 'happy' : 'true');
  }

  private arrive(id: string, kind: Kind, art: string, [x, z]: Pt, script: (w: Walker) => Script | null): Walker {
    const w: Walker = {
      id, kind, art, x, z, y: 0, face: 1, ct: this.rnd() * 3, react: null, path: null, dest: [x, z], dist: 0, moving: false, speed: 1.7,
      carry: null, bubble: null, bt: 0, pop: 0, wait: 0, drop: 0.5, fly: 0, rise: 0, kick: 0, away: false, script: null,
    };
    w.script = this.still ? null : script(w);
    this.poof(w);
    return w;
  }
  private poof(w: Walker) { this.ev.push({ type: 'poof', x: w.x, y: 0.8, z: w.z }); }
  private puff(type: 'rustle' | 'drop' | 'coin' | 'kick', x: number, y: number, z: number) { this.ev.push({ type, x, y, z }); }
  private send(w: Walker, to: Pt) { w.dest = to; const p = route(this.grid, [w.x, w.z], to); w.path = p && p.length > 1 ? p.slice(1) : null; }
  private say(w: Walker, b: string, t = 1.6) { w.bubble = b; w.bt = t; w.pop = 0; }
  private reactTo(w: Walker, clip: 'happy' | 'true' | 'bark') { if (!w.react && (!w.moving || clip === 'bark')) w.react = { clip, t: 0 }; }

  private job(w: Walker): Script | null {
    return w.id === 'dave' ? this.dave(w) : w.id === 'seraphine' ? this.seraphine(w) : w.id === 'gary' ? this.gary(w) : w.id === 'auditor' ? this.auditor(w) : null;
  }
  // Each person is a little loop: `yield seconds` waits, `yield [x, z]` walks there around the furniture.
  private *dave(w: Walker): Script {
    for (;;) {
      const goal = this.served + 6;
      while (this.served < goal) yield 0.4;                                  // judges with the big press
      yield 0.6;
      while (this.aisle) yield 0.3;
      this.aisle = w.id; w.away = true;                                      // one at a time along the back wall
      yield [4.25, 1.4]; yield 0.7; w.carry = 'stack'; this.puff('rustle', 4.25, 1.3, 0.7); yield 0.3; // fetches blank forms
      yield HOME.dave; w.carry = null; w.away = false; this.aisle = null; this.puff('drop', 3.7, 1.7, 4.3);
    }
  }
  private *seraphine(w: Walker): Script {
    for (;;) {
      yield 1.2 + this.rnd();
      yield [1.05, 2.45]; yield 0.4; w.carry = 'folder'; this.puff('rustle', 0.9, 1.5, 3.1); yield 0.3;  // takes a case file off the printer
      while (this.aisle) yield 0.3;
      this.aisle = w.id;
      const [x0, , x1] = this.foot.cabinets, cols = Math.round((x1 - x0) / 0.78), col = Math.floor(this.rnd() * cols);
      const dx = x0 + (col + 0.5) * (x1 - x0) / cols, row = this.level === 1 ? 1 : 2;
      yield [dx, 1.5]; w.rise = row === 2 ? 1.0 : 0.25; yield 0.7;            // floats up to the top drawer
      this.drawer = { col, cols, row, t: 0, open: 1 }; yield 0.55; w.carry = null; this.puff('rustle', dx, 1.8, 1.0); yield 0.6;
      if (this.drawer) this.drawer.open = 0;
      yield 0.4; w.rise = 0; yield 0.5;
      yield HOME.seraphine; this.aisle = null;
      if (this.rnd() < 0.4) this.say(w, 'b_ok');
    }
  }
  private *gary(w: Walker): Script {
    for (let n = 0; ; n++) {
      this.say(w, 'b_coffee', 2.2); yield 4.2 + this.rnd() * 1.5;             // the union-mandated coffee
      yield [1.8, 4.2]; yield 0.4;                                          // inspects the printer
      if (n % 3 === 1) { w.kick = 0.35; yield 0.2; this.jolt = 1.4; this.puff('kick', 0.9, 1.4, 3.8); yield 0.5; this.reactTo(w, 'true'); yield 1.6; }
      w.carry = 'paper'; this.puff('rustle', 0.9, 1.6, 3.8); yield 0.5;
      yield [2.4, 5.1]; yield 0.4; w.carry = null; this.puff('drop', 3.1, 1.6, 4.7); yield 0.3;
      yield HOME.gary;
    }
  }
  private *auditor(w: Walker): Script {
    for (;;) {
      yield 3 + this.rnd() * 1.5;
      yield [8.25, 4.35]; yield 1.0;                                        // watches the line from the end of the desk
      const s = this.souls[1] ?? this.souls[0];
      if (s) { this.ev.push({ type: 'bribe', from: s, to: w }); yield 0.75; w.carry = 'env'; this.reactTo(w, 'happy'); yield 0.9; } else yield 1;
      yield [7.95, 1.3]; yield 0.5;
      if (w.carry) { w.carry = null; this.say(w, 'b_coin'); this.puff('coin', 7.8, 1.7, 0.8); }
      yield 0.8;                                                            // into the safe
      yield HOME.auditor;
    }
  }
  private *trot(w: Walker): Script {
    const stops: Pt[] = [[4.3, 7.7], [2.2, 5.2], [2.35, 3.2], [5.4, 2.7], [8.3, 3.2], [5.4, 2.7], [2.35, 3.2], [2.5, 7.9]];
    for (let i = 0; ; i = (i + 1) % stops.length) { yield stops[i]; if (i === 0 || i === 4) { yield 0.5; this.reactTo(w, 'bark'); yield 1.4; } }
  }
  private *patrol(w: Walker): Script {
    const z = DEPTH + 1.2;
    for (;;) { yield [10.4, z]; yield 0.6; this.reactTo(w, 'bark'); yield 1.6; yield [6, z]; yield 0.6; this.reactTo(w, 'bark'); yield 1.6; }
  }

  private spawn(s: number) {
    const p = QUEUE.at(s);
    this.souls.push({ id: ++this.ids, face: this.faces[Math.floor(this.rnd() * this.faces.length)], s, v0: 0, x: p[0], z: p[1], y: 0, dir: 1, walk: this.rnd() * 3, sq: 0, moving: s === 0, gold: false, out: 0, hold: 0, mark: 0, gone: false });
  }
  private hit(tapped: boolean, golden: boolean) {
    const s = this.souls.shift();
    if (!s) return;
    const v: Verdict = this.rnd() < (this.lastUp ? 0.35 : 0.65) ? 'up' : 'down';
    this.lastUp = v === 'up'; s.v = v; s.hold = tapped ? 0.13 : 0.3; s.sq = 1; s.gold = golden;
    this.leaving.push(s); this.served++; this.dwell = 0;
    this.ev.push({ type: 'stamp', v, tapped, golden });
    for (const w of [...this.crew, ...this.cards]) if (w.id === 'dave' || golden || this.rnd() < (tapped ? 0.7 : 0.3)) this.reactTo(w, v === 'up' || golden ? 'happy' : 'true');
    if (tapped) for (const w of [this.premium, this.pet]) if (w && (golden || this.rnd() < 0.4)) this.reactTo(w, 'bark');
  }

  update(dt = STEP): void {
    this.t += dt; this.rush = Math.max(0, this.rush - dt); this.jolt = Math.max(0, this.jolt - dt);
    // --- the line. Everyone walks toward the back of whoever is ahead, so it can only ever close up.
    const q = this.souls, fast = this.rush > 0 || this.taps.length > 0, vmax = fast ? 17 : 2.1;
    for (let i = 0; i < q.length; i++) {
      const s = q[i], goal = i ? q[i - 1].s - (i === 1 ? GAP0 : GAP) : QUEUE.len, gap = goal - s.s;
      s.v0 += (Math.min(vmax, Math.max(0, gap) * (fast ? 22 : 7)) - s.v0) * Math.min(1, dt * (fast ? 45 : 14));
      s.s = Math.max(s.s, Math.min(goal, s.s + s.v0 * dt));
      const p = QUEUE.at(s.s);
      s.x = p[0]; s.z = p[1]; s.moving = s.v0 > 0.15; s.walk += s.v0 * dt;
      if (s.moving && Math.abs(p[2]) > 0.01) s.dir = Math.sign(p[2]);
    }
    if (q.length < QUEUE_CAP[this.level] && (!q.length || q[q.length - 1].s >= GAP)) this.spawn(0);
    const next = q[this.taps.length];
    if (next && this.front) next.face = this.front;
    // --- the stamp
    const r = this.ram, ready = !!q[0] && q[0].s > QUEUE.len - 0.12, dave = this.crew.find((w) => w.id === 'dave');
    r.t += dt;
    if (ready) this.dwell += dt;
    // The crew files on its own while nobody taps: slowly enough to read the card. An empty desk waits for the player.
    const idle = this.crew.length && !this.still ? 7.5 - this.crew.length * 0.6 : Infinity;
    if (ready && this.taps.length && r.st !== 'fall') { r.st = 'fall'; r.t = 0; r.tapped = true; }
    else if (ready && r.st === 'up' && this.dwell > idle && !dave?.away) { r.st = 'wind'; r.t = 0; r.tapped = false; }
    if (r.st === 'wind') { r.y = 1 + Math.sin(Math.min(1, r.t / 0.3) * Math.PI / 2) * 0.22; if (r.t > 0.34) { r.st = 'fall'; r.t = 0; } }
    if (r.st === 'fall') {
      r.y = Math.max(0, r.y - dt / 0.055);
      if (r.y <= 0) { r.st = 'hold'; r.t = 0; this.hit(r.tapped, r.tapped ? this.taps.shift() ?? false : false); }
    } else if (r.st === 'hold') { if (r.t > (r.tapped ? 0.06 : 0.2)) { r.st = 'rise'; r.t = 0; } }
    else if (r.st === 'rise') { const t = Math.min(1, r.t / (r.tapped ? 0.16 : 0.4)); r.y = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; if (t >= 1) { r.y = 1; r.st = 'up'; } }
    // --- judged souls
    for (const s of this.leaving) {
      s.sq = Math.max(0, s.sq - dt / 0.35); s.mark += dt;
      if (s.hold > 0) { s.hold -= dt; s.moving = false; continue; }
      const v = s.v!, path = OUT[v];
      s.out += (this.rush > 0 ? 12 : 2.6) * dt; s.moving = true; s.walk += 2.6 * dt;
      const p = path.at(s.out);
      s.x = p[0]; s.z = p[1]; s.y = outY(v, s.x, s.z);
      if (Math.abs(p[2]) > 0.01) s.dir = Math.sign(p[2]);
      if (s.out >= path.len) { s.gone = true; this.ev.push({ type: 'gone', v, x: s.x, y: s.y, z: s.z }); }
    }
    this.leaving = this.leaving.filter((s) => !s.gone);
    for (const w of this.walkers()) this.walk(w, dt);
    if (this.drawer) { const d = this.drawer; d.t += (d.open - d.t) * Math.min(1, dt * 10); if (!d.open && d.t < 0.01) this.drawer = null; }
  }

  private walk(w: Walker, dt: number) {
    w.ct += dt; w.drop = Math.max(0, w.drop - dt); w.kick = Math.max(0, w.kick - dt); w.pop = Math.min(1, w.pop + dt * 7);
    if (w.bt > 0 && (w.bt -= dt) <= 0) w.bubble = null;
    if (w.react) { w.react.t += dt; if (w.react.t >= { bark: 1.1, happy: 0.5, true: 0.95 }[w.react.clip]) w.react = null; }
    const fy = w.id === 'seraphine' && w.kind === 'staff' ? (w.rise || (w.path ? 0.12 : 0)) : 0;
    w.fly += (fy - w.fly) * Math.min(1, dt * 6); w.y = w.fly; w.moving = false;
    if (w.path) {
      // a dog stops to bark
      if (w.react?.clip === 'bark') return;
      let left = w.speed * dt;
      w.moving = true;
      while (left > 0 && w.path) {
        const [tx, tz] = w.path[0], d = Math.hypot(tx - w.x, tz - w.z);
        if (Math.abs(tx - w.x) > 0.02) w.face = Math.sign(tx - w.x);
        if (d <= left) { w.x = tx; w.z = tz; left -= d; w.path.shift(); if (!w.path.length) { w.path = null; w.moving = false; } }
        else { w.x += (tx - w.x) / d * left; w.z += (tz - w.z) / d * left; left = 0; }
      }
      w.dist += w.speed * dt;
      return;
    }
    if (!w.script || (w.wait -= dt) > 0) return;
    const y = w.script.next().value;
    if (Array.isArray(y)) this.send(w, y); else if (typeof y === 'number') w.wait = y;
  }
}
