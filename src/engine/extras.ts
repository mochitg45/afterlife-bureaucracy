import Decimal from 'break_infinity.js';
import type { Content } from './content';
import type { GameState } from './state';
import { dayKey } from './dailies';
import { allianceWeek } from './alliance';
import { unionActive } from './entitlements';

/* ================================================================= Card Promotions */

/** A ★5 card can be promoted once, for vouchers: its bonus counts 1.5x from then on. */
export const PROMO_MULT = 1.5;
export const PROMO_COST: Record<string, number> = { temp: 60, fulltime: 120, senior: 240, executive: 480 };
export const isPromoted = (s: Pick<GameState, 'promoted'>, id: string): boolean => s.promoted.includes(id);

export function promoteCost(content: Content, id: string): number {
  const def = content.cards.find((c) => c.id === id);
  return def ? PROMO_COST[def.rarity] ?? 0 : 0;
}

export function canPromote(s: GameState, content: Content, id: string): boolean {
  const def = content.cards.find((c) => c.id === id);
  if (!def || (def.event && def.rarity !== 'executive') || isPromoted(s, id)) return false;
  return (s.cards[id] ?? 0) >= 5 && s.vouchers >= promoteCost(content, id);
}

export function promoteCard(s: GameState, content: Content, id: string): GameState {
  if (!canPromote(s, content, id)) return s;
  return { ...s, vouchers: s.vouchers - promoteCost(content, id), promoted: [...s.promoted, id] };
}

export const sanitizePromoted = (v: unknown, known: Set<string>): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && known.has(x)))] : [];

/* ================================================================= The Daily Departed */

/** One newspaper a day: a headline and three bonuses; pick one, or two after a rewarded ad. */
export type PaperKind = 'vouchers' | 'treats' | 'souls' | 'boost';
export const PAPER_KINDS: readonly PaperKind[] = ['vouchers', 'treats', 'souls', 'boost'];
export const PAPER_HEADLINES = 8;
export const PAPER_VOUCHERS = 10;
export const PAPER_TREATS = 5;
export const PAPER_SOUL_SEC = 600;
export const PAPER_SOUL_CAP = 0.01;
export const PAPER_BOOST = 0.5;
export const PAPER_BOOST_MS = 3_600_000;

export interface PaperState { day: string; picks: PaperKind[]; adUsed: boolean; boostUntil: number }
export const initialPaper = (): PaperState => ({ day: '', picks: [], adUsed: false, boostUntil: 0 });

export function sanitizePaper(v: unknown): PaperState {
  const r = (v && typeof v === 'object' ? v : {}) as Partial<PaperState>;
  const picks = Array.isArray(r.picks) ? r.picks.filter((k): k is PaperKind => PAPER_KINDS.includes(k as PaperKind)).slice(0, 2) : [];
  const n = Number(r.boostUntil);
  return { day: typeof r.day === 'string' ? r.day : '', picks, adUsed: r.adUsed === true, boostUntil: Number.isFinite(n) && n > 0 ? n : 0 };
}

const hash = (s: string): number => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

/** Today's edition: the same for everyone on the same local day. */
export function paperToday(wall: number): { day: string; headline: number; options: PaperKind[] } {
  const day = dayKey(wall);
  const h = hash(day);
  const skip = h % PAPER_KINDS.length;
  return { day, headline: (h >>> 8) % PAPER_HEADLINES, options: PAPER_KINDS.filter((_, i) => i !== skip) };
}

/** Today's picks so far (yesterday's do not count). */
export const paperPicks = (s: Pick<GameState, 'paper'>, wall: number): PaperKind[] => (s.paper.day === dayKey(wall) ? s.paper.picks : []);
export const paperAdUsed = (s: Pick<GameState, 'paper'>, wall: number): boolean => s.paper.day === dayKey(wall) && s.paper.adUsed;
/** One pick a day; two after the rewarded ad, or for free while the Union Membership runs. */
export const paperAllowed = (s: Pick<GameState, 'paper' | 'entitlements'>, wall: number): number => (paperAdUsed(s, wall) || unionActive(s, wall) ? 2 : 1);
export const paperUnread = (s: Pick<GameState, 'paper' | 'entitlements'>, wall: number): boolean => paperPicks(s, wall).length < paperAllowed(s, wall);
export const paperBoostMult = (s: Pick<GameState, 'paper'>, wall: number): number => (s.paper.boostUntil > wall ? 1 + PAPER_BOOST : 1);

