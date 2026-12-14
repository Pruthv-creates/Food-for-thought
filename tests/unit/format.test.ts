import { describe, expect, it } from "vitest";
import { formatINR, splitEvenly, toPaise } from "@/lib/client/format";

describe("formatINR", () => {
  it("formats whole rupees without decimals", () => {
    expect(formatINR(12300)).toBe("₹123");
  });
  it("keeps paise when present", () => {
    expect(formatINR(12345)).toBe("₹123.45");
  });
  it("uses Indian digit grouping", () => {
    expect(formatINR(12345600)).toBe("₹1,23,456");
  });
  it("marks negatives", () => {
    expect(formatINR(-330)).toBe("−₹3.30");
  });
});

describe("toPaise", () => {
  it("converts and rounds", () => {
    expect(toPaise(17.58)).toBe(1758);
    expect(toPaise(0.1 + 0.2)).toBe(30);
  });
});

describe("splitEvenly", () => {
  it("sums exactly to the total", () => {
    const shares = splitEvenly(50000, 3);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(50000);
    expect(shares[0]).toBe(16668);
  });
  it("rejects bad input", () => {
    expect(() => splitEvenly(100, 0)).toThrow();
  });
});
