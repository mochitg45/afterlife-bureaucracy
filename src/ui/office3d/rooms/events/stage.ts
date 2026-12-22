import { C, T, type Kit, type Shell } from '../../kit';
import { makePath } from '../../sim';
import type { OfficeLevel } from '../../office';
import type { Exit, Look, P3, Path, Pt, Recipe, Rect } from '../../recipe';
import { crane, work } from '../common';

/**
 * Event rooms: five floor plans, each dressed differently per event. A plan fixes where people stand,
 * where the line runs and where the way out is; the event brings the walls, the furniture's looks,
 * the thing people leave through and everything else in the picture.
 */
export type Slot = 'judge' | 'a' | 'b' | 'c' | 'd';
interface Base {
  j: Pt; counter: Rect; hang: Pt; onCounter: boolean;
  queue: Pt[]; out: Path; exit: Rect; over: string[];
  slots: Partial<Record<Slot, { at: Pt; to: Pt; desk?: Rect }>>;
  ropes: Record<string, Rect>; trot: Pt[]; barks: number[];
  cap: Record<OfficeLevel, number>;
}
const fromRight: Pt[] = [[11.7, 9.6], [3.6, 9.6], [3.6, 7.5]];
const rightRopes = { ropeFront: [2.6, 10.45, 11.2, 10.55], ropeLeft: [2.5, 6.9, 2.6, 10.55], ropeMid: [4.9, 8.5, 11.2, 8.6] } satisfies Record<string, Rect>;
const BASES = {
  /** Straight up the middle to something grand at the back. */
  centre: {
    j: [6, 6.2], counter: [1.5, 4.95, 4.8, 5.75], hang: [4.55, 5.2], onCounter: true, queue: [...fromRight, [6, 7.5], [6, 6.2]], out: makePath([[6, 6.2], [6, .4]], .6), exit: [4.7, 0, 7.3, 1.5], over: ['exit'],
    slots: { judge: { at: [2.8, 4.15], to: [1.2, 4.0] }, a: { at: [1.2, 1.45], to: [.8, .7], desk: [.6, 2.1, 1.9, 2.7] }, b: { at: [3.95, 1.5], to: [2.6, 1.0], desk: [3.35, 2.15, 4.55, 2.7] }, c: { at: [8.4, 1.75], to: [9.3, .8], desk: [7.9, 2.4, 8.9, 2.95] }, d: { at: [10.5, 2.45], to: [11.3, 1.2], desk: [9.9, 3.15, 11.7, 3.9] } },
    ropes: rightRopes, trot: [[7.4, 5.3], [9.4, 4.7], [7.2, 3.4], [4.9, 3.4], [7.2, 3.4], [7.4, 7.0]], barks: [1, 3], cap: { 1: 6, 2: 7, 3: 9 },
  },
  /** Something to climb into on the left; the desks run along the right. */
  left: {
    j: [5.2, 6.1], counter: [6.6, 4.95, 9.4, 5.75], hang: [6.95, 5.2], onCounter: true, queue: [...fromRight, [5.2, 7.5], [5.2, 6.1]], out: makePath([[5.2, 6.1], [3.4, 4.5], [2.4, 3.1], [2.4, .7]], .8), exit: [1.1, 0, 3.7, 1.4], over: ['exit'],
    slots: { judge: { at: [7.8, 4.15], to: [6.0, 3.7] }, a: { at: [5.3, 1.5], to: [4.4, .8], desk: [4.7, 2.15, 5.9, 2.7] }, b: { at: [8.05, 1.35], to: [6.8, .8], desk: [7.45, 2.0, 8.65, 2.55] }, c: { at: [10.25, 1.5], to: [11.3, 1.2], desk: [9.65, 2.15, 10.95, 2.7] }, d: { at: [10.7, 4.9], to: [11.5, 4.1], desk: [10.1, 5.6, 11.7, 6.2] } },
    ropes: rightRopes, trot: [[4.0, 3.6], [1.4, 4.6], [1.0, 6.4], [2.0, 5.2], [6.0, 3.6], [4.4, 5.4]], barks: [1, 4], cap: { 1: 6, 2: 7, 3: 9 },
  },
  /** A drop at the front right, off a plank. */
  drop: {
    j: [7.3, 6.3], counter: [4.4, 4.55, 8.1, 5.35], hang: [7.3, 4.95], onCounter: true, queue: [[.1, 7.2], [4.2, 7.2], [4.2, 9.6], [7.3, 9.6], [7.3, 6.3]], out: makePath([[7.3, 6.3], [8.3, 6.75], [9.2, 6.95], [10.6, 7.6]], .3), exit: [9.2, 6.3, 11.7, 9.2], over: ['exit', 'plank'],
    slots: { judge: { at: [5.9, 3.75], to: [8.0, 3.5] }, a: { at: [1.5, 1.8], to: [.6, 1.0], desk: [.9, 2.45, 2.1, 2.95] }, b: { at: [7.1, 1.6], to: [8.4, .9], desk: [6.6, 2.2, 7.7, 2.7] }, c: { at: [10.2, 1.25], to: [11.5, 3.3], desk: [9.4, 1.95, 11.1, 2.6] }, d: { at: [1.5, 4.35], to: [2.9, 3.4], desk: [.6, 5.1, 2.4, 5.75] } },
    ropes: { ropeTop: [.9, 6.25, 5.2, 6.35], ropeIn: [.9, 8.1, 3.2, 8.2], ropeSide: [3.1, 8.2, 3.2, 10.55], ropeFront: [3.1, 10.45, 8.3, 10.55], ropeRight: [8.25, 7.7, 8.35, 10.55], ropeMid: [5.2, 6.3, 5.3, 8.6] },
    trot: [[6.4, 7.6], [5.9, 9], [6.2, 3.0], [4.4, 3.2], [2.9, 5.3], [6.3, 5.9]], barks: [1, 3], cap: { 1: 6, 2: 7, 3: 8 },
  },
  /** Off down an aisle at the back right. */
  aisle: {
    j: [6.6, 6.1], counter: [2.6, 5.2, 5.2, 6.0], hang: [7.9, 4.95], onCounter: false, queue: [[11.7, 9.6], [3.7, 9.6], [3.7, 7.5], [6.6, 7.5], [6.6, 6.1]], out: makePath([[6.6, 6.1], [6.9, 4.2], [9.2, 3.2], [9.2, .5]], .8), exit: [8.2, 0, 10.2, 1.2], over: ['exit'],
    slots: { judge: { at: [4.4, 4.4], to: [5.6, 3.6] }, b: { at: [2.05, 1.5], to: [3.4, 1.4], desk: [1.45, 2.15, 2.65, 2.7] }, d: { at: [1.2, 4.75], to: [.6, 3.7], desk: [.1, 5.45, 1.5, 6.1] } },
    ropes: { ropeFront: [2.7, 10.45, 11.2, 10.55], ropeLeft: [2.65, 6.9, 2.75, 10.55], ropeMid: [5.0, 8.5, 11.2, 8.6] }, trot: [[8.5, 3.6], [6.0, 3.7], [2.6, 3.7], [5.9, 4.8], [9.4, 4.4], [9.6, 6.0]], barks: [0, 2], cap: { 1: 6, 2: 8, 3: 9 },
  },
  /** A long table at the front, a way out at the back right. */
  table: {
    j: [7.0, 5.9], counter: [1.3, 4.85, 4.8, 5.7], hang: [6.15, 4.52], onCounter: false, queue: [[.1, 9.3], [3.7, 9.3], [3.7, 7.3], [7.0, 7.3], [7.0, 5.9]], out: makePath([[7.0, 5.9], [9.0, 5.2], [10.2, 4.3], [10.2, .6]], .7), exit: [9.3, 0, 11.1, 1.3], over: ['exit'],
    slots: { judge: { at: [2.9, 4.1], to: [4.9, 3.5] }, b: { at: [4.1, 1.5], to: [5.6, 1.3], desk: [3.5, 2.15, 4.7, 2.7] }, c: { at: [8.1, 3.0], to: [8.0, 1.4] } },
    ropes: { ropeTop: [.9, 7.95, 3.0, 8.05], ropeFront: [.9, 10.45, 4.4, 10.55], ropeMid: [4.4, 8.4, 4.5, 10.55], ropeRight: [7.9, 6.6, 8.0, 8.3], feast: [5.4, 9.0, 9.8, 9.9] },
    trot: [[6.8, 3.7], [2.6, 3.3], [7.0, 3.7], [8.6, 5.1], [8.6, 6.2]], barks: [1, 3], cap: { 1: 5, 2: 6, 3: 7 },
  },
} satisfies Record<string, Base>;

