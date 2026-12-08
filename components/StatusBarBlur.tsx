import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Platform, StyleSheet } from "react-native";

/** Keeps the clock readable when content scrolls beneath it. */
export function StatusBarBlur() {
  const insets = useSafeAreaInsets();

  // Nothing to cover on web (no native status bar)
  if (Platform.OS === "web" || insets.top === 0) return null;

  return (
    <LinearGradient
      pointerEvents="none"
      colors={["rgba(12,10,7,0.72)", "rgba(12,10,7,0.5)", "rgba(12,10,7,0)"]}
      locations={[0, 0.55, 1]}
      style={[styles.bar, { height: insets.top + 22 }]}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
});
