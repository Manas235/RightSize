import type { QualityRequirement } from "@/types/model";

export type OptimizationStrategy =
  | "model-replacement"
  | "prompt-caching"
  | "batch-processing"
  | "intelligent-routing"
  | "committed-capacity";

export type Recommendation = {
  modelId: string;
  provider: string;
  modelName: string;
  estimatedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
  qualityTier: QualityRequirement;
  qualityTradeoff: string;
  reasoning: string;
  sourceUrls: string[];
  limitations: string[];
};

export type CostBreakdown = {
  strategy: OptimizationStrategy;
  monthlySavings: number;
  explanation: string;
  applied: boolean;
};

export type SelectedPlanType =
  | "current-model"
  | "model-replacement"
  | "intelligent-routing"
  | "meterline";

export type SelectedModel = {
  modelId: string;
  provider: string;
  modelName: string;
  requestShare: number;
};

export type WorkloadCostBreakdown = {
  workloadId: string;
  workloadName: string;
  selectedPlan: SelectedPlanType;
  selectedModels: SelectedModel[];
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
  strategyBreakdown: CostBreakdown[];
  recommendations: Recommendation[];
  reasoning: string[];
  warnings: string[];
  pricingSources: string[];
};

export type AnalysisResult = {
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercentage: number;
  workloadBreakdown: WorkloadCostBreakdown[];
  strategyBreakdown: CostBreakdown[];
  recommendedModels: Array<{
    workloadId: string;
    workloadName: string;
    recommendations: Recommendation[];
  }>;
  reasoning: string[];
  assumptions: string[];
  limitations: string[];
  warnings: string[];
  pricingSources: string[];
  catalogueVerifiedOn: string;
};
