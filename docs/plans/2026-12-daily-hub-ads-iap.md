# Plan: Daily Hub, new ad spots, new purchases (December 2026)

Status (2026-12-03): **built on branch `feat/daily-hub-ads`, not merged, not released.** tsc is clean and the
full vitest suite passes (1,142 tests). Checked in the browser at phone size. Main is untouched.

Still needs the owner's go:
- Deploy the Firestore rules (`firebase deploy --only firestore:rules`). The `rivalry/{week}/entries/{uid}` block is
  in `firestore.rules` but not live. Until it is, the shared Heaven vs Hell bar cannot be written.
- Create the 4 Play products by running `scripts/play-iap.mjs`. The rows are added; the script has not been run.
  It only writes en-US listings. Add the 8 other listing languages in Play Console if wanted.
- In RevenueCat, mark `milestone_fy3/5/10` as consumable and `travel_agent` as non-consumable.
- Merge to main and release (Android only; iOS is frozen).

## Approved by the owner

### Features
1. **Card Promotions**: a ★5 card can be promoted once, for vouchers (Temp 60, Full-time 120, Senior 240,
   Executive 480). From then on its bonus counts 1.5×. It gets a gold frame on its tile.
2. **The Daily Departed**: a newspaper on the Tasks tab every day. It has a funny headline and offers
   3 of 4 bonuses: +10 vouchers, +5 pet treats, 10 minutes of souls (capped at 1% of lifetime souls), or
   +50% output for 1 hour. The player picks one.
3. **Heaven vs Hell Week**: the player picks a side for the week, and every office stamp pushes a shared
   bar (stored in Firestore as `rivalry/{week}/entries/{uid}` = `{side, score, at}`; the score only goes
   up). Next week the winning side gets 30 vouchers and the losing side 10, with a minimum of 50 stamps.

### Rewarded ad spots (each has its own AdMob unit, already created in AdMob for the Android app on 2026-12-03)
| Spot | Reward | Limit | Android unit |
|---|---|---|---|
| `rush-round` | One more Stamp Rush round during the break | Once per break | ca-app-pub-5130289288594607/5181787173 |
| Ad chest (no unit: counts every ad) | Opens at 3 / 6 / 10 ads: 10/20/40 vouchers and 3/5/10 treats | Resets daily | – |
| `pet-care` | All care timers ready now for the pet on duty | 2 a day | ca-app-pub-5130289288594607/6638551103 |
| `paper-extra` | A second newspaper pick | Once a day | ca-app-pub-5130289288594607/4878534844 |
| `rivalry-double` | Stamps count double for 15 min | 2 a day | ca-app-pub-5130289288594607/1541925064 |

No iOS units: iOS gets no update during the Apple freeze. For now the iOS table reuses existing units.

### In-app purchases
1. **Travel Agent** ($4.99, one-time): a 4th Field Mission slot for good, and missions take 25% less time.
2. **Milestone offers** ($2.99 / $4.99 / $9.99): a one-time 48-hour offer at Fiscal Year 3, 5 and 10,
   with vouchers, treats and a card.
3. **Stronger Union subscription** (no new product, still $3.99/month): adds a free second newspaper pick
   each day and doubles ad chest rewards.

Each new product needs a Play product (`scripts/play-iap.mjs`) and its text in 9 languages.

## Where the code lives
- `src/engine/extras.ts`: the rules for promotions, the newspaper, the rivalry and the ad chest, plus the Union perks.
- `src/platform/rivalry.ts`: the Firestore tally.
- `src/ui/components/DailyHub.tsx` and `DailyHub.css`.
- Purchases: `src/engine/entitlements.ts` (`MILESTONE_PACKS`, `travel_agent`), `src/engine/offers.ts`
  (`stampMilestone`, `milestoneOpen`) and `src/engine/missions.ts` (`TRAVEL_SLOT`).
- Tests: `src/engine/extras.test.ts`, plus a new section at the end of `src/store/monetization.test.ts`.

## Done (the original to-do list, all built)
1. Finish `store/game.ts`:
   - Send the weekly rivalry tally on pause. Note that `submitEventScore()` appears twice, so pick the
     pause one.
   - The ad checks and rewards for the 4 new spots, plus counting every ad toward the chest.
2. UI:
   - Add `DailyHub` to the Tasks tab, with a dot on Tasks when the newspaper is unread.
   - The ad button on the Stamp Rush card during the break, and on the Pet Care sheet.
   - The Promote button on the card sheet, and the gold frame on promoted tiles.
   - `DailyHub.css`.
3. First-time tutorials: tips for missions, pets, desks, promotions, the newspaper and the rivalry (the
   owner's rule: every new feature ships with one, in all 9 languages).
4. Firestore rules for `rivalry/{week}/entries/{uid}`: only your own entry, side fixed, score only goes
   up. **Deploying the rules changes the live backend: ask first.**
5. Text in 9 languages.
6. The purchases: Travel Agent, Milestone offers, the stronger Union.
7. Tests, a browser check at phone size, then the release with the owner's go.

## What was built (2026-12-03)
- Store: rivalry tally sent on pause (this week, and last week's if it is still unclaimed). Gates and rewards for
  `rush-round`, `pet-care`, `paper-extra` and `rivalry-double`. Every rewarded ad fills the chest.
- UI:
  - Daily Hub on the Tasks tab, with a Tasks dot while the paper is unread.
  - Ad buttons on the Rush card (during the break) and in Pet Care.
  - Promote button on the card sheet (the bonus line includes the 1.5×), and a gold frame on promoted tiles.
- Tips: missions, pets and desks show on the Office tab after the first draw. Promote shows on Personnel when a ★5 card
  is unpromoted. Paper and rivalry show on Tasks.
- Text: every new string is in all 9 languages, including 6 tips (keys `onboarding#tips.<id>.*` in `src/i18n/data`).
- Travel Agent (`travel_agent`, $4.99):
  - Adds a 4th mission slot (4 h, team 2, need 6, 1,080 s souls, 4 treats, 1 voucher). All trips take ×0.75 time.
  - Sanitize drops slot 3 for non-owners. The pack comes back on restore.
  - It has a row in the Store and a line in the Missions sheet.
- Milestone packs (`milestone_fy3/5/10`, $2.99/$4.99/$9.99):
  - Contents: 400/700/1,500 vouchers, 10/20/40 treats and a Senior/Senior/Executive card. The card is the first
    one of that rarity the player lacks, or another copy of their least-starred one.
  - The time is stamped in `offers.fy` when an audit first lands on that Fiscal Year. The pack is offered in the
    pop-up for 48 h and can be bought once (`firstBuyUsed`).
  - Players already past a milestone year never get that pack.
- Union: a free second newspaper pick (the paper ad is hidden for members) and double chest rewards. The Store line
  for the Union says so.
