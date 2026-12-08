import React, { useEffect } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import Colors, { DISPLAY_FONT } from "@/constants/colors";
import { Coin3D } from "@/components/Coin3D";
import { GlowDisc } from "@/components/GoldLight";

const COIN = 190;
const GLOW = 620;

interface Props {
  onFinish: () => void;
}

/** Gold sunrise: the coin comes up over the dunes, as on goldpricer.app. */
export function SplashAnimation({ onFinish }: Props) {
  const { width, height } = useWindowDimensions();
  const duneH = height * 0.36;

  const rise = useSharedValue(0);
  const turn = useSharedValue(360);
  const words = useSharedValue(0);
  const leave = useSharedValue(0);

  useEffect(() => {
    // A short wait, or the start is lost while the app behind it loads
    const ease = Easing.out(Easing.cubic);
    rise.value = withDelay(150, withTiming(1, { duration: 1400, easing: ease }));
    turn.value = withDelay(
      150,
      withTiming(0, { duration: 1600, easing: ease }, (finished) => {
        if (finished) runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
      })
    );
    words.value = withDelay(
      850,
      withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) })
    );
    leave.value = withDelay(
      2150,
      withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) })
    );
    const done = setTimeout(onFinish, 2560);
    return () => clearTimeout(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coin = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(rise.value, [0, 1], [height * 0.46, 0]) },
      { scale: interpolate(rise.value, [0, 1], [0.8, 1]) },
    ],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: rise.value,
    transform: [
      { translateY: interpolate(rise.value, [0, 1], [height * 0.34, 0]) },
      { scale: interpolate(rise.value, [0, 1], [0.5, 1]) },
    ],
  }));
  const text = useAnimatedStyle(() => ({
    opacity: words.value,
    transform: [{ translateY: (1 - words.value) * 18 }],
  }));
  const screen = useAnimatedStyle(() => ({
    opacity: 1 - leave.value,
    transform: [{ scale: 1 + leave.value * 0.05 }],
  }));

  return (
    <Animated.View style={[styles.container, screen]}>
      <LinearGradient
        colors={["#0C0A07", "#150F06", "#2A1D08"]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.stage}>
        <Animated.View style={[styles.glow, glow]}>
          <GlowDisc size={GLOW} opacity={0.5} />
        </Animated.View>
        <Animated.View style={coin}>
          <Coin3D size={COIN} rotation={turn} />
        </Animated.View>
        <Animated.View style={[styles.words, text]}>
          <Text style={styles.name}>Gold Pricer</Text>
        </Animated.View>
      </View>

      <Svg width={width} height={duneH} style={styles.dunes}>
        <Defs>
          <SvgGradient id="farDune" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#A87A26" />
            <Stop offset="0.38" stopColor="#4A330C" />
            <Stop offset="1" stopColor="#150F06" />
          </SvgGradient>
          <SvgGradient id="nearDune" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#503911" />
            <Stop offset="0.5" stopColor="#1A1206" />
            <Stop offset="1" stopColor="#0C0A07" />
          </SvgGradient>
        </Defs>
        <Path
          d={`M 0 ${duneH * 0.3} C ${width * 0.25} ${duneH * 0.02} ${width * 0.45} ${duneH * 0.12} ${width * 0.62} ${duneH * 0.28} S ${width * 0.9} ${duneH * 0.3} ${width} ${duneH * 0.14} V ${duneH} H 0 Z`}
          fill="url(#farDune)"
        />
        <Path
          d={`M 0 ${duneH * 0.62} C ${width * 0.2} ${duneH * 0.6} ${width * 0.4} ${duneH * 0.34} ${width * 0.66} ${duneH * 0.42} S ${width * 0.92} ${duneH * 0.6} ${width} ${duneH * 0.52} V ${duneH} H 0 Z`}
          fill="url(#nearDune)"
        />
        <Path
          d={`M 0 ${duneH * 0.62} C ${width * 0.2} ${duneH * 0.6} ${width * 0.4} ${duneH * 0.34} ${width * 0.66} ${duneH * 0.42} S ${width * 0.92} ${duneH * 0.6} ${width} ${duneH * 0.52}`}
          fill="none"
          stroke={Colors.dark.gold}
          strokeOpacity={0.4}
          strokeWidth={1}
        />
      </Svg>

      <Animated.View style={[styles.footer, text]}>
        <Text style={styles.footerText}>From the City of Gold to the world 🇦🇪</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.dark.background,
    zIndex: 999,
    overflow: "hidden",
  },
  stage: {
    ...StyleSheet.absoluteFill,
    bottom: "26%",
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    width: GLOW,
    height: GLOW,
    alignSelf: "center",
  },
  words: {
    marginTop: 28,
  },
  name: {
    fontSize: 44,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
  },
  dunes: {
    position: "absolute",
    bottom: 0,
    left: 0,
  },
  footer: {
    position: "absolute",
    bottom: 56,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  footerText: {
    fontSize: 14,
    fontWeight: "500",
    color: Colors.dark.textSecondary,
  },
});
