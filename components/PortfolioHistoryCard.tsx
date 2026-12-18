import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import Colors, { CARD_FILL, DISPLAY_FONT, GOLD_FILL } from "@/constants/colors";
import { GoldButton } from "@/components/GoldButton";
import { Glow, GoldDust } from "@/components/GoldLight";
import { HoldingsChart, type HoldingsPoint } from "@/components/HoldingsChart";
import { TROY_OUNCE_GRAMS, useGoldPrice } from "@/context/GoldPriceContext";
import type { GoldPurchase } from "@/context/PortfolioContext";
import { useCurrency } from "@/context/CurrencyContext";
import { fetchGoldSeries } from "@/lib/goldMarket";
import type { Candle } from "@/lib/marketData";
import { track } from "@/lib/analytics";

const CHART_H = 172;
const DAY_MS = 24 * 60 * 60 * 1000;

function purchaseTime(p: GoldPurchase): number {
  const t = Date.parse(p.purchaseDate);
  return isFinite(t) ? t : p.createdAt;
}

/**
 * Walk the daily gold series once, adding each holding on its purchase day,
 * so the value line steps up when gold was bought and tracks the market in
 * between. Cost is what was paid for everything held by that day. Ends on
 * the live price, so it agrees with the total at the top of the screen.
 */
function buildPoints(
  candles: Candle[],
  purchases: GoldPurchase[],
  pricePerGram: number
): HoldingsPoint[] {
  const sorted = [...purchases].sort((a, b) => purchaseTime(a) - purchaseTime(b));
  const start = purchaseTime(sorted[0]);
  const points: HoldingsPoint[] = [];
  let idx = 0;
  let grams = 0;
  let cost = 0;
  const buyUpTo = (time: number) => {
    while (idx < sorted.length && purchaseTime(sorted[idx]) <= time) {
      grams += sorted[idx].weightGrams;
      cost += sorted[idx].pricePaid;
      idx++;
    }
  };
  for (const c of candles) {
    buyUpTo(c.time + DAY_MS);
    if (c.time < start - DAY_MS || !grams) continue;
    points.push({ value: grams * (c.price / TROY_OUNCE_GRAMS), cost });
  }
  const thinned = thin(points);
  buyUpTo(Infinity);
  if (pricePerGram > 0) thinned.push({ value: grams * pricePerGram, cost });
  return thinned;
}

function thin(points: HoldingsPoint[], max = 120): HoldingsPoint[] {
  if (points.length <= max) return points;
  const stride = Math.ceil(points.length / max);
  return points.filter((_, i) => i % stride === 0);
}

function fetchHistory(earliest: number): Promise<Candle[] | null> {
  const ageDays = (Date.now() - earliest) / DAY_MS;
  if (ageDays > 1800) return fetchGoldSeries("max", "1wk");
  if (ageDays > 360) return fetchGoldSeries("5y", "1wk");
  return fetchGoldSeries("1y", "1d");
}

// What the locked card plays: three purchases, and gold doing what gold does.
// Marked "Example" on screen, because it isn't anyone's real gold.
const EXAMPLE: HoldingsPoint[] = (() => {
  const buys: Record<number, number> = { 0: 1, 17: 0.55, 33: 0.4 };
  let grams = 0;
  let cost = 0;
  return Array.from({ length: 54 }, (_, i) => {
    const price =
      100 + i * 0.95 + Math.sin(i / 3.1) * 5 + Math.sin(i / 1.3) * 1.6 - (i > 38 && i < 46 ? 5 : 0);
    if (buys[i]) {
      grams += buys[i];
      cost += buys[i] * price;
    }
    return { value: grams * price, cost };
  });
})();

/**
 * Pro: portfolio value against what was paid since the first purchase.
 * Everyone else sees their own line too, dimmed and without numbers (the
 * shape shows, the gain doesn't), and the way in. If their series can't be
 * drawn yet (fetch failed, or fewer than 2 points), the example plays instead.
 */
