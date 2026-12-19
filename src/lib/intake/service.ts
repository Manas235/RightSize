import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { GoogleGenAI } from "@google/genai";
import { createHash, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findModel } from "../catalog/models";
import { DailyBudget, type Reservation } from "../server/budget";
import { env } from "../server/env";
import { getKeyValue, getRedis } from "../server/kv";
import { getSupabase } from "../server/supabase";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "../workload/schema";
import { PROMPT_VERSION, SYSTEM_PROMPT, buildUserMessage } from "./prompt";
import { INFERABLE_FIELDS, llmIntakeSchema, normalizeIntake, type IntakeDraft } from "./schema";

/** Output cap. A 5-line JSON answer is ~1k tokens; the rest is headroom for thinking. */
const MAX_OUTPUT_TOKENS = 3_000;
const TIMEOUT_MS = 18_000;
const CACHE_TTL_SECONDS = 7 * 86_400;

const GEMINI_INTAKE_SCHEMA = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          modelId: { type: "string", nullable: true },
          monthlyRequests: { type: "number", nullable: true },
          inputTokens: { type: "number", nullable: true },
          outputTokens: { type: "number", nullable: true },
          taskType: { type: "string", nullable: true, enum: [...TASK_TYPES] },
          quality: { type: "string", nullable: true, enum: [...QUALITY_REQUIREMENTS] },
          prefixPct: { type: "number", nullable: true },
          batchPct: { type: "number", nullable: true },
          inferred: {
            type: "array",
            items: { type: "string", enum: [...INFERABLE_FIELDS] },
          },
        },
        required: [
          "name",
          "modelId",
          "monthlyRequests",
          "inputTokens",
          "outputTokens",
          "taskType",
          "quality",
          "prefixPct",
          "batchPct",
          "inferred",
        ],
      },
    },
    notes: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["lines", "notes"],
};

export class IntakeUnavailableError extends Error {
  constructor(public readonly code: "disabled" | "budget" | "upstream" | "invalid", message: string) {
    super(message);
    this.name = "IntakeUnavailableError";
  }
}

