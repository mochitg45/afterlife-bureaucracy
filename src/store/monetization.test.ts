import Decimal from 'break_infinity.js';
import { createGameStore } from './game';
import { memoryStorage, SAVE_KEY } from '../platform/storage';
import { fakeClock } from '../engine/time';
import { content } from '../data';
import { computeRates } from '../engine/economy';
import { serialize, type GameState } from '../engine/state';
import { MIN_FISCAL_YEAR_MS } from '../engine/prestige';
import { decodeSave, encodeSave } from '../platform/saveCode';
import { PLAY_ACHIEVEMENT_IDS } from '../platform/gameIds';
import { AD_PLACEMENTS } from '../platform/ads';
import type { Ads, AdPlacement, AdResult } from '../platform/ads';
import type { Billing, Product, ProductId, PurchaseResult, Restored } from '../platform/billing';
import type { GameServices } from '../platform/gameServices';
import {
  STARTER_PACK_CARD,
  STARTER_PACK_KC_SECONDS,
  STARTER_PACK_VOUCHERS,
  STARTER_PACK_WINDOW_MS,
  UNION_GLOBAL_MULT,
  UNION_PERIOD_MS,
  UNION_ROLLOVER_VOUCHERS,
} from '../engine/entitlements';
import { BOOST_AD_COOLDOWN_MS, BOOST_AD_DURATION_MS, lifetimeSoulsScore, TRAINING_DONE, VISITOR_AD_MULT, VISITOR_EVERY_MS, VISITOR_FIRST_MS, VISITOR_KC_SECONDS, VISITOR_MIN_KC, VISITOR_DEAL_VOUCHERS, VISITOR_DEAL_AD_VOUCHERS, VISITOR_ANGEL_SHARE } from './game';
import { adoptPet } from '../engine/petcare';
import { FREE_PET } from '../engine/premium';
import { allianceWeek } from '../engine/alliance';
import { AD_CHEST_TIERS, PET_AD_PER_DAY, RIVALRY_AD_PER_DAY, RIVALRY_DOUBLE_MS, paperToday } from '../engine/extras';
import { RUSH_ROUNDS, rushAvailable } from '../engine/rush';

/** The leaderboard id is still a console placeholder, so the store's call is stubbed to a real one. */
vi.mock('../platform/gameIds', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../platform/gameIds')>();
  return { ...actual, lifetimeSoulsLeaderboardId: () => 'lb-lifetime-souls' };
});

function fakeAds() {
  const shown: AdPlacement[] = [];
  let ready = true;
  let result: AdResult = 'rewarded';
  /** Runs while the ad is "on screen", so a test can move the world under it. */
  let during: (() => void) | null = null;
  let gate: Promise<void> | null = null;
  const ads: Ads = {
    async init() {},
    isReady: () => ready,
    async showRewarded(placement) {
      shown.push(placement);
      if (gate) await gate;
      during?.();
      return result;
    },
  };
  return {
    ads,
    shown,
    setReady: (v: boolean) => { ready = v; },
    setResult: (r: AdResult) => { result = r; },
    setDuring: (fn: (() => void) | null) => { during = fn; },
    /** Holds every ad open until the returned function is called. */
    hold: () => {
      let release = () => {};
      gate = new Promise<void>((r) => { release = r; });
      return () => { gate = null; release(); };
    },
  };
}

const NOTHING: Restored = { removeAds: false, unionUntilWall: 0, starterPackBought: false };

function fakeBilling() {
  const bought: ProductId[] = [];
  let result: PurchaseResult = 'ok';
  let restored: Restored = { ...NOTHING };
  let synced: Restored = { ...NOTHING };
  let syncs = 0;
  let restoreThrows = false;
  let push: ((r: Restored) => void) | null = null;
  const catalogue: Product[] = [{ id: 'vouchers_10', price: '$0.99', title: '10 Requisition Vouchers' }];
  const billing: Billing = {
    async init() {},
    async products() { return catalogue; },
    async purchase(id) {
      bought.push(id);
      return result;
    },
    async restore() {
      if (restoreThrows) throw new Error('store unreachable');
      return restored;
    },
    async sync() {
      syncs++;
      return synced;
    },
    onUpdate(cb) {
      push = cb;
      return () => { push = null; };
    },
  };
  return {
    billing,
    bought,
    catalogue,
    setResult: (r: PurchaseResult) => { result = r; },
    setRestored: (r: Restored) => { restored = r; },
    setRestoreThrows: (v: boolean) => { restoreThrows = v; },
    setSynced: (r: Restored) => { synced = r; },
    syncCount: () => syncs,
    /** Fires the store's customer-info listener, as a mid-session renewal would. */
    pushUpdate: (r: Restored) => push?.(r),
  };
}

function fakeServices() {
  const unlocked: string[][] = [];
  const scores: Array<[string, number]> = [];
  const shown: string[] = [];
  let signedIn = false;
  const services: GameServices = {
    async signIn() { signedIn = true; return true; },
    isSignedIn: () => signedIn,
    async unlockAchievements(ids) { unlocked.push(ids); },
    async submitScore(leaderboardId, value) { scores.push([leaderboardId, value]); },
    async showLeaderboard(leaderboardId) { shown.push(leaderboardId); return signedIn; },
    available: () => true,
  };
  return { services, unlocked, scores, shown };
}

const T0 = new Date(2026, 8, 14, 10).getTime();

/** Every achievement already settled, for tests that count a single grant to the voucher. */
const ALL_ACH = content.achievements.map((a) => a.id);

async function make(wall = T0) {
  const storage = memoryStorage();
  const clock = fakeClock({ wall, mono: 0 });
  const ads = fakeAds();
  const billing = fakeBilling();
  const services = fakeServices();
  const store = createGameStore({
    content, storage, clock, tickMs: 1_000_000, autosaveMs: 1_000_000,
    ads: ads.ads, billing: billing.billing, gameServices: services.services,
  });
  await store.getState().boot();
  /** State and rates move together, so a seeded state never leaves stale rates behind. */
  const seed = (patch: Partial<GameState>) => {
    const state = { ...store.getState().state, ...patch };
    store.setState({ state, rates: computeRates(state, content, clock.wall()) });
    return state;
  };
  const union = (untilMs = UNION_PERIOD_MS) => {
    const s = store.getState().state;
    return seed({ entitlements: { ...s.entitlements, unionUntilWall: clock.wall() + untilMs } });
  };
  return { store, storage, clock, ads, billing, services, seed, union };
}

