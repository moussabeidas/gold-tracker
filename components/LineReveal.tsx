import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  type SharedValue,
} from "react-native-reanimated";

const HALO = 34;

export interface XY {
  x: number;
  y: number;
}

/**
 * Uncovers a chart from left to right with a glowing dot riding the tip of
 * the line, as on goldpricer.app. Two views sliding against each other do the
 * uncovering, so nothing is redrawn and scrolling stays smooth.
 */
export function LineReveal({
  progress,
  width,
  height,
  line,
  color,
  showPen = true,
  children,
}: {
  /** 0 = nothing drawn, 1 = the whole line */
  progress: SharedValue<number>;
  width: number;
  height: number;
  /** The line's points, left to right */
  line: XY[];
  color: string;
  showPen?: boolean;
  children: React.ReactNode;
}) {
  const xs = useMemo(() => line.map((p) => p.x), [line]);
  const ys = useMemo(() => line.map((p) => p.y), [line]);
  const start = xs[0] ?? 0;
  const end = xs[xs.length - 1] ?? 0;

  const tip = useDerivedValue(() => start + (end - start) * progress.value);

  const cover = useAnimatedStyle(() => {
    const shown = progress.value >= 1 ? width : Math.min(width, tip.value + 1);
    return { transform: [{ translateX: shown - width }] };
  });
  const counter = useAnimatedStyle(() => {
    const shown = progress.value >= 1 ? width : Math.min(width, tip.value + 1);
    return { transform: [{ translateX: width - shown }] };
  });

  const pen = useAnimatedStyle(() => ({
    opacity: progress.value > 0.01 ? 1 : 0,
    transform: [
      { translateX: tip.value - HALO / 2 },
      { translateY: (xs.length > 1 ? interpolate(tip.value, xs, ys) : 0) - HALO / 2 },
    ],
  }));

  const ping = useSharedValue(0);
  React.useEffect(() => {
    ping.value = withRepeat(withTiming(1, { duration: 1900, easing: Easing.out(Easing.quad) }), -1);
  }, [ping]);
  const halo = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - ping.value),
    transform: [{ scale: 0.25 + ping.value * 0.75 }],
  }));

  return (
    <View style={{ width, height }}>
      <Animated.View style={[{ width, height, overflow: "hidden" }, cover]}>
        <Animated.View style={[{ width, height }, counter]}>{children}</Animated.View>
      </Animated.View>
      {showPen && xs.length > 1 && (
        <Animated.View pointerEvents="none" style={[styles.pen, pen]}>
          <Animated.View style={[styles.halo, { backgroundColor: color }, halo]} />
          <View style={[styles.dot, { backgroundColor: color }]} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pen: {
    position: "absolute",
    top: 0,
    left: 0,
    width: HALO,
    height: HALO,
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    ...StyleSheet.absoluteFill,
    borderRadius: HALO / 2,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
    borderColor: "#FFF6D6",
  },
});
