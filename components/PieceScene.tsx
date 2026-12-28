import React from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";

import { useSceneLight, type Daylight } from "@/lib/daylight";
import type { GoldType } from "@/lib/goldType";
import type { useSceneLayout } from "@/lib/sceneLayout";

// One picture for every mix of pieces, in every light. The place in the list
// is the sum of what's in it: bar 1, coin 2, ring 4. Rendered with the same
// sun and sand as the live dune (components/dune).
const SCENES: Record<Daylight, number[]> = {
  dawn: [
    require("@/assets/images/scene/dawn-0.webp"),
    require("@/assets/images/scene/dawn-1.webp"),
    require("@/assets/images/scene/dawn-2.webp"),
    require("@/assets/images/scene/dawn-3.webp"),
    require("@/assets/images/scene/dawn-4.webp"),
    require("@/assets/images/scene/dawn-5.webp"),
    require("@/assets/images/scene/dawn-6.webp"),
    require("@/assets/images/scene/dawn-7.webp"),
  ],
  day: [
    require("@/assets/images/scene/day-0.webp"),
    require("@/assets/images/scene/day-1.webp"),
    require("@/assets/images/scene/day-2.webp"),
    require("@/assets/images/scene/day-3.webp"),
    require("@/assets/images/scene/day-4.webp"),
    require("@/assets/images/scene/day-5.webp"),
    require("@/assets/images/scene/day-6.webp"),
    require("@/assets/images/scene/day-7.webp"),
  ],
  dusk: [
    require("@/assets/images/scene/dusk-0.webp"),
    require("@/assets/images/scene/dusk-1.webp"),
    require("@/assets/images/scene/dusk-2.webp"),
    require("@/assets/images/scene/dusk-3.webp"),
    require("@/assets/images/scene/dusk-4.webp"),
    require("@/assets/images/scene/dusk-5.webp"),
    require("@/assets/images/scene/dusk-6.webp"),
    require("@/assets/images/scene/dusk-7.webp"),
  ],
  night: [
    require("@/assets/images/scene/night-0.webp"),
    require("@/assets/images/scene/night-1.webp"),
    require("@/assets/images/scene/night-2.webp"),
    require("@/assets/images/scene/night-3.webp"),
    require("@/assets/images/scene/night-4.webp"),
    require("@/assets/images/scene/night-5.webp"),
    require("@/assets/images/scene/night-6.webp"),
    require("@/assets/images/scene/night-7.webp"),
  ],
};
const PART: Record<GoldType, number> = { bar: 1, coin: 2, jewelry: 4 };

// The pictures, in points at scale 1, and the line in them the pieces stand on
const WIDTH = 900;
const HEIGHT = 940;
const GROUND = 530;
const SUN = { x: 506, y: 328 };

export const PIECE_IMAGE: Record<GoldType, number> = {
  bar: require("@/assets/images/scene/bar.png"),
  coin: require("@/assets/images/scene/coin.png"),
  jewelry: require("@/assets/images/scene/jewelry.png"),
};

/** The kinds of gold someone owns, standing in the desert. */
export function PieceScene({
  types,
  layout,
  sunHeight,
}: {
  types: GoldType[];
  layout: ReturnType<typeof useSceneLayout>;
  /** With nothing to show yet: puts the sun in the middle, this far down */
  sunHeight?: number;
}) {
  const light = useSceneLight();
  const { width, scale, ground } = layout;
  const mix = [...new Set(types)].reduce((sum, type) => sum + PART[type], 0);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Image
        source={SCENES[light][mix]}
        transition={500}
        contentFit="fill"
        style={{
          position: "absolute",
          width: WIDTH * scale,
          height: HEIGHT * scale,
          left: width / 2 - (sunHeight ? SUN.x : WIDTH / 2) * scale,
          top: sunHeight ? sunHeight - SUN.y * scale : ground - GROUND * scale,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
});
