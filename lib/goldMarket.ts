import AsyncStorage from "@react-native-async-storage/async-storage";

import { fetchChart, parseCandles, type Candle } from "./marketData";

// One source of truth for gold.
//
// The price itself is spot (gold-api.com). History only exists for COMEX
// futures (Yahoo GC=F), which trade a little above spot and arrive about ten
// minutes late. Mixing the two raw made the app show a false fall at the end
// of the chart and the wrong change for the day, so every futures figure is
// multiplied by `ratio` (spot ÷ futures at the same moment) before it is used.

export const TROY_OUNCE_GRAMS = 31.1035;

const SPOT_URL = "https://api.gold-api.com/price/XAU";
const FUTURES = "GC=F";
const RATIO_KEY = "@gold_spot_ratio_v1";
const PRICE_LO = 500;
const PRICE_HI = 20000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function isPlausibleGold(v: unknown): v is number {
  return typeof v === "number" && isFinite(v) && v > PRICE_LO && v < PRICE_HI;
}

const cents = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// Spot
// ---------------------------------------------------------------------------

let lastSpot: { at: number; price: number } | null = null;
// Recent spot readings, so a late futures quote can be paired with what spot
// was at that same minute.
let readings: { at: number; price: number }[] = [];

/** Live spot price in USD per troy ounce; null when unavailable. */
export async function fetchSpot(): Promise<number | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(SPOT_URL, { signal: controller.signal });
    if (!res.ok) return null;
    const price = (await res.json())?.price;
    if (!isPlausibleGold(price)) return null;
    const now = Date.now();
    lastSpot = { at: now, price: cents(price) };
    readings = [...readings.filter((r) => now - r.at < 30 * 60_000), lastSpot];
    return lastSpot.price;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function recentSpot(): Promise<number | null> {
  if (lastSpot && Date.now() - lastSpot.at < 2 * 60_000) return lastSpot.price;
  return (await fetchSpot()) ?? lastSpot?.price ?? null;
}

// ---------------------------------------------------------------------------
// Spot ÷ futures
// ---------------------------------------------------------------------------

interface Ratio {
  value: number;
  at: number;
  /** Paired with spot from the same minute, rather than just "now" */
  exact: boolean;
}

let ratio: Ratio | null = null;
let ratioLoaded = false;

/** Pure: which ratio to trust after a new reading. Exported for tests. */
export function chooseRatio(saved: Ratio | null, next: Ratio): Ratio {
  if (!saved || next.exact) return next;
  const stale = next.at - saved.at > 3 * DAY_MS;
  // Contracts roll every couple of months and the gap to spot jumps.
  const rolled = Math.abs(next.value / saved.value - 1) > 0.004;
  return stale || rolled ? next : saved;
}

async function calibrate(futures: number, futuresAt: number): Promise<Ratio | null> {
  if (!ratioLoaded) {
    ratioLoaded = true;
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(RATIO_KEY)) ?? "null");
      if (saved && saved.value > 0.9 && saved.value < 1.1) ratio = saved;
    } catch {}
  }
  const spot = await recentSpot();
  if (!spot) return ratio;

  const paired = readings
    .filter((r) => Math.abs(r.at - futuresAt) < 60_000)
    .sort((a, b) => Math.abs(a.at - futuresAt) - Math.abs(b.at - futuresAt))[0];
  const value = (paired?.price ?? spot) / futures;
  if (!(value > 0.95 && value < 1.05)) return ratio;

  const next = chooseRatio(ratio, { value, at: Date.now(), exact: !!paired });
  if (next !== ratio) {
    ratio = next;
    AsyncStorage.setItem(RATIO_KEY, JSON.stringify(next)).catch(() => {});
  }
  return ratio;
}

async function futuresChart(
  query: string
): Promise<{ result: any; ratio: number } | null> {
  const result = await fetchChart(FUTURES, query);
  const meta = result?.meta;
  if (!isPlausibleGold(meta?.regularMarketPrice)) return null;
  const r = await calibrate(
    meta.regularMarketPrice,
    (Number(meta.regularMarketTime) || 0) * 1000
  );
  return r ? { result, ratio: r.value } : null;
}

// ---------------------------------------------------------------------------
// What the app uses
// ---------------------------------------------------------------------------

let prevCloseCache: { at: number; value: number } | null = null;

/**
 * Yesterday's close, in spot terms. `range=1d` matters: with a longer range
 * Yahoo's "previous close" is the close before that whole range.
 */
export async function fetchPrevClose(): Promise<number | null> {
  if (prevCloseCache && Date.now() - prevCloseCache.at < 5 * 60_000) {
    return prevCloseCache.value;
  }
  const chart = await futuresChart("range=1d&interval=5m");
  const prev = chart?.result?.meta?.chartPreviousClose;
  if (!chart || !isPlausibleGold(prev)) return null;
  const value = cents(prev * chart.ratio);
  prevCloseCache = { at: Date.now(), value };
  return value;
}

export interface GoldDay {
  price: number;
  prevClose: number;
  changePct: number;
}

/** Spot price and its change since yesterday's close. */
export async function fetchGoldDay(): Promise<GoldDay | null> {
  const [price, prevClose] = await Promise.all([recentSpot(), fetchPrevClose()]);
  if (!price || !prevClose) return null;
  return { price, prevClose, changePct: (price / prevClose - 1) * 100 };
}

/** Price history in spot terms. Null when it isn't available: never invented. */
export async function fetchGoldSeries(
  range: string,
  interval: string
): Promise<Candle[] | null> {
  const chart = await futuresChart(`range=${range}&interval=${interval}`);
  const candles = chart && parseCandles(chart.result, PRICE_LO, PRICE_HI);
  if (!chart || !candles?.length) return null;
  return candles.map((c) => ({
    time: c.time,
    price: cents(c.price * chart.ratio),
    high: cents(c.high * chart.ratio),
    low: cents(c.low * chart.ratio),
  }));
}

const dateCache = new Map<string, number>();

/**
 * Gold's price (USD/oz) on a calendar day: live spot for today, otherwise the
 * close of that day or the last trading day before it.
 */
export async function fetchGoldPriceOnDate(dateMs: number): Promise<number | null> {
  const day = new Date(dateMs);
  if (day.toDateString() === new Date().toDateString()) return recentSpot();

  const key = day.toDateString();
  const cached = dateCache.get(key);
  if (cached !== undefined) return cached;

  // The live quote calibrates the ratio; the dated request supplies the close.
  const seconds = Math.floor(dateMs / 1000);
  const chart = await futuresChart(
    `period1=${seconds - 10 * 86400}&period2=${seconds + 86400}&interval=1d`
  );
  const candles = chart && parseCandles(chart.result, 100, 100000);
  if (!chart || !candles?.length) return null;
  day.setHours(23, 59, 59, 999);
  const onOrBefore = candles.filter((c) => c.time <= day.getTime());
  const best = onOrBefore[onOrBefore.length - 1];
  if (!best) return null;
  const price = cents(best.price * chart.ratio);
  dateCache.set(key, price);
  return price;
}
