import { ANIMS } from '../anim/manifest';
import type { OfficeLevel } from './office';
import type { Exit, Mark, Path, Plan, Pt, Rect, Step } from './recipe';

/**
 * An office as a pure simulation: no rendering, no DOM, no store. The room's plan says where things
 * stand; this only acts out what the store already decided, so nothing here can pay, delay or lose
 * a stamp.
 * Units: x right, z toward the viewer, y up; one unit is about one floor tile.
 */
export const W = 12;
export const STEP = 1 / 60;
/** Floor depth, and the extra strip at the front that Cerberus patrols. */
export const DEPTH = 10.9;
export const BEAT = 1.9;
export const depthFor = (premium: boolean) => DEPTH + (premium ? BEAT : 0);
/** Spacing in the line; the first in line keeps a little more. */
export const GAP = 1.4;
export const GAP0 = 1.6;

// ---------- paths ----------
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
/** Height on a flight of `n` steps, `p` steps in: it hops from step to step. */
export function steps(p: number, n: number, h: number): number {
  p = Math.max(0, Math.min(n, p));
  if (p <= 0) return 0;
  const i = Math.min(n - 1, Math.floor(p)), t = p - i, e = Math.min(1, t * 2);
  return (i + e * e * (3 - 2 * e)) * h / n;
}
export const hopUp = (p: number, n: number) => (p <= 0 ? 0 : Math.sin(Math.min(1, Math.min(n, p) - Math.min(n - 1, Math.floor(p))) * Math.PI) * 0.14);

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
export type Script = Generator<number | Pt, void, void>;
export interface Walker {
  id: string; kind: Kind; art: string; rarity?: string;
  x: number; z: number; y: number; face: number; flip: boolean; ct: number;
  react: { clip: 'happy' | 'true' | 'bark'; t: number } | null;
  path: Pt[] | null; dest: Pt; dist: number; moving: boolean; speed: number;
  carry: string | null; bubble: string | null; bt: number; pop: number;
  wait: number; drop: number; fly: number; rise: number; kick: number; away: boolean;
  script: Script | null;
}
export interface Soul {
  id: number; face: string; s: number; v0: number; x: number; z: number; y: number; dir: number; walk: number; sq: number; moving: boolean;
  gold: boolean; v?: Mark; exit?: Exit; out: number; left: number; hold: number; mark: number; gone: boolean;
}
export type SimEvent =
  | { type: 'stamp'; v: Mark; tapped: boolean; golden: boolean }
  | { type: 'gone'; v: Mark; x: number; y: number; z: number; exit: Exit }
  | { type: 'born'; x: number; y: number; z: number }
  | { type: 'poof' | 'rustle' | 'drop' | 'coin' | 'kick'; x: number; y: number; z: number }
  | { type: 'bribe'; from: Soul; to: Walker }
  | { type: 'relayout'; levelUp: boolean };

/** `art` is the character's art name; without a drawing of their own they are shown as a soul. */
export interface SimState { level: OfficeLevel; crew: { id: string; art: string }[]; cards?: { id: string; art: string; rarity: string }[]; premium?: string; pet?: string }
export interface SimOpts {
  seed?: number;
  /** Everyone keeps to their station and only the player's stamps move the line. */
  still?: boolean;
  /** Face ids for the line; the front soul's comes from setFront. */
  faces?: readonly string[];
  /** Who can walk: whoever has a drawn walk. Everybody else stays at their post. */
  walks?: (art: string) => boolean;
}

const REACT = { bark: 1.1, happy: 0.5, true: 0.95 };
/** Seconds a reaction lasts. A long drawing gets the time it needs (12 frames a second); the dogs' barks keep theirs. */
export const reactTime = (art: string, clip: keyof typeof REACT) => (clip === 'bark' ? REACT.bark : Math.max(REACT[clip], (ANIMS[art]?.[clip] ?? 0) / 12));

export class Sim {
  level: OfficeLevel; crewIds: string[] = [];
  t = 0; souls: Soul[] = []; leaving: Soul[] = []; crew: Walker[] = []; cards: Walker[] = [];
  premium: Walker | null = null; pet: Walker | null = null;
  ev: SimEvent[] = []; served = 0;
  ram = { y: 1, st: 'up' as 'up' | 'wind' | 'fall' | 'hold' | 'rise', t: 0, tapped: false };
  drawer: { col: number; cols: number; row: number; t: number; open: number } | null = null;
  /** Seconds a thing still shakes, flares or spins after somebody saw to it, by name. */
  jolt: Record<string, number> = {};
  foot!: Record<string, Rect>; depth = DEPTH;
  /** Who is out on a round; the way between the posts is one person wide. */
  aisle: string | null = null;
  readonly rnd: () => number;
  /** Stamps the player made that the big stamp has not shown yet; true = golden. */
  private taps: boolean[] = [];
  private grid!: Uint8Array;
  private rounds = new Map<string, Uint8Array>();
  private rush = 0; private dwell = 0; private ids = 0; private lastUp = false;
  private front: string | null = null;
  private still: boolean;
  private faces: readonly string[];
  private walks: (art: string) => boolean;

