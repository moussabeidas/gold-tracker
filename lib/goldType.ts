// What someone can add, and how much pure gold is in it. Kept free of React
// Native imports so it can be tested in plain Node.

export type GoldType = "jewelry" | "bar" | "coin";

export const KARATS = [24, 22, 21, 18, 14] as const;

/** Grams of pure gold in a piece: 10 g of 18K holds 7.5 g. */
export function pureGrams(grossGrams: number, karat: number): number {
  return karat >= 24 ? grossGrams : (grossGrams * karat) / 24;
}

/** The karat to start from. The person can always change it. */
export function defaultKarat(type: GoldType, lang: string): number {
  if (type !== "jewelry") return 24;
  return lang === "tr" || lang === "hi" ? 22 : 18;
}

export function defaultName(type: GoldType, karat: number): string {
  if (type === "jewelry") return `${karat}K jewelry`;
  return type === "bar" ? "Gold bar" : "Gold coin";
}
