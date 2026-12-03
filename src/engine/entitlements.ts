import type Decimal from 'break_infinity.js';
import type { EventPool, GameState } from './state';
import type { Content } from './content';
// Type-only: the engine never loads a platform module at runtime, so importing the product
// id union here costs nothing and keeps one source of truth for the store ids.
import type { ProductId } from '../platform/billing';
import { grantVouchersExact } from './vouchers';
import { buyEventPass } from './events';
import { grantPremium, petBundle, premiumForProduct } from './premium';
import { bankCard, keptCard } from './gacha';

/** Union Membership: +25% on everything the office earns, for as long as it runs. */
export const UNION_GLOBAL_MULT = 1.25;
/** Vouchers handed to a member on each daily rollover. Exact — never multiplied. */
export const UNION_ROLLOVER_VOUCHERS = 2;
/** One month of membership per purchase. */
export const UNION_PERIOD_MS = 30 * 86_400_000;
/** Remove-Ads pays double on the Overnight Backlog Report, permanently. */
export const REMOVE_ADS_OFFLINE_MULT = 2;
/** The Starter Pack is only offered to a clerk who joined within this window. */
export const STARTER_PACK_WINDOW_MS = 3 * 86_400_000;
export const STARTER_PACK_VOUCHERS = 200;
export const STARTER_PACK_CARD = 'c-grandma-liu';
/** KC equal to half an hour of the player's current income. */
export const STARTER_PACK_KC_SECONDS = 1800;

/**
 * Event-voucher packs and bundles: which wallet they fill (weekly themes or holiday
 * specials), how many event vouchers, and any regular vouchers a bundle adds.
 */
export const EVENT_PACKS: Partial<Record<ProductId, { pool: EventPool; amount: number; vouchers: number }>> = {
  weekly_vouchers_200: { pool: 'weekly', amount: 200, vouchers: 0 },
  weekly_vouchers_550: { pool: 'weekly', amount: 550, vouchers: 0 },
  weekly_bundle: { pool: 'weekly', amount: 300, vouchers: 100 },
  holiday_vouchers_200: { pool: 'special', amount: 200, vouchers: 0 },
  holiday_vouchers_1200: { pool: 'special', amount: 1200, vouchers: 0 },
  holiday_bundle: { pool: 'special', amount: 700, vouchers: 200 },
};

/** Voucher packs and what each one pays out. Everything else is an entitlement, not a quantity. */
export const VOUCHER_PACKS: Partial<Record<ProductId, number>> = {
  vouchers_10: 100,
  vouchers_55: 550,
  vouchers_120: 1200,
  vouchers_300: 3000,
};

/**
 * Milestone offers: a one-time pack offered for 48 hours after the player first reaches Fiscal
 * Year 3, 5 and 10 (see offers.ts). Vouchers and treats are exact; the card is the first kept card
 * of that rarity the player does not own yet (or one more copy of their least-starred one).
 */
export const MILESTONE_PACKS: readonly { fy: number; product: ProductId; vouchers: number; treats: number; rarity: 'senior' | 'executive' }[] = [
  { fy: 3, product: 'milestone_fy3', vouchers: 400, treats: 10, rarity: 'senior' },
  { fy: 5, product: 'milestone_fy5', vouchers: 700, treats: 20, rarity: 'senior' },
  { fy: 10, product: 'milestone_fy10', vouchers: 1500, treats: 40, rarity: 'executive' },
];
export const milestonePack = (id: ProductId) => MILESTONE_PACKS.find((m) => m.product === id);

/** The card a milestone pack guarantees: a new one if any is left, else the least-starred. */
export function milestoneCard(state: Pick<GameState, 'cards'>, content: Content, rarity: string): string | undefined {
  const pool = content.cards.filter((c) => c.rarity === rarity && keptCard(c));
  const fresh = pool.find((c) => !(c.id in state.cards));
  if (fresh) return fresh.id;
  return [...pool].sort((a, b) => (state.cards[a.id] ?? 0) - (state.cards[b.id] ?? 0))[0]?.id;
}

/** Travel Agent: a 4th Field Mission slot, and every trip 25% shorter, for good. */
export const ownsTravelAgent = (state: EntitlementHolder): boolean => state.entitlements.travelAgent === true;

/** Only the field every check below reads, so a React caller can subscribe to it alone. */
export type EntitlementHolder = Pick<GameState, 'entitlements'>;

export function unionActive(state: EntitlementHolder, nowWall: number): boolean {
  return state.entitlements.unionUntilWall > nowWall;
}

/** The membership's slice of the global multiplier: 1 when it has lapsed. */
export function unionGlobalMult(state: EntitlementHolder, nowWall: number): number {
  return unionActive(state, nowWall) ? UNION_GLOBAL_MULT : 1;
}

/** Remove-Ads is the only thing that scales offline earnings; ×1 without it. */
export function offlineEarningsMult(state: EntitlementHolder): number {
  return state.entitlements.removeAds ? REMOVE_ADS_OFFLINE_MULT : 1;
}

