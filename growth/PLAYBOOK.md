# Gold Pricer growth playbook

The operating manual for every growth run (the scheduled Monday/Thursday
sessions and any agent working on growth). **Read this, AGENTS.md,
LEARNINGS.md, EXPERIMENTS.md and METRICS.md before doing anything.**
AGENTS.md says which session can do what; queue work you can't do there
instead of asking Moussa to relay it. This file is meant
to improve itself: every run ends with a retro that edits it (see "Retro").

## Goal

Grow subscription revenue and installs for Gold Pricer (iOS).
North star: **paying subscribers** (then monthly proceeds).
Supporting metrics, in funnel order:

1. App Store downloads per week (App Store Connect via `/v1/admin/apple`)
2. Installs tracked / weekly active people (`/v1/admin/stats`)
3. Activation: % of new people who add gold
4. Paywall views per new person, by `from` source
5. Paywall → subscribe conversion (incl. trial starts)
6. ~~Ad cost per install, per keyword (Apple Ads)~~ (no paid ads since Dec 18 2026)

Milestones (update as they're hit): first paying subscriber → 10 paying →
first $100/month proceeds → $1,000/month.

## Data sources

- Dashboard: `curl -s https://gold-tracker-production-1031.up.railway.app/v1/admin/stats`
- Apple: `curl -s ".../v1/admin/apple?days=14"` (sales by day/country, purchases,
  proceeds; the Apple Ads part is not planned: no paid ads)
- The admin token is injected by the network proxy on the **gold-tracker**
  environment only. A 401 or blocked host means the run is on the wrong
  environment — say so, don't guess numbers.
- CI: `gh api repos/moussabeidas/gold-tracker/actions/workflows/eas-build.yml/runs?per_page=5`
- Where downloads and buyers come from: App Store Connect > Analytics >
  Acquisition > Sources and Campaigns (Mac session only; it needs the
  browser). First read, 30 days to Dec 16: first-time downloads from App
  Store Search 20, websites 10, other apps 9 (ChatGPT 7), Browse 1; the one
  sale (Pro Lifetime, UAE, Dec 12) came through App Store Search.
- **Revenue = Apple's sales report.** `subscribe_success` and subscription
  events include TestFlight test purchases (a plan renewing daily is a test).
- **Tag every link we place** (since Dec 18): links to the site end with
  `?ref=<place>` (e.g. `goldpricer.app/?ref=ig`); the site then tags its
  App Store buttons `ct=web_<place>`. Direct App Store links use a campaign
  link: `https://apps.apple.com/app/apple-store/id6787368502?pt=117913399&ct=<place>&mt=8`.
  Apple shows a source only after 5+ downloads from it.
- Known gaps (updated Dec 18): the App Store Server Notifications URL is now
  set, so `subscription_events` should fill from the next purchase or refund.
  The admin copilot (`/v1/admin/chat`) works again; it can pull one person's
  timeline or group paywall_view by where it opened. State the schema in the
  question (`devices` table, `events.device_id` column, person =
  `COALESCE(user_id, device_id)`), ask for no ids, print only `reply`. Social viewers show up as
  App Store Search until the app asks where people heard about it.
- First buyer (Dec 12): held real gold (added 22.5 g on day 1), bought 22 days
  later, 12 seconds after tapping the locked portfolio-history chart. Lesson to
  test, not proven: getting people to add gold, and showing what their gold
  did over time, is what sells Pro.

## Guardrails (a retro may tighten these, never loosen them)

- **No new money on ads** (Moussa, Dec 18 2026: "I don't want to spend money
  on ads"). Don't recommend or prepare ad spend, bids, budgets or top-ups
  (Apple Ads, Instagram); the TR and IN Apple Ads campaigns stay paused.
  Raise ads again only if Moussa does. One exception: the credit already in
  TikTok's Promote balance may be spent on TikTok Promote, with Moussa's OK
  per boost, from the Mac session (it needs the browser). First one: AED 36,
  Dec 18, Voyager film, "More engaged visits" with a "Learn more" button to
  the App Store page.
- Never change prices, ad budgets/bids, or App Store Connect settings, and
  never submit for App Review. Recommend them to Moussa with exact clicks.
- One user-facing change per experiment, so results can be attributed.
- Every app change: bump `app.json` buildNumber; `npx tsc --noEmit` (root
  and `backend/`); `npx tsx scripts/test-onboarding.ts`; keep hooks before
  any early return.
- Ship via PR + squash merge with `gh api`, then **verify the CI run
  succeeds through "Submit to App Store"**. A merge is not done until CI is
  green.
- Paywall copy may only list features that are actually Pro-gated.
- Other agents (e.g. Moussa's Mac session) also commit to `main`. Always
  start from latest `origin/main`, read recent commits, and never revert
  their work; record what you shipped in EXPERIMENTS.md so they can see it.

## Social video standard (Moussa, Dec 22 2026; applies to every TikTok and Instagram post)

1. **Voiceover on every post.** No silent or music-only posts. A natural narrator
   voice in the post's language (Turkish for TR posts, English otherwise), from the
   first second. Burn in captions that follow the voice word by word: most people
   watch muted.
2. **Lifelike, not cartoon.** Photoreal, cinematic visuals: real gold textures,
   macro close-ups, natural light, shallow depth of field, slow camera moves, light
   film grain. No flat clip-art, no plastic-looking AI renders. Use the best
   realistic model the tools offer and upscale to 1080x1920 (9:16).
3. **Follow current trends.** Before making a post, look up what is trending this
   week on TikTok and Reels (sounds, formats, caption styles) and borrow the format,
   not someone's content. What works now: a hook in the first 1-2 seconds, cuts
   every 1-2 seconds, bold kinetic captions, a trending sound kept low under the
   voice, POV or "did you know" storytelling, satisfying gold close-ups.
4. **Check before posting.** Watch the final export with sound: voice in sync, no
   AI glitches (warped hands, bars or coins, garbled text), app screens are the
   real app, no price predictions or financial advice, no fake reviews.
5. **Credits.** Use generation credits already on the accounts; ask Moussa before
   buying credits or a plan.

## Cadence (Moussa, Dec 18 2026)

Iterations and fixes ship quickly. When the numbers or a bug show a clear
need to change something, make the change and ship it in this run, or start
a one-off run. Don't park it for the next Monday. "Clear" means evidence or a
real bug, not a hunch. Everything above still applies: checks, PR, CI green,
one user-facing change per experiment. App Review stays with Moussa (through the
Mac session), after a quick OK.

## The loop (each run)

0. **Access check**: if the repo folder is missing, `git clone` it (read-only
   works without GitHub access). Then `gh api repos/moussabeidas/gold-tracker --jq .full_name`,
   `git push --dry-run origin HEAD`, and `/v1/admin/stats`. If GitHub is
   refused, notify Moussa (the repo must be attached to the routine), still
   measure, commit locally and send him the work as a patch file. Don't look
   for a way around the refusal.
1. **Orient**: read these four files; `git log --oneline -15 origin/main`.
2. **Health first**: CI status of the latest build; App Store blockers
   (agreements, rejected builds). A blocker outranks any experiment —
   report it at the top.
3. **Measure**: pull both endpoints; append a row to METRICS.md.
4. **Evaluate**: for each experiment marked `running`, compare against its
   success criterion. Only judge after it has been live ≥7 days or has
   enough data (see LEARNINGS on sample size). First confirm its version is
   live: its own new events appear from new installs, not just from the tester
   account (the one with daily `subscribe_success`). If it isn't, getting it
   released outranks building the next one. Mark kept / reverted /
   inconclusive with the numbers.
5. **Decide**: pick the next experiment from the backlog below — the
   biggest expected effect on the north star at the leakiest funnel step,
   weighted by how cheap it is to ship. Write hypothesis + success
   criterion in EXPERIMENTS.md *before* building.
6. **Ship** it within the guardrails.
7. **Report** to Moussa: 3 numbers with week-over-week change, what
   shipped and why, ≤3 click-by-click actions for him.
8. **Retro** (the self-improvement step): what slowed this run down or
   nearly went wrong? Add it to LEARNINGS.md, and if a rule or step here
   would have prevented it, edit this playbook. Keep the playbook short —
   delete steps that no longer earn their place.

Thursday runs are lighter: health check, early-signal read on the running
experiment, fix anything broken, prep (not ship) the next experiment —
unless Monday's run was blocked, in which case do Monday's job.

## Backlog (ranked; re-rank every Monday)

1. ~~Free trial on Pro Annual~~ — live since Dec 17 2026 (experiment 7).
   Remind Moussa to renew the offer a month before it ends on Feb 28 2030.
2. **Next to build:** app build on every analytics event. Backend half prepared
   Dec 31 (check it is merged); app half is specified in EXPERIMENTS.md notes.
3. Paywall: social proof / price anchoring (e.g. show the per-month price
   of Annual first, savings vs monthly) — A/B only once traffic allows.
4. Re-engagement: weekly portfolio summary notification for people who
   added gold ("your gold is up $X this week").
5. ~~Ads: shift budget toward the lowest cost-per-*activated*-user keyword~~
   — dropped Dec 18 2026: no paid ads.
6. App Store page: test new first screenshot (custom product page) for
   Türkiye.