  constructor(readonly plan: Plan, state: SimState, { seed = 7, still = false, faces = ['a-01'], walks = (art) => !!ANIMS[art]?.walk }: SimOpts = {}) {
    let a = seed;
    this.rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.still = still; this.faces = faces; this.walks = walks; this.level = state.level;
    this.set(state);
    this.ev.length = 0;
    for (const w of this.walkers()) w.drop = 0;
    // open with a line already waiting, instead of an empty room
    for (let i = 0; i < plan.cap[this.level]; i++) this.spawn(plan.queue.len - (i ? GAP0 + (i - 1) * GAP : 0));
  }

  /** Everyone who is not a soul. */
  walkers(): Walker[] { return [...this.crew, ...this.cards, ...(this.premium ? [this.premium] : []), ...(this.pet ? [this.pet] : [])]; }

  /** Takes on a new roster or level. People already here carry on with what they were doing. */
  set(s: SimState): void {
    const { posts, visit, cap, trot } = this.plan, levelUp = s.level > this.level, cards = visit ? s.cards ?? [] : [], crew = s.crew.filter((c) => posts[c.id]);
    this.level = s.level; this.crewIds = crew.map((c) => c.id); this.depth = depthFor(!!s.premium);
    this.foot = this.plan.layout({ level: s.level, crew: this.crewIds, cards: cards.length });
    cards.forEach((_, i) => { const [x, z] = visit![i]; this.foot[`card${i}`] = [x - 0.3, z - 0.3, x + 0.3, z + 0.3]; });
    this.grid = grid(this.foot, this.depth);
    this.rounds.clear();
    const keep = (list: Walker[], id: string) => list.find((w) => w.id === id);
    for (const w of this.crew) if (!this.crewIds.includes(w.id)) { this.poof(w); if (this.aisle === w.id) this.aisle = null; }
    this.crew = crew.map((c) => {
      const old = keep(this.crew, c.id), w = old ?? this.arrive(c.id, 'staff', c.art, posts[c.id].at, (x) => this.job(x));
      w.flip = !!posts[c.id].flip;
      return w;
    });
    if (this.drawer && !this.aisle) this.drawer = null;
    this.cards = cards.map((c, i) => {
      const old = keep(this.cards, c.id), w = old ?? this.arrive(c.id, 'card', c.art, visit![i], () => null);
      [w.x, w.z] = visit![i]; w.rarity = c.rarity; w.face = i ? -1 : 1;
      return w;
    });
    const one = (cur: Walker | null, id: string | undefined, kind: Kind, at: Pt, script: (w: Walker) => Script) =>
      !id ? null : cur?.id === id ? cur : this.arrive(id, kind, id, at, script);
    this.premium = one(this.premium, s.premium, 'premium', [7, DEPTH + 1.2], (w) => this.patrol(w));
    this.pet = one(this.pet, s.pet, 'pet', trot[trot.length - 1], (w) => this.trot(w));
    if (this.pet) this.pet.speed = 1.75;
    if (this.premium) this.premium.speed = 1.5;
    // furniture may have landed on somebody: step them to the nearest free tile and route again
    for (const w of this.walkers()) {
      if (w.kind === 'card') continue;
      if (!free(this.grid, ...cell([w.x, w.z]))) { const c = nearestFree(this.grid, cell([w.x, w.z])); w.x = (c[0] + 0.5) * CELL; w.z = (c[1] + 0.5) * CELL; }
      if (w.path) this.send(w, w.dest);
    }
    while (this.souls.length > cap[this.level]) this.souls.pop();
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
      id, kind, art, x, z, y: 0, face: 1, flip: false, ct: this.rnd() * 3, react: null, path: null, dest: [x, z], dist: 0, moving: false, speed: 1.7,
      carry: null, bubble: null, bt: 0, pop: 0, wait: 0, drop: 0.5, fly: 0, rise: 0, kick: 0, away: false, script: null,
    };
    w.script = this.still ? null : script(w);
    this.poof(w);
    return w;
  }
  private poof(w: Walker) { this.ev.push({ type: 'poof', x: w.x, y: 0.8, z: w.z }); }
  puff(type: 'rustle' | 'drop' | 'coin' | 'kick', x: number, y: number, z: number) { this.ev.push({ type, x, y, z }); }
  say(w: Walker, b: string, t = 1.6) { w.bubble = b; w.bt = t; w.pop = 0; }
  reactTo(w: Walker, clip: 'happy' | 'true' | 'bark') { if (!w.react && (!w.moving || clip === 'bark')) w.react = { clip, t: 0 }; }
  private send(w: Walker, to: Pt) {
    w.dest = to;
    let g = this.grid;
    if (w.kind === 'staff' && Array.isArray(this.plan.posts[w.id].errand)) { // round the furniture, and round everybody else's post
      const others = this.crew.filter((o) => o !== w).map((o) => this.plan.posts[o.id].at);
      g = this.rounds.get(w.id) ?? grid({ ...this.foot, ...Object.fromEntries(others.map(([x, z], i) => [`post${i}`, [x - 0.6, z - 0.6, x + 0.6, z + 0.6] as Rect])) }, this.depth);
      this.rounds.set(w.id, g);
    }
    const p = route(g, [w.x, w.z], to) ?? route(this.grid, [w.x, w.z], to);
    w.path = p && p.length > 1 ? p.slice(1) : null;
  }

  private job(w: Walker): Script | null {
    const { idle, errand } = this.plan.posts[w.id];
    if (errand && this.walks(w.art)) return typeof errand === 'function' ? errand(w, this) : this.play(w, errand);
    return idle ? this.play(w, idle) : null;
  }
  /** Plays a day written as steps, over and over. A round holds the aisle from the first step away to the last step home. */
  private *play(w: Walker, day: Step[]): Script {
    yield this.rnd() * 3; // nobody starts in time with anybody else
    for (;;) {
      for (const s of day) {
        if (typeof s === 'number') { yield s * (0.8 + this.rnd() * 0.4); continue; }
        if (Array.isArray(s)) {
          while (this.aisle && this.aisle !== w.id) yield 0.3;
          this.aisle = w.id; w.away = true;
          yield s;
          continue;
        }
        if (s.carry !== undefined) w.carry = s.carry;
        if (s.say) this.say(w, s.say, 2);
        if (s.puff) this.puff(...s.puff);
        if (s.react) this.reactTo(w, s.react);
        if (s.jolt) this.jolt[s.jolt] = s.for ?? 1.4;
      }
      if (this.aisle === w.id) { yield this.plan.posts[w.id].at; this.aisle = null; w.away = false; }
      if (!day.some((s) => typeof s === 'number')) yield 1;
    }
  }
  private *trot(w: Walker): Script {
    const { trot, barks } = this.plan;
    for (let i = 0; ; i = (i + 1) % trot.length) { yield trot[i]; if (barks.includes(i)) { yield 0.5; this.reactTo(w, 'bark'); yield 1.4; } }
  }
  private *patrol(w: Walker): Script {
    const z = DEPTH + 1.2;
    for (;;) { yield [10.4, z]; yield 0.6; this.reactTo(w, 'bark'); yield 1.6; yield [6, z]; yield 0.6; this.reactTo(w, 'bark'); yield 1.6; }
  }

  private spawn(s: number) {
    const p = this.plan.queue.at(s);
    this.souls.push({ id: ++this.ids, face: this.faces[Math.floor(this.rnd() * this.faces.length)], s, v0: 0, x: p[0], z: p[1], y: 0, dir: 1, walk: this.rnd() * 3, sq: 0, moving: s === 0, gold: false, out: 0, left: 9, hold: 0, mark: 0, gone: false });
  }
  private hit(tapped: boolean, golden: boolean) {
    const s = this.souls.shift(), { exits } = this.plan;
    if (!s) return;
    const first = this.rnd() < (this.lastUp ? 0.35 : 0.65), exit = exits[first ? 0 : exits.length - 1], v = exit.mark;
    this.lastUp = v === 'up'; s.v = v; s.exit = exit; s.hold = tapped ? 0.13 : 0.3; s.sq = 1; s.gold = golden;
    this.leaving.push(s); this.served++; this.dwell = 0;
    this.ev.push({ type: 'stamp', v, tapped, golden });
    for (const w of [...this.crew, ...this.cards]) if (w.id === this.plan.judge || golden || this.rnd() < (tapped ? 0.7 : 0.3)) this.reactTo(w, v === 'up' || golden ? 'happy' : 'true');
    if (tapped) for (const w of [this.premium, this.pet]) if (w && (golden || this.rnd() < 0.4)) this.reactTo(w, 'bark');
  }

  update(dt = STEP): void {
    this.t += dt; this.rush = Math.max(0, this.rush - dt);
    for (const k in this.jolt) if ((this.jolt[k] -= dt) <= 0) delete this.jolt[k];
    // --- the line. Everyone walks toward the back of whoever is ahead, so it can only ever close up.
    const { queue, cap } = this.plan, q = this.souls, fast = this.rush > 0 || this.taps.length > 0, vmax = fast ? 17 : 2.1;
    for (let i = 0; i < q.length; i++) {
      const s = q[i], goal = i ? q[i - 1].s - (i === 1 ? GAP0 : GAP) : queue.len, gap = goal - s.s;
      s.v0 += (Math.min(vmax, Math.max(0, gap) * (fast ? 22 : 7)) - s.v0) * Math.min(1, dt * (fast ? 45 : 14));
      s.s = Math.max(s.s, Math.min(goal, s.s + s.v0 * dt));
      const p = queue.at(s.s);
      s.x = p[0]; s.z = p[1]; s.moving = s.v0 > 0.15; s.walk += s.v0 * dt;
      if (s.moving && Math.abs(p[2]) > 0.01) s.dir = Math.sign(p[2]);
    }
    if (q.length < cap[this.level] && (!q.length || q[q.length - 1].s >= GAP)) this.spawn(0);
    const next = q[this.taps.length];
    if (next && this.front) next.face = this.front;
    // --- the stamp
    const r = this.ram, ready = !!q[0] && q[0].s > queue.len - 0.12, judge = this.crew.find((w) => w.id === this.plan.judge);
    r.t += dt;
    if (ready) this.dwell += dt;
    // The crew files on its own while nobody taps: slowly enough to read the card. An empty desk waits for the player.
    const idle = this.crew.length && !this.still ? 7.5 - this.crew.length * 0.6 : Infinity;
    if (ready && this.taps.length && r.st !== 'fall') { r.st = 'fall'; r.t = 0; r.tapped = true; }
    else if (ready && r.st === 'up' && this.dwell > idle && !judge?.away) { r.st = 'wind'; r.t = 0; r.tapped = false; }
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
      const exit = s.exit!, v = exit.speed ?? 2.6;
      s.out += (this.rush > 0 ? 12 : v) * dt; s.moving = true; s.walk += 2.6 * dt;
      const p = exit.path.at(s.out);
      s.x = p[0]; s.z = p[1]; s.left = Math.max(0, exit.path.len - s.out); s.y = exit.y?.(s.x, s.z, s.left) ?? 0;
      if (Math.abs(p[2]) > 0.01) s.dir = Math.sign(p[2]);
      if (s.out >= exit.path.len) {
        s.gone = true; this.ev.push({ type: 'gone', v: exit.mark, x: s.x, y: s.y, z: s.z, exit });
        if (exit.baby) this.babies.push({ from: exit.baby.from[Math.floor(this.rnd() * exit.baby.from.length)], x: exit.baby.at[0], y: exit.baby.at[1], z: exit.baby.at[2], t: 0 });
      }
    }
    this.leaving = this.leaving.filter((s) => !s.gone);
    for (const b of this.babies) { if (!b.t) this.ev.push({ type: 'born', x: b.x, y: b.y, z: b.z }); b.t += dt; }
    // one newborn in the basket at a time; the last one is picked up as the next arrives
    if (this.babies.length > 1) this.babies.splice(0, this.babies.length - 1);
    this.babies = this.babies.filter((b) => b.t < 2.4);
    for (const w of this.walkers()) this.walk(w, dt);
    if (this.drawer) { const d = this.drawer; d.t += (d.open - d.t) * Math.min(1, dt * 10); if (!d.open && d.t < 0.01) this.drawer = null; }
  }
  /** Newborns just out of the wheel. */
  babies: { from: string; x: number; y: number; z: number; t: number }[] = [];

  private walk(w: Walker, dt: number) {
    w.ct += dt; w.drop = Math.max(0, w.drop - dt); w.kick = Math.max(0, w.kick - dt); w.pop = Math.min(1, w.pop + dt * 7);
    if (w.bt > 0 && (w.bt -= dt) <= 0) w.bubble = null;
    if (w.react) { w.react.t += dt; if (w.react.t >= reactTime(w.art, w.react.clip)) w.react = null; }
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
