import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import Colors from "@/constants/colors";
import { Glass } from "@/components/Glass";
import { Txt } from "@/components/Txt";
import type { TimeRange } from "@/hooks/useGoldData";

const RANGES: TimeRange[] = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y"];
const PAD = 4;

interface TimeRangeSelectorProps {
  selected: TimeRange;
  onSelect: (range: TimeRange) => void;
}

export function TimeRangeSelector({ selected, onSelect }: TimeRangeSelectorProps) {
  const [width, setWidth] = useState(0);
  const slot = Math.max(width - PAD * 2, 0) / RANGES.length;
  const index = RANGES.indexOf(selected);
  const at = useSharedValue(index);

  useEffect(() => {
    at.value = withTiming(index, { duration: 280, easing: Easing.bezier(0.23, 1, 0.32, 1) });
  }, [at, index]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * slot }] }));

  return (
    <Glass round style={styles.track} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {slot > 0 && <Animated.View style={[styles.thumb, { width: slot }, thumb]} />}
      <View style={styles.row} accessibilityRole="tablist">
        {RANGES.map((range) => {
          const on = range === selected;
          return (
            <Pressable
              key={range}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.slot, pressed && !on && styles.pressed]}
              onPress={() => {
                Haptics.selectionAsync();
                onSelect(range);
              }}
            >
              <Txt size="small" strong={on} color={on ? Colors.dark.ink : undefined}>
                {range}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 48,
  },
  row: {
    flex: 1,
    flexDirection: "row",
    padding: PAD,
  },
  slot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.6,
  },
  thumb: {
    position: "absolute",
    top: PAD,
    left: PAD,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.goldBright,
  },
});
