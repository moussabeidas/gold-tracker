import http2 from "node:http2";
import { importPKCS8, SignJWT } from "jose";

import { db } from "./db.js";

// Owner-written push notifications ("broadcasts") to every install that has
// notifications switched on. Sent straight to Apple (APNs, HTTP/2) with a
// token-based APNs key. Needs these Railway variables:
//   APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY (the .p8 text)
//   APNS_BUNDLE_ID (optional, default com.mbeidas.goldtracker)

db.exec(`
CREATE TABLE IF NOT EXISTS push_tokens (
  device_id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  env TEXT NOT NULL DEFAULT 'production',
  enabled INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  invalid_at INTEGER
);
CREATE TABLE IF NOT EXISTS push_broadcasts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience INTEGER NOT NULL,
  sent INTEGER NOT NULL,
  failed INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
`);

const env = (k: string) => process.env[k]?.trim() || undefined;
const pem = (raw: string) => (raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw);

export function pushConfigured(): boolean {
  return Boolean(env("APNS_KEY_ID") && env("APNS_TEAM_ID") && env("APNS_PRIVATE_KEY"));
}

export function savePushToken(
  deviceId: string,
  token: string,
  enabled: boolean,
  tokenEnv: "production" | "sandbox"
): void {
  db.prepare(
    `INSERT INTO push_tokens (device_id, token, env, enabled, updated_at, invalid_at)
     VALUES (?, ?, ?, ?, ?, NULL)
     ON CONFLICT(device_id) DO UPDATE SET token = excluded.token, env = excluded.env,
       enabled = excluded.enabled, updated_at = excluded.updated_at, invalid_at = NULL`
  ).run(deviceId, token, tokenEnv, enabled ? 1 : 0, Date.now());
}

interface TokenRow {
  device_id: string;
  token: string;
  env: string;
}

function audienceRows(): TokenRow[] {
  return db
    .prepare(
      `SELECT device_id, token, env FROM push_tokens
       WHERE enabled = 1 AND invalid_at IS NULL`
    )
    .all() as TokenRow[];
}

export function pushAudience() {
  const rows = audienceRows();
  const lastRow = db
    .prepare(`SELECT title, body, sent, failed, created_at FROM push_broadcasts ORDER BY id DESC LIMIT 5`)
    .all();
  return {
    configured: pushConfigured(),
    reachable: rows.filter((r) => r.env === "production").length,
    testDevices: rows.filter((r) => r.env !== "production").length,
    recent: lastRow,
  };
}

let cachedJwt: { token: string; at: number } | null = null;
async function apnsJwt(): Promise<string> {
  // Apple wants the same token reused for up to an hour, not one per request.
  if (cachedJwt && Date.now() - cachedJwt.at < 40 * 60 * 1000) return cachedJwt.token;
  const key = await importPKCS8(pem(env("APNS_PRIVATE_KEY")!), "ES256");
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: env("APNS_KEY_ID")! })
    .setIssuer(env("APNS_TEAM_ID")!)
    .setIssuedAt()
    .sign(key);
  cachedJwt = { token, at: Date.now() };
  return token;
}

function sendOne(
  session: http2.ClientHttp2Session,
  jwt: string,
  token: string,
  payload: string
): Promise<{ status: number; reason?: string }> {
  return new Promise((resolve) => {
    const req = session.request({
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${jwt}`,
      "apns-topic": env("APNS_BUNDLE_ID") ?? "com.mbeidas.goldtracker",
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });
    let status = 0;
    let body = "";
    req.on("response", (h) => (status = Number(h[":status"])));
    req.setEncoding("utf8");
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      let reason: string | undefined;
      try {
        reason = body ? JSON.parse(body).reason : undefined;
      } catch {}
      resolve({ status, reason });
    });
    req.on("error", (e) => resolve({ status: 0, reason: e.message }));
    req.setTimeout(10_000, () => {
      req.close();
      resolve({ status: 0, reason: "timeout" });
    });
    req.end(payload);
  });
}

const DEAD_REASONS = new Set(["BadDeviceToken", "Unregistered", "DeviceTokenNotForTopic"]);

export async function sendBroadcast(title: string, body: string) {
  if (!pushConfigured()) throw new Error("Push is not set up yet: APNS_* Railway variables are missing.");
  const rows = audienceRows();
  const payload = JSON.stringify({
    aps: { alert: { title, body }, sound: "default" },
    kind: "broadcast",
  });
  const jwt = await apnsJwt();
  const markDead = db.prepare(`UPDATE push_tokens SET invalid_at = ? WHERE device_id = ?`);

  let sent = 0;
  let failed = 0;
  const reasons: Record<string, number> = {};
  for (const envName of ["production", "sandbox"] as const) {
    const group = rows.filter((r) => (r.env === "production") === (envName === "production"));
    if (!group.length) continue;
    const host = envName === "production" ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
    const session = http2.connect(host);
    session.on("error", () => {});
    try {
      // Small parallel batches keep one HTTP/2 connection busy without flooding it.
      for (let i = 0; i < group.length; i += 20) {
        const batch = group.slice(i, i + 20);
        const results = await Promise.all(batch.map((r) => sendOne(session, jwt, r.token, payload)));
        results.forEach((res, j) => {
          if (res.status === 200) {
            sent++;
          } else {
            failed++;
            const key = res.reason ?? `HTTP ${res.status}`;
            reasons[key] = (reasons[key] ?? 0) + 1;
            if (res.status === 410 || DEAD_REASONS.has(res.reason ?? "")) {
              markDead.run(Date.now(), batch[j].device_id);
            }
          }
        });
      }
    } finally {
      session.close();
    }
  }

  db.prepare(
    `INSERT INTO push_broadcasts (title, body, audience, sent, failed, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(title, body, rows.length, sent, failed, Date.now());
  console.log(JSON.stringify({ evt: "push_broadcast", audience: rows.length, sent, failed, reasons }));
  return { audience: rows.length, sent, failed, reasons };
}
