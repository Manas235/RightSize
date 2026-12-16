import type {
  ModelRecord,
  ModelTierCatalogue,
  PricingCatalogue,
  WorkloadInput,
  WorkloadLine,
} from "../schemas";
import type {
  AnalysisResult,
  Recommendation,
  SelectedModel,
  SelectedPlanType,
  CostBreakdown,
} from "../../types/analysis";
import type { QualityRequirement, TaskType } from "../../types/model";

export type EngineInputs = {
  workload: WorkloadInput;
  catalogue: PricingCatalogue;
  tiers: ModelTierCatalogue;
};

export type EngineOptions = {
  routingEligibleShare: number;
  cacheHitRateOnRepeatedPrefix: number;
  cacheWriteRateOnRepeatedPrefix: number;
  cacheRetentionHours: number;
  meterlineDiscountPercent: number;
  pricingPeriod: "peak" | "offPeak";
};

export const DEFAULT_ENGINE_OPTIONS: EngineOptions = {
  routingEligibleShare: 0.25,
  cacheHitRateOnRepeatedPrefix: 0.1,
  cacheWriteRateOnRepeatedPrefix: 0.01,
  cacheRetentionHours: 0.25,
  meterlineDiscountPercent: 20,
  pricingPeriod: "peak",
};

export const QUALITY_RANK: Record<QualityRequirement, number> = {
  "cheapest-that-works": 0,
  "good-enough": 1,
  frontier: 2,
};

export const TOKENS_PER_MILLION = 1_000_000;

export class CostEngineError extends Error {
  readonly code:
    | "INVALID_INPUT"
    | "CATALOGUE_INVALID"
    | "PRICING_UNAVAILABLE"
    | "LIMIT_EXCEEDED";

  constructor(
    code: CostEngineError["code"],
    message: string,
  ) {
    super(message);
    this.name = "CostEngineError";
    this.code = code;
  }
}

export type UnitPrices = {
  input: number;
  output: number;
  cacheRead: number | null;
  cacheWrite: number | null;
  cacheWriteDurations?: Record<string, number | null>;
};

export type ModelAllocation = {
  model: ModelRecord;
  requestShare: number;
};

export type Candidate = {
  model: ModelRecord;
  qualityTier: QualityRequirement;
  monthlyCost: number;
};

export type WorkloadPlan = {
  line: WorkloadLine;
  selectedPlan: SelectedPlanType;
  selectedModels: SelectedModel[];
  baselineCost: number;
  optimizedCost: number;
  recommendations: Recommendation[];
  reasoning: string[];
  warnings: string[];
  pricingSources: string[];
  strategySavings: Record<string, number>;
  strategiesApplied: Set<string>;
};

export function getModel(
  catalogue: PricingCatalogue,
  modelId: string,
): ModelRecord | undefined {
  return catalogue.models.find((model) => model.id === modelId);
}

export function modelQuality(
  tiers: ModelTierCatalogue,
  modelId: string,
  taskType: TaskType,
): QualityRequirement | undefined {
  return tiers.models[modelId]?.[taskType];
}

export function costForTokens(
  tokens: number,
  pricePerMillion: number,
): number {
  const cost = (tokens * pricePerMillion) / TOKENS_PER_MILLION;
  return assertFiniteCost(cost, "Token cost");
}

export function assertFiniteCost(cost: number, label: string): number {
  if (!Number.isFinite(cost) || cost < 0) {
    throw new CostEngineError(
      "PRICING_UNAVAILABLE",
      `${label} exceeds the finite calculation range.`,
    );
  }
  return cost;
}

export function workloadTokens(
  line: WorkloadLine,
): { input: number; output: number } {
  return {
    input: line.monthlyRequests * line.averageInputTokens,
    output: line.monthlyRequests * line.averageOutputTokens,
  };
}

