import Decimal from 'break_infinity.js';
import { createWithEqualityFn } from 'zustand/traditional';
import type { Content, DepartmentDef, AchievementDef, StoryDef } from '../engine/content';
import { findDepartment } from '../engine/content';
import { createInitialState, deserialize, serialize, RESET_EPOCH, type GameState, type Settings } from '../engine/state';
import { staffBulkCost, canAfford, computeRates, BOOST_AD_DURATION_MS, BOOST_AD_COOLDOWN_MS, type Rates } from '../engine/economy';
import { tickWithRates, click, buyStaff, buyUpgrade, addSouls, unlockDepartments, buyPerk as buyPerkAction, type BuyMode } from '../engine/actions';
import { canFileAudit, fileAudit, expediteAudit as expediteAuditEngine } from '../engine/prestige';
import { applyOffline, offlineCapSeconds, MIN_OFFLINE_SECONDS } from '../engine/offline';
import { assessGap, type GapAssessment } from '../engine/integrity';
import { realClock, type Clock } from '../engine/time';
import { pickStorage, SAVE_KEY, type Storage } from '../platform/storage';
import { pickNotifications, planReminders, NOTIF_DAILY, NOTIF_EVENT, NOTIF_AWAY3, NOTIF_AWAY7, NOTIF_MISSION, NOTIF_PET, NOTIF_INTRAY, NOTIF_POSTCARD, type Notifications } from '../platform/notifications';
import { rollover, claimDaily as claimDailyEngine, skipDaily as skipDailyEngine, skipDailyFree, upgradeLevelsLeft, isDone, progressOf, pickTasks, nextLocalMidnight, dayKey } from '../engine/dailies';
import { checkAchievements } from '../engine/achievements';
import { rushAvailable, startRound, rushPayout, RUSH_ROUNDS } from '../engine/rush';
import { checkStory } from '../engine/story';
import { activeEvent as activeEventEngine, syncEvent, stampEvent, buyEventStaff as buyEventStaffEngine, claimEventTierPrize, claimEventMission as claimEventMissionEngine, eventPool, eventUnlocked, upcomingEvents, type EventMissionId, type EventOccurrence, type EventPrize } from '../engine/events';
import { claimLogin as claimLoginEngine } from '../engine/login';
import { welcomeBack, COMEBACK_VOUCHERS, claimBeginner as claimBeginnerEngine, beginnerActive, beginnerDay, BEGINNER_DAYS } from '../engine/retention';
import { pull as pullEngine, pullEvent as pullEventEngine, exchangeCard as exchangeCardEngine, PITY_EXECUTIVE, equipCard, unequipCard, type PullResult, type ExchangeResult } from '../engine/gacha';
import { canCosmic, fileCosmic, buyClause as buyClauseEngine } from '../engine/cosmic';
import { upgradePerk as upgradePerkEngine } from '../engine/perks';
import { applyPurchase, starterPackEligible, unionActive } from '../engine/entitlements';
import { grantPremium, equipPremium, ownsPremium, petBundle, premiumIdsForProduct, type PremiumSlot } from '../engine/premium';
import { pickAds, type AdPlacement, type AdResult, type Ads } from '../platform/ads';
import { pickBilling, type Billing, type Product, type ProductId, type PurchaseResult, type Restored } from '../platform/billing';
import { pickGameServices, type GameServices } from '../platform/gameServices';
import { pickCloudSave, type CloudLoad, type CloudSave, type SignInResult } from '../platform/cloudSave';
import { pickWinner, summarize, type CloudSyncResult, type SaveSummary } from '../engine/cloudSync';
import { formatNumber } from '../engine/format';
import { eventLeaderboardId, lifetimeSoulsLeaderboardId, playAchievementIds } from '../platform/gameIds';
import { decodeSave, encodeSave } from '../platform/saveCode';
import { pickAudio, type Audio, type SfxName } from '../platform/audio';
import { requestReview, shouldAskForReview, reviewAllowed } from '../platform/review';
import { useTestAds } from '../platform/adUnits';
import { track, trackSession, noteAway } from '../platform/analytics';
import { collectMission as collectMissionEngine, recallMission as recallMissionEngine, startMission as startMissionEngine, type MissionReward } from '../engine/missions';
import { CARE_KINDS, CARE_MS, adoptPet as adoptPetEngine, careWait, givePetCare, petCare, petLevel, type CareKind } from '../engine/petcare';
import { petOnDuty } from '../engine/premium';
import { initialSeats, seatCard as seatCardEngine } from '../engine/desks';
import { mailPostcards, mailPostcardAfterAudit, openPostcard as openPostcardEngine, postcardSouls } from '../engine/postcards';
import { grantVouchersExact } from '../engine/vouchers';
import { pickReferral, referralLink, type Referral } from '../platform/referral';
import { t } from '../i18n';
import { pickSharer, INVITE_PITCH, type Sharer } from '../platform/share';
import { claimTier, grantShareReward } from '../engine/referral';
import { prizeFor, payRankPrize, type RankPrize } from '../engine/eventRank';
import { pickEventRanking, type EventRanking, type Standing } from '../platform/eventRanking';
import { pickLifetimeBoard, type LifetimeBoard, type BoardView } from '../platform/lifetimeBoard';
import { pickAlliance, type AllianceService, type AllianceView, type JoinOutcome } from '../platform/alliance';
import { allianceWeek, claimAllianceTier as claimAllianceTierEngine, normalizeAllianceCode } from '../engine/alliance';
import { pickCases, type CaseService } from '../platform/cases';
import { caseDay, canRule as canRuleCase, markCaseSeen, ruleCase as ruleCaseEngine, majorityOf, type CaseTally, type Verdict } from '../engine/cases';
import { nextSpawnDelay, canSpawn, makeIncident, incidentReward, incidentFactor, IGNORE_GRACE_MS, type Incident } from '../engine/incidents';
import { content as defaultContent, reviewTemplates } from '../data';
import { nextReviewDelay, reputationTarget, stepScore, reputationMult, pickReview, addReview, respondTo, tierOf, REPLY_COUNT } from '../engine/reviews';
import { openEverything } from '../engine/testUnlocks';
import { setHapticsEnabled } from '../platform/haptics';
import { adChestToday, chooseSide as chooseSideEngine, claimRivalry as claimRivalryEngine, countAd, grantPaperAd, grantRivalryDouble, openChest as openChestEngine, paperAdUsed, paperAllowed, pickPaper as pickPaperEngine, promoteCard, rollRivalry, stampRivalry, PET_AD_PER_DAY, RIVALRY_AD_PER_DAY, type PaperKind, type PaperReward, type Side } from '../engine/extras';
import { pickRivalry } from '../platform/rivalry';
import { milestoneOpen, stampMilestone } from '../engine/offers';

/** localStorage key (and `?event=` URL param) that runs an event now; see `readForceEvent`. */
export const FORCE_EVENT_KEY = 'afterlife.forceEvent';

/**
 * The event a dev or test-ads build was asked to run now, read once at store creation: the
 * `?event=` URL param wins over localStorage. A store build ignores both, so a player cannot
 * open an event early by editing a URL.
 */
export function readForceEvent(): string | null {
  if (!useTestAds()) return null;
  try {
    const fromUrl = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('event') : null;
    return fromUrl || (typeof localStorage !== 'undefined' ? localStorage.getItem(FORCE_EVENT_KEY) : null) || null;
  } catch {
    return null;
  }
}

/** Where an unreadable save is parked so a bad release cannot erase a player's run. */
export const CORRUPT_SAVE_KEY = SAVE_KEY + '.corrupt';

/**
 * A frozen WebView or a throttled background tab can leave minutes between two
 * interval fires. Credit at most this many ticks of full online income for one
 * fire; the rest of the gap belongs to the offline path, which is capped and
 * pays half rate.
 */
const MAX_TICKS_PER_FIRE = 5;

/** How many times pick() re-draws before accepting a repeat. */
const PICK_ATTEMPTS = 8;

/**
 * How long the whole pre-`ready` cloud round-trip may take before the office opens anyway.
 * Small on purpose: this is blank screen, and the fallback is the local save plus the first
 * auto sync a few seconds later.
 */
const BOOT_CLOUD_BUDGET_MS = 3_000;

/** The tick loop settles (dailies rollover, achievements, story) only on every Nth fire. */
const SETTLE_EVERY_FIRES = 10;

/**
 * Autosaves between background cloud syncs. At the 10 s autosave that is a round-trip about
 * once a minute: often enough that a crash loses little, rare enough that the snapshot slot
 * is not hammered while someone plays for an hour.
 */
const CLOUD_SYNC_EVERY_AUTOSAVES = 5;

/** A gap this long (12h) leaves the player "cooked" on return, regardless of the offline cap. */
const COOKED_THRESHOLD_SEC = 43_200;

/** How long after first launch the reminders opt-in is offered: past the tutorial, but still inside day one. */
const ASK_NOTIF_AFTER_MS = 1_800_000;

/** Tomorrow's reminder fires this long past local midnight (or once the in-tray is full, if later). */
const DAILY_NOTIF_DELAY_MS = 10 * 3_600_000;

/** Tomorrow's Beginner Week day, as the daily-reset notification, while there is one to come. */
function beginnerNotification(s: GameState): { title: string; body: string } | null {
  if (!beginnerActive(s)) return null;
  const next = BEGINNER_DAYS.find((d) => d.day === beginnerDay(s) + 1);
  if (!next) return null;
  const prize = next.reward.type === 'card' ? t('beginner.prizeCard') : t(`beginner.prize.${next.reward.type}`, { n: next.reward.amount });
  return { title: t('notif.beginnerTitle', { day: next.day }), body: t('notif.beginnerBody', { prize }) };
}

/** The event reminder fires this long before the running event closes. */
const EVENT_ENDING_NOTIF_MS = 3 * 3_600_000;

/**
 * One event reminder, replacing itself on every pause: "ends in 3 hours" for the running
 * event, or "has started" for the next one. Players who cannot join events yet get neither.
 */
function eventNotification(s: GameState, content: Content, wall: number): { atWall: number; title: string; body: string } | null {
  if (!eventUnlocked(s)) return null;
  const [first, second] = upcomingEvents(content, wall, 2);
  if (first && first.startWall <= wall) {
    const at = first.endWall - EVENT_ENDING_NOTIF_MS;
    if (at > wall) return { atWall: at, title: t('notif.eventEndingTitle', { name: first.name }), body: t('notif.eventEndingBody') };
    return second ? { atWall: second.startWall + 300_000, title: t('notif.eventStartTitle', { name: second.name }), body: t('notif.eventStartBody') } : null;
  }
  return first ? { atWall: first.startWall + 300_000, title: t('notif.eventStartTitle', { name: first.name }), body: t('notif.eventStartBody') } : null;
}

/**
 * How many story memos and achievement toasts a single boot may queue up. A player returning
 * after a long break (or importing a save) can cross a dozen triggers at once; the rest are
 * already recorded as seen, so the extras are filed silently rather than shown one modal at
 * a time before the office opens.
 */
export const BOOT_QUEUE_CAP = 3;

/**
 * The Overtime Boost window and cooldown. Defined in the engine, where `boostUntilWall` is
 * read, and re-exported here because the ad placement that grants them lives in this module.
 */
export { BOOST_AD_DURATION_MS, BOOST_AD_COOLDOWN_MS };

/**
 * Pip, the flying courier: first visit a few minutes into a session, then one every few
 * minutes. His letter is from Seraphine (VISITOR_KC_SECONDS of current income, with a floor
 * so it is worth a tap in the first minute; ×VISITOR_AD_MULT with an ad) or from Gary
 * (VISITOR_DEAL_VOUCHERS Requisition Vouchers, VISITOR_DEAL_AD_VOUCHERS with an ad). Not a
 * speed boost: the Overtime ad already gives ×2 for four hours.
 * Session-only: the timer is not saved.
 */
export const VISITOR_FIRST_MS = 3 * 60_000;
export const VISITOR_EVERY_MS = 6 * 60_000;
export const VISITOR_KC_SECONDS = 120;
export const VISITOR_MIN_KC = 50;
export const VISITOR_AD_MULT = 5;
export const VISITOR_DEAL_VOUCHERS = 1;
export const VISITOR_DEAL_AD_VOUCHERS = 5;
/** Share of letters from Seraphine. Gary's voucher deals stay rare: vouchers are the paid currency. */
export const VISITOR_ANGEL_SHARE = 0.8;

export type VisitorLetter = { from: 'angel'; kc: Decimal } | { from: 'devil' };

/**
 * A per-process id, regenerated on every boot. Two boots of the same save must not collide,
 * so that the forward-jump rule only ever fires on a genuine same-process resume.
 *
 * It lives here rather than in the engine: which process is running is the store's business,
 * and the engine only ever compares the ids a save and a caller hand it.
 */
export function newProcessId(): string {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2, 6);
}

/**
 * Lifetime souls are far past a 64-bit score, so the leaderboard ranks their order of
 * magnitude: log10 x 1000, which keeps three decimal places of an exponent as whole points.
 */
export function lifetimeSoulsScore(soulsLifetime: Decimal): number {
  if (soulsLifetime.lte(1)) return 0;
  const score = Math.round(soulsLifetime.log10() * 1000);
  return Number.isFinite(score) ? Math.max(0, score) : 0;
}

/** trainingStep 3: the first-launch walkthrough is behind the player, for good. */
export const TRAINING_DONE = 3;

/**
 * Onboarding progress only ever moves forward: a step replayed after a download, an import
 * or a re-read memo cannot rewind a player back into the walkthrough. `step` 0 asks for
 * nothing, and an unchanged state is returned by identity so a caller can skip the write.
 */
export function withTraining(state: GameState, step: number): GameState {
  const trainingStep = Math.min(TRAINING_DONE, Math.max(state.onboarding.trainingStep, Math.round(step)));
  if (trainingStep === state.onboarding.trainingStep) return state;
  return { ...state, onboarding: { ...state.onboarding, trainingStep } };
}

/**
 * What a cloud snapshot is labelled with in the Play Games UI: the one line a player has to
 * recognise their own run by, so it carries the two numbers that identify it.
 */
export function syncDescription(state: GameState): string {
  return `Souls: ${formatNumber(state.soulsLifetime)} · FY ${state.fiscalYear}`;
}

/**
 * What a Restore Purchases tap comes back with. `'none'` and `'error'` are different
 * answers on purpose: "this account owns nothing" and "the store did not answer" send the
 * player to very different places.
 */
