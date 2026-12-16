import { z } from "zod";
import { LLM_PROVIDERS } from "../types/model";

export const finiteNonNegativeNumber = z.number().finite().nonnegative();
export const nullableFiniteNonNegativeNumber = finiteNonNegativeNumber.nullable();
export const positiveInteger = z.number().finite().int().positive();
export const nullablePositiveInteger = positiveInteger.nullable();
export const percentage = z.number().finite().min(0).max(100);

export const providerSchema = z.enum(LLM_PROVIDERS);
export const modelCategorySchema = z.enum(["Flagship", "Mid-tier", "Smallest"]);
export const modelLifecycleSchema = z.enum(["production", "preview"]);
export const featureAvailabilitySchema = z.enum(["supported", "unsupported", "unverified"]);

export const taskTypeSchema = z.enum([
  "chat",
  "classification-extraction",
  "summarisation",
  "code-generation",
  "rag-question-answering",
  "agentic-multi-step",
]);

export const qualityRequirementSchema = z.enum([
  "frontier",
  "good-enough",
  "cheapest-that-works",
]);

export const standardTokenPricingSchema = z.object({
  inputPerMillion: finiteNonNegativeNumber,
  outputPerMillion: finiteNonNegativeNumber,
  cacheReadPerMillion: nullableFiniteNonNegativeNumber,
  cacheWritePerMillion: nullableFiniteNonNegativeNumber,
  batchInputPerMillion: nullableFiniteNonNegativeNumber,
  batchOutputPerMillion: nullableFiniteNonNegativeNumber,
});

export const contextPricingThresholdSchema = z.object({
  maximumInputTokens: nullablePositiveInteger.optional(),
  minimumInputTokens: nullablePositiveInteger.optional(),
  inputPerMillion: finiteNonNegativeNumber,
  outputPerMillion: finiteNonNegativeNumber,
  cacheReadPerMillion: nullableFiniteNonNegativeNumber,
}).refine(
  (threshold) =>
    threshold.maximumInputTokens == null ||
    threshold.minimumInputTokens == null ||
    threshold.minimumInputTokens <= threshold.maximumInputTokens,
  "Context thresholds must be ordered.",
);

export const peakOffPeakPricingSchema = z.object({
  cacheMissInputPerMillion: finiteNonNegativeNumber,
  cacheHitInputPerMillion: finiteNonNegativeNumber,
  outputPerMillion: finiteNonNegativeNumber,
  cacheWritePerMillion: finiteNonNegativeNumber,
});

export const cacheReadWritePricingSchema = z.object({
  cacheWriteDurations: z.record(z.string(), finiteNonNegativeNumber).optional(),
  cacheReadPerMillion: nullableFiniteNonNegativeNumber.optional(),
  cacheWritePerMillion: nullableFiniteNonNegativeNumber.optional(),
  minimumCacheablePrefixTokens: nullablePositiveInteger.optional(),
  cacheStorageCostPerMillionPerHour: nullableFiniteNonNegativeNumber.optional(),
  cacheStorageCost: nullableFiniteNonNegativeNumber.optional(),
  cacheMode: z.enum(["implicit-only", "implicit-and-explicit"]).optional(),
});

export const batchPricingSchema = z.object({
  batchInputPerMillion: nullableFiniteNonNegativeNumber.optional(),
  batchOutputPerMillion: nullableFiniteNonNegativeNumber.optional(),
  batchCacheReadPerMillion: nullableFiniteNonNegativeNumber.optional(),
  batchDiscountPercent: percentage.optional(),
});

export const regionalPricingSchema = z.object({
  regionalSurchargePercent: percentage.nullable().optional(),
});

