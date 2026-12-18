# Gold Pricer: shared session notes

Every Claude session working on Gold Pricer reads this file first and updates it before finishing.
Keep entries short, dated, and factual. Mark anything unverified as "unverified". Never write tokens, keys, emails or names here.

## What it is
- Gold Pricer: an iPhone app (gold prices, portfolio, Pro subscription) with a backend on Railway.
- Backend base URL: https://gold-tracker-production-1031.up.railway.app
- Repo: moussabeidas/gold-tracker (app + website; goldpricer.app is GitHub Pages from docs/ on main). Sessions have no GitHub credentials: changes ship by GitHub web upload in the owner's Chrome.
- Backend: same repo (backend/ and server/ folders, seen 2026-12-18).

## Admin API (read-only use unless told otherwise)
- `GET /v1/admin/stats` returns: generatedAt, totals, active, signupsByDay, funnel, countries, topEvents, topReferrers, subEvents, portfolio, history, notifications, kFactorProxy.
- `POST /v1/admin/chat` takes `{"message": "..."}` (a database copilot with a `query_database` tool and a `set_user_plan` tool).
  - Never call or ask for `set_user_plan` in read-only checks.
  - On 2026-12-18 it returned 503: "Set the ANTHROPIC_API_KEY environment variable to enable the copilot." Status: open until the key is set on the Railway service.
- Admin auth is added by the network proxy. Never print, look for or store the token.
- Some environments cannot reach goldpricer.app or the App Store.

## Data model (partly verified)
- `events` table: name, props (JSON), created_at, user_id, device_id. One person = `COALESCE(user_id, device_id)`.
- `users.country` exists. A device table with a country may exist (unverified).
- `subscription_events` table: created_at, notification_type, subtype, product_id (App Store server notifications).
- Key event names seen: app_open, onboarding_start, onboarding_step, onboarding_done, onboarding_alerts_enabled, paywall_view (props.from), subscribe_success (props.plan), gold_added, portfolio_snapshot, notification_settings, auth, referral_share, share_price.

## Snapshot: 2026-12-18 (from /v1/admin/stats)
- Users 82, installs 53 (38 anonymous), events 4622, proUsers 0, referrals 0.
- Active: DAU 19, WAU 57, MAU 71.
- Funnel: appOpen 63, goldAdded 1, paywallView 26, subscribed 1.
- Top countries: TR 37, IN 13, AE 12, US 12, DE 4.
- subEvents: empty.

## Open issues
1. Funnel shows 1 subscribed but proUsers is 0 and subEvents is empty. Apple's sales report (GET /v1/admin/apple?days=30) does show one real purchase on 2026-12-12 (AED 199.99), so the sale happened; the backend never recorded it. Likely App Store server notifications are not reaching or stored by the backend, or the plan is not set after purchase (cause unverified). Check that the buyer actually got Pro.
2. Copilot endpoint down (missing ANTHROPIC_API_KEY), so per-person timelines cannot be pulled.
3. Only 1 person added gold, so the core action is barely reached (1 of 62-63 who opened the app in 30 days). In the 1.2.0 code (app/welcome.tsx) new users see six welcome pages and the add-gold step only on the last, next to the Pro pitch; not yet checked against current main (unverified).
4. Tracking gaps (see plan below).

## Tracking plan (not yet implemented, unless marked done)
- Purchase chain with one shared `transaction_id`, `device_id`, `user_id`: purchase_start, purchase_cancel, purchase_fail (with error code), purchase_verified_client, server_verify_ok / server_verify_fail, plan_set.
- Paywall: paywall_view with from, plan shown, price, variant; plus paywall_dismiss, plan_selected.
- Identity: device_id on every event, linked to user_id at sign-in.
- Screens and actions: screen_view per screen, key action events.
- Sessions/acquisition: session_id, app version, OS, locale, referrer/campaign.
- Backend: structured logs for webhook receipts and copilot failures; alert when subscribe_success and subscription_events disagree.
- Privacy: no emails or names in event props.

## Other data sources
- GET /v1/admin/apple?days=30: Apple sales and downloads (latest day lags 1-2 days).
- Cloud task 'Gold Pricer daily numbers check' runs 9 pm Dubai and reports both endpoints.
- Marketing numbers (TikTok @goldpricer, Instagram @goldpricerapp, App Store search) are kept by the daily growth loop, not in this repo.

## Conventions
- Event names: snake_case. Props: snake_case JSON. Timestamps: UTC.
- Do not open a PR unless the user asks.
- Read-only checks must stay read-only.

## Session log (newest first; one line per session)
- 2026-12-18: Daily growth loop (marketing, no app code). Apple: 4 downloads on 16 Dec, ~2.7/day 7-day average, 1 purchase in 30 days. App Store search: #22 for 'gold price' (US), out of TR top 50. Growth files live outside the repo (growth/loop: scoreboard, experiments, playbook). Queued a James Webb history film for 25 Dec on TikTok and Instagram.
- 2026-12-18: Scheduled read-only buyer-path check. Copilot returned 503, fell back to /v1/admin/stats. No app code was available in that session. Buyer timeline: not available.
