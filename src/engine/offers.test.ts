import { describe, expect, it } from 'vitest';
import { createInitialState, type GameState } from './state';
import { content } from '../data';
import { markOfferShown, nextOffer, offerCandidates, snoozeOffers, OFFER_REVIEW_GAP_MS, FIRST_OFFER_AFTER_MS } from './offers';
import { grantPremium } from './premium';

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const OPEN = T0 + FIRST_OFFER_AFTER_MS; // the first moment an offer may show
const LATER = T0 + 4 * DAY; // past the Starter Pack's 3-day window

/** A player past the tutorial, on a known day, who joined at T0. */
function player(patch: Partial<GameState> = {}): GameState {
  const s = createInitialState({ wall: T0, mono: 0 }, content);
  return { ...s, onboarding: { ...s.onboarding, trainingStep: 3 }, dailies: { ...s.dailies, date: '2026-10-19' }, ...patch };
}

describe('store offer pop-up', () => {
  it('never shows during the tutorial', () => {
    const s = player();
    expect(nextOffer({ ...s, onboarding: { ...s.onboarding, trainingStep: 2 } }, OPEN)).toBeNull();
  });
  it("stays away for a new player's first hour", () => {
    expect(nextOffer(player(), OPEN - 1)).toBeNull();
    expect(nextOffer(player(), OPEN)).not.toBeNull();
  });
  it('leads with the limited Halloween pet while Halloween runs, then the Starter Pack', () => {
    expect(nextOffer(player(), OPEN, 'halloween')?.product).toBe('pumpkat_bundle');
    expect(nextOffer(player(), OPEN, null)?.product).toBe('starter_pack');
    expect(nextOffer(player(), LATER, null)?.product).toBe('cerberus_bundle');
  });
  it('never offers the pet outside Halloween or once owned', () => {
    const owned = grantPremium(player(), ['pumpkat']);
    expect(nextOffer(owned, LATER, 'halloween')?.product).not.toBe('pumpkat_bundle');
    expect(nextOffer(player(), LATER, 'weekly-2026-10-16')?.product).not.toBe('pumpkat_bundle');
  });
  it('leads with the Christmas pet during Holiday Overtime, never at Halloween, never once owned', () => {
    expect(nextOffer(player(), OPEN, 'christmas')?.product).toBe('jinglepup_bundle');
    expect(nextOffer(player(), OPEN, 'halloween')?.product).not.toBe('jinglepup_bundle');
    expect(nextOffer(grantPremium(player(), ['jinglepup']), LATER, 'christmas')?.product).not.toBe('jinglepup_bundle');
  });
  it('offers both Christmas pets during Holiday Overtime, the one shown longest ago first', () => {
    const first = nextOffer(player(), OPEN, 'christmas')!;
    expect(first.product).toBe('jinglepup_bundle');
    expect(nextOffer(markOfferShown(player(), first.id), OPEN, 'christmas')?.product).toBe('snowfawn_bundle');
  });
  it('offers the Christmas bundle during Holiday Overtime after the pets, until both pets are owned', () => {
    let s = player();
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) { const o = nextOffer(s, OPEN, 'christmas')!; seen.push(o.product); s = markOfferShown(s, o.id); }
    expect(seen).toEqual(['jinglepup_bundle', 'snowfawn_bundle', 'christmas_bundle']);
    expect(offerCandidates(grantPremium(player(), ['jinglepup']), LATER, 'christmas').map((o) => o.product)).toContain('christmas_bundle');
    expect(offerCandidates(grantPremium(player(), ['jinglepup', 'snowfawn']), LATER, 'christmas').map((o) => o.product)).not.toContain('christmas_bundle');
    expect(offerCandidates(player(), LATER, 'newyear').map((o) => o.product)).not.toContain('christmas_bundle');
  });
  it('offers Sparkler then the New Year bundle during Fiscal New Year, and neither once Sparkler is owned', () => {
    const list = offerCandidates(player(), LATER, 'newyear').map((o) => o.product);
    expect(list.slice(0, 2)).toEqual(['sparkler_bundle', 'newyear_bundle']);
    const owned = offerCandidates(grantPremium(player(), ['sparkler']), LATER, 'newyear').map((o) => o.product);
    expect(owned).not.toContain('sparkler_bundle');
    expect(owned).not.toContain('newyear_bundle');
    expect(offerCandidates(player(), LATER, 'christmas').map((o) => o.product)).not.toContain('newyear_bundle');
  });
  it('rotates to the offer shown longest ago on each app open', () => {
    let s = player();
    const first = nextOffer(s, LATER)!;
    s = markOfferShown(s, first.id);
    const second = nextOffer(s, LATER)!;
    expect(second.id).not.toBe(first.id);
    s = markOfferShown(s, second.id);
    expect(nextOffer(s, LATER)!.id).toBe(first.id);
  });
  it('"Don\'t show again today" silences it until the next day', () => {
    const s = snoozeOffers(player());
    expect(nextOffer(s, LATER)).toBeNull();
    expect(nextOffer({ ...s, dailies: { ...s.dailies, date: '2026-10-20' } }, LATER)).not.toBeNull();
  });
  it('waits after a rating prompt', () => {
    const s = player({ review: { asks: 1, lastWall: LATER } });
    expect(nextOffer(s, LATER + 60_000)).toBeNull();
    expect(nextOffer(s, LATER + OFFER_REVIEW_GAP_MS + 1)).not.toBeNull();
  });
  it('skips what the player already owns', () => {
    const s = grantPremium({ ...player(), entitlements: { ...player().entitlements, removeAds: true } }, ['cerberus']);
    expect(nextOffer(s, LATER)).toBeNull();
  });
});
