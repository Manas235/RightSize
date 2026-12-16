import modelsCatalogue from "../../data/models.json";
import modelTierCatalogue from "../../data/model-tiers.json";
import {
  type WorkloadLine,
  validateCataloguePair,
  validateWorkloadAgainstCatalogue,
} from "../schemas";
import type { AnalysisResult } from "../../types/analysis";
import { calculateBaseline } from "./baseline";
import { optimizeBatch } from "./batch";
import { optimizePromptCaching } from "./caching";
import { findEligibleCandidates } from "./eligibility";
import { createRecommendations } from "./recommendations";
import { calculateMeterlineAlternative } from "./meterline";
import {
  createModelPlans,
  type ModelPlanCandidate,
} from "./model-selection";
import {
  assertFiniteCost,
  buildAnalysisResult,
  CostEngineError,
  DEFAULT_ENGINE_OPTIONS,
  emptyStrategySavings,
  modelQuality,
  QUALITY_RANK,
  type Candidate,
  type EngineOptions,
  type WorkloadPlan,
} from "./shared";

export type CostAnalysisOptions = Partial<EngineOptions>;

const ASSUMPTIONS = [
  "Input/output averages represent the workload distribution; token variance and request-level tails are not modeled.",
  "Repeated prompt prefix percentage is not a cache-hit rate; cache reads, writes and misses are estimated as separate token allocations.",
  "Cache optimization is skipped when read pricing, write billing, the minimum cacheable prefix, storage billing status, or a separately billed cache lifetime is unknown.",
  "Batch and cache estimates are applied to disjoint request shares; provider combinations are not stacked, even where an integration might support them.",
  "Every routed model must meet the user's minimum task-specific quality tier; the assumed route share is not measured by workload complexity.",
  "The Meterline wording specifies a flat 20% discount on applicable list-price usage but does not define eligibility or stacking. The engine treats all baseline token list-price spend as the eligible pool and compares that discount as a standalone plan, avoiding unsupported stacking.",
  "Regional surcharges are not applied because the workload form has no deployment-region input; base listed pricing is used.",
  "Model eligibility checks the supplied average input/output tokens against known model limits; unknown limits exclude a model from recommendations.",
  "Pricing thresholds are selected using average input tokens because per-request token distributions are not collected.",
];

const LIMITATIONS = [
  "No latency, throughput, availability, feature parity, quality, provider egress or infrastructure costs are estimated.",
  "Some catalogue cache-write, storage, minimum-prefix and model-limit fields remain unknown; those cache opportunities are reported rather than treated as free.",
  "Only the catalogue's USD list prices and explicitly structured discounts are used. Dynamic, regional and negotiated pricing may differ.",
  "Model capabilities such as tool calling, vision, structured outputs and provider-specific reasoning modes are not independently validated for each workload; quality tiers do not prove feature parity.",
];

export function analyzeWorkload(
  input: unknown,
  options: CostAnalysisOptions = {},
): AnalysisResult {
  return analyzeWorkloadWithCatalogues(
    input,
    modelsCatalogue,
    modelTierCatalogue,
    options,
  );
}

export function analyzeWorkloadWithCatalogues(
  input: unknown,
  catalogueInput: unknown,
  tierInput: unknown,
  optionsInput: CostAnalysisOptions = {},
): AnalysisResult {
  const pair = validateCataloguePair(catalogueInput, tierInput);
  if (!pair.success) {
    throw new CostEngineError(
      "CATALOGUE_INVALID",
      `Pricing or quality catalogue validation failed: ${pair.error.issues.map((issue) => issue.message).join("; ")}`,
    );
  }
  const inputValidation = validateWorkloadAgainstCatalogue(input, pair.data.catalogue);
  if (!inputValidation.success) {
    throw new CostEngineError(
      "INVALID_INPUT",
      `Workload validation failed: ${inputValidation.error.issues.map((issue) => issue.message).join("; ")}`,
    );
  }
  const options = resolveOptions(optionsInput);
  const plans = inputValidation.data.workloadLines.map((line) =>
    analyzeLine(line, pair.data.catalogue, pair.data.tiers, options),
  );
  return buildAnalysisResult(
    plans,
    pair.data.catalogue,
    createAssumptions(options),
    LIMITATIONS,
    options,
  );
}

