import React from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import { tint, useSceneLight } from "@/lib/daylight";

/**
 * Keeps the words readable: a soft shade behind the headline, and the whole
 * scene dimming as the cards slide over it.
 */
export function SceneShade({
  headlineBottom,
  scrolled,
}: {
  /** From the top of the screen */
  headlineBottom: number;
  scrolled: SharedValue<number>;
}) {
  const light = useSceneLight();
  const dim = useAnimatedStyle(() => ({ opacity: scrolled.value }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[tint(light, 0.42), tint(light, 0.46), tint(light, 0.4), tint(light, 0)]}
        locations={[0, 0.7, 0.8, 1]}
        style={{ height: headlineBottom + 48 }}
      />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: tint(light, 0.62) }, dim]}
      />
    </View>
  );
}
