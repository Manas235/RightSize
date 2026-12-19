import { describe, expect, it } from "vitest";
import { DEEPSEEK_PEAK_SHARE, MODELS, getModel } from "@/lib/catalog/models";
import { PROVIDERS } from "@/lib/catalog/providers";
import { modelsMissingBenchmark } from "@/lib/catalog/tiers";
import { MINUTES_PER_MONTH, batchRates, cacheHitRate, fitsContext, standardRates } from "@/lib/engine/pricing";

describe("cacheHitRate", () => {
  it("is 1 − e^(−λ·ttl)", () => {
    const perMonth = MINUTES_PER_MONTH * 0.2; // 0.2 requests a minute
    expect(cacheHitRate(perMonth, 5)).toBeCloseTo(1 - Math.exp(-1), 12);
  });
  it("is 0 with no traffic and rises with volume", () => {
    expect(cacheHitRate(0, 5)).toBe(0);
    expect(cacheHitRate(1_000, 5)).toBeLessThan(cacheHitRate(100_000, 5));
    expect(cacheHitRate(10_000_000, 5)).toBeLessThanOrEqual(1);
  });
});

describe("rates", () => {
  it("switches to long-context rates above the threshold", () => {
    const astra = getModel("gpt-6.3-astra");
    expect(standardRates(astra, 1_000)).toBe(astra.standard);
    expect(standardRates(astra, 300_000)).toBe(astra.longContext!.rates);
  });

  it("scales batch rates for long requests by the same discount", () => {
    const astra = getModel("gpt-6.3-astra");
    const long = batchRates(astra, 300_000)!;
    expect(long.input).toBeCloseTo(astra.longContext!.rates.input * 0.5, 9);
  });

  it("blends DeepSeek's peak hours into its standard price", () => {
    const ds = getModel("deepseek-flash");
    expect(ds.standard.input).toBeCloseTo(0.15 * (1 + DEEPSEEK_PEAK_SHARE), 9);
    expect(ds.batch?.kind).toBe("off-peak");
    expect(ds.batch!.rates.input).toBe(0.15);
  });

  it("checks the context window including output", () => {
    const groq = getModel("groq-gpt-oss-20b");
    expect(fitsContext(groq, { inputTokens: 130_000, outputTokens: 500, prefixTokens: 0 })).toBe(true);
    expect(fitsContext(groq, { inputTokens: 131_000, outputTokens: 500, prefixTokens: 0 })).toBe(false);
  });
});

describe("catalogue sanity", () => {
  it("every model has a benchmark entry (score or explicit null)", () => {
    expect(modelsMissingBenchmark()).toEqual([]);
  });

  it("every provider has an official pricing URL and a check date", () => {
    for (const p of Object.values(PROVIDERS)) {
      expect(p.pricingUrl).toMatch(/^https:\/\//);
      expect(p.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("cache reads and batch are always cheaper than standard input", () => {
    for (const m of MODELS) {
      if (m.standard.cacheRead !== undefined) expect(m.standard.cacheRead).toBeLessThan(m.standard.input);
      if (m.batch) {
        expect(m.batch.rates.input).toBeLessThan(m.standard.input);
        expect(m.batch.rates.output).toBeLessThan(m.standard.output);
      }
    }
  });

  it("models with explicit caching publish a write price", () => {
    for (const m of MODELS.filter((m) => m.caching?.mode === "explicit")) {
      expect(m.standard.cacheWrite).toBeGreaterThan(0);
      expect(m.standard.cacheRead).toBeGreaterThan(0);
    }
  });

  it("model ids are unique", () => {
    expect(new Set(MODELS.map((m) => m.id)).size).toBe(MODELS.length);
  });
});
