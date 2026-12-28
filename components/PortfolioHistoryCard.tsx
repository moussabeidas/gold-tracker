import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import Colors, { GOLD_FILL } from "@/constants/colors";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { Glass } from "@/components/Glass";
import { HoldingsChart, type HoldingsPoint } from "@/components/HoldingsChart";
import { Txt } from "@/components/Txt";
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

/** Without Pro: one line that says what it is, and the way in. */
function LockedRow() {
  return (
    <AnimatedPressable
      scaleDown={0.97}
      accessibilityRole="button"
      accessibilityLabel="Your gold over time, with Pro"
      onPress={() => {
        Haptics.selectionAsync();
        track("pro_gate_tap", { feature: "portfolio_history", preview: "row" });
        router.push({ pathname: "/paywall", params: { from: "history" } });
      }}
    >
      <Glass style={styles.row}>
        <View style={styles.grow}>
          <Txt strong>Your gold over time</Txt>
          <Txt size="small" dim>
            Its value since you bought it
          </Txt>
        </View>
        <LinearGradient
          colors={GOLD_FILL}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.pro}
        >
          <Txt size="small" strong color={Colors.dark.ink}>
            Pro
          </Txt>
        </LinearGradient>
      </Glass>
    </AnimatedPressable>
  );
}

/** What someone's gold is worth against what they paid, since the first purchase. */
function HistoryChart({ purchases }: { purchases: GoldPurchase[] }) {
  const { fmt } = useCurrency();
  const { pricePerGram } = useGoldPrice();
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(0);

  const earliest = useMemo(() => Math.min(...purchases.map(purchaseTime)), [purchases]);

  useEffect(() => {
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
  }, [earliest]);

  const points = useMemo(
    () => (candles ? buildPoints(candles, purchases, pricePerGram) : []),
    [candles, purchases, pricePerGram]
  );
  const last = points[points.length - 1];
  const gain = last ? last.value - last.cost : 0;
  const since = new Date(earliest).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  return (
    <Glass onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.head}>
        <Txt strong>Your gold over time</Txt>
        <Txt size="small" dim>
          What it's worth against what you paid, since {since}
        </Txt>
      </View>

      {width > 0 && points.length > 1 ? (
        <>
          <HoldingsChart
            points={points}
            width={width}
            height={CHART_H}
            bubble={`${gain >= 0 ? "+" : "−"}${fmt(Math.abs(gain), { decimals: 0 })}`}
            bubbleColor={gain < 0 ? "#A3211A" : Colors.dark.ink}
          />
          <View style={styles.legend}>
            <View style={styles.key} />
            <Txt size="small" dim>
              Worth
            </Txt>
            <View style={styles.dashKey}>
              <View style={styles.dash} />
              <View style={styles.dash} />
            </View>
            <Txt size="small" dim>
              What you paid
            </Txt>
          </View>
        </>
      ) : failed || candles ? (
        <Txt style={styles.message}>
          {failed
            ? "Price history isn't available right now. Try again in a little while."
            : "Your line starts tomorrow, once the price has had a day to move."}
        </Txt>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={Colors.dark.gold} />
        </View>
      )}
    </Glass>
  );
}

export function PortfolioHistoryCard({
  purchases,
  isPro,
}: {
  purchases: GoldPurchase[];
  isPro: boolean;
}) {
  if (!purchases.length) return null;
  return isPro ? <HistoryChart purchases={purchases} /> : <LockedRow />;
}

const styles = StyleSheet.create({
  row: {
    minHeight: 80,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  grow: {
    flex: 1,
  },
  pro: {
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  head: {
    padding: 16,
    paddingBottom: 0,
  },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 16,
    paddingTop: 8,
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
    marginLeft: 8,
  },
  dash: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.dark.dim,
  },
  message: {
    padding: 16,
    paddingVertical: 24,
  },
  loading: {
    height: CHART_H,
    alignItems: "center",
    justifyContent: "center",
  },
});