export function pricesForModel(
  model: ModelRecord,
  line: WorkloadLine,
  pricingPeriod: EngineOptions["pricingPeriod"],
): UnitPrices {
  const details = model.pricingDetails;
  const thresholds = details?.contextThresholds;
  let input = model.pricing.inputPerMillion;
  let output = model.pricing.outputPerMillion;
  let cacheRead = model.pricing.cacheReadPerMillion;
  let cacheWrite = model.pricing.cacheWritePerMillion;
  let cacheWriteDurations = details?.cacheWriteDurations;

  if (details?.cacheReadPerMillion !== undefined) {
    cacheRead = details.cacheReadPerMillion;
  }
  if (details?.cacheWritePerMillion !== undefined) {
    cacheWrite = details.cacheWritePerMillion;
  }

  if (thresholds?.length) {
    const threshold = thresholds.find((item) =>
      (item.minimumInputTokens == null || line.averageInputTokens >= item.minimumInputTokens) &&
      (item.maximumInputTokens == null || line.averageInputTokens <= item.maximumInputTokens),
    );
    if (!threshold) {
      throw new CostEngineError(
        "PRICING_UNAVAILABLE",
        `No verified context pricing applies to ${model.officialName} at ${line.averageInputTokens} average input tokens.`,
      );
    }
    input = threshold.inputPerMillion;
    output = threshold.outputPerMillion;
    cacheRead = threshold.cacheReadPerMillion;
    cacheWriteDurations = threshold.cacheWriteDurations ?? cacheWriteDurations;
  }

  if (details?.peak || details?.offPeak) {
    const period = details[pricingPeriod];
    if (!period) {
      throw new CostEngineError(
        "PRICING_UNAVAILABLE",
        `Verified ${pricingPeriod} prices are unavailable for ${model.officialName}.`,
      );
    }
    input = period.cacheMissInputPerMillion;
    output = period.outputPerMillion;
    cacheRead = period.cacheHitInputPerMillion;
    cacheWrite = period.cacheWritePerMillion;
  }

  if (input == null || output == null) {
    throw new CostEngineError(
      "PRICING_UNAVAILABLE",
      `Verified ${pricingPeriod} input and output prices are incomplete for ${model.officialName}.`,
    );
  }

  return { input, output, cacheRead, cacheWrite, cacheWriteDurations };
}

export function costForModel(
  model: ModelRecord,
  line: WorkloadLine,
  pricingPeriod: EngineOptions["pricingPeriod"],
  requestShare = 1,
): number {
  const prices = pricesForModel(model, line, pricingPeriod);
  const tokens = workloadTokens(line);
  return assertFiniteCost(
    costForTokens(tokens.input * requestShare, prices.input) +
    costForTokens(tokens.output * requestShare, prices.output),
    `Monthly cost for ${model.officialName}`,
  );
}

export function fitsKnownLimits(model: ModelRecord, line: WorkloadLine): boolean {
  if (
    model.contextWindow == null ||
    model.maximumInputTokens == null ||
    model.maximumOutputTokens == null
  ) {
    return false;
  }
  return (
    line.averageInputTokens <= model.maximumInputTokens &&
    line.averageOutputTokens <= model.maximumOutputTokens &&
    line.averageInputTokens + line.averageOutputTokens <= model.contextWindow
  );
}

export function emptyStrategySavings(): Record<string, number> {
  return {
    "model-replacement": 0,
    "intelligent-routing": 0,
    "batch-processing": 0,
    "prompt-caching": 0,
    "committed-capacity": 0,
  };
}

export function reconcileSavings(
  baseline: number,
  optimized: number,
): number {
  return baseline - optimized;
}

