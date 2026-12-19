import "server-only";

import { Resend } from "resend";
import { formatUsd } from "../format";
import type { LeadKind } from "./store";
import { env } from "./env";

const SUBJECTS: Record<LeadKind, (savings: string) => string> = {
  save_report: (s) => `Your Rightsize report: ${s}/month in LLM savings`,
  meterline_call: (s) => `Your Rightsize report (${s}/month) and next steps with Meterline`,
  price_alert: () => "You're on the Rightsize price-drop list",
};

const INTROS: Record<LeadKind, string> = {
  save_report: "Here is the link to the LLM cost report you ran on Rightsize.",
  meterline_call:
    "Thanks for asking about Meterline. Someone from the team will reply within one working day to find a time. Your report is below so we can both look at the same numbers.",
  price_alert:
    "We'll email you when a provider cuts prices on the models in your stack and your numbers change. Your current report is below.",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export async function sendReportEmail(opts: {
  to: string;
  kind: LeadKind;
  reportUrl: string;
  monthlySavings: number;
}): Promise<"sent" | "failed" | "skipped"> {
  const apiKey = env.resendApiKey();
  if (!apiKey) {
    console.info("[email] RESEND_API_KEY not set; skipping email for", opts.kind);
    return "skipped";
  }
  const savings = formatUsd(opts.monthlySavings);
  const subject = SUBJECTS[opts.kind](savings);
  const text = `${INTROS[opts.kind]}\n\nYour report: ${opts.reportUrl}\n\nEstimated savings: ${savings}/month. Prices are public list prices; the report shows every assumption.\n\n— Rightsize`;
  const html = `<p>${escapeHtml(INTROS[opts.kind])}</p>
<p><a href="${escapeHtml(opts.reportUrl)}">Open your report</a> &middot; estimated savings <strong>${escapeHtml(savings)}/month</strong></p>
<p style="color:#666;font-size:13px">Prices are public list prices. The report lists every assumption we made.</p>`;

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from: env.emailFrom(),
      to: [opts.to],
      subject,
      text,
      html,
    });
    if (error) {
      console.error("[email] provider rejected message", error.name);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("[email] send failed", error instanceof Error ? error.name : error);
    return "failed";
  }
}