export interface PaperReward { kind: PaperKind; vouchers: number; treats: number; souls: Decimal }

/** Takes one of today's bonuses. Refuses (null) a kind not on offer, taken already, or past today's allowance. */
export function pickPaper(s: GameState, kind: PaperKind, wall: number, soulsPerSec: Decimal): { state: GameState; reward: PaperReward } | null {
  const ed = paperToday(wall);
  const picks = paperPicks(s, wall);
  if (!ed.options.includes(kind) || picks.includes(kind) || picks.length >= paperAllowed(s, wall)) return null;
  const reward: PaperReward = {
    kind,
    vouchers: kind === 'vouchers' ? PAPER_VOUCHERS : 0,
    treats: kind === 'treats' ? PAPER_TREATS : 0,
    souls: kind === 'souls' ? Decimal.min(soulsPerSec.mul(PAPER_SOUL_SEC), s.soulsLifetime.mul(PAPER_SOUL_CAP)) : new Decimal(0),
  };
  const paper: PaperState = {
    day: ed.day,
    picks: [...picks, kind],
    adUsed: paperAdUsed(s, wall),
    boostUntil: kind === 'boost' ? Math.max(s.paper.boostUntil, wall) + PAPER_BOOST_MS : s.paper.boostUntil,
  };
  return { state: { ...s, paper, pets: { ...s.pets, treats: s.pets.treats + reward.treats } }, reward };
}

/** The rewarded ad that unlocks a second pick today. */
export const grantPaperAd = (s: GameState, wall: number): GameState =>
  ({ ...s, paper: { ...s.paper, day: dayKey(wall), picks: paperPicks(s, wall), adUsed: true } });

/* ================================================================= Heaven vs Hell Week */

/** Pick a side for the week; every stamp pushes that side's shared tally (double while a push runs). */
export type Side = 'heaven' | 'hell';
export const RIVALRY_MIN_STAMPS = 50;
export const RIVALRY_WIN = 30;
export const RIVALRY_TAKE_PART = 10;
export const RIVALRY_DOUBLE_MS = 15 * 60_000;
export interface RivalryState {
  week: number;
  side: Side | '';
  stamps: number;
  doubleUntil: number;
  /** Last week's entry, kept until its result is known and the reward is collected. */
  pending: { week: number; side: Side; stamps: number } | null;
}
export const initialRivalry = (): RivalryState => ({ week: 0, side: '', stamps: 0, doubleUntil: 0, pending: null });

const isSide = (v: unknown): v is Side => v === 'heaven' || v === 'hell';
export function sanitizeRivalry(v: unknown): RivalryState {
  const r = (v && typeof v === 'object' ? v : {}) as Partial<RivalryState>;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  const p = r.pending as RivalryState['pending'];
  return {
    week: n(r.week),
    side: isSide(r.side) ? r.side : '',
    stamps: n(r.stamps),
    doubleUntil: n(r.doubleUntil),
    pending: p && isSide(p.side) && n(p.week) && n(p.stamps) ? { week: n(p.week), side: p.side, stamps: n(p.stamps) } : null,
  };
}

/** Moves a finished week into `pending` (only if the player took part) and opens the current one. */
export function rollRivalry(s: GameState, wall: number): GameState {
  const week = allianceWeek(wall);
  const r = s.rivalry;
  if (r.week === week) return s;
  const pending = r.side && r.stamps > 0 && r.week ? { week: r.week, side: r.side, stamps: r.stamps } : r.pending;
  return { ...s, rivalry: { week, side: '', stamps: 0, doubleUntil: 0, pending } };
}

export function chooseSide(s: GameState, side: Side, wall: number): GameState {
  const rolled = rollRivalry(s, wall);
  if (rolled.rivalry.side) return rolled;
  return { ...rolled, rivalry: { ...rolled.rivalry, side } };
}

/** One office stamp. Counts nothing until a side is chosen. */
export function stampRivalry(s: GameState, wall: number): GameState {
  const rolled = rollRivalry(s, wall);
  const r = rolled.rivalry;
  if (!r.side) return rolled;
  return { ...rolled, rivalry: { ...r, stamps: r.stamps + (r.doubleUntil > wall ? 2 : 1) } };
}

