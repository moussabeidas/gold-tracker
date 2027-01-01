import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { getDeviceId } from "./analytics";
import { api } from "./api";

// Remote push registration, so the owner can send a message to everyone
// with notifications on (dashboard "Send a push notification"). We only
// register when the user has ALREADY allowed notifications: this never
// shows a permission prompt of its own.
//
// Builds signed without the Push Notifications capability cannot get a
// token; the call then fails and we quietly try again on a later launch.

const SENT_KEY = "@gold_push_sent_v1";
const RESEND_MS = 7 * 24 * 60 * 60 * 1000;

let running = false;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

export async function syncPushToken(): Promise<void> {
  if (Platform.OS !== "ios" || running) return;
  running = true;
  try {
    const perm = await Notifications.getPermissionsAsync();
    const enabled = perm.granted;
    const last = JSON.parse((await AsyncStorage.getItem(SENT_KEY)) ?? "null") as
      | { token: string; enabled: boolean; at: number }
      | null;

    // Switched off: tell the server once, no token needed.
    if (!enabled) {
      if (last?.enabled) {
        const deviceId = await getDeviceId();
        const ok = await api("/v1/push/register", {
          method: "POST",
          auth: false,
          body: { deviceId, token: last.token, enabled: false, env: __DEV__ ? "sandbox" : "production" },
        });
        if (ok) await AsyncStorage.setItem(SENT_KEY, JSON.stringify({ ...last, enabled: false, at: Date.now() }));
      }
      return;
    }

    const { data: token } = await withTimeout(Notifications.getDevicePushTokenAsync(), 8000);
    if (typeof token !== "string" || !token) return;
    if (last && last.token === token && last.enabled && Date.now() - last.at < RESEND_MS) return;

    const deviceId = await getDeviceId();
    const ok = await api("/v1/push/register", {
      method: "POST",
      auth: false,
      body: { deviceId, token, enabled: true, env: __DEV__ ? "sandbox" : "production" },
    });
    if (ok) await AsyncStorage.setItem(SENT_KEY, JSON.stringify({ token, enabled: true, at: Date.now() }));
  } catch {
    // No push entitlement in this build, no network, etc.: try next launch.
  } finally {
    running = false;
  }
}
