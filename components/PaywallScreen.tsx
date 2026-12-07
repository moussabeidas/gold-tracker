import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolateColor,
} from "react-native-reanimated";

import Colors from "@/constants/colors";
import { useSubscription, type PlanId } from "@/context/SubscriptionContext";
import { track } from "@/lib/analytics";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { SpinningCoin } from "@/components/SpinningCoin";

type PaidPlan = Exclude<PlanId, "free">;

// App Review guideline 3.1.2(c): the purchase screen must carry functional
// links to both documents.
const TERMS_URL =
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const PRIVACY_URL = "https://moussabeidas.github.io/gold-tracker/privacy.html";

// Only features that are actually gated — App Review rejects paywalls that
// sell what free users already have.
const FEATURES = [
  { icon: "layers" as const, text: "Unlimited holdings (free: 2)" },
  { icon: "target" as const, text: "Alerts at the exact price you choose" },
  { icon: "trending-up" as const, text: "Your gold's value over time" },
  { icon: "grid" as const, text: "Portfolio widget on your Home Screen" },
];

const HEADLINES: Record<string, { title: string; subtitle: string }> = {
  limit: {
    title: "Track all your gold",
    subtitle: "You've used your free slots. Pro tracks every bar, coin and piece.",
  },
  targets: {
    title: "Get alerted at your price",
    subtitle: "Pick a price — we'll tell you the moment gold gets there.",
  },
  history: {
    title: "See what your gold has earned",
    subtitle: "Your portfolio's value vs. what you paid, since day one.",
  },
  widget: {
    title: "Your portfolio, at a glance",
    subtitle: "Your gold's live value right on your Home Screen.",
  },
  onboarding: {
    title: "Get the most from your gold",
    subtitle: "Price targets, your gold's growth over time and a portfolio widget.",
  },
  first_gold: {
    title: "Your gold is tracked 🎉",
    subtitle: "Pro adds price-target alerts, history and your portfolio widget.",
  },
};
const DEFAULT_HEADLINE = {
  title: "Gold Pricer Pro",
  subtitle: "Everything you need to keep an eye on your gold.",
};

