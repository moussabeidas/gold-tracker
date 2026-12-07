// App Store Connect sales + Apple Ads performance, fetched server-side so
// the signing keys never leave Railway. Exposed to the admin API only.
//
// Environment (all optional; each source reports "not configured" if absent):
//   ASC_ISSUER_ID, ASC_KEY_ID, ASC_PRIVATE_KEY (.p8 contents), ASC_VENDOR_NUMBER
//   ADS_CLIENT_ID, ADS_TEAM_ID, ADS_KEY_ID, ADS_PRIVATE_KEY (PEM), ADS_ORG_ID

import { SignJWT, importPKCS8 } from "jose";
import { gunzipSync } from "node:zlib";

const DAY = 24 * 60 * 60 * 1000;
const CACHE_MS = 60 * 60 * 1000;

function env(name: string): string | null {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : null;
}

/** Railway variables often store a PEM's newlines as literal "\n". */
function pem(raw: string): string {
  return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}

function ymd(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// App Store Connect — Sales and Trends (daily summary reports)
// ---------------------------------------------------------------------------

async function ascToken(): Promise<string> {
  const key = await importPKCS8(pem(env("ASC_PRIVATE_KEY")!), "ES256");
  return new SignJWT({ aud: "appstoreconnect-v1" })
    .setProtectedHeader({ alg: "ES256", kid: env("ASC_KEY_ID")!, typ: "JWT" })
    .setIssuer(env("ASC_ISSUER_ID")!)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(key);
}

// Product type identifiers from Apple's Sales report reference.
const DOWNLOAD_TYPES = new Set(["1", "1F", "1T", "F1"]);
const REDOWNLOAD_TYPES = new Set(["3", "3F", "3T", "F3"]);

interface DaySales {
  day: string;
  downloads: number;
  redownloads: number;
  purchases: number;
  proceeds: Record<string, number>;
}

async function salesForDay(token: string, day: string): Promise<{
  row: DaySales;
  countries: Record<string, number>;
} | null> {
  const qs = new URLSearchParams({
    "filter[frequency]": "DAILY",
    "filter[reportType]": "SALES",
    "filter[reportSubType]": "SUMMARY",
    "filter[vendorNumber]": env("ASC_VENDOR_NUMBER")!,
    "filter[reportDate]": day,
    "filter[version]": "1_0",
  });
  const res = await fetch(`https://api.appstoreconnect.apple.com/v1/salesReports?${qs}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/a-gzip" },
  });
  // 404 = no report for that day (no activity, or not published yet).
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`App Store Connect ${res.status}: ${(await res.text()).slice(0, 200)}`);

  const tsv = gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8");
  const [header, ...lines] = tsv.trim().split("\n");
  const cols = header.split("\t");
  const col = (name: string) => cols.indexOf(name);
  const iUnits = col("Units");
  const iType = col("Product Type Identifier");
  const iProceeds = col("Developer Proceeds");
  const iCurrency = col("Currency of Proceeds");
  const iCountry = col("Country Code");

  const row: DaySales = { day, downloads: 0, redownloads: 0, purchases: 0, proceeds: {} };
  const countries: Record<string, number> = {};
  for (const line of lines) {
    const f = line.split("\t");
    const units = Number(f[iUnits]) || 0;
    const type = f[iType] ?? "";
    if (DOWNLOAD_TYPES.has(type)) {
      row.downloads += units;
      const cc = f[iCountry] || "??";
      countries[cc] = (countries[cc] ?? 0) + units;
    } else if (REDOWNLOAD_TYPES.has(type)) {
      row.redownloads += units;
    } else if (type.startsWith("IA") || type === "FI1") {
      row.purchases += units;
    }
    const proceeds = (Number(f[iProceeds]) || 0) * units;
    if (proceeds) {
      const cur = f[iCurrency] || "USD";
      row.proceeds[cur] = Math.round(((row.proceeds[cur] ?? 0) + proceeds) * 100) / 100;
    }
  }
  return { row, countries };
}

async function fetchSales(days: number) {
  if (!["ASC_ISSUER_ID", "ASC_KEY_ID", "ASC_PRIVATE_KEY", "ASC_VENDOR_NUMBER"].every(env)) {
    return { configured: false as const };
  }
  const token = await ascToken();
  // Daily reports land the following day; start from yesterday.
  const dates = Array.from({ length: days }, (_, i) => ymd(Date.now() - (i + 1) * DAY));
  const results = await Promise.all(dates.map((d) => salesForDay(token, d)));
  const byDay: DaySales[] = [];
  const byCountry: Record<string, number> = {};
  const totals = { downloads: 0, redownloads: 0, purchases: 0, proceeds: {} as Record<string, number> };
  for (const r of results) {
    if (!r) continue;
    byDay.push(r.row);
    totals.downloads += r.row.downloads;
    totals.redownloads += r.row.redownloads;
    totals.purchases += r.row.purchases;
    for (const [cur, v] of Object.entries(r.row.proceeds)) {
      totals.proceeds[cur] = Math.round(((totals.proceeds[cur] ?? 0) + v) * 100) / 100;
    }
    for (const [cc, n] of Object.entries(r.countries)) byCountry[cc] = (byCountry[cc] ?? 0) + n;
  }
  byDay.sort((a, b) => a.day.localeCompare(b.day));
  return {
    configured: true as const,
    totals,
    byDay,
    byCountry: Object.entries(byCountry)
      .sort((a, b) => b[1] - a[1])
      .map(([country, downloads]) => ({ country, downloads })),
  };
}

// ---------------------------------------------------------------------------
// Apple Ads — campaign and keyword reports
// ---------------------------------------------------------------------------

let adsToken: { value: string; expiresAt: number } | null = null;

async function adsAccessToken(): Promise<string> {
  if (adsToken && adsToken.expiresAt > Date.now() + 60_000) return adsToken.value;
  const key = await importPKCS8(pem(env("ADS_PRIVATE_KEY")!), "ES256");
  const clientSecret = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: env("ADS_KEY_ID")! })
    .setSubject(env("ADS_CLIENT_ID")!)
    .setIssuer(env("ADS_TEAM_ID")!)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
  const res = await fetch("https://appleid.apple.com/auth/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: env("ADS_CLIENT_ID")!,
      client_secret: clientSecret,
      scope: "searchadsorg",
    }),
  });
  if (!res.ok) throw new Error(`Apple Ads auth ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json: any = await res.json();
  adsToken = { value: json.access_token, expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return adsToken.value;
}

async function adsReport(path: string, startDay: string, endDay: string): Promise<any[]> {
  const res = await fetch(`https://api.searchads.apple.com/api/v5${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await adsAccessToken()}`,
      "X-AP-Context": `orgId=${env("ADS_ORG_ID")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startTime: startDay,
      endTime: endDay,
      selector: {
        orderBy: [{ field: "localSpend", sortOrder: "DESCENDING" }],
        pagination: { offset: 0, limit: 200 },
      },
      returnRowTotals: true,
      returnRecordsWithNoMetrics: true,
    }),
  });
  if (!res.ok) throw new Error(`Apple Ads ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json: any = await res.json();
  return json?.data?.reportingDataResponse?.row ?? [];
}

function metrics(total: any) {
  const spend = Number(total?.localSpend?.amount ?? 0);
  const installs = Number(total?.totalInstalls ?? total?.installs ?? 0);
  return {
    spend: Math.round(spend * 100) / 100,
    currency: total?.localSpend?.currency ?? "USD",
    impressions: Number(total?.impressions ?? 0),
    taps: Number(total?.taps ?? 0),
    installs,
    costPerInstall: installs ? Math.round((spend / installs) * 100) / 100 : null,
  };
}

async function fetchAds(days: number) {
  if (!["ADS_CLIENT_ID", "ADS_TEAM_ID", "ADS_KEY_ID", "ADS_PRIVATE_KEY", "ADS_ORG_ID"].every(env)) {
    return { configured: false as const };
  }
  const end = ymd(Date.now() - DAY);
  const start = ymd(Date.now() - days * DAY);
  const campaignRows = await adsReport("/reports/campaigns", start, end);
  const campaigns = campaignRows.map((r: any) => ({
    id: r.metadata?.campaignId,
    name: r.metadata?.campaignName,
    status: r.metadata?.displayStatus ?? r.metadata?.campaignStatus,
    countries: r.metadata?.countriesOrRegions,
    dailyBudget: r.metadata?.dailyBudget?.amount ?? null,
    ...metrics(r.total),
  }));
  const keywords: any[] = [];
  for (const c of campaigns) {
    if (!c.id) continue;
    const rows = await adsReport(`/reports/campaigns/${c.id}/keywords`, start, end);
    for (const r of rows) {
      keywords.push({
        campaign: c.name,
        keyword: r.metadata?.keyword,
        matchType: r.metadata?.matchType,
        bid: r.metadata?.bidAmount?.amount ?? null,
        status: r.metadata?.keywordDisplayStatus ?? r.metadata?.keywordStatus,
        ...metrics(r.total),
      });
    }
  }
  return { configured: true as const, from: start, to: end, campaigns, keywords };
}

// ---------------------------------------------------------------------------

const cache = new Map<number, { at: number; data: unknown }>();

/** Both sources for the last `days` days; each fails independently. */
export async function getAppleReport(days: number) {
  const hit = cache.get(days);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
  const [sales, ads] = await Promise.all([
    fetchSales(days).catch((e) => ({ configured: true, error: String(e?.message ?? e) })),
    fetchAds(days).catch((e) => ({ configured: true, error: String(e?.message ?? e) })),
  ]);
  const data = { generatedAt: Date.now(), days, sales, ads };
  cache.set(days, { at: Date.now(), data });
  return data;
}
