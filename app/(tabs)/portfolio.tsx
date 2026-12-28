import React from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import Colors from "@/constants/colors";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { Figures } from "@/components/Figures";
import { FocusReveal } from "@/components/FocusReveal";
import { Glass } from "@/components/Glass";
import { GoldButton } from "@/components/GoldButton";
import { Headline } from "@/components/Headline";
import { PIECE_IMAGE, PieceScene } from "@/components/PieceScene";
import { PortfolioHistoryCard } from "@/components/PortfolioHistoryCard";
import { RoundButton } from "@/components/RoundButton";
import { SceneShade } from "@/components/SceneShade";
import { SpinningCoin } from "@/components/SpinningCoin";
import { Txt } from "@/components/Txt";
import { useCurrency } from "@/context/CurrencyContext";
import { useGoldPrice } from "@/context/GoldPriceContext";
import { usePortfolio, type GoldPurchase } from "@/context/PortfolioContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { useSceneScroll } from "@/hooks/useSceneScroll";
import { useAuth } from "@/lib/auth";
import { DaylightContext, tint, useDaylight } from "@/lib/daylight";
import { resolveImageUri } from "@/lib/images";
import { MARGIN, useSceneLayout } from "@/lib/sceneLayout";

const COIN = 128;

const onScale = (p: GoldPurchase) => p.grossGrams ?? p.weightGrams;
const grams = (g: number) => `${g.toLocaleString("en-US", { maximumFractionDigits: 2 })} g`;

/** What was paid, and how far today's worth goes past it or falls short. */
function PaidCard({ paid, worth, weight }: { paid: number; worth: number; weight: number }) {
  const { fmt } = useCurrency();
  const gain = worth - paid;
  const up = gain >= 0;
  return (
    <Glass style={styles.card}>
      {worth > 0 && paid > 0 && (
        <View style={styles.bar}>
          <View style={[styles.barPaid, { flex: Math.min(paid, worth) }]} />
          <View style={[up ? styles.barGain : styles.barLoss, { flex: Math.abs(gain) }]} />
        </View>
      )}
      <Figures
        items={[
          ["You paid", fmt(paid, { decimals: 0 })],
          [up ? "Gain" : "Loss", worth > 0 ? fmt(Math.abs(gain), { decimals: 0 }) : "—"],
          ["Weight", grams(weight)],
        ]}
      />
    </Glass>
  );
}