function analyzeLine(
  line: WorkloadLine,
  catalogue: Parameters<typeof calculateBaseline>[1],
  tiers: Parameters<typeof findEligibleCandidates>[2],
  options: EngineOptions,
): WorkloadPlan {
  const baseline = calculateBaseline(line, catalogue, options);
  const replacementCandidates = findEligibleCandidates(
    line,
    catalogue,
    tiers,
    options,
  );
  const routingCandidates = replacementCandidates;
  const modelPlans = createModelPlans(
    line,
    baseline.model,
    baseline.monthlyCost,
    replacementCandidates,
    routingCandidates,
    tiers,
    options,
  );
  const currentTier = modelQuality(tiers, baseline.model.id, line.taskType);
  if (
    !currentTier ||
    QUALITY_RANK[currentTier] < QUALITY_RANK[line.qualityRequirement]
  ) {
    baseline.warnings.push(
      `The current model ${baseline.model.officialName} is below or missing the selected ${line.qualityRequirement} task-quality tier; it remains the measured baseline, and automatic routing is disabled.`,
    );
  }
  const technicalPlans = modelPlans.map((plan) =>
    optimizePlan(line, baseline.monthlyCost, plan, options, baseline.warnings),
  );
  const optimizedReplacementCandidates = technicalPlans.flatMap((plan, index) => {
    if (modelPlans[index].strategy !== "model-replacement") return [];
    const model = modelPlans[index].allocations[0].model;
    const qualityTier = modelQuality(tiers, model.id, line.taskType);
    if (!qualityTier) return [];
    return [{
      model,
      qualityTier,
      monthlyCost: plan.optimizedCost,
    } satisfies Candidate];
  });
  const recommendations = createRecommendations(
    line,
    optimizedReplacementCandidates,
    baseline.monthlyCost,
    tiers,
  );
  const selectedTechnicalPlan = technicalPlans.reduce((best, plan) =>
    plan.optimizedCost < best.optimizedCost ? plan : best,
  );

  const meterline = calculateMeterlineAlternative(
    baseline.monthlyCost,
    options.meterlineDiscountPercent,
  );
  let finalPlan = selectedTechnicalPlan;
  if (meterline.cost < selectedTechnicalPlan.optimizedCost) {
    const strategySavings = emptyStrategySavings();
    strategySavings["committed-capacity"] = meterline.savings;
    finalPlan = {
      allocations: [{ model: baseline.model, requestShare: 1 }],
      optimizedCost: meterline.cost,
      selectedPlan: "meterline",
      strategySavings,
      strategiesApplied: new Set(["committed-capacity"]),
      warnings: selectedTechnicalPlan.warnings,
      reasoning: [
        "The standalone Meterline assumption was cheaper than every eligible technical plan; its assumed discount was not stacked with technical optimizations.",
      ],
    };
  } else {
    selectedTechnicalPlan.strategySavings["committed-capacity"] = 0;
  }
  assertPlanCost(baseline.monthlyCost, finalPlan.optimizedCost);

  const warnings: string[] = [];
  if (recommendations.length === 0) {
    warnings.push(
      "No cheaper production alternative met the task quality requirement, verified token limits and complete pricing requirements.",
    );
  }
  if (
    line.batchableRequestPercentage > 0 &&
    selectedTechnicalPlan.strategySavings["batch-processing"] === 0 &&
    !selectedTechnicalPlan.warnings.some((warning) => warning.includes("Batch processing"))
  ) {
    warnings.push("No lower-cost verified batch rate was applicable to this workload.");
  }
  if (
    line.repeatedPromptPrefixPercentage > 0 &&
    selectedTechnicalPlan.strategySavings["prompt-caching"] === 0 &&
    !selectedTechnicalPlan.warnings.some((warning) => warning.includes("Prompt caching"))
  ) {
    warnings.push("No lower-cost, fully priced prompt-caching plan was applicable to this workload.");
  }

  const allocatedModels = finalPlan.allocations.map((allocation) => allocation.model);
  const pricingSources = [...new Set([
    baseline.model.pricingSource,
    baseline.model.documentationSource,
    ...allocatedModels.flatMap((model) => [model.pricingSource, model.documentationSource]),
    ...recommendations.flatMap((recommendation) => recommendation.sourceUrls),
  ])];

  return {
    line,
    selectedPlan: finalPlan.selectedPlan,
    selectedModels: finalPlan.allocations.map(({ model, requestShare }) => ({
      modelId: model.id,
      provider: model.provider,
      modelName: model.officialName,
      requestShare,
    })),
    baselineCost: baseline.monthlyCost,
    optimizedCost: finalPlan.optimizedCost,
    recommendations,
    reasoning: finalPlan.reasoning,
    warnings: [...new Set([...baseline.warnings, ...finalPlan.warnings, ...warnings])],
    pricingSources,
    strategySavings: finalPlan.strategySavings,
    strategiesApplied: finalPlan.strategiesApplied,
  };
}

type OptimizedPlan = {
  allocations: ModelPlanCandidate["allocations"];
  selectedPlan: NonNullable<ModelPlanCandidate["strategy"]> | "current-model" | "meterline";
  optimizedCost: number;
  strategySavings: Record<string, number>;
  strategiesApplied: Set<string>;
  warnings: string[];
  reasoning: string[];
};

