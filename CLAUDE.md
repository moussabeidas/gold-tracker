# Gold Pricer: shared session notes

Every Claude session working on Gold Pricer reads this file first and updates it before finishing.
Keep entries short, dated, and factual. Mark anything unverified as "unverified". Never write tokens, keys, emails or names here.

## What it is
- Gold Pricer: an iPhone app (gold prices, portfolio, Pro subscription) with a backend on Railway. App Store id 6787368502.
- Repo: moussabeidas/gold-tracker. The app (Expo / React Native) is at the root, the backend in `backend/` (Hono + SQLite), the website goldpricer.app in `docs/` (GitHub Pages from main); there is also a `server/` folder. Mac/Chrome sessions have no GitHub credentials and ship changes by GitHub web upload; cloud sessions with the repo attached (add_repo, push access) can push directly (verified 2026-12-18).
- Backend base URL: https://gold-tracker-production-1031.up.railway.app
- Growth work: read `growth/AGENTS.md` (which session can do what) and `growth/PLAYBOOK.md` (rules, data sources). No new money on ads.

## Admin API (read-only use unless told otherwise)
- `GET /v1/admin/stats` returns: generatedAt, totals, active, signupsByDay, funnel, countries, topEvents, topReferrers, subEvents, portfolio, history, notifications, kFactorProxy.
- `GET /v1/admin/apple?days=N` (1-90): Apple sales by day and country, purchases, proceeds.
- `GET /v1/admin/users?q=&limit=`: users with plan and country. It includes emails: never print them.
- `POST /v1/admin/chat` takes `{"message": "..."}` (a database copilot with `query_database` and `set_user_plan` tools).
  - Never call or ask for `set_user_plan` in read-only checks.
  - Since 2026-12-18 it returns 503: "Set the ANTHROPIC_API_KEY environment variable to enable the copilot." Open until the owner sets the key on Railway.
- Admin auth is added by the network proxy (gold-tracker cloud environment only). Never print, look for or store the token.
- Some environments cannot reach goldpricer.app or the App Store.

## Data model (checked against backend/src/db.ts, 2026-12-18)
- `users`: id, apple_sub, email, first_name, last_name, invite_code, referred_by, plan (default 'free'), country, created_at, last_seen_at.
- `devices`: id (one per install), user_id, country, created_at, last_seen_at. Most people never sign in, so devices are the install base.
- `events`: id, user_id, device_id, name, props (JSON), created_at (epoch ms). One person = `COALESCE(user_id, device_id)`.
- `subscription_events`: notification_type, subtype, product_id, original_transaction_id, raw_payload, created_at. Filled by `POST /v1/appstore/notifications` (App Store Server Notifications V2).
- Key event names seen: app_open, onboarding_start, onboarding_step, onboarding_done, onboarding_alerts_enabled, paywall_view (props.from), subscribe_success (props.plan), gold_added, portfolio_snapshot, notification_settings, auth, referral_share, share_price.

## Snapshot: 2026-12-18
- Server: users 82, installs 53 (38 anonymous), events 4622, proUsers 0, referrals 0. DAU 19, WAU 57, MAU 71. Funnel (30 days): appOpen 63, goldAdded 1, paywallView 26, subscribed 1. Top countries: TR 37, IN 13, AE 12, US 12, DE 4. subEvents empty.
- App Store Connect, 30 days to Dec 16: first-time downloads by source: App Store Search 20, web referrer 10, app referrer 9 (ChatGPT 7), App Store Browse 1.
- One sale so far: Pro Lifetime, UAE, Dec 12. Paid about $82; proceeds AED 199.99 (about $54), as also shown by `/v1/admin/apple?days=30`. It came through App Store Search.

## Open issues
1. proUsers 0 is expected. The app keeps Pro on the phone only: `applyPlan` in `context/SubscriptionContext.tsx` writes local storage and never the server. Separately, `users.plan` only changes through the admin `set_user_plan`. So the Dec 12 buyer has Pro on their phone but not on the server. The server can only learn of purchases from App Store Server Notifications. Their production URL was empty until 2026-12-18 and is now set. Check that `subscription_events` gets rows after the next purchase or refund. Whether Apple sends one for a Lifetime (one-time) purchase is unverified.
2. The copilot is down (no ANTHROPIC_API_KEY on Railway), so per-person timelines can't be pulled. The owner sets keys; sessions never handle them.
3. Activation: 1 of 63 people added gold (30 days to 2026-12-18). Cause, checked in code and live stats: the intro's add-gold button was on page 6 of 6, but people leave after about 2 pages (onboarding_step 76 vs onboarding_start 33, last 7 days), and Skip opens the paywall instead. Home had no way to add gold. Fix on branch `claude/activation-add-gold` (not merged or released): intro shows the portfolio page second with "Add my first gold" as its main button; Home shows an add-gold card while the portfolio is empty. Skip still opens the paywall (owner's call). After release, compare `add_gold_open` by `from` with `gold_added`.
4. Social attribution: TikTok and Instagram posts have no clickable links, so their viewers show up as App Store Search.
5. Remaining tracking gaps: see the plan below.

