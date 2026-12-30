import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Platform } from "react-native";
import * as StoreReview from "expo-store-review";

import { track } from "./analytics";

// In-app App Store rating prompt (SKStoreReviewController). iOS itself
// decides whether the sheet actually appears and caps it at ~3 shows per
// user per year, so our job is only to pick good moments: regulars who
// keep coming back, never a first launch, never during onboarding.

const KEY = "rating_state_v1";
const ONBOARDING_KEY = "onboarding_v1_done";

const MIN_OPENS = 5; // total cold starts
const MIN_DAYS = 3; // distinct days used
const MIN_AGE_MS = 3 * 24 * 60 * 60 * 1000; // installed at least 3 days
const REASK_MS = 120 * 24 * 60 * 60 * 1000; // our own re-ask spacing

interface RatingState {
  firstOpenAt: number;
  opens: number;
  dayCount: number;
  lastDay: string;
  lastAskAt: number;
}

async function loadState(): Promise<RatingState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { firstOpenAt: Date.now(), opens: 0, dayCount: 0, lastDay: "", lastAskAt: 0 };
}

async function saveState(state: RatingState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

const APP_STORE_ID = "6787368502";

function isEngaged(state: RatingState, now: number): boolean {
  return (
    state.opens >= MIN_OPENS &&
    state.dayCount >= MIN_DAYS &&
    now - state.firstOpenAt >= MIN_AGE_MS
  );
}

/** Ask iOS for the star sheet if this user is a regular and we have not asked lately. */
async function askIfDue(reason: string, delayMs: number): Promise<void> {
  if (Platform.OS !== "ios") return;
  const state = await loadState();
  const now = Date.now();
  if (!isEngaged(state, now) || now - state.lastAskAt < REASK_MS) return;

  setTimeout(async () => {
    try {
      // Stand down while the first-launch intro is still the user's experience.
      const onboarded = await AsyncStorage.getItem(ONBOARDING_KEY);
      if (!onboarded) return;
      if (!(await StoreReview.isAvailableAsync())) return;
      const fresh = await loadState();
      if (Date.now() - fresh.lastAskAt < REASK_MS) return;
      fresh.lastAskAt = Date.now();
      await saveState(fresh);
      track("rating_prompted", {
        opens: fresh.opens,
        days: fresh.dayCount,
        reason,
      });
      await StoreReview.requestReview();
    } catch {}
  }, delayMs);
}

/**
 * Count this cold start and, when the user has become a regular, ask iOS
 * to show the rating sheet. Call once per launch; it waits out the splash
 * and the intro on its own.
 */
export async function noteAppOpenForRating(): Promise<void> {
  if (Platform.OS !== "ios") return;

  const state = await loadState();
  const today = new Date().toISOString().slice(0, 10);
  state.opens += 1;
  if (state.lastDay !== today) {
    state.lastDay = today;
    state.dayCount += 1;
  }
  await saveState(state);

  // Let the app settle (splash, price load) before asking.
  await askIfDue("launch", 12_000);
}

/**
 * A happy moment (the user just saved gold): a regular who has not been
 * asked lately gets the star sheet once the save animation is done.
 */
export function askForRatingAfterWin(reason: string): void {
  askIfDue(reason, 1_500).catch(() => {});
}

/** Profile's "Rate Gold Pricer" row: open the App Store's write-a-review page. */
export async function openWriteReview(): Promise<void> {
  track("rating_row_tap", {});
  const url = `itms-apps://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;
  const web = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;
  try {
    await Linking.openURL(Platform.OS === "ios" ? url : web);
  } catch {
    Linking.openURL(web).catch(() => {});
  }
}
