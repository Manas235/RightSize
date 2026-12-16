import { z } from "zod";
import {
  qualityRequirementSchema,
  workloadInputSchema,
} from "./schemas";
import type { AnalysisResult, SelectedPlanType } from "../types/analysis";
import type { WorkloadInput } from "./schemas";

export const ANALYSIS_STORAGE_KEY = "tokenwise-analysis-v1";

export type AnalysisStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const strategySchema = z.enum([
  "model-replacement",
  "prompt-caching",
  "batch-processing",
  "intelligent-routing",
  "committed-capacity",
]);

const selectedPlanSchema = z.enum([
  "current-model",
  "model-replacement",
  "intelligent-routing",
  "meterline",
] satisfies [SelectedPlanType, ...SelectedPlanType[]]);

const secureUrlSchema = z.url().refine((value) => value.startsWith("https://"));

const recommendationSchema = z.object({
  modelId: z.string().min(1).max(160),
  provider: z.string().min(1).max(80),
  modelName: z.string().min(1).max(160),
  estimatedMonthlyCost: z.number().finite().nonnegative(),
  monthlySavings: z.number().finite(),
  savingsPercentage: z.number().finite().min(-100).max(100),
  qualityTier: qualityRequirementSchema,
  qualityTradeoff: z.string().max(2000),
  reasoning: z.string().max(3000),
  sourceUrls: z.array(secureUrlSchema).max(40),
  limitations: z.array(z.string().max(2000)).max(40),
});

const strategyBreakdownSchema = z.object({
  strategy: strategySchema,
  monthlySavings: z.number().finite(),
  explanation: z.string().max(3000),
  applied: z.boolean(),
});

const workloadBreakdownSchema = z.object({
  workloadId: z.string().min(1).max(160),
  workloadName: z.string().min(1).max(120),
  selectedPlan: selectedPlanSchema,
  selectedModels: z.array(z.object({
    modelId: z.string().min(1).max(160),
    provider: z.string().min(1).max(80),
    modelName: z.string().min(1).max(160),
    requestShare: z.number().finite().min(0).max(1),
  })).min(1).max(20),
  currentMonthlyCost: z.number().finite().nonnegative(),
  optimizedMonthlyCost: z.number().finite().nonnegative(),
  monthlySavings: z.number().finite().nonnegative(),
  savingsPercentage: z.number().finite().min(0).max(100),
  strategyBreakdown: z.array(strategyBreakdownSchema).length(5),
  recommendations: z.array(recommendationSchema).max(3),
  reasoning: z.array(z.string().max(3000)).max(100),
  warnings: z.array(z.string().max(3000)).max(100),
  pricingSources: z.array(secureUrlSchema).max(100),
});

