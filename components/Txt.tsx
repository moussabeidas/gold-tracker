import React from "react";
import { StyleSheet, Text, type TextProps } from "react-native";

import Colors, { DISPLAY_FONT } from "@/constants/colors";

/**
 * The text sizes of the Gold and Portfolio screens. With the 72 pt number at
 * the top (components/Headline.tsx) these are the only four: 72, 28, 16, 14.
 */
export function Txt({
  size = "body",
  strong = false,
  dim = false,
  color,
  style,
  ...rest
}: TextProps & {
  size?: "title" | "body" | "small";
  strong?: boolean;
  dim?: boolean;
  color?: string;
}) {
  return (
    <Text
      // Room for larger text settings without breaking the cards
      maxFontSizeMultiplier={1.35}
      style={[
        styles.text,
        styles[size],
        strong && styles.strong,
        dim && styles.dim,
        !!color && { color },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  text: {
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: DISPLAY_FONT,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
  },
  small: {
    fontSize: 14,
    lineHeight: 24,
  },
  strong: {
    fontFamily: "Inter_600SemiBold",
  },
  dim: {
    color: Colors.dark.dim,
  },
});
