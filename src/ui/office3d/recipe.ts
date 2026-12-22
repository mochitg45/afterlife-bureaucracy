import type { OfficeLevel } from './office';
import type { Script, Sim, SimEvent, Soul, Walker } from './sim';
import type { Kit, Builder, Painter } from './kit';

/**
 * A room is a recipe: a `plan` (where everything stands and who does what, read by the simulation)
 * and a `look` (how it is built, lit and decorated, read by the renderer). The engine knows no
 * room by name; rooms/index.ts loads one recipe when its room opens.
 */
export type Pt = [number, number];
/** [x0, z0, x1, z1] on the floor. */
export type Rect = [number, number, number, number];
export type P3 = [number, number, number];
export type RGB = readonly [number, number, number];
export type Mark = 'up' | 'down';

export interface Path { len: number; at(d: number): [x: number, z: number, dx: number, dz: number] }

export type PuffKind = 'rustle' | 'drop' | 'coin' | 'kick';
/** One beat of somebody's day: wait, walk there, or do something on the spot. */
export type Step = number | Pt | { carry?: string | null; say?: string; puff?: [PuffKind, ...P3]; react?: 'happy' | 'true'; jolt?: string; for?: number };

export interface Post {
  at: Pt;
  /** Which way they look; 1 is as drawn. */
  flip?: boolean;
  /** What they do without leaving the spot, on top of their drawn work loop. */
  idle?: Step[];
  /**
   * The walking round. It starts by itself the day the character gets a `walk` clip in the anim
   * manifest; until then they stay at their post. Steps walk one person at a time and end at home.
   */
  errand?: Step[] | ((w: Walker, sim: Sim) => Script);
}

export interface Exit {
  /** The stamp's verdict, and how the crew takes it. */
  mark: Mark;
  path: Path;
  /** Furniture souls may step on: the stairs, the pit, the ramp. */
  over: string[];
  /** Height along the way out. `left` is the distance still to go. */
  y?(x: number, z: number, left: number): number;
  /** What the soul puts on once it is judged. */
  wear?: ('wings' | 'halo' | 'horns' | 'fire' | 'bow' | 'ring' | 'party' | 'balloon' | 'zzz' | 'coin' | 'helm')[];
  /** Over the last `fade` units it thins out, shrinks, or spins away. */
  fade?: number; shrink?: number; spin?: number;
  tint?(s: Soul): RGB | null;
  /** Pops out of this spot as a newborn. */
  baby?: { at: P3; from: string[] };
  /** Speed on the way out; 2.6 is a walk. */
  speed?: number;
}

export interface LayoutOpts { level: OfficeLevel; crew: readonly string[]; cards?: number }

export interface Plan {
  /** Every solid thing on the floor. The furniture is built from these same rectangles, so what is drawn is what is walked around. */
  layout(o: LayoutOpts): Record<string, Rect>;
  /** The line, from the way in to the judging spot. */
  queue: Path;
  cap: Record<OfficeLevel, number>;
  posts: Record<string, Post>;
  /** Where the two visiting cards stand; an event desk has no visitors. */
  visit?: [Pt, Pt];
  exits: Exit[];
  /** The pet's round; it stops to bark at the listed stops. */
  trot: Pt[]; barks: number[];
  /** Whose hand is on the stamp: the idle line waits while they are away. */
  judge?: string;
  /** Where an incident can sit without hiding anybody (departments only). */
  spots?: P3[];
}

export type Puff = (f: string, x: number, y: number, z: number, n: number, o?: Partial<Record<'v' | 'vy' | 'g' | 'life' | 's' | 'grow' | 'vr' | 'r' | 'drag', number>>) => void;
export type Glow = (x: number, y: number, z: number, w: number, h: number, r: number, g: number, b: number, a: number, beam?: number, flat?: number) => void;
export type Put = (name: string, x: number, y: number, z: number, scale: number, o?: { flip?: boolean; rot?: number; a?: number; tint?: RGB; bias?: number }) => void;
/** A moving part, built around its own origin. */
export interface Part { build(b: Builder): void; at: P3; ink?: boolean; move?(m: PartPose, t: number, sim: Sim): void }
export interface PartPose { position: { x: number; y: number; z: number; set(x: number, y: number, z: number): void }; rotation: { x: number; y: number; z: number }; scale: { setScalar(n: number): void }; visible: boolean }

export interface Look {
  /** Behind the room; clear by default. */
  back?: string;
  hemi?: [sky: string, ground: string, k: number];
  sun?: [color: string, k: number];
  lamp?: { color: string; k: number; r?: number; glow?: RGB };
  /** Up to three more pools of light. */
  pools?: [x: number, y: number, z: number, r: number, color: string, k: number][];
  /** 0 planks, 1 tiles, 2 checkers, 3 cloud, 4 cracked lava rock, 5 veined marble, 6 sand, 7 grass, 8 flagstones, 9 carpet */
  floor: Record<OfficeLevel, number>; floor2?: string;
  /** Which walls stand, left and back; the floor darkens toward them. */
  walls?: [number, number];
  /** Colour the far end of the room dissolves into, and how far it reaches. */
  fog?: [color: string, depth: number];
  /** A window on a wall: snow falls behind it at Christmas. */
  window?: [x: number, y: number, z: number, w: number, h: number, facing: 'x' | 'z'];
  signs?(p: Painter): void;
  /** Pictures used by `signs`, by file under public/. */
  images?: string[];
  build(k: Kit): void;
  /** The stamp's head, and how high it hangs. */
  ram(b: Builder, L: OfficeLevel): void;
  parts?(L: OfficeLevel, sim: Sim): Part[];
  tint(x: number, z: number): RGB;
  glow?(g: Glow, t: number, sim: Sim): void;
  /** Loose sprites that belong to the room (snow at the window, a fire). */
  props?(put: Put, t: number, sim: Sim): void;
  life?(dt: number, puff: Puff): void;
  gone?(e: Extract<SimEvent, { type: 'gone' }>, puff: Puff): void;
  /** Colour of the dust in the air. */
  motes?: RGB;
}

export interface Recipe { id: string; plan: Plan; look: Look }
