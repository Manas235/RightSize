import { z } from "zod";
import { MODEL_IDS } from "../catalog/models";

export const TASK_TYPES = ["chat", "classification", "summarisation", "code", "rag", "agentic"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat / assistant",
  classification: "Classification / extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

export const QUALITY_REQUIREMENTS = ["frontier", "good-enough", "cheapest"] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  "good-enough": "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const LIMITS = {
  maxLines: 10,
  maxMonthlyRequests: 5_000_000_000,
  maxInputTokens: 2_000_000,
  maxOutputTokens: 200_000,
} as const;

const int = (max: number) => z.number().int().min(1).max(max);
const percent = z.number().min(0).max(100);

export const workloadLineSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(80),
  modelId: z.enum(MODEL_IDS),
  monthlyRequests: int(LIMITS.maxMonthlyRequests),
  inputTokens: int(LIMITS.maxInputTokens),
  outputTokens: int(LIMITS.maxOutputTokens),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY_REQUIREMENTS),
  /** Share of each request's input that is an identical prefix (system prompt, shared docs). */
  prefixPct: percent,
  /** Share of requests that can wait up to 24 hours. */
  batchPct: percent,
});

export const workloadSchema = z.object({
  lines: z.array(workloadLineSchema).min(1).max(LIMITS.maxLines),
  /** Only recommend models from the provider each line already uses. */
  sameProviderOnly: z.boolean(),
});

export type WorkloadLine = z.infer<typeof workloadLineSchema>;
export type Workload = z.infer<typeof workloadSchema>;

/**
 * Typical per-request token shapes per task. Used as starting values in the form
 * and as the defaults the AI intake falls back to (always marked as inferred).
 */
export const TASK_DEFAULTS: Record<TaskType, Pick<WorkloadLine, "inputTokens" | "outputTokens" | "prefixPct" | "batchPct" | "quality">> = {
  chat: { inputTokens: 2_000, outputTokens: 350, prefixPct: 50, batchPct: 0, quality: "good-enough" },
  classification: { inputTokens: 800, outputTokens: 30, prefixPct: 60, batchPct: 80, quality: "cheapest" },
  summarisation: { inputTokens: 4_000, outputTokens: 400, prefixPct: 10, batchPct: 50, quality: "good-enough" },
  code: { inputTokens: 6_000, outputTokens: 900, prefixPct: 40, batchPct: 0, quality: "frontier" },
  rag: { inputTokens: 5_000, outputTokens: 400, prefixPct: 20, batchPct: 0, quality: "good-enough" },
  agentic: { inputTokens: 12_000, outputTokens: 800, prefixPct: 60, batchPct: 0, quality: "frontier" },
};

export function newLine(id: string, overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  const taskType = overrides.taskType ?? "chat";
  return {
    id,
    name: "Support assistant",
    modelId: "gpt-6.3-astra",
    monthlyRequests: 50_000,
    taskType,
    ...TASK_DEFAULTS[taskType],
    ...overrides,
  };
}
