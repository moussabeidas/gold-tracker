import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  INSTALL_KEY,
  INTRO_DONE_KEY,
  TOUR_SEEN_KEY,
  classifyInstall,
  decideOnboarding,
  type InstallKind,
  type OnboardingAction,
} from "./onboardingDecision";

async function detectInstallKind(): Promise<InstallKind> {
  try {
    const saved = await AsyncStorage.getItem(INSTALL_KEY);
    if (saved === "new" || saved === "existing") return saved;
    const kind = classifyInstall(await AsyncStorage.getAllKeys());
    await AsyncStorage.setItem(INSTALL_KEY, kind);
    return kind;
  } catch {
    // Unreadable storage: the tour is the safer default (informational,
    // asks for nothing) than re-running first-time setup.
    return "existing";
  }
}

// Started at module load — before any screen or effect writes storage —
// so a fresh install is seen as empty and an update as already populated.
const installKind: Promise<InstallKind> = detectInstallKind();

export async function nextOnboardingAction(): Promise<OnboardingAction> {
  const kind = await installKind;
  try {
    const [intro, tour] = await Promise.all([
      AsyncStorage.getItem(INTRO_DONE_KEY),
      AsyncStorage.getItem(TOUR_SEEN_KEY),
    ]);
    return decideOnboarding({ kind, introDone: !!intro, tourSeen: !!tour });
  } catch {
    return "none";
  }
}

/** Finishing or skipping the intro or the tour retires both. */
export async function markOnboardingComplete(): Promise<void> {
  try {
    await AsyncStorage.multiSet([
      [INTRO_DONE_KEY, "1"],
      [TOUR_SEEN_KEY, "1"],
    ]);
  } catch {}
}
