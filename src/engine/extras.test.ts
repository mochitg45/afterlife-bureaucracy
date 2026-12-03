import Decimal from 'break_infinity.js';
import { describe, expect, it } from 'vitest';
import { content } from '../data';
import { createInitialState, deserialize, serialize, type GameState } from './state';
import { dayKey } from './dailies';
import { allianceWeek } from './alliance';
import { cardGlobalMult, equipCard } from './gacha';
import {
  AD_CHEST_TIERS, PAPER_BOOST_MS, PAPER_SOUL_SEC, PAPER_VOUCHERS, PROMO_COST, PROMO_MULT, RIVALRY_DOUBLE_MS, RIVALRY_MIN_STAMPS,
  RIVALRY_TAKE_PART, RIVALRY_WIN, adChestToday, canPromote, chestClaimable, chooseSide, claimRivalry, countAd, grantPaperAd,
  grantRivalryDouble, openChest, paperAllowed, paperBoostMult, paperToday, paperUnread, pickPaper, promoteCard, rollRivalry,
  stampRivalry,
} from './extras';
import { MISSION_SLOTS, TRAVEL_SLOT, missionSlotCount, sanitizeMissions, startMission } from './missions';
import { applyPurchase, MILESTONE_PACKS } from './entitlements';
import { MILESTONE_OFFER_MS, milestoneOpen, nextOffer, stampMilestone, FIRST_OFFER_AFTER_MS } from './offers';

const T = new Date(2026, 11, 3, 10).getTime();
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const fresh = (): GameState => createInitialState({ wall: T, mono: 0 }, content);
const union = (s: GameState): GameState => ({ ...s, entitlements: { ...s.entitlements, unionUntilWall: T + 30 * DAY } });
const travel = (s: GameState): GameState => ({ ...s, entitlements: { ...s.entitlements, travelAgent: true } });
const SENIOR = content.cards.find((c) => c.rarity === 'senior' && !c.event)!;
const TEMP = content.cards.find((c) => c.rarity === 'temp' && !c.event)!;

describe('Card Promotions', () => {
  it('promotes a ★5 card once, for its rarity price, and its bonus counts 1.5x', () => {
    const base: GameState = { ...fresh(), vouchers: 1000, cards: { [SENIOR.id]: 5, [TEMP.id]: 4 } };
    expect(canPromote(base, content, TEMP.id)).toBe(false);
    expect(promoteCard(base, content, TEMP.id)).toBe(base);
    const p = promoteCard(base, content, SENIOR.id);
    expect(p.vouchers).toBe(1000 - PROMO_COST.senior);
    expect(p.promoted).toEqual([SENIOR.id]);
    expect(promoteCard(p, content, SENIOR.id)).toBe(p);
    const eq = equipCard(base, content, SENIOR.id);
    const eqP = equipCard(p, content, SENIOR.id);
    if (SENIOR.effect.type === 'globalMult') {
      expect(cardGlobalMult(eqP, content).toNumber()).toBeCloseTo(1 + SENIOR.effect.value * 5 * PROMO_MULT);
      expect(cardGlobalMult(eq, content).toNumber()).toBeCloseTo(1 + SENIOR.effect.value * 5);
    }
  });
  it('refuses when the wallet is short', () => {
    const s: GameState = { ...fresh(), vouchers: PROMO_COST.senior - 1, cards: { [SENIOR.id]: 5 } };
    expect(promoteCard(s, content, SENIOR.id)).toBe(s);
  });
});

