import React, { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";

import { Coin3D } from "@/components/Coin3D";

interface SpinningCoinProps {
  size?: number;
  /** Milliseconds per full turn */
  periodMs?: number;
  /** Where the turn begins, in degrees; 0 is face-on */
  startAt?: number;
}

const DEGREES_PER_POINT = 1.2;
const MAX_SPEED = 2.4; // degrees per millisecond
const tick = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

/**
 * The app's coin, turning slowly in 3D (see Coin3D). Drag it to turn it, or
 * flick or tap it to send it spinning; it settles back to its own pace, as on
 * goldpricer.app.
 */
export function SpinningCoin({ size = 96, periodMs = 7000, startAt = 0 }: SpinningCoinProps) {
  const idle = useReducedMotion() ? 0 : 360 / periodMs;
  const rotation = useSharedValue(startAt);
  const speed = useSharedValue(idle);
  const held = useSharedValue(false);

  const frame = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (held.value) return;
    const dt = Math.min(timeSincePreviousFrame ?? 16, 48);
    speed.value = idle + (speed.value - idle) * Math.exp(-dt / 1100);
    rotation.value = (rotation.value + speed.value * dt) % 360;
  }, false);

  useFocusEffect(
    useCallback(() => {
      frame.setActive(true);
      return () => frame.setActive(false);
    }, [frame])
  );

  // Sideways only, so a scroll that starts on the coin still scrolls.
  const drag = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-14, 14])
    .onStart(() => {
      held.value = true;
      runOnJS(tick)();
    })
    .onChange((e) => {
      rotation.value -= e.changeX * DEGREES_PER_POINT;
    })
    .onEnd((e) => {
      const v = (-e.velocityX * DEGREES_PER_POINT) / 1000;
      speed.value = Math.min(Math.max(v, -MAX_SPEED), MAX_SPEED);
    })
    .onFinalize(() => {
      held.value = false;
    });

  const tap = Gesture.Tap().onEnd(() => {
    speed.value = 1.5;
    runOnJS(tick)();
  });

  return (
    <GestureDetector gesture={Gesture.Race(drag, tap)}>
      <Animated.View accessible={false}>
        <Coin3D size={size} rotation={rotation} />
      </Animated.View>
    </GestureDetector>
  );
}