type Job = Parameters<typeof work>[2];
export interface Paint { body: string; bt?: number; top: string; tt?: number; panel?: string; trim?: string; leg?: string }
export interface Stage {
  id: string; base: keyof typeof BASES;
  crew: Record<string, [slot: Slot, job: Job]>;
  exit: Omit<Exit, 'mark' | 'path' | 'over'> & { mark?: Exit['mark']; path?: Path };
  /** Extra solid things, from the level they appear at. */
  more?: Record<string, [from: OfficeLevel, at: Rect]>;
  shell(k: Kit): Shell;
  paint(k: Kit): Paint;
  /** What lies on each work table: x, top, z of its middle. */
  tops?: Partial<Record<Slot, (k: Kit, x: number, y: number, z: number) => void>>;
  rope: [level1: string, level2: string, level3: string]; post?: (k: Kit) => (x: number, z: number) => void;
  crane?: string; lamps?: Partial<Record<OfficeLevel, P3[]>> & { shade?: 'cone' | 'ring' | 'lantern'; bulb?: string };
  dress(k: Kit, exit: Rect): void;
  look: Omit<Look, 'build'>;
}

export function stage(o: Stage): Recipe {
  const base: Base = BASES[o.base], ids = Object.keys(o.crew);
  return {
    id: o.id,
    plan: {
      layout({ level, crew }) {
        const f: Record<string, Rect> = { counter: base.counter, exit: base.exit, ...base.ropes };
        if (base.over.includes('plank')) f.plank = [8.4, 6.6, 9.2, 7.2];
        if (!base.onCounter) f.hang = [base.hang[0] - .3, base.hang[1] - .25, base.hang[0] + .3, base.hang[1] + .25];
        for (const [n, [from, at]] of Object.entries(o.more ?? {})) if (level >= from) f[n] = at;
        for (const id of ids) { const d = base.slots[o.crew[id][0]]!.desk; if (d && crew.includes(id)) f[`desk_${o.crew[id][0]}`] = d; }
        return f;
      },
      queue: makePath(base.queue, .6), cap: base.cap,
      judge: ids.find((id) => o.crew[id][0] === 'judge'),
      posts: Object.fromEntries(ids.map((id) => { const s = base.slots[o.crew[id][0]]!; return [id, work(s.at, s.to, o.crew[id][1])]; })),
      exits: [{ mark: 'up', path: base.out, ...o.exit, over: base.over }],
      trot: base.trot, barks: base.barks,
    },
    look: {
      ...o.look,
      build(k) {
        const { foot, L } = k, p = o.paint(k);
        k.shell(o.shell(k));
        const c = { body: p.body, bt: p.bt, top: p.top, tt: p.tt, panel: p.panel, trim: p.trim }, mid = (r: Rect): Pt => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
        const y = k.counter(foot.counter, c);
        o.tops?.judge?.(k, mid(foot.counter)[0], y, mid(foot.counter)[1]);
        for (const s of ['a', 'b', 'c', 'd'] as const) { const r = foot[`desk_${s}`]; if (r) o.tops?.[s]?.(k, mid(r)[0], L === 1 ? k.table(r, .92, p.top, p.leg ?? p.body, p.bt) : k.counter(r, { ...c, n: 1 }, .85), mid(r)[1]); }
        crane(k, base.j, base.hang, base.onCounter ? y : 0, o.crane ?? (L === 1 ? '#9a8c74' : C.brass), T.metal, 4.4);
        o.dress(k, foot.exit);
        const [r1, r2, r3] = o.rope;
        k.ropes(o.post?.(k) ?? ((x, z) => (L === 1 ? k.stake(x, z, r1) : k.post(x, z, C.brass))), k.by(r1, r2, r3), k.by(.045, .06, .065), 1, k.by(2.6, 2.2, 2.1));
        for (const [x, yy, z] of o.lamps?.[L] ?? []) k.lamp(x, yy, z, undefined, o.lamps?.bulb, o.lamps?.shade);
      },
    },
  };
}

/** Painted scenery instead of walls: the same picture along the back and down the left side. */
export function backdrop(k: Kit, cell: string) { k.signs.push([cell, 6, 2.6, -.1, 12.4, 5.9, 'z']); k.signs.push([cell, -.1, 2.6, k.D / 2, k.D + .4, 5.9, 'x']); }
