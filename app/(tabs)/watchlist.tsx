import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Platform,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import Colors, { DISPLAY_FONT } from "@/constants/colors";
import { KaratCoin } from "@/components/GoldPiece";
import { fetchQuote, type Quote } from "@/lib/marketData";
import { useCurrency } from "@/context/CurrencyContext";
import { useGoldPrice } from "@/context/GoldPriceContext";
import * as Haptics from "expo-haptics";
import { FocusReveal } from "@/components/FocusReveal";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  interpolateColor,
  Easing,
} from "react-native-reanimated";

interface MetalItem {
  /** When set, the price text flashes green/red as this value ticks */
  liveValue?: number;
  karat: string;
  symbol: string;
  name: string;
  price: string;
  /** Today's change; null when it isn't known */
  changePct: number | null;
}

// Popular gold purities. Price = spot × (karat / 24) — the value of the
// gold content per troy ounce at each fineness.
const PURITIES: { karat: string; fraction: number; name: string }[] = [
  { karat: "24K", fraction: 24 / 24, name: "Pure gold · 999.9 fine" },
  { karat: "22K", fraction: 22 / 24, name: "91.7% fine · 916" },
  { karat: "21K", fraction: 21 / 24, name: "87.5% fine · 875" },
  { karat: "18K", fraction: 18 / 24, name: "75.0% fine · 750" },
  { karat: "14K", fraction: 14 / 24, name: "58.3% fine · 585" },
  { karat: "10K", fraction: 10 / 24, name: "41.7% fine · 417" },
];

function MetalRow({ item, isLast }: { item: MetalItem; isLast?: boolean }) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const flash = useSharedValue(0);
  const prevLive = React.useRef(item.liveValue);

  React.useEffect(() => {
    const prev = prevLive.current;
    prevLive.current = item.liveValue;
    if (
      item.liveValue === undefined ||
      prev === undefined ||
      prev === item.liveValue
    )
      return;
    const direction = item.liveValue > prev ? 1 : -1;
    flash.value = withSequence(
      withTiming(direction, { duration: 120 }),
      withTiming(0, { duration: 800, easing: Easing.out(Easing.quad) })
    );
  }, [item.liveValue, flash]);

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const priceStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      flash.value,
      [-1, 0, 1],
      [Colors.dark.negative, Colors.dark.text, Colors.dark.positive]
    ),
  }));

  const isUp = (item.changePct ?? 0) >= 0;
  const color = isUp ? Colors.dark.positive : Colors.dark.negative;
  const bgColor = isUp ? Colors.dark.positiveBackground : Colors.dark.negativeBackground;

  return (
    <Animated.View style={rowStyle}>
    <Pressable
      onPressIn={() => {
        setPressed(true);
        scale.value = withTiming(0.985, { duration: 110 });
      }}
      onPressOut={() => {
        setPressed(false);
        scale.value = withTiming(1, { duration: 160 });
      }}
      onPress={() => Haptics.selectionAsync()}
      style={[
        styles.row,
        !isLast && styles.rowBordered,
        pressed && styles.rowPressed,
      ]}
    >
      <KaratCoin label={item.karat} />

      <View style={styles.rowInfo}>
        <Text style={styles.rowSymbol}>{item.symbol}</Text>
        <Text style={styles.rowName}>{item.name}</Text>
      </View>

      <View style={styles.rowRight}>
        <Animated.Text style={[styles.rowPrice, priceStyle]}>
          {item.price}
        </Animated.Text>
        {item.changePct !== null && (
          <View style={[styles.changeBadge, { backgroundColor: bgColor }]}>
            <Text style={[styles.changeText, { color }]}>
              {isUp ? "+" : "−"}
              {Math.abs(item.changePct).toFixed(2)}%
            </Text>
          </View>
        )}
      </View>
    </Pressable>
    </Animated.View>
  );
}

// Prices are per GRAM of gold content: (spot / 31.1035) × (karat / 24).
// Every purity is a fraction of the live spot, so they share gold's day %.
function PurityRows() {
  const { pricePerGram, dayChangePct } = useGoldPrice();
  const { fmt } = useCurrency();

  return (
    <>
      {PURITIES.map((p, i) => {
        const price = pricePerGram * p.fraction;
        return (
          <MetalRow
            key={p.karat}
            isLast={i === PURITIES.length - 1}
            item={{
              liveValue: price,
              karat: p.karat,
              symbol: `${p.karat} Gold`,
              name: p.name,
              price: price > 0 ? `${fmt(price, { decimals: 2 })}/g` : "—",
              changePct: dayChangePct,
            }}
          />
        );
      })}
    </>
  );
}

