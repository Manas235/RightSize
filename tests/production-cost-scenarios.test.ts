import { describe, expect, it } from "vitest";
import {
  analyzeWorkload,
  analyzeWorkloadWithCatalogues,
} from "../src/lib/engine";
import modelTierCatalogue from "../src/data/model-tiers.json";
import modelsCatalogue from "../src/data/models.json";
import type { WorkloadLine } from "../src/lib/schemas";
import { makeLine } from "./fixtures/cost-models";

const productionScenarios: WorkloadLine[] = [
  makeLine({
    id: "frontier-coding",
    workloadName: "Hypothetical frontier coding",
    currentProvider: "OpenAI",
    currentModel: "gpt-6.3-astra",
    monthlyRequests: 1_200,
    averageInputTokens: 4_000,
    averageOutputTokens: 1_000,
    taskType: "code-generation",
    qualityRequirement: "frontier",
  }),
  makeLine({
    id: "good-enough-summarization",
    workloadName: "Hypothetical good-enough summarization",
    currentProvider: "Anthropic",
    currentModel: "claude-fable-5-2",
    monthlyRequests: 10_000,
    averageInputTokens: 5_000,
    averageOutputTokens: 800,
    taskType: "summarisation",
    qualityRequirement: "good-enough",
  }),
  makeLine({
    id: "high-volume-classification",
    workloadName: "Hypothetical high-volume classification",
    currentProvider: "Anthropic",
    currentModel: "claude-fable-5-2",
    monthlyRequests: 100_000,
    averageInputTokens: 500,
    averageOutputTokens: 100,
    taskType: "classification-extraction",
    qualityRequirement: "cheapest-that-works",
  }),
  makeLine({
    id: "repeated-prefixes",
    workloadName: "Hypothetical repeated-prefix workload",
    currentProvider: "Google Gemini",
    currentModel: "gemini-4-carbon",
    monthlyRequests: 25_000,
    averageInputTokens: 10_000,
    averageOutputTokens: 1_000,
    taskType: "classification-extraction",
    qualityRequirement: "frontier",
    repeatedPromptPrefixPercentage: 80,
  }),
  makeLine({
    id: "high-batchability",
    workloadName: "Hypothetical high-batchability workload",
    currentProvider: "Google Gemini",
    currentModel: "gemini-4-carbon",
    monthlyRequests: 50_000,
    averageInputTokens: 1_000,
    averageOutputTokens: 100,
    taskType: "classification-extraction",
    qualityRequirement: "frontier",
    batchableRequestPercentage: 100,
  }),
  makeLine({
    id: "deepseek-peak",
    workloadName: "Hypothetical DeepSeek peak-period workload",
    currentProvider: "DeepSeek",
    currentModel: "deepseek-flash",
    monthlyRequests: 20_000,
    averageInputTokens: 1_200,
    averageOutputTokens: 200,
    taskType: "classification-extraction",
    qualityRequirement: "good-enough",
  }),
];