export type RestoreResult = 'ok' | 'none' | 'error';

export interface PendingOffline {
  elapsedSec: number;
  creditedSec: number;
  souls: Decimal;
  kc: Decimal;
  capped: boolean;
  /** Set when this gap earned the welcome-back gift (3+ days away). */
  welcome?: { days: number; vouchers: number };
}

/** What the title screen and the settings row need to know about the cloud slot. */
export interface CloudState {
  /** Whether this build and platform have a cloud slot at all. */
  available: boolean;
  signedIn: boolean;
  /** Display name of the signed-in player, for the Settings sheet; null when signed out. */
  playerName: string | null;
  /** A sync is in flight, so the sync button stays disabled. */
  syncing: boolean;
  lastSyncWall: number;
  lastResult: CloudSyncResult;
}

/**
 * A sync the player should be told about: a save swapped under them, a conflict resolved in
 * the local save's favour, or a cloud copy that could not be read. Silent syncs raise none.
 */
export interface CloudNotice {
  /** `refused`: an override this device would not run, because its own save is not trusted. */
  kind: 'downloaded' | 'uploaded' | 'kept-local' | 'error' | 'refused';
  /** What the cloud copy held. Absent on an error, where nothing could be read. */
  summary?: SaveSummary;
}

/** What the Invite sheet shows; the referral counters themselves live on the server. */
export interface ReferralInfo {
  available: boolean;
  status: 'idle' | 'loading' | 'ready' | 'error';
  code: string | null;
  /** Friends who installed from this player's link and filed their first Annual Audit. */
  joined: number;
}

/** Office Alliance as the Tasks card shows it; membership and totals live on the server. */
export interface AllianceInfo {
  available: boolean;
  /** `none`: reachable, not in an alliance. `error`: the server could not be reached. */
  status: 'idle' | 'loading' | 'none' | 'ready' | 'error';
  view: AllianceView | null;
  /** A join, create or leave is in flight. */
  busy: boolean;
}

export type AllianceJoinResult = 'ok' | 'invalid' | 'notfound' | 'full' | 'error';

