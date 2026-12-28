import React from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";

import Colors, { GOLD_FILL } from "@/constants/colors";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { Glass } from "@/components/Glass";

type Icon = keyof typeof Feather.glyphMap;

/** The minted-gold circle with an icon. Also drawn inside cards that are buttons themselves. */
export function GoldDisc({ icon }: { icon: Icon }) {
  return (
    <LinearGradient
      colors={GOLD_FILL}
      start={{ x: 0.15, y: 0 }}
      end={{ x: 0.85, y: 1 }}
      style={styles.disc}
    >
      <Feather name={icon} size={22} color={Colors.dark.ink} />
    </LinearGradient>
  );
}

/** 48 pt round button, in glass or in gold. */
export function RoundButton({
  icon,
  label,
  gold = false,
  onPress,
}: {
  icon: Icon;
  label: string;
  gold?: boolean;
  onPress: () => void;
}) {
  return (
    <AnimatedPressable
      scaleDown={0.94}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {gold ? (
        <GoldDisc icon={icon} />
      ) : (
        <Glass round>
          <View style={styles.disc}>
            <Feather name={icon} size={20} color={Colors.dark.text} />
          </View>
        </Glass>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  disc: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});
