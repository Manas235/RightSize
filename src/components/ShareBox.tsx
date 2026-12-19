"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/format";
import type { Workload } from "@/lib/workload/schema";

/**
 * Creates a public, read-only report on demand. Nothing is stored until the user
 * asks for a link (or leaves an email), so playing with the calculator is private.
 */
export function ShareBox({
  workload,
  annualSavings,
  report,
  onReport,
}: {
  workload: Workload;
  annualSavings: number;
  report: { id: string; url: string } | null;
  onReport: (id: string, url: string) => void;
}) {
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const [copied, setCopied] = useState(false);

  async function create() {
    setState("saving");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workload }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.id) throw new Error(body?.error?.message ?? "failed");
      onReport(body.id, body.url);
      setState("idle");
    } catch {
      setState("error");
    }
  }

  async function copy() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (http, iframes). The link is visible and selectable anyway.
    }
  }

  if (!report) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={create} disabled={state === "saving"} className="rs-btn w-full sm:w-auto">
          {state === "saving" ? "Creating link…" : "Generate shareable link"}
        </button>
        <p className="text-xs opacity-75">
          Public URL includes models, volumes, savings, and a rich Open Graph preview — never your email or company name.
        </p>
        {state === "error" && (
          <p role="alert" className="text-sm font-medium text-[#ff9c86]">
            We couldn&apos;t save the report right now. Try again in a moment.
          </p>
        )}
      </div>
    );
  }

  const tweet = new URL("https://x.com/intent/post");
  tweet.searchParams.set("text", `Our LLM bill could drop by ${formatUsd(annualSavings)}/year. Audited with Rightsize:`);
  tweet.searchParams.set("url", report.url);

  return (
    <div className="space-y-2.5">
      <label htmlFor="share-url" className="rs-label">
        Public report URL
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="share-url"
          readOnly
          value={report.url}
          onFocus={(e) => e.currentTarget.select()}
          className="rs-input min-w-0 flex-1 font-mono text-xs"
        />
        <button type="button" onClick={copy} className="rs-btn !min-h-[42px] !px-4">
          {copied ? "Copied" : "Copy"}
        </button>
        <a
          href={tweet.toString()}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] items-center justify-center rounded-[2px] border-[1.5px] border-current/35 px-4 text-xs font-bold uppercase tracking-[0.12em] transition hover:bg-white/10"
        >
          Post on X
        </a>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? "Link copied" : ""}
      </p>
    </div>
  );
}
