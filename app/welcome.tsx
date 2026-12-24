import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Alert, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";

import Colors, { DISPLAY_FONT } from "@/constants/colors";
import { AnimatedPressable } from "@/components/AnimatedPressable";
import { GoldButton } from "@/components/GoldButton";
import { Glow, GoldDust } from "@/components/GoldLight";
import { SpinningCoin } from "@/components/SpinningCoin";
import { useGoldPrice, TROY_OUNCE_GRAMS } from "@/context/GoldPriceContext";
import { useCurrency } from "@/context/CurrencyContext";
import { useSubscription } from "@/context/SubscriptionContext";
import {
  loadAlertPrefs,
  saveAlertPrefs,
  requestAlertPermission,
} from "@/lib/alerts";
import { track } from "@/lib/analytics";
import { ACQ_SOURCES, loadAcqSource, saveAcqSource, type AcqSource } from "@/lib/acquisition";
import { markOnboardingComplete } from "@/lib/onboarding";
import { shouldOfferPro, shouldOpenAddGold, type OnboardingExit as Exit } from "@/lib/onboardingDecision";
import { ONBOARDING_COPY, deviceLang } from "@/lib/onboardingCopy";
import {
  DemoScan,
  DemoAlerts,
  DemoWidget,
  DemoSpark,
} from "@/components/OnboardingDemos";

type Mode = "intro" | "tour";
const PAGE_COUNT = 6;
const LAST = PAGE_COUNT - 1;
// Index of the portfolio / photo-scan page in `pages` below.
const SCAN_PAGE = 2;
// Most new users skip after a page or two, so the intro shows the portfolio
// page second, with adding gold as its main button. The tour keeps its order.
const PAGE_ORDER: Record<Mode, number[]> = {
  intro: [0, SCAN_PAGE, 1, 3, 4, 5],
  tour: [0, 1, 2, 3, 4, 5],
};
const PURITIES: [string, number][] = [
  ["24K", 24],
  ["22K", 22],
  ["18K", 18],
];

function Point({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.pointRow}>
      <View style={styles.pointIcon}>
        <Feather name={icon as any} size={15} color={Colors.dark.gold} />
      </View>
      <Text style={styles.pointText}>{text}</Text>
    </View>
  );
}

