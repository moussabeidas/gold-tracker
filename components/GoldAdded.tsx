import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import Colors, { DISPLAY_FONT } from "@/constants/colors";
import { Glow, GoldDust } from "@/components/GoldLight";
import { RollingNumber } from "@/components/RollingNumber";
import { SpinningCoin } from "@/components/SpinningCoin";

const SHOW_MS = 2400;
const thud = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

/** The moment after someone adds gold. Closes itself; a tap closes it sooner. */
export function GoldAdded({
  title,
  value,
  detail,
  onDone,
}: {
  title: string;
  /** What it's worth now, formatted; null when the price isn't known */
  value: string | null;
  detail: string;
  onDone: () => void;
}) {
  const { width } = useWindowDimensions();
  const calm = useReducedMotion();
  const drop = useSharedValue(calm ? 1 : 0);
  // Starts at nothing so the figure rolls up once the coin has landed.
  const [landed, setLanded] = useState(calm);
  const closed = useRef(false);

  const close = () => {
    if (closed.current) return;
    closed.current = true;
    onDone();
  };

  useEffect(() => {
    if (!calm) {
      const land = () => {
        thud();
        setLanded(true);
      };
      drop.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.bounce) });
      // The first touch of the bounce, where the thud belongs
      const timer = setTimeout(land, 260);
      const end = setTimeout(close, SHOW_MS);
      return () => {
        clearTimeout(timer);
        clearTimeout(end);
      };
    }
    thud();
    const end = setTimeout(close, SHOW_MS);
    return () => clearTimeout(end);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coin = useAnimatedStyle(() => ({
    transform: [{ translateY: (drop.value - 1) * 420 }],
  }));

  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.screen}>
      <LinearGradient
        colors={["#2A1F0A", "#120E07", "#0C0A07"]}
        style={StyleSheet.absoluteFill}
      />
      <Glow size={560} opacity={0.42} style={{ top: -10, left: width / 2 - 280 }} />
      <GoldDust periodMs={7000} />
      <Pressable style={styles.body} onPress={close} accessibilityLabel="Done">
        <Animated.View style={coin}>
          <SpinningCoin size={140} periodMs={6500} startAt={-75} />
        </Animated.View>
        {landed && (
          <View style={styles.words}>
            <Animated.Text entering={FadeInDown.duration(380)} style={styles.title}>
              {title}
            </Animated.Text>
            {value && <RollingNumber text={value} size={46} maxWidth={width - 60} color={Colors.dark.goldLight} />}
            <Animated.Text entering={FadeInDown.delay(160).duration(380)} style={styles.detail}>
              {detail}
            </Animated.Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    backgroundColor: Colors.dark.background,
    overflow: "hidden",
  },
  body: {
    flex: 1,
    alignItems: "center",
    paddingTop: "48%",
  },
  words: {
    alignItems: "center",
    gap: 10,
    marginTop: 30,
    paddingHorizontal: 28,
  },
  title: {
    fontSize: 36,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    textAlign: "center",
  },
  detail: {
    fontSize: 16,
    lineHeight: 23,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
});
