import Decimal from 'break_infinity.js';
import { initialRush, sanitizeRush, type RushState } from './rush';
import { migrate, SAVE_VERSION, RESET_EPOCH } from './migrations';
import { clampEquipped } from './gacha';
import { MAX_PERK_LEVEL } from './perks';
import { TIP_IDS, type Content } from './content';
import type { CloudSyncResult } from './cloudSync';
import { REFERRAL_TIERS } from './referral';
import { sanitizeAlliance } from './alliance';
import { emptyCases, sanitizeCases, type CasesState } from './cases';
import { premiumDef } from './premium';
import { initialPostcards, sanitizePostcards, type PostcardsState } from './postcards';
import { initialMissions, sanitizeMissions, type MissionsState } from './missions';
import { initialPets, sanitizePets, type PetsState } from './petcare';
import { initialSeats, sanitizeSeats } from './desks';
import { initialAdChest, initialPaper, initialRivalry, sanitizeAdChest, sanitizePaper, sanitizePromoted, sanitizeRivalry, type AdChestState, type PaperState, type RivalryState } from './extras';
import { initialReputation, sanitizeReputation, type Reputation } from './reviews';

export { SAVE_VERSION, RESET_EPOCH };

export interface Stats {
  clicks: number;
  staffHired: number;
  upgradesBought: number;
  audits: number;
  pulls: number;
  equips: number;
  dailiesClaimed: number;
  adsWatched: number;
  perksBought: number;
  cosmics: number;
  purchases: number;
}

/** Things the player owns for good (or until a subscription lapses), never reset by a run. */
export interface Entitlements {
  removeAds: boolean;
  /** Wall-clock ms-epoch the Union Membership runs to; 0 when not subscribed. */
  unionUntilWall: number;
  starterPackBought: boolean;
  /** Product ids whose first purchase (paid double) has already happened. */
  firstBuyUsed: Record<string, boolean>;
  /** Premium staff owned (paid bundles, see premium.ts). Optional so older saves and literals stay valid. */
  premium?: string[];
  /** The premium staff on duty in the one premium slot; '' when empty. */
  premiumOn?: string;
  /** The pet on duty in the pet slot; '' when empty. */
  petOn?: string;
  /** Travel Agent bought: a 4th Field Mission slot and shorter trips. Optional so older saves stay valid. */
  travelAgent?: boolean;
}

/** Per-day and per-cooldown bookkeeping for the rewarded-ad placements. */
export interface AdState {
  /** Local day key the free single pull was taken on. */
  freePullDate: string;
  /** Local day key the daily-skip reward was taken on. */
  dailySkipDate: string;
  /** Wall-clock ms-epoch before which the Overtime Boost ad is unavailable. */
  boostCooldownUntilWall: number;
}

export interface DailyTaskState { id: string; claimed: boolean }

export interface DailyBaseline {
  clicks: number;
  staffHired: number;
  upgradesBought: number;
  equips: number;
  audits: number;
  perksBought: number;
  pulls: number;
  /** Rewarded ads watched before today, so the "watch an ad" daily measures today's alone. */
  adsWatched: number;
}

export interface DailiesState {
  date: string;
  tasks: DailyTaskState[];
  skipped: string[];
  /** Of `skipped`, the tasks written off with a rewarded ad; they claim for five vouchers. */
  adSkipped: string[];
  streak: number;
  bestStreak: number;
  skipTokens: number;
  lastTokenDate: string;
  baseline: DailyBaseline;
  completedToday: boolean;
  /**
   * The engine holds no rates, so the store stamps the current souls/sec here on every
   * settle; the "reach N souls per second" daily reads it. A Decimal string, not a number.
   */
  soulsPerSecSnapshot: string;
}

export interface Settings {
  notifOptIn: 'unasked' | 'yes' | 'no';
  /** Local day key the notification budget below is counted against. */
  notifDate: string;
  /** Notifications already scheduled today, so a chatty app cannot spam the tray. */
  notifsSent: number;
  /** Kept only so older saves load; the app is light only and ignores it. */
  theme: 'light' | 'dark' | 'system';
  /** Sound effects and the office ambience loop; both travel with the save like the theme. */
  sfx: boolean;
  music: boolean;
  /** Vibration on stamps and taps; on by default. */
  vibrate: boolean;
}

/** First-launch onboarding progress. trainingStep: 0 = stamp, 1 = hire, 2 = recap, 3 = done. */
export interface Onboarding {
  memosSeen: boolean;
  trainingStep: number;
  /** Beginner tips already shown (or skipped); each shows once. */
  tipsSeen: string[];
}

/** Cloud-save bookkeeping the title screen and sync notice read. */
export interface CloudMeta {
  lastSyncWall: number;
  lastResult: CloudSyncResult;
}

