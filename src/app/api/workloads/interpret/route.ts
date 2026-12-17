import { NextResponse } from "next/server";
import { z } from "zod";
import {
  RequestValidationError,
  isSameOriginRequest,
  readJsonBody,
} from "@/lib/server/http";
import {
  AIBudgetConfigurationError,
  AI_DAILY_BUDGET_MICRO_USD,
} from "@/lib/ai-budget";
import {
  AIBudgetUnavailableError,
  AIDailyBudgetExceededError,
} from "@/lib/server/ai-budget";
import {
  enforceRateLimit,
  RateLimitUnavailableError,
} from "@/lib/server/rate-limit";
import {
  InvalidWorkloadSuggestionError,
  suggestWorkloadFields,
} from "@/lib/server/workload-intake";
import { ServerConfigurationError } from "@/lib/server/env";
import { workloadIntakeRequestSchema } from "@/lib/workload-intake-schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not accepted." }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request, 8_192);
    const input = workloadIntakeRequestSchema.parse(body);
    const rateLimit = await enforceRateLimit(request, "workload-intake", 12, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Workload intake rate limit reached. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const suggestion = await suggestWorkloadFields(input.description);
    return NextResponse.json({ suggestion }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Provide a workload description of 10–2,000 characters." }, { status: 400 });
    }
    if (error instanceof ServerConfigurationError || error instanceof RateLimitUnavailableError) {
      return NextResponse.json(
        { error: "The service is temporarily unavailable." },
        { status: 503 },
      );
    }
    if (error instanceof AIDailyBudgetExceededError) {
      return NextResponse.json(
        { error: error.message, dailyLimitUsd: AI_DAILY_BUDGET_MICRO_USD / 1_000_000 },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfterSeconds) },
        },
      );
    }
    if (error instanceof AIBudgetConfigurationError || error instanceof AIBudgetUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof SyntaxError || error instanceof InvalidWorkloadSuggestionError) {
      return NextResponse.json({ error: "Gemini returned invalid structured data. Please try again." }, { status: 502 });
    }
    console.error("Workload intake failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Workload intake is temporarily unavailable. Your description was not saved." },
      { status: 502 },
    );
  }
}