export interface GameStore {
  state: GameState;
  rates: Rates;
  ready: boolean;
  pendingOffline: PendingOffline | null;
  queueLine: string;
  memoLine: string;
  lastAudit: { sealsGained: number; fiscalYear: number } | null;
  pendingPull: PullResult[] | null;
  recentAchievements: AchievementDef[];
  mood: 'ok' | 'cooked';
  /**
   * The device clock could not be trusted on the last assessed gap. Sticky for the rest of
   * the session: the daily rollover stays frozen until a boot with an honest gap clears it.
   */
  clockSuspect: boolean;
  /** Whether the ad SDK has an ad to show. Every rewarded button is gated on it. */
  adsReady: boolean;
  /**
   * The placement whose ad is on screen. Single-flight: a second rewarded ad started over
   * the first would spend one day's allowance twice.
   */
  adPending: AdPlacement | null;
  /** The store catalogue, loaded in the background on boot; empty until it lands. */
  products: Product[];
  /** The purchase currently in flight, so the Store tab can disable itself while it runs. */
  purchasePending: ProductId | null;
  /** Payload for the Cosmic Restructuring ceremony, cleared by dismissCosmic. */
  lastCosmic: { pointsGained: number } | null;
  cloud: CloudState;
  cloudNotice: CloudNotice | null;
  /** Invite-and-share: Android only; `error` is the "couldn't reach the referral office" state. */
  referralInfo: ReferralInfo;
  /** The running event's ranking as last read (null: not ranked yet, or no ranking server). */
  eventStanding: Standing | null;
  /** True where a ranking server exists (Android); elsewhere only the took-part prize pays. */
  rankingAvailable: boolean;
  /** A finished event's final standing and prize, open in its popup until collected. */
  pendingRank: { key: string; name: string; special: boolean; standing: Standing | null; prize: RankPrize } | null;
  /** Re-reads the running event's standing (sends the current score first). */
  refreshEventStanding(): Promise<void>;
  /** Opens the next finished event's ranking prize, once its final standing can be read. */
  checkRankPrizes(): Promise<void>;
  collectRankPrize(): void;
  /** The letter Pip delivered, open in the popup until taken, declined or boosted by an ad. */
  pendingVisitor: VisitorLetter | null;
  /** Monotonic time Pip is next due; pushed forward whenever he is tapped or flies off. */
  visitorDueMono: number;
  boot(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  /** `golden` stamps (about 1 in 40) pay GOLDEN_MULT times the click power; `combo` (taps in a row) raises the blip. */
  stamp(combo?: number): { golden: boolean };
  hire(staffId: string, mode: BuyMode): void;
  /** The event occurrence running now (or the forced preview), or null. Not reactive: read it where the clock ticks. */
  activeEvent(): EventOccurrence | null;
  /** `combo` (taps in a row) only raises the blip; it never changes what the stamp pays. */
  eventStamp(combo?: number): void;
  /** Starts a Stamp Rush round if one is allowed (counts it, may start the cooldown). */
  startRush(): boolean;
  /** Pays a finished round from `points` scored, capped (see engine/rush). Souls and KC only; 0 without a live round. */
  finishRush(points: number): { souls: Decimal; kc: Decimal };
  buyEventStaff(staffId: string, mode: BuyMode): void;
  claimEventTier(index: number): void;
  claimEventMission(id: EventMissionId): void;
  claimLogin(): void;
  /** Opens the oldest waiting postcard, paying its souls and any album milestone; returns its id, or null when the mailbox is empty. */
  openPostcard(): string | null;
  /** Sends a Field Mission team; false if it could not leave. */
  startMission(slot: number, cards: string[]): boolean;
  /** Collects a finished Field Mission; null while it runs or while the clock is suspect. */
  collectMission(slot: number): MissionReward | null;
  recallMission(slot: number): void;
  adoptPet(): void;
  /** Feeds, brushes or walks a pet; true when the care counted. */
  carePet(id: string, kind: CareKind): boolean;
  /** Desk Planner: seats an equipped card, or stands it up with null. */
  seatCard(cardId: string, desk: number | null): void;
  clearDesks(): void;
  /** Card Promotions: promote a ★5 card for vouchers. */
  promote(cardId: string): boolean;
  /** The Daily Departed: take one of today's bonuses. */
  pickPaper(kind: PaperKind): PaperReward | null;
  chooseSide(side: Side): void;
  /** Pays last week's Heaven vs Hell entry; returns the vouchers paid. */
  claimRivalry(winner: Side | 'tie'): number;
  openChest(index: number): boolean;
  claimBeginner(day: number): void;
  /** A claimed voucher or seal tier, shown until dismissed (card tiers reuse `pendingPull`). */
  pendingPrize: Exclude<EventPrize, { kind: 'card' }> | null;
  dismissPrize(): void;
  /** Pulls the running special's banner; sets `pendingPull` like `pull`. */
  pullEvent(count: 1 | 10): void;
  upgrade(upgradeId: string): void;
  setActiveDept(deptId: string): void;
  dismissOffline(): void;
  save(): Promise<void>;
  stopLoop(): void;
  rotateQueue(): void;
  /** Active Office Incidents (memory only). */
  incidents: Incident[];
  /** One tap on an incident; the last one fixes it and pays. Null for an unknown id. */
  tapIncident(id: number): { done: boolean; souls: Decimal } | null;
  /** Answers a complaint review with a canned reply and nudges reputation up; false if it cannot be answered. */
  respondComplaint(n: number): boolean;
  rotateMemo(): void;
  audit(): void;
  dismissAudit(): void;
  /** Pays vouchers to end the fiscal year's wait, then files the Audit. */
  expediteAudit(): void;
  buyPerk(perkId: string): void;
  upgradePerk(perkId: string): void;
  pull(count: 1 | 10): void;
  dismissPull(): void;
  /** Asks for a store rating at a happy moment, if the rare-ask budget allows. */
  askReview(reason: string): void;
  /** Null if the card wasn't ★5, executive, or short of EXCHANGE_COST spares. */
  exchange(cardId: string): ExchangeResult | null;
  equip(cardId: string): void;
  unequip(cardId: string): void;
  /** Puts an owned premium staff or pet in its slot, or empties that slot with null. */
  setPremium(id: string | null, slot?: PremiumSlot): void;
  claimDaily(taskId: string): void;
  skipDaily(taskId: string): void;
  /** Writes off a task the player can no longer finish (e.g. every upgrade already bought). */
  writeOffDaily(taskId: string): void;
  clearAchievementToast(): void;
  setNotifOptIn(v: 'yes' | 'no'): Promise<void>;
  audio: Audio;
  setSound(flags: Partial<{ sfx: boolean; music: boolean; vibrate: boolean }>): void;
  shouldAskNotifications(): boolean;
  watchAd(placement: AdPlacement, taskId?: string): Promise<AdResult>;
  canWatch(placement: AdPlacement): boolean;
  buy(id: ProductId): Promise<PurchaseResult>;
  restorePurchases(): Promise<RestoreResult>;
  cosmic(): void;
  dismissCosmic(): void;
  /** True when Pip may fly: the office is open, he is due, and no other popup is up. */
  visitorDue(): boolean;
  /** Pip was tapped: opens his gift and books the next visit. */
  openVisitor(): void;
  /** Pip flew off untapped: books the next visit. */
  missVisitor(): void;
  claimVisitor(): void;
  /** "No deal": closes the letter without taking anything. */
  declineVisitor(): void;
  buyClause(clauseId: string): void;
  signInGameServices(): Promise<boolean>;
  /** True where a leaderboard can be opened (Android with Play Games and a mapped board id). */
  leaderboardAvailable: boolean;
  /** The in-game lifetime board (Firestore): available, and the last loaded view. */
  lifetimeBoardAvailable: boolean;
  lifetimeBoardView: BoardView | null;
  loadLifetimeBoard(): Promise<boolean>;
  /** The running event's in-game board (Firestore). */
  eventBoardView: BoardView | null;
  loadEventBoard(): Promise<boolean>;
  /** Signs in if needed, sends the latest score, then opens the lifetime-souls leaderboard. */
  openLeaderboard(): Promise<boolean>;
  /** Same, for the running event's board. */
  openEventLeaderboard(): Promise<boolean>;
  /** Signs into the cloud (which is also the Play Games prompt), then syncs. */
  signInCloud(): Promise<SignInResult>;
  /** Opens the platform's account picker; the next resume re-checks who is signed in. */
  changeAccount(): Promise<void>;
  syncCloud(reason: 'boot' | 'signin' | 'pause' | 'auto' | 'manual'): Promise<CloudSyncResult>;
  /** Explicit override: push this device's save over whatever the cloud holds. */
  uploadLocal(): Promise<CloudSyncResult>;
  /** Explicit override: take the cloud's save, whichever run is further along. */
  restoreCloud(): Promise<CloudSyncResult>;
  dismissCloudNotice(): void;
  /** Loads the player's referral code and genuine-join count for the Invite sheet. */
  refreshReferral(): Promise<void>;
  /** Opens the share sheet; pays the one-time reward when it resolves. True if it did. */
  shareInvite(): Promise<boolean>;
  /** Claims an invite tier by its friend count. */
  claimReferralTier(friends: number): void;
  allianceInfo: AllianceInfo;
  refreshAlliance(): Promise<void>;
  joinRandomAlliance(): Promise<boolean>;
  createAlliance(): Promise<boolean>;
  joinAllianceByCode(code: string): Promise<AllianceJoinResult>;
  leaveAlliance(): Promise<boolean>;
  /** Sends the stamps batched since the last flush (every ~30 s of stamping, and on pause). */
  flushAlliance(): Promise<void>;
  /** Pays a reached tier (index into ALLIANCE_TIERS) once this week. */
  claimAllianceTier(index: number): void;
  allianceMembersView: BoardView | null;
  loadAllianceMembers(): Promise<boolean>;
  allianceRankingView: BoardView | null;
  loadAllianceRanking(): Promise<boolean>;
  /** Case of the Day: today's shares (null = needs a connection or not fetched yet) and whether a ruling is in flight. */
  caseInfo: { available: boolean; day: string; tally: CaseTally | null; busy: boolean };
  /** The player opened today's file (clears the unread dot; counts case_open once a day). */
  openCase(): void;
  /** Rules on today's case; pays the daily reward once. False if already ruled, busy or the clock is off. */
  ruleCase(caseId: string, verdict: Verdict): Promise<boolean>;
  /** Re-reads today's shares for a case ruled earlier (after a restart). */
  loadCaseTally(): Promise<void>;
  markMemosSeen(): void;
  /** Onboarding only ever moves forward, so a replayed step cannot rewind it. */
  advanceTraining(step: number): void;
  skipTraining(): void;
  /** Marks a beginner tip as shown, whether read or skipped; each tip shows once. */
  markTipSeen(id: string): void;
  /** Settings' "Replay tips": every tip and the training walkthrough show again. */
  replayTips(): void;
  exportSaveCode(): string;
  importSaveCode(code: string): Promise<'ok' | 'invalid'>;
}

const ALLIANCE_FLUSH_MS = 30_000;
const ALLIANCE_PENDING_MAX = 3_000;

const GOLDEN_ODDS = 1 / 40;
const GOLDEN_MULT = 10;

export interface StoreDeps {
  content: Content;
  storage: Storage;
  clock: Clock;
  tickMs?: number;
  autosaveMs?: number;
  notifications?: Notifications;
  ads?: Ads;
  billing?: Billing;
  gameServices?: GameServices;
  cloudSave?: CloudSave;
  referral?: Referral;
  eventRanking?: EventRanking;
  lifetimeBoard?: LifetimeBoard;
  alliance?: AllianceService;
  cases?: CaseService;
  sharer?: Sharer;
  audio?: Audio;
  /** Randomness for golden stamps (tests); defaults to Math.random. */
  random?: () => number;
  /** Overrides `readForceEvent()` (tests). */
  forceEvent?: string | null;
}

function pick(lines: string[], avoid: string): string {
  if (lines.length === 1) return lines[0];
  let line = avoid;
  for (let i = 0; i < PICK_ATTEMPTS && line === avoid; i++) {
    line = lines[Math.floor(Math.random() * lines.length)];
  }
  return line;
}

export function createGameStore(deps: StoreDeps) {
  const { content, storage, clock } = deps;
  const notifications = deps.notifications ?? pickNotifications();
  const ads = deps.ads ?? pickAds();
  const billing = deps.billing ?? pickBilling();
  const gameServices = deps.gameServices ?? pickGameServices();
  const cloudSave = deps.cloudSave ?? pickCloudSave();
  const referral = deps.referral ?? pickReferral();
  const eventRanking = deps.eventRanking ?? pickEventRanking();
  const lifetimeBoard = deps.lifetimeBoard ?? pickLifetimeBoard();
  const alliance = deps.alliance ?? pickAlliance();
  const caseService = deps.cases ?? pickCases();
  /** Stamps not yet sent to the alliance, capped so a long offline stretch cannot bank a burst. */
  let alliancePending = 0;
  let allianceFlushMono = 0;
  let allianceFlushing: Promise<void> | null = null;
  const sharer = deps.sharer ?? pickSharer();
  const audio = deps.audio ?? pickAudio();
  const forceEvent = deps.forceEvent !== undefined ? deps.forceEvent : readForceEvent();
  const sfx = (name: SfxName, pitch?: number) => audio.play(name, pitch);
  const random = deps.random ?? (() => Math.random());
  const tickMs = deps.tickMs ?? 100;
  const autosaveMs = deps.autosaveMs ?? 10_000;
  const maxTickSec = (MAX_TICKS_PER_FIRE * tickMs) / 1000;
  let tickTimer: ReturnType<typeof setInterval> | null = null;
  let saveTimer: ReturnType<typeof setInterval> | null = null;
  let lastMono = 0;
  let fires = 0;
  // Office Incidents (src/engine/incidents.ts): memory only, never saved.
  let incidentNext = 0;
  let incidentSeq = 0;
  // Afterlife Reviews (src/engine/reviews.ts): the score and feed are saved; these timers and counters are memory only.
  let reviewNext = 0;
  let reviewSeq = 0;
  let repClicks = 0;
  let repDailies = 0;
  let repFixed = 0;
  let lastStampMono = 0;
  let lastStampClicks = 0;
  let autosaves = 0;
  /** The cloud operation in flight, so a second one joins it or queues behind it. */
  let cloudOp: Promise<CloudSyncResult> | null = null;
  let cloudSeq = 0;
  /**
   * The `savedAtWall` of the last payload this device put in the slot. Every autosave
   * re-stamps the local save, so without this the local and cloud stamps differ within
   * seconds and ordinary single-device play would raise a "kept your local save" notice
   * about once a minute. A notice is only news when some other writer touched the slot.
   */
  let lastPushedWall = 0;
  /**
   * This process parked an unreadable save and started a fresh file. Uploading that fresh
   * file would finish the job the corruption started, so nothing leaves this device until
   * a boot reads a save cleanly again.
   */
  let parkedCorrupt = false;
  let booting: Promise<void> | null = null;
  let booted = false;
  let resuming: Promise<void> | null = null;
  /** A rush round is in play (memory only): a payout needs a round the store saw start. */
  let rushLive = false;
  let processId = '';
  let stopEntitlementUpdates: (() => void) | null = null;
  /**
   * Whether the daily rollover may run — the assessment's own verdict (`allowRollover`),
   * carried between calls. One rule, one name: `clockSuspect` is the *UI and ad* flag and
   * says nothing about the rollover, and this says nothing about the UI.
   *
   * A fresh file has no gap to assess, so it starts honest.
   */
  let allowRollover = true;

  return createWithEqualityFn<GameStore>((set, get) => {
    /** Also folds in the story memos the player has already seen; every department shares them. */
    const memoPool = (dept: DepartmentDef, fiscalYear: number, storySeen: string[]): string[] => {
      const base = fiscalYear >= 2 && dept.memosLate?.length ? [...dept.memos, ...dept.memosLate] : dept.memos;
      const storyTexts = content.story.filter((s) => storySeen.includes(s.id)).map((s) => s.text);
      return [...base, ...storyTexts];
    };

    /**
     * Claims every finished, unclaimed daily in one pass — the Union Membership's "we file
     * your paperwork for you" perk. Each claim pays exactly what claiming it by hand would.
     */
    const autoClaimDailies = (state: GameState): GameState => {
      let next = state;
      // Computed on the first claim rather than read off the store: on the boot settle the
      // store's rates are still the placeholder ones, which would underpay every claim.
      let kcPerSec: Decimal | null = null;
      for (const task of state.dailies.tasks) {
        if (task.claimed) continue;
        const def = content.dailies.find((d) => d.id === task.id);
        if (!def || !isDone(next, def)) continue;
        kcPerSec ??= computeRates(next, content, clock.wall()).kcPerSec;
        next = claimDailyEngine(next, content, task.id, kcPerSec).state;
      }
      return next;
    };

    /**
     * Play Games is cosmetic: an unmapped console id, a signed-out player or a network
     * failure must never reach the game, so unmapped ids are dropped here and the call is
     * fire-and-forget with its rejection swallowed.
     */
    const mirrorAchievements = (unlocked: AchievementDef[]) => {
      if (!unlocked.length) return;
      const ids = playAchievementIds(unlocked.map((a) => a.id));
      if (!ids.length) return;
      gameServices.unlockAchievements(ids).catch(() => {});
    };

    /** Same contract as the achievement mirror: unmapped id, no call; failure, no noise. */
    const submitLifetimeScore = (soulsLifetime: Decimal) => {
      // The in-game board shows real soul counts; Play Games only takes a log stand-in.
      if (soulsLifetime.gt(1)) void lifetimeBoard.submit(soulsLifetime.log10(), soulsLifetime.toString(), gameServices.playerName?.() ?? '');
      const board = lifetimeSoulsLeaderboardId();
      if (!board) return;
      gameServices.submitScore(board, lifetimeSoulsScore(soulsLifetime)).catch(() => {});
    };

    /**
     * Brings Play Games up to date after a sign-in: every unlocked achievement (Play ignores
     * repeats) and both leaderboards. Without it a returning player's progress only reached
     * Play Games in a session where they had tapped sign-in by hand.
     */
    const syncGameServices = async () => {
      if (!(await gameServices.signIn().catch(() => false))) return;
      const s = get().state;
      mirrorAchievements(content.achievements.filter((a) => s.achievements.includes(a.id)));
      submitLifetimeScore(s.soulsLifetime);
      submitEventScore();
    };

    /** One stamp toward the alliance goal, batched; a flush goes out every ALLIANCE_FLUSH_MS of stamping. */
    const countAllianceStamp = () => {
      if (!get().allianceInfo.view) return;
      alliancePending = Math.min(ALLIANCE_PENDING_MAX, alliancePending + 1);
      if (clock.mono() - allianceFlushMono >= ALLIANCE_FLUSH_MS) void get().flushAlliance();
    };

    const setAlliance = (patch: Partial<AllianceInfo>) => set((cur) => ({ allianceInfo: { ...cur.allianceInfo, ...patch } }));

    /** Join, create or join-by-code: one at a time, and stamps count from the moment it lands. */
    const joinWith = async (run: () => Promise<JoinOutcome>, method: string): Promise<AllianceJoinResult> => {
      if (get().allianceInfo.busy) return 'error';
      setAlliance({ busy: true });
      const r = await run();
      if (r && typeof r === 'object') {
        alliancePending = 0;
        allianceFlushMono = clock.mono();
        setAlliance({ busy: false, status: 'ready', view: r });
        track('alliance_joined', { method });
        return 'ok';
      }
      setAlliance({ busy: false });
      return r ?? 'error';
    };

    /** The running event's board gets this occurrence's total earned; Play Games keeps the best. */
    const submitEventScore = () => {
      const occ = get().activeEvent();
      const ev = get().state.event;
      const board = occ && eventLeaderboardId(occ);
      if (!board || !ev || ev.key !== occ!.key) return;
      gameServices.submitScore(board, ev.earned.toNumber()).catch(() => {});
      void eventRanking.submit(ev.key, ev.earned.toNumber(), gameServices.playerName?.() ?? '');
    };

    /**
     * Dailies rollover, then achievements, then story triggers — in that dependency order —
     * and finally the rates, which every caller of settle needs anyway. Unlocking an
     * achievement raises the global multiplier, so the rates have to be computed from the
     * settled state, not the one handed in.
     *
     * The engine holds no rates of its own, so the "reach N souls per second" daily can only
     * be judged against a snapshot; this is where it gets stamped.
     */
    const settle = (
      next: GameState,
      allow: boolean = allowRollover,
    ): { state: GameState; rates: Rates; unlockedAch: AchievementDef[]; unlockedStory: StoryDef[] } => {
      const wall = clock.wall();
      // Rollover happens here, so a weekend ending (or a special starting) is picked up live.
      const before = next;
      next = syncEvent(next, content, wall, forceEvent);
      if (next.rankPending.length > before.rankPending.length) {
        // The old run's final score, then its prize once the store has committed this state.
        void eventRanking.submit(before.event!.key, before.event!.earned.toNumber()).then(() => get().checkRankPrizes());
      }
      const member = unionActive(next, wall);
      // A rewound or jumped clock would otherwise hand out a fresh set of daily tasks on
      // demand, so the rollover stays frozen until the clock looks honest again.
      const rolled = allow ? rollover(next, content, wall, { unionActive: member, adsReady: get().adsReady }) : next;
      // A membership claims finished paperwork for you; without one the player claims it.
      // Postcards ride the same trust gate as the rollover: a doubtful clock mints no mail.
      const claimed = mailPostcards(member ? autoClaimDailies(rolled) : rolled, wall, allow);
      const a = checkAchievements(claimed, content);
      const st = checkStory(a.state, content);
      const rates = computeRates(st.state, content, clock.wall());
      const snapshot = rates.soulsPerSec.toString();
      const state =
        st.state.dailies.soulsPerSecSnapshot === snapshot
          ? st.state
          : { ...st.state, dailies: { ...st.state.dailies, soulsPerSecSnapshot: snapshot } };
      mirrorAchievements(a.unlocked);
      return { state, rates, unlockedAch: a.unlocked, unlockedStory: st.unlocked };
    };

    /** The shared write path for any action: settle, then commit state/rates and queue any toasts. */
    const apply = (next: GameState, extra?: Partial<GameStore>) => {
      const r = settle(next);
      set((cur) => ({
        state: r.state,
        rates: r.rates,
        recentAchievements: r.unlockedAch.length ? [...cur.recentAchievements, ...r.unlockedAch] : cur.recentAchievements,
        ...extra,
      }));
      if (r.unlockedAch.length) sfx('achievement');
    };

    /**
     * Once the first Annual Audit is filed, tells the server this install's referral (if it
     * has one) now counts for the friend who invited it. Retried on every audit and boot
     * until the server answers; an install that was never invited never calls out.
     */
    const qualifyReferral = async () => {
      const s = get().state;
      if (!s.referral.joined || s.referral.qualified || s.stats.audits < 1) return;
      if ((await referral.markQualified()) !== 'ok') return;
      const cur = get().state;
      apply({ ...cur, referral: { ...cur.referral, qualified: true } });
      track('referral_qualified');
      void get().save();
    };

    /** First launch: look at the Play install referrer once, and file a join if there is a code. */
    const referralBoot = async () => {
      if (!referral.available()) return;
      if (!get().state.referral.joinChecked) {
        const r = await referral.registerJoin();
        if (r === 'error') return; // asked again next launch
        const cur = get().state;
        apply({ ...cur, referral: { ...cur.referral, joinChecked: true, joined: r === 'joined' } });
        if (r === 'joined') track('referral_joined');
        void get().save();
      }
      await qualifyReferral();
    };

    const applySoundSettings = (s: GameState) => {
      audio.setEnabled({ sfx: s.settings.sfx, music: s.settings.music });
      setHapticsEnabled(s.settings.vibrate);
    };

    const withClocks = (s: GameState): GameState => ({ ...s, lastSeenWallClock: clock.wall(), uptimeAtSave: clock.mono() });

    /**
     * The ad SDK finishes initialising well after the daily rollover has run, so a boot that
     * settled with `adsReady: false` drew today's three tasks from a pool the "watch an ad"
     * daily was filtered out of — and on Android that is every boot, so the task would never
     * be drawn at all.
     *
     * Re-draws today's set once, and only while it is untouched: no progress, nothing claimed,
     * nothing skipped. A player who has already started the day keeps the tasks they started.
     */
    const refreshDailiesForAds = () => {
      if (!get().adsReady) return;
      const s = get().state;
      const today = dayKey(clock.wall());
      if (s.dailies.date !== today || s.dailies.skipped.length) return;
      for (const task of s.dailies.tasks) {
        if (task.claimed) return;
        const def = content.dailies.find((d) => d.id === task.id);
        if (!def) continue;
        // 'rate' has no counter to compare against a baseline: its progress is a standing
        // snapshot, so only an already-satisfied one counts as work the player would lose.
        if (def.kind === 'rate' ? isDone(s, def) : progressOf(s, def) > 0) return;
      }
      const picked = pickTasks(content, today, s, { adsReady: true });
      if (!picked.length) return;
      const same =
        picked.length === s.dailies.tasks.length && picked.every((p, i) => p.id === s.dailies.tasks[i].id);
      if (same) return;
      set({ state: { ...s, dailies: { ...s.dailies, tasks: picked.map((t) => ({ id: t.id, claimed: false })) } } });
    };

    /**
     * Folds what the store reports into what the save holds. A merge, never a replacement:
     * a store that answers with less than the save already has (an outage, a receipt that
     * has not caught up, a sync that ran before the subscription was re-validated) takes
     * nothing away. The same rule serves the silent boot/resume sync, the mid-session
     * update listener and the player's own Restore Purchases.
     *
     * Returns whether anything moved, so the caller can skip a pointless write.
     */
    const mergeRestored = (restored: Restored & { firstBuyUsed?: Record<string, boolean> }): boolean => {
      const held = get().state.entitlements;
      // Never-take-away per product id too: only RevenueCat entitlements go through this
      // path with no firstBuyUsed of their own (union of nothing changes nothing), while
      // takeCloud passes this device's own flags so a purchase already made here survives
      // a cloud save written before it happened. ORed per id rather than spread, so a flag
      // that arrives explicitly false cannot switch a held one off.
      const firstBuyUsed = { ...held.firstBuyUsed };
      for (const [id, used] of Object.entries(restored.firstBuyUsed ?? {})) {
        firstBuyUsed[id] = firstBuyUsed[id] || used;
      }
      const merged = {
        removeAds: held.removeAds || restored.removeAds,
        unionUntilWall: Math.max(held.unionUntilWall, restored.unionUntilWall),
        starterPackBought: held.starterPackBought || restored.starterPackBought,
        firstBuyUsed,
        ...(held.travelAgent || restored.travelAgent ? { travelAgent: true } : {}),
      };
      // Premium staff come back by product id; ownership only ever grows.
      const restoredPremium = (restored.premiumProducts ?? []).flatMap(premiumIdsForProduct);
      const withPremium = grantPremium({ entitlements: { ...held, ...merged } }, restoredPremium).entitlements;
      const changed =
        (withPremium.premium ?? []).length !== (held.premium ?? []).length ||
        merged.removeAds !== held.removeAds ||
        merged.unionUntilWall !== held.unionUntilWall ||
        merged.starterPackBought !== held.starterPackBought ||
        !!merged.travelAgent !== !!held.travelAgent ||
        // By value, not by key count: a flag flipping true under an id the save already
        // carries leaves the count untouched and used to be dropped on the floor.
        Object.keys(merged.firstBuyUsed).some((id) => merged.firstBuyUsed[id] !== held.firstBuyUsed[id]);
      if (!changed) return false;
      apply({ ...get().state, entitlements: withPremium });
      return true;
    };

    /**
     * The silent half of the entitlement story: a monthly renewal that happened while the
     * app was closed only reaches the save if something asks the store. `restore()` cannot
     * do that job — it is user-initiated and may raise account prompts — so every boot and
     * resume asks `sync()` instead, and the local +30 d stamp from the purchase itself
     * stays as the offline fallback.
     */
    const syncEntitlements = async (): Promise<void> => {
      let restored: Restored;
      try {
        restored = await billing.sync();
      } catch {
        return; // store unreachable: the save keeps what it holds
      }
      if (mergeRestored(restored)) await get().save();
    };

    /**
     * Credit the gap since the state was last seen, if it is worth crediting. How much of the
     * wall-clock gap is honest is engine/integrity.ts's call, not this store's.
     */
    const creditOffline = (
      state: GameState,
    ): { state: GameState; pendingOffline: PendingOffline | null; elapsedSec: number; assessment: GapAssessment } => {
      const assessment = assessGap(
        { lastSeenWallClock: state.lastSeenWallClock, uptimeAtSave: state.uptimeAtSave, processId: state.processId },
        { wall: clock.wall(), mono: clock.mono(), processId },
      );
      const elapsedSec = assessment.creditSec;
      if (elapsedSec < MIN_OFFLINE_SECONDS) return { state, pendingOffline: null, elapsedSec, assessment };
      const r = applyOffline(state, content, elapsedSec, clock.wall(), forceEvent);
      if (r.creditedSec <= 0) return { state: r.state, pendingOffline: null, elapsedSec, assessment };
      const gift = welcomeBack(r.state, elapsedSec, clock.wall());
      if (gift) track('comeback_gift', { days: gift.days });
      return {
        state: gift ? gift.state : r.state,
        pendingOffline: { elapsedSec: r.elapsedSec, creditedSec: r.creditedSec, souls: r.souls, kc: r.kc, capped: r.capped, ...(gift ? { welcome: { days: gift.days, vouchers: COMEBACK_VOUCHERS } } : {}) },
        elapsedSec,
        assessment,
      };
    };

    const moodAfterGap = (pendingOffline: PendingOffline | null, elapsedSec: number): GameStore['mood'] =>
      (pendingOffline?.capped || elapsedSec >= COOKED_THRESHOLD_SEC) ? 'cooked' : 'ok';

    /** Spawns the next incident when due and reports ones ignored past the grace period. */
    const runIncidents = (now: number) => {
      const cur = get().incidents;
      let next = cur;
      if (now >= incidentNext) {
        incidentNext = now + nextSpawnDelay();
        if (canSpawn(cur.length, get().state.onboarding.trainingStep)) {
          const inc = makeIncident(++incidentSeq, now, cur);
          next = [...cur, inc];
          track('incident_spawn', { kind: inc.kind });
        }
      }
      if (next.some((i) => !i.ignoredSent && now - i.spawnedMono >= IGNORE_GRACE_MS)) {
        next = next.map((i) => {
          if (i.ignoredSent || now - i.spawnedMono < IGNORE_GRACE_MS) return i;
          track('incident_ignored', { kind: i.kind });
          return { ...i, ignoredSent: true };
        });
      }
      if (next !== cur) set({ incidents: next });
    };

    /** Reports a whole-star crossing of the reputation. */
    const trackTier = (before: number, after: number) => {
      if (tierOf(before) !== tierOf(after)) track('reputation_tier', { tier: tierOf(after) });
    };

    /** Every minute or two: moves the reputation toward how the office is run and files a review. */
    const runReviews = (now: number) => {
      const s = get().state;
      if (s.stats.clicks > lastStampClicks) lastStampMono = now;
      lastStampClicks = s.stats.clicks;
      if (now < reviewNext) return;
      reviewNext = now + nextReviewDelay();
      if (s.onboarding.trainingStep < TRAINING_DONE) return;
      const rep = s.reputation;
      const signals = {
        stamps: Math.max(0, s.stats.clicks - repClicks),
        dailiesClaimed: Math.max(0, s.stats.dailiesClaimed - repDailies),
        incidentsFixed: repFixed,
        incidentsIgnored: get().incidents.filter((i) => now - i.spawnedMono >= IGNORE_GRACE_MS).length,
        idleMs: now - lastStampMono,
      };
      repClicks = s.stats.clicks;
      repDailies = s.stats.dailiesClaimed;
      repFixed = 0;
      const score = stepScore(rep.score, reputationTarget(signals));
      const review = pickReview(reviewTemplates, s.deptsUnlocked, score, rep.reviews, clock.wall(), ++reviewSeq);
      const next = review ? addReview({ ...rep, score }, review) : { ...rep, score };
      set({ state: { ...s, reputation: next } });
      trackTier(rep.score, score);
    };

    const startTimers = () => {
      get().stopLoop();
      lastMono = clock.mono();
      fires = 0;
      autosaves = 0;
      incidentNext = lastMono + nextSpawnDelay();
      const rs = get().state;
      reviewNext = lastMono + nextReviewDelay();
      reviewSeq = Math.max(reviewSeq, ...rs.reputation.reviews.map((r) => r.n));
      repClicks = rs.stats.clicks;
      lastStampClicks = rs.stats.clicks;
      repDailies = rs.stats.dailiesClaimed;
      repFixed = 0;
      lastStampMono = lastMono;
      tickTimer = setInterval(() => {
        const now = clock.mono();
        const dt = Math.min((now - lastMono) / 1000, maxTickSec);
        lastMono = now;
        runIncidents(now);
        runReviews(now);
        const r = tickWithRates(get().state, content, dt, clock.wall(), forceEvent, incidentFactor(get().incidents, now), reputationMult(get().state.reputation.score));
        fires++;
        if (fires % SETTLE_EVERY_FIRES === 0) {
          apply(r.state);
        } else {
          set({ state: r.state, rates: r.rates });
        }
      }, tickMs);
      saveTimer = setInterval(() => {
        void get().save();
        autosaves++;
        // The cloud round-trip is far slower than the local write, so it rides every fifth
        // autosave rather than every one. Fire-and-forget: a sync never blocks the loop, and
        // it swallows its own failures.
        if (autosaves % CLOUD_SYNC_EVERY_AUTOSAVES === 0) void get().syncCloud('auto').catch(() => {});
      }, autosaveMs);
    };

    /**
     * Replaces the running file with another one: an imported save code, or the cloud's copy
     * of this same player. The incoming clocks belong to whatever device wrote them, so they
     * are replaced with this device's -- adopting them would credit (or refuse) an offline
     * gap this player never had -- and the loop restarts so the tick baseline and the
     * autosave belong to the file that is now running. Callers that are mid-pause say so
     * with `restartLoop: false`.
     */
    const adoptState = async (next: GameState, restartLoop = true) => {
      const r = settle({ ...next, processId, lastSeenWallClock: clock.wall(), uptimeAtSave: clock.mono() });
      const dept = findDepartment(content, r.state.activeDept);
      set({
        state: r.state,
        rates: r.rates,
        pendingOffline: null,
        pendingPull: null,
        lastAudit: null,
        lastCosmic: null,
        queueLine: pick(dept.queue, ''),
        memoLine: pick(memoPool(dept, r.state.fiscalYear, r.state.storySeen), ''),
        // The queues belong to the file that was running, not the one being adopted: a toast
        // for an achievement the incoming save never earned would be a lie. Replaced, not
        // appended to, and then filled from the adopted save's own settle exactly as boot
        // does -- same fold, same cap.
        recentAchievements: r.unlockedAch.slice(0, BOOT_QUEUE_CAP),
      });
      if (restartLoop) startTimers();
      applySoundSettings(r.state);
      await get().save();
    };

    /**
     * Records the outcome in both places: the store slice the UI reads, and the save itself,
     * so the title screen can still say when the last sync happened after a cold start.
     *
     * Saved rather than left to ride the next autosave: the sync that matters most runs on
     * pause, and the process that follows may be frozen and never resumed -- which is
     * exactly the cold start the title screen has to answer for.
     */
    const stampSync = (result: CloudSyncResult): CloudSyncResult => {
      const lastSyncWall = clock.wall();
      set((cur) => ({
        state: { ...cur.state, cloud: { lastSyncWall, lastResult: result } },
        cloud: { ...cur.cloud, lastSyncWall, lastResult: result },
      }));
      // Except where there is nothing to remember: a device with no cloud slot re-stamps
      // 'unavailable' on every pause, and none of it is ever read back.
      if (result !== 'unavailable') void get().save();
      return result;
    };

    /**
     * Pushes this device's save into the cloud slot. Saves first, so the payload carries the
     * `savedAtWall` stamp the winner rule is judged by and the local copy matches what the
     * cloud now holds.
     *
     * Refuses in the two cases where the local file is not something to overwrite a good
     * cloud copy with: a clock this session could not trust, and a process that parked an
     * unreadable save. Both answer 'none' -- nothing happened, nothing broke.
     */
    const pushLocal = async (): Promise<CloudSyncResult> => {
      if (get().clockSuspect || parkedCorrupt) return 'none';
      await get().save();
      const s = get().state;
      const r = await cloudSave.save(
        { data: serialize(s), savedAtWall: s.savedAtWall },
        syncDescription(s),
      );
      if (r !== 'ok') return 'error';
      lastPushedWall = s.savedAtWall;
      return 'uploaded';
    };

    /**
     * Reads the cloud slot. Four answers, because three of them must not lead to an upload:
     * only `empty` is an invitation to write. `unreachable` is a read that failed (a network
     * blip, a signed-out client) and `unreadable` is a payload that is there but this build
     * cannot parse -- which may mean this build is the bug, so it is never overwritten.
     */
    type CloudRead =
      | { status: 'found'; state: GameState }
      | { status: 'empty' }
      | { status: 'unreadable' }
      | { status: 'unreachable' };

    const readCloud = async (): Promise<CloudRead> => {
      let load: CloudLoad;
      try {
        load = await cloudSave.load();
      } catch {
        return { status: 'unreachable' }; // the platform layer swallows its own failures too
      }
      if (load.status === 'error') return { status: 'unreachable' };
      if (load.status === 'empty') return { status: 'empty' };
      try {
        // A snapshot from before the one-time progress reset is exactly as stale as an empty
        // slot: it must never come down over a freshly-reset local save, and the next sync
        // uploads that fresh save over it -- no download, no notice, no conflict. Parsed here
        // rather than through readResetEpoch: a payload that will not even parse must fall
        // through to 'unreadable' below, never get mistaken for an old-epoch snapshot.
        const rawEpoch = (JSON.parse(load.snapshot.data) as Record<string, unknown>).resetEpoch;
        if (typeof rawEpoch !== 'number' || rawEpoch < RESET_EPOCH) return { status: 'empty' };
        // The payload's own savedAtWall is what the winner rule reads, not the slot's
        // metadata: a save written before the field existed arrives as 0 and, by the rule,
        // never wins a tie -- and the notice repeats that 0 so the UI can say "date unknown".
        return { status: 'found', state: deserialize(load.snapshot.data, content) };
      } catch {
        return { status: 'unreadable' };
      }
    };

    /** Takes the cloud's save, keeping every entitlement this device has paid for. */
    const takeCloud = async (cloudState: GameState): Promise<CloudSyncResult> => {
      const mine = get().state.entitlements;
      // A download that lands during pause() must not put the office back to work behind a
      // backgrounded app -- the resume that follows starts the loop with its own baseline.
      // An import is different, and restarts a stopped loop on purpose.
      await adoptState(cloudState, tickTimer !== null);
      // The same never-take-away merge the billing sync uses: a purchase made on this device
      // survives a save that was written before the receipt landed.
      if (mergeRestored(mine)) await get().save();
      // The slot now holds a payload this device is in step with, so the next sync must not
      // report it as a stranger's copy: without this, every download is followed by a
      // "kept your local save" notice on the very next auto sync.
      lastPushedWall = cloudState.savedAtWall;
      set({ cloudNotice: { kind: 'downloaded', summary: summarize(cloudState) } });
      return 'downloaded';
    };

    /** The winner rule: whichever save is further along wins, and the other is replaced. */
    const syncOnce = async (): Promise<CloudSyncResult> => {
      // A download replaces the running file, and each of these four holds a payload that
      // belongs to the file being replaced -- an unclaimed offline report, an unopened
      // requisition, an audit or a cosmic ceremony. Nothing happens and nothing is said; the
      // next auto sync tries again once the player has dealt with what is on screen.
      //
      // Except while the office is still closed: nothing is on screen before `ready`, and
      // the Backlog Report boot itself just queued would otherwise refuse every cold start
      // after a gap -- the exact case a cloud save exists for.
      //
      // Read here rather than passed in by the caller: a boot sync that outlived the boot
      // budget is still running when the office opens, and from that moment it is an
      // ordinary sync that has to obey the guard like any other.
      const cur = get();
      if (cur.ready && (cur.pendingPull || cur.lastAudit || cur.lastCosmic || cur.pendingOffline || cur.pendingVisitor)) return 'none';
      const read = await readCloud();
      // A read that never landed says nothing about the slot, so it changes nothing here: no
      // upload over a copy we could not see, and no notice for what is usually a passing
      // blip on a background sync.
      if (read.status === 'unreachable') return 'error';
      if (read.status === 'unreadable') {
        set({ cloudNotice: { kind: 'error' } });
        return 'error';
      }
      if (read.status === 'empty') return pushLocal();
      const cloudState = read.state;
      const local = get().state;
      if (pickWinner(local, cloudState) === 'cloud') return takeCloud(cloudState);
      // Only a cloud copy some other writer left is worth a notice. The copy this device
      // pushed last is not news, however far the local save has moved on since: the autosave
      // re-stamps `savedAtWall` every few seconds, so comparing stamps alone would nag.
      const ours = lastPushedWall !== 0 && cloudState.savedAtWall === lastPushedWall;
      const differed =
        !ours &&
        (!cloudState.soulsLifetime.eq(local.soulsLifetime) || cloudState.savedAtWall !== local.savedAtWall);
      const pushed = await pushLocal();
      // The local save won the rule but never reached the slot, so the two are still out of
      // step: reporting 'kept-local' here would tell the player a sync succeeded.
      if (pushed === 'error') return 'error';
      if (differed) set({ cloudNotice: { kind: 'kept-local', summary: summarize(cloudState) } });
      return 'kept-local';
    };

    /**
     * Every cloud operation goes through here: it answers 'unavailable' where there is no
     * cloud or nobody signed in, tracks `syncing` for the UI, records the outcome, and never
     * rejects -- a cloud failure is a result, not an exception a caller has to catch.
     */
    const runCloud = async (op: () => Promise<CloudSyncResult>): Promise<CloudSyncResult> => {
      // Resolved once at boot from the plugin's own `isConfigured()`, because the platform
      // probe only ever answers "this is Android" -- it cannot see a build with no Play
      // Games app id, where there is no slot to sync with at all.
      const available = get().cloud.available;
      if (!available) {
        set((cur) => ({ cloud: { ...cur.cloud, available, signedIn: false } }));
        return stampSync('unavailable');
      }
      let signedIn = false;
      try {
        signedIn = await cloudSave.isSignedIn();
      } catch {
        signedIn = false;
      }
      const playerName = signedIn ? await cloudSave.playerName().catch(() => null) : null;
      set((cur) => ({ cloud: { ...cur.cloud, available, signedIn, playerName } }));
      if (!signedIn) return stampSync('unavailable');
      set((cur) => ({ cloud: { ...cur.cloud, syncing: true } }));
      try {
        return stampSync(await op());
      } catch {
        // A cloud save can never break a local one: whatever went wrong, the running file is
        // the one the player keeps playing.
        return stampSync('error');
      } finally {
        set((cur) => ({ cloud: { ...cur.cloud, syncing: false } }));
      }
    };

    /**
     * Single-flight: the caller's operation runs alone, after whatever is already running.
     * Only the newest operation clears the slot, so a queue of two never leaves the second
     * one running unannounced.
     */
    const exclusive = (op: () => Promise<CloudSyncResult>): Promise<CloudSyncResult> => {
      const prior = cloudOp;
      const seq = ++cloudSeq;
      const run = (async (): Promise<CloudSyncResult> => {
        // Waited on, never trusted: a predecessor that rejected is its own caller's problem,
        // and must not wedge every later sync for the rest of the process.
        if (prior) await prior.catch(() => {});
        try {
          return await runCloud(op);
        } finally {
          if (cloudSeq === seq) cloudOp = null;
        }
      })();
      cloudOp = run;
      return run;
    };

    return {
      state: createInitialState({ wall: clock.wall(), mono: clock.mono() }, content),
      rates: computeRates(createInitialState({ wall: 0, mono: 0 }, content), content, 0),
      ready: false,
      audio,
      pendingOffline: null,
      queueLine: '',
      incidents: [],
      memoLine: '',
      lastAudit: null,
      pendingPull: null,
      recentAchievements: [],
      mood: 'ok',
      clockSuspect: false,
      adsReady: false,
      adPending: null,
      products: [],
      purchasePending: null,
      lastCosmic: null,
      cloud: {
        available: cloudSave.available(),
        signedIn: false,
        playerName: null,
        syncing: false,
        lastSyncWall: 0,
        lastResult: 'none',
      },
      cloudNotice: null,
      referralInfo: { available: referral.available(), status: 'idle', code: null, joined: 0 },
      allianceInfo: { available: alliance.available(), status: 'idle', view: null, busy: false },
      caseInfo: { available: caseService.available(), day: '', tally: null, busy: false },
      allianceMembersView: null,
      allianceRankingView: null,
      eventStanding: null,
      rankingAvailable: eventRanking.available(),
      pendingRank: null,
      leaderboardAvailable: gameServices.available() && lifetimeSoulsLeaderboardId() !== null,
      lifetimeBoardAvailable: lifetimeBoard.available(),
      lifetimeBoardView: null,
      eventBoardView: null,
      async loadEventBoard() {
        const ev = get().state.event;
        if (!ev || !eventRanking.board) return false;
        if (ev.earned.gt(0)) await eventRanking.submit(ev.key, ev.earned.toNumber(), gameServices.playerName?.() ?? '');
        const v = await eventRanking.board(ev.key);
        if (v) set({ eventBoardView: v });
        return v !== null;
      },
      async loadLifetimeBoard() {
        const souls = get().state.soulsLifetime;
        if (souls.gt(1)) await lifetimeBoard.submit(souls.log10(), souls.toString(), gameServices.playerName?.() ?? '');
        const v = await lifetimeBoard.view();
        if (v) set({ lifetimeBoardView: v });
        return v !== null;
      },
      pendingVisitor: null,
      pendingPrize: null,
      dismissPrize() { set({ pendingPrize: null }); },
      visitorDueMono: clock.mono() + VISITOR_FIRST_MS,

      boot() {
        if (booting) return booting;
        booting = (async () => {
          // Ads and billing are not on the critical path: the office opens whether or not the
          // networks answer, and each result lands in the store whenever it arrives.
          void (async () => {
            try {
              await ads.init();
            } catch {
              /* no ad SDK: every placement stays closed */
            }
            // Set first, so a boot that has not settled yet draws with ads in the pool;
            // then, once the boot has settled, re-draw a set that was picked without them.
            set({ adsReady: ads.isReady() });
            await booting;
            refreshDailiesForAds();
          })();
          // Game Center (no cloud slot on iOS): it expects to authenticate at launch, so
          // achievements earned before the first leaderboard visit still reach it. On Android
          // the Play Games sign-in rides on the cloud sign-in instead.
          if (gameServices.available() && !cloudSave.available()) void gameServices.signIn().catch(() => false);
          void (async () => {
            try {
              await billing.init();
              set({ products: await billing.products() });
            } catch {
              /* store outage: an empty catalogue, not a broken boot */
            }
            // Ordered after the boot itself: the boot's own set() replaces the whole state,
            // so a merge that landed first would be thrown away. Awaiting the boot promise
            // is safe here — nothing in boot waits on this block.
            await booting;
            // Mid-session renewals (and revocations, which the merge ignores) land through
            // the same never-take-away path as the sync below.
            stopEntitlementUpdates?.();
            stopEntitlementUpdates =
              billing.onUpdate?.((restored) => {
                if (mergeRestored(restored)) void get().save();
              }) ?? null;
            // Runs on every boot, including the one that parked an unreadable save and
            // started a fresh file: Remove Ads and a running membership belong to the
            // account, not to the file that was lost.
            await syncEntitlements();
          })();
          // A fresh id per boot: the forward-jump rule must only ever fire on a resume within
          // this same process, never across a restart where uptime legitimately starts over.
          processId = newProcessId();
          const saved = await storage.get(SAVE_KEY);
          let state = createInitialState({ wall: clock.wall(), mono: clock.mono() }, content);
          let pendingOffline: PendingOffline | null = null;
          let elapsedSec = 0;
          // A fresh file has no gap to assess, so it starts from an honest clock.
          let suspect = false;
          allowRollover = true;
          if (saved) {
            let loaded: GameState | null = null;
            try {
              loaded = deserialize(saved, content);
            } catch (err) {
              console.warn('Unreadable save: keeping a copy at ' + CORRUPT_SAVE_KEY + ' and starting a fresh file.', err);
              await storage.set(CORRUPT_SAVE_KEY, saved);
              // Sticky for the process: nothing this fresh file holds may overwrite a cloud
              // copy that is probably the run the parked save came from.
              parkedCorrupt = true;
            }
            if (loaded) {
              const credited = creditOffline(loaded);
              ({ state, pendingOffline, elapsedSec } = credited);
              // This boot's verdict replaces any earlier one: an 'ok' or 'capped' gap is what
              // clears a flag a previous session set.
              suspect = credited.assessment.suspect;
              allowRollover = credited.assessment.allowRollover;
            }
          }
          // Phone test builds only (.env.testads): every feature open, plenty of currency.
          if (import.meta.env.VITE_TEST_UNLOCKS === '1') state = openEverything(state, content);
          state = { ...state, processId };
          trackSession();
          const r = settle(state, allowRollover);
          const dept = findDepartment(content, r.state.activeDept);
          set((cur) => ({
            state: r.state,
            rates: r.rates,
            pendingOffline,
            queueLine: pick(dept.queue, ''),
            memoLine: pick(memoPool(dept, r.state.fiscalYear, r.state.storySeen), ''),
            recentAchievements: [...cur.recentAchievements, ...r.unlockedAch].slice(0, BOOT_QUEUE_CAP),
            mood: moodAfterGap(pendingOffline, elapsedSec),
            clockSuspect: suspect,
            // What the save remembers of the last sync, so the title screen can say when it
            // was before this boot's own sync has answered.
            cloud: { ...cur.cloud, lastSyncWall: r.state.cloud.lastSyncWall, lastResult: r.state.cloud.lastResult },
          }));
          // Before the unlock gesture, so this one is silent in practice; the resume path is
          // where a Backlog Report is actually heard.
          if (pendingOffline) sfx('report');
          booted = true;
          // Ahead of `ready`: a player who is already signed in must not be handed the local
          // save, play a minute of it, and then watch the cloud copy replace what they just
          // did. The sign-in *prompt* still belongs to a tap on the title screen, never to a
          // boot.
          //
          // One budget for the whole round-trip, not one per call: four serial 15 s call
          // timeouts would be a minute of blank screen. A boot that runs out opens on the
          // local save and lets the first auto sync do the adoption.
          let budget: ReturnType<typeof setTimeout>;
          await Promise.race([
            (async () => {
              // The platform probe only says "Android"; whether this build has a Play Games
              // app id at all is a question only the plugin can answer, and the answer is
              // fixed for the process, so it is asked once and read from the slice after.
              let available = false;
              try {
                available = await cloudSave.isConfigured();
              } catch {
                available = false;
              }
              set((cur) => ({ cloud: { ...cur.cloud, available } }));
              if (!available) return;
              try {
                if (await cloudSave.isSignedIn()) {
                  await get().syncCloud('boot');
                  void syncGameServices();
                }
                else set((cur) => ({ cloud: { ...cur.cloud, signedIn: false } }));
              } catch {
                /* no cloud, no sync: the local save is the save */
              }
            })(),
            new Promise<void>((resolve) => {
              budget = setTimeout(resolve, BOOT_CLOUD_BUDGET_MS);
            }),
            // Cleared when the cloud wins the race, so a boot leaves no timer of its own
            // behind -- a paused app must settle to no pending work at all.
          ]).finally(() => clearTimeout(budget));
          // After the sync, so the loop's tick baseline and autosave belong to whichever
          // file is now running -- a download during boot adopts without restarting a loop
          // that has not started yet.
          startTimers();
          set({ ready: true });
          void get().checkRankPrizes();
          applySoundSettings(get().state);
          // A boot that follows a resume() (the app came back before it had finished booting)
          // finds a suspended context: nothing else would rearm it until the next gesture.
          audio.resume();
          notifications.cancelAll().catch(() => {});
          // Best-effort and off the boot path: a referral failure must not stall the office.
          void referralBoot().catch(() => {});
          // Stamps only count once the store knows which alliance they go to.
          void get().refreshAlliance();
        })();
        return booting;
      },

      async pause() {
        get().stopLoop();
        const s = get().state;
        // Fire-and-forget on both paths: backgrounding must not wait on a network round-trip,
        // and a sync that does not finish before the process is frozen costs nothing.
        audio.suspend();
        // The board would otherwise only move on an audit, which can be days apart.
        submitLifetimeScore(s.soulsLifetime);
        submitEventScore();
        if (s.rivalry.side && s.rivalry.stamps > 0) void pickRivalry().submit(s.rivalry.week, s.rivalry.side, s.rivalry.stamps);
        // Last week's final stamps, in case the week turned before they were sent.
        if (s.rivalry.pending) void pickRivalry().submit(s.rivalry.pending.week, s.rivalry.pending.side, s.rivalry.pending.stamps);
        void get().flushAlliance();
        noteAway();
        await get().save();
        void get().syncCloud('pause').catch(() => {});
        if (s.settings.notifOptIn !== 'yes') return;
        const wall = clock.wall();
        // Boot and resume cancel what is pending, so each pause plans the reminders afresh.
        const items = [];
        const ev = eventNotification(s, content, wall);
        if (ev) items.push({ id: NOTIF_EVENT, ...ev });
        // An office with no staff produces nothing, so an "in-tray full" nudge would be a lie.
        const working = get().rates.soulsPerSec.gt(0);
        // A team coming home: the first one back.
        const back = [...s.missions.active].sort((a, b) => a.endsWall - b.endsWall)[0];
        if (back) items.push({ id: NOTIF_MISSION, atWall: back.endsWall, title: t('notif.missionTitle'), body: t('notif.missionBody', { place: t(`missions.place.${back.place}`) }) });
        // The pet on duty, once any care is ready again (feeding only counts with a treat in hand).
        const pet = petOnDuty(s);
        if (pet) {
          const c = petCare(s, pet.id);
          const ready = Math.min(...CARE_KINDS.filter((k) => k !== 'feed' || s.pets.treats > 0).map((k) => Math.max(wall, c[k] + CARE_MS)));
          items.push({ id: NOTIF_PET, atWall: ready + 60_000, title: t('notif.petTitle', { name: t(`premium.${pet.id}.name`) }), body: t('notif.petBody') });
        }
        if (working) items.push({ id: NOTIF_INTRAY, atWall: wall + offlineCapSeconds(s, content) * 1000, title: t('notif.intrayTitle'), body: t('notif.intrayBody') });
        items.push({
          id: NOTIF_DAILY,
          atWall: nextLocalMidnight(wall) + DAILY_NOTIF_DELAY_MS,
          ...beginnerNotification(s) ?? { title: t('notif.dailyTitle'), body: t('notif.dailyBody') },
        });
        if (s.postcards.nextAtWall > wall) items.push({ id: NOTIF_POSTCARD, atWall: s.postcards.nextAtWall, title: t('notif.postcardTitle'), body: t('notif.postcardBody') });
        // Lapsed-player nudges: each pause pushes them back, so they only fire after real absence.
        items.push({ id: NOTIF_AWAY3, atWall: wall + 3 * 86_400_000, title: t('notif.away3Title'), body: t('notif.away3Body') });
        items.push({ id: NOTIF_AWAY7, atWall: wall + 7 * 86_400_000, title: t('notif.away7Title'), body: t('notif.away7Body') });
        try {
          await notifications.schedule(planReminders(items, wall));
        } catch {
          /* native scheduling is best-effort */
        }
      },

      resume() {
        if (!booted) return get().boot();
        if (resuming) return resuming;
        resuming = (async () => {
          try {
            trackSession();
            const { state, pendingOffline, elapsedSec, assessment } = creditOffline(get().state);
            // A resume can only raise suspicion; only a boot clears it. The rollover gate
            // follows the same one-way rule, under its own name.
            const suspect = get().clockSuspect || assessment.suspect;
            allowRollover = allowRollover && assessment.allowRollover;
            const r = settle(state, allowRollover);
            set((cur) => ({
              state: r.state,
              rates: r.rates,
              ...(pendingOffline ? { pendingOffline } : {}),
              // Capped exactly as on boot: a resume after a week away crosses the same pile
              // of triggers, and the rest are already recorded as seen, so they are filed
              // silently rather than shown one modal at a time.
              recentAchievements: [...cur.recentAchievements, ...r.unlockedAch].slice(0, BOOT_QUEUE_CAP),
              mood: moodAfterGap(pendingOffline, elapsedSec),
              clockSuspect: suspect,
            }));
            notifications.cancelAll().catch(() => {});
            audio.resume();
            if (pendingOffline) sfx('report');
            // The player may have switched Play Games accounts while away: a sync re-reads
            // who is signed in and lets the winner rule sort the two desks out.
            if (get().cloud.available) void get().syncCloud('auto').catch(() => {});
            set({ adsReady: ads.isReady() });
            refreshDailiesForAds();
            startTimers();
            // After the set above, never before it: a resume replaces the whole state too.
            await syncEntitlements();
            await get().save();
          } finally {
            resuming = null;
          }
        })();
        return resuming;
      },

      stamp(combo = 1) {
        const s = get().state;
        // The stamp step hands over to "hire Dave" only once Dave is affordable; asking for a
        // hire the button refuses left first-launch players with nothing to do but Skip.
        const golden = random() < GOLDEN_ODDS;
        const next = stampRivalry(click(s, content, clock.wall(), golden ? GOLDEN_MULT : 1), clock.wall());
        const canHire = canAfford(staffBulkCost(content.departments[0].staff[0], 0, 1), next.kc);
        apply(withTraining(next, s.onboarding.trainingStep === 0 && canHire ? 1 : 0), { mood: 'ok' });
        sfx(golden ? 'golden' : 'stamp');
        if (combo >= 5) sfx('combo', Math.min(2, 1 + combo * 0.04));
        countAllianceStamp();
        return { golden };
      },
      hire(staffId, mode) {
        const s = get().state;
        const next = buyStaff(s, content, staffId, mode);
        // Only a hire that actually happened counts: an unaffordable tap leaves the state
        // untouched, and training with it.
        apply(withTraining(next, next !== s && s.onboarding.trainingStep === 1 ? 2 : 0));
        if (next !== s) sfx('hire');
      },
      activeEvent() { return activeEventEngine(content, clock.wall(), forceEvent); },
      eventStamp(combo = 1) {
        const occ = get().activeEvent();
        if (!occ) return;
        apply(stampEvent(get().state, content, occ, clock.wall()));
        sfx('stamp');
        if (combo >= 5) sfx('combo', Math.min(2, 1 + combo * 0.04));
        countAllianceStamp();
      },
      startRush() {
        const s = get().state;
        if (!rushAvailable(s.rush, clock.wall())) return false;
        rushLive = true;
        apply({ ...s, rush: startRound(s.rush, clock.wall()) });
        return true;
      },
      finishRush(points) {
        const none = { souls: new Decimal(0), kc: new Decimal(0) };
        if (!rushLive) return none;
        rushLive = false;
        const { rates } = get();
        const pay = rushPayout(points, Decimal.max(rates.soulsPerSec, rates.clickPower), rates.kcPerSec);
        apply(unlockDepartments(addSouls(get().state, pay.souls, pay.kc), content));
        return pay;
      },
      buyEventStaff(staffId, mode) {
        const occ = get().activeEvent();
        const s = get().state;
        if (!occ) return;
        const next = buyEventStaffEngine(s, content, occ, staffId, mode);
        if (next === s) return;
        apply(next);
        sfx('hire');
        void get().save();
      },
      claimEventTier(index) {
        const occ = get().activeEvent();
        const s = get().state;
        if (!occ) return;
        const { state: next, prize } = claimEventTierPrize(s, content, occ, index);
        if (!prize) return;
        apply(next, prize.kind === 'card' ? { pendingPull: prize.extra ? [prize.result, prize.extra] : [prize.result] } : { pendingPrize: prize });
        track('event_tier_claimed', { event: occ.kind === 'weekly' ? 'weekly' : occ.id, theme: occ.id, tier: index });
        if (prize.kind !== 'card') sfx('achievement'); // a card gets the reveal's own stamp and sting
        void get().save();
      },
      claimEventMission(id) {
        const ev = get().state.event;
        const r = claimEventMissionEngine(get().state, id);
        if (!ev || !r.amount) return;
        apply(r.state, { pendingPrize: { kind: 'eventVouchers', pool: eventPool(ev.key), amount: r.amount } });
        track('event_mission_claimed', { mission: id });
        sfx('achievement');
        void get().save();
      },
      openPostcard() {
        const s = get().state;
        const r = openPostcardEngine(s.postcards);
        if (!r) return null;
        let next: GameState = { ...s, postcards: r.state };
        next = addSouls(next, postcardSouls(get().rates.soulsPerSec, s.soulsLifetime), new Decimal(0));
        for (const m of r.milestones) {
          next = grantVouchersExact(next, m.vouchers);
          track('album_milestone', { cards: m.at });
        }
        apply(next);
        track('postcard_open', { card: r.id, is_new: r.isNew ? 1 : 0, album: r.state.collected.length });
        sfx('achievement');
        void get().save();
        return r.id;
      },
      startMission(slot, cards) {
        const s = get().state;
        if (get().clockSuspect) return false;
        const next = startMissionEngine(s, content, slot, cards, clock.wall());
        if (next === s) return false;
        apply(next);
        track('mission_start', { slot, team: cards.length });
        sfx('equip');
        void get().save();
        return true;
      },
      collectMission(slot) {
        if (get().clockSuspect) return null;
        const r = collectMissionEngine(get().state, content, slot, clock.wall(), get().rates.soulsPerSec);
        if (!r) return null;
        let next = addSouls(r.state, r.reward.souls, new Decimal(0));
        if (r.reward.vouchers) next = grantVouchersExact(next, r.reward.vouchers);
        apply(next);
        track('mission_collect', { slot, vouchers: r.reward.vouchers });
        sfx('achievement');
        void get().save();
        return r.reward;
      },
      recallMission(slot) {
        const next = recallMissionEngine(get().state, slot);
        if (next === get().state) return;
        apply(next);
        track('mission_recall', { slot });
        void get().save();
      },
      adoptPet() {
        const next = adoptPetEngine(get().state);
        if (next === get().state) return;
        apply(next);
        track('pet_adopt', {});
        sfx('achievement');
        void get().save();
      },
      carePet(id, kind) {
        const s = get().state;
        if (get().clockSuspect) return false;
        const next = givePetCare(s, id, kind, clock.wall());
        if (next === s) return false;
        const level = petLevel(next, id).level;
        const up = level > petLevel(s, id).level;
        apply(next);
        track('pet_care', { pet: id, kind, level });
        sfx(up ? 'achievement' : 'equip');
        void get().save();
        return true;
      },
      seatCard(cardId, desk) {
        const next = seatCardEngine(get().state, cardId, desk);
        if (next === get().state) return;
        apply(next);
        sfx('equip');
        void get().save();
      },
      clearDesks() {
        apply({ ...get().state, seats: initialSeats() });
        void get().save();
      },
      promote(cardId) {
        const s = get().state;
        const next = promoteCard(s, content, cardId);
        if (next === s) return false;
        apply(next);
        track('card_promoted', { card: cardId });
        sfx('achievement');
        void get().save();
        return true;
      },
      pickPaper(kind) {
        if (get().clockSuspect) return null;
        const r = pickPaperEngine(get().state, kind, clock.wall(), get().rates.soulsPerSec);
        if (!r) return null;
        let next = addSouls(r.state, r.reward.souls, new Decimal(0));
        if (r.reward.vouchers) next = grantVouchersExact(next, r.reward.vouchers);
        apply(next);
        track('paper_pick', { kind });
        sfx('achievement');
        void get().save();
        return r.reward;
      },
      chooseSide(side) {
        const next = chooseSideEngine(get().state, side, clock.wall());
        if (next === get().state) return;
        apply(next);
        track('rivalry_side', { side });
        void get().save();
      },
      claimRivalry(winner) {
        const r = claimRivalryEngine(rollRivalry(get().state, clock.wall()), winner);
        apply(r.state);
        track('rivalry_claim', { vouchers: r.vouchers });
        if (r.vouchers) sfx('achievement');
        void get().save();
        return r.vouchers;
      },
      openChest(index) {
        const r = openChestEngine(get().state, index, clock.wall());
        if (!r.tier) return false;
        apply(r.state);
        track('ad_chest_open', { tier: index });
        sfx('achievement');
        void get().save();
        return true;
      },
      claimBeginner(day) {
        const r = claimBeginnerEngine(get().state, content, day);
        if (!r.reward) return;
        const reward = r.reward;
        apply(r.state, r.card ? { pendingPull: [r.card] } : reward.type !== 'card' ? { pendingPrize: { kind: reward.type, amount: reward.amount } } : {});
        track('beginner_claimed', { day });
        // Day 2 and day 7 hand out the guaranteed cards: the happiest beats of a new player's week.
        if (day === 2 || day === 7) setTimeout(() => get().askReview(`beginner_${day}`), 2500);
        if (!r.card) sfx('achievement');
        void get().save();
      },
      claimLogin() {
        const r = claimLoginEngine(get().state);
        if (!r.reward) return;
        const { type, amount } = r.reward;
        apply(r.state, { pendingPrize: type === 'eventVouchers' ? { kind: 'eventVouchers', pool: 'weekly', amount } : { kind: type, amount } });
        track('login_claimed', { day: get().state.login.day || 7 });
        sfx('achievement');
        void get().save();
      },
      pullEvent(count) {
        const occ = get().activeEvent();
        if (!occ) return;
        const r = pullEventEngine(get().state, content, occ, count, get().rates.kcPerSec);
        if (!r.results.length) return;
        apply(r.state, { pendingPull: r.results });
        sfx('pull');
        const best = (['executive', 'senior', 'fulltime', 'temp'] as const).find((rar) => r.results.some((x) => x.rarity === rar)) ?? 'temp';
        track('gacha_pull', { banner: occ.id, count, best });
        void get().save();
      },
      upgrade(upgradeId) {
        const s = get().state;
        const next = buyUpgrade(s, content, upgradeId);
        apply(next);
        if (next !== s) sfx('upgrade');
      },
      setActiveDept(deptId) {
        const s = get().state;
        if (!s.deptsUnlocked.includes(deptId)) return;
        const dept = findDepartment(content, deptId);
        set({ state: { ...s, activeDept: deptId }, queueLine: pick(dept.queue, ''), memoLine: pick(memoPool(dept, s.fiscalYear, s.storySeen), '') });
      },
      dismissOffline() {
        const p = get().pendingOffline;
        if (p) track('offline_reward_claimed', { doubled: 0, minutes: Math.round(p.creditedSec / 60) });
        set({ pendingOffline: null });
      },
      async save() {
        // Stamped here, once, immediately before the bytes are written: `savedAtWall` is what
        // the cloud winner rule reads to break a tie, so it has to mean "when this exact
        // payload was written" and nothing looser. A save code carries no stamp of its own.
        const s = { ...withClocks(get().state), savedAtWall: clock.wall() };
        set({ state: s });
        await storage.set(SAVE_KEY, serialize(s));
      },
      stopLoop() {
        if (tickTimer) clearInterval(tickTimer);
        if (saveTimer) clearInterval(saveTimer);
        tickTimer = null;
        saveTimer = null;
      },
      tapIncident(id) {
        const inc = get().incidents.find((i) => i.id === id);
        if (!inc) return null;
        if (inc.taps + 1 < inc.need) {
          set({ incidents: get().incidents.map((i) => (i.id === id ? { ...i, taps: i.taps + 1 } : i)) });
          return { done: false, souls: new Decimal(0) };
        }
        const s = get().state;
        // Paid at the unpenalized rate; souls and KC only, never vouchers, seals or event points.
        const rates = computeRates(s, content, clock.wall());
        const pay = incidentReward(rates.soulsPerSec, rates.kcPerSec, s.soulsLifetime);
        apply(unlockDepartments(addSouls(s, pay.souls, pay.kc), content), { incidents: get().incidents.filter((i) => i.id !== id) });
        track('incident_fixed', { kind: inc.kind, age_s: Math.round((clock.mono() - inc.spawnedMono) / 1000) });
        repFixed++;
        return { done: true, souls: pay.souls };
      },
      respondComplaint(n) {
        const s = get().state;
        const next = respondTo(s.reputation, n, Math.floor(Math.random() * REPLY_COUNT));
        if (next === s.reputation) return false;
        apply({ ...s, reputation: next });
        track('complaint_responded');
        trackTier(s.reputation.score, next.score);
        return true;
      },
      rotateQueue() {
        const dept = findDepartment(content, get().state.activeDept);
        set({ queueLine: pick(dept.queue, get().queueLine) });
      },
      rotateMemo() {
        const s = get().state;
        const dept = findDepartment(content, s.activeDept);
        set({ memoLine: pick(memoPool(dept, s.fiscalYear, s.storySeen), get().memoLine) });
      },
      audit() {
        if (!canFileAudit(get().state, clock.wall())) return;
        const r = fileAudit(get().state, content, clock.wall());
        const dept = findDepartment(content, r.state.activeDept);
        // Through `apply`, like every other write: filing the audit is what satisfies the
        // "file N audits" achievement and the story beats keyed to the fiscal year, so they
        // have to unlock in this same call rather than waiting for the next tick to notice.
        const audited = stampMilestone(r.state, clock.wall());
        apply(get().clockSuspect ? audited : mailPostcardAfterAudit(audited, clock.wall()), {
          lastAudit: { sealsGained: r.sealsGained, fiscalYear: r.fiscalYear },
          queueLine: pick(dept.queue, ''),
          memoLine: pick(memoPool(dept, r.state.fiscalYear, r.state.storySeen), ''),
          // The run those souls belonged to no longer exists; showing the Overnight Backlog
          // Report after the reset would offer to double income into a wiped office.
          pendingOffline: null,
        });
        sfx('audit');
        track('level_up', { level: r.fiscalYear, character: 'office' });
        void qualifyReferral().catch(() => {});
        submitLifetimeScore(get().state.soulsLifetime);
        void get().save();
      },
      dismissAudit() {
        set({ lastAudit: null });
        if (shouldAskForReview(get().state.stats.audits)) get().askReview('audit');
      },
      expediteAudit() {
        const next = expediteAuditEngine(get().state, clock.wall());
        if (next === get().state) return;
        apply(next);
        get().audit();
      },
      buyPerk(perkId) { apply(buyPerkAction(get().state, content, perkId)); },
      upgradePerk(perkId) {
        const next = upgradePerkEngine(get().state, content, perkId);
        if (next === get().state) return;
        apply(next);
        track('perk_upgraded', { perk: perkId, level: next.perkLevels[perkId] });
      },
      pull(count) {
        const r = pullEngine(get().state, content, count, get().rates.kcPerSec);
        if (r.results.length) {
          apply(r.state, { pendingPull: r.results });
          sfx('pull');
          const best = (['executive', 'senior', 'fulltime', 'temp'] as const).find((rar) => r.results.some((x) => x.rarity === rar)) ?? 'temp';
          track('gacha_pull', { banner: 'normal', count, best });
        }
      },
      dismissPull() {
        const pulled = get().pendingPull;
        set({ pendingPull: null });
        if (pulled?.some((r) => r.rarity === 'executive')) get().askReview('executive');
      },
      askReview(reason) {
        const s = get().state;
        const wall = clock.wall();
        if (!reviewAllowed(s.review, wall)) return;
        set({ state: { ...s, review: { asks: s.review.asks + 1, lastWall: wall } } });
        track('review_prompt', { reason });
        void requestReview();
        void get().save();
      },
      exchange(cardId) {
        const r = exchangeCardEngine(get().state, content, cardId, get().rates.kcPerSec);
        if (!r.result) return null;
        apply(r.state);
        return r.result;
      },
      equip(cardId) {
        const s = get().state;
        const next = equipCard(s, content, cardId);
        apply(next);
        if (next !== s) sfx('equip');
      },
      unequip(cardId) { apply(unequipCard(get().state, cardId)); },
      setPremium(id, slot = 'premium') {
        const next = equipPremium(get().state, id, slot);
        if (next === get().state) return;
        apply(next);
        void get().save();
      },
      claimDaily(taskId) {
        const r = claimDailyEngine(get().state, content, taskId, get().rates.kcPerSec);
        apply(r.state);
      },
      skipDaily(taskId) { apply(skipDailyEngine(get().state, content, taskId)); },
      writeOffDaily(taskId) {
        const st = get().state;
        const def = content.dailies.find((d) => d.id === taskId);
        if (def?.kind !== 'upgrades') return;
        const left = upgradeLevelsLeft(st, content);
        const done = st.stats.upgradesBought - st.dailies.baseline.upgradesBought;
        if (left >= def.target - done) return;
        apply(skipDailyFree(st, content, taskId));
      },
      clearAchievementToast() { set((cur) => ({ recentAchievements: cur.recentAchievements.slice(1) })); },
      async setNotifOptIn(v) {
        let notifOptIn: Settings['notifOptIn'] = 'no';
        if (v === 'yes') {
          const granted = await notifications.requestPermission();
          notifOptIn = granted ? 'yes' : 'no';
        }
        apply({ ...get().state, settings: { ...get().state.settings, notifOptIn } });
        await get().save();
      },
      setSound(flags) {
        const settings = { ...get().state.settings, ...flags };
        apply({ ...get().state, settings });
        applySoundSettings(get().state);
        void get().save();
      },
      shouldAskNotifications() {
        const s = get().state;
        return s.settings.notifOptIn === 'unasked' && clock.wall() - s.firstSeenWallClock >= ASK_NOTIF_AFTER_MS;
      },

      canWatch(placement) {
        if (!get().adsReady) return false;
        // Every placement's allowance is keyed to a day or a wall-clock cooldown, so a clock
        // that cannot be trusted can farm all four. Closed until an honest boot clears it.
        if (get().clockSuspect) return false;
        const s = get().state;
        const wall = clock.wall();
        switch (placement) {
          case 'offline-double':
            // Nothing to double once the Backlog Report has been dismissed or claimed.
            return get().pendingOffline !== null;
          case 'overtime-boost':
            return s.adState.boostCooldownUntilWall <= wall;
          case 'free-pull':
            return s.adState.freePullDate !== dayKey(wall);
          case 'daily-skip':
            return s.adState.dailySkipDate !== dayKey(wall);
          case 'visitor':
            return get().pendingVisitor !== null;
          case 'rush-round':
            // Once per break: the break is named by its own deadline.
            return !rushAvailable(s.rush, wall) && s.adChest.rushFor !== s.rush.cooldownUntil;
          case 'pet-care':
            return !!petOnDuty(s) && adChestToday(s, wall).petN < PET_AD_PER_DAY
              && CARE_KINDS.some((k) => careWait(s, petOnDuty(s)!.id, k, wall) > 0);
          case 'paper-extra':
            // Union members already have the second pick for free.
            return !paperAdUsed(s, wall) && paperAllowed(s, wall) < 2;
          case 'rivalry-double': {
            const r = rollRivalry(s, wall).rivalry;
            return !!r.side && adChestToday(s, wall).rivalryN < RIVALRY_AD_PER_DAY;
          }
          default:
            return false;
        }
      },

      async watchAd(placement, taskId) {
        // Single-flight across every placement: two ads in flight would each check the gate
        // before either had spent it.
        if (get().adPending) return 'unavailable';
        if (!get().canWatch(placement)) return 'unavailable';
        // Checked before the ad plays: nobody watches thirty seconds for a reward that has
        // nowhere to land.
        if (placement === 'daily-skip' && !taskId) return 'unavailable';
        let result: AdResult;
        set({ adPending: placement });
        try {
          result = await ads.showRewarded(placement);
        } catch {
          return 'unavailable';
        } finally {
          set({ adPending: null });
        }
        track('reward_ad', { placement, result });
        if (result !== 'rewarded') return result;

        // An ad is thirty seconds the device clock could be nudged through, and a placement's
        // allowance is spent against the day it is granted on. Re-assess the gap, then ask
        // canWatch again on the fresh state — not a raw read of the flag that was true when
        // the ad started — so a midnight crossed mid-ad cannot spend two days of one placement.
        const s = get().state;
        const assessment = assessGap(
          { lastSeenWallClock: s.lastSeenWallClock, uptimeAtSave: s.uptimeAtSave, processId: s.processId },
          { wall: clock.wall(), mono: clock.mono(), processId },
        );
        if (assessment.suspect) set({ clockSuspect: true });
        if (!assessment.allowRollover) allowRollover = false;
        if (!get().canWatch(placement)) return 'unavailable';

        const wall = clock.wall();
        const today = dayKey(wall);
        const base = get().state;
        let next: GameState = countAd({ ...base, stats: { ...base.stats, adsWatched: base.stats.adsWatched + 1 } }, wall,
          placement === 'pet-care' ? 'petN' : placement === 'rivalry-double' ? 'rivalryN' : undefined);
        let extra: Partial<GameStore> = {};
        switch (placement) {
          case 'offline-double': {
            const p = get().pendingOffline;
            if (p) {
              next = unlockDepartments(addSouls(next, p.souls, p.kc), content);
              extra = { pendingOffline: null };
              track('offline_reward_claimed', { doubled: 1, minutes: Math.round(p.creditedSec / 60) });
            }
            break;
          }
          case 'overtime-boost':
            next = {
              ...next,
              boostUntilWall: wall + BOOST_AD_DURATION_MS,
              adState: { ...next.adState, boostCooldownUntilWall: wall + BOOST_AD_COOLDOWN_MS },
            };
            break;
          case 'free-pull': {
            const r = pullEngine(next, content, 1, get().rates.kcPerSec, { free: true });
            next = { ...r.state, adState: { ...r.state.adState, freePullDate: today } };
            extra = { pendingPull: r.results };
            break;
          }
          case 'daily-skip': {
            // A task that turned out to be finished (or unknown) costs the player the ad but
            // not the day's write-off, so they can still spend one on a task that needs it.
            const skipped = skipDailyFree(next, content, taskId as string);
            if (skipped !== next) next = { ...skipped, adState: { ...skipped.adState, dailySkipDate: today } };
            break;
          }
          case 'rush-round':
            // One more round now; that round starts the next break as usual.
            next = { ...next, rush: { rounds: RUSH_ROUNDS - 1, cooldownUntil: 0 }, adChest: { ...next.adChest, rushFor: base.rush.cooldownUntil } };
            break;
          case 'pet-care': {
            const pet = petOnDuty(next);
            if (pet) {
              const c = petCare(next, pet.id);
              next = { ...next, pets: { ...next.pets, care: { ...next.pets.care, [pet.id]: { ...c, feed: 0, brush: 0, walk: 0 } } } };
            }
            break;
          }
          case 'paper-extra':
            next = grantPaperAd(next, wall);
            break;
          case 'rivalry-double':
            next = grantRivalryDouble(rollRivalry(next, wall), wall);
            break;
          case 'visitor': {
            const v = get().pendingVisitor;
            if (v) {
              next = v.from === 'angel' ? addSouls(next, new Decimal(0), v.kc.mul(VISITOR_AD_MULT)) : { ...next, vouchers: next.vouchers + VISITOR_DEAL_AD_VOUCHERS };
              extra = { pendingVisitor: null };
            }
            break;
          }
        }
        apply(next, extra);
        track('ad_rewarded', { placement });
        void get().save();
        return 'rewarded';
      },

      async buy(id) {
        // One flow at a time: a second checkout sheet over the first is a double charge
        // waiting to happen.
        if (get().purchasePending) return 'error';
        // Eligibility is decided before the player is charged, never after.
        if (id === 'starter_pack' && !starterPackEligible(get().state, clock.wall())) return 'error';
        if (id.startsWith('milestone_') && !milestoneOpen(get().state, id, clock.wall())) return 'error';
        if (id === 'travel_agent' && get().state.entitlements.travelAgent) return 'error';
        // A pet bundle whose pets are all owned already would charge for nothing but vouchers.
        const bundle = petBundle(id);
        if (bundle && bundle.pets.every((p) => ownsPremium(get().state, p))) return 'error';
        if (id === 'weekly_pass' || id === 'holiday_pass') {
          const ev = get().state.event;
          if (!ev || ev.pass || eventPool(ev.key) !== (id === 'weekly_pass' ? 'weekly' : 'special')) return 'error';
        }
        set({ purchasePending: id });
        let result: PurchaseResult;
        try {
          result = await billing.purchase(id);
        } catch {
          result = 'error';
        } finally {
          set({ purchasePending: null });
        }
        if (result !== 'ok') return result;
        apply(applyPurchase(get().state, content, id, clock.wall(), get().rates.kcPerSec));
        track('iap_purchased', { item: id });
        void get().save();
        return 'ok';
      },

      async restorePurchases() {
        let restored: Restored;
        try {
          restored = await billing.restore();
        } catch {
          return 'error';
        }
        mergeRestored(restored);
        await get().save();
        // Reported on what the store said this account owns, not on whether the merge moved
        // anything: restoring onto a device that already holds everything is still a success.
        const owns = restored.removeAds || restored.unionUntilWall > 0 || restored.starterPackBought || !!restored.premiumProducts?.length || !!restored.travelAgent;
        return owns ? 'ok' : 'none';
      },

      cosmic() {
        if (!canCosmic(get().state)) return;
        const r = fileCosmic(get().state, content, clock.wall());
        const dept = findDepartment(content, r.state.activeDept);
        // Settles for the same reason the Audit does: the cosmic-count achievement belongs
        // to the filing that earned it.
        apply(r.state, {
          lastCosmic: { pointsGained: r.pointsGained },
          queueLine: pick(dept.queue, ''),
          memoLine: pick(memoPool(dept, r.state.fiscalYear, r.state.storySeen), ''),
          // The run those souls belonged to is gone, exactly as after an Audit.
          pendingOffline: null,
        });
        track('cosmic_filed', { points: r.pointsGained });
        void get().save();
      },
      dismissCosmic() { set({ lastCosmic: null }); },
      visitorDue() {
        const g = get();
        const ob = g.state.onboarding;
        return g.ready && clock.mono() >= g.visitorDueMono && ob.memosSeen && ob.trainingStep >= TRAINING_DONE
          && !(g.pendingVisitor || g.pendingPull || g.lastAudit || g.lastCosmic || g.pendingOffline);
      },
      openVisitor() {
        if (!get().visitorDue()) return;
        const letter: VisitorLetter = Math.random() < VISITOR_ANGEL_SHARE
          ? { from: 'angel', kc: Decimal.max(get().rates.kcPerSec.mul(VISITOR_KC_SECONDS), VISITOR_MIN_KC).floor() }
          : { from: 'devil' };
        set({ pendingVisitor: letter, visitorDueMono: clock.mono() + VISITOR_EVERY_MS });
      },
      missVisitor() { set({ visitorDueMono: clock.mono() + VISITOR_EVERY_MS }); },
      claimVisitor() {
        const v = get().pendingVisitor;
        if (!v) return;
        const s = get().state;
        apply(v.from === 'angel' ? addSouls(s, new Decimal(0), v.kc) : { ...s, vouchers: s.vouchers + VISITOR_DEAL_VOUCHERS }, { pendingVisitor: null });
        track('visitor_claimed', { from: v.from });
      },
      declineVisitor() { set({ pendingVisitor: null }); },
      buyClause(clauseId) { apply(buyClauseEngine(get().state, content, clauseId)); },

      async openLeaderboard() {
        const board = lifetimeSoulsLeaderboardId();
        if (!board || !gameServices.available()) return false;
        if (!gameServices.isSignedIn() && !(await get().signInGameServices())) return false;
        await gameServices.submitScore(board, lifetimeSoulsScore(get().state.soulsLifetime)).catch(() => {});
        return gameServices.showLeaderboard(board);
      },
      async openEventLeaderboard() {
        const occ = get().activeEvent();
        const board = occ && eventLeaderboardId(occ);
        if (!board || !gameServices.available()) return false;
        if (!gameServices.isSignedIn() && !(await get().signInGameServices())) return false;
        submitEventScore();
        return gameServices.showLeaderboard(board);
      },
      async signInGameServices() {
        // One prompt, one sign-in: where there is a cloud slot, the cloud sign-in owns the
        // Play Games dialog and mirrors it into the achievement client itself.
        if (get().cloud.available) return (await get().signInCloud()) === 'ok';
        try {
          return await gameServices.signIn();
        } catch {
          return false;
        }
      },

      async changeAccount() {
        await cloudSave.openAccountSettings();
      },

      async signInCloud() {
        if (!get().cloud.available) {
          set((cur) => ({ cloud: { ...cur.cloud, available: false, signedIn: false } }));
          return 'unavailable';
        }
        let result: SignInResult;
        try {
          result = await cloudSave.signIn();
        } catch {
          // A plugin that throws is a cloud that is not there, and the slice has to say so
          // exactly as the branch above does -- the title screen reads it, not the result.
          set((cur) => ({ cloud: { ...cur.cloud, available: false, signedIn: false } }));
          return 'unavailable';
        }
        if (result !== 'ok') return result;
        set((cur) => ({ cloud: { ...cur.cloud, signedIn: true } }));
        await get().syncCloud('signin');
        // Both sit on the same Play Games client, so this costs no second prompt; it is what
        // lets achievements and the leaderboard mirror for a player who signed in for saves.
        await syncGameServices();
        return 'ok';
      },

      syncCloud() {
        // The reason a caller gives is not acted on -- every sync runs the same winner rule.
        // It names the call site at the boundary, which is where a diagnostic would read it.
        // A second sync joins the one already running rather than queueing behind it: both
        // callers want the same answer.
        if (cloudOp) return cloudOp;
        return exclusive(syncOnce);
      },

      uploadLocal() {
        // The player's own override: no winner rule, whatever the cloud holds is replaced.
        // The clock and parked-save refusals still stand -- they are about this device's
        // save being untrustworthy, which no button can vouch for.
        return exclusive(async () => {
          const result = await pushLocal();
          // The one place an upload is worth a notice: the player asked for it, so they are
          // owed a receipt -- including when the answer is no. Every other upload is
          // background housekeeping. Here 'none' can only be a refusal: an override has no
          // winner rule to decline.
          if (result === 'uploaded') set({ cloudNotice: { kind: 'uploaded', summary: summarize(get().state) } });
          if (result === 'none') set({ cloudNotice: { kind: 'refused' } });
          return result;
        });
      },

      restoreCloud() {
        return exclusive(async () => {
          const read = await readCloud();
          if (read.status === 'unreachable') return 'error';
          if (read.status === 'unreadable') {
            set({ cloudNotice: { kind: 'error' } });
            return 'error';
          }
          if (read.status === 'empty') return 'none';
          return takeCloud(read.state);
        });
      },

      dismissCloudNotice() { set({ cloudNotice: null }); },

      async refreshEventStanding() {
        const ev = get().state.event;
        if (!ev || !eventRanking.available()) return;
        if (ev.earned.gt(0)) await eventRanking.submit(ev.key, ev.earned.toNumber());
        const s = await eventRanking.standing(ev.key);
        if (get().state.event?.key === ev.key) set({ eventStanding: s && s !== 'none' ? s : null });
      },

      async checkRankPrizes() {
        const p = get().state.rankPending[0];
        if (!p || get().pendingRank) return;
        let standing: Standing | null = null;
        if (eventRanking.available()) {
          const s = await eventRanking.standing(p.key);
          if (s === null) return; // unreachable: ask again on the next launch or rollover
          standing = s === 'none' ? null : s;
        }
        if (get().pendingRank || get().state.rankPending[0]?.key !== p.key) return;
        const prize = prizeFor(p.special ? 'special' : 'weekly', standing?.rank ?? null, standing?.total ?? 0);
        set({ pendingRank: { ...p, standing, prize } });
      },

      collectRankPrize() {
        const pr = get().pendingRank;
        if (!pr) return;
        apply(payRankPrize(get().state, pr.key, pr.prize), { pendingRank: null });
        sfx('achievement');
        track('event_rank_prize', { event: pr.key, rank: pr.standing?.rank ?? 0 });
        void get().save();
        void get().checkRankPrizes();
      },

      async refreshReferral() {
        if (!referral.available()) return;
        set((cur) => ({ referralInfo: { ...cur.referralInfo, status: 'loading' } }));
        const [code, joined] = await Promise.all([referral.myCode(), referral.countJoined()]);
        set((cur) => ({
          referralInfo: {
            ...cur.referralInfo,
            status: code !== null && joined !== null ? 'ready' : 'error',
            code: code ?? cur.referralInfo.code,
            joined: joined ?? cur.referralInfo.joined,
          },
        }));
      },
      async shareInvite() {
        const code = get().referralInfo.code;
        if (!code) return false;
        const ok = await sharer.share(`${INVITE_PITCH}\n${referralLink(code)}`);
        if (!ok) return false;
        track('share', { method: 'system', content_type: 'invite' });
        // Once ever: grantShareReward hands the state back untouched on a repeat share.
        const s = get().state;
        const next = grantShareReward(s);
        if (next !== s) {
          apply(next);
          void get().save();
        }
        return true;
      },
      claimReferralTier(friends) {
        const s = get().state;
        const next = claimTier(s, friends, get().referralInfo.joined);
        if (next === s) return;
        apply(next);
        track('referral_tier_claimed', { tier: friends });
        void get().save();
      },

      async refreshAlliance() {
        if (!alliance.available()) return;
        // A refresh sends what is pending first, so the total it reads includes this player's stamps.
        await get().flushAlliance();
        if (!get().allianceInfo.view) setAlliance({ status: 'loading' });
        const r = await alliance.mine();
        if (r === null) setAlliance({ status: get().allianceInfo.view ? 'ready' : 'error' });
        else if (r === 'none') setAlliance({ status: 'none', view: null });
        else {
          if (!get().allianceInfo.view) allianceFlushMono = clock.mono();
          setAlliance({ status: 'ready', view: r });
        }
      },
      async joinRandomAlliance() {
        return (await joinWith(() => alliance.joinRandom(gameServices.playerName?.() ?? ''), 'random')) === 'ok';
      },
      async createAlliance() {
        return (await joinWith(() => alliance.create(gameServices.playerName?.() ?? ''), 'create')) === 'ok';
      },
      async joinAllianceByCode(raw) {
        const code = normalizeAllianceCode(raw);
        if (!code) return 'invalid';
        return joinWith(() => alliance.joinByCode(code, gameServices.playerName?.() ?? ''), 'code');
      },
      async leaveAlliance() {
        if (get().allianceInfo.busy) return false;
        await get().flushAlliance();
        setAlliance({ busy: true });
        const ok = await alliance.leave();
        if (ok) {
          alliancePending = 0;
          track('alliance_left');
        }
        setAlliance(ok ? { busy: false, status: 'none', view: null } : { busy: false });
        set(ok ? { allianceMembersView: null } : {});
        return ok;
      },
      flushAlliance() {
        if (allianceFlushing) return allianceFlushing;
        if (alliancePending <= 0 || !get().allianceInfo.view) return Promise.resolve();
        allianceFlushMono = clock.mono();
        const n = alliancePending;
        allianceFlushing = (async () => {
          try {
            const r = await alliance.contribute(n, gameServices.playerName?.() ?? '');
            if (!r) return; // kept for the next flush
            alliancePending = Math.max(0, alliancePending - r.consumed);
            const view = get().allianceInfo.view;
            if (view) setAlliance({ view: { ...view, week: allianceWeek(clock.wall()), stamps: r.stamps } });
          } finally {
            allianceFlushing = null;
          }
        })();
        return allianceFlushing;
      },
      claimAllianceTier(index) {
        const view = get().allianceInfo.view;
        const week = allianceWeek(clock.wall());
        // Only a total read for this very week pays; last week's leftovers cannot be claimed.
        if (!view || view.week !== week) return;
        const s = get().state;
        const next = claimAllianceTierEngine(s, index, week, view.stamps);
        if (next === s) return;
        apply(next);
        sfx('achievement');
        track('alliance_tier_claimed', { tier: index });
        void get().save();
      },
      async loadAllianceMembers() {
        await get().flushAlliance();
        const v = await alliance.members();
        if (v) set({ allianceMembersView: v });
        return v !== null;
      },
      async loadAllianceRanking() {
        await get().flushAlliance();
        const v = await alliance.ranking();
        if (v) set({ allianceRankingView: v });
        return v !== null;
      },
      openCase() {
        const s = get().state;
        const next = markCaseSeen(s, clock.wall());
        if (next === s) return;
        set({ state: next });
        track('case_open');
        void get().save();
      },
      async ruleCase(caseId, verdict) {
        const wall = clock.wall();
        const day = caseDay(wall);
        if (get().clockSuspect || get().caseInfo.busy || !canRuleCase(get().state, wall)) return false;
        set((cur) => ({ caseInfo: { ...cur.caseInfo, busy: true } }));
        // Offline, on web or on failure the tally is null: the ruling still counts and still pays.
        const tally = caseService.available() ? await caseService.rule(day, verdict) : null;
        const next = ruleCaseEngine(get().state, wall, caseId, verdict, majorityOf(tally));
        apply(next, { caseInfo: { available: caseService.available(), day, tally, busy: false } });
        track('case_ruled', { verdict });
        sfx('achievement');
        void get().save();
        return true;
      },
      async loadCaseTally() {
        const day = caseDay(clock.wall());
        const info = get().caseInfo;
        if (info.busy || info.tally || get().state.cases.lastDay !== day || !caseService.available()) return;
        const tally = await caseService.tally(day);
        if (tally) set((cur) => ({ caseInfo: { ...cur.caseInfo, day, tally } }));
      },

      markMemosSeen() {
        const s = get().state;
        if (s.onboarding.memosSeen) return;
        set({ state: { ...s, onboarding: { ...s.onboarding, memosSeen: true } } });
        // Saved rather than left to the autosave: a player who reads the opening memos and
        // closes the app inside ten seconds must not be shown them again on the next launch.
        void get().save();
      },

      advanceTraining(step) {
        const state = get().state;
        const next = withTraining(state, step);
        if (next === state) return;
        set({ state: next });
        track('onboarding_step', { step: `training_${step}` });
        if (step >= TRAINING_DONE) {
          track('tutorial_complete');
          // Welcome gift: a brand-new hire's first draw is free and lands an Executive (pity
          // primed to its last step), so the card system pays off inside the first minutes.
          if (next.stats.pulls === 0) {
            const r = pullEngine({ ...next, pity: { ...next.pity, executive: PITY_EXECUTIVE - 1 } }, content, 1, get().rates.kcPerSec, { free: true });
            set({ state: r.state, pendingPull: r.results });
          }
        }
        void get().save();
      },

      skipTraining() { get().advanceTraining(TRAINING_DONE); },

      markTipSeen(id) {
        const s = get().state;
        if (s.onboarding.tipsSeen.includes(id)) return;
        set({ state: { ...s, onboarding: { ...s.onboarding, tipsSeen: [...s.onboarding.tipsSeen, id] } } });
        void get().save();
      },

      replayTips() {
        // The one place training may run backwards: the player asked for it.
        const s = get().state;
        set({ state: { ...s, onboarding: { ...s.onboarding, trainingStep: 0, tipsSeen: [] } } });
        void get().save();
      },

      exportSaveCode() {
        const s = withClocks(get().state);
        // A save code carries a run, never a receipt. Purchases belong to the store account
        // that paid for them, so a shared code cannot hand anyone Remove Ads or a membership.
        return encodeSave(
          serialize({
            ...s,
            entitlements: { removeAds: false, unionUntilWall: 0, starterPackBought: false, firstBuyUsed: {} },
            stats: { ...s.stats, purchases: 0 },
          }),
        );
      },

      async importSaveCode(code) {
        let imported: GameState;
        try {
          imported = deserialize(decodeSave(code), content);
        } catch {
          // Nothing has been written yet, so a bad code leaves the running save untouched.
          return 'invalid';
        }
        // The other half of the export rule: whatever the code claims about entitlements, the
        // importer keeps their own. An old code exported before the strip cannot grant any.
        // A cloud download differs here, and only here: that save is the same player's, so it
        // brings its own receipts and they are merged rather than replaced.
        const mine = get().state;
        await adoptState({
          ...imported,
          entitlements: mine.entitlements,
          stats: { ...imported.stats, purchases: mine.stats.purchases },
        });
        // The import overrides this device's save, so it overrides the cloud's too: without
        // this the next sync reads the old cloud copy, finds it further along than the
        // freshly imported one, and undoes the import.
        if (get().cloud.signedIn) void get().uploadLocal().catch(() => {});
        return 'ok';
      },
    };
  }, Object.is);
}

export const useGame = createGameStore({ content: defaultContent, storage: pickStorage(), clock: realClock });

// Department unlocks happen inside the tick, achievements inside settle: watching the store
// catches every path once instead of threading track() through each of them.
useGame.subscribe((cur, prev) => {
  if (!prev.ready) return;
  if (cur.state.onboarding.trainingStep > prev.state.onboarding.trainingStep) track('tutorial_step', { step: cur.state.onboarding.trainingStep });
  if (prev.state.stats.upgradesBought === 0 && cur.state.stats.upgradesBought > 0) track('first_upgrade', { seconds: Math.round((Date.now() - cur.state.firstSeenWallClock) / 1000) });
  for (const d of cur.state.deptsUnlocked) if (!prev.state.deptsUnlocked.includes(d)) track('dept_unlocked', { dept: d });
  if (cur.recentAchievements !== prev.recentAchievements) {
    const seen = new Set(prev.recentAchievements.map((a) => a.id));
    for (const a of cur.recentAchievements) if (!seen.has(a.id)) track('unlock_achievement', { achievement_id: a.id });
  }
});
