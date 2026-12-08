import React, { useCallback, useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { useFocusEffect } from "expo-router";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import Colors from "@/constants/colors";
import { LineReveal, type XY } from "@/components/LineReveal";

const COIN = require("@/assets/images/splash-icon.png");
const COIN_SIZE = 22;
const MAX_COINS = 7;
// Room for the coins and the bubble above the line, the dot at its end, and
// a little air beneath.
const TOP = 46;
const RIGHT = 26;
const BOTTOM = 12;

export interface HoldingsPoint {
  value: number;
  cost: number;
}

const toPath = (pts: XY[]) =>
  pts.map((p, i) => `${i ? "L" : "M"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

/** Drops onto the line as the drawing reaches the day it was bought. */
function DroppingCoin({
  at,
  x,
  y,
  progress,
}: {
  at: number;
  x: number;
  y: number;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const p = Math.min(Math.max((progress.value - at + 0.02) / 0.16, 0), 1);
    const fall = Easing.out(Easing.bounce)(p);
    return {
      opacity: Math.min(p * 5, 1),
      transform: [{ translateY: (fall - 1) * 46 }, { rotate: `${(1 - fall) * -70}deg` }],
    };
  });
  return (
    <Animated.View
      style={[styles.coin, { left: x - COIN_SIZE / 2, top: y - COIN_SIZE / 2 }, style]}
    >
      <Image source={COIN} style={styles.coinImage} resizeMode="contain" />
    </Animated.View>
  );
}

/**
 * What someone's gold is worth against what they paid for it. The line draws
 * itself, a coin lands each time gold was bought, and the result pops up at
 * the end. Plays again whenever its screen is opened.
 */
export function HoldingsChart({
  points,
  width,
  height,
  bubble,
  bubbleColor = Colors.dark.ink,
}: {
  points: HoldingsPoint[];
  width: number;
  height: number;
  bubble: string;
  bubbleColor?: string;
}) {
  const calm = useReducedMotion();
  const progress = useSharedValue(calm ? 1 : 0);

  useFocusEffect(
    useCallback(() => {
      if (calm) return;
      progress.value = 0;
      progress.value = withDelay(
        350,
        withTiming(1, { duration: 2000, easing: Easing.bezier(0.45, 0, 0.25, 1) })
      );
    }, [calm, progress])
  );

  const { line, paid, gap, buys } = useMemo(() => {
    const all = points.flatMap((p) => [p.value, p.cost]);
    const min = Math.min(...all);
    const span = Math.max(...all) - min || 1;
    const lineW = width - RIGHT;
    const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * lineW : 0);
    const y = (v: number) => height - BOTTOM - ((v - min) / span) * (height - TOP - BOTTOM);

    const value = points.map((p, i) => ({ x: x(i), y: y(p.value) }));
    const cost = points.map((p, i) => ({ x: x(i), y: y(p.cost) }));

    let bought = points
      .map((p, i) => i)
      .filter((i) => i === 0 || points[i].cost > points[i - 1].cost);
    if (bought.length > MAX_COINS) {
      const step = (bought.length - 1) / (MAX_COINS - 1);
      bought = Array.from({ length: MAX_COINS }, (_, k) => bought[Math.round(k * step)]);
    }
    return {
      line: value,
      paid: toPath(cost),
      gap: `${toPath(value)} ${toPath([...cost].reverse()).replace("M", "L")} Z`,
      buys: bought.map((i) => ({
        at: i / Math.max(points.length - 1, 1),
        // The first coin would hang off the edge
        x: Math.max(value[i].x, COIN_SIZE / 2 + 2),
        y: value[i].y,
      })),
    };
  }, [points, width, height]);

  const path = useMemo(() => toPath(line), [line]);
  const end = line[line.length - 1];

  const pop = useAnimatedStyle(() => {
    const p = interpolate(progress.value, [0.95, 1], [0, 1], "clamp");
    return {
      opacity: p,
      transform: [{ translateY: (1 - p) * 8 }, { scale: 0.85 + p * 0.15 }],
    };
  });

  return (
    <View style={{ width, height }} pointerEvents="none">
      <LineReveal
        progress={progress}
        width={width}
        height={height}
        line={line}
        color={Colors.dark.gold}
      >
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="worthFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={Colors.dark.gold} stopOpacity="0.28" />
              <Stop offset="1" stopColor={Colors.dark.gold} stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="worthLine" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={Colors.dark.goldDim} />
              <Stop offset="0.55" stopColor={Colors.dark.gold} />
              <Stop offset="1" stopColor={Colors.dark.goldLight} />
            </LinearGradient>
          </Defs>
          <Path d={`${path} L ${end.x} ${height} L 0 ${height} Z`} fill="url(#worthFill)" />
          {/* The gain (or loss) itself: the space between the two lines */}
          <Path d={gap} fill={Colors.dark.gold} fillOpacity={0.13} />
          <Path
            d={paid}
            fill="none"
            stroke={Colors.dark.textSecondary}
            strokeOpacity={0.75}
            strokeWidth={1.5}
            strokeDasharray="4 5"
          />
          <Path
            d={path}
            fill="none"
            stroke={Colors.dark.gold}
            strokeOpacity={0.14}
            strokeWidth={6}
            strokeLinejoin="round"
          />
          <Path
            d={path}
            fill="none"
            stroke="url(#worthLine)"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </LineReveal>

      {buys.map((b, i) => (
        <DroppingCoin key={i} {...b} progress={progress} />
      ))}

      <Animated.View style={[styles.bubble, { top: Math.max(end.y - 44, 0) }, pop]}>
        <Text style={[styles.bubbleText, { color: bubbleColor }]}>{bubble}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  coin: {
    position: "absolute",
    width: COIN_SIZE,
    height: COIN_SIZE,
  },
  coinImage: {
    width: COIN_SIZE,
    height: COIN_SIZE,
  },
  bubble: {
    position: "absolute",
    right: 10,
    backgroundColor: Colors.dark.goldLight,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  bubbleText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    fontVariant: ["tabular-nums"],
  },
});
