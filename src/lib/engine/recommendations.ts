import type { ModelTierCatalogue, WorkloadLine } from "../schemas";
import type { Recommendation } from "../../types/analysis";
import type { Candidate } from "./shared";

export function createRecommendations(
  line: WorkloadLine,
  candidates: Candidate[],
  baselineCost: number,
  tiers: ModelTierCatalogue,
): Recommendation[] {
  return candidates
    .filter((candidate) => candidate.monthlyCost < baselineCost)
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3)
    .map((candidate) => {
      const evidence = tiers.models[candidate.model.id];
      return {
        modelId: candidate.model.id,
        provider: candidate.model.provider,
        modelName: candidate.model.officialName,
        estimatedMonthlyCost: candidate.monthlyCost,
        monthlySavings: baselineCost - candidate.monthlyCost,
        savingsPercentage: baselineCost === 0
          ? 0
          : ((baselineCost - candidate.monthlyCost) / baselineCost) * 100,
        qualityTier: candidate.qualityTier,
        qualityTradeoff:
          `Catalogue task tier is ${candidate.qualityTier} for ${line.taskType}; this meets the requested ${line.qualityRequirement} threshold. Suitability still requires workload-specific validation.`,
        reasoning:
          "The production model meets the task quality threshold, has verified limits for this workload's average token distribution, and is cheaper after applicable pricing optimizations.",
        sourceUrls: [...new Set([
          candidate.model.pricingSource,
          candidate.model.documentationSource,
          ...(evidence?.evidenceSources?.[line.taskType] ?? []),
        ])],
        limitations: [
          evidence?.evidence ?? "Task quality classification is not available.",
          "Estimated from average input/output tokens; per-request token variance is not modeled.",
          "Provider latency, throughput, output quality and feature parity are not benchmarked by this cost estimate.",
        ],
      };
    });
}
