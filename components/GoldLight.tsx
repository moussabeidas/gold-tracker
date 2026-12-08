import React, { useCallback, useEffect, useId, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

// The light on goldpricer.app, for the app: a sun's glow, gold dust drifting
// through it, and a shine that crosses polished things. All of it runs on the
// UI thread, stops when its screen isn't showing, and stays still for people
// who have Reduce Motion on.

/** A value that keeps looping 0 → 1 while the screen is showing. */
function useLoop(ms: number): SharedValue<number> {
  const calm = useReducedMotion();
  const t = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      if (calm) return;
      t.value = 0;
      t.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1);
      return () => cancelAnimation(t);
    }, [calm, ms, t])
  );
  return t;
}

/** A sun's glow, still. */
export function GlowDisc({ size, opacity = 0.34 }: { size: number; opacity?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#F3D57A" stopOpacity={opacity} />
          <Stop offset="0.45" stopColor="#E9C65C" stopOpacity={opacity * 0.32} />
          <Stop offset="1" stopColor="#E9C65C" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/** A soft, slowly breathing sun. Place it inside something positioned. */
export function Glow({
  size,
  opacity = 0.34,
  style,
}: {
  size: number;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useLoop(6000);
  const breathe = useAnimatedStyle(() => {
    const b = (1 - Math.cos(t.value * Math.PI * 2)) / 2;
    return { opacity: 0.82 + b * 0.18, transform: [{ scale: 1 + b * 0.06 }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", width: size, height: size }, style, breathe]}
    >
      <GlowDisc size={size} opacity={opacity} />
    </Animated.View>
  );
}

// Fixed but scattered: [x, where in its loop it starts, size, sideways drift]
const SPECKS = [
  [0.06, 0.1, 2.5, 10], [0.14, 0.62, 2, -8], [0.22, 0.34, 3.5, 12], [0.31, 0.85, 2, -6],
  [0.4, 0.5, 2.5, 9], [0.48, 0.03, 2, -11], [0.57, 0.72, 3, 7], [0.65, 0.27, 2, -9],
  [0.73, 0.93, 2.5, 12], [0.8, 0.44, 3.5, -7], [0.88, 0.16, 2, 8], [0.95, 0.67, 2.5, -10],
] as const;

function Speck({
  spec,
  t,
  width,
  height,
}: {
  spec: (typeof SPECKS)[number];
  t: SharedValue<number>;
  width: number;
  height: number;
}) {
  const [x, start, size, drift] = spec;
  const style = useAnimatedStyle(() => {
    const p = (t.value + start) % 1;
    return {
      opacity: Math.sin(p * Math.PI) * (0.35 + 0.4 * Math.abs(Math.sin(p * 9 + start * 20))),
      transform: [
        { translateX: x * width + Math.sin(p * Math.PI * 2) * drift },
        { translateY: height * (1 - p) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.speck, { width: size, height: size, borderRadius: size }, style]} />
  );
}

/** Gold dust rising through whatever it fills. */
export function GoldDust({ style, periodMs = 13000 }: { style?: StyleProp<ViewStyle>; periodMs?: number }) {
  const calm = useReducedMotion();
  const t = useLoop(periodMs);
  const [box, setBox] = useState({ width: 0, height: 0 });
  if (calm) return null;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.clip, style]}
      onLayout={(e) => setBox(e.nativeEvent.layout)}
    >
      {box.width > 0 &&
        SPECKS.map((s, i) => <Speck key={i} spec={s} t={t} width={box.width} height={box.height} />)}
    </View>
  );
}

/**
 * A band of light crossing its parent now and then. The parent needs
 * overflow: "hidden".
 */
export function Shine({
  everyMs = 4200,
  firstMs = 900,
  strength = 0.55,
}: {
  everyMs?: number;
  firstMs?: number;
  strength?: number;
}) {
  const calm = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);

  useEffect(() => {
    if (calm || !width) return;
    x.value = 0;
    x.value = withDelay(
      firstMs,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 950, easing: Easing.inOut(Easing.quad) }),
          withDelay(everyMs, withTiming(0, { duration: 0 }))
        ),
        -1
      )
    );
    return () => cancelAnimation(x);
  }, [calm, width, everyMs, firstMs, x]);

  const band = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * 0.6 + x.value * width * 1.8 }, { rotate: "16deg" }],
  }));

  if (calm) return null;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <Animated.View style={[styles.band, { width: Math.min(width * 0.4, 150) }, band]}>
          <LinearGradient
            colors={["rgba(255,255,255,0)", `rgba(255,252,235,${strength})`, "rgba(255,255,255,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
  speck: {
    position: "absolute",
    top: 0,
    left: 0,
    backgroundColor: "#FBE9A9",
  },
  band: {
    position: "absolute",
    top: -60,
    bottom: -60,
    left: 0,
  },
});