export function buildAnalysisResult(
  plans: WorkloadPlan[],
  catalogue: PricingCatalogue,
  assumptions: string[],
  limitations: string[],
  options: EngineOptions,
): AnalysisResult {
  const currentMonthlyCost = plans.reduce((sum, plan) => sum + plan.baselineCost, 0);
  const optimizedMonthlyCost = plans.reduce((sum, plan) => sum + plan.optimizedCost, 0);
  assertFiniteCost(currentMonthlyCost, "Aggregate baseline cost");
  assertFiniteCost(optimizedMonthlyCost, "Aggregate optimized cost");
  if (optimizedMonthlyCost > currentMonthlyCost) {
    throw new CostEngineError(
      "INVALID_INPUT",
      "Aggregate optimized cost exceeded baseline; no savings result was returned.",
    );
  }
  const monthlySavings = reconcileSavings(currentMonthlyCost, optimizedMonthlyCost);
  assertFiniteCost(monthlySavings, "Aggregate monthly savings");
  assertFiniteCost(monthlySavings * 12, "Annual savings");
  const strategyNames = [
    "model-replacement",
    "intelligent-routing",
    "batch-processing",
    "prompt-caching",
    "committed-capacity",
  ] as const;
  const strategyBreakdown = createStrategyBreakdown(
    strategyNames.map((strategy) => ({
      strategy,
      monthlySavings: plans.reduce(
        (sum, plan) => sum + (plan.strategySavings[strategy] ?? 0),
        0,
      ),
      applied: plans.some((plan) => plan.strategiesApplied.has(strategy)),
    })),
    options,
  );
  const totalContributions = strategyBreakdown.reduce((sum, item) => sum + item.monthlySavings, 0);
  const reconciliationDelta = monthlySavings - totalContributions;
  const reconciliationTolerance = Math.max(1, currentMonthlyCost) * 1e-12;
  if (Math.abs(reconciliationDelta) > reconciliationTolerance) {
    throw new CostEngineError(
      "INVALID_INPUT",
      "Internal savings reconciliation failed; analysis was not returned.",
    );
  }

  const warnings = plans.flatMap((plan) => plan.warnings);
  const pricingSources = [...new Set(plans.flatMap((plan) => plan.pricingSources))];
  const reasoning = plans.flatMap((plan) =>
    plan.reasoning.map((item) => `${plan.line.workloadName}: ${item}`),
  );

  return {
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPercentage: currentMonthlyCost === 0 ? 0 : (monthlySavings / currentMonthlyCost) * 100,
    workloadBreakdown: plans.map((plan) => ({
      workloadId: plan.line.id,
      workloadName: plan.line.workloadName,
      selectedPlan: plan.selectedPlan,
      selectedModels: plan.selectedModels,
      currentMonthlyCost: plan.baselineCost,
      optimizedMonthlyCost: plan.optimizedCost,
      monthlySavings: reconcileSavings(plan.baselineCost, plan.optimizedCost),
      savingsPercentage: plan.baselineCost === 0 ? 0 : (
        reconcileSavings(plan.baselineCost, plan.optimizedCost) / plan.baselineCost
      ) * 100,
      strategyBreakdown: createStrategyBreakdown(
        strategyNames.map((strategy) => ({
          strategy,
          monthlySavings: plan.strategySavings[strategy] ?? 0,
          applied: plan.strategiesApplied.has(strategy),
        })),
        options,
      ),
      recommendations: plan.recommendations,
      reasoning: plan.reasoning,
      warnings: plan.warnings,
      pricingSources: plan.pricingSources,
    })),
    strategyBreakdown,
    recommendedModels: plans.map((plan) => ({
      workloadId: plan.line.id,
      workloadName: plan.line.workloadName,
      recommendations: plan.recommendations,
    })),
    reasoning,
    assumptions,
    limitations,
    warnings: [...new Set(warnings)],
    pricingSources,
    catalogueVerifiedOn: catalogue.verifiedOn,
  };
}

function createStrategyBreakdown(
  contributions: Array<{
    strategy: CostBreakdown["strategy"];
    monthlySavings: number;
    applied: boolean;
  }>,
  options: EngineOptions,
): CostBreakdown[] {
  return contributions.map(({ strategy, monthlySavings, applied }) => ({
    strategy,
    monthlySavings,
    explanation: strategyExplanation(strategy, applied, options),
    applied,
  }));
}

function strategyExplanation(
  strategy: CostBreakdown["strategy"],
  applied: boolean,
  options: EngineOptions,
): string {
  const percent = (value: number): string =>
    `${(value * 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
  const descriptions: Record<string, string> = {
    "model-replacement": "Use a full-workload replacement allocation when its complete plan, including applicable discounts, is lowest-cost.",
    "intelligent-routing": `Route ${percent(options.routingEligibleShare)} of requests to an eligible cheaper production model; this assumes that share contains simpler requests.`,
    "batch-processing": "Apply verified batch prices to the batchable request share only.",
    "prompt-caching": `Estimate repeated-prefix reads at ${percent(options.cacheHitRateOnRepeatedPrefix)} and writes at ${percent(options.cacheWriteRateOnRepeatedPrefix)}; retain cache entries for ${options.cacheRetentionHours} hour(s).`,
    "committed-capacity": `Alternative plan only: apply the assumed ${options.meterlineDiscountPercent}% Meterline discount to baseline list-price usage; this is not a verified provider discount.`,
  };
  return `${descriptions[strategy] ?? strategy}${applied ? " Applied." : " Not applied."}`;
}