let anthropicClient: Anthropic | undefined;
function anthropic() {
  // maxRetries 0: a retry doubles worst-case spend and latency; the UI falls back instead.
  anthropicClient ??= new Anthropic({
    apiKey: env.anthropicApiKey(),
    maxRetries: 0,
    timeout: TIMEOUT_MS,
  });
  return anthropicClient;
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

function actualAnthropicCostUsd(modelId: string, usage: Anthropic.Usage): number {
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

interface BudgetHandle {
  settle(actualUsd: number): Promise<void>;
}

async function reserveBudget(
  worstUsd: number,
  supabase: SupabaseClient | null,
): Promise<BudgetHandle> {
  const redis = getRedis();
  if (redis || !supabase) {
    const budget = new DailyBudget(getKeyValue(), env.dailyBudgetUsd());
    let reservation: Reservation;
    try {
      reservation = await budget.reserve(worstUsd);
    } catch {
      throw new IntakeUnavailableError("budget", "Today's AI budget is used up.");
    }
    return {
      settle: async (actualUsd: number) => {
        await budget.settle(reservation, actualUsd);
      },
    };
  }

  // Use the atomic $5/UTC day Supabase Postgres RPCs (`reserve_ai_daily_budget` / `settle_ai_daily_budget`)
  const reservationId = randomUUID();
  const budgetDate = new Date().toISOString().slice(0, 10);
  const reservedMicroUsd = Math.min(5_000_000, Math.max(1, Math.ceil(worstUsd * 1_000_000)));
  const { data, error } = await supabase.rpc("reserve_ai_daily_budget", {
    p_budget_date: budgetDate,
    p_reservation_id: reservationId,
    p_reserved_micro_usd: reservedMicroUsd,
  });
  if (error) {
    console.error("[intake] supabase budget reserve failed", error.message);
    throw new IntakeUnavailableError("budget", "Could not verify today's AI budget.");
  }
  const row = Array.isArray(data) ? data[0] : data;
  const reserved = typeof row === "boolean" ? row : Boolean(row?.reserve_ai_daily_budget ?? row?.reserved ?? row);
  if (!reserved) {
    throw new IntakeUnavailableError("budget", "Today's AI budget is used up.");
  }

  return {
    settle: async (actualUsd: number) => {
      const actualMicroUsd = Math.max(0, Math.ceil(actualUsd * 1_000_000));
      const { error: settleError } = await supabase.rpc("settle_ai_daily_budget", {
        p_reservation_id: reservationId,
        p_actual_micro_usd: actualMicroUsd,
      });
      if (settleError) {
        console.error("[intake] supabase budget settle failed", settleError.message);
      }
    },
  };
}

async function callGeminiIntake(modelId: string, description: string): Promise<{ raw: unknown; actualUsd: number }> {
  const apiKey = env.geminiApiKey();
  if (!apiKey) throw new IntakeUnavailableError("disabled", "GEMINI_API_KEY is not configured.");
  const ai = new GoogleGenAI({ apiKey });
  const userMessage = buildUserMessage(description);
  const systemInstruction = `${SYSTEM_PROMPT}\nReturn ONLY valid JSON matching this schema: ${JSON.stringify(GEMINI_INTAKE_SCHEMA)}`;

  let textOutput: string | undefined;
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    const interaction = await ai.interactions.create(
      {
        model: modelId,
        store: false,
        automatic_continuation: false,
        input: userMessage,
        system_instruction: systemInstruction,
        generation_config: {
          max_output_tokens: MAX_OUTPUT_TOKENS,
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: GEMINI_INTAKE_SCHEMA,
        },
      },
      { timeout: TIMEOUT_MS, maxRetries: 0 },
    );

    const anyInteraction = interaction as unknown as {
      output_text?: string;
      outputs?: Array<{ type?: string; text?: string }>;
      usage?: {
        total_input_tokens?: number;
        total_output_tokens?: number;
        input_tokens?: number;
        output_tokens?: number;
      };
    };

    textOutput =
      anyInteraction.output_text ??
      anyInteraction.outputs?.find((o) => typeof o.text === "string")?.text;
    inputTokens =
      anyInteraction.usage?.total_input_tokens ?? anyInteraction.usage?.input_tokens ?? 0;
    outputTokens =
      anyInteraction.usage?.total_output_tokens ?? anyInteraction.usage?.output_tokens ?? 0;
  } catch (interactionError) {
    // Fallback to standard generateContent API for Gemini models that don't expose interactions
    console.warn("[intake] Gemini interactions failed, trying generateContent", interactionError instanceof Error ? interactionError.message : interactionError);
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: userMessage,
        config: {
          systemInstruction,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
        },
      });
      textOutput = response.text;
      inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
      outputTokens = response.usageMetadata?.candidatesTokenCount ?? 0;
    } catch (genError) {
      console.error("[intake] Gemini call failed", genError instanceof Error ? genError.message : genError);
      throw new IntakeUnavailableError("upstream", "The AI service didn't answer in time.");
    }
  }

  if (!textOutput) {
    throw new IntakeUnavailableError("invalid", "Gemini returned an empty answer.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(textOutput);
  } catch {
    throw new IntakeUnavailableError("invalid", "Gemini returned malformed JSON.");
  }

  const rates = findModel(modelId)?.standard ?? { input: 0.5, output: 3 };
  const actualUsd = (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;
  return { raw: parsed, actualUsd };
}

export async function extractWorkload(description: string): Promise<IntakeDraft & { cached: boolean }> {
  if (!env.intakeEnabled()) {
    throw new IntakeUnavailableError("disabled", "AI intake is switched off.");
  }

  const redis = getRedis();
  const supabase = getSupabase();
  // An in-memory budget is per server instance, so it can't enforce a global cap in production.
  if (env.isProduction() && !redis && !supabase) {
    throw new IntakeUnavailableError("disabled", "AI intake needs a shared budget store in production.");
  }

  const useGemini = Boolean(env.geminiApiKey());
  const modelId = useGemini ? env.geminiModelId() : env.intakeModel();
  const kv = getKeyValue();
  const key = cacheKey(modelId, description);
  const hit = await kv.getJson<IntakeDraft>(key);
  if (hit) return { ...hit, cached: true };

  // Price worst-case conservatively (fallback to safe $0.05 bound if a custom Gemini model isn't in catalog)
  const worstUsd = findModel(modelId)
    ? worstCaseCostUsd(modelId, description)
    : 0.05;
  const budgetHandle = await reserveBudget(worstUsd, supabase);

  let rawOutput: unknown;
  let actualUsd = worstUsd;

  if (useGemini) {
    try {
      const res = await callGeminiIntake(modelId, description);
      rawOutput = res.raw;
      actualUsd = res.actualUsd > 0 ? res.actualUsd : worstUsd;
    } catch (error) {
      await budgetHandle.settle(worstUsd);
      throw error;
    }
    await budgetHandle.settle(actualUsd);
  } else {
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
      await budgetHandle.settle(worstUsd);
      throw new IntakeUnavailableError("upstream", "The AI service didn't answer in time.");
    }

    await budgetHandle.settle(actualAnthropicCostUsd(modelId, message.usage));

    if (message.stop_reason !== "end_turn" || !message.parsed_output) {
      throw new IntakeUnavailableError("invalid", `The AI answer was unusable (${message.stop_reason}).`);
    }
    rawOutput = message.parsed_output;
  }

  let draft: IntakeDraft;
  try {
    draft = normalizeIntake(rawOutput);
  } catch {
    throw new IntakeUnavailableError("invalid", "The AI answer didn't describe any workload.");
  }

  await kv.setJson(key, draft, CACHE_TTL_SECONDS);
  return { ...draft, cached: false };
}
