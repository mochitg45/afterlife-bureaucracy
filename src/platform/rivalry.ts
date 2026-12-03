import { getBackend } from './firebase';
import { playReferral, REFERRAL_TIMEOUT_MS } from './referral';
import type { Side } from '../engine/extras';

/**
 * Heaven vs Hell Week backend: one Firestore doc per player per week,
 * `rivalry/{week}/entries/{uid}` = { side, score, at }. A player only ever raises their own score
 * (rules enforce it); the tug-of-war bar is the sum of scores per side.
 */
export interface Totals { heaven: number; hell: number }
export interface RivalryService {
  available(): boolean;
  submit(week: number, side: Side, stamps: number): Promise<void>;
  /** Null when unreachable. */
  totals(week: number): Promise<Totals | null>;
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), REFERRAL_TIMEOUT_MS); }),
  ]).finally(() => clearTimeout(timer));
}

export const firestoreRivalry: RivalryService = {
  available: () => playReferral.available(),

  async submit(week, side, stamps) {
    if (!(stamps > 0) || !Number.isFinite(stamps)) return;
    try {
      await withTimeout((async () => {
        const { db, uid } = await getBackend();
        const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore');
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'rivalry', String(week), 'entries', uid);
          const cur = await tx.get(ref);
          if (cur.exists() && ((cur.data().score as number) >= stamps || cur.data().side !== side)) return;
          tx.set(ref, { side, score: Math.floor(stamps), at: serverTimestamp() });
        });
      })());
    } catch { /* best effort: the next pause tries again */ }
  },

  async totals(week) {
    try {
      return await withTimeout((async () => {
        const { db } = await getBackend();
        const { collection, query, where, getAggregateFromServer, sum } = await import('firebase/firestore');
        const entries = collection(db, 'rivalry', String(week), 'entries');
        const [h, d] = await Promise.all((['heaven', 'hell'] as const).map((s) =>
          getAggregateFromServer(query(entries, where('side', '==', s)), { total: sum('score') })));
        return { heaven: Number(h.data().total) || 0, hell: Number(d.data().total) || 0 };
      })());
    } catch {
      return null;
    }
  },
};

/** Web and tests: no shared tally (the card says so rather than showing a fake one). */
export const noRivalry: RivalryService = { available: () => false, async submit() {}, async totals() { return null; } };
export const pickRivalry = (): RivalryService => (firestoreRivalry.available() ? firestoreRivalry : noRivalry);