export const structuredPricingDetailsSchema = z.object({
  contextThresholds: z.array(contextPricingThresholdSchema).optional(),
  cacheWriteDurations: z.record(z.string(), finiteNonNegativeNumber).optional(),
  minimumCacheablePrefixTokens: nullablePositiveInteger.optional(),
  batchCacheReadPerMillion: nullableFiniteNonNegativeNumber.optional(),
  regionalSurchargePercent: percentage.nullable().optional(),
  cacheReadPerMillion: nullableFiniteNonNegativeNumber.optional(),
  batchDiscountPercent: percentage.optional(),
  cacheMode: z.enum(["implicit-only", "implicit-and-explicit"]).optional(),
  cacheWritePerMillion: nullableFiniteNonNegativeNumber.optional(),
  cacheStorageCost: nullableFiniteNonNegativeNumber.optional(),
  cacheStorageCostPerMillionPerHour: nullableFiniteNonNegativeNumber.optional(),
  batchInputPerMillion: nullableFiniteNonNegativeNumber.optional(),
  batchOutputPerMillion: nullableFiniteNonNegativeNumber.optional(),
  cachePricing: z.null().optional(),
  batchPricing: z.null().optional(),
  peakHoursUtc: z.string().trim().min(1).optional(),
  offPeak: peakOffPeakPricingSchema.optional(),
  peak: peakOffPeakPricingSchema.optional(),
});

export const modelRecordSchema = z.object({
  id: z.string().trim().min(1).max(160),
  provider: providerSchema,
  officialName: z.string().trim().min(1).max(160),
  category: modelCategorySchema,
  pricing: standardTokenPricingSchema,
  contextWindow: nullablePositiveInteger,
  maximumInputTokens: nullablePositiveInteger.optional(),
  maximumOutputTokens: nullablePositiveInteger,
  maximumOutputTokensWithLongDecode: nullablePositiveInteger.optional(),
  caching: featureAvailabilitySchema,
  batch: featureAvailabilitySchema,
  pricingRestrictions: z.string().trim().min(1).max(1000),
  lifecycle: modelLifecycleSchema,
  pricingDetails: structuredPricingDetailsSchema.nullable().optional(),
  pricingSource: z.url(),
  documentationSource: z.url(),
  verificationDate: z.iso.date(),
});

export const pricingCatalogueSchema = z.object({
  catalogVersion: z.iso.date(),
  verifiedOn: z.iso.date(),
  currency: z.literal("USD"),
  priceUnit: z.literal("per million tokens"),
  pricingSemantics: z.object({
    cacheHitRate: z.string(),
    cacheEstimateInputs: z.string(),
    batchCache: z.string(),
    regionalSurcharge: z.string(),
  }),
  providers: z.array(providerSchema).min(1),
  models: z.array(modelRecordSchema).min(1),
}).superRefine((catalogue, context) => {
  const ids = new Set<string>();
  for (const [index, model] of catalogue.models.entries()) {
    if (ids.has(model.id)) {
      context.addIssue({
        code: "custom",
        path: ["models", index, "id"],
        message: `Duplicate model identifier: ${model.id}`,
      });
    }
    ids.add(model.id);
    if (!catalogue.providers.includes(model.provider)) {
      context.addIssue({
        code: "custom",
        path: ["models", index, "provider"],
        message: `Provider ${model.provider} is not declared in the catalogue provider list`,
      });
    }
  }
});

export const taskQualityTierSchema = z.object({
  chat: qualityRequirementSchema,
  "classification-extraction": qualityRequirementSchema,
  summarisation: qualityRequirementSchema,
  "code-generation": qualityRequirementSchema,
  "rag-question-answering": qualityRequirementSchema,
  "agentic-multi-step": qualityRequirementSchema,
});

export const tierEvidenceSchema = taskQualityTierSchema.extend({
  evidenceType: z.enum(["provider-documentation", "public-benchmark", "engineering-judgment"]),
  evidence: z.string().trim().min(1).max(3000),
  evidenceSources: z.partialRecord(taskTypeSchema, z.array(z.url())).optional(),
});