describe('The Daily Departed', () => {
  it('takes one of today’s three options once; the ad unlocks a second', () => {
    const s = { ...fresh(), soulsLifetime: new Decimal(1e12) };
    const ed = paperToday(T);
    expect(ed.options).toHaveLength(3);
    const off = (['vouchers', 'treats', 'souls', 'boost'] as const).find((k) => !ed.options.includes(k))!;
    expect(pickPaper(s, off, T, new Decimal(1))).toBeNull();
    expect(paperUnread(s, T)).toBe(true);
    const a = pickPaper(s, ed.options[0], T, new Decimal(1))!;
    expect(paperUnread(a.state, T)).toBe(false);
    expect(pickPaper(a.state, ed.options[1], T, new Decimal(1))).toBeNull();
    const ad = grantPaperAd(a.state, T);
    expect(paperAllowed(ad, T)).toBe(2);
    expect(pickPaper(ad, ed.options[0], T, new Decimal(1))).toBeNull();
    const b = pickPaper(ad, ed.options[1], T, new Decimal(1))!;
    expect(b.state.paper.picks).toEqual([ed.options[0], ed.options[1]]);
    expect(pickPaper(b.state, ed.options[2], T, new Decimal(1))).toBeNull();
    // A new day, a new paper.
    expect(paperUnread(b.state, T + DAY)).toBe(true);
    expect(paperAllowed(b.state, T + DAY)).toBe(1);
  });
  it('pays each kind: vouchers, treats, capped souls, a one-hour boost', () => {
    const s = { ...fresh(), soulsLifetime: new Decimal(1000) };
    // Find days whose paper offers each kind.
    const dayWith = (k: string) => { for (let d = 0; d < 30; d++) if (paperToday(T + d * DAY).options.includes(k as never)) return T + d * DAY; throw new Error(k); };
    expect(pickPaper(s, 'vouchers', dayWith('vouchers'), new Decimal(1))!.reward.vouchers).toBe(PAPER_VOUCHERS);
    expect(pickPaper(s, 'treats', dayWith('treats'), new Decimal(1))!.state.pets.treats).toBe(s.pets.treats + 5);
    const w = dayWith('souls');
    expect(pickPaper(s, 'souls', w, new Decimal(0.001))!.reward.souls.toNumber()).toBeCloseTo(0.001 * PAPER_SOUL_SEC);
    expect(pickPaper(s, 'souls', w, new Decimal(1e9))!.reward.souls.toNumber()).toBeCloseTo(10);
    const bw = dayWith('boost');
    const boosted = pickPaper(s, 'boost', bw, new Decimal(1))!.state;
    expect(paperBoostMult(boosted, bw + PAPER_BOOST_MS - 1)).toBe(1.5);
    expect(paperBoostMult(boosted, bw + PAPER_BOOST_MS)).toBe(1);
  });
  it('gives Union members the second pick for free', () => {
    const s = union(fresh());
    expect(paperAllowed(s, T)).toBe(2);
    const ed = paperToday(T);
    const a = pickPaper(s, ed.options[0], T, new Decimal(1))!;
    expect(pickPaper(a.state, ed.options[1], T, new Decimal(1))).not.toBeNull();
    expect(paperAllowed(fresh(), T)).toBe(1);
  });
});

describe('Heaven vs Hell Week', () => {
  it('counts stamps only after a side is chosen, double during a push', () => {
    let s = stampRivalry(fresh(), T);
    expect(s.rivalry.stamps).toBe(0);
    s = chooseSide(s, 'hell', T);
    expect(chooseSide(s, 'heaven', T).rivalry.side).toBe('hell');
    s = stampRivalry(stampRivalry(s, T), T);
    expect(s.rivalry.stamps).toBe(2);
    s = grantRivalryDouble(s, T);
    s = stampRivalry(s, T + 1);
    expect(s.rivalry.stamps).toBe(4);
    s = stampRivalry(s, T + RIVALRY_DOUBLE_MS);
    expect(s.rivalry.stamps).toBe(5);
  });
  it('rolls a finished week into pending and pays winners more, nothing under the minimum', () => {
    let s = chooseSide(fresh(), 'heaven', T);
    for (let i = 0; i < RIVALRY_MIN_STAMPS; i++) s = stampRivalry(s, T);
    const next = rollRivalry(s, T + WEEK);
    expect(next.rivalry.week).toBe(allianceWeek(T + WEEK));
    expect(next.rivalry.side).toBe('');
    expect(next.rivalry.pending).toEqual({ week: allianceWeek(T), side: 'heaven', stamps: RIVALRY_MIN_STAMPS });
    expect(claimRivalry(next, 'heaven').vouchers).toBe(RIVALRY_WIN);
    expect(claimRivalry(next, 'tie').vouchers).toBe(RIVALRY_WIN);
    const lost = claimRivalry(next, 'hell');
    expect(lost.vouchers).toBe(RIVALRY_TAKE_PART);
    expect(lost.state.vouchers).toBe(next.vouchers + RIVALRY_TAKE_PART);
    expect(lost.state.rivalry.pending).toBeNull();
    expect(claimRivalry(lost.state, 'hell').vouchers).toBe(0);
    const few = rollRivalry(stampRivalry(chooseSide(fresh(), 'hell', T), T), T + WEEK);
    expect(claimRivalry(few, 'hell').vouchers).toBe(0);
  });
});

describe('Ad chest', () => {
  it('opens tiers at 3, 6 and 10 ads, each once, and resets the next day', () => {
    let s = fresh();
    for (let i = 0; i < 2; i++) s = countAd(s, T);
    expect(chestClaimable(s, T)).toEqual([]);
    s = countAd(s, T);
    expect(chestClaimable(s, T)).toEqual([0]);
    expect(openChest(s, 1, T).tier).toBeNull();
    const o = openChest(s, 0, T);
    expect(o.tier).toEqual(AD_CHEST_TIERS[0]);
    expect(o.state.vouchers).toBe(s.vouchers + AD_CHEST_TIERS[0].vouchers);
    expect(o.state.pets.treats).toBe(s.pets.treats + AD_CHEST_TIERS[0].treats);
    expect(openChest(o.state, 0, T).tier).toBeNull();
    s = o.state;
    for (let i = 0; i < 7; i++) s = countAd(s, T);
    expect(chestClaimable(s, T)).toEqual([1, 2]);
    expect(adChestToday(s, T + DAY).ads).toBe(0);
    expect(chestClaimable(s, T + DAY)).toEqual([]);
    expect(countAd(s, T + DAY).adChest).toMatchObject({ day: dayKey(T + DAY), ads: 1, opened: [] });
  });
  it('counts a placement’s daily allowance alongside the chest', () => {
    const s = countAd(countAd(fresh(), T, 'petN'), T, 'rivalryN');
    expect(adChestToday(s, T)).toMatchObject({ ads: 2, petN: 1, rivalryN: 1 });
  });
  it('pays double while the Union Membership runs', () => {
    let s = union(fresh());
    for (let i = 0; i < 3; i++) s = countAd(s, T);
    const o = openChest(s, 0, T);
    expect(o.state.vouchers).toBe(s.vouchers + 2 * AD_CHEST_TIERS[0].vouchers);
    expect(o.state.pets.treats).toBe(s.pets.treats + 2 * AD_CHEST_TIERS[0].treats);
  });
});

