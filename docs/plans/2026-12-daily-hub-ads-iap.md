# Plan: Daily Hub, new ad spots, new purchases (December 2026)

Status: **work in progress, parked on branch `feat/daily-hub-ads`.** The owner said "don't build first":
nothing here is built, tested or released. Main is untouched.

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

## What exists on the branch
- Done:
  - `src/engine/extras.ts`: all the rules for promotions, the newspaper, the rivalry and the ad chest.
  - `src/platform/rivalry.ts`: the Firestore tally.
  - `src/ui/components/DailyHub.tsx`: the newspaper, rivalry and ad chest cards.
- Half-wired (the wiring script stopped partway):
  - `adUnits.ts` and its test.
  - `state.ts` and its test: the new saved fields.
  - `economy.ts`: the newspaper boost.
  - `gacha.ts`: promoted cards count 1.5×.
  - `store/game.ts`: imports, the 5 new actions, and stamps counting for the rivalry.
- **The branch does not compile yet.**

## Still to do (in order)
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