function Holding({ item, first }: { item: GoldPurchase; first: boolean }) {
  const { pricePerGram } = useGoldPrice();
  const { fmt } = useCurrency();
  const { removePurchase } = usePortfolio();
  const worth = item.weightGrams * pricePerGram;
  const gain = worth - item.pricePaid;
  const up = gain >= 0;
  const photo = resolveImageUri(item.imageUri);

  const remove = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(`Remove ${item.name}?`, "It will be taken out of your portfolio.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removePurchase(item.id) },
    ]);
  };

  return (
    <Animated.View entering={FadeIn} exiting={FadeOut.duration(200)} layout={LinearTransition}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          router.push({ pathname: "/add-purchase", params: { id: item.id } });
        }}
        onLongPress={remove}
        accessibilityRole="button"
        accessibilityHint="Opens it to edit"
        accessibilityActions={[{ name: "delete", label: "Remove" }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === "delete" && remove()}
        style={({ pressed }) => [styles.holding, !first && styles.line, pressed && styles.pressed]}
      >
        <Image
          source={photo ? { uri: photo } : PIECE_IMAGE[item.type]}
          contentFit="cover"
          style={styles.photo}
        />
        <View style={styles.grow}>
          <Txt strong numberOfLines={1}>
            {item.name}
          </Txt>
          <Txt size="small" dim numberOfLines={1}>
            {item.karat ?? 24}K, {grams(onScale(item))}
          </Txt>
        </View>
        <View style={styles.worth}>
          <Txt strong style={styles.figure}>
            {worth > 0 ? fmt(worth, { decimals: 0 }) : "—"}
          </Txt>
          {worth > 0 && item.pricePaid > 0 && (
            <Txt size="small" style={styles.figure} color={up ? Colors.dark.up : Colors.dark.down}>
              {up ? "+" : "−"}
              {fmt(Math.abs(gain), { decimals: 0 })}
            </Txt>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function PortfolioScreen() {
  const layout = useSceneLayout();
  const light = useDaylight();
  const { ref: page, scrolled, onScroll } = useSceneScroll();
  const { isAuthenticated } = useAuth();
  const { purchases, totalWeightGrams, totalInvested, isLoading } = usePortfolio();
  const { isPro, maxItems } = useSubscription();
  const { pricePerGram } = useGoldPrice();

  const atLimit = !isPro && purchases.length >= maxItems;
  const worth = totalWeightGrams * pricePerGram;
  const known = worth > 0 && totalInvested > 0;
  const empty = purchases.length === 0;
  // Before the first piece, a coin stands in front of the sun.
  const coinAt = Math.round(layout.height * 0.34);

  const add = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (atLimit) {
      router.push({ pathname: "/paywall", params: { from: "limit" } });
    } else {
      router.push({ pathname: "/add-purchase", params: { from: "portfolio" } });
    }
  };

  return (
    <DaylightContext.Provider value={light}>
      <View style={styles.screen}>
        {!isLoading && (
          <PieceScene
            types={purchases.map((p) => p.type)}
            layout={layout}
            sunHeight={empty ? coinAt : undefined}
          />
        )}
        {!isLoading && empty && (
          <LinearGradient
            colors={[tint(light, 0), tint(light, 0.56), tint(light, 0.56), tint(light, 0)]}
            locations={[0, 0.3, 0.75, 1]}
            style={[styles.emptyShade, { top: coinAt + 24 }]}
          />
        )}
        {!empty && <SceneShade headlineBottom={layout.top + 192} scrolled={scrolled} />}

        <Animated.ScrollView
          ref={page}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{
            paddingTop: layout.top,
            paddingBottom: layout.bottom,
            paddingHorizontal: MARGIN,
          }}
          showsVerticalScrollIndicator={false}
        >
          {!isLoading && empty && (
            <FocusReveal style={[styles.empty, { marginTop: coinAt - COIN / 2 - layout.top }]}>
              <SpinningCoin size={COIN} periodMs={7000} />
              <Txt size="title" style={styles.emptyTitle}>
                What's your gold worth?
              </Txt>
              <Txt style={styles.centered}>
                Add a ring, chain, bar or coin.{"\n"}All you need is its weight.
              </Txt>
              <GoldButton label="Add your gold" icon="plus" style={styles.emptyAdd} onPress={add} />
            </FocusReveal>
          )}

          {!empty && (
            <>
              <View style={styles.topRow}>
                <Glass round style={styles.pill}>
                  <Txt size="small">
                    {purchases.length} {purchases.length === 1 ? "piece" : "pieces"}
                  </Txt>
                </Glass>
                <RoundButton
                  gold
                  icon={atLimit ? "lock" : "plus"}
                  label={atLimit ? "Unlock more holdings" : "Add gold"}
                  onPress={add}
                />
              </View>

              <Headline
                label="Your gold is worth"
                usd={worth}
                change={known ? worth - totalInvested : null}
                changePct={known ? (worth / totalInvested - 1) * 100 : null}
                since="in total"
                scrolled={scrolled}
              />

              <View style={{ height: layout.sceneHeight }} />

              <View style={styles.cards}>
                <PaidCard
                  paid={totalInvested}
                  worth={worth}
                  weight={purchases.reduce((sum, p) => sum + onScale(p), 0)}
                />

                <PortfolioHistoryCard purchases={purchases} isPro={isPro} />

                <Glass>
                  {purchases.map((item, i) => (
                    <Holding key={item.id} item={item} first={i === 0} />
                  ))}
                </Glass>

                {!isPro && (
                  <AnimatedPressable
                    scaleDown={0.97}
                    accessibilityRole="button"
                    onPress={() => router.push("/paywall")}
                  >
                    <Glass style={[styles.card, styles.between]}>
                      <Txt size="small">
                        {purchases.length} of {maxItems} free slots used
                      </Txt>
                      <Txt size="small" strong color={Colors.dark.goldBright}>
                        {atLimit ? "Upgrade" : "Go Pro"}
                      </Txt>
                    </Glass>
                  </AnimatedPressable>
                )}

                {!isAuthenticated && (
                  <AnimatedPressable
                    scaleDown={0.97}
                    accessibilityRole="button"
                    onPress={() => {
                      Haptics.selectionAsync();
                      router.push("/(tabs)/profile");
                    }}
                  >
                    <Glass style={[styles.card, styles.between]}>
                      <Txt size="small">Invite friends, get more free slots</Txt>
                      <Txt size="small" strong color={Colors.dark.goldBright}>
                        Invite
                      </Txt>
                    </Glass>
                  </AnimatedPressable>
                )}
              </View>
            </>
          )}
        </Animated.ScrollView>
      </View>
    </DaylightContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  topRow: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pill: {
    height: 32,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  cards: {
    gap: 16,
  },
  card: {
    padding: 16,
    gap: 16,
  },
  between: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  grow: {
    flex: 1,
  },
  figure: {
    fontVariant: ["tabular-nums"],
  },
  bar: {
    height: 8,
    flexDirection: "row",
    gap: 4,
  },
  barPaid: {
    borderRadius: 4,
    backgroundColor: "rgba(250, 244, 228, 0.46)",
  },
  barGain: {
    borderRadius: 4,
    backgroundColor: Colors.dark.goldBright,
  },
  barLoss: {
    borderRadius: 4,
    backgroundColor: Colors.dark.down,
  },
  holding: {
    minHeight: 80,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255, 238, 200, 0.16)",
  },
  pressed: {
    opacity: 0.6,
  },
  photo: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  worth: {
    alignItems: "flex-end",
  },
  emptyShade: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 300,
  },
  empty: {
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    marginTop: 24,
    textAlign: "center",
  },
  centered: {
    textAlign: "center",
  },
  emptyAdd: {
    alignSelf: "stretch",
    marginTop: 16,
  },
});
