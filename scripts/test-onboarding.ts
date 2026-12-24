// Run: npx tsx scripts/test-onboarding.ts
// Simulates app launches against an in-memory phone storage, using the
// app's real decision functions and the same launch/exit sequence.
import assert from "node:assert/strict";
import {
  INSTALL_KEY, INTRO_DONE_KEY, TOUR_SEEN_KEY,
  classifyInstall, decideOnboarding, shouldOfferPro, shouldOpenAddGold,
} from "../lib/onboardingDecision";

type Store = Map<string, string>;
const launch = (store: Store) => {
  // lib/onboarding.ts detectInstallKind at module load
  let kind = store.get(INSTALL_KEY) as "new" | "existing" | undefined;
  if (!kind) { kind = classifyInstall([...store.keys()]); store.set(INSTALL_KEY, kind); }
  // the rest of the app then writes its own keys (price cache, device id, rating)
  store.set("@gold_last_spot_v1", "x"); store.set("@gold_device_id_v1", "d_x"); store.set("rating_state_v1", "x");
  return decideOnboarding({ kind, introDone: store.has(INTRO_DONE_KEY), tourSeen: store.has(TOUR_SEEN_KEY) });
};
const complete = (store: Store) => { store.set(INTRO_DONE_KEY, "1"); store.set(TOUR_SEEN_KEY, "1"); };
let n = 0; const ok = (name: string, fn: () => void) => { fn(); n++; console.log("✓", name); };

ok("fresh install → intro once, never tour afterwards", () => {
  const s: Store = new Map();
  assert.equal(launch(s), "intro");
  complete(s);
  assert.equal(launch(s), "none");
  assert.equal(launch(s), "none");
});

ok("fresh install, app killed mid-intro → intro again next launch (not the tour)", () => {
  const s: Store = new Map();
  assert.equal(launch(s), "intro");
  assert.equal(launch(s), "intro");
});

ok("update from pre-1.0.2 install (no onboarding flag at all) → tour once", () => {
  const s: Store = new Map([["@gold_last_spot_v1", "3000"], ["@gold_portfolio_purchases", "[]"]]);
  assert.equal(launch(s), "tour");
  complete(s);
  assert.equal(launch(s), "none");
});

ok("update from 1.0.2 where old intro was finished/skipped → tour once anyway", () => {
  const s: Store = new Map([[INTRO_DONE_KEY, "1"], ["rating_state_v1", "{}"]]);
  assert.equal(launch(s), "tour");
  complete(s);
  assert.equal(launch(s), "none");
});

ok("update with only a price cache (opened once, nothing else) → treated as existing", () => {
  assert.equal(launch(new Map([["@gold_last_spot_v1", "x"]])), "tour");
});

ok("skip the tour → never shown again", () => {
  const s: Store = new Map([["@gold_subscription_v2", '{"planId":"lifetime"}']]);
  assert.equal(launch(s), "tour");
  complete(s); // Skip goes through the same completion
  for (let i = 0; i < 5; i++) assert.equal(launch(s), "none");
});

ok("replay from Profile does not re-arm anything", () => {
  const s: Store = new Map();
  launch(s); complete(s);
  complete(s); // replay finishing marks the same flags again
  assert.equal(launch(s), "none");
});

ok("Pro members never get the Pro offer from intro or tour, any exit", () => {
  for (const mode of ["intro", "tour"] as const)
    for (const exit of ["add_gold", "explore", "skip", "done", "see_pro", "alert_settings"] as const)
      assert.equal(shouldOfferPro(mode, exit, true), false, `${mode}/${exit}`);
});

ok("new free user: finishing the intro shows the offer; skipping opens add-gold instead", () => {
  assert.equal(shouldOfferPro("intro", "explore", false), true);
  assert.equal(shouldOfferPro("intro", "skip", false), false);
  assert.equal(shouldOpenAddGold("intro", "skip"), true);
  assert.equal(shouldOpenAddGold("intro", "explore"), false);
  assert.equal(shouldOpenAddGold("tour", "skip"), false);
  assert.equal(shouldOfferPro("intro", "add_gold", false), false);
});

ok("existing free user: tour never pushes the offer unless they tap See Pro", () => {
  for (const exit of ["skip", "done", "explore", "alert_settings"] as const)
    assert.equal(shouldOfferPro("tour", exit, false), false, exit);
  assert.equal(shouldOfferPro("tour", "see_pro", false), true);
});

console.log(`\n${n} scenarios passed`);
