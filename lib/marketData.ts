// Free, keyless market data from Yahoo Finance's public chart API: price
// history, market quotes and exchange rates. Callers get null on any failure
// and must show that the figure is missing. (Gold itself: lib/goldMarket.)

export interface Candle {
  time: number; // ms epoch
  price: number; // close
  high: number;
  low: number;
}

export interface Quote {
  price: number;
  prevClose: number;
  changePct: number;
}

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart";
// Both public Yahoo hosts serve the search endpoint; try them in order in
// case one throttles the app's requests.
const SEARCH_BASES = [
  "https://query1.finance.yahoo.com/v1/finance/search",
  "https://query2.finance.yahoo.com/v1/finance/search",
];

// Yahoo endpoints often refuse bare app user agents; present as Safari.
const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) " +
  "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

export interface NewsStory {
  id: string;
  title: string;
  publisher: string;
  url: string;
  publishedAt: number; // ms epoch
  thumbnailUrl: string | null;
}

function plausible(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && isFinite(v) && v > lo && v < hi;
}

export async function fetchChart(symbol: string, query: string): Promise<any | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const url = `${BASE}/${encodeURIComponent(symbol)}?${query}&includePrePost=false`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.chart?.result?.[0] ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** The usable candles in a chart response; null when there are too few. */
export function parseCandles(result: any, lo: number, hi: number): Candle[] | null {
  const timestamps: unknown[] = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0] ?? {};
  const closes: unknown[] = quote.close ?? [];
  if (!timestamps.length || timestamps.length !== closes.length) return null;

  const candles: Candle[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const t = timestamps[i];
    const c = closes[i];
    if (typeof t !== "number" || !plausible(c, lo, hi)) continue;
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    candles.push({
      time: t * 1000,
      price: c,
      high: plausible(h, lo, hi) ? h : c,
      low: plausible(l, lo, hi) ? l : c,
    });
  }
  return candles.length >= Math.min(5, timestamps.length) ? candles : null;
}

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

/**
 * Google News RSS fallback: every entry links to its actual article (via a
 * Google redirect). No thumbnails in the feed — callers render an icon.
 */
async function fetchNewsRss(query: string, count: number): Promise<NewsStory[] | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const url =
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}` +
      `&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": BROWSER_UA },
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const stories: NewsStory[] = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/g;
    let m: RegExpExecArray | null;
    while ((m = itemRe.exec(xml)) && stories.length < count) {
      const block = m[1];
      const tag = (name: string) => {
        const t = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`));
        return t ? decodeXml(t[1]) : "";
      };
      const link = tag("link");
      let title = tag("title");
      const publisher = tag("source") || "News";
      // RSS titles end with " - Publisher"; trim the duplication.
      if (publisher && title.endsWith(` - ${publisher}`)) {
        title = title.slice(0, -(publisher.length + 3));
      }
      if (!title || !link.startsWith("http")) continue;
      const pub = Date.parse(tag("pubDate"));
      stories.push({
        id: link,
        title,
        publisher,
        url: link,
        publishedAt: isFinite(pub) ? pub : Date.now(),
        thumbnailUrl: null,
      });
    }
    return stories.length ? stories : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchNews(
  query: string,
  count = 8
): Promise<NewsStory[] | null> {
  for (const base of SEARCH_BASES) {
    const stories = await fetchNewsFrom(base, query, count);
    if (stories) return stories;
  }
  const rss = await fetchNewsRss(query, count);
  if (rss) return rss;
  return null;
}

async function fetchNewsFrom(
  base: string,
  query: string,
  count: number
): Promise<NewsStory[] | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const url = `${base}?q=${encodeURIComponent(query)}&newsCount=${count}&quotesCount=0`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json", "User-Agent": BROWSER_UA },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const items: any[] = Array.isArray(json?.news) ? json.news : [];

    const stories: NewsStory[] = [];
    for (const item of items) {
      if (typeof item?.title !== "string" || typeof item?.link !== "string") continue;
      // Pick the smallest thumbnail that's still crisp at 72pt (≥140px)
      const resolutions: any[] = item?.thumbnail?.resolutions ?? [];
      const usable = resolutions
        .filter((r) => typeof r?.url === "string" && (r?.width ?? 0) >= 140)
        .sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
      stories.push({
        id: String(item.uuid ?? item.link),
        title: item.title,
        publisher: typeof item.publisher === "string" ? item.publisher : "News",
        url: item.link,
        publishedAt:
          typeof item.providerPublishTime === "number"
            ? item.providerPublishTime * 1000
            : Date.now(),
        thumbnailUrl: usable[0]?.url ?? resolutions[0]?.url ?? null,
      });
    }
    return stories.length ? stories : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/** Latest price and change since the previous close. */
export async function fetchQuote(
  symbol: string,
  priceLo = 1,
  priceHi = 100000
): Promise<Quote | null> {
  // One day only: over a longer range Yahoo's "previous close" is the close
  // before the whole range, which turned a week's move into "today's".
  const meta = (await fetchChart(symbol, "range=1d&interval=5m"))?.meta;
  const price = meta?.regularMarketPrice;
  const prevClose = meta?.chartPreviousClose ?? meta?.previousClose;
  if (!plausible(price, priceLo, priceHi) || !plausible(prevClose, priceLo, priceHi)) {
    return null;
  }
  return {
    price,
    prevClose,
    changePct: ((price - prevClose) / prevClose) * 100,
  };
}
