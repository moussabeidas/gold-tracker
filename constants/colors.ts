import { Platform } from "react-native";

// The same gold and warm black as goldpricer.app.
const gold = "#E9C65C";
const goldLight = "#FBE9A9";
const goldDim = "#B98A25";
const goldFaint = "rgba(233, 198, 92, 0.13)";

const Colors = {
  dark: {
    background: "#0C0A07",
    surface: "#110E09",
    surfaceElevated: "#18140D",
    border: "#2E2718",
    text: "#FAF4E4",
    textSecondary: "#B9AD92",
    textTertiary: "#978C73",
    gold,
    goldLight,
    goldDim,
    goldFaint,
    goldLine: "rgba(233, 198, 92, 0.28)",
    ink: "#1D1403",
    positive: "#30D158",
    positiveBackground: "rgba(48, 209, 88, 0.12)",
    negative: "#FF5A4F",
    negativeBackground: "rgba(255, 90, 79, 0.12)",
    tint: gold,
    // On the Gold and Portfolio scenes, where text sits on sky, sand and glass
    dim: "rgba(250, 244, 228, 0.78)",
    goldBright: "#F1CD6B",
    up: "#63E58A",
    down: "#FF8B7E",
    tabIconDefault: "rgba(250,244,228,0.4)",
    tabIconSelected: gold,
  },
};

/** Minted-gold fill, for buttons and gold pieces. */
export const GOLD_FILL = ["#FFF0AD", "#EFC657", "#C08E22"] as const;

/** Headline face: a close match for the website's, and already on every iPhone. */
export const DISPLAY_FONT = Platform.select({
  ios: "Optima-Regular",
  web: "Optima, Inter_600SemiBold",
  default: "Inter_600SemiBold",
});

export default Colors;
