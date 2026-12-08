import { useState } from "react";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigationState } from "expo-router/react-navigation";

/**
 * Space to leave at the top of a pop-up screen. On iPhone these slide up as
 * sheets that already start below the status bar, so adding its height again
 * left a large empty gap. A pop-up opened with nothing behind it fills the
 * whole screen and does need that space.
 *
 * (navigation.canGoBack() can't answer this: it's still out of date while a
 * pop-up is first drawn.)
 */
export function useModalTop(extra = 14): number {
  const insets = useSafeAreaInsets();
  const hasScreenBehind = useNavigationState((s) => s.index > 0);
  // Decided once, so nothing jumps while the pop-up slides away.
  const [isSheet] = useState(hasScreenBehind);
  if (Platform.OS === "web") return 20;
  return Platform.OS === "ios" && isSheet ? extra : insets.top + extra;
}