/**
 * Progress in the event occurrence named by `key` (see engine/events.ts). A new key means a
 * new occurrence, so everything but the owned cards and Seals paid out resets with it.
 */
export interface EventState {
  key: string;
  /** Spendable event currency. */
  points: Decimal;
  /** Total earned this occurrence; spending never lowers it. The reward track reads this. */
  earned: Decimal;
  staff: Record<string, number>;
  /** Indexes of the reward-track tiers already taken. */
  claimed: number[];
  /** Event Pass bought for this run: every tier also pays its premium reward. */
  pass?: boolean;
  /** Today's event missions; a different `date` than the dailies' means a fresh day. */
  missions?: EventMissionDay;
}

export interface EventMissionDay {
  date: string;
  taps: number;
  hires: number;
  claimed: string[];
}

/** The 7-day check-in calendar: `day` is the next cell to collect (0-6), once per local day. */
export interface LoginState {
  day: number;
  lastDate: string;
}

export type EventPool = 'weekly' | 'special';
export type EventVouchers = Record<EventPool, number>;

function sanitizeEventVouchers(v: unknown): EventVouchers {
  const r = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  return { weekly: n(r.weekly), special: n(r.special) };
}

/** A finished event occurrence whose ranking prize has not been paid yet. */
export interface RankPending {
  key: string;
  /** The occurrence's display name, kept because a weekly theme cannot be looked up later cheaply. */
  name: string;
  special: boolean;
}

/**
 * Invite-and-share bookkeeping. Kept across a reset epoch like purchases: a reward the
 * player already took must not be earnable twice.
 */
export interface ReferralState {
  /** The one-time share reward has been paid. */
  shareRewarded: boolean;
  /** Tiers (by friend count) already claimed. */
  claimedTiers: number[];
  /** This install has looked at its Play install referrer, so it is not asked again. */
  joinChecked: boolean;
  /** This install joined through a friend's link and filed a referral record. */
  joined: boolean;
  /** The friend's record has been flipped to qualified after the first Annual Audit. */
  qualified: boolean;
}

export interface GameState {
  saveVersion: number;
  /** See `RESET_EPOCH`: a save below the current epoch is loaded as a fresh game. */
  resetEpoch: number;
  kc: Decimal;
  soulsRun: Decimal;
  soulsLifetime: Decimal;
  seals: number;
  vouchers: number;
  /** Event-gacha currency, kept between events: weekly themes and holiday specials each have their own. */
  eventVouchers: EventVouchers;
  /** Carried remainder of a fractional voucher grant, 0 <= f < 1. Keeps the faucet honest. */
  voucherFraction: number;
  perks: string[];
  /** Perk levels above 1 (sparse: an owned perk with no entry is level 1). Cleared with `perks`. */
  perkLevels: Record<string, number>;
  /** Seals sunk into perk levels since the last Cosmic Restructuring; they still count toward its threshold. */
  sealsInvested: number;
  staff: Record<string, number>;
  upgrades: Record<string, number>;
  deptsUnlocked: string[];
  activeDept: string;
  fiscalYear: number;
  /** Wall-clock ms the current fiscal year opened; its Audit waits MIN_FISCAL_YEAR_MS from here. */
  runStartWall: number;
  /** Wall-clock ms-epoch deadline for the Overtime Boost; 0 when no boost is running. */
  boostUntilWall: number;
  lastSeenWallClock: number;
  uptimeAtSave: number;
  stats: Stats;
  /** Owned personnel cards, keyed by card id, valued at star rank 1-5. */
  cards: Record<string, number>;
  /** Duplicate shards banked toward each card's next star; resets to 0 on star-up, unused at ★5. */
  cardShards: Record<string, number>;
  /** Spare copies banked from a non-executive duplicate pulled at ★5; spent 3 at a time on an Exchange. */
  cardSpares: Record<string, number>;
  equipped: string[];
  pity: { senior: number; executive: number };
  rngSeed: number;
  dailies: DailiesState;
  achievements: string[];
  storySeen: string[];
  settings: Settings;
  /** Stamp Rush rounds used and the wall-clock cooldown, so a restart cannot skip it. */
  rush: RushState;
  firstSeenWallClock: number;
  entitlements: Entitlements;
  adState: AdState;
  cosmicPoints: number;
  cosmicClauses: string[];
  branchesUnlocked: string[];
  /** The process that last wrote this save; see engine/integrity.ts. */
  processId: string;
  onboarding: Onboarding;
  cloud: CloudMeta;
  /** Wall-clock ms-epoch of the last save() call; 0 until the store stamps it. */
  savedAtWall: number;
  /** The event occurrence in progress, or null between events. */
  event: EventState | null;
  /** Ended occurrences (with a score) whose ranking prize is still to collect. */
  rankPending: RankPending[];
  referral: ReferralState;
  login: LoginState;
  /** Beginner Week: the days (1-7) already claimed. */
  beginner: { claimed: number[] };
  /** Big moments already celebrated: highest souls tier and department ids. */
  milestones: { soulsTier: number; depts: string[] };
  /** Store-rating prompts asked so far and when the last one was, so asks stay rare. */
  review: { asks: number; lastWall: number };
  /** Store offers already shown as a pop-up (each once), and the day of the last one (max one a day). */
  /** `fy`: when the player first reached each milestone Fiscal Year (3, 5, 10), for its 48-hour offer. */
  offers: { seen: string[]; lastDate: string; fy?: Record<string, number> };
  /** Office Alliance tiers already paid (indexes into ALLIANCE_TIERS) for `week`; see engine/alliance.ts. */
  alliance: { week: number; claimed: number[] };
  /** Case of the Day: last ruling day, last opened day and the last 30 rulings; see engine/cases.ts. */
  cases: CasesState;
  /** Postcards from Reborn Souls: album, mailbox and the next-delivery deadline; see engine/postcards.ts. */
  postcards: PostcardsState;
  /** Field Missions: teams out and trips finished; see engine/missions.ts. */
  missions: MissionsState;
  /** Pet Care: treats and each pet's XP and timers; see engine/petcare.ts. */
  pets: PetsState;
  /** Desk Planner: the card at each of the 8 desks, '' when empty; see engine/desks.ts. */
  seats: string[];
  /** Card Promotions: ids of ★5 cards promoted (bonus x1.5); see engine/extras.ts. */
  promoted: string[];
  /** The Daily Departed: today's picks, the ad pick and the output boost deadline. */
  paper: PaperState;
  /** Heaven vs Hell Week: side, stamps and last week's unpaid entry. */
  rivalry: RivalryState;
  /** Today's ad chest and per-day ad allowances. */
  adChest: AdChestState;
  /** Afterlife Reviews: smoothed 1-5 reputation and the recent feed; see engine/reviews.ts. */
  reputation: Reputation;
}