describe('rewarded ads', () => {
  it('boot reports ad readiness and the billing catalogue', async () => {
    const { store, billing } = await make();
    expect(store.getState().adsReady).toBe(true);
    await vi.waitFor(() => expect(store.getState().products).toEqual(billing.catalogue));
    store.getState().stopLoop();
  });

  it('offline-double credits the backlog a second time and counts the ad', async () => {
    const { store, clock, seed } = await make();
    seed({ staff: { dave: 20 } });
    await store.getState().pause();
    clock.advance(3600_000);
    await store.getState().resume();
    const pending = store.getState().pendingOffline!;
    expect(pending.souls.gt(0)).toBe(true);
    const before = store.getState().state.soulsLifetime;
    expect(store.getState().canWatch('offline-double')).toBe(true);
    expect(await store.getState().watchAd('offline-double')).toBe('rewarded');
    expect(store.getState().state.soulsLifetime.sub(before).eq(pending.souls)).toBe(true);
    expect(store.getState().pendingOffline).toBeNull();
    expect(store.getState().state.stats.adsWatched).toBe(1);
    // Nothing left to double.
    expect(store.getState().canWatch('offline-double')).toBe(false);
    store.getState().stopLoop();
  });

  it('overtime-boost runs for four hours and locks the placement for eight', async () => {
    const { store, clock } = await make();
    expect(store.getState().canWatch('overtime-boost')).toBe(true);
    expect(await store.getState().watchAd('overtime-boost')).toBe('rewarded');
    const s = store.getState().state;
    expect(s.boostUntilWall).toBe(clock.wall() + BOOST_AD_DURATION_MS);
    expect(s.adState.boostCooldownUntilWall).toBe(clock.wall() + BOOST_AD_COOLDOWN_MS);
    expect(BOOST_AD_DURATION_MS).toBe(4 * 3600_000);
    expect(BOOST_AD_COOLDOWN_MS).toBe(8 * 3600_000);
    expect(store.getState().canWatch('overtime-boost')).toBe(false);
    // Still on cooldown when the boost itself has run out.
    clock.advance(BOOST_AD_DURATION_MS);
    expect(store.getState().canWatch('overtime-boost')).toBe(false);
    clock.advance(BOOST_AD_COOLDOWN_MS - BOOST_AD_DURATION_MS);
    expect(store.getState().canWatch('overtime-boost')).toBe(true);
    store.getState().stopLoop();
  });

  it('free-pull draws one card without spending a voucher, once a local day', async () => {
    const { store, clock, seed } = await make();
    seed({ vouchers: 0, achievements: ALL_ACH });
    expect(store.getState().canWatch('free-pull')).toBe(true);
    expect(await store.getState().watchAd('free-pull')).toBe('rewarded');
    expect(store.getState().pendingPull).toHaveLength(1);
    expect(store.getState().state.vouchers).toBe(0);
    expect(store.getState().state.stats.pulls).toBe(1);
    expect(store.getState().canWatch('free-pull')).toBe(false);
    expect(await store.getState().watchAd('free-pull')).toBe('unavailable');
    expect(store.getState().state.stats.pulls).toBe(1);
    // A new local day refills it.
    clock.advance(86_400_000);
    expect(store.getState().canWatch('free-pull')).toBe(true);
    store.getState().stopLoop();
  });

  it('daily-skip marks one task done without spending a skip token, once a local day', async () => {
    const { store, clock, seed } = await make();
    seed({ dailies: { ...store.getState().state.dailies, skipTokens: 0 } });
    const [first, second] = store.getState().state.dailies.tasks.map((t) => t.id);
    expect(store.getState().canWatch('daily-skip')).toBe(true);
    expect(await store.getState().watchAd('daily-skip', first)).toBe('rewarded');
    expect(store.getState().state.dailies.skipped).toEqual([first]);
    expect(store.getState().state.dailies.skipTokens).toBe(0);
    expect(store.getState().canWatch('daily-skip')).toBe(false);
    expect(await store.getState().watchAd('daily-skip', second)).toBe('unavailable');
    expect(store.getState().state.dailies.skipped).toEqual([first]);
    clock.advance(86_400_000);
    expect(store.getState().canWatch('daily-skip')).toBe(true);
    store.getState().stopLoop();
  });

  it('refuses every placement when the ad SDK is not ready', async () => {
    const { store, ads } = await make();
    ads.setReady(false);
    store.setState({ adsReady: false });
    for (const p of ['offline-double', 'overtime-boost', 'free-pull', 'daily-skip'] as AdPlacement[]) {
      expect(store.getState().canWatch(p), p).toBe(false);
      expect(await store.getState().watchAd(p, 'x'), p).toBe('unavailable');
    }
    expect(ads.shown).toEqual([]);
    store.getState().stopLoop();
  });

  it('pays nothing when the player dismisses the ad', async () => {
    const { store, ads } = await make();
    ads.setResult('dismissed');
    expect(await store.getState().watchAd('overtime-boost')).toBe('dismissed');
    expect(store.getState().state.boostUntilWall).toBe(0);
    expect(store.getState().state.adState.boostCooldownUntilWall).toBe(0);
    expect(store.getState().state.stats.adsWatched).toBe(0);
    store.getState().stopLoop();
  });

  it('survives an ad SDK that throws', async () => {
    const storage = memoryStorage();
    const clock = fakeClock({ wall: T0, mono: 0 });
    const ads: Ads = { async init() {}, isReady: () => true, async showRewarded() { throw new Error('no fill'); } };
    const store = createGameStore({ content, storage, clock, tickMs: 1_000_000, autosaveMs: 1_000_000, ads });
    await store.getState().boot();
    await expect(store.getState().watchAd('overtime-boost')).resolves.toBe('unavailable');
    expect(store.getState().state.stats.adsWatched).toBe(0);
    store.getState().stopLoop();
  });

  it('re-draws today\'s tasks once the ad SDK reports ready', async () => {
    const storage = memoryStorage();
    const clock = fakeClock({ wall: T0, mono: 0 });
    const ads = fakeAds();
    // Android: the SDK is still initialising when the rollover runs, so the "watch an ad"
    // daily is filtered out of the pool and would never be drawn.
    ads.setReady(false);
    const store = createGameStore({
      content, storage, clock, tickMs: 1_000_000, autosaveMs: 1_000_000, ads: ads.ads,
    });
    await store.getState().boot();
    const kindOf = () => store.getState().state.dailies.tasks.map((t) => content.dailies.find((d) => d.id === t.id)!.kind);
    expect(store.getState().adsReady).toBe(false);
    expect(kindOf()).not.toContain('ad');

    ads.setReady(true);
    await store.getState().pause();
    await store.getState().resume();
    expect(store.getState().adsReady).toBe(true);
    // 2026-09-14 hashes to an ad task once the kind is feasible.
    expect(kindOf()).toContain('ad');
    store.getState().stopLoop();
  });

  it('leaves a started day alone when the ad SDK arrives late', async () => {
    const storage = memoryStorage();
    const clock = fakeClock({ wall: T0, mono: 0 });
    const ads = fakeAds();
    ads.setReady(false);
    const store = createGameStore({
      content, storage, clock, tickMs: 1_000_000, autosaveMs: 1_000_000, ads: ads.ads,
    });
    await store.getState().boot();
    const before = store.getState().state.dailies.tasks.map((t) => t.id);
    // One click is progress on the 'clicks' task this date draws.
    store.getState().stamp();

    ads.setReady(true);
    await store.getState().pause();
    await store.getState().resume();
    expect(store.getState().state.dailies.tasks.map((t) => t.id)).toEqual(before);
    store.getState().stopLoop();
  });

  it('closes every placement while the clock is suspect', async () => {
    const { store, clock, seed } = await make();
    seed({ staff: { dave: 20 } });
    await store.getState().pause();
    clock.advance(3600_000);
    await store.getState().resume();
    expect(store.getState().pendingOffline).not.toBeNull();
    store.setState({ pendingVisitor: { from: 'angel', kc: new Decimal(100) } });
    // The newer placements need their own moment: a rush break, a pet with a timer running, a side.
    const now = clock.wall();
    const s0 = adoptPet(store.getState().state);
    seed({
      rush: { rounds: 0, cooldownUntil: now + 60_000 },
      pets: { ...s0.pets, care: { ...s0.pets.care, [FREE_PET.id]: { xp: 0, feed: now, brush: 0, walk: 0 } } },
      entitlements: s0.entitlements,
      rivalry: { week: allianceWeek(now), side: 'heaven', stamps: 0, doubleUntil: 0, pending: null },
    });
    for (const p of AD_PLACEMENTS) expect(store.getState().canWatch(p)).toBe(true);
    store.setState({ clockSuspect: true });
    for (const p of AD_PLACEMENTS) expect(store.getState().canWatch(p)).toBe(false);
    expect(await store.getState().watchAd('overtime-boost')).toBe('unavailable');
    expect(store.getState().state.stats.adsWatched).toBe(0);
    store.getState().stopLoop();
  });

  it('runs one ad at a time', async () => {
    const { store, ads } = await make();
    const release = ads.hold();
    const first = store.getState().watchAd('overtime-boost');
    expect(store.getState().adPending).toBe('overtime-boost');
    const second = await store.getState().watchAd('free-pull');
    expect(second).toBe('unavailable');
    release();
    expect(await first).toBe('rewarded');
    expect(store.getState().adPending).toBeNull();
    expect(ads.shown).toEqual(['overtime-boost']);
    expect(store.getState().state.stats.adsWatched).toBe(1);
    store.getState().stopLoop();
  });

  it('grants nothing when the clock is nudged forward while the ad plays', async () => {
    const { store, clock, ads } = await make();
    ads.setDuring(() => clock.setWall(clock.wall() + 3600_000));
    expect(store.getState().canWatch('free-pull')).toBe(true);
    expect(await store.getState().watchAd('free-pull')).toBe('unavailable');
    expect(store.getState().clockSuspect).toBe(true);
    expect(store.getState().state.adState.freePullDate).toBe('');
    expect(store.getState().pendingPull).toBeNull();
    expect(store.getState().state.stats.adsWatched).toBe(0);
    ads.setDuring(null);
    store.getState().stopLoop();
  });
});

