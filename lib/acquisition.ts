import AsyncStorage from "@react-native-async-storage/async-storage";
import { track } from "@/lib/analytics";

// Experiment 8: "Where did you hear about Gold Pricer?" One optional tap on
// the first intro page. The answer stays on the phone and rides along on the
// funnel events (paywall_view, gold_added, subscribe_success) as acq_source.
// A fixed list only: no free text, no personal data.

export const ACQ_SOURCES = [
  "tiktok",
  "instagram",
  "app_store_search",
  "ai_chat",
  "friend",
  "other",
] as const;
export type AcqSource = (typeof ACQ_SOURCES)[number];

const ACQ_KEY = "@gold_acq_source_v1";
let cached: AcqSource | null = null;

const isSource = (s: unknown): s is AcqSource =>
  typeof s === "string" && (ACQ_SOURCES as readonly string[]).includes(s);

/** Read once at launch so later events can attach it synchronously. */
export async function loadAcqSource(): Promise<AcqSource | null> {
  try {
    const saved = await AsyncStorage.getItem(ACQ_KEY);
    if (isSource(saved)) cached = saved;
  } catch {}
  return cached;
}
void loadAcqSource();

export function saveAcqSource(source: AcqSource): void {
  cached = source;
  AsyncStorage.setItem(ACQ_KEY, source).catch(() => {});
  track("acquisition_source", { source });
}

/** `{ acq_source }` when the person answered, else nothing. */
export function acqProps(): { acq_source?: AcqSource } {
  return cached ? { acq_source: cached } : {};
}

// Experiment 9: which paywall (its `from`) was open when a purchase went
// through, so subscribe_success credits the offer that made the sale.
let lastPaywallFrom: string | null = null;
export function notePaywallFrom(from: string): void {
  lastPaywallFrom = from;
}
export function paywallFrom(): string {
  return lastPaywallFrom ?? "none";
}