export interface Now { wall: number; mono: number }

/**
 * Departments that cost nothing to open are unlocked from the first day on the job. A branch
 * department never counts, whatever its threshold: it exists only once a Cosmic Clause has
 * opened its branch.
 */
export function startingDepartments(content: Content): string[] {
  return content.departments.filter((d) => d.unlockSouls === 0 && !d.branch).map((d) => d.id);
}

export function createInitialState(now: Now, content: Content): GameState {
  const deptsUnlocked = startingDepartments(content);
  return {
    saveVersion: SAVE_VERSION,
    resetEpoch: RESET_EPOCH,
    kc: new Decimal(0),
    soulsRun: new Decimal(0),
    soulsLifetime: new Decimal(0),
    seals: 0,
    vouchers: 0,
    eventVouchers: { weekly: 0, special: 0 },
    voucherFraction: 0,
    perks: [],
    perkLevels: {},
    sealsInvested: 0,
    staff: {},
    upgrades: {},
    deptsUnlocked,
    activeDept: deptsUnlocked[0],
    fiscalYear: 1,
    runStartWall: now.wall,
    boostUntilWall: 0,
    lastSeenWallClock: now.wall,
    uptimeAtSave: now.mono,
    stats: { clicks: 0, staffHired: 0, upgradesBought: 0, audits: 0, pulls: 0, equips: 0, dailiesClaimed: 0, adsWatched: 0, perksBought: 0, cosmics: 0, purchases: 0 },
    cards: {},
    cardShards: {},
    cardSpares: {},
    equipped: [],
    pity: { senior: 0, executive: 0 },
    rngSeed: (now.wall % 2147483647) || 1,
    dailies: {
      date: '',
      tasks: [],
      skipped: [],
      adSkipped: [],
      streak: 0,
      bestStreak: 0,
      skipTokens: 0,
      lastTokenDate: '',
      baseline: { clicks: 0, staffHired: 0, upgradesBought: 0, equips: 0, audits: 0, perksBought: 0, pulls: 0, adsWatched: 0 },
      completedToday: false,
      soulsPerSecSnapshot: '0',
    },
    achievements: [],
    storySeen: [],
    settings: { notifOptIn: 'unasked', notifDate: '', notifsSent: 0, theme: 'light', sfx: true, music: true, vibrate: true },
    rush: initialRush(),
    firstSeenWallClock: now.wall,
    entitlements: { removeAds: false, unionUntilWall: 0, starterPackBought: false, firstBuyUsed: {} },
    adState: { freePullDate: '', dailySkipDate: '', boostCooldownUntilWall: 0 },
    cosmicPoints: 0,
    cosmicClauses: [],
    branchesUnlocked: [],
    processId: '',
    onboarding: { memosSeen: false, trainingStep: 0, tipsSeen: [] },
    cloud: { lastSyncWall: 0, lastResult: 'none' },
    savedAtWall: 0,
    event: null,
    rankPending: [],
    login: { day: 0, lastDate: '' },
    beginner: { claimed: [] },
    milestones: { soulsTier: 0, depts: [] },
    review: { asks: 0, lastWall: 0 },
    offers: { seen: [], lastDate: '' },
    alliance: { week: 0, claimed: [] },
    cases: emptyCases(),
    postcards: initialPostcards(),
    missions: initialMissions(),
    pets: initialPets(),
    seats: initialSeats(),
    promoted: [],
    paper: initialPaper(),
    rivalry: initialRivalry(),
    adChest: initialAdChest(),
    reputation: initialReputation(),
    referral: { shareRewarded: false, claimedTiers: [], joinChecked: false, joined: false, qualified: false },
  };
}

