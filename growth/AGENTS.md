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
- **Apple Ads API**: not set up, and not needed: no paid ads (Moussa, 2026-12-18).
- **Signing keys**: GitHub Actions secrets (moved off the repo in Dec 2026).

## Task queue

Tasks waiting for a session with the right access. Mark done with the date
and who did it; move finished items to "Done".

### For the Mac session (needs browser + Moussa's logins)

5. claude.ai Routines: delete "Weekly iPhone Duo readiness check" (already disabled).
   - 2026-12-18 status: still disabled (last ran 14 Dec). Sessions can't delete routines; Moussa deletes it at claude.ai/code/routines.

Show Moussa each screen before saving; never change anything not listed.

### For the growth runs

1. **"Where did you hear about us?" in the app** (Moussa approved, Dec 18 2026;
   experiment 8). First full run that can ship it (Monday Dec 21).
   - Why: TikTok and Instagram posts have no clickable links, so App Store
     Connect counts their viewers as "App Store Search". Asking is the only
     way to see which channel brings people who add gold and buy.
   - UI: one optional question, one tap, never blocking: "Where did you hear
     about Gold Pricer?" with chips TikTok · Instagram · App Store search ·
     ChatGPT or another AI · A friend · Other. Intro mode only (new installs),
     not the tour. Put it on an existing welcome page (page 1, under the
     price), not a new page: activation is already the leakiest step. Copy in
     en, tr and hi (`lib/onboardingCopy.ts`).
   - Data: on tap, `track("acquisition_source", { source })`, source one of
     `tiktok`, `instagram`, `app_store_search`, `ai_chat`, `friend`, `other`.
     Keep the answer in local storage and add it as `acq_source` to the props
     of `paywall_view`, `gold_added` and `subscribe_success`. No free text,
     no personal data.
   - Backend: add `acquisition` to `computeStats` (people per source in 30
     days, and per source how many added gold, saw the paywall and bought),
     so the daily numbers check sees it without SQL.
   - Within the PLAYBOOK guardrails (build number, tsc, test-onboarding, PR,
     CI green). When live: mark it done here, set experiment 8 to running,
     and mark the tracking-plan line in `CLAUDE.md` done.

## Done

- 2026-12-18 · Moussa · Apple Ads API task (old task 4) dropped: no paid ads. Campaigns TR and IN stay paused.
- 2026-12-18 · Mac session · Pro Annual, Türkiye: already ₺499.99; no change.
- 2026-12-18 · Mac session, approved by Moussa · Pro Lifetime, Türkiye: ₺4,999.99 → ₺1,299.99, set by hand from 18 Dec; the other 174 countries unchanged.
- 2026-12-18 · Mac session · TR - Gold Keywords: `altın fiyatı` and `altin fiyatlari` were already at $1.20; no change. Both campaigns (TR and IN) are paused.
- 2026-12-17 · Moussa · 7-day free trial on Pro Annual (experiment 7).