export type StarterPackWallet = Pick<GameState, 'entitlements' | 'firstSeenWallClock'>;

/** Once, and only inside the first three days on the job. */
export function starterPackEligible(state: StarterPackWallet, nowWall: number): boolean {
  return !state.entitlements.starterPackBought && nowWall - state.firstSeenWallClock <= STARTER_PACK_WINDOW_MS;
}

/**
 * Applies a completed purchase. The store has already been paid by the time this runs, so
 * every grant lands unconditionally: whether the Starter Pack was still on offer is the
 * caller's call (`starterPackEligible`), made *before* the billing flow, never here — a
 * refused grant after a successful charge would cost the player money for nothing.
 *
 * Voucher grants go through `grantVouchersExact`: a purchased quantity is a quantity, not
 * something the requisition perks get to multiply.
 */
export function applyPurchase(
  state: GameState,
  content: Content,
  id: ProductId,
  nowWall: number,
  kcPerSec: Decimal,
): GameState {
  const next: GameState = { ...state, stats: { ...state.stats, purchases: state.stats.purchases + 1 } };
  const pack = VOUCHER_PACKS[id];
  if (pack) {
    const firstBuy = !next.entitlements.firstBuyUsed[id];
    const withVouchers = grantVouchersExact(next, firstBuy ? pack * 2 : pack);
    return firstBuy
      ? { ...withVouchers, entitlements: { ...withVouchers.entitlements, firstBuyUsed: { ...withVouchers.entitlements.firstBuyUsed, [id]: true } } }
      : withVouchers;
  }
  const premium = premiumForProduct(id);
  if (premium) return grantPremium(grantVouchersExact(next, premium.vouchers), [premium.id]);
  const bundle = petBundle(id);
  if (bundle) {
    const withPets = grantPremium(next, bundle.pets);
    return { ...withPets, eventVouchers: { ...withPets.eventVouchers, special: withPets.eventVouchers.special + bundle.eventVouchers } };
  }
  const eventPack = EVENT_PACKS[id];
  if (eventPack) {
    const withVouchers = eventPack.vouchers ? grantVouchersExact(next, eventPack.vouchers) : next;
    return { ...withVouchers, eventVouchers: { ...withVouchers.eventVouchers, [eventPack.pool]: withVouchers.eventVouchers[eventPack.pool] + eventPack.amount } };
  }
  switch (id) {
    case 'weekly_pass':
      return buyEventPass(next, content, 'weekly');
    case 'holiday_pass':
      return buyEventPass(next, content, 'special');
    case 'remove_ads':
      return { ...next, entitlements: { ...next.entitlements, removeAds: true } };
    case 'travel_agent':
      return { ...next, entitlements: { ...next.entitlements, travelAgent: true } };
    case 'milestone_fy3':
    case 'milestone_fy5':
    case 'milestone_fy10': {
      const m = milestonePack(id)!;
      const withVouchers = grantVouchersExact(next, m.vouchers);
      const cards = { ...withVouchers.cards };
      const cardShards = { ...withVouchers.cardShards };
      const cardSpares = { ...withVouchers.cardSpares };
      const card = milestoneCard(withVouchers, content, m.rarity);
      const kc = card ? bankCard(content, cards, cardShards, cardSpares, card, withVouchers.kc, kcPerSec).kc : withVouchers.kc;
      return {
        ...withVouchers,
        cards,
        cardShards,
        cardSpares,
        kc,
        pets: { ...withVouchers.pets, treats: withVouchers.pets.treats + m.treats },
        // Bought once: the offer never comes back.
        entitlements: { ...withVouchers.entitlements, firstBuyUsed: { ...withVouchers.entitlements.firstBuyUsed, [id]: true } },
      };
    }
    case 'union_monthly':
      // Renewing early extends the term rather than restarting it; renewing after a lapse
      // starts from now, so a lapsed month is never paid for twice.
      return {
        ...next,
        entitlements: {
          ...next.entitlements,
          unionUntilWall: Math.max(nowWall, next.entitlements.unionUntilWall) + UNION_PERIOD_MS,
        },
      };
    case 'starter_pack': {
      const withVouchers = grantVouchersExact(next, STARTER_PACK_VOUCHERS);
      const card = content.cards.find((c) => c.id === STARTER_PACK_CARD);
      // max(stars, 1): a player who already pulled the card keeps their star rank.
      const cards = card ? { ...withVouchers.cards, [card.id]: Math.max(withVouchers.cards[card.id] ?? 0, 1) } : withVouchers.cards;
      return {
        ...withVouchers,
        cards,
        kc: withVouchers.kc.add(kcPerSec.mul(STARTER_PACK_KC_SECONDS)),
        entitlements: { ...withVouchers.entitlements, starterPackBought: true },
      };
    }
    default:
      return next;
  }
}
