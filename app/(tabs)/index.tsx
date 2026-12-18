import React, { useState, useCallback } from "react";
import {
  View,
  ScrollView,
  Text,
  StyleSheet,
  ActivityIndicator,
  Platform,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { FocusReveal } from "@/components/FocusReveal";

import Colors, { DISPLAY_FONT } from "@/constants/colors";
import { useCurrency } from "@/context/CurrencyContext";
import { useGoldData, TimeRange } from "@/hooks/useGoldData";
import { CHART_HEIGHT, GoldChart } from "@/components/GoldChart";
import { PriceHeader } from "@/components/PriceHeader";
import { TimeRangeSelector } from "@/components/TimeRangeSelector";
import { StatCard } from "@/components/StatCard";
import { NewsItem } from "@/components/NewsItem";
import { useGoldNews } from "@/hooks/useGoldNews";
import { ShareGoldButton } from "@/components/ShareGoldButton";
import { Glow, GoldDust } from "@/components/GoldLight";
import { useGoldPrice } from "@/context/GoldPriceContext";
import { usePortfolio } from "@/context/PortfolioContext";
import { GoldButton } from "@/components/GoldButton";
import { ONBOARDING_COPY, deviceLang } from "@/lib/onboardingCopy";
import { router } from "expo-router";

const PERIOD: Record<TimeRange, string> = {
  "1D": "today",
  "1W": "in a week",
  "1M": "in a month",
  "3M": "in 3 months",
  "6M": "in 6 months",
  "1Y": "in a year",
  "5Y": "in 5 years",
};

function formatTime(timestamp: number, range: TimeRange) {
  const d = new Date(timestamp);
  if (range === "1D") {
    return d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (range === "1W") {
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function GoldScreen() {
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<TimeRange>("1D");
  const [scrubPrice, setScrubPrice] = useState<number | null>(null);
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const {
    data,
    currentPrice,
    change,
    changePct,
    isLoading,
    isLive,
    week52,
    refresh,
  } = useGoldData(range);
  const { pricePerGram, prevClose, dayChange, dayChangePct } = useGoldPrice();
  const { fmt } = useCurrency();
  const { articles } = useGoldNews();
  const { width } = useWindowDimensions();
  // Until someone saves gold, Home offers it: most skip the intro early.
  const { purchases, isLoading: portfolioLoading } = usePortfolio();
  const showAddCard = !portfolioLoading && purchases.length === 0;
  const copy = ONBOARDING_COPY[deviceLang()];

  const handleScrub = useCallback(
    (price: number | null, index: number | null) => {
      setScrubPrice(price);
      setScrubIndex(index);
      if (price !== null) {
        Haptics.selectionAsync();
      }
    },
    []
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRefreshing(false);
  }, [refresh]);


  const money = (usd: number | null | undefined) =>
    usd ? fmt(usd, { decimals: 2 }) : "—";
  const highs = data.map((d) => d.high);
  const lows = data.map((d) => d.low);
  const year =
    week52 && currentPrice > 0
      ? { high: Math.max(week52.high, currentPrice), low: Math.min(week52.low, currentPrice) }
      : null;

  const stats = [
    [
      { label: "1 gram (24K)", value: money(pricePerGram) },
      range === "1D"
        ? { label: "Previous close", value: money(prevClose) }
        : { label: `${range} ago`, value: money(data[0]?.price) },
    ],
    [
      { label: range === "1D" ? "24h high" : `${range} high`, value: money(data.length && Math.max(...highs)) },
      { label: range === "1D" ? "24h low" : `${range} low`, value: money(data.length && Math.min(...lows)) },
    ],
    [
      { label: "52-week high", value: money(year?.high) },
      { label: "52-week low", value: money(year?.low) },
    ],
  ];

  const scrubTime =
    scrubIndex !== null && data[scrubIndex]
      ? formatTime(data[scrubIndex].time, range)
      : null;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Platform.OS === "web" ? insets.top + 75 : 16,
          paddingBottom:
            Platform.OS === "web"
              ? insets.bottom + 34 + 84
              : 24,
        },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={Colors.dark.gold}
        />
      }
    >
      <View pointerEvents="none" style={styles.sky}>
        <Glow size={620} opacity={0.46} style={{ top: -300, left: width - 330 }} />
        <GoldDust />
      </View>

      <FocusReveal offset={12}>
      <View style={styles.topRow}>
        <Text style={styles.dateLabel}>
          {new Date()
            .toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })
            .toUpperCase()}
        </Text>
        <ShareGoldButton
          data={{ price: currentPrice, change: dayChange, changePct: dayChangePct }}
        />
      </View>
      <PriceHeader
        currentPrice={currentPrice}
        change={change}
        changePct={changePct}
        period={PERIOD[range]}
        scrubPrice={scrubPrice}
        scrubTime={scrubTime}
        isLive={isLive}
      />

      <View style={styles.chartContainer}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={Colors.dark.gold} />
          </View>
        ) : data.length > 1 ? (
          <GoldChart key={range} data={data} onScrub={handleScrub} />
        ) : (
          <View style={styles.loadingContainer}>
            <Text style={styles.unavailable}>
              The chart isn't available right now.{"\n"}Pull down to try again.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.divider} />

      <TimeRangeSelector selected={range} onSelect={setRange} />

      <View style={styles.divider} />
      </FocusReveal>

      {showAddCard && (
        <FocusReveal delay={40} style={styles.addCard}>
          <Text style={styles.addTitle}>{copy.homeAddTitle}</Text>
          <Text style={styles.addBody}>{copy.homeAddBody}</Text>
          <GoldButton
            icon="plus"
            label={copy.addFirstGold}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push({ pathname: "/add-purchase", params: { from: "home_card" } });
            }}
          />
        </FocusReveal>
      )}

      <View style={styles.statsSection}>
        {(range === "1Y" ? stats.slice(0, 2) : stats).map((row, i) => (
          <FocusReveal key={i} delay={70 + i * 60} style={styles.statsRow}>
            {row.map((s) => (
              <StatCard key={s.label} label={s.label} value={s.value} />
            ))}
          </FocusReveal>
        ))}
      </View>

      <FocusReveal delay={330} style={styles.newsSection}>
        <Text style={styles.sectionTitle}>News</Text>
        <View style={styles.newsCard}>
          {articles.map((article, i) => (
            <NewsItem
              key={article.id}
              article={article}
              isLast={i === articles.length - 1}
            />
          ))}
        </View>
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
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  dateLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.textTertiary,
    letterSpacing: 1.2,
    flex: 1,
  },
  // Sunrise behind the price. Reaches above the content, under the clock.
  sky: {
    position: "absolute",
    top: -80,
    left: 0,
    right: 0,
    height: 420,
    overflow: "hidden",
  },
  unavailable: {
    fontSize: 15,
    lineHeight: 22,
    color: Colors.dark.textSecondary,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  chartContainer: {
    height: CHART_HEIGHT,
    overflow: "hidden",
  },
  loadingContainer: {
    height: CHART_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.dark.border,
    marginHorizontal: 0,
  },
  addCard: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    gap: 10,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(233,198,92,0.28)",
  },
  addTitle: {
    fontSize: 22,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
  },
  addBody: {
    fontSize: 14.5,
    lineHeight: 21,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    marginBottom: 4,
  },
  statsSection: {
    padding: 16,
    gap: 10,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  newsSection: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 26,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    paddingHorizontal: 20,
  },
  newsCard: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 14,
    marginHorizontal: 16,
    overflow: "hidden",
  },
});
