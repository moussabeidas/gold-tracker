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
  - Works since 2026-12-18 (the owner added the key on Railway). Each call uses a few cents of API credit, so use it only for questions `/v1/admin/stats` cannot answer.
  - Cloud run logs cut long printed output, so ask for plain lines and print the reply in pieces of 300 characters or less.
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
- The buyer's path in the app: signed in with Apple on Nov 20, set AED and added two gold bars that day (22.5 g, about $2,780), then saw the Pro offer 3 times without buying. They came back from Dec 8. On Dec 12 at 07:46 UTC they opened the app, tapped the locked portfolio-history chart, and bought Lifetime 12 seconds after the offer appeared. That was 22 days after their first visit.
- Pro offer views, 30 days, by where they opened: onboarding 15, direct 7, unknown 5, widget 4, history 3, targets 1.

## Open issues
1. proUsers 0 is expected. The app keeps Pro on the phone only: `applyPlan` in `context/SubscriptionContext.tsx` writes local storage and never the server. Separately, `users.plan` only changes through the admin `set_user_plan`. So the Dec 12 buyer has Pro on their phone but not on the server. The server can only learn of purchases from App Store Server Notifications. Their production URL was empty until 2026-12-18 and is now set. Check that `subscription_events` gets rows after the next purchase or refund. Whether Apple sends one for a Lifetime (one-time) purchase is unverified.
2. Which Pro offer sells (only 1 sale, so unproven): in 30 days the offer shown during onboarding had 15 views and 0 sales; the one behind the locked portfolio-history chart had 3 views and 1 sale. Experiment 9 (queued) shows free users their own locked history line instead of an example.
3. Activation: 1 of 63 people added gold (30 days to 2026-12-18). Cause, checked in code and live stats: the intro's add-gold button was on page 6 of 6, but people leave after about 2 pages (onboarding_step 76 vs onboarding_start 33, last 7 days), and Skip opens the paywall instead. Home had no way to add gold. Fix merged 2026-12-22 and built as v1.2.4 (build 62), not submitted for review: intro shows the portfolio page second with "Add my first gold" as its main button; Home shows an add-gold card while the portfolio is empty. Then v1.2.5 (build 63, 2026-12-24, not submitted; experiment 10): Skip opens the add-gold form, the form takes jewelry by karat and needs only a weight. After release, compare `add_gold_open` by `from` with `gold_added`.
4a. RESOLVED 2026-12-27: goldpricer.app was down 22 to 27 Dec because Namecheap suspended the domain (registrant contact email never verified within ICANN's 15 days). Moussa verified it on 27 Dec; DNS is back on GitHub Pages, and `/`, `/privacy.html`, `/support.html`, `/i.html`, http and www all checked OK at 16:09 UTC. If it ever shows "does not support HTTPS" again, check the nameservers first (`curl -sSL https://rdap.org/domain/goldpricer.app`; normal is dns1/dns2.registrar-servers.com) before touching GitHub Pages.
4. Social attribution: TikTok and Instagram posts have no clickable links, so their viewers show up as App Store Search.
5. Remaining tracking gaps: see the plan below.

## Tracking plan (not yet implemented, unless marked done)
- DONE 2026-12-18: App Store Server Notifications production URL = `<backend>/v1/appstore/notifications` (no sandbox URL).
- DONE 2026-12-18: campaign-tagged App Store links. Website buttons use `ct=web_<source>` (source from `?ref=`, else the referrer, in `docs/assets/site.js`); the invite page uses `ct=invite`; the Instagram bio uses goldpricer.app/?ref=ig and `ct=ig_bio`. Format: `https://apps.apple.com/app/apple-store/id6787368502?pt=117913399&ct=<place>&mt=8`. Results show in App Store Connect > Analytics > Sources and Campaigns, after 5+ downloads per source.
- DONE (found in code 2026-12-18): identity. The app sends device_id with every event batch, signed in or not (`lib/analytics.ts`), and the backend links the device to user_id at sign-in (`touchDevice`).
- DONE 2026-12-18, v1.2.2 build 60 (experiment 8; waiting for App Review): one-tap "Where did you hear about us?" on intro page 1, `acquisition_source` event, `acq_source` on paywall_view, gold_added, subscribe_success; `acquisition` in `/v1/admin/stats`. Still open: session_id, app version, OS and locale.
- DONE 2026-12-18, v1.2.2 build 60 (experiment 9; waiting for App Review): `from` (the paywall source) on `subscribe_success`, so each sale is credited to the offer that made it; `preview: own|example` on the history card's `pro_gate_tap`.
- DONE 2026-12-22, v1.2.4 build 62 (not submitted for review): `add_gold_open` with `from` (onboarding_scan, onboarding_end, home_card, portfolio) and `holdings`; `onboarding_step` now also has `page`.
- DONE 2026-12-30, v1.2.6 build 64 (not submitted for review): `rating_prompted` now has `reason` (launch | gold_added); new `rating_row_tap` (Profile "Rate Gold Pricer").
- DONE 2027-01-01, v1.2.7 build 65 + backend: owner push broadcasts. App sends its APNs token (only if notifications are already allowed) to `POST /v1/push/register`; table `push_tokens`; dashboard card "Send a push notification" uses `GET /v1/admin/push` and `POST /v1/admin/push/send` (log `push_broadcast`, table `push_broadcasts`). NOT live until growth/AGENTS.md Mac task 8 (Push capability on the App ID + profile, APNs key in Railway `APNS_*`). CI strips aps-environment unless the profile has it (`store-assets/fix-signing.py`).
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
- Social posts (owner, 2026-12-22): every TikTok/Instagram post has a voiceover and burned-in captions, lifelike cinematic visuals (no cartoon/clip-art) and follows current trends. Full standard: "Social video standard" in growth/PLAYBOOK.md.
- Ship fast (owner, 2026-12-18): when the data or a bug shows a clear need to change something, make the change and push it now. Don't wait for the weekly or Monday run. The guardrails in growth/PLAYBOOK.md still apply, and App Review still needs the owner's OK.
- Event names: snake_case. Props: snake_case JSON. Timestamps: UTC.
- Do not open a PR unless the user asks.
- Read-only checks must stay read-only.
- Sessions without git credentials commit through GitHub's web upload page, straight to main.

## Session log (newest first; one line per session)
- 2027-01-01 (cloud session): asked to do AGENTS Mac task 8 (push setup). Blocked: this session has no Claude in Chrome and the Mac's folders are not offered to cloud sessions, so nothing was changed on Apple, Railway or in the repo's profile/app.json. Checked: backend reads APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY (APNS_BUNDLE_ID optional); CI prints "Profile has Push Notifications: kept aps-environment (production)"; buildNumber is 65, so the next is 66. Task 8 stays open for the Mac session. Note: AGENTS.md has two items numbered 8 (the v1.2.2 check and push setup).
- 2027-01-01 (cloud project session): owner asked to send custom push notifications to everyone with notifications on. The app had only on-phone notifications and CI stripped the push entitlement. Built the sender (backend push.ts over APNs HTTP/2, dashboard card with confirm, dead tokens dropped), app token registration (lib/push.ts, no new permission prompt), and made CI keep the entitlement once the profile has Push. v1.2.7 (build 65), not submitted. Backend typecheck + local smoke test pass (register, count, send path up to Apple); app typecheck passes; not tried on an iPhone or against real APNs. Apple/Railway setup queued as AGENTS Mac task 8.
- 2026-12-30 (cloud project session): owner asked for App Store ratings from regular users. The star sheet already existed (lib/rating.ts: 5+ opens, 3+ days, installed 3+ days, 120-day re-ask, iOS caps ~3/year). Added a second, happier moment (right after a regular saves gold) and a "Rate Gold Pricer" row in Profile (opens the App Store write-a-review page). v1.2.6 (build 64), not submitted. Typecheck and tests pass; not tried on an iPhone. Website HTTPS outage still open (AGENTS task 7); this session cannot reach the Mac or a browser.
- 2026-12-28 (Monday growth run): no GitHub access in the session, so nothing was pushed or shipped from it and CI was not checked. 17 downloads Dec 20-26 (21 the week before), 0 sales, 0 of 28 new installs added gold. The subscription events since 19 Dec are one TestFlight account (annual plan renewing daily), not revenue; wrote a backend fix that separates them (`testSubEvents`). No `acquisition_source` events yet, so v1.2.2 is probably not live (unverified).
- 2026-12-27 (Mac session): goldpricer.app is back. Moussa verified the Namecheap contact email, DNS returned to GitHub Pages, all pages, http and www checked over HTTPS; closed 4a and AGENTS task 7.
- 2026-12-27 (Mac session): found the real cause of the goldpricer.app outage, Namecheap's contact-verification suspension (since 22 Dec), not GitHub Pages; corrected 4a and AGENTS task 7; waiting for Moussa to verify the email.
- 2026-12-27 (cloud project session): diagnosed goldpricer.app outage from the owner's screenshot (no HTTPS certificate); this session cannot reach the site, GitHub Pages settings API or a browser; queued the fix for the Mac session (AGENTS task 7).
- 2026-12-24 (Mac session, owner asked to push people to add gold): v1.2.5 (build 63), experiment 10. New `lib/goldType.ts`; `weightGrams` on a holding stays grams of PURE gold (all values use it), with optional `grossGrams` and `karat` for jewelry and coins below 24K. Typecheck and both test scripts pass; add, edit, portfolio and pre-1.2.5 holdings checked in Expo web, not on an iPhone. Not submitted for review. Daily loop the same day: 2 downloads on 22 Dec, 78 opened, 1 added gold; Golden Buddha film queued for 8 Jan.
- 2026-12-22 (cloud project session): checked 1.2.3 (build 61 uploaded fine; karat taps guarded for iOS 17+; inclusion in the IPA unverified) and Apple (41 downloads/30d, 1 sale, first 3 App Store notification rows, likely sandbox, unverified). Added the owner's social video standard to PLAYBOOK and queued it for the Mac growth loop (AGENTS task 6).
- 2026-12-18 to 12-22 (cloud session): attached the repo; fixed the activation drop (intro add-gold on page 2, Home add-gold card, `add_gold_open` tracking), rebased onto v1.2.3 main and merged; bumped to v1.2.4 (build 62) for CI to upload, not submitted for review. Every app-code push to main triggers a CI build and upload, so bump the build number in app.json in the same push or the upload repeats a used number (that run was cancelled). Typecheck clean, onboarding tests pass, checked in Expo web.
- 2026-12-19 (cloud project session): my CLAUDE.md draft was already merged into main's copy by the Mac session, so dropped it; owner OK'd (a): sessions and growth runs keep merging their own changes (matches "Ship fast"). No app or backend code changed.
- 2026-12-18 (cloud release run): widgets v2 built as v1.2.3 (build 61) and uploaded to App Store Connect (PR #74), not submitted; waits for 1.2.2 approval and the owner's OK. Whether the GoldWidget App Intents metadata (karat taps) is in the build is unverified: the CI log filters xcodebuild output and the IPA artifact could not be downloaded from the cloud session.
- 2026-12-18 (cloud build run): built experiments 8 and 9 (PR #72); CI uploaded v1.2.2 (build 60) to App Store Connect; not submitted for review. CI takes the build number from app.json (prebuild), not EAS autoIncrement.
- 2026-12-18 (Mac session): found the buyer's source in App Store Connect (App Store Search, UAE, Pro Lifetime); set the App Store Server Notifications URL; tagged the website's and the Instagram bio's App Store links; traced proUsers 0 to the app keeping Pro on the phone; added this file to the repo (merged with the growth loop's copy, committed a minute earlier); queued the in-app "Where did you hear about us?" for the growth runs; after the owner added the AI key, pulled the buyer's in-app path (Snapshot); queued experiment 9, a locked preview of the user's own gold history; once build 60 showed in TestFlight, filled the 1.2.2 page (What's New in all 5 languages, review notes) and submitted v1.2.2 for App Review with the owner's yes: Waiting for Review, releases automatically when approved. A new version page copies the previous What's New and review notes, so replace them, don't add to them.
- 2026-12-18: daily growth loop (marketing, no app code). Apple: 4 downloads on 16 Dec, ~2.7/day 7-day average, 1 purchase in 30 days. App Store search: #22 for 'gold price' (US), out of TR top 50. Growth files live outside the repo (growth/loop). Queued a James Webb history film for 25 Dec on TikTok and Instagram.
- 2026-12-18: scheduled read-only buyer-path check. The copilot returned 503, so it fell back to /v1/admin/stats. No app code was available in that session. Buyer timeline: not available.
