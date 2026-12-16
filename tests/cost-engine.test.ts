import { describe, expect, it } from "vitest";
import {
  analyzeWorkload,
  analyzeWorkloadWithCatalogues,
  CostEngineError,
} from "../src/lib/engine";
import {
  analyze,
  makeCatalogue,
  makeLine,
  makeModel,
  makeTiers,
} from "./fixtures/cost-models";
import type { ModelRecord, WorkloadLine } from "../src/lib/schemas";
import type { TaskType } from "../src/types/model";

const noOptimizations = {
  meterlineDiscountPercent: 0,
  routingEligibleShare: 0,
};

function cheapModel(
  id: string,
  inputPrice: number,
  outputPrice = 4,
  extra: Partial<ModelRecord> = {},
): ModelRecord {
  return makeModel({
    id,
    provider: "Anthropic",
    officialName: `Synthetic ${id}`,
    category: "Smallest",
    pricing: {
      inputPerMillion: inputPrice,
      outputPerMillion: outputPrice,
      cacheReadPerMillion: null,
      cacheWritePerMillion: null,
      batchInputPerMillion: null,
      batchOutputPerMillion: null,
    },
    ...extra,
  });
}

function run(
  lines: WorkloadLine[],
  models: ModelRecord[],
  tiers: Record<string, Partial<Record<TaskType, "frontier" | "good-enough" | "cheapest-that-works">>> = {},
  options: Parameters<typeof analyze>[3] = {},
) {
  return analyze(lines, models, tiers, { ...noOptimizations, ...options });
}

