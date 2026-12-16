import { z } from "zod";
import { workloadInputSchema } from "./schemas";
import { analysisResultSchema } from "./results-state";

export const publicReportRequestSchema = z.object({
  consent: z.literal(true),
  workloadInput: workloadInputSchema,
}).strict();
export type PublicReportRequest = z.infer<typeof publicReportRequestSchema>;

export const publicReportResponseSchema = z.object({
  workloadInput: workloadInputSchema,
  analysis: analysisResultSchema,
  expiresAt: z.iso.datetime(),
}).strict();
export type PublicReportResponse = z.infer<typeof publicReportResponseSchema>;

export const publicReportCreatedSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime(),
}).strict();

export const PUBLIC_REPORT_TTL_DAYS = 30;
export const PUBLIC_REPORT_TTL_MS =
  PUBLIC_REPORT_TTL_DAYS * 24 * 60 * 60 * 1000;
