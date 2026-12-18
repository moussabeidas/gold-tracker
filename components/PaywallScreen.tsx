import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Linking,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";

import Colors, { DISPLAY_FONT, GOLD_FILL } from "@/constants/colors";
import { useSubscription, type PlanId } from "@/context/SubscriptionContext";
import { useModalTop } from "@/hooks/useModalTop";
import { track } from "@/lib/analytics";
import { acqProps, notePaywallFrom } from "@/lib/acquisition";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { GoldButton } from "@/components/GoldButton";
import { Glow, GoldDust } from "@/components/GoldLight";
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
  { icon: "target" as const, text: "Alerts at the price you choose" },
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
    subtitle: "Pick a price. We'll send you an alert when gold reaches it.",
  },
  history: {
    title: "How has your gold done?",
    subtitle: "What it's worth against what you paid.",
  },
  widget: {
    title: "Your portfolio, at a glance",
    subtitle: "Your gold's value right on your Home Screen.",
  },
  onboarding: {
    title: "Get the most from your gold",
    subtitle: "Price targets, your gold's value over time and a portfolio widget.",
  },
  first_gold: {
    title: "How has your gold done since you bought it?",
    subtitle: "Pro shows what it's worth against what you paid, every day since.",
  },
};
const DEFAULT_HEADLINE = {
  title: "Gold Pricer Pro",
  subtitle: "Everything for keeping an eye on your gold.",
};

