import React from "react";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";

import { tint, useSceneLight } from "@/lib/daylight";

/**
 * Frosted glass over the scene: blurs what's behind it, takes on the colour
 * of the light, and catches a thin bright line along its edge. Two shapes
 * only: corners of 24, or fully round.
 */
export function Glass({
  round = false,
  style,
  children,
  ...rest
}: ViewProps & { round?: boolean; style?: StyleProp<ViewStyle> }) {
  const light = useSceneLight();
  const shape = round ? styles.round : styles.card;
  return (
    <View style={[shape, styles.clip, style]} {...rest}>
      <BlurView intensity={58} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tint(light, 0.3) }]} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape, styles.edge]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
  },
  round: {
    borderRadius: 999,
  },
  clip: {
    overflow: "hidden",
  },
  edge: {
    borderWidth: 1,
    borderColor: "rgba(255, 238, 200, 0.16)",
    borderTopColor: "rgba(255, 246, 222, 0.3)",
  },
});
