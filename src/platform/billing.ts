import { Capacitor } from '@capacitor/core';
import { Purchases, PRODUCT_CATEGORY, PURCHASES_ERROR_CODE } from '@revenuecat/purchases-capacitor';
import type { CustomerInfo, PurchasesStoreProduct } from '@revenuecat/purchases-capacitor';
import { isDevBuild } from './adUnits';
import { t } from '../i18n';
import { premiumIdsForProduct } from '../engine/premium';

export type ProductId =
  | 'vouchers_10'
  | 'vouchers_55'
  | 'vouchers_120'
  | 'vouchers_300'
  | 'remove_ads'
  | 'starter_pack'
  | 'union_monthly'
  | 'weekly_vouchers_200'
  | 'weekly_vouchers_550'
  | 'weekly_bundle'
  | 'holiday_vouchers_200'
  | 'holiday_vouchers_1200'
  | 'holiday_bundle'
  | 'weekly_pass'
  | 'holiday_pass'
  | 'cerberus_bundle'
  | 'pumpkat_bundle'
  | 'jinglepup_bundle'
  | 'snowfawn_bundle'
  | 'sparkler_bundle'
  | 'christmas_bundle'
  | 'newyear_bundle'
  | 'travel_agent'
  | 'milestone_fy3'
  | 'milestone_fy5'
  | 'milestone_fy10';

export const PRODUCT_IDS: readonly ProductId[] = [
  'vouchers_10',
  'vouchers_55',
  'vouchers_120',
  'vouchers_300',
  'remove_ads',
  'starter_pack',
  'union_monthly',
  'weekly_vouchers_200',
  'weekly_vouchers_550',
  'weekly_bundle',
  'holiday_vouchers_200',
  'holiday_vouchers_1200',
  'holiday_bundle',
  'weekly_pass',
  'holiday_pass',
  'cerberus_bundle',
  'pumpkat_bundle',
  'jinglepup_bundle',
  'snowfawn_bundle',
  'sparkler_bundle',
  'christmas_bundle',
  'newyear_bundle',
  'travel_agent',
  'milestone_fy3',
  'milestone_fy5',
  'milestone_fy10',
] as const;

/**
 * App Store product ids that differ from Play's. Apple never lets a deleted product id be
 * reused, and `remove_ads` was spent on the App Store record before iOS had ads. RevenueCat
 * attaches both to the same `remove_ads` entitlement, so only this lookup knows.
 */
const IOS_STORE_IDS: Partial<Record<ProductId, string>> = { remove_ads: 'remove_ads_v2' };

export function storeProductId(id: ProductId, platform: string = Capacitor.getPlatform()): string {
  return (platform === 'ios' && IOS_STORE_IDS[id]) || id;
}

/** The only subscription; everything else is a one-shot or non-consumable purchase. */
export const SUBSCRIPTION_PRODUCT_IDS: readonly ProductId[] = ['union_monthly'] as const;

/** RevenueCat entitlement identifiers, as configured in the RevenueCat dashboard. */
export const ENTITLEMENT_REMOVE_ADS = 'remove_ads';
export const ENTITLEMENT_UNION = 'union';

/**
 * Public RevenueCat SDK keys. Public by design — they identify the app to RevenueCat and
 * ship inside the APK. Secret keys never appear in this repository.
 */
export const REVENUECAT_TEST_KEY = 'test_KVdHDShyXRlyPVWbhZFJxMJFQLg';
export const REVENUECAT_PLAY_KEY = 'goog_qrKNtlMXOEqzWLCObOPioONRTFb';

/**
 * The iOS public key (an `appl_…` string) is injected at build time via
 * `VITE_REVENUECAT_IOS_KEY`, not hardcoded here — unlike the Play key, which ships as source
 * because it is baked into every Android build the same way. If CI does not inject it, this
 * is empty and `init()` below skips `Purchases.configure`, degrading like an unconfigured SDK.
 */
export function revenueCatIosKey(): string {
  return import.meta.env.VITE_REVENUECAT_IOS_KEY ?? '';
}

export function revenueCatApiKey(dev: boolean = isDevBuild()): string {
  if (dev) return REVENUECAT_TEST_KEY;
  return Capacitor.getPlatform() === 'ios' ? revenueCatIosKey() : REVENUECAT_PLAY_KEY;
}

/**
 * Wall-clock stamp used for an active Union entitlement with no expiry date (a lifetime
 * grant or a promo). Year 3000 — far enough out to read as "no expiry", small enough to
 * stay safe in date arithmetic.
 */
export const UNION_NO_EXPIRY_WALL = 32_503_680_000_000;