export function PortfolioHistoryCard({
  purchases,
  isPro,
}: {
  purchases: GoldPurchase[];
  isPro: boolean;
}) {
  const { fmt } = useCurrency();
  const { pricePerGram } = useGoldPrice();
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(0);

  const earliest = useMemo(() => Math.min(...purchases.map(purchaseTime)), [purchases]);

  useEffect(() => {
    if (!purchases.length) return;
    let cancelled = false;
    setFailed(false);
    fetchHistory(earliest).then((c) => {
      if (cancelled) return;
      if (c) setCandles(c);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isPro, earliest, purchases.length]);

  const own = useMemo(
    () => (candles && purchases.length ? buildPoints(candles, purchases, pricePerGram) : []),
    [candles, purchases, pricePerGram]
  );
  // Free: their own line once it has 2+ points; the example when it failed
  // or is too short; nothing (spinner) while it loads.
  const preview: "own" | "example" | null = isPro
    ? null
    : own.length > 1
      ? "own"
      : failed || candles
        ? "example"
        : null;
  const points = isPro || preview === "own" ? own : preview === "example" ? EXAMPLE : [];

  const openPaywall = () => {
    Haptics.selectionAsync();
    track("pro_gate_tap", { feature: "portfolio_history", preview: preview ?? "loading" });
    router.push({ pathname: "/paywall", params: { from: "history" } });
  };

  if (!purchases.length) return null;

  const last = points[points.length - 1];
  const gain = isPro && last ? last.value - last.cost : 0;
  const gainText = `${gain >= 0 ? "+" : "−"}${fmt(Math.abs(gain), { decimals: 0 })}`;
  const since = new Date(earliest).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  return (
    <View style={styles.card} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2)}>
      <LinearGradient
        colors={CARD_FILL}
        locations={[0, 0.55, 1]}
        start={{ x: 0.9, y: 0 }}
        end={{ x: 0.2, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Glow size={320} opacity={0.3} style={styles.sun} />
      <GoldDust />

      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Your gold over time</Text>
          {!isPro && (
            <View style={styles.proBadge}>
              <LinearGradient
                colors={GOLD_FILL}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.proBadgeText}>PRO</Text>
            </View>
          )}
        </View>
        <Text style={styles.sub}>
          {isPro
            ? `What it's worth against what you paid, since ${since}.`
            : preview === "own"
              ? `Your gold since ${since}. See if it's up or down with Pro.`
              : "See its gain or loss since you bought it."}
        </Text>
      </View>

      {width > 0 && points.length > 1 ? (
        <>
          <View style={preview === "own" && styles.locked}>
            <HoldingsChart
              points={points}
              width={width}
              height={CHART_H}
              bubble={isPro ? gainText : preview === "own" ? "?" : "Up or down?"}
              bubbleColor={isPro && gain < 0 ? "#A3211A" : Colors.dark.ink}
            />
          </View>
          <View style={styles.legend}>
            <View style={styles.key} />
            <Text style={styles.legendText}>Worth</Text>
            <View style={styles.dashKey}>
              <View style={styles.dash} />
              <View style={styles.dash} />
            </View>
            <Text style={styles.legendText}>What you paid</Text>
            {preview === "example" && <Text style={styles.example}>Example</Text>}
          </View>
        </>
      ) : isPro && (failed || candles) ? (
        <Text style={styles.message}>
          {failed
            ? "Price history isn't available right now. Try again in a little while."
            : "Your line starts tomorrow, once the price has had a day to move."}
        </Text>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={Colors.dark.gold} />
        </View>
      )}

      {!isPro && (
        <GoldButton
          label="Unlock with Pro"
          icon="lock"
          onPress={openPaywall}
          style={styles.unlock}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#453817",
    overflow: "hidden",
    backgroundColor: Colors.dark.surfaceElevated,
  },
  sun: {
    top: -150,
    right: -90,
  },
  head: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 6,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  title: {
    flexShrink: 1,
    fontSize: 25,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
  },
  proBadge: {
    borderRadius: 8,
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  proBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.ink,
    letterSpacing: 1,
  },
  sub: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
  },
  key: {
    width: 14,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.dark.gold,
  },
  dashKey: {
    flexDirection: "row",
    gap: 3,
    marginLeft: 10,
  },
  dash: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.dark.textSecondary,
  },
  legendText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  example: {
    marginLeft: "auto",
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textTertiary,
  },
  locked: {
    opacity: 0.5,
  },
  unlock: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  message: {
    fontSize: 15,
    lineHeight: 21,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.text,
    paddingHorizontal: 20,
    paddingVertical: 26,
  },
  loading: {
    height: CHART_H,
    alignItems: "center",
    justifyContent: "center",
  },
});
