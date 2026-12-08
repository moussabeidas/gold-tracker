import React from "react";
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";

import Colors, { GOLD_FILL } from "@/constants/colors";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { Shine } from "@/components/GoldLight";

/** The main button: minted gold, with a shine that crosses it now and then. */
export function GoldButton({
  label,
  icon,
  onPress,
  busy = false,
  style,
}: {
  label: string;
  icon?: keyof typeof Feather.glyphMap;
  onPress: () => void;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <AnimatedPressable
      scaleDown={0.97}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.button, busy && styles.busy, style]}
    >
      <LinearGradient
        colors={GOLD_FILL}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Shine />
      {busy ? (
        <ActivityIndicator color={Colors.dark.ink} />
      ) : (
        <View style={styles.row}>
          {icon && <Feather name={icon} size={17} color={Colors.dark.ink} />}
          <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 54,
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  busy: {
    opacity: 0.7,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  label: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.ink,
  },
});