export function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const { subscribe, restore, pricing, storeReady, isPro, refreshProducts } =
    useSubscription();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const source = typeof from === "string" ? from : "direct";
  const headline = HEADLINES[source] ?? DEFAULT_HEADLINE;
  const trialDays = pricing.annualTrialDays;
  const [selected, setSelected] = useState<PaidPlan>("tracker_annual");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    track("paywall_view", { from: source });
    // Products may have failed to load at launch — retry as the paywall
    // opens so prices and purchasing are ready by the time the user taps.
    if (!storeReady) refreshProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The preferred plan breathes: a gold glow cycles on its border
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.quad) })
      ),
      -1
    );
  }, [glow]);

  const preferredGlowStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      glow.value,
      [0, 1],
      ["rgba(255,215,0,0.45)", "rgba(255,215,0,1)"]
    ),
    shadowOpacity: 0.25 + glow.value * 0.45,
    transform: [{ scale: 1 + glow.value * 0.012 }],
  }));

  // Close automatically once the store grants Pro
  useEffect(() => {
    if (isPro) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    }
  }, [isPro]);

  const handleContinue = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(true);
    try {
      await subscribe(selected);
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    Haptics.selectionAsync();
    const ok = await restore();
    Alert.alert(
      ok ? "Purchases restored" : "Nothing to restore",
      ok
        ? "Welcome back to Pro."
        : "No previous Gold Pricer Pro purchase was found for this Apple ID."
    );
  };

  const plans: {
    id: PaidPlan;
    label: string;
    price: string;
    period: string;
    note: string;
    badge?: string;
    preferred: boolean;
  }[] = [
    {
      id: "tracker_annual",
      label: "Annual",
      price: pricing.annual,
      period: "per year",
      note: trialDays
        ? `${trialDays} days free, then ${pricing.annual}/year`
        : pricing.annualPerMonth
          ? `Just ${pricing.annualPerMonth} / month`
          : "Billed once a year",
      badge: pricing.annualSavingsPct
        ? `BEST VALUE · SAVE ${pricing.annualSavingsPct}%`
        : "BEST VALUE",
      preferred: true,
    },
    {
      id: "tracker_monthly",
      label: "Monthly",
      price: pricing.monthly,
      period: "per month",
      note: "Cancel anytime",
      preferred: false,
    },
    {
      id: "lifetime",
      label: "Lifetime",
      price: pricing.lifetime,
      period: "one-time",
      note: "Pay once, own it forever",
      preferred: false,
    },
  ];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AnimatedPressable
        scaleDown={0.85}
        onPress={() => router.back()}
        style={styles.closeButton}
        hitSlop={12}
      >
        <Feather name="x" size={20} color={Colors.dark.textSecondary} />
      </AnimatedPressable>

      <Animated.View
        entering={FadeInDown.duration(450).springify()}
        style={styles.hero}
      >
        <SpinningCoin size={104} periodMs={8000} />
        <Text style={styles.title}>{headline.title}</Text>
        <Text style={styles.subtitle}>{headline.subtitle}</Text>
      </Animated.View>

      <View style={styles.features}>
        {FEATURES.map((f, i) => (
          <Animated.View
            key={f.text}
            entering={FadeInDown.delay(120 + i * 70).duration(400).springify()}
            style={styles.featureRow}
          >
            <View style={styles.featureIcon}>
              <Feather name={f.icon} size={15} color={Colors.dark.gold} />
            </View>
            <Text style={styles.featureText}>{f.text}</Text>
            <Feather name="check" size={16} color={Colors.dark.positive} />
          </Animated.View>
        ))}
      </View>

      <View style={styles.plans}>
        {plans.map((plan, i) => {
          const isSelected = selected === plan.id;
          const card = (
            <AnimatedPressable
              key={plan.id}
              scaleDown={0.97}
              onPress={() => {
                Haptics.selectionAsync();
                setSelected(plan.id);
              }}
              style={[
                styles.planCard,
                isSelected && styles.planCardSelected,
              ]}
            >
              <View style={styles.planLeft}>
                <View style={styles.planLabelRow}>
                  <Text style={styles.planLabel}>{plan.label}</Text>
                  {plan.badge && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{plan.badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.planNote}>{plan.note}</Text>
              </View>
              <View style={styles.planRight}>
                <Text style={styles.planPrice}>{plan.price}</Text>
                <Text style={styles.planPeriod}>{plan.period}</Text>
              </View>
              <View
                style={[styles.radio, isSelected && styles.radioSelected]}
              >
                {isSelected && (
                  <Feather name="check" size={12} color="#000" />
                )}
              </View>
            </AnimatedPressable>
          );

          return plan.preferred ? (
            <Animated.View
              key={plan.id}
              entering={FadeInDown.delay(420).duration(420).springify()}
            >
              <Animated.View style={[styles.preferredFrame, preferredGlowStyle]}>
                {card}
              </Animated.View>
            </Animated.View>
          ) : (
            <Animated.View
              key={plan.id}
              entering={FadeInDown.delay(480 + i * 60).duration(420).springify()}
            >
              {card}
            </Animated.View>
          );
        })}
      </View>

      <Animated.View entering={FadeInDown.delay(600).duration(420).springify()}>
        <AnimatedPressable
          scaleDown={0.97}
          onPress={handleContinue}
          disabled={busy}
          style={[styles.cta, busy && { opacity: 0.7 }]}
        >
          {busy ? (
            <ActivityIndicator color={Colors.dark.background} />
          ) : (
            <Text style={styles.ctaText}>
              {selected === "tracker_annual" && trialDays
                ? `Start ${trialDays}-day free trial`
                : `Continue — ${
                    selected === "lifetime"
                      ? pricing.lifetime
                      : selected === "tracker_annual"
                        ? `${pricing.annual}/yr`
                        : `${pricing.monthly}/mo`
                  }`}
            </Text>
          )}
        </AnimatedPressable>

        <AnimatedPressable
          scaleDown={0.97}
          onPress={handleRestore}
          style={styles.restore}
        >
          <Text style={styles.restoreText}>Restore Purchases</Text>
        </AnimatedPressable>

        <Text style={styles.finePrint}>
          {storeReady && selected === "tracker_annual" && trialDays
            ? `Free for ${trialDays} days, then ${pricing.annual} per year. Cancel anytime in Settings → Apple ID → Subscriptions at least 24 hours before the trial ends and you won't be charged. `
            : ""}
          {storeReady
            ? "Payment is charged to your Apple ID through the App Store. Monthly and Annual renew automatically until canceled in Settings → Apple ID → Subscriptions at least 24h before the period ends. Lifetime is a one-time purchase."
            : "Store connection unavailable — purchases can't be completed right now."}
        </Text>

        <View style={styles.legalLinks}>
          <Text
            style={styles.legalLink}
            onPress={() => Linking.openURL(TERMS_URL)}
            suppressHighlighting
          >
            Terms of Use (EULA)
          </Text>
          <Text style={styles.legalDot}>·</Text>
          <Text
            style={styles.legalLink}
            onPress={() => Linking.openURL(PRIVACY_URL)}
            suppressHighlighting
          >
            Privacy Policy
          </Text>
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    gap: 22,
  },
  closeButton: {
    alignSelf: "flex-end",
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.dark.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 30,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
    letterSpacing: -0.5,
    marginTop: 6,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  features: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.07)",
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: Colors.dark.goldFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
  },
  plans: {
    gap: 12,
  },
  preferredFrame: {
    borderWidth: 2,
    borderRadius: 18,
    borderColor: Colors.dark.gold,
    shadowColor: Colors.dark.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 14,
    elevation: 8,
  },
  planCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  planCardSelected: {
    backgroundColor: "#22200f",
  },
  planLeft: {
    flex: 1,
    gap: 3,
  },
  planLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  planLabel: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  badge: {
    backgroundColor: Colors.dark.gold,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10.5,
    fontFamily: "Inter_700Bold",
    color: "#000",
    letterSpacing: 0.6,
  },
  planNote: {
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  planRight: {
    alignItems: "flex-end",
    gap: 1,
  },
  planPrice: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  planPeriod: {
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.dark.textTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: {
    backgroundColor: Colors.dark.gold,
    borderColor: Colors.dark.gold,
  },
  cta: {
    backgroundColor: Colors.dark.gold,
    borderRadius: 15,
    paddingVertical: 17,
    alignItems: "center",
  },
  ctaText: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.background,
  },
  restore: {
    alignItems: "center",
    paddingVertical: 14,
  },
  restoreText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.gold,
  },
  finePrint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
    lineHeight: 17,
  },
  legalLinks: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingBottom: 6,
  },
  legalLink: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.gold,
    textDecorationLine: "underline",
    paddingVertical: 6,
  },
  legalDot: {
    color: Colors.dark.textSecondary,
    fontSize: 13,
  },
});
