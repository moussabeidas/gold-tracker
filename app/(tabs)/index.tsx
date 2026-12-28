import React, { useCallback, useMemo, useRef, useState } from "react";
import { PanResponder, RefreshControl, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import Colors from "@/constants/colors";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { DuneMarks } from "@/components/dune/DuneMarks";
import { DuneScene, type DuneHandle } from "@/components/dune/DuneScene";
import { Figures } from "@/components/Figures";
import { Glass } from "@/components/Glass";
import { Headline } from "@/components/Headline";
import { NewsItem } from "@/components/NewsItem";
import { GoldDisc } from "@/components/RoundButton";
import { SceneShade } from "@/components/SceneShade";
import { ShareGoldButton } from "@/components/ShareGoldButton";
import { TimeRangeSelector } from "@/components/TimeRangeSelector";
import { Txt } from "@/components/Txt";
import { useCurrency } from "@/context/CurrencyContext";
import { useGoldPrice } from "@/context/GoldPriceContext";
import { usePortfolio } from "@/context/PortfolioContext";
import { useGoldData, type TimeRange } from "@/hooks/useGoldData";
import { useGoldNews } from "@/hooks/useGoldNews";
import { useSceneScroll } from "@/hooks/useSceneScroll";
import { DaylightContext, useDaylight } from "@/lib/daylight";
import { ONBOARDING_COPY, deviceLang } from "@/lib/onboardingCopy";
import { buildRidge, ridgeAt } from "@/lib/ridge";
import { MARGIN, useSceneLayout } from "@/lib/sceneLayout";

const PERIOD: Record<TimeRange, string> = {
  "1D": "today",
  "1W": "in a week",
  "1M": "in a month",
  "3M": "in 3 months",
  "6M": "in 6 months",
  "1Y": "in a year",
  "5Y": "in 5 years",
};

// What jewelry is mostly made of where the phone's language is spoken
const KARATS = deviceLang() === "en" ? [24, 21, 18] : [24, 22, 18];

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

function LivePill() {
  const glow = useSharedValue(1);
  React.useEffect(() => {
    glow.value = withRepeat(withTiming(0.35, { duration: 1000 }), -1, true);
  }, [glow]);
  const dot = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <Glass round style={styles.pill}>
      <Animated.View style={[styles.live, dot]} />
      <Txt size="small">Live</Txt>
    </Glass>
  );
}

