import type {
  ModelTierCatalogue,
  PricingCatalogue,
  WorkloadLine,
} from "../schemas";
import type { QualityRequirement } from "../../types/model";
import {
  CostEngineError,
  QUALITY_RANK,
  costForModel,
  fitsKnownLimits,
  modelQuality,
  type Candidate,
  type EngineOptions,
} from "./shared";

export function findEligibleCandidates(
  line: WorkloadLine,
  catalogue: PricingCatalogue,
  tiers: ModelTierCatalogue,
  options: Pick<EngineOptions, "pricingPeriod">,
  qualityRequirement: QualityRequirement = line.qualityRequirement,
): Candidate[] {
  return catalogue.models.flatMap((model) => {
    if (
      model.id === line.currentModel ||
      model.lifecycle !== "production" ||
      !fitsKnownLimits(model, line)
    ) {
      return [];
    }
    const qualityTier = modelQuality(tiers, model.id, line.taskType);
    if (!qualityTier || QUALITY_RANK[qualityTier] < QUALITY_RANK[qualityRequirement]) {
      return [];
    }
    try {
      return [{
        model,
        qualityTier,
        monthlyCost: costForModel(model, line, options.pricingPeriod),
      }];
    } catch (error) {
      if (error instanceof CostEngineError && error.code === "PRICING_UNAVAILABLE") {
        return [];
      }
      throw error;
    }
  }).sort((a, b) => a.monthlyCost - b.monthlyCost);
}
