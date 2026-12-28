import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import Colors, { DISPLAY_FONT } from "@/constants/colors";
import { RollingNumber } from "@/components/RollingNumber";
import { Txt } from "@/components/Txt";
import { useCurrency } from "@/context/CurrencyContext";
import { MARGIN } from "@/lib/sceneLayout";

const BIG = 72;
const SMALL = 28;
// Optima: every digit is 0.556 of its size wide, commas and points 0.278.
const widthOf = (text: string) =>
  [...text].reduce((w, ch) => w + (/[.,\s]/.test(ch) ? 0.28 : /\d/.test(ch) ? 0.56 : 0.68), 0);
// Lifts the small figures so they line up with the top of the big ones.
const LIFT = 0.235;

/** The one big number: whole units large, the currency and the cents small. */
function BigMoney({ usd, instant }: { usd: number; instant: boolean }) {
  const { width } = useWindowDimensions();
  const { fmt } = useCurrency();
  const text = usd > 0 ? fmt(usd, { decimals: 2 }) : "—";
  const [, unit = "", whole = text, cents = ""] = text.match(/^([^\d]*)([\d,]+)(\.\d+)?$/) ?? [];

  const full = widthOf(whole) * BIG + widthOf(unit + cents) * SMALL + 8;
  const k = Math.min((width - MARGIN * 2) / full, 1);
  const big = BIG * k;
  const small = Math.max(SMALL * k, 14);
  const lift = { marginTop: (big - small) * LIFT };
  const type = { color: Colors.dark.dim, font: DISPLAY_FONT, instant };

  return (
    <View style={styles.number} accessible accessibilityRole="text" accessibilityLabel={text}>
      {unit ? (
        <View style={[lift, styles.unit]}>
          <RollingNumber text={unit.trim()} size={small} {...type} />
        </View>
      ) : null}
      <RollingNumber text={whole} size={big} {...type} color={Colors.dark.text} />
      {cents ? (
        <View style={lift}>
          <RollingNumber text={cents} size={small} {...type} />
        </View>
      ) : null}
    </View>
  );
}

/** The top of a scene: what it is, how much, and how it moved. Steps aside as the page scrolls. */
export function Headline({
  label,
  usd,
  change,
  changePct,
  since,
  instant = false,
  scrolled,
}: {
  label: string;
  /** 0 while it isn't known */
  usd: number;
  change: number | null;
  changePct: number | null;
  /** What the change is measured over, e.g. "today" */
  since: string;
  /** Jump to the number instead of rolling, while a finger is on the chart */
  instant?: boolean;
  /** 0 at the top of the page, 1 once the cards cover the scene */
  scrolled: SharedValue<number>;
}) {
  const { fmt, currency } = useCurrency();
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(1 - scrolled.value * 1.6, 0) }));
  const up = (change ?? 0) >= 0;
  const pct = Math.abs(changePct ?? 0);
  // Cents say little on a large change, and the line has to fit
  const moved = Math.abs(change ?? 0);
  const amount = fmt(moved, { decimals: moved * currency.rate >= 1000 ? 0 : 2 });

  return (
    <Animated.View style={[styles.box, fade]}>
      <Txt dim>{label}</Txt>
      <BigMoney usd={usd} instant={instant} />
      <View style={styles.change}>
        {change !== null && changePct !== null && (
          <>
            <View style={up ? styles.up : styles.down} />
            <Txt
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.changeText}
              accessibilityLabel={`${up ? "Up" : "Down"} ${amount}, ${pct.toFixed(2)}% ${since}`}
            >
              {amount} ({pct.toFixed(pct >= 100 ? 0 : 2)}%) {since}
            </Txt>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const arrow = {
  width: 0,
  height: 0,
  borderLeftWidth: 5,
  borderRightWidth: 5,
  borderLeftColor: "transparent",
  borderRightColor: "transparent",
} as const;

const styles = StyleSheet.create({
  box: {
    marginTop: 16,
  },
  number: {
    flexDirection: "row",
    height: 72,
    marginTop: -7,
    marginBottom: 7,
    marginLeft: -2,
  },
  unit: {
    marginRight: 4,
  },
  change: {
    minHeight: 24,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  changeText: {
    flexShrink: 1,
    fontVariant: ["tabular-nums"],
  },
  up: {
    ...arrow,
    borderBottomWidth: 8,
    borderBottomColor: Colors.dark.up,
  },
  down: {
    ...arrow,
    borderTopWidth: 8,
    borderTopColor: Colors.dark.down,
  },
});
