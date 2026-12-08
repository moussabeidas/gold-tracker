import React, { useEffect } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

import Colors from "@/constants/colors";
import { RollingNumber } from "@/components/RollingNumber";
import { useCurrency } from "@/context/CurrencyContext";

interface PriceHeaderProps {
  /** USD per ounce; 0 while it isn't known */
  currentPrice: number;
  change: number | null;
  changePct: number | null;
  /** What the change is measured over, e.g. "today" */
  period: string;
  scrubPrice: number | null;
  scrubTime: string | null;
  isLive?: boolean;
}

function LiveIndicator() {
  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.3, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) })
      ),
      -1
    );
  }, [pulse]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View style={styles.liveContainer}>
      <Animated.View style={[styles.liveDot, dotStyle]} />
      <Text style={styles.liveText}>LIVE</Text>
    </View>
  );
}

export function PriceHeader({
  currentPrice,
  change,
  changePct,
  period,
  scrubPrice,
  scrubTime,
  isLive = false,
}: PriceHeaderProps) {
  const { currency, fmt } = useCurrency();
  const { width } = useWindowDimensions();
  const scrubbing = scrubPrice !== null;
  const price = scrubPrice ?? currentPrice;
  const isUp = (change ?? 0) >= 0;
  const color = isUp ? Colors.dark.positive : Colors.dark.negative;
  const sign = isUp ? "+" : "−";

  return (
    <View style={styles.container}>
      <View style={styles.symbolRow}>
        <Text style={styles.symbol}>GOLD · XAU/{currency.code}</Text>
        {isLive && !scrubbing && <LiveIndicator />}
      </View>
      <RollingNumber
        text={price > 0 ? fmt(price, { decimals: 2 }) : "—"}
        size={50}
        maxWidth={width - 44}
        instant={scrubbing}
      />
      <Text style={styles.unit}>per troy ounce · 24K (999.9 fine)</Text>
      <View style={styles.badgeRow}>
        {scrubbing ? (
          <Text style={styles.scrubTime}>{scrubTime}</Text>
        ) : change !== null && changePct !== null ? (
          <View
            style={[
              styles.badge,
              {
                backgroundColor: isUp
                  ? Colors.dark.positiveBackground
                  : Colors.dark.negativeBackground,
              },
            ]}
          >
            <Ionicons name={isUp ? "caret-up" : "caret-down"} size={11} color={color} />
            <Text style={[styles.changeText, { color }]}>
              {sign}
              {fmt(Math.abs(change), { decimals: 2 })} ({sign}
              {Math.abs(changePct).toFixed(2)}%) {period}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 4,
  },
  symbolRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  symbol: {
    fontSize: 13,
    color: Colors.dark.gold,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
  },
  liveContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.dark.positiveBackground,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.dark.positive,
  },
  liveText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.positive,
    letterSpacing: 0.8,
  },
  unit: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  badgeRow: {
    minHeight: 34,
    justifyContent: "flex-end",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
  },
  changeText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    fontVariant: ["tabular-nums"],
  },
  scrubTime: {
    fontSize: 15,
    lineHeight: 26,
    color: Colors.dark.goldLight,
    fontFamily: "Inter_600SemiBold",
  },
});