describe('purchases', () => {
  it('grants each product exactly and counts the purchase', async () => {
    const { store, billing, seed } = await make();
    seed({ perks: ['requisition-1'], staff: { dave: 20 }, achievements: ALL_ACH });
    expect(await store.getState().buy('vouchers_55')).toBe('ok');
    expect(billing.bought).toEqual(['vouchers_55']);
    // The first purchase of a pack id pays double.
    expect(store.getState().state.vouchers).toBe(1100);
    expect(store.getState().state.stats.purchases).toBe(1);

    expect(await store.getState().buy('remove_ads')).toBe('ok');
    expect(store.getState().state.entitlements.removeAds).toBe(true);

    const kcBefore = store.getState().state.kc;
    const kcPerSec = store.getState().rates.kcPerSec;
    expect(await store.getState().buy('starter_pack')).toBe('ok');
    const afterPack = store.getState().state;
    expect(afterPack.vouchers).toBe(1100 + STARTER_PACK_VOUCHERS);
    expect(afterPack.cards[STARTER_PACK_CARD]).toBe(1);
    expect(afterPack.kc.sub(kcBefore).eq(kcPerSec.mul(STARTER_PACK_KC_SECONDS))).toBe(true);

    expect(await store.getState().buy('union_monthly')).toBe('ok');
    expect(store.getState().state.entitlements.unionUntilWall).toBe(T0 + UNION_PERIOD_MS);
    expect(store.getState().state.stats.purchases).toBe(4);
    expect(store.getState().purchasePending).toBeNull();
    store.getState().stopLoop();
  });

  it('grants nothing when the purchase is cancelled or fails', async () => {
    const { store, billing } = await make();
    billing.setResult('cancelled');
    expect(await store.getState().buy('vouchers_10')).toBe('cancelled');
    billing.setResult('error');
    expect(await store.getState().buy('vouchers_10')).toBe('error');
    expect(store.getState().state.vouchers).toBe(0);
    expect(store.getState().state.stats.purchases).toBe(0);
    expect(store.getState().purchasePending).toBeNull();
    store.getState().stopLoop();
  });

  it('refuses the starter pack outside its three-day window and after it is bought', async () => {
    const { store, billing, clock, seed } = await make();
    seed({ achievements: ALL_ACH });
    expect(await store.getState().buy('starter_pack')).toBe('ok');
    expect(store.getState().state.entitlements.starterPackBought).toBe(true);
    // Already owned: never billed twice.
    expect(await store.getState().buy('starter_pack')).toBe('error');
    expect(billing.bought).toEqual(['starter_pack']);
    expect(store.getState().state.vouchers).toBe(STARTER_PACK_VOUCHERS);

    const late = await make();
    late.clock.advance(STARTER_PACK_WINDOW_MS + 1);
    expect(await late.store.getState().buy('starter_pack')).toBe('error');
    expect(late.billing.bought).toEqual([]);
    clock.advance(0);
    store.getState().stopLoop();
    late.store.getState().stopLoop();
  });

  it('restores entitlements without downgrading the ones already held', async () => {
    const { store, billing, seed } = await make();
    seed({ entitlements: { removeAds: true, unionUntilWall: T0 + 10_000, starterPackBought: false, firstBuyUsed: {} } });
    billing.setRestored({ removeAds: false, unionUntilWall: T0 + 5_000, starterPackBought: true });
    await store.getState().restorePurchases();
    expect(store.getState().state.entitlements).toEqual({
      removeAds: true,
      unionUntilWall: T0 + 10_000,
      starterPackBought: true,
      firstBuyUsed: {},
    });
    store.getState().stopLoop();
  });
});

