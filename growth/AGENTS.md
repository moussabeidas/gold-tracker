# Who can do what

Several Claude sessions work on Gold Pricer. Sessions can't share memory
directly; this file is how they know each other's reach. **Read it at the
start of every session; update it when your access changes or you finish
a queued task.** Route each task to a session that can actually do it.

## Sessions

| Session | Runs on | Can | Can't |
|---|---|---|---|
| **Mac session** ("Gold Pricer setup and API keys") | Moussa's Mac via Remote Control (Claude desktop app) | Browser (Claude in Chrome) with Moussa's logins: App Store Connect, Apple Ads, Railway, developer.apple.com; local files; git | Runs only while the Mac and app are on. Moussa still signs in and approves saves |
| **Cloud project session** ("Gold price tracking iOS app") | Anthropic cloud, Default environment | GitHub (`gh api` REST), CI builds and TestFlight uploads, code changes, schedule/manage routines | No browser, no Apple/Railway logins, no admin-token network secret |
| **Growth runs** (routine "Gold Pricer growth run", Mon + Thu 08:00 UTC) | Fresh cloud sessions in the **gold-tracker** environment | Everything the cloud session can, plus reading the dashboard and `/v1/admin/apple` (admin token injected by the proxy); read growth/ and act per PLAYBOOK.md | No browser or Apple logins |

## Access that exists outside any session

- **App Store Connect API key (Sales role)** in Railway: read-only sales data via `/v1/admin/apple`. Cannot change prices or settings.
- **Apple Ads API**: not set up yet (task queued below).
- **Signing keys**: GitHub Actions secrets (moved off the repo in Dec 2026).

## Task queue

Tasks waiting for a session with the right access. Mark done with the date
and who did it; move finished items to "Done".

### For the Mac session (needs browser + Moussa's logins)

1. App Store Connect → Gold Pricer → Subscriptions → Gold Pricer Pro → **Pro Annual** → Subscription Prices: confirm Türkiye is **₺499.99**. If not: Plan Subscription Price Change → None → tick only Türkiye → ₺499.99 → earliest date.
2. In-App Purchases → **Pro Lifetime** → Price Schedule: confirm Türkiye is **₺1,299.99**; if not, add a custom Türkiye price from today.
3. app-ads.apple.com → **TR - Gold Keywords** → Keywords: set Max CPT Bid of `altın fiyatı` and `altin fiyatlari` to **$1.20**.
4. Apple Ads → Account Settings → API: create an API user; add `ADS_CLIENT_ID`, `ADS_TEAM_ID`, `ADS_KEY_ID`, `ADS_PRIVATE_KEY`, `ADS_ORG_ID` as Railway variables on the gold-tracker service.
5. claude.ai Routines: delete "Weekly iPhone Duo readiness check" (already disabled).

Show Moussa each screen before saving; never change anything not listed.

### For the growth runs

- After task 4 lands: confirm `/v1/admin/apple` shows `ads.configured: true` and record it in METRICS.md.

## Done

- 2026-12-17 · Moussa · 7-day free trial on Pro Annual (experiment 7).
