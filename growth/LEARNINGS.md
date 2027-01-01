# Learnings

Hard-won lessons, newest last. Each says what happened, what it cost, and
the rule it produced. Runs add to this in their retro; prune entries that
have been turned into playbook rules and no longer need the story.

## Process

- **Silent CI failure (Jul–Aug 2026).** eas-cli needed Node 22; CI ran 20
  and failed for a month while we kept "shipping". Cost: ~5 builds lost.
  Rule: a merge isn't shipped until the CI run is green through the App
  Store submit step.
- **Expired Apple agreement (Oct 13 → Dec 7, 2026).** Uploads failed with
  "A required agreement is missing or has expired." Two releases (Pro
  overhaul, iPhone Duo) sat unreleased for **8 weeks** while weekly checks
  re-reported it. Rule: blockers go at the top of every report, and the fix
  is the only ask until it's resolved. Only the Account Holder can accept.
- **Selecting "newest Xcode" picked a beta.** Runner images carry betas;
  App Store Connect rejects beta-built uploads. Rule: pin the exact final
  Xcode in the workflow and fail if `xcodebuild -version` mentions beta/RC.
- **Long sessions lose capabilities.** The credential form, approvals and
  routine deletion stopped working in an overlong session. Rule: do
  recurring work in fresh scheduled sessions that read this folder for
  context, not in one ever-growing conversation.
- **Two agents commit to main.** Moussa's Mac session shipped 1.2.0/1.2.1
  and a website while a cloud session worked on onboarding. Rule: always
  rebase on latest main, read recent commits, log your work here.

## Product and funnel

- **Sign-in wall killed activation.** Portfolio required Sign in with
  Apple; only ~1 in 10 installs signed in, and adding gold is the path to
  Pro. Removed in build 55. Rule: never gate the core action behind an
  account.
- **Invisible users.** Analytics only accepted signed-in events, so the
  dashboard showed ~22 users while Apple showed hundreds of downloads. Fixed
  with per-install device ids (`/v1/events/anon`). Rule: before trusting a
  metric, check it against Apple's download count.
- **Pro wasn't worth buying.** Pro only lifted a 2-holding cap; the paywall
  listed free features as Pro. Fixed in 1.0.3+. Rule: Pro must gate
  something people want after they've seen value; paywall lists only real
  Pro features (also an App Review risk).
- **Pricing.** US-level price (~₺215/month) was far above Turkish norms;
  Türkiye now ₺79.99 / ₺499.99 / ₺1,299.99. Rule: localize prices for each
  market we buy ads in.
- **Onboarding needs install detection.** Existing users had no onboarding
  flag. Detect "update vs fresh install" by whether storage had any key
  before this launch wrote one (lib/onboarding.ts).

## Ads (Apple Search Ads)

- **$0.30 bids won zero auctions** in Türkiye; $1.00+ was needed. Rule:
  when impressions are ~0, raise bids before judging keywords.
- **One keyword does the work.** `altın fiyatı` (matched mostly from the
  search term `altın fiyatları`) drove ~95% of TR installs at ~$2.12 per
  install. Apple treats ı/i spellings as the same keyword; when two of your
  keywords match a search, the higher bid wins it.
- **India** converts at similar cost per install but tiny volume and low
  willingness to pay — don't scale it until Pro sells anywhere.
- **Organic beats paid so far**: US, UAE and Saudi downloads arrived with no
  ads. Consider those markets before spending more in TR/IN.

## Measurement

- With ~10 paywall views a week, an A/B test can't reach significance for
  months. Until traffic grows, run one change at a time and compare
  week-over-week, noting confounders (releases, ad changes, holidays).
- **Test purchases looked like subscribers (Dec 28, 2026).** The dashboard
  showed 2 subscribers and 8 renewals; Apple showed no new sale. One account's
  annual plan was renewing every day, which is how TestFlight behaves. Rule:
  Apple's sales report decides what is revenue. The backend fix separates
  sandbox rows as `testSubEvents`; `subscribe_success` from the app still
  includes TestFlight.
- **A run without GitHub access (Dec 28, 2026).** The repo could be cloned, but
  `gh api` and `git push` returned 403 because it was not attached to the
  session. Nothing could ship and CI could not be read. Rule: test GitHub and
  the dashboard before anything else (playbook, step 0).
- **Built is not released.** Experiments 8–10 were built Dec 18–24, but the
  data shows no sign of them reaching new users by Dec 28. Rule: check for a
  version's own new events before judging it, and don't stack more builds
  behind an unreleased one.
- **GitHub refused a second run in a row (Dec 31, 2026).** Same cause as Dec 28:
  the repo is not attached to the routine. This time the folder was empty too;
  a plain read-only `git clone` worked. Rule: the fix belongs to Moussa and leads
  the report until it is done; still measure and send a patch.
- **The copilot gave wrong counts of people (Dec 31, 2026).** Its instructions
  leave out the `devices` table and `events.device_id`, so it counted only
  signed-in people (4 new instead of 21). Rule: put the schema in the question,
  and check its totals against `/v1/admin/stats`. Fix prepared in the Dec 31 patch.
- **A dashboard total can be a bug (Dec 31, 2026).** "Gold tracked" said 12,588 g
  while its own history said 2,860 g. Two snapshots saved in the same
  millisecond were both counted. Rule: when two of our numbers disagree, find
  out why before reporting either.
- **Tester activity hides in small numbers (Dec 31, 2026).** Every event from the
  newer builds came from one account, the TestFlight one. Rule: count distinct
  people, and new installs only, before calling a version live.