describe('entitlement sync', () => {
  it('boot asks the store silently and folds a renewal in', async () => {
    const storage = memoryStorage();
    const clock = fakeClock({ wall: T0, mono: 0 });
    const billing = fakeBilling();
    billing.setSynced({ removeAds: true, unionUntilWall: T0 + UNION_PERIOD_MS, starterPackBought: false });
    const store = createGameStore({
      content, storage, clock, tickMs: 1_000_000, autosaveMs: 1_000_000,
      ads: fakeAds().ads, billing: billing.billing, gameServices: fakeServices().services,
    });
    await store.getState().boot();
    await vi.waitFor(() => expect(store.getState().state.entitlements.removeAds).toBe(true));
    expect(store.getState().state.entitlements.unionUntilWall).toBe(T0 + UNION_PERIOD_MS);
    // Silent: the user-initiated restore flow was never touched.
    expect(billing.syncCount()).toBeGreaterThan(0);
    store.getState().stopLoop();
  });

  it('sync never takes an entitlement away', async () => {
    const { store, billing, seed, clock } = await make();
    await vi.waitFor(() => expect(billing.syncCount()).toBeGreaterThan(0));
    seed({ entitlements: { removeAds: true, unionUntilWall: T0 + UNION_PERIOD_MS, starterPackBought: true, firstBuyUsed: {} } });
    billing.setSynced({ ...NOTHING });
    await store.getState().pause();
    clock.advance(1000);
    await store.getState().resume();
    expect(store.getState().state.entitlements).toEqual({
      removeAds: true,
      unionUntilWall: T0 + UNION_PERIOD_MS,
      starterPackBought: true,
      firstBuyUsed: {},
    });
    store.getState().stopLoop();
  });

  it('resume picks up a renewal that happened while the app was closed', async () => {
    const { store, billing, clock } = await make();
    await vi.waitFor(() => expect(billing.syncCount()).toBeGreaterThan(0));
    const before = billing.syncCount();
    billing.setSynced({ removeAds: false, unionUntilWall: T0 + 2 * UNION_PERIOD_MS, starterPackBought: false });
    await store.getState().pause();
    clock.advance(60_000);
    await store.getState().resume();
    expect(billing.syncCount()).toBeGreaterThan(before);
    expect(store.getState().state.entitlements.unionUntilWall).toBe(T0 + 2 * UNION_PERIOD_MS);
    store.getState().stopLoop();
  });

  it('a mid-session customer-info update lands through the same merge', async () => {
    const { store, billing } = await make();
    await vi.waitFor(() => expect(billing.syncCount()).toBeGreaterThan(0));
    expect(store.getState().state.entitlements.removeAds).toBe(false);
    billing.pushUpdate({ removeAds: true, unionUntilWall: 0, starterPackBought: false });
    expect(store.getState().state.entitlements.removeAds).toBe(true);
    // Still never a downgrade.
    billing.pushUpdate({ ...NOTHING });
    expect(store.getState().state.entitlements.removeAds).toBe(true);
    store.getState().stopLoop();
  });

  it('a parked corrupt save still gets the account back', async () => {
    const storage = memoryStorage();
    await storage.set(SAVE_KEY, '{not json');
    const clock = fakeClock({ wall: T0, mono: 0 });
    const billing = fakeBilling();
    billing.setSynced({ removeAds: true, unionUntilWall: T0 + UNION_PERIOD_MS, starterPackBought: true });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createGameStore({
      content, storage, clock, tickMs: 1_000_000, autosaveMs: 1_000_000,
      ads: fakeAds().ads, billing: billing.billing, gameServices: fakeServices().services,
    });
    await store.getState().boot();
    await vi.waitFor(() => expect(store.getState().state.entitlements.removeAds).toBe(true));
    expect(store.getState().state.entitlements.starterPackBought).toBe(true);
    warn.mockRestore();
    store.getState().stopLoop();
  });
});

