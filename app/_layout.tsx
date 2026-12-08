import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, router, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

// Must load before anything writes storage: it tells a fresh install
// (empty storage) from an update (populated) at module load.
import { nextOnboardingAction } from "@/lib/onboarding";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SplashAnimation } from "@/components/SplashAnimation";
import { StatusBarBlur } from "@/components/StatusBarBlur";
import { WidgetSync } from "@/components/WidgetSync";
import Colors from "@/constants/colors";
import { track } from "@/lib/analytics";
import { noteAppOpenForRating } from "@/lib/rating";
import { AuthProvider } from "@/lib/auth";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { GoldPriceProvider } from "@/context/GoldPriceContext";
import { PortfolioProvider } from "@/context/PortfolioContext";
import { ReferralProvider } from "@/context/ReferralContext";
import { SubscriptionProvider } from "@/context/SubscriptionContext";
import { useAuth } from "@/lib/auth";

// A link straight to a pop-up (widget, invite) still gets the app behind it.
export const unstable_settings = { initialRouteName: "(tabs)" };

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function PortfolioWrapper({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return (
    <PortfolioProvider userId={user?.id}>{children}</PortfolioProvider>
  );
}

/**
 * Opens the new-user intro or, after an update, the one-time feature tour.
 * Waits a beat so the custom splash covers the transition, and stands down
 * if a deep link (invite, etc.) has already navigated somewhere.
 */
function OnboardingGate() {
  const pathname = usePathname();
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const action = await nextOnboardingAction();
        if (cancelled || action === "none") return;
        if (pathname === "/" || pathname === "/index") {
          router.push({ pathname: "/welcome", params: { mode: action } });
        }
      } catch {}
    }, 700);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function RootLayoutNav() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.dark.background },
        animation: "fade",
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
      <Stack.Screen
        name="add-purchase"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="paywall"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="referrals"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="widgets-settings"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="alerts-settings"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="invite"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="welcome"
        options={{
          headerShown: false,
          presentation: "fullScreenModal",
          animation: "fade",
          gestureEnabled: false,
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
      <Stack.Screen
        name="currency-settings"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          contentStyle: { backgroundColor: Colors.dark.background },
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [showCustomSplash, setShowCustomSplash] = useState(true);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      // Hide native splash immediately; our custom one takes over
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // One funnel event per cold start; regulars may get the rating sheet.
  useEffect(() => {
    track("app_open");
    noteAppOpenForRating();
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView
            style={{ flex: 1, backgroundColor: Colors.dark.background }}
          >
            <KeyboardProvider>
              <AuthProvider>
                <CurrencyProvider>
                <GoldPriceProvider>
                  <ReferralProvider>
                  <SubscriptionProvider>
                    <PortfolioWrapper>
                      <StatusBar style="light" />
                      <WidgetSync />
                      <OnboardingGate />
                      <RootLayoutNav />
                      <StatusBarBlur />
                      {showCustomSplash && (
                        <SplashAnimation onFinish={() => setShowCustomSplash(false)} />
                      )}
                    </PortfolioWrapper>
                  </SubscriptionProvider>
                  </ReferralProvider>
                </GoldPriceProvider>
                </CurrencyProvider>
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
