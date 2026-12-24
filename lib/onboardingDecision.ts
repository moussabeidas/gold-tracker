// Pure first-launch logic, kept free of React Native imports so every
// scenario can be unit-tested in plain Node.

export type InstallKind = "new" | "existing";
export type OnboardingAction = "intro" | "tour" | "none";

export const INSTALL_KEY = "@gold_install_v1";
export const INTRO_DONE_KEY = "onboarding_v1_done";
export const TOUR_SEEN_KEY = "@gold_tour_v2_seen";

/**
 * Classify the install from the storage keys present before this launch
 * wrote anything. Any key means an earlier version ran here — including
 * installs older than the intro, which never stored an onboarding flag.
 */
export function classifyInstall(keysBeforeLaunch: readonly string[]): InstallKind {
  return keysBeforeLaunch.some((k) => k !== INSTALL_KEY) ? "existing" : "new";
}

/**
 * New installs get the intro once. Updated installs get the feature tour
 * once, whether or not they saw an older intro. Finishing or skipping
 * either one marks both done, so neither can follow the other.
 */
export function decideOnboarding(state: {
  kind: InstallKind;
  introDone: boolean;
  tourSeen: boolean;
}): OnboardingAction {
  if (state.kind === "new") return state.introDone ? "none" : "intro";
  return state.tourSeen ? "none" : "tour";
}

export type OnboardingExit =
  | "add_gold"
  | "explore"
  | "skip"
  | "done"
  | "see_pro"
  | "alert_settings";

/**
 * The Pro offer after leaving the intro/tour: never for Pro members. The
 * new-user intro ends on it when finished. Adding gold, or skipping (which
 * opens the add-gold form), leads to its own offer after saving. The tour
 * shows it only when asked.
 */
export function shouldOfferPro(
  mode: "intro" | "tour",
  exit: OnboardingExit,
  isPro: boolean
): boolean {
  if (isPro) return false;
  if (exit === "see_pro") return true;
  return mode === "intro" && exit === "explore";
}

/** New users who skip the intro land on the add-gold form, not a sales page. */
export function shouldOpenAddGold(mode: "intro" | "tour", exit: OnboardingExit): boolean {
  return exit === "add_gold" || (mode === "intro" && exit === "skip");
}
