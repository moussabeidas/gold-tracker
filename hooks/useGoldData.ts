import { useState, useEffect, useRef, useCallback, useMemo } from "react";

import { useGoldPrice } from "@/context/GoldPriceContext";
import { fetchGoldSeries } from "@/lib/goldMarket";

export type TimeRange = "1D" | "1W" | "1M" | "3M" | "6M" | "1Y" | "5Y";

export interface PricePoint {
  time: number;
  price: number;
  high: number;
  low: number;
}

// "1D" asks for five days and keeps the last 24 trading hours: Yahoo's own
// one-day range starts at midnight in New York, so it's nearly empty each
// morning in Dubai.
const RANGE_QUERY: Record<TimeRange, { range: string; interval: string }> = {
  "1D": { range: "5d", interval: "5m" },
  "1W": { range: "5d", interval: "15m" },
  "1M": { range: "1mo", interval: "60m" },
  "3M": { range: "3mo", interval: "1d" },
  "6M": { range: "6mo", interval: "1d" },
  "1Y": { range: "1y", interval: "1d" },
  "5Y": { range: "5y", interval: "1wk" },
};

// Intraday goes stale fast, daily bars don't.
const CACHE_TTL_MS: Record<TimeRange, number> = {
  "1D": 60_000,
  "1W": 5 * 60_000,
  "1M": 15 * 60_000,
  "3M": 60 * 60_000,
  "6M": 60 * 60_000,
  "1Y": 60 * 60_000,
  "5Y": 6 * 60 * 60_000,
};

const RELOAD_MS = 5 * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const seriesCache = new Map<TimeRange, { at: number; data: PricePoint[] }>();

async function loadSeries(range: TimeRange): Promise<PricePoint[] | null> {
  const cached = seriesCache.get(range);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS[range]) return cached.data;

  const q = RANGE_QUERY[range];
  let data = await fetchGoldSeries(q.range, q.interval);
  if (!data) return cached?.data ?? null;
  if (range === "1D") {
    const end = data[data.length - 1].time;
    data = data.filter((p) => p.time >= end - DAY_MS);
  }
  seriesCache.set(range, { at: Date.now(), data });
  return data;
}

export function useGoldData(range: TimeRange) {
  const { anchorPrice, dayChange, dayChangePct, isLive } = useGoldPrice();
  // `data` is null when that range couldn't be loaded.
  const [series, setSeries] = useState<{ range: TimeRange; data: PricePoint[] | null } | null>(
    null
  );
  const [week52, setWeek52] = useState<{ high: number; low: number } | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const data = await loadSeries(range);
    if (id !== requestId.current) return; // superseded by a newer request
    setSeries({ range, data });
  }, [range]);

  // Again every few minutes, quietly, so a chart left open keeps up.
  useEffect(() => {
    load();
    const timer = setInterval(load, RELOAD_MS);
    return () => clearInterval(timer);
  }, [load]);

  const refresh = useCallback(async () => {
    seriesCache.delete(range);
    await load();
  }, [range, load]);

  useEffect(() => {
    let cancelled = false;
    loadSeries("1Y").then((year) => {
      if (cancelled || !year?.length) return;
      setWeek52({
        high: Math.max(...year.map((p) => p.high)),
        low: Math.min(...year.map((p) => p.low)),
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The line always ends on the price shown above it.
  const data = useMemo(() => {
    const points = (series?.range === range && series.data) || [];
    if (!points.length || !anchorPrice) return points;
    const last = points[points.length - 1];
    const now: PricePoint = {
      time: isLive ? Date.now() : last.time,
      price: anchorPrice,
      high: Math.max(last.high, anchorPrice),
      low: Math.min(last.low, anchorPrice),
    };
    return [...points.slice(0, -1), now];
  }, [series, range, anchorPrice, isLive]);

  // A day's change is measured from yesterday's close, as everywhere else
  // gold is quoted. Longer ranges are measured from where the line starts.
  const start = data[0]?.price;
  const change =
    range === "1D" ? dayChange : start && anchorPrice ? anchorPrice - start : null;
  const changePct =
    range === "1D" ? dayChangePct : start && anchorPrice ? (anchorPrice / start - 1) * 100 : null;

  return {
    data,
    currentPrice: anchorPrice,
    change,
    changePct,
    isPositive: (change ?? 0) >= 0,
    isLoading: series?.range !== range,
    isLive,
    week52,
    refresh,
  };
}
