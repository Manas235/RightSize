export const LLM_PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral AI",
  "DeepSeek",
  "Groq",
  "Together AI",
] as const;

export type LLMProvider = (typeof LLM_PROVIDERS)[number];

export type ModelCategory = "Flagship" | "Mid-tier" | "Smallest";
export type ModelLifecycle = "production" | "preview";
export type FeatureAvailability = "supported" | "unsupported" | "unverified";

export type StandardTokenPricing = {
  inputPerMillion: number | null;
  outputPerMillion: number | null;
  cacheReadPerMillion: number | null;
  cacheWritePerMillion: number | null;
  batchInputPerMillion: number | null;
  batchOutputPerMillion: number | null;
};

export type ContextPricingThreshold = {
  maximumInputTokens?: number | null;
  minimumInputTokens?: number | null;
  inputPerMillion: number | null;
  outputPerMillion: number | null;
  cacheReadPerMillion: number | null;
};

export type PeakOffPeakPricing = {
  cacheMissInputPerMillion: number | null;
  cacheHitInputPerMillion: number | null;
  outputPerMillion: number | null;
  cacheWritePerMillion: number | null;
};

export type CacheReadWritePricing = {
  cacheWriteDurations?: Record<string, number | null>;
  cacheReadPerMillion?: number | null;
  cacheWritePerMillion?: number | null;
  minimumCacheablePrefixTokens?: number | null;
  cacheStorageCostPerMillionPerHour?: number | null;
  cacheStorageCost?: number | null;
  cacheMode?: "implicit-only" | "implicit-and-explicit";
  cacheWriteBilling?: "duration-priced" | "standard-input-rate" | "unverified";
  cacheStoragePricing?: "not-separately-billed" | "per-token-hour" | "unverified";
};

export type BatchPricing = {
  batchInputPerMillion?: number | null;
  batchOutputPerMillion?: number | null;
  batchCacheReadPerMillion?: number | null;
  batchDiscountPercent?: number | null;
};

export type RegionalPricingRestriction = {
  regionalSurchargePercent?: number | null;
};

export type ContextDependentPricing = {
  contextThresholds?: ContextPricingThreshold[];
};

export type StructuredPricingDetails = CacheReadWritePricing &
  BatchPricing &
  RegionalPricingRestriction &
  ContextDependentPricing & {
    cachePricing?: null;
    batchPricing?: null;
    peakHoursUtc?: string;
    offPeak?: PeakOffPeakPricing;
    peak?: PeakOffPeakPricing;
  };

export type ModelRecord = {
  id: string;
  provider: LLMProvider;
  officialName: string;
  category: ModelCategory;
  pricing: StandardTokenPricing;
  contextWindow: number | null;
  maximumInputTokens: number | null;
  maximumOutputTokens: number | null;
  maximumOutputTokensWithLongDecode: number | null;
  caching: FeatureAvailability;
  batch: FeatureAvailability;
  pricingRestrictions: string;
  lifecycle: ModelLifecycle;
  pricingDetails: StructuredPricingDetails | null;
  pricingSource: string;
  documentationSource: string;
  verificationDate: string;
};

export type TaskType =
  | "chat"
  | "classification-extraction"
  | "summarisation"
  | "code-generation"
  | "rag-question-answering"
  | "agentic-multi-step";

export type QualityRequirement = "frontier" | "good-enough" | "cheapest-that-works";

export type TaskQualityTier = Record<TaskType, QualityRequirement>;

export type TierEvidence = TaskQualityTier & {
  evidenceType: "provider-documentation" | "public-benchmark" | "engineering-judgment";
  evidence: string;
  evidenceSources?: Partial<Record<TaskType, string[]>>;
};
