import { z } from "zod";
import { workloadInputSchema } from "./schemas";

export const leadMonthlySpendBandSchema = z.enum([
  "under-1k",
  "1k-10k",
  "10k-100k",
  "100k-plus",
  "prefer-not-to-say",
]);

export const leadCtaTypeSchema = z.enum([
  "meterline-consultation",
  "price-drop",
]);

export const leadRequestSchema = z.object({
  email: z.string().trim().min(3).max(254).email(),
  company: z.string().trim().max(120).optional(),
  role: z.string().trim().max(120).optional(),
  monthlySpendBand: leadMonthlySpendBandSchema.optional(),
  consent: z.literal(true),
  reportConsent: z.literal(true),
  ctaType: leadCtaTypeSchema,
  workloadInput: workloadInputSchema,
}).strict();

export type LeadRequest = z.infer<typeof leadRequestSchema>;

export function normalizeLeadEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isLeadDuplicateDatabaseError(error: unknown): boolean {
  return typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505";
}

export function isCtaEligibleForSavings(
  ctaType: "meterline-consultation" | "price-drop",
  monthlySavings: number,
): boolean {
  if (!Number.isFinite(monthlySavings) || monthlySavings < 0) return false;
  return ctaType === "meterline-consultation"
    ? monthlySavings > 1000
    : monthlySavings < 50;
}