describe('union membership in the store', () => {
  it('multiplies income by 1.25 while active', async () => {
    const { store, seed, union } = await make();
    seed({ staff: { dave: 25 } });
    const plain = store.getState().rates.soulsPerSec;
    union();
    const member = store.getState().rates.soulsPerSec;
    expect(member.div(plain).toNumber()).toBeCloseTo(UNION_GLOBAL_MULT, 9);
    store.getState().stopLoop();
  });

  it('grants two vouchers on every daily rollover while active', async () => {
    const { store, clock, seed, union } = await make();
    seed({ vouchers: 0, perks: ['requisition-1'], achievements: ALL_ACH });
    union(3 * 86_400_000);
    clock.advance(86_400_000);
    store.getState().stamp();
    // Exact: the requisition perk never multiplies a membership grant.
    expect(store.getState().state.vouchers).toBe(UNION_ROLLOVER_VOUCHERS);
    store.getState().stopLoop();
  });

  it('auto-claims finished dailies while active', async () => {
    const { store, seed, union } = await make();
    const s = store.getState().state;
    const def = content.dailies.find((d) => d.id === 'd-clicks-1')!;
    seed({
      vouchers: 0,
      dailies: { ...s.dailies, tasks: [{ id: def.id, claimed: false }], baseline: { ...s.dailies.baseline, clicks: 0 } },
      stats: { ...s.stats, clicks: def.target },
      achievements: ALL_ACH,
    });
    expect(store.getState().state.dailies.tasks[0].claimed).toBe(false);
    union();
    store.getState().stamp();
    const after = store.getState().state;
    expect(after.dailies.tasks[0].claimed).toBe(true);
    expect(after.stats.dailiesClaimed).toBe(1);
    expect(after.vouchers).toBe(1);
    store.getState().stopLoop();
  });

  it('leaves finished dailies for the player to claim without a membership', async () => {
    const { store, seed } = await make();
    const s = store.getState().state;
    const def = content.dailies.find((d) => d.id === 'd-clicks-1')!;
    seed({
      dailies: { ...s.dailies, tasks: [{ id: def.id, claimed: false }], baseline: { ...s.dailies.baseline, clicks: 0 } },
      stats: { ...s.stats, clicks: def.target },
    });
    store.getState().stamp();
    expect(store.getState().state.dailies.tasks[0].claimed).toBe(false);
    store.getState().stopLoop();
  });
});

describe('cosmic restructuring in the store', () => {
  it('files a Cosmic, records the ceremony and clears it on dismiss', async () => {
    const { store, seed } = await make();
    seed({ seals: 6000, perks: ['throughput-1'], soulsRun: new Decimal('1e9'), fiscalYear: 4 });
    store.getState().cosmic();
    const s = store.getState().state;
    expect(store.getState().lastCosmic).toEqual({ pointsGained: 1 });
    expect(s.seals).toBe(0);
    expect(s.perks).toEqual([]);
    expect(s.cosmicPoints).toBe(1);
    expect(s.stats.cosmics).toBe(1);
    // A Restructuring opens a new calendar: the fiscal year goes back to 1 with the office.
    expect(s.fiscalYear).toBe(1);
    expect(s.soulsRun.toNumber()).toBe(0);
    store.getState().dismissCosmic();
    expect(store.getState().lastCosmic).toBeNull();
    store.getState().stopLoop();
  });

  it('refuses a Cosmic below the Seal threshold', async () => {
    const { store, seed } = await make();
    seed({ seals: 5999 });
    store.getState().cosmic();
    expect(store.getState().lastCosmic).toBeNull();
    expect(store.getState().state.seals).toBe(5999);
    store.getState().stopLoop();
  });

  it('buys a Clause with a Cosmic Point and applies its effect', async () => {
    const { store, seed } = await make();
    seed({ cosmicPoints: 1, staff: { dave: 20 } });
    const before = store.getState().rates.soulsPerSec;
    store.getState().buyClause('clause-throughput-1');
    expect(store.getState().state.cosmicClauses).toEqual(['clause-throughput-1']);
    expect(store.getState().state.cosmicPoints).toBe(0);
    expect(store.getState().rates.soulsPerSec.div(before).toNumber()).toBeCloseTo(1.5, 9);
    // No points left: a second Clause is refused.
    store.getState().buyClause('clause-seals-1');
    expect(store.getState().state.cosmicClauses).toEqual(['clause-throughput-1']);
    store.getState().stopLoop();
  });
});