export default function GoldScreen() {
  const layout = useSceneLayout();
  const light = useDaylight();
  const dune = useRef<DuneHandle>(null);
  const { ref: page, scrolled, onScroll } = useSceneScroll();
  const [range, setRange] = useState<TimeRange>("1D");
  // Which price a finger is reading, if one is on the chart
  const [read, setRead] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const { data, currentPrice, change, changePct, isLoading, isLive, week52, refresh } =
    useGoldData(range);
  const { pricePerGram, prevClose, dayChange, dayChangePct } = useGoldPrice();
  const { fmt } = useCurrency();
  const { articles } = useGoldNews();
  // Until someone saves gold, Home offers it: most skip the intro early.
  const { purchases, isLoading: portfolioLoading } = usePortfolio();
  const showAddCard = !portfolioLoading && purchases.length === 0;
  const copy = ONBOARDING_COPY[deviceLang()];

  const { width, base } = layout;
  const { left, right, top, bottom } = layout.ridge;
  const built = useMemo(
    () => buildRidge(data, { width, left, right, top, bottom }),
    [data, width, left, right, top, bottom]
  );
  // While the next range loads, the last dune stays where it is.
  const [ridge, setRidge] = useState(built);
  if (!isLoading && ridge !== built) setRidge(built);

  // Claims the finger only for sideways drags, so scrolling that starts on
  // the chart still scrolls the page.
  const reading = useMemo(() => {
    let last = -1;
    const move = (x: number) => {
      const at = Math.min(Math.max((x - left) / (right - left), 0), 1);
      const i = Math.round(at * (data.length - 1));
      if (i === last || data.length < 2) return;
      last = i;
      Haptics.selectionAsync();
      dune.current?.wake();
      setRead(i);
    };
    const end = () => {
      last = -1;
      setRead(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderGrant: (e) => move(e.nativeEvent.pageX),
      onPanResponderMove: (e) => move(e.nativeEvent.pageX),
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
      // Once reading has started, the page may not take the finger back.
      onPanResponderTerminationRequest: () => false,
    });
  }, [data, left, right]);

  const point = read !== null ? data[read] : undefined;
  const fingerX = point ? left + (read! / (data.length - 1)) * (right - left) : 0;
  const finger = point ? { x: fingerX, y: ridgeAt(ridge.ys, fingerX, width) } : null;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRefreshing(false);
  }, [refresh]);

  const whole = (usd: number) => fmt(usd, { decimals: 0 });
  const cents = (usd: number | null) => (usd ? fmt(usd, { decimals: 2 }) : "—");
  const year =
    week52 && currentPrice > 0
      ? { high: Math.max(week52.high, currentPrice), low: Math.min(week52.low, currentPrice) }
      : null;
  const yearAt = year ? (currentPrice - year.low) / (year.high - year.low || 1) : 0;

  return (
    <DaylightContext.Provider value={light}>
      <View style={styles.screen} onTouchStart={() => dune.current?.wake()}>
        <DuneScene
          ref={dune}
          ridge={ridge.ys}
          light={light}
          width={width}
          height={layout.height}
          base={base}
        />
        <DuneMarks
          ridge={ridge}
          width={width}
          finger={finger}
          bottom={layout.top + 192 + layout.chartHeight}
          money={whole}
        />
        <SceneShade headlineBottom={layout.top + 192} scrolled={scrolled} />

        <Animated.ScrollView
          ref={page}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{
            paddingTop: layout.top,
            paddingBottom: layout.bottom,
            paddingHorizontal: MARGIN,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              progressViewOffset={layout.top}
              tintColor={Colors.dark.text}
            />
          }
        >
          <View style={styles.topRow}>
            {isLive ? <LivePill /> : <View />}
            <ShareGoldButton
              data={{ price: currentPrice, change: dayChange, changePct: dayChangePct }}
            />
          </View>

          <Headline
            label={point ? formatTime(point.time, range) : "Gold, per ounce"}
            usd={point?.price ?? currentPrice}
            change={point ? currentPrice - point.price : change}
            changePct={point ? (currentPrice / point.price - 1) * 100 : changePct}
            since={point ? "since then" : PERIOD[range]}
            instant={!!point}
            scrolled={scrolled}
          />

          <View
            style={[styles.chart, { height: layout.chartHeight }]}
            accessible
            accessibilityRole="image"
            accessibilityLabel={
              ridge.high && ridge.low
                ? `Price chart, ${range}. High ${whole(ridge.high.price)}, low ${whole(ridge.low.price)}.`
                : "Price chart"
            }
            {...reading.panHandlers}
          >
            {!isLoading && data.length < 2 && (
              <Glass style={styles.notice}>
                <Txt style={styles.centered}>
                  The chart isn't available right now.{"\n"}Pull down to try again.
                </Txt>
              </Glass>
            )}
          </View>

          <View style={styles.cards}>
            <TimeRangeSelector selected={range} onSelect={setRange} />

            {showAddCard && (
              <AnimatedPressable
                scaleDown={0.97}
                accessibilityRole="button"
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  router.push({ pathname: "/add-purchase", params: { from: "home_card" } });
                }}
              >
                <Glass style={styles.add}>
                  <View style={styles.grow}>
                    <Txt strong>{copy.homeAddTitle}</Txt>
                    <Txt size="small" dim>
                      {copy.homeAddBody}
                    </Txt>
                  </View>
                  <GoldDisc icon="plus" />
                </Glass>
              </AnimatedPressable>
            )}

            <Glass style={styles.card}>
              {year && (
                <View
                  style={styles.year}
                  accessible
                  accessibilityLabel={`52 weeks: low ${whole(year.low)}, high ${whole(year.high)}`}
                >
                  <Txt size="small" dim>
                    52 weeks: {whole(year.low)}
                  </Txt>
                  <View style={styles.grow}>
                    <LinearGradient
                      colors={["rgba(255,232,170,0.25)", Colors.dark.goldBright]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.track}
                    />
                    <View style={[styles.trackDot, { left: `${yearAt * 100}%` }]} />
                  </View>
                  <Txt size="small" dim>
                    {whole(year.high)}
                  </Txt>
                </View>
              )}
              <Figures
                items={KARATS.map((k) => [`${k}K gram`, cents((pricePerGram * k) / 24)])}
              />
            </Glass>

            <Glass style={[styles.card, styles.between]}>
              <Txt size="small" dim>
                Previous close
              </Txt>
              <Txt strong style={styles.figure}>
                {cents(prevClose)}
              </Txt>
            </Glass>

            {articles.length > 0 && (
              <>
                <Txt size="title" style={styles.newsTitle}>
                  News
                </Txt>
                <Glass>
                  {articles.map((article, i) => (
                    <NewsItem
                      key={article.id}
                      article={article}
                      isLast={i === articles.length - 1}
                    />
                  ))}
                </Glass>
              </>
            )}
          </View>
        </Animated.ScrollView>
      </View>
    </DaylightContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  topRow: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pill: {
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  live: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dark.up,
  },
  // The finger can start anywhere along the dune, edge to edge.
  chart: {
    marginHorizontal: -MARGIN,
    paddingHorizontal: MARGIN,
    justifyContent: "center",
  },
  notice: {
    padding: 16,
  },
  centered: {
    textAlign: "center",
  },
  cards: {
    gap: 16,
  },
  card: {
    padding: 16,
    gap: 8,
  },
  add: {
    minHeight: 80,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  grow: {
    flex: 1,
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  year: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  track: {
    height: 8,
    borderRadius: 4,
  },
  trackDot: {
    position: "absolute",
    top: -4,
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: "#FFF6DA",
    boxShadow: "0 0 0 3px rgba(14, 11, 7, 0.9)",
  },
  figure: {
    fontVariant: ["tabular-nums"],
  },
  newsTitle: {
    marginTop: 16,
  },
});
