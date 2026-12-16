import type { ModelRecord, PricingCatalogue, WorkloadLine } from "../schemas";
import {
  CostEngineError,
  assertFiniteCost,
  costForModel,
  costForTokens,
  getModel,
  pricesForModel,
  type EngineOptions,
} from "./shared";

export type BaselineCalculation = {
  model: ModelRecord;
  monthlyCost: number;
  inputCost: number;
  outputCost: number;
  warnings: string[];
};

export function calculateBaseline(
  line: WorkloadLine,
  catalogue: PricingCatalogue,
  options: Pick<EngineOptions, "pricingPeriod">,
): BaselineCalculation {
  const model = getModel(catalogue, line.currentModel);
  if (!model) {
    throw new CostEngineError(
      "INVALID_INPUT",
      `Unknown model identifier: ${line.currentModel}.`,
    );
  }
  if (model.provider !== line.currentProvider) {
    throw new CostEngineError(
      "INVALID_INPUT",
      `${line.currentModel} belongs to ${model.provider}, not ${line.currentProvider}.`,
    );
  }

  const prices = pricesForModel(model, line, options.pricingPeriod);
  const inputTokens = line.monthlyRequests * line.averageInputTokens;
  const outputTokens = line.monthlyRequests * line.averageOutputTokens;
  const inputCost = costForTokens(inputTokens, prices.input);
  const outputCost = costForTokens(outputTokens, prices.output);
  const monthlyCost = assertFiniteCost(inputCost + outputCost, "Baseline monthly cost");
  const warnings: string[] = [];

  if (
    (model.maximumInputTokens != null && line.averageInputTokens > model.maximumInputTokens) ||
    (model.maximumOutputTokens != null && line.averageOutputTokens > model.maximumOutputTokens) ||
    (model.contextWindow != null &&
      line.averageInputTokens + line.averageOutputTokens > model.contextWindow)
  ) {
    throw new CostEngineError(
      "LIMIT_EXCEEDED",
      `The workload's average tokens exceed the verified limits for ${model.officialName}.`,
    );
  }
  if (
    model.maximumInputTokens == null ||
    model.maximumOutputTokens == null ||
    model.contextWindow == null
  ) {
    warnings.push(
      `One or more token limits for the current model ${model.officialName} are unverified; its existing workload cost is priced, but candidate eligibility requires verified limits.`,
    );
  }

  const independentlyCalculated = costForModel(model, line, options.pricingPeriod);
  if (  Math.abs(independentlyCalculated - monthlyCost) > Math.max(1, monthlyCost) * 1e-10) {
    throw new CostEngineError(
      "INVALID_INPUT",
      "Internal baseline calculation did not reconcile.",
    );
  }
  return {
    model,
    monthlyCost,
    inputCost,
    outputCost,
    warnings,
  };
}