describe('game services and the save code', () => {
  it('mirrors newly unlocked achievements to Play Games', async () => {
    const { store, services, seed } = await make();
    PLAY_ACHIEVEMENT_IDS['a-souls-1'] = 'CgkITEST';
    try {
      seed({ soulsLifetime: new Decimal(999) });
      store.getState().stamp();
      expect(store.getState().state.achievements).toContain('a-souls-1');
      expect(services.unlocked).toEqual([['CgkITEST']]);
      // Nothing new to mirror on the next settle.
      store.getState().stamp();
      expect(services.unlocked).toEqual([['CgkITEST']]);
    } finally {
      delete PLAY_ACHIEVEMENT_IDS['a-souls-1'];
    }
    store.getState().stopLoop();
  });

  it('submits the lifetime-souls score on an audit', async () => {
    const { store, services, seed } = await make();
    seed({ soulsRun: new Decimal('1e16'), soulsLifetime: new Decimal('1e12'), runStartWall: -MIN_FISCAL_YEAR_MS });
    store.getState().audit();
    expect(services.scores).toEqual([['lb-lifetime-souls', 12_000]]);
    // Orders of magnitude, so a score always fits a 64-bit leaderboard.
    expect(lifetimeSoulsScore(new Decimal('1e120'))).toBe(120_000);
    expect(lifetimeSoulsScore(new Decimal(0))).toBe(0);
    store.getState().stopLoop();
  });

  it('signs in through the platform layer, at launch where there is no cloud slot (Game Center)', async () => {
    const { store, services } = await make();
    await vi.waitFor(() => expect(services.services.isSignedIn()).toBe(true));
    expect(await store.getState().signInGameServices()).toBe(true);
    expect(services.services.isSignedIn()).toBe(true);
    store.getState().stopLoop();
  });

  it('exports a save code and imports it back', async () => {
    const { store, seed } = await make();
    seed({ vouchers: 7, seals: 3 });
    const code = store.getState().exportSaveCode();
    seed({ vouchers: 0, seals: 0 });
    expect(await store.getState().importSaveCode(code)).toBe('ok');
    expect(store.getState().state.vouchers).toBe(7);
    expect(store.getState().state.seals).toBe(3);
    store.getState().stopLoop();
  });

  it('leaves the current save untouched when the code is invalid', async () => {
    const { store, storage, seed } = await make();
    seed({ vouchers: 11 });
    await store.getState().save();
    const saved = await storage.get(SAVE_KEY);
    for (const bad of ['', 'nonsense', 'AB1.notbase64!.0000000a', encodeSave(serialize(store.getState().state)).slice(0, -1)]) {
      expect(await store.getState().importSaveCode(bad), bad).toBe('invalid');
      expect(store.getState().state.vouchers).toBe(11);
    }
    expect(await storage.get(SAVE_KEY)).toBe(saved);
    store.getState().stopLoop();
  });

  it('imports a code from another device without inheriting its clocks', async () => {
    const { store, clock, seed } = await make();
    const foreign = { ...seed({ vouchers: 3 }), vouchers: 99, lastSeenWallClock: T0 - 30 * 86_400_000, uptimeAtSave: 0 };
    const code = encodeSave(serialize(foreign));
    expect(await store.getState().importSaveCode(code)).toBe('ok');
    expect(store.getState().state.vouchers).toBe(99);
    expect(store.getState().state.lastSeenWallClock).toBe(clock.wall());
    expect(store.getState().pendingOffline).toBeNull();
    store.getState().stopLoop();
  });

  it('exports progress without the receipts', async () => {
    const { store, seed } = await make();
    seed({
      vouchers: 7,
      entitlements: { removeAds: true, unionUntilWall: T0 + UNION_PERIOD_MS, starterPackBought: true, firstBuyUsed: {} },
      stats: { ...store.getState().state.stats, purchases: 4 },
    });
    const exported = JSON.parse(decodeSave(store.getState().exportSaveCode()));
    expect(exported.vouchers).toBe(7);
    expect(exported.entitlements).toEqual({ removeAds: false, unionUntilWall: 0, starterPackBought: false, firstBuyUsed: {} });
    expect(exported.stats.purchases).toBe(0);
    // The running save keeps everything it had.
    expect(store.getState().state.entitlements.removeAds).toBe(true);
    store.getState().stopLoop();
  });

  it('keeps the importer\'s own entitlements, whatever the code claims', async () => {
    const { store, seed } = await make();
    const mine = seed({
      entitlements: { removeAds: true, unionUntilWall: T0 + UNION_PERIOD_MS, starterPackBought: false, firstBuyUsed: {} },
      stats: { ...store.getState().state.stats, purchases: 2 },
    });
    // A code from an older build, or a hand-edited one, that does carry entitlements.
    const foreign = {
      ...mine,
      vouchers: 42,
      entitlements: { removeAds: false, unionUntilWall: T0 + 10 * UNION_PERIOD_MS, starterPackBought: true, firstBuyUsed: {} },
      stats: { ...mine.stats, purchases: 99 },
    };
    expect(await store.getState().importSaveCode(encodeSave(serialize(foreign)))).toBe('ok');
    expect(store.getState().state.vouchers).toBe(42);
    expect(store.getState().state.entitlements).toEqual({
      removeAds: true,
      unionUntilWall: T0 + UNION_PERIOD_MS,
      starterPackBought: false,
      firstBuyUsed: {},
    });
    expect(store.getState().state.stats.purchases).toBe(2);
    store.getState().stopLoop();
  });

  it('restarts the tick and autosave loop after an import', async () => {
    const storage = memoryStorage();
    const clock = fakeClock({ wall: T0, mono: 0 });
    const store = createGameStore({ content, storage, clock, tickMs: 5, autosaveMs: 5 });
    await store.getState().boot();
    const code = store.getState().exportSaveCode();
    // Stopped, as a boot-less import would leave it: no tick, no autosave.
    store.getState().stopLoop();
    expect(await store.getState().importSaveCode(code)).toBe('ok');
    // The import's own save is not the loop; blank it and wait for the autosave to write again.
    await storage.set(SAVE_KEY, '');
    await vi.waitFor(async () => expect((await storage.get(SAVE_KEY))?.length).toBeGreaterThan(0));
    store.getState().stopLoop();
  });
});

describe('Pip the visitor', () => {
  /** Pins the letter's sender: Math.random below the share is Seraphine, above it Gary. */
  const from = (who: 'angel' | 'devil') =>
    vi.spyOn(Math, 'random').mockReturnValue(who === 'angel' ? 0 : VISITOR_ANGEL_SHARE + 0.01);
  afterEach(() => vi.restoreAllMocks());

  async function onboarded() {
    const m = await make();
    const s = m.store.getState().state;
    m.seed({ onboarding: { ...s.onboarding, memosSeen: true, trainingStep: TRAINING_DONE } });
    return m;
  }

  it('is due a few minutes in, never during onboarding, and books the next visit when tapped', async () => {
    const { store, clock, seed } = await make();
    clock.advance(VISITOR_FIRST_MS);
    const s = store.getState().state;
    seed({ onboarding: { ...s.onboarding, memosSeen: true, trainingStep: 0 } });
    expect(store.getState().visitorDue()).toBe(false);
    seed({ onboarding: { ...s.onboarding, memosSeen: true, trainingStep: TRAINING_DONE } });
    expect(store.getState().visitorDue()).toBe(true);
    store.getState().openVisitor();
    expect(store.getState().pendingVisitor).not.toBeNull();
    // A second tap while the gift is open changes nothing.
    const gift = store.getState().pendingVisitor;
    store.getState().openVisitor();
    expect(store.getState().pendingVisitor).toBe(gift);
    store.getState().claimVisitor();
    expect(store.getState().visitorDue()).toBe(false);
    clock.advance(VISITOR_EVERY_MS);
    expect(store.getState().visitorDue()).toBe(true);
    store.getState().stopLoop();
  });

  it('gives two minutes of income, with a floor, once', async () => {
    const { store, clock, seed } = await onboarded();
    from('angel');
    clock.advance(VISITOR_FIRST_MS);
    store.getState().openVisitor();
    expect((store.getState().pendingVisitor as { kc: Decimal }).kc.eq(VISITOR_MIN_KC)).toBe(true);
    store.getState().claimVisitor();

    seed({ staff: { dave: 50 } });
    clock.advance(VISITOR_EVERY_MS);
    const expected = store.getState().rates.kcPerSec.mul(VISITOR_KC_SECONDS).floor();
    store.getState().openVisitor();
    expect((store.getState().pendingVisitor as { kc: Decimal }).kc.eq(expected)).toBe(true);
    const before = store.getState().state.kc;
    store.getState().claimVisitor();
    store.getState().claimVisitor();
    expect(store.getState().state.kc.sub(before).eq(expected)).toBe(true);
    store.getState().stopLoop();
  });

  it('an ad pays the gift ×5 and closes it; a missed visit just waits for the next', async () => {
    const { store, clock } = await onboarded();
    from('angel');
    expect(store.getState().canWatch('visitor')).toBe(false);
    clock.advance(VISITOR_FIRST_MS);
    store.getState().missVisitor();
    expect(store.getState().visitorDue()).toBe(false);
    clock.advance(VISITOR_EVERY_MS);
    store.getState().openVisitor();
    const gift = (store.getState().pendingVisitor as { kc: Decimal }).kc;
    const before = store.getState().state.kc;
    expect(await store.getState().watchAd('visitor')).toBe('rewarded');
    expect(store.getState().state.kc.sub(before).eq(gift.mul(VISITOR_AD_MULT))).toBe(true);
    expect(store.getState().pendingVisitor).toBeNull();
    expect(store.getState().canWatch('visitor')).toBe(false);
    store.getState().stopLoop();
  });
});

