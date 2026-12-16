import { modelRecordSchema } from "./schemas";

export const AI_DAILY_BUDGET_USD = 5;
export const AI_DAILY_BUDGET_MICRO_USD = AI_DAILY_BUDGET_USD * 1_000_000;
export const AI_MAX_OUTPUT_TOKENS = 512;
export const AI_MAX_PRICING_AGE_DAYS = 7;

export type TokenPrices = {
  inputPerMillion: number;
  outputPerMillion: number;
};

export type BudgetModel = {
  id: string;
  maximumInputTokens: number;
  maximumOutputTokens: number;
  prices: TokenPrices;
};

export class AIBudgetConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIBudgetConfigurationError";
  }
}

export function resolveBudgetModel(
  model: unknown,
  now = new Date(),
): BudgetModel {
  const validation = modelRecordSchema.safeParse(model);
  if (!validation.success) {
    throw new AIBudgetConfigurationError("The configured Gemini model is not a valid pricing-catalogue entry.");
  }
  const record = validation.data;
  if (record.provider !== "Google Gemini" || record.lifecycle !== "production") {
    throw new AIBudgetConfigurationError("The configured Gemini model must be a production Google Gemini catalogue entry.");
  }

  const verifiedAt = Date.parse(`${record.verificationDate}T00:00:00.000Z`);
  const ageInMilliseconds = now.getTime() - verifiedAt;
  if (
    !Number.isFinite(verifiedAt) ||
    ageInMilliseconds < 0 ||
    ageInMilliseconds > AI_MAX_PRICING_AGE_DAYS * 24 * 60 * 60 * 1000
  ) {
    throw new AIBudgetConfigurationError(
      `The configured model pricing must be verified within the last ${AI_MAX_PRICING_AGE_DAYS} days.`,
    );
  }

  if (record.contextWindow === null) {
    throw new AIBudgetConfigurationError("The configured model has no verified context limit.");
  }
  if (record.maximumOutputTokens === null) {
    throw new AIBudgetConfigurationError("The configured model has no verified output-token limit.");
  }

  const maximumInputTokens = record.maximumInputTokens == null
    ? record.contextWindow
    : Math.min(record.contextWindow, record.maximumInputTokens);
  const maximumOutputTokens = Math.min(
    AI_MAX_OUTPUT_TOKENS,
    record.maximumOutputTokens,
  );
  const thresholds = record.pricingDetails?.contextThresholds ?? [];
  if (thresholds.length > 0 && !coversContextWindow(thresholds, record.contextWindow)) {
    throw new AIBudgetConfigurationError(
      "The configured model has uncovered context-dependent pricing ranges.",
    );
  }

  const inputRates = thresholds.length > 0
    ? thresholds.map((threshold) => threshold.inputPerMillion)
    : [record.pricing.inputPerMillion];
  const outputRates = thresholds.length > 0
    ? thresholds.map((threshold) => threshold.outputPerMillion)
    : [record.pricing.outputPerMillion];
  for (const tier of [record.pricingDetails?.offPeak, record.pricingDetails?.peak]) {
    if (tier) {
      inputRates.push(tier.cacheMissInputPerMillion);
      outputRates.push(tier.outputPerMillion);
    }
  }

  const regionalMultiplier = 1 +
    (record.pricingDetails?.regionalSurchargePercent ?? 0) / 100;
  const prices = {
    inputPerMillion: maximumVerifiedRate(inputRates) * regionalMultiplier,
    outputPerMillion: maximumVerifiedRate(outputRates) * regionalMultiplier,
  };
  assertTokenPrices(prices);

  return {
    id: record.id,
    maximumInputTokens,
    maximumOutputTokens,
    prices,
  };
}

function maximumVerifiedRate(rates: Array<number | null>): number {
  if (rates.length === 0 || rates.some((rate) => rate === null)) {
    throw new AIBudgetConfigurationError(
      "The configured model has unknown input or output prices; AI intake is disabled.",
    );
  }
  return Math.max(...rates.filter((rate): rate is number => rate !== null));
}

function assertTokenPrices(prices: TokenPrices): void {
  if (
    !Number.isFinite(prices.inputPerMillion) ||
    prices.inputPerMillion < 0 ||
    !Number.isFinite(prices.outputPerMillion) ||
    prices.outputPerMillion < 0
  ) {
    throw new RangeError("Verified finite non-negative token prices are required.");
  }
}

function coversContextWindow(
  thresholds: Array<{
    minimumInputTokens?: number | null;
    maximumInputTokens?: number | null;
  }>,
  contextWindow: number,
): boolean {
  const ordered = [...thresholds].sort(
    (left, right) =>
      (left.minimumInputTokens ?? 0) - (right.minimumInputTokens ?? 0),
  );
  let nextMinimum = 0;
  for (const threshold of ordered) {
    const minimum = threshold.minimumInputTokens ?? 0;
    const maximum = threshold.maximumInputTokens ?? contextWindow;
    if (minimum > nextMinimum || maximum < minimum) return false;
    nextMinimum = maximum + 1;
    if (nextMinimum > contextWindow) return true;
  }
  return nextMinimum > contextWindow;
}

export function calculateWorstCaseReservationMicroUsd(
  maximumInputTokens: number,
  maximumOutputTokens: number,
  prices: TokenPrices,
): number {
  assertTokenPrices(prices);
  if (
    !Number.isSafeInteger(maximumInputTokens) ||
    maximumInputTokens < 0 ||
    !Number.isSafeInteger(maximumOutputTokens) ||
    maximumOutputTokens < 0
  ) {
    throw new RangeError("Token limits must be finite non-negative integers.");
  }

  const maximumOutputAndThinkingTokens = maximumOutputTokens * 2;
  const microUsd =
    maximumInputTokens * prices.inputPerMillion +
    maximumOutputAndThinkingTokens * prices.outputPerMillion;
  if (!Number.isSafeInteger(Math.ceil(microUsd))) {
    throw new RangeError("The maximum AI request charge is outside the safe numeric range.");
  }
  return Math.ceil(microUsd);
}

export function calculateActualUsageMicroUsd(
  usage: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
    total_tool_use_tokens?: number;
  },
  prices: TokenPrices,
): number | null {
  assertTokenPrices(prices);
  const tokenCounts = [
    usage.total_input_tokens,
    usage.total_output_tokens,
    usage.total_thought_tokens,
    usage.total_tool_use_tokens ?? 0,
  ];
  if (
    tokenCounts.some((count) =>
      count === undefined || !Number.isSafeInteger(count) || count < 0,
    )
  ) {
    return null;
  }

  const [inputTokens = 0, outputTokens = 0, thoughtTokens = 0, toolTokens = 0] =
    tokenCounts;
  const microUsd =
    (inputTokens + toolTokens) * prices.inputPerMillion +
    (outputTokens + thoughtTokens) * prices.outputPerMillion;
  if (!Number.isSafeInteger(Math.ceil(microUsd))) {
    throw new RangeError("The calculated AI request charge is outside the safe numeric range.");
  }
  return Math.ceil(microUsd);
}

export function secondsUntilUtcBudgetReset(now = new Date()): number {
  const nextUtcDay = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
  );
  return Math.max(1, Math.ceil((nextUtcDay - now.getTime()) / 1000));
}