const DECIMAL_FIELDS = ['kc', 'soulsRun', 'soulsLifetime'] as const;

export function serialize(state: GameState): string {
  const raw: Record<string, unknown> = { ...state };
  for (const f of DECIMAL_FIELDS) raw[f] = state[f].toString();
  // Nested, so it is not in DECIMAL_FIELDS.
  raw.event = state.event ? { ...state.event, points: state.event.points.toString(), earned: state.event.earned.toString() } : null;
  return JSON.stringify(raw);
}

/** Numbers written by an older build (or a hand-edited save) may arrive as numeric strings. */
function num(v: unknown, fallback: number): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

/** A garbled Decimal must never take the whole save down with it. */
function dec(v: unknown): Decimal {
  try {
    const d = new Decimal(String(v ?? '0'));
    return Number.isFinite(d.mantissa) && Number.isFinite(d.exponent) ? d : new Decimal(0);
  } catch {
    return new Decimal(0);
  }
}

/** Owned-count maps: coerce to numbers, drop anything non-finite or negative. */
/** Only owned perks keep a level, clamped to 2..MAX_PERK_LEVEL (level 1 is the absent default). */
function perkLevelMap(v: unknown, owned: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(counts(v))) {
    const lvl = Math.min(MAX_PERK_LEVEL, Math.floor(n));
    if (owned.includes(id) && lvl >= 2) out[id] = lvl;
  }
  return out;
}

function counts(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [key, raw] of Object.entries(v as Record<string, unknown>)) {
    const n = num(raw, -1);
    if (n >= 0) out[key] = n;
  }
  return out;
}

/** Flag maps (e.g. first-buy-used): keep only entries that are actually true. */
function boolFlags(v: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [key, raw] of Object.entries(v as Record<string, unknown>)) {
    if (raw === true) out[key] = true;
  }
  return out;
}

/** Owned personnel cards: counts, filtered to cards this build ships, clamped to the 1-5 star range. */
function cardCounts(v: unknown, knownCardIds: Set<string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(counts(v))) {
    if (!knownCardIds.has(id)) continue;
    const stars = Math.min(5, Math.max(0, Math.round(n)));
    if (stars >= 1) out[id] = stars;
  }
  return out;
}

/** Duplicate shards per card: counts, filtered to cards this build ships, like `cardCounts`.
 * Also used for `cardSpares`, which sanitises identically. */
function cardShardCounts(v: unknown, knownCardIds: Set<string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(counts(v))) {
    if (knownCardIds.has(id)) out[id] = Math.round(n);
  }
  return out;
}

/** Equip slots: known, owned card ids only, de-duplicated, capped at 8 slots. */
function equippedCards(v: unknown, ownedCardIds: Record<string, number>): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const id of v as unknown[]) {
    if (typeof id !== 'string' || !ownedCardIds[id] || out.includes(id)) continue;
    out.push(id);
    if (out.length >= 8) break;
  }
  return out;
}

