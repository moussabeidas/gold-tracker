# Experiments

One entry per user-facing change. Write the hypothesis and success
criterion **before** building; fill in the result when evaluating.
Status: `planned` → `running` (live in the App Store) → `kept` /
`reverted` / `inconclusive`.

| # | Change | Shipped in | Hypothesis | Success criterion | Status | Result |
|---|---|---|---|---|---|---|
| 1 | Turkish local pricing (₺79.99 / ₺499.99 / ₺1,299.99) | App Store Connect, Oct 15 | US-level pricing blocks Turkish buyers | ≥1 Turkish purchase within 4 weeks of the app with real Pro features being live | running | Dec 28: no Turkish purchase seen in Apple data for Dec 7–26. The 1.1.0 release date is still unrecorded, so the 4-week window can't be closed |
| 2 | Real Pro features + honest paywall | 1.0.3 (bundled into 1.1.0, build 56) | Pro was not worth buying | Paywall→purchase > 0 within 4 weeks live | kept | Criterion met: 1 sale (Pro Lifetime, UAE, Dec 12). One sale only, so weak evidence. Baseline Dec 7: 7 paywall views, 0 purchases |
| 3 | No sign-in wall on Portfolio | build 55 (in 1.1.0) | Sign-in gate blocks activation | % of new people adding gold doubles vs. pre-1.1.0 | inconclusive | Dec 28: 0 of the 49 installs created in the last 14 days added gold. No clean pre-1.1.0 rate to compare with. Keep the change (no sign-in wall); experiment 10 takes over activation |
| 4 | Pro offer at end of intro | build 55 (in 1.1.0) | Peak-intent moment lifts paywall views | Paywall views per new person ↑; track `paywall_view` with `from=onboarding` | running | Dec 28: the intro is the largest offer source (10 of 17 views in 7 days, 8 of 17 the week before), but no known sale from it. No pre-1.1.0 rate per new person |
| 5 | Full-feature intro + one-time tour for existing users | build 56 (in 1.1.0) | Users don't know about alerts/widgets/Pro | Notification opt-in and widget installs ↑ among people who finished the tour (`onboarding_done`) | running | |
| 6 | 1.2.0 new look, price/Pro-offer/Pro-expiry fixes (Mac session) | 1.2.0 (58), 1.2.1 (59) | — | — | running | Logged for context; owned by Moussa's Mac session |
| 7 | 7-day free trial on Pro Annual (all 175 countries, Dec 17 2026 → Feb 28 2030) | App Store Connect, Dec 17 2026 (no app build; paywall auto-detects it) | A free trial removes the risk of paying up front | Trial starts > 0 within 2 weeks; ≥1 trial converts to paid after its 7 days | inconclusive | Dec 31: criterion missed, 0 real trial starts in 2 weeks (Production subscription events: 0; all 8 `subscribe_success` are the TestFlight account). Only about 29 offer views in the last 14 days, too few to blame the trial. Keep the trial on. Dec 28: no real trial start seen. All 5 `subscribe_success` events since Dec 19 are one account on TestFlight (its annual plan renews daily). Judge after Dec 31 |
| 8 | "Where did you hear about us?" chips on the first intro page (new installs), `acquisition_source` event, `acq_source` on funnel events | v1.2.2 (build 60), PR #72, Dec 18 2026 | Social viewers hide inside "App Store Search"; asking shows which channel brings people who add gold and buy, without hurting activation | ≥50% of new installs answer, and the share of new installs adding gold doesn't drop; after 4 weeks, report adders and buyers per source | built, v1.2.2 (build 60), waiting for App Review | Dec 31: still 0 answers, from 43 new installs that started the intro since Dec 17, so 1.2.2 is almost certainly not reaching new users 13 days after it was submitted (App Store status itself not checked). Not started |
| 9 | Free users with gold see their own gold-history line on the locked "Your gold over time" card (numbers hidden) instead of an example; the first-gold offer leads with history; `from` added to `subscribe_success` | v1.2.2 (build 60), PR #72, Dec 18 2026 | The first buyer bought seconds after tapping the locked history card; seeing their own gold's line, not an example, makes Pro concrete | After 4 weeks: among people who add gold, a bigger share open the offer from `history` or `first_gold` than before (3 history views in the 30 days to Dec 18); those two offers bring at least as many sales as the onboarding one | built, v1.2.2 (build 60), waiting for App Review | Dec 31: not started, as for 8 |
| 10 | Push new people to add gold: skipping the intro opens the add-gold form instead of the Pro offer; the form takes jewelry with a karat picker, shows the value while typing, and needs only a weight (name and price are optional). Includes the 1.2.4 changes (add-gold on intro page 2, Home card), which never went to review | v1.2.5 (build 63), Dec 24 2026 | Only 1 of 78 people who opened the app added gold (30 days to Dec 23). Most skip early, and the form took only bars and coins and demanded a name and a price | Among people whose first open is on 1.2.5 or later, at least 10% add gold within 4 weeks; compare `add_gold_open` by `from` (new: `onboarding_skip`) with `gold_added` (new: `karat`, type `jewelry`). Watch that sales do not fall: the intro offer had 15 views and 0 sales | built, not submitted for review | Dec 31: not started. Baseline: 0 of 45 new installs added gold (Dec 17–30). The only `add_gold_open` events (2) are the tester account |

## Notes for evaluators

- Experiments 2–5 shipped together in 1.1.0, so their effects can't be
  separated. Judge them as one bundle against the pre-1.1.0 baseline, then
  attribute with the per-source events (`paywall_view.from`,
  `onboarding_done.mode`, `gold_added`).
- The App Store release dates of 1.1.0 and 1.2.x are not recorded here
  yet: the first run with App Store Connect access should fill them in
  from the sales data (or ask Moussa).

- Dec 28 decision: no new experiment. The leak is still adding gold, and
  experiment 10 (already built) targets it. Getting 1.2.2 and then 1.2.5
  released comes before building anything else.
- goldpricer.app was down Dec 22–27 (websites brought 10 of 40 downloads in
  the 30 days to Dec 16), so read that week's downloads with care.
- Dec 31 decision: again no new experiment. Three finished versions (1.2.2,
  1.2.5, 1.2.6) are ahead of new users, and nothing can be learned until one is
  live. 1.2.6 (build 64) contains 1.2.5 and also changes when the rating sheet
  appears; that is not in the add-gold path, so experiment 10 can still be judged.
- Prepared, not shipped: `appBuild` on events. The backend half is in the Dec 31
  run's patch (`events.app_build`, `builds` in `/v1/admin/stats`). App half, for
  the next build: `flush()` in `lib/analytics.ts` sends `appBuild` next to
  `deviceId` in both calls, as a string of digits from the installed binary's
  build number. Invisible to users, so it can ride along with any release.
