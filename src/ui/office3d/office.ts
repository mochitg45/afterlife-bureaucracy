import { content } from '../../data';
import { ART } from '../characters/art';
import type { GameState } from '../../engine/state';
import type { StaffDef } from '../../engine/content';
import { ROOMS } from './rooms';

/**
 * What the rest of the app needs to know about the 3D offices without loading three.js:
 * which rooms there are, their level, and which one is on screen.
 */
export type OfficeLevel = 1 | 2 | 3;

/** Hires in a department (all its roles added up) to reach each office level. */
export const LEVEL_AT = { 2: 25, 3: 120 } as const;
/**
 * Departments where 25 and 120 would be wrong. Reincarnation and Limbo open when the player can already
 * pay for a hundred hires at once; Valhalla's prices climb so steeply that 120 is weeks away.
 */
export const DEPT_LEVEL_AT: Record<string, { 2: number; 3: number }> = { reincarnation: { 2: 200, 3: 400 }, limbo: { 2: 200, 3: 300 }, valhalla: { 2: 25, 3: 50 } };
/** Event hires are cheap: 40 is a few minutes in, 200 is the second visit of the day. */
export const EVENT_LEVEL_AT = { 2: 40, 3: 200 } as const;

/**
 * An office grows with the hires already in the save: borrowed furniture, then a proper office,
 * then the grand one. Nothing is stored, so an Audit, which clears the staff, also clears the
 * furniture.
 */
export function officeLevel(hired: number, at: { 2: number; 3: number } = LEVEL_AT): OfficeLevel {
  return hired >= at[3] ? 3 : hired >= at[2] ? 2 : 1;
}

/** Who and what the scene shows, all read from the save. */
export interface OfficeState {
  level: OfficeLevel;
  crew: { id: string; art: string }[];
  /** Equipped cards visiting, at most two, best rarity first. */
  cards: { id: string; art: string; rarity: string }[];
  premium?: string;
  pet?: string;
  /** Holiday trimmings on a department's room. */
  season?: 'christmas';
}

const artOf = (id: string) => ART[id] ?? id;
const crewOf = (defs: StaffDef[], owned: Record<string, number>, art: (d: StaffDef) => string, at?: { 2: number; 3: number }): Pick<OfficeState, 'level' | 'crew'> => ({
  level: officeLevel(defs.reduce((n, d) => n + (owned[d.id] ?? 0), 0), at),
  crew: defs.filter((d) => (owned[d.id] ?? 0) > 0).map((d) => ({ id: d.id, art: art(d) })),
});

/** A department's room: its own hires, whoever they are. */
export function deptOffice(s: Pick<GameState, 'staff' | 'event'>, dept: string): Pick<OfficeState, 'level' | 'crew' | 'season'> {
  const defs = content.departments.find((d) => d.id === dept)?.staff ?? [];
  return { ...crewOf(defs, s.staff, (d) => artOf(d.id), DEPT_LEVEL_AT[dept]), ...(s.event?.key.startsWith('christmas-') ? { season: 'christmas' as const } : {}) };
}
/** An event's desk: the hires of this run of it, and nobody visiting. */
export const eventOffice = (staff: StaffDef[], owned: Record<string, number>): Pick<OfficeState, 'level' | 'crew' | 'cards'> => ({ ...crewOf(staff, owned, (d) => artOf(d.character), EVENT_LEVEL_AT), cards: [] });

/** The room for a department or an event, or null while it has none. */
export const roomFor = (id: string): string | null => (ROOMS[id] ? id : null);

/**
 * Per app run, not saved. `live`: the room drawing right now (the tutorial waits for it).
 * `strikes`: times 3D failed to load, lost its context or ran too slowly; at two it stays off.
 * `seen`: the furniture the player last saw in each room.
 */
export const office3d = { live: null as string | null, strikes: 0, seen: {} as Record<string, OfficeLevel> };
export const MAX_STRIKES = 2;

export const office3dSupported = (): boolean =>
  typeof WebGL2RenderingContext !== 'undefined' && office3d.strikes < MAX_STRIKES;
