import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  RateLimitUnavailableError,
} from "@/lib/server/rate-limit";
import { isSameOriginRequest } from "@/lib/server/http";
import {
  deletePublicReport,
  getPublicReport,
} from "@/lib/server/public-reports";
import { isValidPublicReportToken } from "@/lib/report-token";
import { ServerConfigurationError } from "@/lib/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  if (!isValidPublicReportToken(token)) {
    return NextResponse.json({ error: "This report is unavailable." }, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  try {
    const rateLimit = await enforceRateLimit(request, "public-report-read", 60, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Report access rate limit reached. Try again shortly." },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
            "Cache-Control": "no-store",
          },
        },
      );
    }
    const report = await getPublicReport(token);
    if (report.status !== "available") {
      return NextResponse.json(
        { error: report.status === "expired" ? "This report has expired." : "This report is unavailable." },
        {
          status: report.status === "expired" ? 410 : 404,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
    const publicPayload = {
      workloadInput: report.workloadInput,
      analysis: report.analysis,
      expiresAt: report.expiresAt,
    };
    return NextResponse.json(publicPayload, {
      headers: {
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  } catch (error) {
    if (error instanceof ServerConfigurationError || error instanceof RateLimitUnavailableError) {
      return NextResponse.json({ error: error.message }, {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      });
    }
    console.error("Public report retrieval failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ error: "This report is temporarily unavailable." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  if (!isValidPublicReportToken(token)) {
    return NextResponse.json({ error: "This report is unavailable." }, { status: 404 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not accepted." }, { status: 403 });
  }
  try {
    const rateLimit = await enforceRateLimit(request, "public-report-revoke", 5, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: "Report revocation limit reached." }, {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      });
    }
    const removed = await deletePublicReport(token);
    return new Response(null, { status: removed ? 204 : 404 });
  } catch (error) {
    if (error instanceof ServerConfigurationError || error instanceof RateLimitUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Public report revocation failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ error: "The public report could not be revoked." }, { status: 503 });
  }
}