describe("production catalogue audit scenarios", () => {
  it("calculates representative workloads from verified catalogue prices", () => {
    const result = analyzeWorkload({ workloadLines: productionScenarios });
    const byId = Object.fromEntries(
      result.workloadBreakdown.map((workload) => [workload.workloadId, workload]),
    );

    expect(result.catalogueVerifiedOn).toBe("2026-12-16");
    expect(result.currentMonthlyCost).toBeCloseTo(3_418.4, 8);
    expect(byId["frontier-coding"].currentMonthlyCost).toBeCloseTo(86.4, 8);
    expect(byId["good-enough-summarization"].currentMonthlyCost).toBeCloseTo(720, 8);
    expect(byId["high-volume-classification"].currentMonthlyCost).toBeCloseTo(800, 8);
    expect(byId["repeated-prefixes"].currentMonthlyCost).toBeCloseTo(1_500, 8);
    expect(byId["high-batchability"].currentMonthlyCost).toBeCloseTo(300, 8);
    expect(byId["deepseek-peak"].currentMonthlyCost).toBeCloseTo(12, 8);
    expect(byId["frontier-coding"].reasoning.join(" ")).toMatch(/standalone Meterline/);
    expect(byId["good-enough-summarization"].reasoning.join(" ")).toMatch(/full-workload replacement/);
    expect(byId["high-volume-classification"].reasoning.join(" ")).toMatch(/full-workload replacement/);
    expect(byId["repeated-prefixes"].reasoning.join(" ")).toMatch(/standalone Meterline/);
    expect(byId["repeated-prefixes"].warnings.join(" ")).not.toMatch(/No lower-cost.*caching plan/);
    expect(byId["high-batchability"].reasoning.join(" ")).toMatch(/Verified batch rates/);
    expect(byId["deepseek-peak"].reasoning.join(" ")).toMatch(/standalone Meterline/);

    const cacheOnly = analyzeWorkload(
      { workloadLines: [productionScenarios[3]] },
      { meterlineDiscountPercent: 0 },
    );
    expect(cacheOnly.workloadBreakdown[0].optimizedMonthlyCost).toBeCloseTo(1_424, 8);
    expect(cacheOnly.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied)
      .toBe(true);

  });

  it("uses the production OpenAI long-context input, read, and write rates", () => {
    const result = analyzeWorkload(
      {
        workloadLines: [{
          ...productionScenarios[0],
          id: "openai-long-context",
          workloadName: "Hypothetical OpenAI long-context workload",
          monthlyRequests: 100,
          averageInputTokens: 300_000,
          averageOutputTokens: 100,
          repeatedPromptPrefixPercentage: 100,
        }],
      },
      { meterlineDiscountPercent: 0 },
    );
    expect(result.currentMonthlyCost).toBeCloseTo(480.6, 8);
    expect(result.optimizedMonthlyCost).toBeCloseTo(436.2, 8);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied)
      .toBe(true);
  });

  it("uses the production high-context Anthropic cache-read and write rates", () => {
    const haiku = modelsCatalogue.models.find((model) => model.id === "claude-haiku-5-5");
    const haikuTiers = modelTierCatalogue.models["claude-haiku-5-5"];
    if (!haiku || !haikuTiers) {
      throw new Error("The verified Claude Haiku catalogue records are missing.");
    }
    const result = analyzeWorkloadWithCatalogues(
      {
        workloadLines: [{
          ...productionScenarios[2],
          id: "haiku-over-context-threshold",
          workloadName: "Hypothetical Haiku over-threshold workload",
          currentModel: "claude-haiku-5-5",
          monthlyRequests: 100,
          averageInputTokens: 150_000,
          averageOutputTokens: 0,
          repeatedPromptPrefixPercentage: 100,
        }],
      },
      {
        ...modelsCatalogue,
        providers: ["Anthropic"],
        models: [haiku],
      },
      {
        ...modelTierCatalogue,
        models: { "claude-haiku-5-5": haikuTiers },
      },
      { meterlineDiscountPercent: 0 },
    );
    expect(result.currentMonthlyCost).toBeCloseTo(7.5, 8);
    expect(result.optimizedMonthlyCost).toBeCloseTo(6.9, 8);
    expect(result.strategyBreakdown.find((item) => item.strategy === "prompt-caching")?.applied)
      .toBe(true);

    const batchResult = analyzeWorkloadWithCatalogues(
      {
        workloadLines: [{
          ...productionScenarios[2],
          id: "haiku-over-context-batch",
          workloadName: "Hypothetical Haiku over-threshold batch workload",
          currentModel: "claude-haiku-5-5",
          monthlyRequests: 100,
          averageInputTokens: 150_000,
          averageOutputTokens: 0,
          batchableRequestPercentage: 100,
        }],
      },
      {
        ...modelsCatalogue,
        providers: ["Anthropic"],
        models: [haiku],
      },
      {
        ...modelTierCatalogue,
        models: { "claude-haiku-5-5": haikuTiers },
      },
      { meterlineDiscountPercent: 0 },
    );
    expect(batchResult.currentMonthlyCost).toBeCloseTo(7.5, 8);
    expect(batchResult.optimizedMonthlyCost).toBeCloseTo(3.75, 8);
    expect(batchResult.strategyBreakdown.find((item) => item.strategy === "batch-processing")?.applied)
      .toBe(true);
  });
});
