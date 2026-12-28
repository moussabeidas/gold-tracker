import React from "react";
import { View, StyleSheet, Image } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { Feather } from "@expo/vector-icons";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { Txt } from "@/components/Txt";

export interface NewsArticle {
  id: string;
  headline: string;
  source: string;
  timestamp: string;
  url?: string;
  thumbnailUrl?: string;
  /** Feather icon for the placeholder when there's no thumbnail image. */
}

interface NewsItemProps {
  article: NewsArticle;
  isLast?: boolean;
}

export function NewsItem({ article, isLast }: NewsItemProps) {
  const handlePress = () => {
    if (!article.url) return;
    Haptics.selectionAsync();
    WebBrowser.openBrowserAsync(article.url).catch(() => {});
  };

  return (
    <AnimatedPressable
      scaleDown={0.98}
      style={[styles.container, !isLast && styles.bordered]}
      onPress={handlePress}
      disabled={!article.url}
    >
      <View style={styles.content}>
        <Txt size="small" dim numberOfLines={1}>
          {article.source}, {article.timestamp}
        </Txt>
        <Txt strong numberOfLines={3}>
          {article.headline}
        </Txt>
      </View>

      {article.thumbnailUrl ? (
        <Image
          source={{ uri: article.thumbnailUrl }}
          style={styles.thumbnail}
        />
      ) : (
        <View style={[styles.thumbnail, styles.thumbnailPlaceholder]}>
          <Feather
            name="file-text"
            size={22}
            color={Colors.dark.goldBright}
          />
        </View>
      )}
      {article.url ? (
        <Feather
          name="chevron-right"
          size={16}
          color={Colors.dark.dim}
        />
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 16,
  },
  bordered: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255, 238, 200, 0.16)",
  },
  content: {
    flex: 1,
  },
  thumbnail: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: Colors.dark.surface,
  },
  thumbnailPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.dark.goldFaint,
  },
});