export interface Product {
  id: ProductId;
  price: string;
  title: string;
}
export type PurchaseResult = 'ok' | 'cancelled' | 'error';
export interface Restored {
  removeAds: boolean;
  unionUntilWall: number;
  starterPackBought: boolean;
  /** Product ids of premium-staff and pet bundles this account has bought (non-consumable). */
  premiumProducts?: string[];
  /** Travel Agent (non-consumable) is owned. */
  travelAgent?: boolean;
}
export interface Billing {
  init(): Promise<void>;
  products(): Promise<Product[]>;
  purchase(id: ProductId): Promise<PurchaseResult>;
  /** User-initiated: the store may show account pickers or sign-in prompts. */
  restore(): Promise<Restored>;
  /**
   * Silent read of what the store currently believes this account owns. Safe to call on
   * every boot and resume — no UI, no prompts — which is how a subscription renewal (or a
   * lapse handled as "never take away") reaches a save that has been offline for a month.
   */
  sync(): Promise<Restored>;
  /**
   * Mid-session entitlement changes pushed by the store. Returns an unsubscribe function.
   * Optional: only the native implementation has anything to push.
   */
  onUpdate?(cb: (restored: Restored) => void): () => void;
}

/** Nothing owned. The caller's merge never takes away, so this is always a safe answer. */
const NOTHING_RESTORED: Restored = { removeAds: false, unionUntilWall: 0, starterPackBought: false };

/** How long the web mock pretends a purchase flow takes. */
export const WEB_PURCHASE_DURATION_MS = 300;

const WEB_CATALOGUE: Record<ProductId, { price: string; title: string }> = {
  vouchers_10: { price: '$0.99', title: t('product.vouchers_10') },
  vouchers_55: { price: '$4.99', title: t('product.vouchers_55') },
  vouchers_120: { price: '$9.99', title: t('product.vouchers_120') },
  vouchers_300: { price: '$19.99', title: t('product.vouchers_300') },
  remove_ads: { price: '$4.99', title: t('product.remove_ads') },
  starter_pack: { price: '$2.99', title: t('product.starter_pack') },
  union_monthly: { price: '$3.99', title: t('product.union_monthly') },
  weekly_vouchers_200: { price: '$1.99', title: t('product.weekly_vouchers_200') },
  weekly_vouchers_550: { price: '$4.99', title: t('product.weekly_vouchers_550') },
  weekly_bundle: { price: '$2.99', title: t('product.weekly_bundle') },
  holiday_vouchers_200: { price: '$1.99', title: t('product.holiday_vouchers_200') },
  holiday_vouchers_1200: { price: '$9.99', title: t('product.holiday_vouchers_1200') },
  holiday_bundle: { price: '$5.99', title: t('product.holiday_bundle') },
  weekly_pass: { price: '$1.99', title: t('product.weekly_pass') },
  holiday_pass: { price: '$3.99', title: t('product.holiday_pass') },
  cerberus_bundle: { price: '$4.99', title: t('product.cerberus_bundle') },
  pumpkat_bundle: { price: '$2.99', title: t('product.pumpkat_bundle') },
  jinglepup_bundle: { price: '$2.99', title: t('product.jinglepup_bundle') },
  snowfawn_bundle: { price: '$2.99', title: t('product.snowfawn_bundle') },
  sparkler_bundle: { price: '$2.99', title: t('product.sparkler_bundle') },
  christmas_bundle: { price: '$6.99', title: t('product.christmas_bundle') },
  newyear_bundle: { price: '$4.99', title: t('product.newyear_bundle') },
  travel_agent: { price: '$4.99', title: t('product.travel_agent') },
  milestone_fy3: { price: '$2.99', title: t('product.milestone_fy3') },
  milestone_fy5: { price: '$4.99', title: t('product.milestone_fy5') },
  milestone_fy10: { price: '$9.99', title: t('product.milestone_fy10') },
};

/**
 * Browser and test fallback: a mock catalogue, nothing to restore, and a purchase that
 * succeeds only in a development build.
 *
 * The success is gated on `isDevBuild()` deliberately: there is no payment behind a web
 * build, so a production one that answered `'ok'` would hand out every product for free.
 */
export const webBilling: Billing = {
  async init() {},
  async products() {
    return PRODUCT_IDS.map((id) => ({ id, ...WEB_CATALOGUE[id] }));
  },
  purchase() {
    if (!isDevBuild()) return Promise.resolve<PurchaseResult>('error');
    return new Promise<PurchaseResult>((resolve) => {
      setTimeout(() => resolve('ok'), WEB_PURCHASE_DURATION_MS);
    });
  },
  async restore() {
    return { ...NOTHING_RESTORED };
  },
  // There is no web store to ask, and the caller's merge only ever adds, so answering
  // "nothing" leaves the entitlements the save already holds exactly as they are.
  async sync() {
    return { ...NOTHING_RESTORED };
  },
};