export const modelTierCatalogueSchema = z.object({
  verifiedOn: z.iso.date(),
  qualityLevels: z.tuple([
    z.literal("frontier"),
    z.literal("good-enough"),
    z.literal("cheapest-that-works"),
  ]),
  taskTypes: z.tuple([
    z.literal("chat"),
    z.literal("classification-extraction"),
    z.literal("summarisation"),
    z.literal("code-generation"),
    z.literal("rag-question-answering"),
    z.literal("agentic-multi-step"),
  ]),
  methodology: z.string().trim().min(1),
  models: z.record(z.string().min(1), tierEvidenceSchema),
});

export function validateCataloguePair(
  catalogue: unknown,
  tierCatalogue: unknown,
) {
  const catalogueResult = pricingCatalogueSchema.safeParse(catalogue);
  if (!catalogueResult.success) {
    return catalogueResult;
  }

  const tierResult = modelTierCatalogueSchema.safeParse(tierCatalogue);
  if (!tierResult.success) {
    return tierResult;
  }

  const modelIds = new Set(catalogueResult.data.models.map((model) => model.id));
  const tierIds = new Set(Object.keys(tierResult.data.models));
  const missingTierIds = [...modelIds].filter((id) => !tierIds.has(id));
  const extraTierIds = [...tierIds].filter((id) => !modelIds.has(id));

  if (missingTierIds.length > 0 || extraTierIds.length > 0) {
    return z.never().safeParse({
      missingTierIds,
      extraTierIds,
    });
  }

  return z.object({
    catalogue: pricingCatalogueSchema,
    tiers: modelTierCatalogueSchema,
  }).safeParse({
    catalogue: catalogueResult.data,
    tiers: tierResult.data,
  });
}

export const workloadLineSchema = z.object({
  id: z.string().trim().min(1).max(160),
  workloadName: z.string().trim().min(1).max(120),
  currentProvider: providerSchema,
  currentModel: z.string().trim().min(1).max(160),
  monthlyRequests: z.number().finite().int().min(0).max(1_000_000_000),
  averageInputTokens: z.number().finite().int().min(0).max(10_000_000),
  averageOutputTokens: z.number().finite().int().min(0).max(10_000_000),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPromptPrefixPercentage: percentage,
  batchableRequestPercentage: percentage,
});

export const workloadInputSchema = z.object({
  workloadLines: z.array(workloadLineSchema).min(1).max(100),
});

export type WorkloadLine = z.infer<typeof workloadLineSchema>;
export type WorkloadInput = z.infer<typeof workloadInputSchema>;
export type PricingCatalogue = z.infer<typeof pricingCatalogueSchema>;
export type ModelTierCatalogue = z.infer<typeof modelTierCatalogueSchema>;
export type ModelRecord = z.infer<typeof modelRecordSchema>;

export function isProductionModel(model: ModelRecord): boolean {
  return model.lifecycle === "production";
}

export function validateWorkloadAgainstCatalogue(
  input: unknown,
  catalogue: unknown,
) {
  const workloadResult = workloadInputSchema.safeParse(input);
  if (!workloadResult.success) {
    return workloadResult;
  }

  const catalogueResult = pricingCatalogueSchema.safeParse(catalogue);
  if (!catalogueResult.success) {
    return catalogueResult;
  }

  const models = new Map(catalogueResult.data.models.map((model) => [model.id, model]));
  const issues: Array<{ code: "custom"; path: Array<string | number>; message: string }> = [];

  workloadResult.data.workloadLines.forEach((line, index) => {
    const model = models.get(line.currentModel);
    if (!model) {
      issues.push({
        code: "custom",
        path: ["workloadLines", index, "currentModel"],
        message: `Unknown model identifier: ${line.currentModel}`,
      });
    } else if (model.provider !== line.currentProvider) {
      issues.push({
        code: "custom",
        path: ["workloadLines", index, "currentProvider"],
        message: `Model ${line.currentModel} belongs to ${model.provider}, not ${line.currentProvider}`,
      });
    }
  });

  if (issues.length > 0) {
    return z.never().safeParse(issues);
  }

  return z.object({ workloadLines: z.array(workloadLineSchema) }).safeParse(workloadResult.data);
}
