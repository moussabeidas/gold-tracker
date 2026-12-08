// Numbers people type. Phones set to Turkish (and most of Europe) put a comma
// on the number pad, so "2,5" has to mean two and a half, and phones set to
// Arabic, Persian or Hindi may type their own digits.

const DIGIT_ZEROS = [0x0660, 0x06f0, 0x0966]; // Arabic, Persian, Devanagari

let cachedSeparator: "." | "," | null = null;

/** The decimal separator on this phone's number pad. */
export function decimalSeparator(): "." | "," {
  if (!cachedSeparator) {
    let sample = "1.5";
    try {
      sample = new Intl.NumberFormat(undefined, { numberingSystem: "latn" } as any).format(1.5);
    } catch {}
    cachedSeparator = sample.includes(",") ? "," : ".";
  }
  return cachedSeparator;
}

/** Read a typed number; null when it isn't one. */
export function parseDecimal(
  text: string,
  separator: "." | "," = decimalSeparator()
): number | null {
  let t = "";
  for (const ch of text.trim()) {
    const code = ch.codePointAt(0)!;
    const zero = DIGIT_ZEROS.find((z) => code >= z && code <= z + 9);
    if (zero !== undefined) t += String(code - zero);
    else if (ch === "٫") t += separator; // Arabic decimal separator
    else if (ch === "٬" || ch === "'" || ch === "’" || /\s/.test(ch)) continue; // thousands
    else t += ch;
  }
  if (!/^[\d.,]*\d[\d.,]*$/.test(t)) return null;

  const dots = t.split(".").length - 1;
  const commas = t.split(",").length - 1;
  let decimal: string | null;
  if (dots && commas) {
    // "1.234,56" or "1,234.56": the last one is the decimal.
    decimal = t.lastIndexOf(".") > t.lastIndexOf(",") ? "." : ",";
    if (t.split(decimal).length > 2) return null;
  } else {
    const mark = dots ? "." : commas ? "," : null;
    const count = dots + commas;
    if (!mark) decimal = null;
    else if (count > 1) decimal = null; // "1,234,567"
    else if (mark === separator) decimal = mark;
    // The other mark only groups thousands: "1,234" typed on a "." phone.
    else decimal = /^[1-9]\d{0,2}[.,]\d{3}$/.test(t) ? null : mark;
  }

  const clean = decimal
    ? t.split(decimal).map((part) => part.replace(/[.,]/g, "")).join(".")
    : t.replace(/[.,]/g, "");
  const n = Number(clean);
  return clean && isFinite(n) ? n : null;
}

/** A number as this phone's user would type it, for filling in a field. */
export function toDecimalText(
  n: number,
  decimals?: number,
  separator: "." | "," = decimalSeparator()
): string {
  const s = decimals === undefined ? String(n) : n.toFixed(decimals);
  return separator === "," ? s.replace(".", ",") : s;
}
