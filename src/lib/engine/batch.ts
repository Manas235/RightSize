import type { ModelRecord, WorkloadLine } from "../schemas";
import {
  CostEngineError,
  assertFiniteCost,
  costForModel,
  costForTokens,
  pricesForModel,
  type EngineOptions,
  type ModelAllocation,
} from "./shared";

export type UsageSegment = ModelAllocation & {
  batch: boolean;
  monthlyCost: number;
};

export type BatchOptimization = {
  segments: UsageSegment[];
  startingCost: number;
  optimizedCost: number;
  savings: number;
  warnings: string[];
};

export function optimizeBatch(
  line: WorkloadLine,
  allocations: ModelAllocation[],
  options: Pick<EngineOptions, "pricingPeriod">,
): BatchOptimization {
  const eligiblePercentage = line.batchableRequestPercentage / 100;
  const warnings: string[] = [];
  const segments: UsageSegment[] = [];
  const startingCost = allocations.reduce(
    (sum, allocation) => sum + costForModel(
      allocation.model,
      line,
      options.pricingPeriod,
      allocation.requestShare,
    ),
    0,
  );

  for (const allocation of allocations) {
    const model = allocation.model;
    const batchShare = allocation.requestShare * eligiblePercentage;
    const regularShare = allocation.requestShare - batchShare;
    if (regularShare > 0) {
      segments.push({
        ...allocation,
        requestShare: regularShare,
        batch: false,
        monthlyCost: costForModel(model, line, options.pricingPeriod, regularShare),
      });
    }
    if (batchShare === 0) continue;

    const thresholdRanges = model.pricingDetails?.contextThresholds;
    const activeThreshold = thresholdRanges?.find((threshold) =>
      (threshold.minimumInputTokens == null || line.averageInputTokens >= threshold.minimumInputTokens) &&
      (threshold.maximumInputTokens == null || line.averageInputTokens <= threshold.maximumInputTokens),
    );
    const lowestThreshold = thresholdRanges
      ? [...thresholdRanges].sort(
        (a, b) => (a.minimumInputTokens ?? 0) - (b.minimumInputTokens ?? 0),
      )[0]
      : undefined;
    const isNonBaseContextTier =
      thresholdRanges != null &&
      thresholdRanges.length > 1 &&
      activeThreshold !== lowestThreshold;
    const rates = getBatchRates(
      model,
      line,
      options.pricingPeriod,
      isNonBaseContextTier,
    );
    if (
      model.batch !== "supported" ||
      !rates
    ) {
      if (line.batchableRequestPercentage > 0) {
        warnings.push(
          `Batch processing was skipped for ${model.officialName}: verified batch prices and applicable conditions are incomplete.`,
        );
      }
      segments.push({
        ...allocation,
        requestShare: batchShare,
        batch: false,
        monthlyCost: costForModel(model, line, options.pricingPeriod, batchShare),
      });
      continue;
    }

    const inputTokens = line.monthlyRequests * line.averageInputTokens * batchShare;
    const outputTokens = line.monthlyRequests * line.averageOutputTokens * batchShare;
    const regularCost = costForModel(model, line, options.pricingPeriod, batchShare);
    const batchCost = assertFiniteCost(
      costForTokens(inputTokens, rates.input) +
      costForTokens(outputTokens, rates.output),
      `Batch monthly cost for ${model.officialName}`,
    );
    if (batchCost < regularCost) {
      segments.push({
        ...allocation,
        requestShare: batchShare,
        batch: true,
        monthlyCost: batchCost,
      });
    } else {
      segments.push({
        ...allocation,
        requestShare: batchShare,
        batch: false,
        monthlyCost: regularCost,
      });
    }
  }

  const optimizedCost = assertFiniteCost(
    segments.reduce((sum, segment) => sum + segment.monthlyCost, 0),
    "Batch-optimized monthly cost",
  );
  if (optimizedCost > startingCost) {
    throw new CostEngineError(
      "INVALID_INPUT",
      "Batch allocation increased cost despite per-segment eligibility checks.",
    );
  }
  return {
    segments,
    startingCost,
    optimizedCost,
    savings: startingCost - optimizedCost,
    warnings: [...new Set(warnings)],
  };
}

function getBatchRates(
  model: ModelRecord,
  line: WorkloadLine,
  pricingPeriod: EngineOptions["pricingPeriod"],
  isNonBaseContextTier: boolean,
): { input: number; output: number } | null {
  const details = model.pricingDetails;
  const discount = details?.batchDiscountPercent;
  if (isNonBaseContextTier) {
    if (discount == null) return null;
    const applicablePrices = pricesForModel(model, line, pricingPeriod);
    const multiplier = 1 - discount / 100;
    return {
      input: applicablePrices.input * multiplier,
      output: applicablePrices.output * multiplier,
    };
  }

  const explicitInput = details?.batchInputPerMillion !== undefined
    ? details.batchInputPerMillion
    : model.pricing.batchInputPerMillion;
  const explicitOutput = details?.batchOutputPerMillion !== undefined
    ? details.batchOutputPerMillion
    : model.pricing.batchOutputPerMillion;
  if (explicitInput != null && explicitOutput != null) {
    return { input: explicitInput, output: explicitOutput };
  }
  if (
    discount != null &&
    model.pricing.inputPerMillion != null &&
    model.pricing.outputPerMillion != null
  ) {
    const multiplier = 1 - discount / 100;
    return {
      input: model.pricing.inputPerMillion * multiplier,
      output: model.pricing.outputPerMillion * multiplier,
    };
  }
  return null;
}