/**
 * Six short pages covering every feature, in two modes:
 * - "intro" for new installs: puts the portfolio page second with "Add my
 *   first gold" as its main button, offers alert setup, ends with the Pro offer.
 * - "tour" for people updating, and for replays from Profile: informational
 *   only — no setup prompts, and no Pro offer unless they tap for it.
 * Finishing or skipping either marks both done (lib/onboarding).
 */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ mode?: string; replay?: string }>();
  const mode: Mode = params.mode === "intro" ? "intro" : "tour";
  const replay = params.replay === "1";
  const t = useMemo(() => ONBOARDING_COPY[deviceLang()], []);
  const { anchorPrice } = useGoldPrice();
  const { fmt } = useCurrency();
  const { isPro } = useSubscription();
  const [step, setStep] = useState(0);
  const [alertsOn, setAlertsOn] = useState(false);
  const [heard, setHeard] = useState<AcqSource | null>(null);

  useEffect(() => {
    track("onboarding_start", { mode, replay });
    if (mode === "intro") loadAcqSource().then(setHeard).catch(() => {});
    loadAlertPrefs()
      .then((p) => setAlertsOn(p.bigMoves || p.dailyBrief || p.enabled))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goTo = (next: number) => {
    Haptics.selectionAsync();
    track("onboarding_step", { step: next, page: PAGE_ORDER[mode][next], mode });
    setStep(next);
  };

  const finish = async (action: Exit) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    track("onboarding_done", { action, mode, step, alerts_enabled: alertsOn });
    await markOnboardingComplete();
    router.back();
    const next = (fn: () => void) => setTimeout(fn, 400);
    if (shouldOpenAddGold(mode, action)) {
      // The Pro offer follows their first saved gold (see add-purchase).
      next(() =>
        router.push({
          pathname: "/add-purchase",
          params: {
            from:
              action === "skip"
                ? "onboarding_skip"
                : PAGE_ORDER[mode][step] === SCAN_PAGE
                  ? "onboarding_scan"
                  : "onboarding_end",
          },
        })
      );
    } else if (action === "alert_settings") {
      next(() => router.push("/alerts-settings"));
    } else if (shouldOfferPro(mode, action, isPro)) {
      next(() => router.push({ pathname: "/paywall", params: { from: "onboarding" } }));
    }
  };

  const answerHeard = (source: AcqSource) => {
    if (source === heard) return;
    Haptics.selectionAsync();
    setHeard(source);
    saveAcqSource(source);
  };

  const enableAlerts = async () => {
    Haptics.selectionAsync();
    const ok = await requestAlertPermission();
    if (!ok) {
      Alert.alert(
        "Notifications Off",
        "Enable notifications for Gold Pricer in Settings to get price alerts."
      );
      return;
    }
    const prefs = await loadAlertPrefs();
    await saveAlertPrefs({ ...prefs, bigMoves: true, dailyBrief: true });
    setAlertsOn(true);
    track("onboarding_alerts_enabled");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const livePrice = anchorPrice > 0 ? fmt(anchorPrice) : null;
  const compactPrice = anchorPrice > 0 ? fmt(Math.round(anchorPrice)) : null;
  const perGram = anchorPrice > 0 ? anchorPrice / TROY_OUNCE_GRAMS : 0;

  const pages = [
    // 1 — live price, charts, news
    <>
      <SpinningCoin size={112} periodMs={6000} />
      <Text style={styles.eyebrow}>{mode === "intro" ? t.welcomeEyebrow : t.tourEyebrow}</Text>
      <Text style={styles.title}>{mode === "intro" ? t.welcomeTitle : t.tourTitle}</Text>
      {livePrice ? (
        <View style={styles.priceChip}>
          <View style={styles.liveDot} />
          <Text style={styles.priceChipText}>{t.perOzNow(livePrice)}</Text>
        </View>
      ) : null}
      <DemoSpark />
      <Text style={styles.body}>{mode === "intro" ? t.welcomeBody : t.tourBody}</Text>
      {mode === "intro" && (
        <View style={styles.hear}>
          <Text style={styles.hearQuestion}>{heard ? t.hearThanks : t.hearQuestion}</Text>
          <View style={styles.hearChips}>
            {ACQ_SOURCES.map((source) => (
              <AnimatedPressable
                key={source}
                scaleDown={0.95}
                style={[styles.hearChip, heard === source && styles.hearChipOn]}
                onPress={() => answerHeard(source)}
                accessibilityRole="button"
                accessibilityState={{ selected: heard === source }}
              >
                <Text style={[styles.hearChipText, heard === source && styles.hearChipTextOn]}>
                  {t.hearChips[source]}
                </Text>
              </AnimatedPressable>
            ))}
          </View>
        </View>
      )}
    </>,
    // 2 — purities, metals, currencies
    <>
      <Text style={styles.title}>{t.marketsTitle}</Text>
      <View style={styles.purityList}>
        {PURITIES.map(([karat, n], i) => (
          <View
            key={karat}
            style={[styles.purityRow, i < PURITIES.length - 1 && styles.purityRowBorder]}
          >
            <Text style={styles.karat}>{karat}</Text>
            <Text style={styles.purityLabel}>{t.perGram}</Text>
            <Text style={styles.purityPrice}>
              {perGram > 0 ? fmt((perGram * n) / 24) : "—"}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.body}>{t.marketsBody}</Text>
    </>,
    // 3 — portfolio, photo scan, purchase-day price
    <>
      <Text style={styles.title}>{t.scanTitle}</Text>
      <DemoScan copy={t.demo} />
      <Text style={styles.body}>{t.scanBody}</Text>
    </>,
    // 4 — alerts and the morning brief
    <>
      <Text style={styles.title}>{t.alertsTitle}</Text>
      <DemoAlerts priceText={compactPrice} copy={t.demo} />
      <Text style={styles.body}>{t.alertsBody}</Text>
      {alertsOn ? (
        <View style={styles.enabledChip}>
          <Feather name="check-circle" size={16} color={Colors.dark.positive} />
          <Text style={styles.enabledText}>{t.alertsOn}</Text>
        </View>
      ) : mode === "intro" ? (
        <AnimatedPressable scaleDown={0.97} style={styles.secondaryCta} onPress={enableAlerts}>
          <Feather name="bell" size={15} color={Colors.dark.gold} />
          <Text style={styles.secondaryCtaText}>{t.turnOnAlerts}</Text>
        </AnimatedPressable>
      ) : (
        <AnimatedPressable
          scaleDown={0.97}
          style={styles.secondaryCta}
          onPress={() => finish("alert_settings")}
        >
          <Feather name="bell" size={15} color={Colors.dark.gold} />
          <Text style={styles.secondaryCtaText}>{t.openAlertSettings}</Text>
        </AnimatedPressable>
      )}
    </>,
    // 5 — widget, sharing, invites, marketplace
    <>
      <Text style={styles.title}>{t.everywhereTitle}</Text>
      <DemoWidget priceText={compactPrice} copy={t.demo} />
      <Text style={styles.body}>{t.everywhereBody}</Text>
      <Text style={styles.note}>{t.marketplaceSoon}</Text>
    </>,
    // 6 — Pro
    <>
      <View style={styles.bigIcon}>
        <Feather name="award" size={38} color={Colors.dark.gold} />
      </View>
      <Text style={styles.title}>{isPro ? t.proTitleHave : t.proTitle}</Text>
      <View style={styles.points}>
        <Point icon="layers" text={t.proFeatures[0]} />
        <Point icon="target" text={t.proFeatures[1]} />
        <Point icon="trending-up" text={t.proFeatures[2]} />
        <Point icon="grid" text={t.proFeatures[3]} />
      </View>
      <Text style={styles.note}>{isPro ? t.proHaveNote : t.proFreeNote}</Text>
    </>,
  ];

  return (
    <View style={styles.screen}>
    <View pointerEvents="none" style={styles.sky}>
      <Glow size={620} opacity={0.34} style={{ top: -120, left: width / 2 - 310 }} />
      <GoldDust />
    </View>
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 16 },
      ]}
    >
      <View style={styles.dots}>
        {pages.map((_, i) => (
          <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
        ))}
      </View>

      <Animated.ScrollView
        key={step}
        entering={step === 0 ? FadeIn.duration(400) : FadeInDown.duration(350).springify()}
        style={{ flex: 1 }}
        contentContainerStyle={styles.card}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {pages[PAGE_ORDER[mode][step]]}
      </Animated.ScrollView>

      <View style={styles.footer}>
        {mode === "intro" && PAGE_ORDER.intro[step] === SCAN_PAGE ? (
          <>
            <GoldButton icon="plus" label={t.addFirstGold} onPress={() => finish("add_gold")} />
            <AnimatedPressable scaleDown={0.97} style={styles.later} onPress={() => goTo(step + 1)}>
              <Text style={styles.laterText}>{t.continue}</Text>
            </AnimatedPressable>
          </>
        ) : step < LAST ? (
          <>
            <GoldButton label={t.continue} onPress={() => goTo(step + 1)} />
            <AnimatedPressable scaleDown={0.97} style={styles.later} onPress={() => finish("skip")}>
              <Text style={styles.laterText}>{t.skip}</Text>
            </AnimatedPressable>
          </>
        ) : mode === "intro" ? (
          <>
            <GoldButton icon="plus" label={t.addFirstGold} onPress={() => finish("add_gold")} />
            <AnimatedPressable scaleDown={0.97} style={styles.later} onPress={() => finish("explore")}>
              <Text style={styles.laterText}>{t.exploreFirst}</Text>
            </AnimatedPressable>
          </>
        ) : (
          <>
            <GoldButton label={t.done} onPress={() => finish("done")} />
            {!isPro && (
              <AnimatedPressable scaleDown={0.97} style={styles.later} onPress={() => finish("see_pro")}>
                <Text style={styles.laterText}>{t.seePro}</Text>
              </AnimatedPressable>
            )}
          </>
        )}
      </View>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flex: 1,
    paddingHorizontal: 24,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  sky: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 7,
    marginBottom: 18,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  dotActive: {
    backgroundColor: Colors.dark.gold,
    width: 20,
  },
  card: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  bigIcon: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: Colors.dark.goldFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
    letterSpacing: 1.6,
  },
  title: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: DISPLAY_FONT,
    color: Colors.dark.text,
    textAlign: "center",
  },
  body: {
    fontSize: 15.5,
    lineHeight: 23,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  bold: {
    fontFamily: "Inter_700Bold",
    color: Colors.dark.text,
  },
  priceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(233,198,92,0.24)",
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.dark.positive,
  },
  priceChipText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.text,
    fontVariant: ["tabular-nums"],
  },
  points: {
    alignSelf: "stretch",
    backgroundColor: "rgba(233,198,92,0.06)",
    borderRadius: 16,
    padding: 16,
    gap: 13,
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  pointIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.dark.goldFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  pointText: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
  },
  enabledChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.dark.positiveBackground,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  enabledText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.positive,
  },
  secondaryCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "stretch",
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "rgba(233,198,92,0.35)",
  },
  secondaryCtaText: {
    fontSize: 15.5,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
  },
  footer: {
    gap: 4,
    paddingTop: 12,
  },
  purityList: {
    alignSelf: "stretch",
    backgroundColor: Colors.dark.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  purityRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    gap: 10,
  },
  purityRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  karat: {
    width: 42,
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.dark.gold,
  },
  purityLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.textSecondary,
  },
  purityPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.text,
    fontVariant: ["tabular-nums"],
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "Inter_400Regular",
    color: Colors.dark.textTertiary,
    textAlign: "center",
  },
  hear: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  hearQuestion: {
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  hearChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  hearChip: {
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 13,
    backgroundColor: Colors.dark.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  hearChipOn: {
    backgroundColor: Colors.dark.goldFaint,
    borderColor: Colors.dark.gold,
  },
  hearChipText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.dark.text,
  },
  hearChipTextOn: {
    color: Colors.dark.gold,
    fontFamily: "Inter_600SemiBold",
  },
  later: {
    alignSelf: "center",
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  laterText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.dark.textSecondary,
  },
});
