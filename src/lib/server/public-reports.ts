import "server-only";

import { deserializeAnalysis, serializeAnalysis } from "@/lib/results-state";
import {
  PUBLIC_REPORT_TTL_MS,
  type PublicReportRequest,
} from "@/lib/public-report-schema";
import modelsCatalogue from "@/data/models.json";
import { analyzeWorkload } from "@/lib/engine";
import { validateWorkloadAgainstCatalogue } from "@/lib/schemas";
import { createServiceSupabaseClient } from "./supabase";
import {
  createPublicReportToken,
  hashPublicReportToken,
} from "@/lib/report-token";

export class InvalidPublicReportError extends Error {
  constructor() {
    super("The analysis does not match its validated workload input.");
    this.name = "InvalidPublicReportError";
  }
}

export async function persistPublicReport(payload: PublicReportRequest) {
  const workloadValidation = validateWorkloadAgainstCatalogue(
    payload.workloadInput,
    modelsCatalogue,
  );
  if (!workloadValidation.success) {
    throw new InvalidPublicReportError();
  }
  const analysis = analyzeWorkload(workloadValidation.data);
  const validated = deserializeAnalysis(
    serializeAnalysis(workloadValidation.data, analysis),
  );
  if (validated.status !== "restored") {
    throw new InvalidPublicReportError();
  }
  const token = createPublicReportToken();
  const expiresAt = new Date(Date.now() + PUBLIC_REPORT_TTL_MS).toISOString();
  const client = createServiceSupabaseClient();
  const { error: cleanupError } = await client
    .from("public_reports")
    .delete()
    .lte("expires_at", new Date().toISOString());
  if (cleanupError) {
    throw new Error("Expired public reports could not be removed.");
  }
  const { error } = await client.from("public_reports").insert({
    token_hash: hashPublicReportToken(token),
    expires_at: expiresAt,
    consent_given: payload.consent,
    workload_input: validated.data.workloadInput,
    analysis: validated.data.analysis,
  });

  if (error) {
    throw new Error("The public report could not be stored.");
  }
  return { token, expiresAt };
}

export async function getPublicReport(token: string) {
  const client = createServiceSupabaseClient();
  const { data, error } = await client
    .from("public_reports")
    .select("workload_input, analysis, expires_at, consent_given")
    .eq("token_hash", hashPublicReportToken(token))
    .maybeSingle();

  if (error) {
    throw new Error("The public report could not be retrieved.");
  }

  if (!data || data.consent_given !== true) return { status: "missing" as const };

  const expiresAt = new Date(data.expires_at);
  if (!Number.isFinite(expiresAt.getTime())) {
    throw new Error("The stored public report has an invalid expiry.");
  }
  if (expiresAt.getTime() <= Date.now()) {
    const { error: cleanupError } = await client
      .from("public_reports")
      .delete()
      .eq("token_hash", hashPublicReportToken(token));
    if (cleanupError) {
      throw new Error("The expired public report could not be removed.");
    }
    return { status: "expired" as const };
  }

  const restored = deserializeAnalysis(JSON.stringify({
    version: 1,
    workloadInput: data.workload_input,
    analysis: data.analysis,
  }));
  if (restored.status !== "restored") {
    throw new Error("The stored public report failed integrity validation.");
  }

  return {
    status: "available" as const,
    workloadInput: restored.data.workloadInput,
    analysis: restored.data.analysis,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function deletePublicReport(token: string): Promise<boolean> {
  const client = createServiceSupabaseClient();
  const { data, error } = await client
    .from("public_reports")
    .delete()
    .eq("token_hash", hashPublicReportToken(token))
    .select("token_hash")
    .maybeSingle();
  if (error) {
    throw new Error("The public report could not be revoked.");
  }
  return data !== null;
}
