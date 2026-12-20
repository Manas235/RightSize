import { z } from "zod";
import { findModel } from "../catalog/models";
import {
  LIMITS,
  QUALITY_REQUIREMENTS,
  TASK_DEFAULTS,
  TASK_TYPES,
  type WorkloadLine,
} from "../workload/schema";

export const MAX_DESCRIPTION_CHARS = 1_500;
export const MAX_DRAFT_LINES = 5;

export const intakeRequestSchema = z.object({
  description: z.string().trim().min(15).max(MAX_DESCRIPTION_CHARS),
});

export const INFERABLE_FIELDS = [
  "name",
  "modelId",
  "monthlyRequests",
  "inputTokens",
  "outputTokens",
  "taskType",
  "quality",
  "prefixPct",
  "batchPct",
] as const;
export type InferableField = (typeof INFERABLE_FIELDS)[number];

/**
 * The shape we ask the model to produce (sent as a JSON schema via structured
 * outputs). It is deliberately loose: every value may be null, and range checks
 * happen in `normalizeIntake`, not in the model's head.
 */
export const llmIntakeSchema = z.object({
  lines: z.array(
    z.object({
      name: z.string(),
      modelId: z.string().nullable(),
      monthlyRequests: z.number().nullable(),
      inputTokens: z.number().nullable(),
      outputTokens: z.number().nullable(),
      taskType: z.enum(TASK_TYPES).nullable(),
      quality: z.enum(QUALITY_REQUIREMENTS).nullable(),
      prefixPct: z.number().nullable(),
      batchPct: z.number().nullable(),
      inferred: z.array(z.enum(INFERABLE_FIELDS)),
    }),
  ),
  notes: z.array(z.string()),
});
export type LlmIntake = z.infer<typeof llmIntakeSchema>;

/** A reviewed-but-not-yet-accepted line. modelId may be missing: the user must choose. */
export type DraftLine = Omit<WorkloadLine, "id" | "modelId"> & {
  modelId: string | null;
  inferred: InferableField[];
};

export interface IntakeDraft {
  lines: DraftLine[];
  notes: string[];
}

export class InvalidIntakeError extends Error {
  constructor(reason: string) {
    super(`Intake output rejected: ${reason}`);
    this.name = "InvalidIntakeError";
  }
}

const isFiniteNumber = (n: number | null): n is number => n !== null && Number.isFinite(n);

function clampInt(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Turn raw model output into draft lines the user can review.
 * - re-validates the structure (never trust the provider's schema enforcement alone)
 * - drops unknown model ids instead of guessing
 * - fills missing values with task defaults and marks every such value as inferred
 * - rejects output with no usable lines, so the UI falls back to the manual form
 */
export function normalizeIntake(raw: unknown): IntakeDraft {
  const parsed = llmIntakeSchema.safeParse(raw);
  if (!parsed.success) throw new InvalidIntakeError("does not match schema");
  if (parsed.data.lines.length === 0) throw new InvalidIntakeError("no workload lines");

  const notes = parsed.data.notes.map((n) => n.slice(0, 240)).slice(0, 5);
  const rawLines = parsed.data.lines.slice(0, MAX_DRAFT_LINES);
  const omittedModelIndices = new Set<number>();

  const lines = rawLines.map((raw, i): DraftLine => {
    const inferred = new Set<InferableField>(raw.inferred);
    const mark = (field: InferableField) => inferred.add(field);

    const taskType = raw.taskType ?? (mark("taskType"), "chat");
    const defaults = TASK_DEFAULTS[taskType];

    let modelId = raw.modelId;
    if (modelId === null) {
      omittedModelIndices.add(i);
    } else if (!findModel(modelId)) {
      notes.push(`"${modelId.slice(0, 60)}" isn't in our catalogue, so pick the closest model by hand.`);
      modelId = null;
    }
    if (modelId === null) inferred.delete("modelId");

    const num = (
      field: "monthlyRequests" | "inputTokens" | "outputTokens",
      value: number | null,
      fallback: number,
      max: number,
    ) => {
      if (isFiniteNumber(value) && value >= 1) return clampInt(value, 1, max);
      mark(field);
      return fallback;
    };
    const pctOf = (field: "prefixPct" | "batchPct", value: number | null, fallback: number) => {
      if (isFiniteNumber(value) && value >= 0 && value <= 100) return Math.round(value);
      mark(field);
      return fallback;
    };

    const name = raw.name.trim().slice(0, 80) || `Workload ${i + 1}`;
    return {
      name,
      modelId,
      monthlyRequests: num("monthlyRequests", raw.monthlyRequests, 10_000, LIMITS.maxMonthlyRequests),
      inputTokens: num("inputTokens", raw.inputTokens, defaults.inputTokens, LIMITS.maxInputTokens),
      outputTokens: num("outputTokens", raw.outputTokens, defaults.outputTokens, LIMITS.maxOutputTokens),
      taskType,
      quality: raw.quality ?? (mark("quality"), defaults.quality),
      prefixPct: pctOf("prefixPct", raw.prefixPct, defaults.prefixPct),
      batchPct: pctOf("batchPct", raw.batchPct, defaults.batchPct),
      inferred: INFERABLE_FIELDS.filter((f) => inferred.has(f)),
    };
  });

  // If the user named one model for their stack (e.g. "on GPT-4-class models") and omitted it
  // on a sibling workload (modelId === null), carry that model over and badge it as an AI guess.
  const distinctModels = new Set(lines.map((l) => l.modelId).filter((id): id is string => Boolean(id)));
  if (distinctModels.size === 1 && omittedModelIndices.size > 0) {
    const sharedModelId = [...distinctModels][0];
    for (const idx of omittedModelIndices) {
      const target = lines[idx];
      if (!target || target.modelId !== null) continue;
      const nextInferred = new Set<InferableField>(target.inferred);
      nextInferred.add("modelId");
      target.modelId = sharedModelId;
      target.inferred = INFERABLE_FIELDS.filter((f) => nextInferred.has(f));
    }
  }

  return { lines, notes: notes.slice(0, 6) };
}
