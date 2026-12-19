"use client";

import { useState } from "react";
import { SPEND_BANDS } from "@/lib/leads/schema";
import type { Workload } from "@/lib/workload/schema";

type Kind = "save_report" | "meterline_call" | "price_alert";

const BUTTON: Record<Kind, string> = {
  save_report: "Email me this report",
  meterline_call: "Book a 20-minute call",
  price_alert: "Tell me when prices drop",
};

export function LeadForm({
  kind,
  workload,
  reportId,
  onReport,
}: {
  kind: Kind;
  workload: Workload;
  reportId?: string;
  onReport?: (id: string, url: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "done" | "error"; message?: string }>({ kind: "idle" });
  const prefix = `lead-${kind}`;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState({ kind: "sending" });
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          email,
          company: company || undefined,
          role: role || undefined,
          spendBand: spendBand || undefined,
          reportId,
          workload,
          website: website || undefined,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setState({ kind: "error", message: body?.error?.message ?? "That didn't work. Please try again." });
        return;
      }
      if (body?.reportId && onReport) onReport(body.reportId, body.reportUrl);
      setState({
        kind: "done",
        message: body?.emailed
          ? "Done. Check your inbox for the report link."
          : "Saved. We couldn't send the email right now, but your shareable report link is ready.",
      });
    } catch {
      setState({ kind: "error", message: "Network error. Please try again." });
    }
  }

  if (state.kind === "done") {
    return (
      <p
        role="status"
        className="rounded-[3px] border border-[var(--rs-second)] bg-[var(--rs-second)]/15 p-3.5 text-sm font-medium"
      >
        {state.message}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor={`${prefix}-email`} className="rs-label">
          Work email
        </label>
        <input
          id={`${prefix}-email`}
          type="email"
          required
          autoComplete="email"
          placeholder="you@company.com"
          className="rs-input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {kind !== "price_alert" && (
        <>
          <div>
            <label htmlFor={`${prefix}-company`} className="rs-label">
              <span>Company</span>
              <span className="font-normal normal-case tracking-normal opacity-75">optional</span>
            </label>
            <input
              id={`${prefix}-company`}
              maxLength={120}
              autoComplete="organization"
              className="rs-input"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor={`${prefix}-role`} className="rs-label">
              <span>Role</span>
              <span className="font-normal normal-case tracking-normal opacity-75">optional</span>
            </label>
            <input
              id={`${prefix}-role`}
              maxLength={80}
              autoComplete="organization-title"
              className="rs-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${prefix}-spend`} className="rs-label">
              <span>Monthly LLM spend</span>
              <span className="font-normal normal-case tracking-normal opacity-75">optional</span>
            </label>
            <select
              id={`${prefix}-spend`}
              className="rs-input"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
            >
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      {/* Honeypot: hidden from people and screen readers, filled in by naive bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor={`${prefix}-website`}>Website</label>
        <input
          id={`${prefix}-website`}
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={state.kind === "sending"} className="rs-btn">
          {state.kind === "sending" ? "Sending…" : BUTTON[kind]}
        </button>
        <p className="text-xs opacity-75">Stored with this report only. Never shown on public links.</p>
      </div>
      {state.kind === "error" && (
        <p role="alert" className="text-sm font-medium text-[#ff9c86] sm:col-span-2">
          {state.message}
        </p>
      )}
    </form>
  );
}