export function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const topPad = useModalTop(16);
  const { width } = useWindowDimensions();
  const { subscribe, restore, pricing, storeReady, isPro, refreshProducts } =
    useSubscription();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const source = typeof from === "string" ? from : "direct";
  const headline = HEADLINES[source] ?? DEFAULT_HEADLINE;
  const trialDays = pricing.annualTrialDays;
  const [selected, setSelected] = useState<PaidPlan>("tracker_annual");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    notePaywallFrom(source);
    track("paywall_view", { from: source, ...acqProps() });
    // Products may have failed to load at launch — retry as the paywall
    // opens so prices and purchasing are ready by the time the user taps.
    if (!storeReady) refreshProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    /** On the buy button */
    action: string;
    /** Right under it */
    terms: string;
  }[] = [
    {
      id: "tracker_annual",
      label: "Annual",
      price: pricing.annual,
      period: "per year",
      note: trialDays
        ? `${trialDays} days free first`
        : pricing.annualPerMonth
          ? `Just ${pricing.annualPerMonth} a month`
          : "Billed once a year",
      badge: pricing.annualSavingsPct ? `SAVE ${pricing.annualSavingsPct}%` : "BEST VALUE",
      action: trialDays
        ? `Start ${trialDays}-day free trial`
        : `Get Pro for ${pricing.annual} a year`,
      terms: trialDays
        ? `Free for ${trialDays} days, then ${pricing.annual} a year. Cancel anytime.`
        : "Renews each year until you cancel.",
    },
    {
      id: "tracker_monthly",
      label: "Monthly",
      price: pricing.monthly,
      period: "per month",
      note: "Cancel anytime",
      action: `Get Pro for ${pricing.monthly} a month`,
      terms: "Renews each month until you cancel.",
    },
    {
      id: "lifetime",
      label: "Lifetime",
      price: pricing.lifetime,
      period: "one-time",
      note: "Pay once, own it forever",
      action: `Get Pro for ${pricing.lifetime}`,
      terms: "One payment. No renewals.",
    },
  ];
  const plan = plans.find((p) => p.id === selected) ?? plans[0];

  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={styles.sky}>
        <Glow size={520} opacity={0.4} style={{ top: -190, left: width / 2 - 260 }} />
        <GoldDust />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: topPad + 6 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
          <SpinningCoin size={92} periodMs={8000} />
          <Text style={styles.title}>{headline.title}</Text>
          <Text style={styles.subtitle}>{headline.subtitle}</Text>
        </Animated.View>

        <View style={styles.features}>
          {FEATURES.map((f, i) => (
            <Animated.View
              key={f.text}
              entering={FadeInDown.delay(80 + i * 50).duration(350)}
              style={styles.featureRow}
            >
              <View style={styles.featureIcon}>
                <Feather name={f.icon} size={15} color={Colors.dark.gold} />
              </View>
              <Text style={styles.featureText}>{f.text}</Text>
            </Animated.View>
          ))}
        </View>

        <View style={styles.plans}>
          {plans.map((p, i) => {
            const isSelected = selected === p.id;
            return (
              <Animated.View key={p.id} entering={FadeInDown.delay(280 + i * 50).duration(350)}>
                <AnimatedPressable
                  scaleDown={0.98}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setSelected(p.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  style={[styles.planCard, isSelected && styles.planCardSelected]}
                >
                  <View style={[styles.radio, isSelected && styles.radioSelected]}>
                    {isSelected && <Feather name="check" size={13} color={Colors.dark.ink} />}
                  </View>
                  <View style={styles.planLeft}>
                    <Text style={styles.planLabel}>{p.label}</Text>
                    <Text style={styles.planNote}>{p.note}</Text>
                  </View>
                  <View style={styles.planRight}>
                    <Text style={styles.planPrice}>{p.price}</Text>
                    <Text style={styles.planPeriod}>{p.period}</Text>
                  </View>
                </AnimatedPressable>
                {p.badge && (
                  <View pointerEvents="none" style={styles.badge}>
                    <LinearGradient
                      colors={GOLD_FILL}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.badgeText}>{p.badge}</Text>
                  </View>
                )}
              </Animated.View>
            );
          })}
        </View>

        <Text style={styles.finePrint}>
          {storeReady && selected === "tracker_annual" && trialDays
            ? `Free for ${trialDays} days, then ${pricing.annual} per year. Cancel anytime in Settings → Apple ID → Subscriptions at least 24 hours before the trial ends and you won't be charged. `
            : ""}
          {storeReady
            ? "Payment is charged to your Apple ID through the App Store. Monthly and Annual renew automatically until canceled in Settings → Apple ID → Subscriptions at least 24h before the period ends. Lifetime is a one-time purchase."
            : "Store connection unavailable — purchases can't be completed right now."}
        </Text>
      </ScrollView>

      {/* Always on screen: the way to buy, what it costs, and the small print. */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.footerInner}>
          <GoldButton label={plan.action} onPress={handleContinue} busy={busy} />
          <Text style={styles.terms}>{plan.terms}</Text>
          <View style={styles.legalLinks}>
            <Text style={styles.legalLink} onPress={handleRestore} suppressHighlighting>
              Restore purchases
            </Text>
            <Text
              style={styles.legalLink}
              onPress={() => Linking.openURL(TERMS_URL)}
              suppressHighlighting
            >
              Terms of Use
            </Text>
            <Text
              style={styles.legalLink}
              onPress={() => Linking.openURL(PRIVACY_URL)}
              suppressHighlighting
            >
              Privacy Policy
            </Text>
          </View>
        </View>
      </View>

      <AnimatedPressable
        scaleDown={0.85}
        onPress={() => router.back()}
        style={[styles.closeButton, { top: topPad }]}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Close"
      >
        <Feather name="x" size={20} color={Colors.dark.textSecondary} />
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  sky: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 380,
    overflow: "hidden",
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingBottom: 24,
    gap: 20,
  },
  closeButton: {
    position: "absolute",
    right: 18,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(46,39,24,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    textAlign: "center",
    marginTop: 8,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  features: {
    gap: 10,
    paddingHorizontal: 4,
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
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
  },
  plans: {
    gap: 10,
    marginTop: 6,
  },
  planCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 15,
    gap: 13,
    borderWidth: 1.5,
    borderColor: Colors.dark.border,
  },
  planCardSelected: {
    backgroundColor: "#2A210D",
    borderColor: Colors.dark.gold,
  },
  planLeft: {
    flex: 1,
    gap: 2,
  },
  planLabel: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  planNote: {
    fontSize: 13.5,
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
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
  },
  // Sits on the card's top edge, clear of the price
  badge: {
    position: "absolute",
    top: -9,
    left: 52,
    borderRadius: 8,
    overflow: "hidden",
    paddingHorizontal: 9,
    paddingVertical: 2.5,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.ink,
    letterSpacing: 0.6,
  },
  radio: {
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.dark.textTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: {
    backgroundColor: Colors.dark.gold,
    borderColor: Colors.dark.gold,
  },
  finePrint: {
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
  footer: {
    backgroundColor: Colors.dark.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.dark.border,
    paddingTop: 14,
    paddingHorizontal: 22,
  },
  footerInner: {
    width: "100%",
    maxWidth: 516,
    alignSelf: "center",
  },
  terms: {
    fontSize: 13.5,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
    textAlign: "center",
    marginTop: 9,
  },
  legalLinks: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    columnGap: 18,
    marginTop: 4,
  },
  legalLink: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
    textDecorationLine: "underline",
    paddingVertical: 8,
  },
});
