import { content } from '../../data';

/**
 * What the rest of the app needs to know about the 3D Intake office without loading three.js:
 * its level, and whether it is on screen.
 */
export type OfficeLevel = 1 | 2 | 3;

/** Staff hired in Intake (all four roles added up) to reach each office level. */
export const LEVEL_AT = { 2: 25, 3: 120 } as const;

/**
 * The office grows with the hires already in the save: borrowed furniture, then a proper office,
 * then marble and brass. Nothing is stored, so an Audit, which clears the staff, also clears the
 * furniture.
 */
export function officeLevel(hired: number): OfficeLevel {
  return hired >= LEVEL_AT[3] ? 3 : hired >= LEVEL_AT[2] ? 2 : 1;
}

const INTAKE_STAFF = content.departments[0].staff.map((s) => s.id);

export const intakeHired = (staff: Record<string, number>): number =>
  INTAKE_STAFF.reduce((n, id) => n + (staff[id] ?? 0), 0);

export const intakeCrew = (staff: Record<string, number>): string[] => INTAKE_STAFF.filter((id) => (staff[id] ?? 0) > 0);

/** Who and what the scene shows, all read from the save. */
export interface OfficeState {
  level: OfficeLevel;
  crew: string[];
  /** Equipped cards visiting, at most two, best rarity first. */
  cards: { id: string; art: string; rarity: string }[];
  premium?: string;
  pet?: string;
}

/**
 * Per app run, not saved. `live`: the 3D office is drawing right now (the tutorial waits for it).
 * `strikes`: times it failed to load, lost its context or ran too slowly; at two it stays off.
 */
export const office3d = { live: false, strikes: 0, level: 0 as 0 | OfficeLevel };
export const MAX_STRIKES = 2;

export const office3dSupported = (): boolean =>
  typeof WebGL2RenderingContext !== 'undefined' && office3d.strikes < MAX_STRIKES;
