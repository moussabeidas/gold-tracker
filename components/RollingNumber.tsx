import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import Colors from "@/constants/colors";

const DIGITS = "0123456789".split("");

/** Rough width of a figure set in Inter Bold, in multiples of its size. */
function widthOf(text: string): number {
  return [...text].reduce(
    (w, ch) => w + (/\d/.test(ch) ? 0.64 : /[.,\s]/.test(ch) ? 0.3 : 0.7),
    0
  );
}

function Column({
  digit,
  height,
  duration,
  style,
}: {
  digit: number;
  height: number;
  duration: number;
  style: object;
}) {
  const calm = useReducedMotion();
  const at = useSharedValue(calm ? digit : 0);

  useEffect(() => {
    at.value =
      calm || !duration
        ? digit
        : withTiming(digit, { duration, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  }, [digit, duration, calm, at]);

  const strip = useAnimatedStyle(() => ({
    transform: [{ translateY: -at.value * height }],
  }));

  return (
    <View style={{ height, overflow: "hidden" }}>
      {/* Sets the column's width; the strip is drawn over it. */}
      <Text allowFontScaling={false} style={[style, styles.hidden]}>
        0
      </Text>
      <Animated.View style={[styles.strip, strip]}>
        {DIGITS.map((d) => (
          <Text key={d} allowFontScaling={false} style={[style, { height }]}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/**
 * A figure whose digits roll to their new values, like the price on
 * goldpricer.app. Pass the finished text; anything that isn't a digit stays
 * put. Shrinks to fit `maxWidth`.
 */
export function RollingNumber({
  text,
  size,
  maxWidth,
  color = Colors.dark.text,
  font = "Inter_700Bold",
  instant = false,
}: {
  text: string;
  size: number;
  maxWidth?: number;
  color?: string;
  /** Its digits must all be equally wide, as Inter's and Optima's are */
  font?: string;
  /** Jump instead of rolling, e.g. while a finger is dragging the value */
  instant?: boolean;
}) {
  const fitted = maxWidth ? Math.min(size, maxWidth / widthOf(text)) : size;
  const fontSize = Math.floor(fitted * 2) / 2;
  const height = Math.round(fontSize * 1.2);
  const style = { ...figure, fontFamily: font, fontSize, lineHeight: height, color };

  // Digits each get a column; everything between them stays in one piece, so
  // a symbol such as "AED" is never pulled apart.
  const parts = text.match(/\d|[^\d]+/g) ?? [];

  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={text}>
      {parts.map((part, i) => {
        // Keyed from the right, so a longer number doesn't shuffle the rest.
        const key = parts.length - i;
        return /\d/.test(part) ? (
          <Column
            key={`d${key}`}
            digit={Number(part)}
            height={height}
            duration={instant ? 0 : 700 + 45 * i}
            style={style}
          />
        ) : (
          <Text key={`t${key}`} allowFontScaling={false} style={style}>
            {part}
          </Text>
        );
      })}
    </View>
  );
}

const figure = {
  fontVariant: ["tabular-nums" as const],
  letterSpacing: -0.5,
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
  },
  hidden: {
    opacity: 0,
  },
  strip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
