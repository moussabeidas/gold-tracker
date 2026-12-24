import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Alert,
  Platform,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeInDown,
  FadeOutUp,
  LinearTransition,
} from "react-native-reanimated";
import Colors, { CARD_FILL, DISPLAY_FONT, GOLD_FILL } from "@/constants/colors";
import { useGoldPrice, TROY_OUNCE_GRAMS } from "@/context/GoldPriceContext";
import { usePortfolio, GoldPurchase } from "@/context/PortfolioContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { useAuth } from "@/lib/auth";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { GoldButton } from "@/components/GoldButton";
import { Glow, GoldDust, Shine } from "@/components/GoldLight";
import { GoldPiece } from "@/components/GoldPiece";
import { RollingNumber } from "@/components/RollingNumber";
import { useCurrency } from "@/context/CurrencyContext";
import { FocusReveal } from "@/components/FocusReveal";
import { SpinningCoin } from "@/components/SpinningCoin";
import { formatYmd } from "@/lib/dates";
import { PortfolioHistoryCard } from "@/components/PortfolioHistoryCard";
import { resolveImageUri } from "@/lib/images";

function PurchaseCard({
  item,
  index,
  onDelete,
}: {
  item: GoldPurchase;
  index: number;
  onDelete: () => void;
}) {
  const { pricePerGram } = useGoldPrice();
  const currentValue = item.weightGrams * pricePerGram;
  const gain = currentValue - item.pricePaid;
  const gainPct = item.pricePaid ? (gain / item.pricePaid) * 100 : 0;
  const priced = pricePerGram > 0;
  const sign = gain >= 0 ? "+" : "−";
  const gainColor = gain >= 0 ? Colors.dark.positive : Colors.dark.negative;

  const handleDelete = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "Remove Purchase",
      "Are you sure you want to remove this from your portfolio?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: onDelete },
      ]
    );
  };

  const formattedDate = formatYmd(item.purchaseDate);
  const { fmt } = useCurrency();
  const weightOz = (item.weightGrams / TROY_OUNCE_GRAMS).toFixed(4);
  const displayImage = resolveImageUri(item.imageUri);
  const grams = item.grossGrams ?? item.weightGrams;
  const belowPure = !!item.karat && item.karat < 24;

  const handleEdit = () => {
    Haptics.selectionAsync();
    router.push({ pathname: "/add-purchase", params: { id: item.id } });
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(400).springify()}
      exiting={FadeOutUp.duration(260)}
      layout={LinearTransition.springify().damping(18)}
    >
      <Pressable onPress={handleEdit} style={styles.card}>
        <View style={styles.cardTop}>
          {displayImage ? (
            <Image source={{ uri: displayImage }} style={styles.cardImage} />
          ) : (
            <GoldPiece type={item.type} weight={`${grams}g`} karat={item.karat} />
          )}
          <View style={styles.cardInfo}>
            <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.cardMeta}>
              {belowPure
                ? `${grams}g · ${item.karat}K · ${item.weightGrams.toFixed(2)}g pure gold`
                : `${grams}g · ${weightOz} oz`}
            </Text>
            <Text style={styles.cardDate}>{formattedDate}</Text>
          </View>
          <AnimatedPressable
            scaleDown={0.85}
            onPress={handleDelete}
            hitSlop={12}
            style={styles.deleteButton}
          >
            <Feather name="trash-2" size={16} color={Colors.dark.textTertiary} />
          </AnimatedPressable>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardBottom}>
          <View style={styles.cardStat}>
            <Text style={styles.cardStatLabel}>You paid</Text>
            <Text style={styles.cardStatValue}>{fmt(item.pricePaid, { decimals: 2 })}</Text>
          </View>
          <View style={styles.cardStat}>
            <Text style={styles.cardStatLabel}>Worth now</Text>
            <Text style={styles.cardStatValue}>
              {priced ? fmt(currentValue, { decimals: 2 }) : "—"}
            </Text>
          </View>
          <View style={styles.cardStat}>
            <Text style={styles.cardStatLabel}>Gain or loss</Text>
            {priced ? (
              <Text style={[styles.cardStatValue, { color: gainColor }]}>
                {sign}{fmt(Math.abs(gain), { decimals: 2 })}
                {"\n"}
                <Text style={[styles.cardStatSmall, { color: gainColor }]}>
                  {sign}{Math.abs(gainPct).toFixed(1)}%
                </Text>
              </Text>
            ) : (
              <Text style={styles.cardStatValue}>—</Text>
            )}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function PortfolioScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const { purchases, removePurchase, totalWeightGrams, totalInvested, isLoading } =
    usePortfolio();
  const { isPro, maxItems } = useSubscription();
  const { pricePerGram } = useGoldPrice();
  const { fmt } = useCurrency();
  const { width } = useWindowDimensions();

  const atLimit = !isPro && purchases.length >= maxItems;
  const currentTotalValue = totalWeightGrams * pricePerGram;
  const totalGain = currentTotalValue - totalInvested;
  const totalGainPct = totalInvested ? (totalGain / totalInvested) * 100 : 0;
  const priced = pricePerGram > 0;
  const sign = totalGain >= 0 ? "+" : "−";
  const gainColor = !priced
    ? Colors.dark.text
    : totalGain >= 0
      ? Colors.dark.positive
      : Colors.dark.negative;
  const totalOz = (totalWeightGrams / TROY_OUNCE_GRAMS).toFixed(4);


  const handleAdd = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (atLimit) {
      router.push({ pathname: "/paywall", params: { from: "limit" } });
    } else {
      router.push({ pathname: "/add-purchase", params: { from: "portfolio" } });
    }
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Platform.OS === "web" ? insets.top + 67 : 16,
          paddingBottom:
            Platform.OS === "web"
              ? insets.bottom + 34 + 84
              : 24,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <FocusReveal offset={12} style={styles.header}>
        <Text style={styles.pageTitle}>Portfolio</Text>
        <AnimatedPressable
          scaleDown={0.88}
          style={[styles.addButton, atLimit && styles.addButtonLocked]}
          onPress={handleAdd}
          accessibilityRole="button"
          accessibilityLabel={atLimit ? "Unlock more holdings" : "Add gold"}
        >
          {atLimit ? (
            <Feather name="lock" size={18} color={Colors.dark.ink} />
          ) : (
            <>
              <LinearGradient
                colors={GOLD_FILL}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.9, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <Feather name="plus" size={22} color={Colors.dark.ink} />
            </>
          )}
        </AnimatedPressable>
      </FocusReveal>

      {/* Free tier usage indicator */}
      {!isPro && (
        <FocusReveal delay={60} style={styles.tierBanner}>
          <View style={styles.tierLeft}>
            <Text style={styles.tierLabel}>
              {purchases.length} of {maxItems} free slots used
            </Text>
            <View style={styles.tierBar}>
              <View
                style={[
                  styles.tierFill,
                  {
                    width: `${Math.min((purchases.length / maxItems) * 100, 100)}%`,
                    backgroundColor: atLimit ? Colors.dark.negative : Colors.dark.gold,
                  },
                ]}
              />
            </View>
          </View>
          <AnimatedPressable
            scaleDown={0.94}
            onPress={() => router.push("/paywall")}
            style={styles.upgradeChip}
          >
            <Text style={styles.upgradeChipText}>
              {atLimit ? "Upgrade" : "Go Pro"}
            </Text>
          </AnimatedPressable>
        </FocusReveal>
      )}

      {purchases.length > 0 && (
        <FocusReveal delay={110} style={styles.summaryCard}>
          <LinearGradient
            colors={CARD_FILL}
            locations={[0, 0.6, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Glow size={300} opacity={0.26} style={styles.summarySun} />
          <Shine strength={0.1} everyMs={6000} firstMs={1400} />
          <Text style={styles.summaryLabel}>Your gold is worth</Text>
          <RollingNumber
            text={priced ? fmt(currentTotalValue, { decimals: 2 }) : "—"}
            size={44}
            maxWidth={width - 76}
          />

          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryItemLabel}>Weight</Text>
              <Text style={styles.summaryItemValue}>
                {totalWeightGrams.toFixed(2)}g
              </Text>
              <Text style={styles.summaryItemSub}>{totalOz} oz</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryItemLabel}>You paid</Text>
              <Text style={styles.summaryItemValue} numberOfLines={1} adjustsFontSizeToFit>
                {fmt(totalInvested, { decimals: 2 })}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryItemLabel}>
                {totalGain >= 0 ? "Gain" : "Loss"}
              </Text>
              <Text
                style={[styles.summaryItemValue, { color: gainColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {priced ? sign + fmt(Math.abs(totalGain), { decimals: 2 }) : "—"}
              </Text>
              {priced && (
                <Text style={[styles.summaryItemSub, { color: gainColor }]}>
                  {sign}{Math.abs(totalGainPct).toFixed(1)}%
                </Text>
              )}
            </View>
          </View>
        </FocusReveal>
      )}

      {purchases.length > 0 && (
        <FocusReveal delay={140}>
          <PortfolioHistoryCard purchases={purchases} isPro={isPro} />
        </FocusReveal>
      )}

      {!isAuthenticated && purchases.length > 0 && (
        <FocusReveal delay={90}>
          <AnimatedPressable
            scaleDown={0.97}
            onPress={() => {
              Haptics.selectionAsync();
              router.push("/(tabs)/profile");
            }}
            style={styles.backupBanner}
          >
            <Feather name="gift" size={16} color={Colors.dark.gold} />
            <Text style={styles.backupText}>
              Invite friends and get more free slots
            </Text>
            <Feather name="chevron-right" size={16} color={Colors.dark.textSecondary} />
          </AnimatedPressable>
        </FocusReveal>
      )}

      {!isLoading && purchases.length === 0 && (
        <FocusReveal delay={80} style={styles.emptyState}>
          <GoldDust />
          <View>
            <Glow size={460} opacity={0.36} style={{ top: -166, left: -166 }} />
            <SpinningCoin size={128} periodMs={7000} />
          </View>
          <Text style={styles.emptyTitle}>What's your gold worth?</Text>
          <Text style={styles.emptySubtitle}>
            Add a ring, chain, bar or coin. All you need is its weight.
          </Text>
          <GoldButton
            label="Add your gold"
            icon="plus"
            style={styles.emptyAddButton}
            onPress={handleAdd}
          />
        </FocusReveal>
      )}

      {purchases.length > 0 && (
        <FocusReveal delay={170} style={styles.purchasesList}>
          <Text style={styles.sectionTitle}>Holdings</Text>
          {purchases.map((item, i) => (
            <PurchaseCard
              key={item.id}
              item={item}
              index={i}
              onDelete={() => removePurchase(item.id)}
            />
          ))}
        </FocusReveal>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backupBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  backupText: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
  },
  scroll: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    gap: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pageTitle: {
    fontSize: 34,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: Colors.dark.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonLocked: {
    backgroundColor: Colors.dark.textTertiary,
  },
  tierBanner: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  tierLeft: {
    flex: 1,
    gap: 6,
  },
  tierLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  tierBar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.border,
    overflow: "hidden",
  },
  tierFill: {
    height: 4,
    borderRadius: 2,
  },
  upgradeChip: {
    backgroundColor: Colors.dark.goldFaint,
    borderWidth: 1,
    borderColor: Colors.dark.gold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  upgradeChipText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
  },
  summaryCard: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#453817",
    overflow: "hidden",
    padding: 20,
    gap: 4,
  },
  summarySun: {
    top: -170,
    left: -110,
  },
  summaryLabel: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.goldLight,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.dark.goldLine,
    paddingTop: 14,
    marginTop: 12,
  },
  summaryItem: {
    flex: 1,
    gap: 2,
  },
  summaryItemLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  summaryItemValue: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  summaryItemSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 40,
    backgroundColor: Colors.dark.goldLine,
    marginHorizontal: 12,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 31,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    textAlign: "center",
    marginTop: 20,
  },
  emptySubtitle: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
    lineHeight: 23,
    paddingHorizontal: 20,
  },
  emptyAddButton: {
    alignSelf: "stretch",
    marginHorizontal: 24,
    marginTop: 12,
  },
  purchasesList: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 24,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
  },
  card: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 16,
    overflow: "hidden",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  cardImage: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  cardName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.text,
  },
  cardMeta: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  cardDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textTertiary,
  },
  deleteButton: {
    padding: 6,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.dark.border,
    marginHorizontal: 14,
  },
  cardBottom: {
    flexDirection: "row",
    padding: 14,
  },
  cardStat: {
    flex: 1,
    gap: 2,
  },
  cardStatLabel: {
    fontSize: 12.5,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  cardStatValue: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
    lineHeight: 20,
  },
  cardStatSmall: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
});
