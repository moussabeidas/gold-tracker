import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import Colors, { GOLD_FILL } from "@/constants/colors";

/** A little minted coin stamped with its karat. */
export function KaratCoin({ label, size = 42 }: { label: string; size?: number }) {
  return (
    <LinearGradient
      colors={GOLD_FILL}
      start={{ x: 0.15, y: 0 }}
      end={{ x: 0.85, y: 1 }}
      style={[styles.coin, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <View
        style={[styles.rim, { width: size - 6, height: size - 6, borderRadius: size / 2 }]}
      >
        <Text allowFontScaling={false} style={[styles.stamp, { fontSize: size * 0.3 }]}>
          {label}
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  coin: {
    alignItems: "center",
    justifyContent: "center",
  },
  rim: {
    borderWidth: 1,
    borderColor: "rgba(94,67,12,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  stamp: {
    fontFamily: "Inter_700Bold",
    color: Colors.dark.ink,
    letterSpacing: -0.3,
  },
});
