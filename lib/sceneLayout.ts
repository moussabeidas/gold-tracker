import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Space left and right of everything on a scene. */
export const MARGIN = 24;
/** Top row, label, number and change line. */
const HEADLINE_H = 192;

/**
 * Where things stand on the Gold and Portfolio screens. The scene stays put
 * while the cards scroll over it, so both are placed from the same numbers.
 */
export function useSceneLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Short phones (iPhone SE) get a lower hill, so the first card still shows.
  const short = height < 760;
  const top = insets.top + (short ? 6 : 2);
  const chart = top + HEADLINE_H;
  // Pieces keep their size on a wide screen (iPhone Duo, open); there's more
  // desert around them instead.
  const scale = Math.max(short ? 0.82 : Math.min(width / 402, 1.1), width / 900);
  const sceneHeight = short ? 20 + 258 * scale : 68 + 220 * scale;

  return {
    width,
    height,
    /** Where the content starts, below the clock */
    top,
    /** The part of the page that the price line shows through */
    chartHeight: short ? 200 : 248,
    ridge: {
      width,
      left: MARGIN,
      right: width - MARGIN,
      top: chart + (short ? 58 : 80),
      bottom: chart + (short ? 128 : 176),
    },
    /** The sand line */
    base: chart + (short ? 270 : 318),
    /** The part of the page that the gold pieces show through */
    sceneHeight,
    /** How large the gold pieces are drawn, and the line they stand on */
    scale,
    ground: chart + sceneHeight - 16,
    /** Clears the tab bar */
    bottom: insets.bottom + 104,
  };
}
