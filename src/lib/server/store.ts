import "server-only";

import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalysisResult } from "../engine/types";
import type { Workload } from "../workload/schema";
import { env } from "./env";
import { getSupabase } from "./supabase";

export interface StoredReport {
  id: string;
  createdAt: string;
  workload: Workload;
  result: AnalysisResult;
}

export const LEAD_KINDS = ["save_report", "meterline_call", "price_alert"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

export interface NewLead {
  reportId: string;
  kind: LeadKind;
  email: string;
  company: string | null;
  role: string | null;
  spendBand: string | null;
  monthlySavings: number;
}

/**
 * Reports hold only the workload and the computed result: never an email or company.
 * That is what makes the public /r/:id page safe to share. Contact details live in
 * `leads`, which is only reachable server-side.
 */
export interface Store {
  saveReport(report: StoredReport): Promise<void>;
  getReport(id: string): Promise<StoredReport | null>;
  /** Returns false when this email already asked for this kind on this report. */
  saveLead(lead: NewLead): Promise<boolean>;
  markLeadEmail(reportId: string, email: string, kind: LeadKind, status: "sent" | "failed"): Promise<void>;
}

export class MemoryStore implements Store {
  reports = new Map<string, StoredReport>();
  leads: Array<NewLead & { emailStatus: string }> = [];

  async saveReport(report: StoredReport) {
    this.reports.set(report.id, report);
  }
  async getReport(id: string) {
    return this.reports.get(id) ?? null;
  }
  async saveLead(lead: NewLead) {
    const duplicate = this.leads.some(
      (l) => l.reportId === lead.reportId && l.email === lead.email && l.kind === lead.kind,
    );
    if (duplicate) return false;
    this.leads.push({ ...lead, emailStatus: "pending" });
    return true;
  }
  async markLeadEmail(reportId: string, email: string, kind: LeadKind, status: "sent" | "failed") {
    const lead = this.leads.find((l) => l.reportId === reportId && l.email === email && l.kind === kind);
    if (lead) lead.emailStatus = status;
  }
}

function hashReportId(id: string): string {
  return createHash("sha256").update(id).digest("hex");
}

function mapLeadKindToCta(kind: LeadKind): "meterline-consultation" | "price-drop" {
  return kind === "meterline_call" ? "meterline-consultation" : "price-drop";
}

/**
 * Adapter for the already-migrated Supabase project (`public.public_reports` and `public.leads`).
 */
class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  async saveReport(r: StoredReport) {
    const expiresAt = new Date(Date.now() + 30 * 86_400 * 1000).toISOString();
    const { error } = await this.db.from("public_reports").insert({
      token_hash: hashReportId(r.id),
      created_at: r.createdAt,
      expires_at: expiresAt,
      consent_given: true,
      workload_input: r.workload,
      analysis: r.result,
    });
    if (error) throw new Error(`Supabase saveReport failed: ${error.message}`);
  }

  async getReport(id: string): Promise<StoredReport | null> {
    const { data, error } = await this.db
      .from("public_reports")
      .select("created_at, expires_at, workload_input, analysis")
      .eq("token_hash", hashReportId(id))
      .maybeSingle();
    if (error) throw new Error(`Supabase getReport failed: ${error.message}`);
    if (!data) return null;
    if (data.expires_at && new Date(data.expires_at as string).getTime() <= Date.now()) {
      return null;
    }
    return {
      id,
      createdAt: new Date(data.created_at as string).toISOString(),
      workload: data.workload_input as Workload,
      result: data.analysis as AnalysisResult,
    };
  }

  async saveLead(l: NewLead): Promise<boolean> {
    const normalizedEmail = l.email.trim().toLowerCase();
    const row = {
      normalized_email: normalizedEmail,
      email: l.email.trim(),
      company: l.company,
      role: l.role,
      monthly_spend_band: l.spendBand,
      cta_type: mapLeadKindToCta(l.kind),
      estimated_monthly_savings_usd: Math.max(0, l.monthlySavings),
      consent_given: true,
      report_consent_given: true,
      report_link_created: true,
      email_status: "pending",
      updated_at: new Date().toISOString(),
    };
    const { error } = await this.db
      .from("leads")
      .upsert(row, { onConflict: "normalized_email" });
    if (error) {
      throw new Error(`Supabase saveLead failed: ${error.message}`);
    }
    return true;
  }

  async markLeadEmail(_reportId: string, email: string, _kind: LeadKind, status: "sent" | "failed") {
    const { error } = await this.db
      .from("leads")
      .update({ email_status: status })
      .eq("normalized_email", email.trim().toLowerCase());
    if (error) {
      console.error("[store] failed to update lead email_status", error.message);
    }
  }
}

class PostgresStore implements Store {
  private sql;
  constructor(url: string) {
    this.sql = neon(url);
  }

  async saveReport(r: StoredReport) {
    await this.sql`
      insert into reports (id, created_at, catalog_version, workload, result, monthly_current, monthly_savings)
      values (${r.id}, ${r.createdAt}, ${r.result.catalogVersion}, ${JSON.stringify(r.workload)}::jsonb,
              ${JSON.stringify(r.result)}::jsonb, ${r.result.currentMonthly}, ${r.result.monthlySavings})`;
  }

  async getReport(id: string) {
    const rows = await this.sql`select id, created_at, workload, result from reports where id = ${id}`;
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id as string,
      createdAt: new Date(row.created_at as string).toISOString(),
      workload: row.workload as Workload,
      result: row.result as AnalysisResult,
    };
  }

  async saveLead(l: NewLead) {
    const rows = await this.sql`
      insert into leads (report_id, kind, email, company, role, spend_band, monthly_savings)
      values (${l.reportId}, ${l.kind}, ${l.email}, ${l.company}, ${l.role}, ${l.spendBand}, ${l.monthlySavings})
      on conflict (report_id, email, kind) do nothing
      returning id`;
    return rows.length > 0;
  }

  async markLeadEmail(reportId: string, email: string, kind: LeadKind, status: "sent" | "failed") {
    await this.sql`
      update leads set email_status = ${status}
      where report_id = ${reportId} and email = ${email} and kind = ${kind}`;
  }
}

// Kept on globalThis so the dev server's module reloads share one in-memory store.
const holder = globalThis as typeof globalThis & { __rightsizeStore?: Store };

export function getStore(): Store {
  if (!holder.__rightsizeStore) {
    const supabase = getSupabase();
    if (supabase) {
      holder.__rightsizeStore = new SupabaseStore(supabase);
      return holder.__rightsizeStore;
    }
    const url = env.databaseUrl();
    if (!url && env.isProduction()) {
      throw new Error("SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY or DATABASE_URL is required in production");
    }
    holder.__rightsizeStore = url ? new PostgresStore(url) : new MemoryStore();
  }
  return holder.__rightsizeStore;
}