describe("Gary's letter", () => {
  async function devilLetter() {
    const m = await make();
    const s = m.store.getState().state;
    m.seed({ onboarding: { ...s.onboarding, memosSeen: true, trainingStep: TRAINING_DONE }, achievements: ALL_ACH });
    m.clock.advance(VISITOR_FIRST_MS);
    vi.spyOn(Math, 'random').mockReturnValue(VISITOR_ANGEL_SHARE + 0.01);
    m.store.getState().openVisitor();
    vi.restoreAllMocks();
    expect(m.store.getState().pendingVisitor).toEqual({ from: 'devil' });
    return m;
  }

  it('pays one voucher, or five with an ad', async () => {
    const a = await devilLetter();
    const v0 = a.store.getState().state.vouchers;
    a.store.getState().claimVisitor();
    expect(a.store.getState().state.vouchers - v0).toBe(VISITOR_DEAL_VOUCHERS);
    expect(VISITOR_DEAL_VOUCHERS).toBe(1);
    a.store.getState().stopLoop();

    const b = await devilLetter();
    const v1 = b.store.getState().state.vouchers;
    expect(await b.store.getState().watchAd('visitor')).toBe('rewarded');
    expect(b.store.getState().state.vouchers - v1).toBe(VISITOR_DEAL_AD_VOUCHERS);
    expect(VISITOR_DEAL_AD_VOUCHERS).toBe(5);
    expect(b.store.getState().pendingVisitor).toBeNull();
    b.store.getState().stopLoop();
  });

  it('"No deal" closes the letter without paying', async () => {
    const { store } = await devilLetter();
    const v0 = store.getState().state.vouchers;
    store.getState().declineVisitor();
    expect(store.getState().pendingVisitor).toBeNull();
    expect(store.getState().state.vouchers).toBe(v0);
    store.getState().stopLoop();
  });
});

describe('leaderboard', () => {
  it('signs in if needed, sends the latest score, then opens the board', async () => {
    const { store, services, seed } = await make();
    seed({ soulsLifetime: new Decimal(12345) });
    expect(store.getState().leaderboardAvailable).toBe(true);
    expect(await store.getState().openLeaderboard()).toBe(true);
    expect(services.services.isSignedIn()).toBe(true);
    expect(services.scores[services.scores.length - 1]).toEqual(['lb-lifetime-souls', lifetimeSoulsScore(new Decimal(12345))]);
    expect(services.shown).toEqual(['lb-lifetime-souls']);
    store.getState().stopLoop();
  });

  it('sends the score when the app goes to the background', async () => {
    const { store, services, seed } = await make();
    await services.services.signIn();
    seed({ soulsLifetime: new Decimal(777) });
    await store.getState().pause();
    expect(services.scores[services.scores.length - 1]).toEqual(['lb-lifetime-souls', lifetimeSoulsScore(new Decimal(777))]);
  });
});

