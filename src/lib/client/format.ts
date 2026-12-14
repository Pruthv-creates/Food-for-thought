/**
 * Money helpers. All amounts are integer paise (D-008).
 */

/** 12345 → "₹123.45", 12300 → "₹123", 12345600 → "₹1,23,456" (Indian grouping). */
export function formatINR(paise: number): string {
  if (!Number.isFinite(paise)) return "₹—";
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = rupees.toLocaleString("en-IN");
  const body = rest === 0 ? grouped : `${grouped}.${String(rest).padStart(2, "0")}`;
  return `${negative ? "−" : ""}₹${body}`;
}

/** 123.45 → 12345. Rounds to the nearest paisa. */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Splits a total into n integer shares that sum exactly to the total; remainder goes to the first share (the host). */
export function splitEvenly(totalPaise: number, n: number): number[] {
  if (!Number.isInteger(totalPaise) || !Number.isInteger(n) || n < 1) {
    throw new Error("splitEvenly needs an integer total and n >= 1");
  }
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise - base * n;
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + remainder : base));
}
