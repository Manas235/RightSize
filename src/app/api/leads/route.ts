import { NextResponse } from "next/server";
import { z } from "zod";
import {
  leadRequestSchema,
  isCtaEligibleForSavings,
  normalizeLeadEmail,
} from "@/lib/lead-schema";
import {
  isSameOriginRequest,
  readJsonBody,
  RequestValidationError,
} from "@/lib/server/http";
import {
  enforceRateLimit,
  RateLimitUnavailableError,
} from "@/lib/server/rate-limit";
import { createServiceSupabaseClient } from "@/lib/server/supabase";
import { ServerConfigurationError, getRequiredServerEnv } from "@/lib/server/env";
import { analyzeWorkload } from "@/lib/engine";
import modelsCatalogue from "@/data/models.json";
import { validateWorkloadAgainstCatalogue } from "@/lib/schemas";
import { persistPublicReport } from "@/lib/server/public-reports";
import {
  createResendLeadSender,
  deliverLeadEmail,
} from "@/lib/server/lead-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin requests are not accepted." }, { status: 403 });
  }

  let payload: z.infer<typeof leadRequestSchema>;
  try {
    const body = await readJsonBody(request, 32_768);
    payload = leadRequestSchema.parse(body);
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Please provide valid lead details and consent." }, { status: 400 });
    }
    throw error;
  }

  try {
    const rateLimit = await enforceRateLimit(request, "lead-submit", 5, 3600);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Lead submission limit reached. Try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const workloadValidation = validateWorkloadAgainstCatalogue(
      payload.workloadInput,
      modelsCatalogue,
    );
    if (!workloadValidation.success) {
      return NextResponse.json({ error: "The workload used for this CTA is invalid." }, { status: 400 });
    }
    const analysis = analyzeWorkload(workloadValidation.data);
    const eligible = isCtaEligibleForSavings(payload.ctaType, analysis.monthlySavings);
    if (!eligible) {
      return NextResponse.json({ error: "This CTA is not available for the calculated savings." }, { status: 400 });
    }

    const client = createServiceSupabaseClient();
    const normalizedEmail = normalizeLeadEmail(payload.email);
    const existing = await client
      .from("leads")
      .select("id")
      .eq("normalized_email", normalizedEmail)
      .maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data) {
      return NextResponse.json(
        { error: "This email address has already submitted this request." },
        { status: 409 },
      );
    }

    const { error: insertError } = await client.from("leads").insert({
      normalized_email: normalizedEmail,
      email: payload.email.trim(),
      company: payload.company || null,
      role: payload.role || null,
      monthly_spend_band: payload.monthlySpendBand || null,
      cta_type: payload.ctaType,
      estimated_monthly_savings_usd: analysis.monthlySavings,
      consent_given: payload.consent,
      report_consent_given: payload.reportConsent,
      email_status: "pending",
    });
    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "This email address has already submitted this request." },
          { status: 409 },
        );
      }
      throw insertError;
    }

    let reportUrl: string | null = null;
    let reportLinkCreated = false;
    try {
      const report = await persistPublicReport({
        consent: true,
        workloadInput: workloadValidation.data,
      });
      reportLinkCreated = true;
      const publicAppUrl = getRequiredServerEnv("PUBLIC_APP_URL").replace(/\/+$/, "");
      reportUrl = `${publicAppUrl}/reports/${report.token}`;
    } catch {
      // The lead remains stored; email delivery can still be reported separately.
    }

    let emailDelivered = false;
    if (reportUrl) {
      try {
        const apiKey = getRequiredServerEnv("RESEND_API_KEY");
        const from = getRequiredServerEnv("RESEND_FROM_EMAIL");
        const delivery = await deliverLeadEmail({
          email: payload.email.trim(),
          ctaType: payload.ctaType,
          reportUrl,
        }, createResendLeadSender(apiKey), from);
        emailDelivered = delivery.delivered;
        await client
          .from("leads")
          .update({
            report_link_created: reportLinkCreated,
            email_status: delivery.delivered ? "sent" : "failed",
            email_error: delivery.error ?? null,
          })
          .eq("normalized_email", normalizedEmail);
      } catch {
        await client
          .from("leads")
          .update({
            report_link_created: reportLinkCreated,
            email_status: "failed",
            email_error: "Email delivery is not configured or could not be completed.",
          })
          .eq("normalized_email", normalizedEmail);
      }
    } else {
      await client
        .from("leads")
        .update({
          report_link_created: false,
          email_status: "failed",
          email_error: "A relevant public report link could not be created.",
        })
        .eq("normalized_email", normalizedEmail);
    }

    return NextResponse.json({
      leadStored: true,
      emailDelivered,
      reportLinkCreated,
      message: emailDelivered
        ? "Lead saved and the report email was sent."
        : "Lead saved, but the report email could not be delivered.",
    }, {
      status: emailDelivered ? 201 : 202,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ServerConfigurationError || error instanceof RateLimitUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("Lead submission failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "The lead could not be submitted." },
      { status: 503 },
    );
  }
}
