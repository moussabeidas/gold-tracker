import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { Glass } from "@/components/Glass";
import { Txt } from "@/components/Txt";
import { MARGIN } from "@/lib/sceneLayout";
import type { Mark, Ridge } from "@/lib/ridge";

/** Glides to its next place in step with the sand (see engine.ts). */
function useGlide(x: number, y: number, jump = false) {
  const calm = useReducedMotion();
  const left = useSharedValue(x);
  const top = useSharedValue(y);
  useEffect(() => {
    const go = { duration: 700, easing: Easing.bezier(0.77, 0, 0.175, 1) };
    left.value = calm || jump ? x : withTiming(x, go);
    top.value = calm || jump ? y : withTiming(y, go);
  }, [x, y, jump, calm, left, top]);
  return useAnimatedStyle(() => ({
    transform: [{ translateX: left.value }, { translateY: top.value }],
  }));
}

function Tag({ text, mark, above, width }: { text: string; mark: Mark; above: boolean; width: number }) {
  const [w, setW] = useState(0);
  const x = Math.min(Math.max(mark.x - w / 2, MARGIN), width - MARGIN - w);
  const place = useGlide(x, above ? mark.y - 40 : mark.y + 16, w === 0);
  return (
    <Animated.View
      style={[styles.mark, place, w === 0 && styles.hidden]}
      onLayout={(e) => setW(Math.ceil(e.nativeEvent.layout.width))}
    >
      <Glass round style={styles.tag}>
        <Txt size="small">{text}</Txt>
      </Glass>
    </Animated.View>
  );
}

function Dot({ mark, jump }: { mark: Pick<Mark, "x" | "y">; jump: boolean }) {
  const place = useGlide(mark.x - 8, mark.y - 8, jump);
  return (
    <Animated.View style={[styles.mark, place]}>
      <View style={styles.dot} />
    </Animated.View>
  );
}

/** The highest, the lowest and the latest price, marked on the crest. */
export function DuneMarks({
  ridge,
  width,
  finger,
  bottom,
  money,
}: {
  ridge: Ridge;
  width: number;
  /** Where a finger is reading the chart, if one is */
  finger: { x: number; y: number } | null;
  /** How far down the reading line reaches */
  bottom: number;
  money: (usd: number) => string;
}) {
  const { high, low, now } = ridge;
  if (!high || !low || !now) return null;
  const hairTop = ridge.ys.reduce((a, b) => Math.min(a, b)) - 56;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {finger ? (
        <LinearGradient
          colors={["rgba(255,244,214,0)", "rgba(255,244,214,0.8)", "rgba(255,244,214,0)"]}
          locations={[0, 0.25, 1]}
          style={[styles.hair, { left: finger.x - 0.5, top: hairTop, height: bottom - hairTop }]}
        />
      ) : (
        <>
          <Tag text={`High ${money(high.price)}`} mark={high} above width={width} />
          <Tag text={`Low ${money(low.price)}`} mark={low} above={false} width={width} />
        </>
      )}
      <Dot mark={finger ?? now} jump={!!finger} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  hidden: {
    opacity: 0,
  },
  tag: {
    paddingHorizontal: 12,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#FFF6DA",
    boxShadow: "0 0 0 4px rgba(255, 214, 120, 0.34), 0 0 24px 6px rgba(255, 196, 92, 0.6)",
  },
  hair: {
    position: "absolute",
    width: 1,
  },
});
