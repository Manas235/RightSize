import type { ModelRecord, TaskType, QualityRequirement } from "@/types/model";

export type OptimizationStrategy =
  | "model-downgrade"
  | "prompt-caching"
  | "batch-processing"
  | "intelligent-routing"
  | "committed-capacity";

export type ModelRecommendation = {
  modelId: ModelRecord["id"];
  provider: ModelRecord["provider"];
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  explanation: string;
  estimatedMonthlyCost: number | null;
};

export type CostBreakdown = {
  strategy: OptimizationStrategy;
  monthlySavings: number;
  explanation: string;
};

export type WorkloadCostBreakdown = {
  workloadId: string;
  workloadName: string;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
};

export type AnalysisResult = {
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercentage: number;
  workloadBreakdown: WorkloadCostBreakdown[];
  strategyBreakdown: CostBreakdown[];
  recommendedModels: ModelRecommendation[];
  assumptions: string[];
  limitations: string[];
};