/** Pity counters: non-negative integers, else the given default. */
function nonNegInt(v: unknown, fallback: number): number {
  const n = num(v, fallback);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

/** Known-id string arrays: skipped dailies, unlocked achievements, seen story beats. */
function knownIds(v: unknown, known: Set<string>): string[] {
  if (!Array.isArray(v)) return [];
  return (v as unknown[]).filter((id): id is string => typeof id === 'string' && known.has(id));
}

/** Booleans written by a hand-edited save can arrive as 'true' or 1; only a real boolean counts. */
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Timestamps and counters that can never sensibly be negative. */
function nonNeg(v: unknown): number {
  const n = num(v, 0);
  return n >= 0 ? n : 0;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

/**
 * Cosmic Clause and branch ids: de-duplicated and filtered to what this build ships, so a
 * save from a newer build (or a hand-edited one) cannot hand the player a Clause whose effect
 * no longer exists or a branch no department declares.
 */
function stringIds(v: unknown, known: Set<string>): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const id of v as unknown[]) {
    if (typeof id === 'string' && known.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

function sanitizeEntitlements(v: unknown): Entitlements {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  return {
    removeAds: bool(raw.removeAds, false),
    unionUntilWall: nonNeg(raw.unionUntilWall),
    starterPackBought: bool(raw.starterPackBought, false),
    firstBuyUsed: boolFlags(raw.firstBuyUsed),
    ...sanitizePremium(raw),
    ...(raw.travelAgent === true ? { travelAgent: true } : {}),
  };
}

/** Premium fields only appear once something premium is owned, so plain saves stay byte-identical. */
function sanitizePremium(raw: Record<string, unknown>): Pick<Entitlements, 'premium' | 'premiumOn' | 'petOn'> {
  const premium = Array.isArray(raw.premium) ? [...new Set(raw.premium.filter((id): id is string => typeof id === 'string' && !!premiumDef(id)))] : [];
  if (!premium.length) return {};
  const pick = (v: unknown, slot: 'premium' | 'pet') => (typeof v === 'string' && premium.includes(v) && premiumDef(v)?.slot === slot ? v : '');
  const out: Pick<Entitlements, 'premium' | 'premiumOn' | 'petOn'> = { premium, premiumOn: pick(raw.premiumOn, 'premium') };
  if (premium.some((id) => premiumDef(id)?.slot === 'pet')) out.petOn = pick(raw.petOn, 'pet');
  return out;
}

function sanitizeAdState(v: unknown): AdState {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  return {
    freePullDate: str(raw.freePullDate),
    dailySkipDate: str(raw.dailySkipDate),
    boostCooldownUntilWall: nonNeg(raw.boostCooldownUntilWall),
  };
}

function sanitizeDailies(v: unknown, knownDailyIds: Set<string>, fallback: DailiesState): DailiesState {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const rawBaseline =
    raw.baseline && typeof raw.baseline === 'object' && !Array.isArray(raw.baseline)
      ? (raw.baseline as Record<string, unknown>)
      : {};
  const tasks = Array.isArray(raw.tasks)
    ? (raw.tasks as unknown[])
        .filter(
          (t): t is { id: string; claimed: boolean } =>
            !!t &&
            typeof t === 'object' &&
            typeof (t as Record<string, unknown>).id === 'string' &&
            knownDailyIds.has((t as Record<string, unknown>).id as string) &&
            typeof (t as Record<string, unknown>).claimed === 'boolean',
        )
        .map((t) => ({ id: t.id, claimed: t.claimed }))
    : [];
  return {
    date: typeof raw.date === 'string' ? raw.date : fallback.date,
    tasks,
    skipped: knownIds(raw.skipped, knownDailyIds),
    adSkipped: knownIds(raw.adSkipped, knownDailyIds),
    streak: num(raw.streak, fallback.streak),
    bestStreak: num(raw.bestStreak, fallback.bestStreak),
    skipTokens: num(raw.skipTokens, fallback.skipTokens),
    lastTokenDate: typeof raw.lastTokenDate === 'string' ? raw.lastTokenDate : fallback.lastTokenDate,
    baseline: {
      clicks: num(rawBaseline.clicks, fallback.baseline.clicks),
      staffHired: num(rawBaseline.staffHired, fallback.baseline.staffHired),
      upgradesBought: num(rawBaseline.upgradesBought, fallback.baseline.upgradesBought),
      equips: num(rawBaseline.equips, fallback.baseline.equips),
      audits: num(rawBaseline.audits, fallback.baseline.audits),
      perksBought: num(rawBaseline.perksBought, fallback.baseline.perksBought),
      pulls: num(rawBaseline.pulls, fallback.baseline.pulls),
      adsWatched: num(rawBaseline.adsWatched, fallback.baseline.adsWatched),
    },
    completedToday: typeof raw.completedToday === 'boolean' ? raw.completedToday : fallback.completedToday,
    soulsPerSecSnapshot: typeof raw.soulsPerSecSnapshot === 'string' ? raw.soulsPerSecSnapshot : fallback.soulsPerSecSnapshot,
  };
}

const NOTIF_OPT_INS: Settings['notifOptIn'][] = ['unasked', 'yes', 'no'];
const THEMES: Settings['theme'][] = ['light', 'dark', 'system'];

function sanitizeSettings(v: unknown): Settings {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const notifOptIn = NOTIF_OPT_INS.includes(raw.notifOptIn as Settings['notifOptIn'])
    ? (raw.notifOptIn as Settings['notifOptIn'])
    : 'unasked';
  const theme = THEMES.includes(raw.theme as Settings['theme']) ? (raw.theme as Settings['theme']) : 'light';
  // Missing means a save written before sound existed, and sound is on by default.
  const flag = (v: unknown) => (v === undefined ? true : Boolean(v));
  return {
    notifOptIn,
    notifDate: typeof raw.notifDate === 'string' ? raw.notifDate : '',
    notifsSent: Math.max(0, Math.floor(num(raw.notifsSent, 0))),
    theme,
    sfx: flag(raw.sfx),
    music: flag(raw.music),
    vibrate: flag(raw.vibrate),
  };
}

/** Carried voucher remainder: anything outside [0, 1) is noise from a hand-edited save. */
function fraction(v: unknown): number {
  const n = num(v, 0);
  return n >= 0 && n < 1 ? n : 0;
}

const CLOUD_SYNC_RESULTS: CloudSyncResult[] = ['none', 'uploaded', 'downloaded', 'kept-local', 'unavailable', 'error'];

/** trainingStep: 0 = stamp, 1 = hire, 2 = recap, 3 = done; clamp anything else into range. */
function sanitizeOnboarding(v: unknown): Onboarding {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const step = Math.round(num(raw.trainingStep, 0));
  return {
    memosSeen: bool(raw.memosSeen, false),
    trainingStep: Math.min(3, Math.max(0, Number.isFinite(step) ? step : 0)),
    tipsSeen: stringIds(raw.tipsSeen, new Set<string>(TIP_IDS)),
  };
}

function sanitizeCloud(v: unknown): CloudMeta {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const lastResult = CLOUD_SYNC_RESULTS.includes(raw.lastResult as CloudSyncResult)
    ? (raw.lastResult as CloudSyncResult)
    : 'none';
  return { lastSyncWall: nonNeg(raw.lastSyncWall), lastResult };
}

function sanitizeRankPending(v: unknown): RankPending[] {
  if (!Array.isArray(v)) return [];
  const out: RankPending[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    if (typeof r.key !== 'string' || !r.key || out.some((p) => p.key === r.key)) continue;
    out.push({ key: r.key, name: typeof r.name === 'string' ? r.name : '', special: r.special === true });
  }
  return out.slice(-8); // ponytail: a player away for months collects the last 8, not a backlog
}

/** A garbled event block is dropped: syncEvent opens the running event fresh. */
function sanitizeEvent(v: unknown): EventState | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const raw = v as Record<string, unknown>;
  if (typeof raw.key !== 'string' || raw.key === '') return null;
  const earned = dec(raw.earned);
  const claimed = Array.isArray(raw.claimed)
    ? [...new Set((raw.claimed as unknown[]).filter((i): i is number => Number.isInteger(i) && (i as number) >= 0))]
    : [];
  const m = raw.missions && typeof raw.missions === 'object' && !Array.isArray(raw.missions) ? (raw.missions as Record<string, unknown>) : null;
  const missions = m && typeof m.date === 'string'
    ? { date: m.date, taps: Math.max(0, num(m.taps, 0)), hires: Math.max(0, num(m.hires, 0)), claimed: Array.isArray(m.claimed) ? (m.claimed as unknown[]).filter((x): x is string => typeof x === 'string') : [] }
    : undefined;
  return { key: raw.key, points: Decimal.min(dec(raw.points), earned), earned, staff: counts(raw.staff), claimed, pass: raw.pass === true, ...(missions ? { missions } : {}) };
}

function sanitizeLogin(v: unknown): LoginState {
  const r = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const day = num(r.day, 0);
  return { day: Number.isInteger(day) && day >= 0 && day < 7 ? day : 0, lastDate: typeof r.lastDate === 'string' ? r.lastDate : '' };
}

function sanitizeReferral(v: unknown): ReferralState {
  const raw = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const tiers = new Set(REFERRAL_TIERS.map((t) => t.friends));
  return {
    shareRewarded: bool(raw.shareRewarded, false),
    claimedTiers: Array.isArray(raw.claimedTiers)
      ? [...new Set((raw.claimedTiers as unknown[]).filter((n): n is number => typeof n === 'number' && tiers.has(n)))]
      : [],
    joinChecked: bool(raw.joinChecked, false),
    joined: bool(raw.joined, false),
    qualified: bool(raw.qualified, false),
  };
}

/**
 * Reads `resetEpoch` straight off a raw save payload, without running it through `migrate` or
 * `deserialize` -- so the cloud-sync guard can tell a stale snapshot apart from one that has
 * already been reset (and would otherwise look like an ordinary fresh save once loaded). A
 * payload that will not even parse counts as epoch 0: as stale as it gets.
 */
export function readResetEpoch(json: string): number {
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    return num(raw.resetEpoch, 0);
  } catch {
    return 0;
  }
}

/**
 * A one-time wipe: everything about the run resets to a brand-new game, except what the
 * player cannot be asked to earn twice -- purchases and entitlements -- and the settings that
 * are a device preference, not progress. Achievements already unlocked on Play Games stay
 * unlocked there; only this save's own copy of the run is touched.
 */
function applyResetEpoch(raw: Record<string, unknown>, content: Content): GameState {
  const fresh = createInitialState({ wall: Date.now(), mono: 0 }, content);
  return {
    ...fresh,
    entitlements: sanitizeEntitlements(raw.entitlements),
    settings: sanitizeSettings(raw.settings),
    adState: sanitizeAdState(raw.adState),
    referral: sanitizeReferral(raw.referral),
  };
}

function sanitizeMilestones(v: unknown): GameState['milestones'] {
  const r = (v ?? {}) as { soulsTier?: unknown; depts?: unknown };
  const tier = typeof r.soulsTier === 'number' && Number.isFinite(r.soulsTier) ? Math.min(Math.max(0, Math.floor(r.soulsTier)), 400) : 0;
  const depts = Array.isArray(r.depts) ? [...new Set((r.depts as unknown[]).filter((d): d is string => typeof d === 'string'))] : [];
  return { soulsTier: tier, depts };
}

function sanitizeOffers(v: unknown): GameState['offers'] {
  const r = (v ?? {}) as { seen?: unknown; lastDate?: unknown; fy?: unknown };
  const seen = Array.isArray(r.seen) ? [...new Set((r.seen as unknown[]).filter((s): s is string => typeof s === 'string'))].slice(-100) : [];
  const out: GameState['offers'] = { seen, lastDate: typeof r.lastDate === 'string' ? r.lastDate : '' };
  const fy: Record<string, number> = {};
  for (const k of ['3', '5', '10']) {
    const n = (r.fy as Record<string, unknown> | undefined)?.[k];
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) fy[k] = n;
  }
  return Object.keys(fy).length ? { ...out, fy } : out;
}

