import type { WorkloadLine } from "../schemas";
import {
  assertFiniteCost,
  costForTokens,
  pricesForModel,
  type EngineOptions,
} from "./shared";
import type { UsageSegment } from "./batch";

export type CacheOptimization = {
  cost: number;
  savings: number;
  warnings: string[];
  applied: boolean;
};

export function optimizePromptCaching(
  line: WorkloadLine,
  segment: UsageSegment,
  options: Pick<
    EngineOptions,
    | "pricingPeriod"
    | "cacheHitRateOnRepeatedPrefix"
    | "cacheWriteRateOnRepeatedPrefix"
    | "cacheRetentionHours"
  >,
): CacheOptimization {
  const model = segment.model;
  const originalCost = segment.monthlyCost;
  if (segment.batch || line.repeatedPromptPrefixPercentage === 0) {
    return { cost: originalCost, savings: 0, warnings: [], applied: false };
  }
  const warning = (reason: string): CacheOptimization => ({
    cost: originalCost,
    savings: 0,
    warnings: [`Prompt caching was skipped for ${model.officialName}: ${reason}`],
    applied: false,
  });
  if (model.caching !== "supported") {
    return warning(`caching is ${model.caching}, not verified as supported.`);
  }

  const details = model.pricingDetails;
  const minimumPrefix = details?.minimumCacheablePrefixTokens;
  if (minimumPrefix == null) {
    return warning("the minimum cacheable prefix length is unknown.");
  }
  const repeatedPrefixTokensPerRequest =
    line.averageInputTokens * (line.repeatedPromptPrefixPercentage / 100);
  if (repeatedPrefixTokensPerRequest < minimumPrefix) {
    return warning(
      `the estimated repeated prefix (${repeatedPrefixTokensPerRequest} tokens) is below the verified minimum (${minimumPrefix}).`,
    );
  }

  const prices = pricesForModel(model, line, options.pricingPeriod);
  const readPrice = prices.cacheRead;
  if (readPrice == null) {
    return warning("cache read pricing is unavailable.");
  }
  const writeBilling = details?.cacheWriteBilling;
  if (!writeBilling || writeBilling === "unverified") {
    return warning("cache-write billing is unknown.");
  }
  let writePricePerMillion: number;
  let writeDurationHours: number | null = null;
  if (writeBilling === "standard-input-rate") {
    if (!details?.cacheMode?.startsWith("implicit")) {
      return warning("standard-input cache writes are only verified for implicit caching.");
    }
    writePricePerMillion = prices.input;
  } else {
    const writeRate = getWriteRate(
      prices.cacheWriteDurations,
      options.cacheRetentionHours,
    );
    if (writeRate == null) {
      return warning("no verified cache-write duration covers the configured retention.");
    }
    writePricePerMillion = writeRate.pricePerMillion;
    writeDurationHours = writeRate.durationHours;
  }

  const storagePricing = details?.cacheStoragePricing;
  let storagePerMillionPerHour: number;
  let storageHours = options.cacheRetentionHours;
  if (storagePricing === "not-separately-billed") {
    storagePerMillionPerHour = 0;
  } else if (
    storagePricing === "per-token-hour" &&
    details?.cacheStorageCostPerMillionPerHour != null
  ) {
    if (writeDurationHours == null) {
      return warning("cache storage duration is unknown for standard-rate cache writes.");
    }
    storagePerMillionPerHour = details.cacheStorageCostPerMillionPerHour;
    storageHours = Math.max(storageHours, writeDurationHours);
  } else {
    return warning("cache storage charges are unknown or incomplete.");
  }
  if (
    options.cacheHitRateOnRepeatedPrefix + options.cacheWriteRateOnRepeatedPrefix > 1
  ) {
    return warning("configured cache-hit and cache-write shares exceed the repeated-prefix share.");
  }
  const totalInputTokens =
    line.monthlyRequests * segment.requestShare * line.averageInputTokens;
  const repeatedTokens =
    totalInputTokens * (line.repeatedPromptPrefixPercentage / 100);
  const nonRepeatedTokens = totalInputTokens - repeatedTokens;
  const hitTokens = repeatedTokens * options.cacheHitRateOnRepeatedPrefix;
  const writeTokens = repeatedTokens * options.cacheWriteRateOnRepeatedPrefix;
  const missTokens = repeatedTokens - hitTokens - writeTokens;
  const outputTokens =
    line.monthlyRequests * segment.requestShare * line.averageOutputTokens;
  const cachedCost = assertFiniteCost(
    costForTokens(nonRepeatedTokens, prices.input) +
    costForTokens(hitTokens, readPrice) +
    costForTokens(writeTokens, writePricePerMillion) +
    costForTokens(missTokens, prices.input) +
    costForTokens(outputTokens, prices.output) +
    costForTokens(
      writeTokens * storageHours,
      storagePerMillionPerHour,
    ),
    `Cached monthly cost for ${model.officialName}`,
  );
  if (cachedCost >= originalCost) {
    return {
      cost: originalCost,
      savings: 0,
      warnings: [`Prompt caching was not applied to ${model.officialName} because estimated read, write and storage charges do not reduce cost.`],
      applied: false,
    };
  }
  return {
    cost: cachedCost,
    savings: originalCost - cachedCost,
    warnings: [],
    applied: true,
  };
}

function getWriteRate(
  durations: Record<string, number | null> | undefined,
  retentionHours: number,
): { pricePerMillion: number; durationHours: number } | null {
  if (!durations || Object.keys(durations).length === 0) return null;

  const parsed = Object.entries(durations).flatMap(([label, price]) => {
    const match = /^(\d+)(m|h)PerMillion$/.exec(label);
    if (!match || price == null) return [];
    const amount = Number(match[1]);
    const durationHours = match[2] === "m" ? amount / 60 : amount;
    return [{ durationHours, pricePerMillion: price }];
  });
  const eligible = parsed
    .filter((item) => item.durationHours >= retentionHours)
    .sort((a, b) => a.pricePerMillion - b.pricePerMillion);
  const selected = eligible[0];
  if (!selected) return null;
  return { pricePerMillion: selected.pricePerMillion, durationHours: selected.durationHours };
}
