import { useEffect, useRef } from "react";
import { useNavigation } from "expo-router";
import type Animated from "react-native-reanimated";
import { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";

/**
 * How far the cards have slid over the scene: 0 at the top, 1 from 120 pt on.
 * Also brings the page back to the top when its tab is tapped again. The tab
 * bar can't do that by itself here, because the scene lies beneath the page.
 */
export function useSceneScroll() {
  const ref = useRef<Animated.ScrollView>(null);
  const scrolled = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrolled.value = Math.min(Math.max(e.contentOffset.y / 120, 0), 1);
  });

  const navigation = useNavigation();
  useEffect(
    () =>
      navigation.addListener("tabPress" as never, () => {
        if (navigation.isFocused()) ref.current?.scrollTo({ y: 0, animated: true });
      }),
    [navigation]
  );

  return { ref, scrolled, onScroll };
}
