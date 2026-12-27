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

6. Daily growth loop (files in growth/loop on the Mac, outside this repo): apply the
   "Social video standard" in growth/PLAYBOOK.md to every post from now on (voiceover
   on all posts, lifelike visuals, current trends), add it to the loop's own
   instructions, and redo posts already queued but not yet posted (e.g. the James Webb
   film for 25 Dec) to that standard. Added 2026-12-22 (Moussa).
7. URGENT, website down (2026-12-27): goldpricer.app shows "This Connection Is Not Secure / does not support HTTPS" in Safari (.app needs HTTPS, so the site is unusable). Repo side is fine (Pages deploys succeed, docs/CNAME = goldpricer.app). Fix: GitHub repo Settings > Pages > Custom domain: Remove, re-enter goldpricer.app, Save; wait for "DNS check successful" and the certificate, then tick Enforce HTTPS. If the DNS check fails, at the domain registrar keep only A @ 185.199.108.153 / .109.153 / .110.153 / .111.153 and CNAME www -> moussabeidas.github.io, and confirm the domain has not expired. Show Moussa before saving DNS changes.
5. claude.ai Routines: delete "Weekly iPhone Duo readiness check" (already disabled).
   - 2026-12-18 status: still disabled (last ran 14 Dec). Sessions can't delete routines; Moussa deletes it at claude.ai/code/routines.

Show Moussa each screen before saving; never change anything not listed.

### For the growth runs

(none queued)

## Done

- 2026-12-18 · one-off build run · Items 1 and 2 (experiments 8 and 9) built and uploaded to App Store Connect as v1.2.2 (build 60), PR #72; waiting for App Review (Mac session, with Moussa's OK).
- 2026-12-18 · Moussa · Apple Ads API task (old task 4) dropped: no paid ads. Campaigns TR and IN stay paused.
- 2026-12-18 · Mac session · Pro Annual, Türkiye: already ₺499.99; no change.
- 2026-12-18 · Mac session, approved by Moussa · Pro Lifetime, Türkiye: ₺4,999.99 → ₺1,299.99, set by hand from 18 Dec; the other 174 countries unchanged.
- 2026-12-18 · Mac session · TR - Gold Keywords: `altın fiyatı` and `altin fiyatlari` were already at $1.20; no change. Both campaigns (TR and IN) are paused.
- 2026-12-17 · Moussa · 7-day free trial on Pro Annual (experiment 7).
