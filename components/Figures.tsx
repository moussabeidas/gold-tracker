import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";

import { Txt } from "@/components/Txt";
import { MARGIN } from "@/lib/sceneLayout";

const GAP = 8;
const CARD_PADDING = 16;
// The widest a character of the 16 pt figures gets
const CHAR = 9.4;

/** A row of small labelled amounts in a card. Long currencies get the smaller size, so none is cut off. */
export function Figures({ items }: { items: [label: string, value: string][] }) {
  const { width } = useWindowDimensions();
  const room = width - (MARGIN + CARD_PADDING) * 2 - GAP * (items.length - 1);
  const long = items.reduce((n, [, value]) => n + value.length, 0) * CHAR > room;
  return (
    <View style={styles.row}>
      {items.map(([label, value]) => (
        <View key={label} style={styles.item}>
          <Txt size="small" dim>
            {label}
          </Txt>
          <Txt
            strong
            size={long ? "small" : "body"}
            style={styles.value}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {value}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: GAP,
  },
  item: {
    flexGrow: 1,
    flexShrink: 1,
  },
  value: {
    fontVariant: ["tabular-nums"],
  },
});
