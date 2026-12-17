import "server-only";

import { createHmac } from "node:crypto";
import { getRequestClientAddress } from "./http";
import { getRequiredServerEnv } from "./env";
import { createServiceSupabaseClient } from "./supabase";
import {
  boundedRetryAfterSeconds,
} from "@/lib/rate-limit-utils";

export class RateLimitUnavailableError extends Error {
  constructor(message = "Rate limiting is unavailable; the request was not processed.") {
    super(message);
    this.name = "RateLimitUnavailableError";
  }
}

export async function enforceRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  try {
    const secret = getRequiredServerEnv("RATE_LIMIT_SECRET");
    const address = getRequestClientAddress(request);
    const keyHash = createHmac("sha256", secret)
      .update(`${scope}:${address}`)
      .digest("hex");
    const client = createServiceSupabaseClient();
    const { data, error } = await client.rpc("consume_rate_limit", {
      p_key_hash: keyHash,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });

    if (error || !Array.isArray(data) || data.length !== 1) {
      throw new RateLimitUnavailableError();
    }

    const result = data[0] as {
      allowed?: unknown;
      retry_after_seconds?: unknown;
    };
    if (
      typeof result.allowed !== "boolean" ||
      typeof result.retry_after_seconds !== "number" ||
      !Number.isFinite(result.retry_after_seconds)
    ) {
      throw new RateLimitUnavailableError("Rate limiting returned an invalid response.");
    }

    return {
      allowed: result.allowed,
      retryAfterSeconds: boundedRetryAfterSeconds(result.retry_after_seconds),
    };
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) throw error;
    const message = error instanceof Error ? error.message : "Unknown rate-limit failure.";
    throw new RateLimitUnavailableError(message);
  }
}