describe("deterministic cost optimization engine", () => {
  it("calculates baseline input cost independently", () => {
    const result = run([makeLine()], [makeModel()]);
    expect(result.currentMonthlyCost).toBe(1);
  });

  it("calculates baseline output cost independently", () => {
    const result = run(
      [makeLine({ averageInputTokens: 0, averageOutputTokens: 500 })],
      [makeModel()],
    );
    expect(result.currentMonthlyCost).toBe(1);
  });

  it("aggregates multiple workloads", () => {
    const result = run(
      [
        makeLine(),
        makeLine({ id: "workload-2", workloadName: "Second", monthlyRequests: 200 }),
      ],
      [makeModel()],
    );
    expect(result.currentMonthlyCost).toBe(3);
    expect(result.workloadBreakdown).toHaveLength(2);
  });

  it("supports zero-token workloads without inventing costs", () => {
    const result = run(
      [makeLine({ averageInputTokens: 0, averageOutputTokens: 0 })],
      [makeModel()],
    );
    expect(result.currentMonthlyCost).toBe(0);
    expect(result.monthlySavings).toBe(0);
  });

  it("selects a cheaper production model for a full replacement", () => {
    const base = makeModel();
    const cheap = cheapModel("cheap-model", 2);
    const result = run([makeLine()], [base, cheap]);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(0.2);
    expect(result.strategyBreakdown.find((item) => item.strategy === "model-replacement")?.applied).toBe(true);
  });

  it("selects the best final replacement plan after caching, not the cheapest raw-price model", () => {
    const cheapestRaw = cheapModel("cheapest-raw", 2.5);
    const cacheOptimized = cheapModel("cache-optimized", 3, 0, {
      caching: "supported",
      pricing: {
        inputPerMillion: 3,
        outputPerMillion: 0,
        cacheReadPerMillion: 0,
        cacheWritePerMillion: 0,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0,
        cacheWriteDurations: { "30mPerMillion": 0 },
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 100 })],
      [makeModel(), cheapestRaw, cacheOptimized],
      {},
      { cacheHitRateOnRepeatedPrefix: 0.5, cacheWriteRateOnRepeatedPrefix: 0 },
    );
    expect(result.recommendedModels[0].recommendations[0].modelId).toBe("cache-optimized");
    expect(result.recommendedModels[0].recommendations[1].modelId).toBe("cheapest-raw");
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(0.15, 12);
  });

  it("includes a higher base-price replacement when its verified batch plan is cheaper overall", () => {
    const batchCandidate = cheapModel("batch-candidate", 11, 20, {
      batch: "supported",
      pricing: {
        inputPerMillion: 11,
        outputPerMillion: 20,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: 5.5,
        batchOutputPerMillion: 10,
      },
    });
    const result = run(
      [makeLine({ batchableRequestPercentage: 100 })],
      [makeModel(), batchCandidate],
    );
    const recommendation = result.recommendedModels[0].recommendations[0];
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(0.55, 12);
    expect(recommendation.modelId).toBe("batch-candidate");
    expect(recommendation.estimatedMonthlyCost).toBeCloseTo(0.55, 12);
    expect(result.strategyBreakdown.find((item) => item.strategy === "model-replacement")?.monthlySavings)
      .toBeCloseTo(-0.1, 12);
    expect(result.strategyBreakdown.find((item) => item.strategy === "batch-processing")?.monthlySavings)
      .toBeCloseTo(0.55, 12);
    expect(result.strategyBreakdown.reduce((sum, item) => sum + item.monthlySavings, 0))
      .toBeCloseTo(result.monthlySavings, 12);
  });

  it("does not route or replace a frontier workload with a lower tier", () => {
    const base = makeModel();
    const lower = cheapModel("lower-model", 1);
    const result = run(
      [makeLine({ qualityRequirement: "frontier" })],
      [base, lower],
      { "base-model": { chat: "frontier" }, "lower-model": { chat: "good-enough" } },
    );
    expect(result.recommendedModels[0].recommendations).toHaveLength(0);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(1);
    expect(result.strategyBreakdown.find((item) => item.strategy === "intelligent-routing")?.applied).toBe(false);
  });

  it("does not route a good-enough workload to a lower task tier", () => {
    const base = makeModel();
    const lowerTier = cheapModel("lower-tier", 1);
    const result = run(
      [makeLine({ qualityRequirement: "good-enough" })],
      [base, lowerTier],
      { "base-model": { chat: "good-enough" }, "lower-tier": { chat: "cheapest-that-works" } },
      { routingEligibleShare: 0.25 },
    );
    expect(result.strategyBreakdown.find((item) => item.strategy === "intelligent-routing")?.applied).toBe(false);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(1);
  });

  it("rejects a provider/model mismatch", () => {
    expect(() => run(
      [makeLine({ currentProvider: "Anthropic" })],
      [makeModel()],
    )).toThrow(/belongs to OpenAI/);
  });

  it("excludes preview models from recommendations and selection", () => {
    const preview = cheapModel("preview-model", 0.1, 0.2, { lifecycle: "preview" });
    const result = run([makeLine()], [makeModel(), preview]);
    expect(result.recommendedModels[0].recommendations).toHaveLength(0);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(1);
  });

  it("excludes candidates with unknown token limits", () => {
    const unknownLimits = cheapModel("unknown-limit-model", 1, 1, {
      contextWindow: null,
      maximumInputTokens: null,
    });
    const result = run([makeLine()], [makeModel(), unknownLimits]);
    expect(result.recommendedModels[0].recommendations).toHaveLength(0);
  });

  it("rejects a workload exceeding the current model's verified limits", () => {
    expect(() => run(
      [makeLine({ averageInputTokens: 100_001 })],
      [makeModel()],
    )).toThrow(/exceed the verified limits/);
  });

  it("charges cache storage for the selected write lifetime, separately from reads and writes", () => {
    const cached = makeModel({
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0.1,
        cacheWriteDurations: { "30mPerMillion": 2 },
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [cached],
      {},
      { cacheHitRateOnRepeatedPrefix: 0.5, cacheWriteRateOnRepeatedPrefix: 0.01 },
    );
    const expected = 0.771025;
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(expected, 9);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.monthlySavings)
      .toBeCloseTo(1 - expected, 9);
  });

  it("does not claim cache savings when cache writes make the estimate more expensive", () => {
    const cached = makeModel({
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 20,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0,
        cacheWriteDurations: { "30mPerMillion": 20 },
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [cached],
      {},
      { cacheHitRateOnRepeatedPrefix: 0, cacheWriteRateOnRepeatedPrefix: 0.5 },
    );
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied).toBe(false);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(1);
  });

  it("includes cache storage charges in the cache estimate", () => {
    const cached = makeModel({
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 100_000,
        cacheWriteDurations: { "30mPerMillion": 2 },
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [cached],
      {},
      { cacheHitRateOnRepeatedPrefix: 0.5, cacheWriteRateOnRepeatedPrefix: 0.01 },
    );
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeGreaterThan(0.771);
  });

  it("does not reuse a standard cache-read rate when the applicable structured rate is null", () => {
    const cached = makeModel({
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheReadPerMillion: null,
        cacheStorageCostPerMillionPerHour: 0,
        cacheWriteDurations: { "30mPerMillion": 2 },
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [cached],
    );
    expect(result.warnings.join(" ")).toMatch(/cache read pricing is unavailable/);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied).toBe(false);
  });

  it("skips caching when provider support is not verified", () => {
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [makeModel({ caching: "unverified" })],
    );
    expect(result.warnings.join(" ")).toMatch(/caching is unverified/);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied).toBe(false);
  });

  it("supports verified implicit caching with standard-rate writes and no separate storage fee", () => {
    const implicit = makeModel({
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: null,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheMode: "implicit-only",
        cacheWriteBilling: "standard-input-rate",
        cacheStoragePricing: "not-separately-billed",
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [implicit],
    );
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(0.955, 12);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied).toBe(true);
  });

  it("does not estimate hourly storage without a verified implicit-cache lifetime", () => {
    const implicit = makeModel({
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: null,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheMode: "implicit-only",
        cacheWriteBilling: "standard-input-rate",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0,
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [implicit],
    );
    expect(result.warnings.join(" ")).toMatch(/storage duration is unknown/);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied)
      .toBe(false);
  });

  it("applies batch prices only to the batchable request share", () => {
    const batched = makeModel({
      batch: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: 5,
        batchOutputPerMillion: 10,
      },
    });
    const result = run(
      [makeLine({ batchableRequestPercentage: 50 })],
      [batched],
    );
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(0.75);
    expect(result.strategyBreakdown.find((item) => item.strategy === "batch-processing")?.monthlySavings)
      .toBeCloseTo(0.25);
  });

  it("skips batch optimization when batch prices are unknown", () => {
    const noBatchPrice = makeModel({ batch: "supported" });
    const result = run(
      [makeLine({ batchableRequestPercentage: 100 })],
      [noBatchPrice],
    );
    expect(result.warnings.join(" ")).toMatch(/batch prices/);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(1);
  });

  it("prefers a cheaper full replacement over routing while preserving the quality floor", () => {
    const base = makeModel();
    const lowTier = cheapModel("low-tier", 2);
    const result = run(
      [makeLine({ qualityRequirement: "cheapest-that-works" })],
      [base, lowTier],
      { "low-tier": { chat: "cheapest-that-works" } },
      { routingEligibleShare: 0.25 },
    );
    expect(result.strategyBreakdown.find((item) => item.strategy === "intelligent-routing")?.applied).toBe(false);
    expect(result.strategyBreakdown.find((item) => item.strategy === "model-replacement")?.applied).toBe(true);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(0.2);
  });

  it("treats the Meterline discount as a separate 20% alternative", () => {
    const result = analyze([makeLine()], makeCatalogue([makeModel()]).models, {}, {
      meterlineDiscountPercent: 20,
      routingEligibleShare: 0,
    });
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(0.8);
    const meterline = result.strategyBreakdown.find((item) => item.strategy === "committed-capacity");
    expect(meterline?.applied).toBe(true);
    expect(meterline?.explanation).toMatch(/assumed 20% Meterline discount/);
  });

  it("prevents routing and replacement from claiming the same request savings", () => {
    const base = makeModel({
      batch: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: 5,
        batchOutputPerMillion: 10,
      },
    });
    const middle = cheapModel("middle", 3);
    const route = cheapModel("route", 1);
    const result = run(
      [makeLine({ batchableRequestPercentage: 50 })],
      [base, middle, route],
      { middle: { chat: "good-enough" }, route: { chat: "cheapest-that-works" } },
      { routingEligibleShare: 0.25 },
    );
    const appliedModelStrategies = result.strategyBreakdown.filter(
      (item) => item.applied && ["model-replacement", "intelligent-routing"].includes(item.strategy),
    );
    expect(appliedModelStrategies).toHaveLength(1);
    expect(result.strategyBreakdown.reduce((sum, item) => sum + item.monthlySavings, 0))
      .toBeCloseTo(result.monthlySavings, 10);
    expect(result.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);
    expect(result.optimizedMonthlyCost).toBeLessThanOrEqual(result.currentMonthlyCost);
  });

  it("computes monthly and annual savings from the same unrounded result", () => {
    const result = run([makeLine()], [makeModel()], {}, { meterlineDiscountPercent: 20 });
    expect(result.annualSavings).toBe(result.monthlySavings * 12);
    expect(result.savingsPercentage).toBeCloseTo(20);
  });

  it("ranks up to three recommendations by estimated cost and includes sources", () => {
    const models = [
      makeModel(),
      cheapModel("candidate-3", 3),
      cheapModel("candidate-1", 1),
      cheapModel("candidate-2", 2),
    ];
    const result = run([makeLine()], models);
    const recommendations = result.recommendedModels[0].recommendations;
    expect(recommendations.map((item) => item.modelId)).toEqual([
      "candidate-1",
      "candidate-2",
      "candidate-3",
    ]);
    expect(recommendations[0].sourceUrls).toContain("https://example.com/pricing");
  });

  it("uses the applicable context-dependent input and output prices", () => {
    const conditional = makeModel({
      pricingDetails: {
        contextThresholds: [
          {
            maximumInputTokens: 500,
            inputPerMillion: 10,
            outputPerMillion: 20,
            cacheReadPerMillion: null,
          },
          {
            minimumInputTokens: 501,
            inputPerMillion: 30,
            outputPerMillion: 40,
            cacheReadPerMillion: null,
          },
        ],
      },
    });
    const result = run(
      [makeLine({ averageInputTokens: 600 })],
      [conditional],
    );
    expect(result.currentMonthlyCost).toBe(1.8);
  });

  it("uses cache-write duration pricing from the applicable context threshold", () => {
    const conditional = makeModel({
      caching: "supported",
      pricingDetails: {
        contextThresholds: [
          {
            maximumInputTokens: 500,
            inputPerMillion: 10,
            outputPerMillion: 20,
            cacheReadPerMillion: 1,
            cacheWriteDurations: { "30mPerMillion": 2 },
          },
          {
            minimumInputTokens: 501,
            inputPerMillion: 30,
            outputPerMillion: 40,
            cacheReadPerMillion: 1,
            cacheWriteDurations: { "30mPerMillion": 8 },
          },
        ],
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "not-separately-billed",
      },
    });
    const result = run(
      [makeLine({ averageInputTokens: 600, repeatedPromptPrefixPercentage: 100 })],
      [conditional],
      {},
      {
        cacheHitRateOnRepeatedPrefix: 0,
        cacheWriteRateOnRepeatedPrefix: 1,
        meterlineDiscountPercent: 0,
      },
    );
    expect(result.currentMonthlyCost).toBe(1.8);
    expect(result.workloadBreakdown[0].optimizedMonthlyCost).toBe(0.48);
  });

  it("rejects conditional pricing when no verified threshold applies", () => {
    const conditional = makeModel({
      pricingDetails: {
        contextThresholds: [{
          maximumInputTokens: 500,
          inputPerMillion: 10,
          outputPerMillion: 20,
          cacheReadPerMillion: null,
        }],
      },
    });
    expect(() => run([makeLine({ averageInputTokens: 600 })], [conditional]))
      .toThrow(/No verified context pricing applies/);
  });

  it("does not fill a null conditional price from a different rate tier", () => {
    const conditional = makeModel({
      pricingDetails: {
        contextThresholds: [{
          maximumInputTokens: 10_000,
          inputPerMillion: null,
          outputPerMillion: 20,
          cacheReadPerMillion: null,
        }],
      },
    });
    expect(() => run([makeLine()], [conditional]))
      .toThrow(/input and output prices are incomplete/);
  });

  it("does not treat unknown standard input pricing as zero", () => {
    const unknown = makeModel({
      pricing: {
        inputPerMillion: null,
        outputPerMillion: 20,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    expect(() => run([makeLine()], [unknown])).toThrow(/prices are incomplete/);
  });

  it("rejects finite prices whose workload multiplication overflows", () => {
    const extremePrice = makeModel({
      pricing: {
        inputPerMillion: 1e308,
        outputPerMillion: 20,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    expect(() => run([makeLine()], [extremePrice]))
      .toThrow(/exceeds the finite calculation range/);
  });

  it("keeps savings between zero and one hundred percent and reconciles each strategy", () => {
    const result = run(
      [makeLine()],
      [makeModel(), cheapModel("cheap", 2)],
    );
    expect(result.savingsPercentage).toBeGreaterThanOrEqual(0);
    expect(result.savingsPercentage).toBeLessThanOrEqual(100);
    expect(result.monthlySavings).toBeCloseTo(
      result.currentMonthlyCost - result.optimizedMonthlyCost,
      12,
    );
    expect(result.strategyBreakdown.reduce((sum, item) => sum + item.monthlySavings, 0))
      .toBeCloseTo(result.monthlySavings, 12);
  });

  it("is deterministic across repeated executions", () => {
    const input = [makeLine()];
    const models = [makeModel(), cheapModel("cheap", 2)];
    expect(run(input, models)).toEqual(run(input, models));
  });

  it("accepts the corrected production catalogue and pricing tier catalogue", () => {
    const result = analyzeWorkload({
      workloadLines: [{
        ...makeLine(),
        currentProvider: "OpenAI",
        currentModel: "gpt-6-luna",
      }],
    });
    expect(result.catalogueVerifiedOn).toBe("2026-12-16");
    expect(result.currentMonthlyCost).toBeGreaterThan(0);
    expect(result.pricingSources.length).toBeGreaterThan(0);
  });

  it("uses the explicitly selected DeepSeek peak or off-peak rates", () => {
    const deepSeek = makeModel({
      provider: "DeepSeek",
      pricingDetails: {
        offPeak: {
          cacheMissInputPerMillion: 1,
          cacheHitInputPerMillion: 0.2,
          outputPerMillion: 2,
          cacheWritePerMillion: 1,
        },
        peak: {
          cacheMissInputPerMillion: 4,
          cacheHitInputPerMillion: 1,
          outputPerMillion: 8,
          cacheWritePerMillion: 4,
        },
      },
    });
    const models = [deepSeek];
    const tiers = makeTiers(models);
    const result = analyzeWorkloadWithCatalogues(
      { workloadLines: [makeLine({ currentProvider: "DeepSeek" })] },
      makeCatalogue(models),
      tiers,
      { ...noOptimizations, pricingPeriod: "peak" },
    );
    expect(result.currentMonthlyCost).toBe(0.4);
  });

  it("uses peak pricing by default when workload timing is unknown", () => {
    const deepSeek = makeModel({
      provider: "DeepSeek",
      pricingDetails: {
        offPeak: {
          cacheMissInputPerMillion: 1,
          cacheHitInputPerMillion: 0.2,
          outputPerMillion: 2,
          cacheWritePerMillion: 1,
        },
        peak: {
          cacheMissInputPerMillion: 4,
          cacheHitInputPerMillion: 1,
          outputPerMillion: 8,
          cacheWritePerMillion: 4,
        },
      },
    });
    const result = analyze(
      [makeLine({ currentProvider: "DeepSeek" })],
      [deepSeek],
    );
    expect(result.currentMonthlyCost).toBe(0.4);
  });

  it("does not combine batch and caching on the same request share", () => {
    const model = makeModel({
      batch: "supported",
      caching: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: 5,
        batchOutputPerMillion: 10,
      },
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0.1,
        cacheWriteDurations: { "30mPerMillion": 2 },
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50, batchableRequestPercentage: 50 })],
      [model],
    );
    expect(result.optimizedMonthlyCost).toBeCloseTo(0.7255125, 9);
    expect(result.strategyBreakdown.find((item) => item.strategy === "batch-processing")?.applied).toBe(true);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied).toBe(true);
  });

  it("does not use a cache when the estimated prefix is shorter than its minimum", () => {
    const model = makeModel({
      caching: "supported",
      pricingDetails: {
        minimumCacheablePrefixTokens: 600,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0,
        cacheWriteDurations: { "30mPerMillion": 2 },
      },
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [model],
    );
    expect(result.warnings.join(" ")).toMatch(/below the verified minimum/);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied).toBe(false);
  });

  it("refuses caching when cache storage pricing is absent", () => {
    const model = makeModel({
      caching: "supported",
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheWriteDurations: { "30mPerMillion": 2 },
      },
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [model],
    );
    expect(result.warnings.join(" ")).toMatch(/storage charges are unknown or incomplete/);
  });

  it("requires a verified cache-write duration covering the configured retention", () => {
    const model = makeModel({
      caching: "supported",
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0,
        cacheWriteDurations: { "5mPerMillion": 2 },
      },
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [model],
      {},
      { cacheRetentionHours: 0.25 },
    );
    expect(result.warnings.join(" ")).toMatch(/no verified cache-write duration covers/);
  });

  it("ignores cache-write durations whose prices are explicitly null", () => {
    const model = makeModel({
      caching: "supported",
      pricingDetails: {
        minimumCacheablePrefixTokens: 100,
        cacheWriteBilling: "duration-priced",
        cacheStoragePricing: "per-token-hour",
        cacheStorageCostPerMillionPerHour: 0,
        cacheWriteDurations: { "30mPerMillion": null },
      },
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: 1,
        cacheWritePerMillion: 2,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    const result = run(
      [makeLine({ repeatedPromptPrefixPercentage: 50 })],
      [model],
    );
    expect(result.warnings.join(" ")).toMatch(/no verified cache-write duration covers/);
  });

  it("skips batch prices that do not cover a higher context tier", () => {
    const model = makeModel({
      batch: "supported",
      pricing: {
        inputPerMillion: 10,
        outputPerMillion: 20,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: 5,
        batchOutputPerMillion: 10,
      },
      pricingDetails: {
        contextThresholds: [
          {
            maximumInputTokens: 500,
            inputPerMillion: 10,
            outputPerMillion: 20,
            cacheReadPerMillion: null,
          },
          {
            minimumInputTokens: 501,
            inputPerMillion: 20,
            outputPerMillion: 40,
            cacheReadPerMillion: null,
          },
        ],
      },
    });
    const result = run(
      [makeLine({ averageInputTokens: 600, batchableRequestPercentage: 100 })],
      [model],
    );
    expect(result.warnings.join(" ")).toMatch(/applicable conditions are incomplete/);
    expect(result.strategyBreakdown.find((item) => item.strategy === "batch-processing")?.applied).toBe(false);
  });

  it("rejects invalid optimization assumptions rather than producing a result", () => {
    expect(() => run(
      [makeLine()],
      [makeModel()],
      {},
      { routingEligibleShare: 1.1 },
    )).toThrow(CostEngineError);
  });
});
