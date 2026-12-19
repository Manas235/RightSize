import { NextResponse } from "next/server";
import { BIG_SAVINGS_USD } from "@/lib/engine/optimize";
import { leadRequestSchema } from "@/lib/leads/schema";
import { sendReportEmail } from "@/lib/server/email";
import { env } from "@/lib/server/env";
import { jsonError, rateLimitOrNull, readJson } from "@/lib/server/http";
import { REPORT_ID_PATTERN, createReport } from "@/lib/server/reports";
import { getStore } from "@/lib/server/store";

export async function POST(request: Request) {
  const limited = await rateLimitOrNull("leads", request);
  if (limited) return limited;

  let parsed;
  try {
    parsed = leadRequestSchema.safeParse(await readJson(request, 32_000));
  } catch {
    return jsonError(400, "bad_request", "Request body must be JSON.");
  }
  if (!parsed.success) return jsonError(400, "bad_request", "Please check your email address.");
  const lead = parsed.data;

  // Honeypot filled in: answer like a success so the bot learns nothing.
  if (lead.website) return NextResponse.json({ ok: true, emailed: false });

  try {
    const store = getStore();
    let report = lead.reportId && REPORT_ID_PATTERN.test(lead.reportId) ? await store.getReport(lead.reportId) : null;
    report ??= await createReport(lead.workload);

    // The call offer is only for teams where the savings justify a sales conversation.
    if (lead.kind === "meterline_call" && report.result.monthlySavings <= BIG_SAVINGS_USD) {
      return jsonError(400, "not_eligible", "Calls are offered for savings above $1,000/month.");
    }

    const email = lead.email.trim().toLowerCase();
    const isNew = await store.saveLead({
      reportId: report.id,
      kind: lead.kind,
      email,
      company: lead.company || null,
      role: lead.role || null,
      spendBand: lead.spendBand ?? null,
      monthlySavings: report.result.monthlySavings,
    });

    const reportUrl = `${env.appUrl()}/r/${report.id}`;
    let emailed = false;
    if (isNew) {
      const status = await sendReportEmail({
        to: email,
        kind: lead.kind,
        reportUrl,
        monthlySavings: report.result.monthlySavings,
      });
      if (status !== "skipped") await store.markLeadEmail(report.id, email, lead.kind, status);
      emailed = status === "sent";
    }

    return NextResponse.json({ ok: true, emailed, reportId: report.id, reportUrl }, { status: 201 });
  } catch (error) {
    console.error("[leads] failed", error);
    return jsonError(503, "storage_unavailable", "We couldn't save that right now. Please try again.");
  }
}
