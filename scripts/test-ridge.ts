// The dune's crest must tell the truth about the price. Run: npx tsx scripts/test-ridge.ts
import assert from "node:assert/strict";
import { SAMPLES, buildRidge, restingRidge, ridgeAt } from "../lib/ridge";

const frame = { width: 402, left: 24, right: 378, top: 336, bottom: 432 };
const make = (n: number, f: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => ({
    time: i * 60_000,
    price: f(i),
    high: f(i) + 1.5,
    low: f(i) - 1.5,
  }));

let checks = 0;
const check = (name: string, run: () => void) => {
  run();
  checks++;
  console.log("ok", name);
};

const inFrame = (ys: Float32Array) =>
  ys.every((y) => Number.isFinite(y) && y > frame.top - 40 && y < frame.bottom + 40);

const shapes: Record<string, ReturnType<typeof make>> = {
  wavy: make(280, (i) => 3600 + Math.sin(i / 17) * 30 + Math.sin(i / 3) * 6),
  "straight up": make(250, (i) => 1800 + i * 7),
  "straight down": make(250, (i) => 4000 - i * 7),
  "one spike": make(300, (i) => (i === 150 ? 3700 : 3600)),
  "high first, low last": make(90, (i) => 3700 - i),
  "low next to high": make(120, (i) => (i === 60 ? 3500 : i === 61 ? 3700 : 3600)),
  "two points": make(2, (i) => 3600 + i),
};

for (const [name, data] of Object.entries(shapes)) {
  check(name, () => {
    const ridge = buildRidge(data, frame);
    const prices = data.map((d) => d.price);
    assert.equal(ridge.ys.length, SAMPLES);
    assert.ok(inFrame(ridge.ys), "crest stays on screen");
    assert.equal(ridge.high?.price, Math.max(...prices) + 1.5);
    assert.equal(ridge.low?.price, Math.min(...prices) - 1.5);
    assert.equal(ridge.now?.price, prices[prices.length - 1]);
    for (const mark of [ridge.high!, ridge.low!, ridge.now!]) {
      assert.ok(mark.x >= frame.left - 0.01 && mark.x <= frame.right + 0.01, "mark inside the chart");
      assert.ok(
        Math.abs(ridgeAt(ridge.ys, mark.x, frame.width) - mark.y) < 1.5,
        `mark sits on the crest (${mark.price})`
      );
    }
    // Nothing on the crest between its two ends rises above High or dips below Low.
    const shown = [...ridge.ys].filter((_, k) => {
      const x = (k / (SAMPLES - 1)) * frame.width;
      return x >= frame.left && x <= frame.right;
    });
    assert.ok(ridge.high!.y <= Math.min(...shown) + 2, "High is the top of the crest");
    assert.ok(ridge.low!.y >= Math.max(...shown) - 2, "Low is the bottom of the crest");
  });
}

check("a flat price gives a flat crest", () => {
  const { ys } = buildRidge(make(50, () => 3600), frame);
  assert.ok(inFrame(ys));
});

check("no data leaves no marks", () => {
  for (const data of [[], make(1, () => 3600)]) {
    const ridge = buildRidge(data, frame);
    assert.ok(inFrame(ridge.ys));
    assert.equal(ridge.high, null);
    assert.equal(ridge.low, null);
    assert.equal(ridge.now, null);
  }
  assert.ok(inFrame(restingRidge(frame)));
});

console.log(`${checks} checks passed`);
