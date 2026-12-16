import type {
  ModelRecord,
  ModelTierCatalogue,
  WorkloadLine,
} from "../schemas";
import {
  QUALITY_RANK,
  type Candidate,
  type EngineOptions,
  type ModelAllocation,
  modelQuality,
} from "./shared";
import { calculateRoutingCost } from "./routing";

export type ModelPlanCandidate = {
  allocations: ModelAllocation[];
  strategy: "model-replacement" | "intelligent-routing" | null;
  selectionCost: number;
  reasoning: string[];
};

export function createModelPlans(
  line: WorkloadLine,
  currentModel: ModelRecord,
  currentCost: number,
  candidates: Candidate[],
  routingCandidates: Candidate[],
  tiers: ModelTierCatalogue,
  options: Pick<EngineOptions, "pricingPeriod" | "routingEligibleShare">,
): ModelPlanCandidate[] {
  const plans: ModelPlanCandidate[] = [{
    allocations: [{ model: currentModel, requestShare: 1 }],
    strategy: null,
    selectionCost: currentCost,
    reasoning: [],
  }];

  for (const candidate of candidates) {
    plans.push({
      allocations: [{ model: candidate.model, requestShare: 1 }],
      strategy: "model-replacement",
      selectionCost: candidate.monthlyCost,
      reasoning: [
        `Evaluating a full-workload replacement with ${candidate.model.officialName} before applicable batch and cache optimizations.`,
      ],
    });
  }

  const currentTier = modelQuality(tiers, currentModel.id, line.taskType);
  const currentMeetsQuality =
    currentTier != null &&
    QUALITY_RANK[currentTier] >= QUALITY_RANK[line.qualityRequirement];
  const routeShare = options.routingEligibleShare;
  if (
    currentMeetsQuality &&
    routeShare > 0 &&
    routeShare < 1
  ) {
    for (const candidate of routingCandidates) {
      const route = calculateRoutingCost(
        line,
        currentModel,
        candidate.model,
        routeShare,
        options.pricingPeriod,
      );
      plans.push({
        allocations: route.allocations,
        strategy: "intelligent-routing",
        selectionCost: route.cost,
        reasoning: [
          `Evaluating a ${formatPercent(routeShare)} route to ${candidate.model.officialName} before applicable batch and cache optimizations.`,
          "The route keeps the user-selected minimum task quality; the route share is assumed to contain simpler requests, not measured as such.",
        ],
      });
    }
  }
  return plans;
}

function formatPercent(value: number): string {
  return `${(value * 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
}
