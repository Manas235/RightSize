import "server-only";

import { neon } from "@neondatabase/serverless";
import type { AnalysisResult } from "../engine/types";
import type { Workload } from "../workload/schema";
import { env } from "./env";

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
    const url = env.databaseUrl();
    if (!url && env.isProduction()) {
      throw new Error("DATABASE_URL is required in production");
    }
    holder.__rightsizeStore = url ? new PostgresStore(url) : new MemoryStore();
  }
  return holder.__rightsizeStore;
}
