import type { PricePoint } from "@/hooks/useGoldData";

// The price line as the crest of a dune. The highest and the lowest price keep
// their true value and moment; everything between them is averaged into a few
// points, so the crest reads as sand and not as noise. Kept free of React
// Native so it can be tested in plain Node.

/** Heights stored across the full width of the screen. */
export const SAMPLES = 1024;
const BUCKETS = 14;
/** No two points closer than this share of the width, or the sand forms a cliff. */
const GAP = 0.045;

export interface RidgeFrame {
  /** Width of the screen */
  width: number;
  /** Where the line starts and ends */
  left: number;
  right: number;
  /** Where the highest and the lowest price sit, from the top of the screen */
  top: number;
  bottom: number;
}

export interface Mark {
  x: number;
  y: number;
  /** USD per ounce */
  price: number;
}

export interface Ridge {
  /** Height of the crest from the top of the screen, at SAMPLES places across it */
  ys: Float32Array;
  high: Mark | null;
  low: Mark | null;
  now: Mark | null;
}

interface Point {
  /** 0 at the first price, 1 at the last */
  at: number;
  price: number;
}

function points(data: PricePoint[]): { all: Point[]; high: Point; low: Point } {
  const n = data.length;
  let hi = 0;
  let lo = 0;
  data.forEach((d, i) => {
    if (d.high > data[hi].high) hi = i;
    if (d.low < data[lo].low) lo = i;
  });

  const at = (i: number) => i / (n - 1);
  const first: Point = { at: 0, price: data[0].price };
  const last: Point = { at: 1, price: data[n - 1].price };
  const fixed: Point[] = [first, last];

  // Where the extreme is the first or the last price, that end stands for it.
  const place = (i: number, price: number): Point => {
    if (i === 0) return { at: 0, price };
    if (i === n - 1) return { at: 1, price };
    let a = Math.min(Math.max(at(i), GAP), 1 - GAP);
    for (const p of fixed) {
      if (Math.abs(p.at - a) < GAP) a = p.at + (a < p.at || p.at === 1 ? -GAP : GAP);
    }
    const point = { at: a, price };
    fixed.push(point);
    return point;
  };
  const high = place(hi, data[hi].high);
  const low = place(lo, data[lo].low);

  const all = [...fixed];
  const size = n / BUCKETS;
  if (size >= 1) {
    for (let b = 0; b < BUCKETS; b++) {
      const from = Math.floor(b * size);
      const to = Math.max(Math.floor((b + 1) * size), from + 1);
      const slice = data.slice(from, to);
      const a = at((from + to - 1) / 2);
      if (fixed.some((p) => Math.abs(p.at - a) < GAP)) continue;
      all.push({ at: a, price: slice.reduce((s, d) => s + d.price, 0) / slice.length });
    }
  } else {
    data.forEach((d, i) => {
      if (!fixed.some((p) => Math.abs(p.at - at(i)) < GAP)) all.push({ at: at(i), price: d.price });
    });
  }
  all.sort((p, q) => p.at - q.at);
  return { all, high, low };
}

/**
 * A smooth curve through every point that never rises above or dips below a
 * real price between two of them (monotone cubic).
 */
function curve(xs: number[], ys: number[], frame: RidgeFrame): Float32Array {
  const n = xs.length;
  const gap = xs.slice(1).map((x, i) => x - xs[i]);
  const slope = gap.map((g, i) => (ys[i + 1] - ys[i]) / g);
  const lean = ys.map((_, i) => {
    if (i === 0) return slope[0] / 2;
    if (i === n - 1) return slope[n - 2] / 2;
    if (slope[i - 1] * slope[i] <= 0) return 0;
    const a = 2 * gap[i] + gap[i - 1];
    const b = gap[i] + 2 * gap[i - 1];
    return (a + b) / (a / slope[i - 1] + b / slope[i]);
  });

  const out = new Float32Array(SAMPLES);
  let i = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const x = (k / (SAMPLES - 1)) * frame.width;
    // Past either end the dune simply falls away.
    if (x <= xs[0]) out[k] = ys[0] + (xs[0] - x) * 0.3;
    else if (x >= xs[n - 1]) out[k] = ys[n - 1] + (x - xs[n - 1]) * 0.3;
    else {
      while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / gap[i];
      const t2 = t * t;
      const t3 = t2 * t;
      out[k] =
        (2 * t3 - 3 * t2 + 1) * ys[i] +
        (t3 - 2 * t2 + t) * gap[i] * lean[i] +
        (3 * t2 - 2 * t3) * ys[i + 1] +
        (t3 - t2) * gap[i] * lean[i + 1];
    }
  }
  return out;
}

export function buildRidge(data: PricePoint[], frame: RidgeFrame): Ridge {
  if (data.length < 2) return { ys: restingRidge(frame), high: null, low: null, now: null };

  const { all, high, low } = points(data);
  const prices = all.map((p) => p.price);
  const min = Math.min(...prices);
  const span = Math.max(...prices) - min || 1;
  const x = (at: number) => frame.left + at * (frame.right - frame.left);
  const y = (price: number) => frame.bottom - ((price - min) / span) * (frame.bottom - frame.top);

  const ys = curve(all.map((p) => x(p.at)), all.map((p) => y(p.price)), frame);
  // On the crest itself, also where an end stands in for the extreme.
  const mark = (p: Point): Mark => ({ x: x(p.at), y: ridgeAt(ys, x(p.at), frame.width), price: p.price });
  return { ys, high: mark(high), low: mark(low), now: mark({ at: 1, price: data[data.length - 1].price }) };
}

export function ridgeAt(ys: Float32Array, x: number, width: number): number {
  const k = Math.round((x / width) * (SAMPLES - 1));
  return ys[Math.min(Math.max(k, 0), SAMPLES - 1)];
}

/** One calm dune, for while there are no prices to show. */
export function restingRidge(frame: RidgeFrame): Float32Array {
  const mid = (frame.top + frame.bottom) / 2;
  const reach = (frame.bottom - frame.top) / 3;
  return Float32Array.from(
    { length: SAMPLES },
    (_, k) => mid - Math.sin((k / (SAMPLES - 1)) * Math.PI * 1.25 - 0.4) * reach
  );
}
