import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { createHash } from "node:crypto";
import { findModel } from "../catalog/models";
import { DailyBudget, type Reservation } from "../server/budget";
import { env } from "../server/env";
import { getKeyValue, getRedis } from "../server/kv";
import { PROMPT_VERSION, SYSTEM_PROMPT, buildUserMessage } from "./prompt";
import { llmIntakeSchema, normalizeIntake, type IntakeDraft } from "./schema";

/** Output cap. A 5-line JSON answer is ~1k tokens; the rest is headroom for thinking. */
const MAX_OUTPUT_TOKENS = 3_000;
const TIMEOUT_MS = 15_000;
const CACHE_TTL_SECONDS = 7 * 86_400;

export class IntakeUnavailableError extends Error {
  constructor(public readonly code: "disabled" | "budget" | "upstream" | "invalid", message: string) {
    super(message);
    this.name = "IntakeUnavailableError";
  }
}

let client: Anthropic | undefined;
function anthropic() {
  // maxRetries 0: a retry doubles worst-case spend and latency; the UI falls back instead.
  client ??= new Anthropic({ apiKey: env.anthropicApiKey(), maxRetries: 0, timeout: TIMEOUT_MS });
  return client;
}

/**
 * Worst case for one call, priced at the model's list rates. Token counts are
 * bounded by bytes: no tokenizer emits more tokens than UTF-8 bytes, so the
 * reservation is a true upper bound without a count_tokens round trip. The whole
 * input is priced as a cache write (the most expensive input rate).
 */
export function worstCaseCostUsd(modelId: string, description: string): number {
  const model = findModel(modelId);
  if (!model) throw new IntakeUnavailableError("disabled", `INTAKE_MODEL ${modelId} is not in the price catalogue`);
  const inputBound = new TextEncoder().encode(SYSTEM_PROMPT + buildUserMessage(description)).byteLength + 64;
  const inputRate = Math.max(model.standard.input, model.standard.cacheWrite ?? 0);
  return (inputBound * inputRate + MAX_OUTPUT_TOKENS * model.standard.output) / 1_000_000;
}

function actualCostUsd(modelId: string, usage: Anthropic.Usage): number {
  const r = findModel(modelId)!.standard;
  return (
    (usage.input_tokens * r.input +
      (usage.cache_creation_input_tokens ?? 0) * (r.cacheWrite ?? r.input) +
      (usage.cache_read_input_tokens ?? 0) * (r.cacheRead ?? r.input) +
      usage.output_tokens * r.output) /
    1_000_000
  );
}

function cacheKey(modelId: string, description: string) {
  const normalized = description.trim().replace(/\s+/g, " ").toLowerCase();
  return `intake:${PROMPT_VERSION}:${modelId}:${createHash("sha256").update(normalized).digest("hex")}`;
}

export async function extractWorkload(description: string): Promise<IntakeDraft & { cached: boolean }> {
  if (!env.intakeEnabled()) {
    throw new IntakeUnavailableError("disabled", "AI intake is switched off.");
  }
  // An in-memory budget is per server instance, so it can't enforce a global cap.
  if (env.isProduction() && !getRedis()) {
    throw new IntakeUnavailableError("disabled", "AI intake needs a shared budget store in production.");
  }

  const modelId = env.intakeModel();
  const kv = getKeyValue();
  const key = cacheKey(modelId, description);
  const hit = await kv.getJson<IntakeDraft>(key);
  if (hit) return { ...hit, cached: true };

  const budget = new DailyBudget(kv, env.dailyBudgetUsd());
  let reservation: Reservation;
  try {
    reservation = await budget.reserve(worstCaseCostUsd(modelId, description));
  } catch {
    throw new IntakeUnavailableError("budget", "Today's AI budget is used up.");
  }

  let message;
  try {
    message = await anthropic().messages.parse({
      model: modelId,
      max_tokens: MAX_OUTPUT_TOKENS,
      // Extraction is easy; low effort keeps thinking (and output cost) small.
      output_config: { effort: "low", format: zodOutputFormat(llmIntakeSchema) },
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: buildUserMessage(description) }],
    });
  } catch (error) {
    // Keep the full reservation: a timed-out request may still have been billed.
    console.error("[intake] model call failed", error instanceof Anthropic.APIError ? error.status : error);
    throw new IntakeUnavailableError("upstream", "The AI service didn't answer in time.");
  }

  await budget.settle(reservation, actualCostUsd(modelId, message.usage));

  if (message.stop_reason !== "end_turn" || !message.parsed_output) {
    throw new IntakeUnavailableError("invalid", `The AI answer was unusable (${message.stop_reason}).`);
  }

  let draft: IntakeDraft;
  try {
    draft = normalizeIntake(message.parsed_output);
  } catch {
    throw new IntakeUnavailableError("invalid", "The AI answer didn't describe any workload.");
  }

  await kv.setJson(key, draft, CACHE_TTL_SECONDS);
  return { ...draft, cached: false };
}