function readEntitlements(customerInfo: CustomerInfo): Restored {
  const active = customerInfo.entitlements.active ?? {};
  const union = active[ENTITLEMENT_UNION];
  return {
    removeAds: Boolean(active[ENTITLEMENT_REMOVE_ADS]?.isActive),
    unionUntilWall: union?.isActive ? (union.expirationDateMillis ?? UNION_NO_EXPIRY_WALL) : 0,
    starterPackBought: (customerInfo.allPurchasedProductIdentifiers ?? []).includes('starter_pack'),
    premiumProducts: (customerInfo.allPurchasedProductIdentifiers ?? []).filter((p) => premiumIdsForProduct(p).length > 0),
    travelAgent: (customerInfo.allPurchasedProductIdentifiers ?? []).includes('travel_agent'),
  };
}

/**
 * RevenueCat billing. Every SDK call is guarded so a store outage degrades to an empty
 * catalogue or an `'error'` result instead of throwing into the UI.
 *
 * Not exercised by tests — there is no Play Billing under jsdom. Typed against the
 * plugin's published definitions and covered by `tsc` only.
 */
export const revenueCatBilling: Billing = (() => {
  async function fetchProducts(ids: readonly ProductId[], type: PRODUCT_CATEGORY): Promise<PurchasesStoreProduct[]> {
    if (ids.length === 0) return [];
    try {
      const { products } = await Purchases.getProducts({ productIdentifiers: ids.map((id) => storeProductId(id)), type });
      return products;
    } catch {
      return [];
    }
  }

  async function findProduct(id: ProductId): Promise<PurchasesStoreProduct | undefined> {
    const category = SUBSCRIPTION_PRODUCT_IDS.includes(id)
      ? PRODUCT_CATEGORY.SUBSCRIPTION
      : PRODUCT_CATEGORY.NON_SUBSCRIPTION;
    return (await fetchProducts([id], category)).find((p) => p.identifier === storeProductId(id));
  }

  return {
    async init() {
      const apiKey = revenueCatApiKey();
      // No iOS key injected at build time: leave the SDK unconfigured rather than call
      // `configure` with an empty string. Every later call already degrades safely when
      // unconfigured (empty catalogue, 'error' purchases), so this is just that same path.
      if (!apiKey) return;
      try {
        await Purchases.configure({ apiKey });
      } catch {
        /* unconfigured: every later call degrades on its own */
      }
    },

    async products() {
      const oneOff = PRODUCT_IDS.filter((id) => !SUBSCRIPTION_PRODUCT_IDS.includes(id));
      const [nonSubs, subs] = await Promise.all([
        fetchProducts(oneOff, PRODUCT_CATEGORY.NON_SUBSCRIPTION),
        fetchProducts(SUBSCRIPTION_PRODUCT_IDS, PRODUCT_CATEGORY.SUBSCRIPTION),
      ]);
      const byId = new Map(
        [...nonSubs, ...subs].map((p) => [p.identifier, { price: p.priceString, title: p.title }] as const),
      );
      // Keep the catalogue in the declared order and drop anything the store did not return.
      return PRODUCT_IDS.flatMap((id) => {
        const found = byId.get(storeProductId(id));
        return found ? [{ id, price: found.price, title: found.title }] : [];
      });
    },

    async purchase(id) {
      const product = await findProduct(id);
      if (!product) return 'error';
      try {
        await Purchases.purchaseStoreProduct({ product });
        return 'ok';
      } catch (err) {
        const e = err as { code?: string; userCancelled?: boolean | null };
        const cancelled = e?.userCancelled === true || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
        return cancelled ? 'cancelled' : 'error';
      }
    },

    async restore() {
      try {
        const { customerInfo } = await Purchases.restorePurchases();
        return readEntitlements(customerInfo);
      } catch {
        return { ...NOTHING_RESTORED };
      }
    },

    async sync() {
      try {
        const { customerInfo } = await Purchases.getCustomerInfo();
        return readEntitlements(customerInfo);
      } catch {
        // An outage reports nothing; the caller's merge keeps what the save already holds.
        return { ...NOTHING_RESTORED };
      }
    },

    onUpdate(cb) {
      let id: string | undefined;
      let cancelled = false;
      Purchases.addCustomerInfoUpdateListener((customerInfo) => cb(readEntitlements(customerInfo)))
        .then((listenerId) => {
          if (cancelled) void Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: listenerId });
          else id = listenerId;
        })
        .catch(() => {
          /* unconfigured SDK: no pushes, and boot/resume sync still covers renewals */
        });
      return () => {
        cancelled = true;
        if (id) void Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: id }).catch(() => {});
      };
    },
  };
})();

export function pickBilling(): Billing {
  return Capacitor.isNativePlatform() ? revenueCatBilling : webBilling;
}
