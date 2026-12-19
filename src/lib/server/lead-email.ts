import { Resend } from "resend";

export type LeadEmailPayload = {
  email: string;
  ctaType: "meterline-consultation" | "price-drop";
  reportUrl: string;
};

export type LeadEmailSender = (
  payload: {
    from: string;
    to: string[];
    subject: string;
    html: string;
    text: string;
  },
) => Promise<{ error?: unknown } | { data?: unknown; error?: unknown }>;

export async function deliverLeadEmail(
  payload: LeadEmailPayload,
  sender: LeadEmailSender,
  from: string,
): Promise<{ delivered: boolean; error?: string }> {
  const subject = payload.ctaType === "meterline-consultation"
    ? "Your Rightsize optimization analysis"
    : "Your Rightsize price-drop watch";
  const intro = payload.ctaType === "meterline-consultation"
    ? "Your estimated savings opportunity may warrant a Meterline consultation."
    : "We have saved your request for future price-drop updates.";
  const text = `${intro}\n\nView the relevant analysis: ${payload.reportUrl}\n\nThe public report link may expire and estimates are not guaranteed savings or provider quotes.`;
  const html = `<p>${intro}</p><p><a href="${payload.reportUrl}">View the relevant Rightsize analysis</a></p><p>The public report link may expire and estimates are not guaranteed savings or provider quotes.</p>`;

  try {
    const response = await sender({
      from,
      to: [payload.email],
      subject,
      html,
      text,
    });
    if ("error" in response && response.error) {
      return { delivered: false, error: "The email provider rejected the request." };
    }
    return { delivered: true };
  } catch {
    return { delivered: false, error: "The email provider request failed." };
  }
}

export function createResendLeadSender(apiKey: string): LeadEmailSender {
  const resend = new Resend(apiKey);
  return async (payload) => resend.emails.send(payload);
}
