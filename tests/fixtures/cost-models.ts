import type {
  ModelRecord,
  ModelTierCatalogue,
  PricingCatalogue,
  WorkloadLine,
} from "../../src/lib/schemas";
import type { TaskType } from "../../src/types/model";
import {
  analyzeWorkloadWithCatalogues,
  type CostAnalysisOptions,
} from "../../src/lib/engine";

const TASKS: TaskType[] = [
  "chat",
  "classification-extraction",
  "summarisation",
  "code-generation",
  "rag-question-answering",
  "agentic-multi-step",
];

export function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "workload-1",
    workloadName: "Synthetic workload",
    currentProvider: "OpenAI",
    currentModel: "base-model",
    monthlyRequests: 100,
    averageInputTokens: 1000,
    averageOutputTokens: 0,
    taskType: "chat",
    qualityRequirement: "good-enough",
    repeatedPromptPrefixPercentage: 0,
    batchableRequestPercentage: 0,
    ...overrides,
  };
}

export function makeModel(overrides: Partial<ModelRecord> = {}): ModelRecord {
  return {
    id: "base-model",
    provider: "OpenAI",
    officialName: "Synthetic Base",
    category: "Flagship",
    pricing: {
      inputPerMillion: 10,
      outputPerMillion: 20,
      cacheReadPerMillion: null,
      cacheWritePerMillion: null,
      batchInputPerMillion: null,
      batchOutputPerMillion: null,
    },
    contextWindow: 100_000,
    maximumInputTokens: 90_000,
    maximumOutputTokens: 10_000,
    caching: "unsupported",
    batch: "unsupported",
    pricingRestrictions: "Synthetic test fixture; not provider pricing.",
    lifecycle: "production",
    pricingDetails: null,
    pricingSource: "https://example.com/pricing",
    documentationSource: "https://example.com/docs",
    verificationDate: "2026-12-16",
    ...overrides,
  };
}

export function makeCatalogue(
  models: ModelRecord[] = [makeModel()],
): PricingCatalogue {
  return {
    catalogVersion: "2026-12-16",
    verifiedOn: "2026-12-16",
    currency: "USD",
    priceUnit: "per million tokens",
    pricingSemantics: {
      cacheHitRate: "Test-only fixture.",
      cacheEstimateInputs: "Test-only fixture.",
      batchCache: "Test-only fixture.",
      regionalSurcharge: "Test-only fixture.",
    },
    providers: [...new Set(models.map((model) => model.provider))],
    models,
  };
}

export function makeTiers(
  models: ModelRecord[],
  overrides: Record<string, Partial<Record<TaskType, "frontier" | "good-enough" | "cheapest-that-works">>> = {},
): ModelTierCatalogue {
  return {
    verifiedOn: "2026-12-16",
    qualityLevels: ["frontier", "good-enough", "cheapest-that-works"],
    taskTypes: TASKS,
    methodology: "Synthetic test data only.",
    models: Object.fromEntries(models.map((model) => [
      model.id,
      {
        ...Object.fromEntries(TASKS.map((task) => [task, "good-enough"])),
        ...overrides[model.id],
        evidenceType: "engineering-judgment",
        evidence: "Synthetic test fixture.",
      },
    ])),
  } as ModelTierCatalogue;
}

export function analyze(
  lines: WorkloadLine[],
  models: ModelRecord[],
  tierOverrides: Record<string, Partial<Record<TaskType, "frontier" | "good-enough" | "cheapest-that-works">>> = {},
  options: CostAnalysisOptions = {},
) {
  return analyzeWorkloadWithCatalogues(
    { workloadLines: lines },
    makeCatalogue(models),
    makeTiers(models, tierOverrides),
    { meterlineDiscountPercent: 0, ...options },
  );
}
