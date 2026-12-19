import type { ModelSpec, Rates } from "../catalog/models";
import { UNKNOWN_CONTEXT_WINDOW } from "../catalog/models";

const TOKENS_PER_UNIT = 1_000_000;

/** Average minutes in a month (365.25 days / 12). */
export const MINUTES_PER_MONTH = (365.25 * 24 * 60) / 12;

export interface RequestShape {
  inputTokens: number;
  outputTokens: number;
  /** Tokens at the start of every request that are byte-identical across requests. */
  prefixTokens: number;
}

/** Long-context surcharges apply to the whole request once its input crosses a threshold. */
export function standardRates(model: ModelSpec, inputTokens: number): Rates {
  const long = model.longContext;
  return long && inputTokens > long.aboveInputTokens ? long.rates : model.standard;
}

/**
 * Batch / off-peak rates. Providers publish these for the base tier; for a long
 * request we scale the long-context rate by the same discount.
 */
export function batchRates(model: ModelSpec, inputTokens: number): Rates | null {
  if (!model.batch) return null;
  const base = model.standard;
  const long = model.longContext;
  if (!long || inputTokens <= long.aboveInputTokens) return model.batch.rates;
  return {
    input: long.rates.input * (model.batch.rates.input / base.input),
    output: long.rates.output * (model.batch.rates.output / base.output),
  };
}

export function fitsContext(model: ModelSpec, shape: RequestShape): boolean {
  const window = model.contextWindow ?? UNKNOWN_CONTEXT_WINDOW;
  return shape.inputTokens + shape.outputTokens <= window;
}

/**
 * Probability that a request finds the prefix still cached.
 *
 * Every provider we model refreshes the cache lifetime on each hit, so the prefix
 * is warm unless no request arrived in the last `ttl` minutes. Treating arrivals as
 * a Poisson process with rate λ per minute: P(hit) = 1 − e^(−λ·ttl).
 * Real traffic is burstier (busy hours), which only raises the true hit rate, so
 * this is a conservative estimate. It assumes one shared prefix per workload line.
 */
export function cacheHitRate(requestsPerMonth: number, ttlMinutes: number): number {
  if (requestsPerMonth <= 0 || ttlMinutes <= 0) return 0;
  const perMinute = requestsPerMonth / MINUTES_PER_MONTH;
  return 1 - Math.exp(-perMinute * ttlMinutes);
}

export interface SegmentCost {
  cost: number;
  /** Cache-hit probability used, or null when caching was not applied. */
  hitRate: number | null;
}

function usd(tokens: number, perMillion: number): number {
  return (tokens * perMillion) / TOKENS_PER_UNIT;
}

/** Monthly cost of `requests` real-time requests, optionally with prompt caching. */
export function realtimeCost(
  model: ModelSpec,
  requests: number,
  shape: RequestShape,
  withCache: boolean,
): SegmentCost {
  if (requests <= 0) return { cost: 0, hitRate: null };
  const rates = standardRates(model, shape.inputTokens);
  const uncached = requests * (usd(shape.inputTokens, rates.input) + usd(shape.outputTokens, rates.output));

  const rules = model.caching;
  const canCache =
    withCache &&
    rules !== undefined &&
    rates.cacheRead !== undefined &&
    rates.cacheWrite !== undefined &&
    shape.prefixTokens >= rules.minPrefixTokens;
  if (!canCache) return { cost: uncached, hitRate: null };

  const hit = cacheHitRate(requests, rules.ttlMinutes);
  const prefix = shape.prefixTokens;
  const perRequest =
    usd(shape.inputTokens - prefix, rates.input) +
    usd(prefix, hit * rates.cacheRead! + (1 - hit) * rates.cacheWrite!) +
    usd(shape.outputTokens, rates.output);
  return { cost: requests * perRequest, hitRate: hit };
}

/** Monthly cost of `requests` sent through the batch API (or off-peak window). No caching. */
export function batchCost(model: ModelSpec, requests: number, shape: RequestShape): number {
  if (requests <= 0) return 0;
  const rates = batchRates(model, shape.inputTokens);
  if (!rates) throw new Error(`${model.id} has no batch pricing`);
  return requests * (usd(shape.inputTokens, rates.input) + usd(shape.outputTokens, rates.output));
}

/** Per-request list price, used to rank models. */
export function perRequestListCost(model: ModelSpec, shape: RequestShape): number {
  const rates = standardRates(model, shape.inputTokens);
  return usd(shape.inputTokens, rates.input) + usd(shape.outputTokens, rates.output);
}
