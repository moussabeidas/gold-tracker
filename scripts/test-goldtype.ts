// Run: npx tsx scripts/test-goldtype.ts
import assert from "node:assert/strict";
import { defaultKarat, defaultName, pureGrams } from "../lib/goldType";

assert.equal(pureGrams(10, 24), 10);
assert.equal(pureGrams(10, 18), 7.5);
assert.equal(pureGrams(12, 22), 11);
assert.equal(defaultKarat("jewelry", "tr"), 22);
assert.equal(defaultKarat("jewelry", "en"), 18);
assert.equal(defaultKarat("bar", "tr"), 24);
assert.equal(defaultKarat("coin", "en"), 24);
assert.equal(defaultName("jewelry", 22), "22K jewelry");
console.log("goldType ok");