export const analysisResultSchema = z.object({
  currentMonthlyCost: z.number().finite().nonnegative(),
  optimizedMonthlyCost: z.number().finite().nonnegative(),
  monthlySavings: z.number().finite().nonnegative(),
  annualSavings: z.number().finite().nonnegative(),
  savingsPercentage: z.number().finite().min(0).max(100),
  workloadBreakdown: z.array(workloadBreakdownSchema).min(1).max(100),
  strategyBreakdown: z.array(strategyBreakdownSchema).length(5),
  recommendedModels: z.array(z.object({
    workloadId: z.string().min(1).max(160),
    workloadName: z.string().min(1).max(120),
    recommendations: z.array(recommendationSchema).max(3),
  })).min(1).max(100),
  reasoning: z.array(z.string().max(3000)).max(1000),
  assumptions: z.array(z.string().max(3000)).max(100),
  limitations: z.array(z.string().max(3000)).max(100),
  warnings: z.array(z.string().max(3000)).max(1000),
  pricingSources: z.array(secureUrlSchema).max(500),
  catalogueVerifiedOn: z.iso.date(),
}).superRefine((result, context) => {
  const closeEnough = (left: number, right: number) =>
    Math.abs(left - right) <= Math.max(1, Math.abs(left), Math.abs(right)) * 1e-10;
  const workloadBaseline = result.workloadBreakdown.reduce(
    (sum, workload) => sum + workload.currentMonthlyCost,
    0,
  );
  const workloadOptimized = result.workloadBreakdown.reduce(
    (sum, workload) => sum + workload.optimizedMonthlyCost,
    0,
  );
  const totalContributions = result.strategyBreakdown.reduce(
    (sum, strategy) => sum + strategy.monthlySavings,
    0,
  );
  const strategyNames = result.strategyBreakdown.map((strategy) => strategy.strategy);
  if (new Set(strategyNames).size !== strategyNames.length) {
    context.addIssue({
      code: "custom",
      path: ["strategyBreakdown"],
      message: "Each optimization strategy must appear exactly once.",
    });
  }

  if (result.optimizedMonthlyCost > result.currentMonthlyCost) {
    context.addIssue({
      code: "custom",
      path: ["optimizedMonthlyCost"],
      message: "Optimized cost cannot exceed current cost.",
    });
  }
  if (!closeEnough(workloadBaseline, result.currentMonthlyCost)) {
    context.addIssue({
      code: "custom",
      path: ["workloadBreakdown"],
      message: "Workload baseline costs do not reconcile with the total.",
    });
  }
  if (!closeEnough(workloadOptimized, result.optimizedMonthlyCost)) {
    context.addIssue({
      code: "custom",
      path: ["workloadBreakdown"],
      message: "Workload optimized costs do not reconcile with the total.",
    });
  }
  if (!closeEnough(
    result.currentMonthlyCost - result.optimizedMonthlyCost,
    result.monthlySavings,
  )) {
    context.addIssue({
      code: "custom",
      path: ["monthlySavings"],
      message: "Monthly savings do not reconcile with current and optimized costs.",
    });
  }
  if (!closeEnough(result.monthlySavings * 12, result.annualSavings)) {
    context.addIssue({
      code: "custom",
      path: ["annualSavings"],
      message: "Annual savings must be twelve times monthly savings.",
    });
  }
  const expectedPercentage = result.currentMonthlyCost === 0
    ? 0
    : result.monthlySavings / result.currentMonthlyCost * 100;
  if (!closeEnough(expectedPercentage, result.savingsPercentage)) {
    context.addIssue({
      code: "custom",
      path: ["savingsPercentage"],
      message: "Savings percentage does not reconcile with the total costs.",
    });
  }
  if (!closeEnough(totalContributions, result.monthlySavings)) {
    context.addIssue({
      code: "custom",
      path: ["strategyBreakdown"],
      message: "Signed strategy contributions do not reconcile with monthly savings.",
    });
  }

  const workloadIds = new Set<string>();
  for (const [index, workload] of result.workloadBreakdown.entries()) {
    if (workloadIds.has(workload.workloadId)) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "workloadId"],
        message: "Workload identifiers must be unique.",
      });
    }
    workloadIds.add(workload.workloadId);
    const requestShare = workload.selectedModels.reduce(
      (sum, model) => sum + model.requestShare,
      0,
    );
    if (!closeEnough(requestShare, 1)) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "selectedModels"],
        message: "Selected model request shares must total 100%.",
      });
    }
    if (workload.optimizedMonthlyCost > workload.currentMonthlyCost) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "optimizedMonthlyCost"],
        message: "A workload optimized cost cannot exceed its current cost.",
      });
    }
    if (!closeEnough(
      workload.currentMonthlyCost - workload.optimizedMonthlyCost,
      workload.monthlySavings,
    )) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "monthlySavings"],
        message: "Workload monthly savings do not reconcile with its costs.",
      });
    }
    const workloadPercentage = workload.currentMonthlyCost === 0
      ? 0
      : workload.monthlySavings / workload.currentMonthlyCost * 100;
    if (!closeEnough(workloadPercentage, workload.savingsPercentage)) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "savingsPercentage"],
        message: "Workload savings percentage does not reconcile with its costs.",
      });
    }
    const workloadStrategyNames = workload.strategyBreakdown.map(
      (strategy) => strategy.strategy,
    );
    if (new Set(workloadStrategyNames).size !== workloadStrategyNames.length) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "strategyBreakdown"],
        message: "Each workload strategy must appear exactly once.",
      });
    }
    const strategyFlags = new Map(
      workload.strategyBreakdown.map((strategy) => [strategy.strategy, strategy.applied]),
    );
    if (
      (workload.selectedPlan === "model-replacement" && !strategyFlags.get("model-replacement")) ||
      (workload.selectedPlan === "intelligent-routing" && !strategyFlags.get("intelligent-routing")) ||
      (workload.selectedPlan === "meterline" && !strategyFlags.get("committed-capacity")) ||
      (workload.selectedPlan === "current-model" && (
        strategyFlags.get("model-replacement") ||
        strategyFlags.get("intelligent-routing") ||
        strategyFlags.get("committed-capacity")
      ))
    ) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "selectedPlan"],
        message: "Selected plan and applied strategy flags do not agree.",
      });
    }
    if (
      workload.selectedPlan !== "intelligent-routing" &&
      workload.selectedModels.length !== 1
    ) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "selectedModels"],
        message: "Non-routed plans must have one selected model allocation.",
      });
    }
    const contributions = workload.strategyBreakdown.reduce(
      (sum, strategy) => sum + strategy.monthlySavings,
      0,
    );
    if (!closeEnough(contributions, workload.monthlySavings)) {
      context.addIssue({
        code: "custom",
        path: ["workloadBreakdown", index, "strategyBreakdown"],
        message: "Workload strategy contributions do not reconcile with savings.",
      });
    }
  }
  for (const strategy of result.strategyBreakdown) {
    const workloadContribution = result.workloadBreakdown.reduce(
      (sum, workload) => sum + (
        workload.strategyBreakdown.find((item) => item.strategy === strategy.strategy)
          ?.monthlySavings ?? 0
      ),
      0,
    );
    if (!closeEnough(workloadContribution, strategy.monthlySavings)) {
      context.addIssue({
        code: "custom",
        path: ["strategyBreakdown"],
        message: `Per-workload ${strategy.strategy} contributions do not match the aggregate.`,
      });
    }
  }
});