describe('Travel Agent', () => {
  const card = content.cards.find((c) => !c.event && c.rarity === 'fulltime')!;
  const withCard = (s: GameState): GameState => ({ ...s, cards: { [card.id]: 1 } });
  it('opens the 4th slot only for owners, and every trip is 25% shorter', () => {
    const s = withCard(fresh());
    expect(missionSlotCount(s)).toBe(3);
    expect(startMission(s, content, TRAVEL_SLOT, [card.id], T)).toBe(s);
    const owner = travel(s);
    expect(missionSlotCount(owner)).toBe(4);
    const sent = startMission(owner, content, TRAVEL_SLOT, [card.id], T);
    expect(sent.missions.active[0].endsWall).toBe(T + MISSION_SLOTS[TRAVEL_SLOT].ms * 0.75);
    expect(startMission(owner, content, 0, [card.id], T).missions.active[0].endsWall).toBe(T + MISSION_SLOTS[0].ms * 0.75);
    expect(startMission(s, content, 0, [card.id], T).missions.active[0].endsWall).toBe(T + MISSION_SLOTS[0].ms);
  });
  it('a purchase grants it, and a save keeps slot 3 only for owners', () => {
    const owner = applyPurchase(withCard(fresh()), content, 'travel_agent', T, new Decimal(1));
    expect(owner.entitlements.travelAgent).toBe(true);
    const away = startMission(owner, content, TRAVEL_SLOT, [card.id], T);
    expect(deserialize(serialize(away), content).missions.active).toHaveLength(1);
    const raw = { active: [{ slot: TRAVEL_SLOT, place: 'hell', cards: [card.id], endsWall: T }] };
    expect(sanitizeMissions(raw).active).toEqual([]);
    expect(sanitizeMissions(raw, true).active).toHaveLength(1);
  });
});

describe('Milestone offers', () => {
  const player = (fy: number): GameState => {
    const s = fresh();
    return { ...s, fiscalYear: fy, onboarding: { ...s.onboarding, trainingStep: 3 }, dailies: { ...s.dailies, date: dayKey(T) }, firstSeenWallClock: T - 10 * DAY, entitlements: { ...s.entitlements, removeAds: true } };
  };
  it('stamps the first time each milestone year is reached, and only then', () => {
    const s = stampMilestone(player(3), T);
    expect(s.offers.fy).toEqual({ 3: T });
    expect(stampMilestone(s, T + DAY)).toBe(s);
    expect(stampMilestone(player(4), T)).toEqual(player(4));
  });
  it('offers the pack for 48 hours, until bought', () => {
    const s = stampMilestone(player(5), T);
    expect(milestoneOpen(s, 'milestone_fy5', T)).toBe(true);
    expect(milestoneOpen(s, 'milestone_fy3', T)).toBe(false);
    expect(nextOffer(s, T + FIRST_OFFER_AFTER_MS)?.product).toBe('milestone_fy5');
    expect(milestoneOpen(s, 'milestone_fy5', T + MILESTONE_OFFER_MS - 1)).toBe(true);
    expect(milestoneOpen(s, 'milestone_fy5', T + MILESTONE_OFFER_MS)).toBe(false);
    const bought = applyPurchase(s, content, 'milestone_fy5', T, new Decimal(1));
    expect(milestoneOpen(bought, 'milestone_fy5', T)).toBe(false);
  });
  it('pays vouchers, treats and a card of the pack’s rarity, and the stamp survives a save', () => {
    expect(MILESTONE_PACKS.map((m) => [m.vouchers, m.treats])).toEqual([[100, 10], [200, 20], [450, 40]]);
    for (const m of MILESTONE_PACKS) {
      const s = stampMilestone(player(m.fy), T);
      const r = applyPurchase(s, content, m.product, T, new Decimal(1));
      expect(r.vouchers).toBe(s.vouchers + m.vouchers);
      expect(r.pets.treats).toBe(s.pets.treats + m.treats);
      const got = Object.keys(r.cards).filter((id) => !(id in s.cards));
      expect(got).toHaveLength(1);
      expect(content.cards.find((c) => c.id === got[0])!.rarity).toBe(m.rarity);
      expect(deserialize(serialize(s), content).offers.fy).toEqual({ [m.fy]: T });
    }
  });
});
