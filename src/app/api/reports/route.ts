import { NextResponse } from "next/server";
import { z } from "zod";
import {
  RequestValidationError,
  isSameOriginRequest,
  readJsonBody,
} from "@/lib/server/http";
import {
  enforceRateLimit,
  RateLimitUnavailableError,
} from "@/lib/server/rate-limit";
import {
  InvalidPublicReportError,
  persistPublicReport,
} from "@/lib/server/public-reports";
import { publicReportRequestSchema } from "@/lib/public-report-schema";
import { ServerConfigurationError } from "@/lib/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not accepted." }, { status: 403 });
  }

  let payload: z.infer<typeof publicReportRequestSchema>;
  try {
    const body = await readJsonBody(request, 1_500_000);
    payload = publicReportRequestSchema.parse(body);
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Explicit consent and a valid calculated analysis are required." },
        { status: 400 },
      );
    }
    throw error;
  }

  try {
    const rateLimit = await enforceRateLimit(request, "public-report-create", 5, 3600);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Public report creation limit reached. Try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }
    const report = await persistPublicReport(payload);
    return NextResponse.json(report, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof InvalidPublicReportError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof ServerConfigurationError || error instanceof RateLimitUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Public report creation failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "The public report could not be created. No report link was issued." },
      { status: 503 },
    );
  }
}
