import "server-only";

import { randomUUID } from "node:crypto";
import {
  AI_DAILY_BUDGET_MICRO_USD,
  secondsUntilUtcBudgetReset,
} from "@/lib/ai-budget";
import { createServiceSupabaseClient } from "./supabase";

export class AIDailyBudgetExceededError extends Error {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = secondsUntilUtcBudgetReset()) {
    super("The daily $5 AI generation budget has been reached. Try again after 00:00 UTC.");
    this.name = "AIDailyBudgetExceededError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class AIBudgetUnavailableError extends Error {
  constructor(message = "The daily AI budget service is unavailable; no Gemini generation was started.") {
    super(message);
    this.name = "AIBudgetUnavailableError";
  }
}

export type AIBudgetReservation = {
  reservationId: string;
  budgetDate: string;
  reservedMicroUsd: number;
};

export async function reserveDailyAIBudget(
  reservedMicroUsd: number,
): Promise<AIBudgetReservation> {
  if (
    !Number.isSafeInteger(reservedMicroUsd) ||
    reservedMicroUsd < 1 ||
    reservedMicroUsd > AI_DAILY_BUDGET_MICRO_USD
  ) {
    throw new AIBudgetUnavailableError("The maximum request charge is invalid or exceeds the daily budget.");
  }

  const reservationId = randomUUID();
  const budgetDate = new Date().toISOString().slice(0, 10);
  try {
    const client = createServiceSupabaseClient();
    const { data, error } = await client.rpc("reserve_ai_daily_budget", {
      p_budget_date: budgetDate,
      p_reservation_id: reservationId,
      p_reserved_micro_usd: reservedMicroUsd,
    });
    if (error || !Array.isArray(data) || data.length !== 1) {
      throw new AIBudgetUnavailableError();
    }
    const allowed = data[0]?.allowed;
    if (typeof allowed !== "boolean") {
      throw new AIBudgetUnavailableError("The daily AI budget returned an invalid reservation response.");
    }
    if (!allowed) {
      throw new AIDailyBudgetExceededError();
    }
    return { reservationId, budgetDate, reservedMicroUsd };
  } catch (error) {
    if (
      error instanceof AIDailyBudgetExceededError ||
      error instanceof AIBudgetUnavailableError
    ) {
      throw error;
    }
    throw new AIBudgetUnavailableError();
  }
}

export async function settleDailyAIBudget(
  reservation: AIBudgetReservation,
  actualMicroUsd: number,
): Promise<void> {
  if (!Number.isSafeInteger(actualMicroUsd) || actualMicroUsd < 0) {
    throw new AIBudgetUnavailableError("The reported AI usage cost is invalid.");
  }
  try {
    const client = createServiceSupabaseClient();
    const { data, error } = await client.rpc("settle_ai_daily_budget", {
      p_actual_micro_usd: actualMicroUsd,
      p_reservation_id: reservation.reservationId,
    });
    if (error || !Array.isArray(data) || data.length !== 1) {
      throw new AIBudgetUnavailableError();
    }
    if (typeof data[0]?.over_budget !== "boolean") {
      throw new AIBudgetUnavailableError("The daily AI budget returned an invalid settlement response.");
    }
    if (data[0].over_budget) {
      throw new AIBudgetUnavailableError(
        "Reported Gemini usage exceeded its reserved maximum. Further generation is blocked for safety.",
      );
    }
  } catch (error) {
    if (error instanceof AIBudgetUnavailableError) throw error;
    throw new AIBudgetUnavailableError();
  }
}