describe('Daily Hub ads and purchases', () => {
  /** A pet on duty whose feed timer is running. */
  const petBusy = (state: GameState, now: number): Partial<GameState> => {
    const s0 = adoptPet(state);
    return { entitlements: s0.entitlements, pets: { ...s0.pets, care: { ...s0.pets.care, [FREE_PET.id]: { xp: 0, feed: now, brush: now, walk: now } } } };
  };

  it('rush-round gives one more round, once per break', async () => {
    const { store, clock, seed } = await make();
    expect(store.getState().canWatch('rush-round')).toBe(false); // no break running
    const until = clock.wall() + 60_000;
    seed({ rush: { rounds: 0, cooldownUntil: until } });
    expect(await store.getState().watchAd('rush-round')).toBe('rewarded');
    const s = store.getState().state;
    expect(rushAvailable(s.rush, clock.wall())).toBe(true);
    expect(s.rush.rounds).toBe(RUSH_ROUNDS - 1);
    // Same break again (e.g. a save reloaded mid-break): closed.
    seed({ rush: { rounds: 0, cooldownUntil: until } });
    expect(store.getState().canWatch('rush-round')).toBe(false);
    // The next break opens it again.
    seed({ rush: { rounds: 0, cooldownUntil: until + 1 } });
    expect(store.getState().canWatch('rush-round')).toBe(true);
    store.getState().stopLoop();
  });

  it('pet-care readies every timer for the pet on duty, twice a day', async () => {
    const { store, clock, seed } = await make();
    expect(store.getState().canWatch('pet-care')).toBe(false); // no pet
    seed(petBusy(store.getState().state, clock.wall()));
    for (let i = 0; i < PET_AD_PER_DAY; i++) {
      expect(await store.getState().watchAd('pet-care')).toBe('rewarded');
      expect(store.getState().state.pets.care[FREE_PET.id]).toMatchObject({ feed: 0, brush: 0, walk: 0 });
      // Nothing to ready right after: closed until a timer runs again.
      expect(store.getState().canWatch('pet-care')).toBe(false);
      seed(petBusy(store.getState().state, clock.wall()));
    }
    expect(store.getState().canWatch('pet-care')).toBe(false);
    clock.advance(86_400_000);
    seed(petBusy(store.getState().state, clock.wall()));
    expect(store.getState().canWatch('pet-care')).toBe(true);
    store.getState().stopLoop();
  });

  it('paper-extra unlocks a second pick once a day; Union members never need it', async () => {
    const { store, clock, union } = await make();
    const ed = paperToday(clock.wall());
    expect(store.getState().pickPaper(ed.options[0])).not.toBeNull();
    expect(store.getState().pickPaper(ed.options[1])).toBeNull();
    expect(await store.getState().watchAd('paper-extra')).toBe('rewarded');
    expect(store.getState().canWatch('paper-extra')).toBe(false);
    expect(store.getState().pickPaper(ed.options[1])).not.toBeNull();
    clock.advance(86_400_000);
    expect(store.getState().canWatch('paper-extra')).toBe(true);
    union();
    expect(store.getState().canWatch('paper-extra')).toBe(false);
    store.getState().stopLoop();
  });

  it('rivalry-double needs a side, doubles stamps for 15 minutes, twice a day', async () => {
    const { store, clock } = await make();
    expect(store.getState().canWatch('rivalry-double')).toBe(false);
    store.getState().chooseSide('hell');
    expect(await store.getState().watchAd('rivalry-double')).toBe('rewarded');
    expect(store.getState().state.rivalry.doubleUntil).toBe(clock.wall() + RIVALRY_DOUBLE_MS);
    const before = store.getState().state.rivalry.stamps;
    store.getState().stamp();
    expect(store.getState().state.rivalry.stamps).toBe(before + 2);
    for (let i = 1; i < RIVALRY_AD_PER_DAY; i++) expect(await store.getState().watchAd('rivalry-double')).toBe('rewarded');
    expect(store.getState().canWatch('rivalry-double')).toBe(false);
    store.getState().stopLoop();
  });

  it('every rewarded ad fills the chest; a tier opens once', async () => {
    const { store, clock } = await make();
    const v0 = store.getState().state.vouchers;
    expect(store.getState().openChest(0)).toBe(false);
    await store.getState().watchAd('overtime-boost');
    await store.getState().watchAd('free-pull');
    store.setState({ pendingPull: null });
    store.getState().chooseSide('heaven');
    await store.getState().watchAd('rivalry-double');
    expect(store.getState().state.adChest.ads).toBe(3);
    const vBefore = store.getState().state.vouchers;
    expect(store.getState().openChest(0)).toBe(true);
    expect(store.getState().state.vouchers).toBe(vBefore + AD_CHEST_TIERS[0].vouchers);
    expect(store.getState().openChest(0)).toBe(false);
    expect(v0).toBeLessThanOrEqual(vBefore);
    clock.advance(86_400_000);
    expect(store.getState().openChest(1)).toBe(false);
    store.getState().stopLoop();
  });

  it('promote spends vouchers on a ★5 card', async () => {
    const { store, seed } = await make();
    const card = content.cards.find((c) => c.rarity === 'temp' && !c.event)!;
    seed({ vouchers: 100, cards: { [card.id]: 5 } });
    expect(store.getState().promote(card.id)).toBe(true);
    expect(store.getState().state.promoted).toContain(card.id);
    expect(store.getState().promote(card.id)).toBe(false);
    store.getState().stopLoop();
  });

  it('Travel Agent is bought once and comes back on restore', async () => {
    const { store, billing } = await make();
    expect(await store.getState().buy('travel_agent')).toBe('ok');
    expect(store.getState().state.entitlements.travelAgent).toBe(true);
    expect(await store.getState().buy('travel_agent')).toBe('error');
    expect(billing.bought).toEqual(['travel_agent']);
    store.getState().stopLoop();

    const fresh = await make();
    fresh.billing.setRestored({ ...NOTHING, travelAgent: true });
    expect(await fresh.store.getState().restorePurchases()).toBe('ok');
    expect(fresh.store.getState().state.entitlements.travelAgent).toBe(true);
    fresh.store.getState().stopLoop();
  });

  it('a pet bundle grants every pet plus holiday vouchers, is refused once all are owned, and restores its pets', async () => {
    const { store, billing } = await make();
    const special = store.getState().state.eventVouchers.special;
    expect(await store.getState().buy('christmas_bundle')).toBe('ok');
    const s = store.getState().state;
    expect(s.entitlements.premium).toEqual(expect.arrayContaining(['jinglepup', 'snowfawn']));
    expect(s.eventVouchers.special).toBe(special + 500);
    expect(await store.getState().buy('christmas_bundle')).toBe('error');
    expect(billing.bought).toEqual(['christmas_bundle']);
    store.getState().stopLoop();

    const fresh = await make();
    fresh.billing.setRestored({ ...NOTHING, premiumProducts: ['christmas_bundle', 'newyear_bundle'] });
    expect(await fresh.store.getState().restorePurchases()).toBe('ok');
    const r = fresh.store.getState().state;
    expect([...(r.entitlements.premium ?? [])].sort()).toEqual(['jinglepup', 'snowfawn', 'sparkler']);
    // Restore brings back the pets, never a second helping of vouchers.
    expect(r.eventVouchers.special).toBe(special);
    fresh.store.getState().stopLoop();
  });

  it('a milestone pack is only sold inside its 48-hour window, once', async () => {
    const { store, billing, seed, clock } = await make();
    expect(await store.getState().buy('milestone_fy3')).toBe('error');
    expect(billing.bought).toEqual([]);
    const s = store.getState().state;
    seed({ offers: { ...s.offers, fy: { 3: clock.wall() } } });
    expect(await store.getState().buy('milestone_fy3')).toBe('ok');
    expect(store.getState().state.entitlements.firstBuyUsed.milestone_fy3).toBe(true);
    expect(await store.getState().buy('milestone_fy3')).toBe('error');
    store.getState().stopLoop();
  });
});