export function deserialize(json: string, content: Content): GameState {
  const raw = migrate(JSON.parse(json) as Record<string, unknown>);
  if (num(raw.resetEpoch, 0) < RESET_EPOCH) return applyResetEpoch(raw, content);
  const base = createInitialState({ wall: 0, mono: 0 }, content);
  const rawStats = (raw.stats ?? {}) as Record<string, unknown>;
  const branchesUnlocked = stringIds(
    raw.branchesUnlocked,
    new Set(content.departments.map((d) => d.branch).filter((b): b is string => !!b)),
  );
  // A save may name a department this build does not ship (a removed one, or one from a
  // newer build rolled back). Drop those rather than booting into a department that
  // findDepartment() will throw on. A branch department goes the same way unless its branch
  // is open, so a hand-edited save cannot walk into Valhalla without the Clause.
  const open = new Set(
    content.departments.filter((d) => !d.branch || branchesUnlocked.includes(d.branch)).map((d) => d.id),
  );
  const kept = Array.isArray(raw.deptsUnlocked)
    ? (raw.deptsUnlocked as unknown[]).filter((id): id is string => typeof id === 'string' && open.has(id))
    : [];
  const deptsUnlocked = kept.length ? kept : base.deptsUnlocked;
  const lastSeenWallClock = num(raw.lastSeenWallClock, 0);
  const knownCardIds = new Set(content.cards.map((c) => c.id));
  const knownDailyIds = new Set(content.dailies.map((d) => d.id));
  const knownAchievementIds = new Set(content.achievements.map((a) => a.id));
  const knownStoryIds = new Set(content.story.map((s) => s.id));
  const perks = stringIds(raw.perks, new Set(content.perks.map((p) => p.id)));
  const cards = cardCounts(raw.cards, knownCardIds);
  const rawPity = raw.pity && typeof raw.pity === 'object' && !Array.isArray(raw.pity) ? (raw.pity as Record<string, unknown>) : {};
  // A save written before a slot-granting perk was refunded (or by a build with more slots)
  // can carry more equipped cards than this state can hold; clampEquipped trims the tail.
  return clampEquipped({
    ...base,
    saveVersion: SAVE_VERSION,
    kc: dec(raw.kc),
    soulsRun: dec(raw.soulsRun),
    soulsLifetime: dec(raw.soulsLifetime),
    seals: num(raw.seals, 0),
    vouchers: num(raw.vouchers, 0),
    eventVouchers: sanitizeEventVouchers(raw.eventVouchers),
    voucherFraction: fraction(raw.voucherFraction),
    // Filtered against the shipped perk ids like every other collection: a perk this build
    // does not know would otherwise sit in the tree forever, unrefundable and unpriced, and
    // a duplicated id would apply its effect twice.
    perks,
    perkLevels: perkLevelMap(raw.perkLevels, perks),
    sealsInvested: nonNeg(raw.sealsInvested),
    staff: counts(raw.staff),
    upgrades: counts(raw.upgrades),
    deptsUnlocked,
    activeDept: deptsUnlocked.includes(raw.activeDept as string) ? (raw.activeDept as string) : deptsUnlocked[0],
    fiscalYear: num(raw.fiscalYear, 1),
    // Saves from before the minimum fiscal year: 0 lets their current run audit right away.
    runStartWall: num(raw.runStartWall, 0),
    boostUntilWall: num(raw.boostUntilWall, 0),
    lastSeenWallClock,
    uptimeAtSave: num(raw.uptimeAtSave, 0),
    stats: {
      clicks: num(rawStats.clicks, 0),
      staffHired: num(rawStats.staffHired, 0),
      upgradesBought: num(rawStats.upgradesBought, 0),
      audits: num(rawStats.audits, 0),
      pulls: num(rawStats.pulls, 0),
      equips: num(rawStats.equips, 0),
      dailiesClaimed: num(rawStats.dailiesClaimed, 0),
      adsWatched: num(rawStats.adsWatched, 0),
      perksBought: num(rawStats.perksBought, 0),
      cosmics: nonNeg(rawStats.cosmics),
      purchases: nonNeg(rawStats.purchases),
    },
    cards,
    cardShards: cardShardCounts(raw.cardShards, knownCardIds),
    cardSpares: cardShardCounts(raw.cardSpares, knownCardIds),
    equipped: equippedCards(raw.equipped, cards),
    pity: { senior: nonNegInt(rawPity.senior, 0), executive: nonNegInt(rawPity.executive, 0) },
    rngSeed: (() => {
      // Derived from this save's own last-seen timestamp, so two players falling back never
      // share a pull sequence.
      const fallbackSeed = (Math.floor(Math.abs(lastSeenWallClock)) % 2147483647) || 1;
      const n = num(raw.rngSeed, fallbackSeed);
      return Number.isInteger(n) && n > 0 ? n : fallbackSeed;
    })(),
    dailies: sanitizeDailies(raw.dailies, knownDailyIds, base.dailies),
    achievements: knownIds(raw.achievements, knownAchievementIds),
    storySeen: knownIds(raw.storySeen, knownStoryIds),
    settings: sanitizeSettings(raw.settings),
    rush: sanitizeRush(raw.rush),
    firstSeenWallClock: num(raw.firstSeenWallClock, lastSeenWallClock),
    entitlements: sanitizeEntitlements(raw.entitlements),
    adState: sanitizeAdState(raw.adState),
    cosmicPoints: nonNeg(raw.cosmicPoints),
    cosmicClauses: stringIds(raw.cosmicClauses, new Set(content.clauses.map((c) => c.id))),
    branchesUnlocked,
    processId: str(raw.processId),
    onboarding: sanitizeOnboarding(raw.onboarding),
    cloud: sanitizeCloud(raw.cloud),
    savedAtWall: nonNeg(raw.savedAtWall),
    event: sanitizeEvent(raw.event),
    rankPending: sanitizeRankPending(raw.rankPending),
    login: sanitizeLogin(raw.login),
    beginner: { claimed: Array.isArray((raw.beginner as { claimed?: unknown } | undefined)?.claimed) ? [...new Set(((raw.beginner as { claimed: unknown[] }).claimed).filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7))] : [] },
    milestones: sanitizeMilestones(raw.milestones),
    offers: sanitizeOffers(raw.offers),
    alliance: sanitizeAlliance(raw.alliance),
    cases: sanitizeCases(raw.cases),
    postcards: sanitizePostcards(raw.postcards),
    missions: sanitizeMissions(raw.missions, (raw.entitlements as { travelAgent?: unknown } | undefined)?.travelAgent === true),
    pets: sanitizePets(raw.pets),
    seats: sanitizeSeats(raw.seats),
    promoted: sanitizePromoted(raw.promoted, knownCardIds),
    paper: sanitizePaper(raw.paper),
    rivalry: sanitizeRivalry(raw.rivalry),
    adChest: sanitizeAdChest(raw.adChest),
    reputation: sanitizeReputation(raw.reputation),
    review: (() => {
      const r = raw.review && typeof raw.review === 'object' && !Array.isArray(raw.review) ? (raw.review as Record<string, unknown>) : {};
      return { asks: Math.max(0, Math.floor(num(r.asks, 0))), lastWall: Math.max(0, num(r.lastWall, 0)) };
    })(),
    referral: sanitizeReferral(raw.referral),
  }, content);
}
