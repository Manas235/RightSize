import type { ModelRecord, WorkloadLine } from "../schemas";
import {
  assertFiniteCost,
  costForModel,
  type EngineOptions,
  type ModelAllocation,
} from "./shared";

export function calculateRoutingCost(
  line: WorkloadLine,
  currentModel: ModelRecord,
  candidateModel: ModelRecord,
  eligibleShare: number,
  pricingPeriod: EngineOptions["pricingPeriod"],
): { cost: number; allocations: ModelAllocation[] } {
  const allocations = [
    { model: currentModel, requestShare: 1 - eligibleShare },
    { model: candidateModel, requestShare: eligibleShare },
  ].filter((allocation) => allocation.requestShare > 0);
  const cost = allocations.reduce(
    (sum, allocation) => sum + costForModel(
      allocation.model,
      line,
      pricingPeriod,
      allocation.requestShare,
    ),
    0,
  );
  return {
    cost: assertFiniteCost(cost, "Routed monthly cost"),
    allocations,
  };
}
