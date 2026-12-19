import type { Tier } from "../catalog/tiers";

export const LEVERS = ["downgrade", "routing", "batch", "caching"] as const;
export type Lever = (typeof LEVERS)[number];

export const LEVER_LABELS: Record<Lever, string> = {
  downgrade: "Model switch",
  routing: "Routing easy requests",
  batch: "Batch / off-peak",
  caching: "Prompt caching",
};

export interface Allocation {
  modelId: string;
  /** Share of the line's requests (0..1). */
  share: number;
  /** Share of this allocation's requests sent through batch / off-peak (0..1). */
  batchShare: number;
  /** Caching that is in effect: automatic (provider default), explicit (we tell you to turn it on) or none. */
  caching: "automatic" | "explicit" | "none";
  /** Estimated cache-hit rate on the real-time part, when caching applies. */
  cacheHitRate: number | null;
}

export interface ModelOption {
  modelId: string;
  tier: Tier;
  /** Monthly cost at list price with no levers. */
  listMonthly: number;
  /** Monthly cost with this model as primary and every lever applied. */
  optimizedMonthly: number;
  isCurrent: boolean;
  isRecommended: boolean;
  tradeoffs: string[];
}

export interface LineResult {
  lineId: string;
  name: string;
  currentModelId: string;
  currentTier: Tier;
  /** What the line costs today (including caching the provider already applies automatically). */
  currentMonthly: number;
  optimizedMonthly: number;
  /** Cost after each lever, in application order: [current, downgrade, routing, batch, caching]. */
  stages: number[];
  levers: Record<Lever, number>;
  primaryModelId: string;
  allocations: Allocation[];
  reason: string;
  options: ModelOption[];
  warnings: string[];
}

export type Verdict = "big" | "normal" | "efficient";

export interface AnalysisResult {
  catalogVersion: string;
  lines: LineResult[];
  currentMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: Record<Lever, number>;
  /** Extra monthly saving if the optimized spend ran on Meterline committed capacity. */
  meterlineMonthly: number;
  verdict: Verdict;
}