export const grantRivalryDouble = (s: GameState, wall: number): GameState =>
  ({ ...s, rivalry: { ...s.rivalry, doubleUntil: Math.max(s.rivalry.doubleUntil, wall) + RIVALRY_DOUBLE_MS } });

/** Pays last week once its winner is known: more for the winning side, less for taking part. */
export function claimRivalry(s: GameState, winner: Side | 'tie'): { state: GameState; vouchers: number } {
  const p = s.rivalry.pending;
  if (!p) return { state: s, vouchers: 0 };
  const vouchers = p.stamps < RIVALRY_MIN_STAMPS ? 0 : winner === p.side || winner === 'tie' ? RIVALRY_WIN : RIVALRY_TAKE_PART;
  return { state: { ...s, vouchers: s.vouchers + vouchers, rivalry: { ...s.rivalry, pending: null } }, vouchers };
}

export const rivalryWinner = (heaven: number, hell: number): Side | 'tie' => (heaven === hell ? 'tie' : heaven > hell ? 'heaven' : 'hell');

/* ================================================================= Ad chest and ad allowances */

/** Every rewarded ad fills today's chest; its tiers open at 3, 6 and 10 ads. Also holds per-day ad allowances. */
export const AD_CHEST_TIERS: readonly { ads: number; vouchers: number; treats: number }[] = [
  { ads: 3, vouchers: 10, treats: 3 },
  { ads: 6, vouchers: 20, treats: 5 },
  { ads: 10, vouchers: 40, treats: 10 },
];
export const PET_AD_PER_DAY = 2;
export const RIVALRY_AD_PER_DAY = 2;
export interface AdChestState { day: string; ads: number; opened: number[]; petN: number; rivalryN: number; rushFor: number }
export const initialAdChest = (): AdChestState => ({ day: '', ads: 0, opened: [], petN: 0, rivalryN: 0, rushFor: 0 });

export function sanitizeAdChest(v: unknown): AdChestState {
  const r = (v && typeof v === 'object' ? v : {}) as Partial<AdChestState>;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  const opened = Array.isArray(r.opened) ? [...new Set(r.opened.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < AD_CHEST_TIERS.length))] : [];
  return { day: typeof r.day === 'string' ? r.day : '', ads: n(r.ads), opened, petN: n(r.petN), rivalryN: n(r.rivalryN), rushFor: n(r.rushFor) };
}

/** Today's view: yesterday's counts read as zero. `rushFor` is not daily (it is keyed to one rush break). */
export function adChestToday(s: Pick<GameState, 'adChest'>, wall: number): AdChestState {
  const c = s.adChest;
  return c.day === dayKey(wall) ? c : { ...initialAdChest(), day: dayKey(wall), rushFor: c.rushFor };
}

/** Counts one rewarded ad toward today's chest; `field` also spends one of a placement's daily allowance. */
export function countAd(s: GameState, wall: number, field?: 'petN' | 'rivalryN'): GameState {
  const c = adChestToday(s, wall);
  return { ...s, adChest: { ...c, ads: c.ads + 1, ...(field ? { [field]: c[field] + 1 } : {}) } };
}

/** A tier's payout: doubled while the Union Membership runs. */
export function chestTier(s: Pick<GameState, 'entitlements'>, index: number, wall: number): { ads: number; vouchers: number; treats: number } {
  const t = AD_CHEST_TIERS[index];
  const k = unionActive(s, wall) ? 2 : 1;
  return { ads: t.ads, vouchers: t.vouchers * k, treats: t.treats * k };
}

export const chestClaimable = (s: Pick<GameState, 'adChest'>, wall: number): number[] => {
  const c = adChestToday(s, wall);
  return AD_CHEST_TIERS.map((t, i) => (c.ads >= t.ads && !c.opened.includes(i) ? i : -1)).filter((i) => i >= 0);
};

export function openChest(s: GameState, index: number, wall: number): { state: GameState; tier: ReturnType<typeof chestTier> | null } {
  if (!chestClaimable(s, wall).includes(index)) return { state: s, tier: null };
  const c = adChestToday(s, wall);
  const tier = chestTier(s, index, wall);
  return {
    state: { ...s, vouchers: s.vouchers + tier.vouchers, pets: { ...s.pets, treats: s.pets.treats + tier.treats }, adChest: { ...c, opened: [...c.opened, index] } },
    tier,
  };
}
