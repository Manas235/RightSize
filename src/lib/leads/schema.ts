import { z } from "zod";
import { workloadSchema } from "../workload/schema";

export const SPEND_BANDS = ["<$1k", "$1k–10k", "$10k–50k", "$50k+"] as const;

export const leadRequestSchema = z.object({
  kind: z.enum(["save_report", "meterline_call", "price_alert"]),
  email: z.email().max(254),
  company: z.string().trim().max(120).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: z.enum(SPEND_BANDS).optional(),
  /** Existing report to attach to; otherwise one is created from `workload`. */
  reportId: z.string().max(20).optional(),
  workload: workloadSchema,
  /** Honeypot. Real users never see this field; bots fill it in. */
  website: z.string().max(200).optional(),
});

export type LeadRequest = z.infer<typeof leadRequestSchema>;
