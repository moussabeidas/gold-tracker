import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import Colors, { GOLD_FILL } from "@/constants/colors";
import type { GoldType } from "@/lib/goldType";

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

/** Stands in for a holding that has no photo. */
export function GoldPiece({
  type,
  weight,
  karat,
}: {
  type: GoldType;
  weight: string;
  karat?: number;
}) {
  return (
    <View style={styles.tile}>
      {type !== "bar" ? (
        <KaratCoin label={type === "jewelry" ? `${karat ?? 24}K` : "Au"} size={44} />
      ) : (
        <LinearGradient
          colors={GOLD_FILL}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.bar}
        >
          <View style={styles.barRim}>
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.stamp, { fontSize: 10.5 }]}
            >
              {weight}
            </Text>
          </View>
        </LinearGradient>
      )}
    </View>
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
  tile: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: Colors.dark.goldFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  bar: {
    width: 30,
    height: 44,
    borderRadius: 5,
    padding: 2.5,
  },
  barRim: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(94,67,12,0.45)",
    borderRadius: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
