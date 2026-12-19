import type { QualityRequirement, TaskType } from "../workload/schema";
import { MODELS } from "./models";

export type Tier = "frontier" | "strong" | "basic" | "unsuitable";

export const BENCHMARK_SOURCE = {
  name: "Artificial Analysis Intelligence Index",
  url: "https://artificialanalysis.ai/leaderboards/models",
  checkedOn: "2026-12-18",
};

/**
 * Artificial Analysis Intelligence Index, as listed on 2026-12-18 (best listed
 * variant of each model). null = the model is listed without a score.
 */
export const INTELLIGENCE_INDEX: Record<string, number | null> = {
  "claude-fable-5-2": 65,
  "gpt-6.3-astra": 64,
  "gemini-4-neon": 62,
  "gemini-4-carbon": 60,
  "claude-opus-5-5": 59,
  "gpt-6.2-sol": 57,
  "claude-sonnet-5-5": 55,
  "gemini-4-hydrogen": 54,
  "together-qwen4-max": 43,
  "deepseek-flash": 41,
  "together-deepseek-v4-1-flash": 41,
  "claude-haiku-5-5": 37,
  "gpt-6-luna": 28,
  "mistral-large-4": 26,
  "deepseek-v4-pro": 23,
  "gemini-3.5-flash-lite": 12,
  "mistral-small-4": 4,
  "groq-gpt-oss-120b": 4,
  "groq-gpt-oss-20b": null,
  "ministral-3-3b": null,
  "together-qwen3-5-9b": null,
};

/**
 * Minimum index for each tier, per task. Easy tasks (classification) saturate
 * early, so small models reach "frontier" there; code and agentic work separate
 * models sharply, so the bars are higher. These thresholds are our judgment and
 * are explained in MODEL_TIERS.md.
 */
export const TIER_THRESHOLDS: Record<TaskType, { frontier: number; strong: number; basic: number }> = {
  chat: { frontier: 55, strong: 35, basic: 10 },
  classification: { frontier: 35, strong: 20, basic: 0 },
  summarisation: { frontier: 50, strong: 25, basic: 5 },
  rag: { frontier: 52, strong: 30, basic: 10 },
  code: { frontier: 57, strong: 50, basic: 37 },
  agentic: { frontier: 59, strong: 54, basic: 41 },
};

/** Small open models with no published index score: placed by hand (see MODEL_TIERS.md). */
const UNSCORED_SMALL_MODEL: Record<TaskType, Tier> = {
  chat: "basic",
  classification: "basic",
  summarisation: "basic",
  rag: "basic",
  code: "unsuitable",
  agentic: "unsuitable",
};

export function tierFor(modelId: string, task: TaskType): Tier {
  const index = INTELLIGENCE_INDEX[modelId];
  if (index === undefined) return "unsuitable";
  if (index === null) return UNSCORED_SMALL_MODEL[task];
  const t = TIER_THRESHOLDS[task];
  if (index >= t.frontier) return "frontier";
  if (index >= t.strong) return "strong";
  if (index >= t.basic) return "basic";
  return "unsuitable";
}

const TIER_RANK: Record<Tier, number> = { unsuitable: 0, basic: 1, strong: 2, frontier: 3 };

const REQUIRED_RANK: Record<QualityRequirement, number> = {
  frontier: TIER_RANK.frontier,
  "good-enough": TIER_RANK.strong,
  cheapest: TIER_RANK.basic,
};

export function meetsRequirement(tier: Tier, requirement: QualityRequirement): boolean {
  return TIER_RANK[tier] >= REQUIRED_RANK[requirement];
}

/** Every catalogue model must have a benchmark entry; checked by tests. */
export function modelsMissingBenchmark(): string[] {
  return MODELS.filter((m) => !(m.id in INTELLIGENCE_INDEX)).map((m) => m.id);
}
