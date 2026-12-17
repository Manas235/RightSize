import "server-only";

import { createHmac } from "node:crypto";
import { getRequestClientAddress } from "./http";
import { getRequiredServerEnv, ServerConfigurationError } from "./env";
import { createServiceSupabaseClient } from "./supabase";
import { ClientIpResolutionError } from "@/lib/http-validation";
import {
  boundedRetryAfterSeconds,
  safeRateLimitDiagnostic,
} from "@/lib/rate-limit-utils";

export class RateLimitUnavailableError extends Error {
  constructor(
    message = "Rate limiting is unavailable; the request was not processed.",
  ) {
    super(message);
    this.name = "RateLimitUnavailableError";
  }
}

function logRateLimitDiagnostic(
  code: string,
  scope: string,
): void {
  const mode = process.env.CLIENT_IP_MODE?.trim().toLowerCase() || "default-reverse-proxy";
  console.error(
    "[TokenWise rate-limit diagnostic]",
    safeRateLimitDiagnostic(code, scope, mode),
  );
}

export async function enforceRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  let secret: string;
  try {
    secret = getRequiredServerEnv("RATE_LIMIT_SECRET");
  } catch (error) {
    if (error instanceof ServerConfigurationError) {
      logRateLimitDiagnostic("missing_configuration", scope);
    } else {
      logRateLimitDiagnostic("configuration_error", scope);
    }
    throw new RateLimitUnavailableError();
  }

  let address: string;
  try {
    address = getRequestClientAddress(request);
  } catch (error) {
    if (error instanceof ClientIpResolutionError) {
      logRateLimitDiagnostic(error.code, scope);
    } else {
      logRateLimitDiagnostic("client_ip_resolution_error", scope);
    }
    throw new RateLimitUnavailableError();
  }

  const keyHash = createHmac("sha256", secret)
    .update(`${scope}:${address}`)
    .digest("hex");

  let client;
  try {
    client = createServiceSupabaseClient();
  } catch (error) {
    if (error instanceof ServerConfigurationError) {
      logRateLimitDiagnostic("missing_configuration", scope);
    } else {
      logRateLimitDiagnostic("supabase_initialization_failure", scope);
    }
    throw new RateLimitUnavailableError();
  }

  let rpcResult;
  try {
    rpcResult = await client.rpc("consume_rate_limit", {
      p_key_hash: keyHash,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
  } catch {
    logRateLimitDiagnostic("supabase_rpc_failure", scope);
    throw new RateLimitUnavailableError();
  }

  const { data, error } = rpcResult;
  if (error) {
    logRateLimitDiagnostic("supabase_rpc_failure", scope);
    throw new RateLimitUnavailableError();
  }
  if (!Array.isArray(data) || data.length !== 1) {
    logRateLimitDiagnostic("invalid_rpc_response", scope);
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
    logRateLimitDiagnostic("invalid_rpc_response", scope);
    throw new RateLimitUnavailableError();
  }

  return {
    allowed: result.allowed,
    retryAfterSeconds: boundedRetryAfterSeconds(result.retry_after_seconds),
  };
}