// Things that move gold. Any that can't be fetched is left out.
const MARKETS: {
  symbol: string;
  label: string;
  show: (price: number) => string;
  range: [number, number];
}[] = [
  { symbol: "DX-Y.NYB", label: "US dollar index", show: (p) => p.toFixed(2), range: [50, 200] },
  { symbol: "^TNX", label: "US 10-year yield", show: (p) => `${p.toFixed(2)}%`, range: [0.1, 30] },
  { symbol: "CL=F", label: "Crude oil", show: (p) => `$${p.toFixed(2)}`, range: [5, 500] },
  {
    symbol: "^GSPC",
    label: "S&P 500",
    show: (p) => Math.round(p).toLocaleString("en-US"),
    range: [500, 50000],
  },
];

function MarketOverview() {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const load = () =>
        MARKETS.forEach((m) =>
          fetchQuote(m.symbol, ...m.range).then((q) => {
            if (q && !cancelled) setQuotes((prev) => ({ ...prev, [m.symbol]: q }));
          })
        );
      load();
      const timer = setInterval(load, 60_000);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }, [])
  );

  const known = MARKETS.filter((m) => quotes[m.symbol]);
  if (!known.length) return null;

  return (
    <>
      <FocusReveal style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Market overview</Text>
      </FocusReveal>
      <FocusReveal delay={60} style={styles.overviewGrid}>
        {known.map((m) => {
          const q = quotes[m.symbol];
          // A yield's move is quoted in points, not as a percentage of itself
          const isYield = m.symbol === "^TNX";
          const move = isYield ? q.price - q.prevClose : q.changePct;
          const up = move >= 0;
          return (
            <View key={m.symbol} style={styles.overviewCard}>
              <Text style={styles.overviewLabel}>{m.label}</Text>
              <Text style={styles.overviewValue}>{m.show(q.price)}</Text>
              <Text
                style={[
                  styles.overviewChange,
                  { color: up ? Colors.dark.positive : Colors.dark.negative },
                ]}
              >
                {up ? "+" : "−"}
                {Math.abs(move).toFixed(2)}
                {isYield ? " pts" : "%"}
              </Text>
            </View>
          );
        })}
      </FocusReveal>
    </>
  );
}

export default function WatchlistScreen() {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Platform.OS === "web" ? insets.top + 67 : 16,
          paddingBottom:
            Platform.OS === "web"
              ? insets.bottom + 34 + 84
              : 24,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <FocusReveal offset={12}>
        <Text style={styles.pageTitle}>Watchlist</Text>
      </FocusReveal>

      <FocusReveal delay={40} style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Gold by purity</Text>
      </FocusReveal>

      <FocusReveal delay={55} style={styles.unitBanner}>
        <Feather name="info" size={14} color={Colors.dark.gold} />
        <Text style={styles.unitBannerText}>
          All prices shown are for{" "}
          <Text style={styles.unitBannerStrong}>1 gram</Text> of gold at each
          purity, based on the live spot price.
        </Text>
      </FocusReveal>

      <FocusReveal delay={70} style={styles.card}>
        <PurityRows />
      </FocusReveal>

      <MarketOverview />

      <FocusReveal delay={280} style={styles.goldFactsCard}>
        <Text style={styles.goldFactsTitle}>Gold facts</Text>
        {[
          { icon: "globe", text: "1 troy ounce = 31.103 grams" },
          { icon: "bar-chart-2", text: "Over 197,000 tonnes ever mined" },
          { icon: "shield", text: "COMEX is the world's largest gold futures market" },
          { icon: "zap", text: "Gold conducts electricity and never corrodes" },
        ].map((fact) => (
          <View key={fact.text} style={styles.factRow}>
            <View style={styles.factIconContainer}>
              <Feather name={fact.icon as any} size={14} color={Colors.dark.gold} />
            </View>
            <Text style={styles.factText}>{fact.text}</Text>
          </View>
        ))}
      </FocusReveal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    gap: 16,
  },
  pageTitle: {
    fontSize: 34,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    marginBottom: 4,
  },
  card: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 14,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  rowBordered: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  rowPressed: {
    opacity: 0.7,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowSymbol: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  rowName: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  rowRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  rowPrice: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.text,
  },
  changeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  changeText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  sectionHeader: {
    marginTop: 4,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 24,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
  },
  sectionSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  unitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: Colors.dark.goldFaint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.dark.goldLine,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  unitBannerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    lineHeight: 18,
  },
  unitBannerStrong: {
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  overviewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  overviewCard: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 14,
    padding: 14,
    width: "47.5%",
    gap: 4,
  },
  overviewLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  overviewValue: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  overviewChange: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  goldFactsCard: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 14,
    padding: 16,
    gap: 12,
    marginBottom: 16,
  },
  goldFactsTitle: {
    fontSize: 22,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    marginBottom: 4,
  },
  factRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  factIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.dark.goldFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  factText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    flex: 1,
  },
});