const storedAnalysisSchema = z.object({
  version: z.literal(1),
  workloadInput: workloadInputSchema,
  analysis: analysisResultSchema,
}).superRefine((stored, context) => {
  if (stored.workloadInput.workloadLines.length !== stored.analysis.workloadBreakdown.length) {
    context.addIssue({
      code: "custom",
      path: ["analysis", "workloadBreakdown"],
      message: "Saved analysis does not match the saved workload input.",
    });
    return;
  }
  if (stored.workloadInput.workloadLines.length !== stored.analysis.recommendedModels.length) {
    context.addIssue({
      code: "custom",
      path: ["analysis", "recommendedModels"],
      message: "Saved model recommendations do not match the saved workload input.",
    });
  }
  const workloadById = new Map(
    stored.workloadInput.workloadLines.map((line) => [line.id, line]),
  );
  for (const [index, workload] of stored.analysis.workloadBreakdown.entries()) {
    if (workloadById.get(workload.workloadId)?.workloadName !== workload.workloadName) {
      context.addIssue({
        code: "custom",
        path: ["analysis", "workloadBreakdown", index],
        message: "Saved analysis workload does not match the saved workload input.",
      });
    }
  }
  for (const [index, recommendations] of stored.analysis.recommendedModels.entries()) {
    if (workloadById.get(recommendations.workloadId)?.workloadName !== recommendations.workloadName) {
      context.addIssue({
        code: "custom",
        path: ["analysis", "recommendedModels", index],
        message: "Saved recommendations do not match the saved workload input.",
      });
    }
  }
});

export type StoredAnalysis = {
  version: 1;
  workloadInput: WorkloadInput;
  analysis: AnalysisResult;
};

export type StoredAnalysisRead =
  | { status: "empty" }
  | { status: "invalid" }
  | { status: "restored"; data: StoredAnalysis };

export function serializeAnalysis(
  workloadInput: WorkloadInput,
  analysis: AnalysisResult,
): string {
  const validated = storedAnalysisSchema.parse({
    version: 1,
    workloadInput,
    analysis,
  });
  return JSON.stringify(validated);
}

export function deserializeAnalysis(raw: string | null): StoredAnalysisRead {
  if (raw === null) return { status: "empty" };
  try {
    const parsed: unknown = JSON.parse(raw);
    const validation = storedAnalysisSchema.safeParse(parsed);
    if (!validation.success) return { status: "invalid" };
    return { status: "restored", data: validation.data };
  } catch {
    return { status: "invalid" };
  }
}

export function loadStoredAnalysis(storage: AnalysisStorage): StoredAnalysisRead {
  return deserializeAnalysis(storage.getItem(ANALYSIS_STORAGE_KEY));
}

export function saveStoredAnalysis(
  storage: AnalysisStorage,
  workloadInput: WorkloadInput,
  analysis: AnalysisResult,
): void {
  storage.setItem(
    ANALYSIS_STORAGE_KEY,
    serializeAnalysis(workloadInput, analysis),
  );
}

export function clearStoredAnalysis(storage: AnalysisStorage): void {
  storage.removeItem(ANALYSIS_STORAGE_KEY);
}
