# Gold Pricer: shared session notes

Every Claude session working on Gold Pricer reads this file first and updates it before finishing.
Keep entries short, dated, and factual. Mark anything unverified as "unverified". Never write tokens, keys, emails or names here.

## What it is
- Gold Pricer: an iPhone app (gold prices, portfolio, Pro subscription) with a backend on Railway.
- Backend base URL: https://gold-tracker-production-1031.up.railway.app
- Repo: moussabeidas/gold-tracker (Expo app at root: app/, components/, lib/; backend in backend/, admin routes in backend/src/index.ts).

## Admin API (read-only use unless told otherwise)
- `GET /v1/admin/stats` returns: generatedAt, totals, active, signupsByDay, funnel, countries, topEvents, topReferrers, subEvents, portfolio, history, notifications, kFactorProxy.
- `GET /v1/admin/apple?days=N`: App Store sales and ads. On 2026-12-07 sales was configured and ads was not.
- `GET /v1/admin/users` (q, limit): returns emails and names. Do not print them.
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
1. Funnel shows 1 subscribed but proUsers is 0 and subEvents is empty. Cause unknown: either App Store server notifications are not reaching or stored by the backend, or the plan is not set after purchase. (unverified)
2. Copilot endpoint down (missing ANTHROPIC_API_KEY), so per-person timelines cannot be pulled.
3. Only 1 person added gold, so the core action is barely reached.
4. Tracking gaps (see plan below).

## Tracking plan (not yet implemented, unless marked done)
- Purchase chain with one shared `transaction_id`, `device_id`, `user_id`: purchase_start, purchase_cancel, purchase_fail (with error code), purchase_verified_client, server_verify_ok / server_verify_fail, plan_set.
- Paywall: paywall_view with from, plan shown, price, variant; plus paywall_dismiss, plan_selected.
- Identity: device_id on every event, linked to user_id at sign-in.
- Screens and actions: screen_view per screen, key action events.
- Sessions/acquisition: session_id, app version, OS, locale, referrer/campaign.
- Backend: structured logs for webhook receipts and copilot failures; alert when subscribe_success and subscription_events disagree.
- Privacy: no emails or names in event props.

## Conventions
- Event names: snake_case. Props: snake_case JSON. Timestamps: UTC.
- Do not open a PR unless the user asks.
- Read-only checks must stay read-only.

## Session log (newest first; one line per session)
- 2026-12-18: Added this file to the repo (it was missing); filled in the repo name, verified the admin routes in backend/src/index.ts. No app or backend code changed.
- 2026-12-18: Scheduled read-only buyer-path check. Copilot returned 503, fell back to /v1/admin/stats. No app code was available in that session. Buyer timeline: not available.