function optimizePlan(
  line: WorkloadLine,
  baselineCost: number,
  plan: ModelPlanCandidate,
  options: EngineOptions,
  baselineWarnings: string[],
): OptimizedPlan {
  assertFiniteCost(plan.selectionCost, "Plan allocation cost");
  const strategySavings = emptyStrategySavings();
  const strategiesApplied = new Set<string>();
  const reasoning = [...plan.reasoning];
  const warnings = [...baselineWarnings];
  if (plan.strategy) {
    const replacementSavings = baselineCost - plan.selectionCost;
    strategySavings[plan.strategy] = replacementSavings;
    strategiesApplied.add(plan.strategy);
  }

  const batch = optimizeBatch(line, plan.allocations, options);
  assertSameCost(plan.selectionCost, batch.startingCost, "Plan allocation cost");
  if (batch.savings > 0) {
    strategySavings["batch-processing"] = batch.savings;
    strategiesApplied.add("batch-processing");
    reasoning.push("Verified batch rates were applied only to eligible batchable requests.");
  }
  warnings.push(...batch.warnings);

  const cacheResults = batch.segments.map((segment) =>
    optimizePromptCaching(line, segment, options),
  );
  const optimizedCost = assertFiniteCost(
    cacheResults.reduce((sum, result) => sum + result.cost, 0),
    "Technically optimized monthly cost",
  );
  const cacheSavings = batch.optimizedCost - optimizedCost;
  if (cacheSavings < 0) {
    throw new CostEngineError(
      "INVALID_INPUT",
      "Caching increased cost after its savings eligibility check.",
    );
  }
  if (cacheSavings > 0) {
    strategySavings["prompt-caching"] = cacheSavings;
    strategiesApplied.add("prompt-caching");
    reasoning.push("Prompt caching was estimated only on non-batch traffic.");
  }
  warnings.push(...cacheResults.flatMap((result) => result.warnings));

  return {
    allocations: plan.allocations,
    selectedPlan: plan.strategy ?? "current-model",
    optimizedCost,
    strategySavings,
    strategiesApplied,
    warnings: [...new Set(warnings)],
    reasoning,
  };
}

function assertPlanCost(baseline: number, cost: number): void {
  assertFiniteCost(cost, "Optimization plan cost");
  if (cost > baseline) {
    throw new CostEngineError(
      "INVALID_INPUT",
      "An optimization plan exceeded its baseline cost.",
    );
  }
}

function assertSameCost(expected: number, actual: number, label: string): void {
  const tolerance = Math.max(1, Math.abs(expected), Math.abs(actual)) * 1e-12;
  if (Math.abs(expected - actual) > tolerance) {
    throw new CostEngineError(
      "INVALID_INPUT",
      `${label} did not match the cost used to select the optimization plan.`,
    );
  }
}

function resolveOptions(options: CostAnalysisOptions): EngineOptions {
  const resolved = { ...DEFAULT_ENGINE_OPTIONS, ...options };
  const unitRates = [
    resolved.routingEligibleShare,
    resolved.cacheHitRateOnRepeatedPrefix,
    resolved.cacheWriteRateOnRepeatedPrefix,
  ];
  if (
    unitRates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 1) ||
    resolved.cacheHitRateOnRepeatedPrefix + resolved.cacheWriteRateOnRepeatedPrefix > 1 ||
    !Number.isFinite(resolved.cacheRetentionHours) ||
    resolved.cacheRetentionHours < 0 ||
    !Number.isFinite(resolved.meterlineDiscountPercent) ||
    resolved.meterlineDiscountPercent < 0 ||
    resolved.meterlineDiscountPercent > 100 ||
    !["peak", "offPeak"].includes(resolved.pricingPeriod)
  ) {
    throw new CostEngineError("INVALID_INPUT", "Cost engine options are outside supported limits.");
  }
  return resolved;
}

function createAssumptions(options: EngineOptions): string[] {
  const formatPercent = (value: number): string =>
    `${(value * 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
  return [
    ...ASSUMPTIONS,
    `Routing share: ${formatPercent(options.routingEligibleShare)} of requests are assumed simpler and route-eligible.`,
    `Cache assumptions: ${formatPercent(options.cacheHitRateOnRepeatedPrefix)} of repeated-prefix tokens are reads and ${formatPercent(options.cacheWriteRateOnRepeatedPrefix)} are writes; other repeated-prefix tokens are misses. The configured ${options.cacheRetentionHours}-hour retention selects duration-priced writes and estimates separately billed storage; it does not imply guaranteed provider retention.`,
    `Meterline assumed discount: ${options.meterlineDiscountPercent}%; this is not a verified provider discount.`,
    `Configured time-dependent pricing period: ${options.pricingPeriod}; peak is the default conservative proxy where no workload time distribution is supplied. Models without time-dependent rates use standard listed pricing.`,
  ];
}

export { DEFAULT_ENGINE_OPTIONS, CostEngineError };
export type { CostAnalysisOptions as EngineAnalysisOptions };