## Tracking plan (not yet implemented, unless marked done)
- DONE 2026-12-18: App Store Server Notifications production URL = `<backend>/v1/appstore/notifications` (no sandbox URL).
- DONE 2026-12-18: campaign-tagged App Store links. Website buttons use `ct=web_<source>` (source from `?ref=`, else the referrer, in `docs/assets/site.js`); the invite page uses `ct=invite`; the Instagram bio uses goldpricer.app/?ref=ig and `ct=ig_bio`. Format: `https://apps.apple.com/app/apple-store/id6787368502?pt=117913399&ct=<place>&mt=8`. Results show in App Store Connect > Analytics > Sources and Campaigns, after 5+ downloads per source.
- DONE (found in code 2026-12-18): identity. The app sends device_id with every event batch, signed in or not (`lib/analytics.ts`), and the backend links the device to user_id at sign-in (`touchDevice`).
- DONE on branch `claude/activation-add-gold` (2026-12-18, not released): `add_gold_open` with `from` (onboarding_scan, onboarding_end, home_card, portfolio) and `holdings`; `onboarding_step` now also has `page`.
- Acquisition in the app: a one-tap "Where did you hear about us?" answer, stored on the device and sent with subscribe_success. Also session_id, app version, OS and locale.
- Purchase chain with one shared `transaction_id`, `device_id`, `user_id`: purchase_start, purchase_cancel, purchase_fail (with error code), purchase_verified_client, server_verify_ok / server_verify_fail, plan_set. Tell the server the plan for anonymous devices too.
- Paywall: paywall_view with from, plan shown, price, variant; plus paywall_dismiss and plan_selected.
- Screens and actions: screen_view per screen, plus key action events.
- Backend: structured logs for webhook receipts and copilot failures; an alert when subscribe_success and subscription_events disagree.
- Privacy: no emails or names in event props.

## Other data sources
- `GET /v1/admin/apple?days=30`: Apple sales and downloads (the latest day lags 1-2 days).
- Cloud task 'Gold Pricer daily numbers check' runs at 9 pm Dubai and reports both endpoints.
- Where downloads and buyers come from: App Store Connect > Analytics > Sources and Campaigns (browser only, Mac session).
- Marketing numbers (TikTok @goldpricer, Instagram @goldpricerapp, App Store search) are kept by the daily growth loop, outside this repo.

## Conventions
- Event names: snake_case. Props: snake_case JSON. Timestamps: UTC.
- Do not open a PR unless the user asks.
- Read-only checks must stay read-only.
- Sessions without git credentials commit through GitHub's web upload page, straight to main.

## Session log (newest first; one line per session)
- 2026-12-18 (cloud session): attached the repo; fixed the activation drop on branch `claude/activation-add-gold` (intro add-gold on page 2, Home add-gold card, `add_gold_open` tracking). Typecheck clean, onboarding tests pass, checked in Expo web. Not merged or released.
- 2026-12-18 (Mac session): found the buyer's source in App Store Connect (App Store Search, UAE, Pro Lifetime); set the App Store Server Notifications URL; tagged the website's and the Instagram bio's App Store links; traced proUsers 0 to the app keeping Pro on the phone; added this file to the repo (merged with the growth loop's copy, committed a minute earlier).
- 2026-12-18: daily growth loop (marketing, no app code). Apple: 4 downloads on 16 Dec, ~2.7/day 7-day average, 1 purchase in 30 days. App Store search: #22 for 'gold price' (US), out of TR top 50. Growth files live outside the repo (growth/loop). Queued a James Webb history film for 25 Dec on TikTok and Instagram.
- 2026-12-18: scheduled read-only buyer-path check. The copilot returned 503, so it fell back to /v1/admin/stats. No app code was available in that session. Buyer timeline: not available.
