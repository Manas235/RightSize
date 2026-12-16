import type { AnalysisResult } from "@/types/analysis";

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const percentageFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

export type SavingsMessage = {
  kind: "consultation" | "limited" | "summary";
  heading: string;
  description: string;
};

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError("Currency values must be finite.");
  }
  return usdFormatter.format(value);
}

export function formatPercentage(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError("Percentage values must be finite.");
  }
  return `${percentageFormatter.format(value)}%`;
}

export function getSavingsMessage(monthlySavings: number): SavingsMessage {
  if (!Number.isFinite(monthlySavings) || monthlySavings < 0) {
    throw new RangeError("Monthly savings must be a finite, non-negative value.");
  }
  if (monthlySavings > 1_000) {
    return {
      kind: "consultation",
      heading: "A significant optimization opportunity",
      description: "Your analysis estimates more than $1,000 in monthly savings. This is a calculation, not a guaranteed result or a Meterline offer.",
    };
  }
  if (monthlySavings < 50) {
    return {
      kind: "limited",
      heading: "Limited savings identified",
      description: "The current inputs show less than $50 in estimated monthly savings. Prices and model capabilities can change over time.",
    };
  }
  return {
    kind: "summary",
    heading: "Optimization estimate ready",
    description: "The estimate reflects the workload inputs, verified catalogue prices and the assumptions listed below.",
  };
}

export function getContributionPercentage(
  contribution: number,
  totalSavings: number,
): number | null {
  if (!Number.isFinite(contribution) || !Number.isFinite(totalSavings)) {
    throw new RangeError("Savings contributions must be finite.");
  }
  return totalSavings === 0 ? null : contribution / totalSavings * 100;
}

export function createAnalysisSummary(result: AnalysisResult): string {
  const selectedStrategies = result.strategyBreakdown
    .filter((strategy) => strategy.applied)
    .map((strategy) => strategy.strategy.replaceAll("-", " "));
  const strategyLine = selectedStrategies.length > 0
    ? selectedStrategies.join(", ")
    : "none";
  return [
    "TokenWise estimated LLM cost summary",
    `Workloads analyzed: ${result.workloadBreakdown.length}`,
    `Current monthly estimate: ${formatCurrency(result.currentMonthlyCost)}`,
    `Optimized monthly estimate: ${formatCurrency(result.optimizedMonthlyCost)}`,
    `Estimated monthly savings: ${formatCurrency(result.monthlySavings)} (${formatPercentage(result.savingsPercentage)})`,
    `Projected annual savings: ${formatCurrency(result.annualSavings)}`,
    `Selected strategies: ${strategyLine}`,
    `Catalogue verified: ${result.catalogueVerifiedOn}`,
    "Estimates are not guaranteed savings or verified workload-specific model performance.",
  ].join("\n");
}
