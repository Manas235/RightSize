import { describe, expect, it } from "vitest";
import modelsJson from "../src/data/models.json";
import tiersJson from "../src/data/model-tiers.json";
import {
  modelTierCatalogueSchema,
  pricingCatalogueSchema,
  validateCataloguePair,
  validateWorkloadAgainstCatalogue,
  workloadInputSchema,
  isProductionModel,
} from "../src/lib/schemas";

const validWorkload = {
  workloadLines: [
    {
      id: "workload-1",
      workloadName: "Support tickets",
      currentProvider: "OpenAI",
      currentModel: "gpt-6-luna",
      monthlyRequests: 100000,
      averageInputTokens: 800,
      averageOutputTokens: 300,
      taskType: "classification-extraction",
      qualityRequirement: "cheapest-that-works",
      repeatedPromptPrefixPercentage: 40,
      batchableRequestPercentage: 25,
    },
  ],
};

describe("pricing catalogue validation", () => {
  it("accepts the corrected production catalogue", () => {
    expect(pricingCatalogueSchema.safeParse(modelsJson).success).toBe(true);
  });

  it("accepts the corrected tier catalogue", () => {
    expect(modelTierCatalogueSchema.safeParse(tiersJson).success).toBe(true);
  });

  it("matches every model ID between pricing and tier catalogues", () => {
    expect(validateCataloguePair(modelsJson, tiersJson).success).toBe(true);
  });

  it("rejects duplicate model identifiers", () => {
    const duplicate = structuredClone(modelsJson);
    duplicate.models.push(structuredClone(duplicate.models[0]));
    expect(pricingCatalogueSchema.safeParse(duplicate).success).toBe(false);
  });

  it("rejects mismatched model and tier IDs", () => {
    const mismatchedTiers = structuredClone(tiersJson) as unknown as {
      models: Record<string, unknown>;
      [key: string]: unknown;
    };
    Reflect.deleteProperty(mismatchedTiers.models, "gpt-6-luna");
    mismatchedTiers.models["not-in-pricing"] = structuredClone(
      (tiersJson.models as Record<string, unknown>)["gpt-6.3-astra"],
    );
    expect(validateCataloguePair(modelsJson, mismatchedTiers).success).toBe(false);
  });

  it("rejects negative and NaN pricing values", () => {
    const negative = structuredClone(modelsJson);
    negative.models[0].pricing.inputPerMillion = -1;
    expect(pricingCatalogueSchema.safeParse(negative).success).toBe(false);

    const nonFinite = structuredClone(modelsJson);
    nonFinite.models[0].pricing.outputPerMillion = Number.POSITIVE_INFINITY;
    expect(pricingCatalogueSchema.safeParse(nonFinite).success).toBe(false);
  });

  it("excludes preview models from automatic eligibility", () => {
    const preview = modelsJson.models.find((model) => model.id === "qwen/qwen3.8-27b");
    expect(preview).toBeDefined();
    expect(isProductionModel(preview as never)).toBe(false);
  });
});

describe("workload validation", () => {
  it("accepts a valid workload", () => {
    expect(workloadInputSchema.safeParse(validWorkload).success).toBe(true);
    expect(validateWorkloadAgainstCatalogue(validWorkload, modelsJson).success).toBe(true);
  });

  it("rejects invalid percentage ranges", () => {
    const invalid = structuredClone(validWorkload);
    invalid.workloadLines[0].repeatedPromptPrefixPercentage = 101;
    invalid.workloadLines[0].batchableRequestPercentage = -1;
    expect(workloadInputSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects invalid monthly and token counts", () => {
    const invalid = structuredClone(validWorkload);
    invalid.workloadLines[0].monthlyRequests = -1;
    invalid.workloadLines[0].averageInputTokens = Number.NaN;
    expect(workloadInputSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects unknown models", () => {
    const invalid = structuredClone(validWorkload);
    invalid.workloadLines[0].currentModel = "unknown-model";
    expect(validateWorkloadAgainstCatalogue(invalid, modelsJson).success).toBe(false);
  });

  it("rejects mismatched provider-model combinations", () => {
    const invalid = structuredClone(validWorkload);
    invalid.workloadLines[0].currentProvider = "Anthropic";
    expect(validateWorkloadAgainstCatalogue(invalid, modelsJson).success).toBe(false);
  });

  it("rejects empty workload arrays", () => {
    expect(workloadInputSchema.safeParse({ workloadLines: [] }).success).toBe(false);
  });
});
