"use client";

import { useState } from "react";
import { CATALOG_VERSION } from "@/lib/catalog/models";
import { PROVIDERS, PROVIDER_IDS } from "@/lib/catalog/providers";
import { BENCHMARK_SOURCE } from "@/lib/catalog/tiers";
import { ASSUMPTIONS, BIG_SAVINGS_USD } from "@/lib/engine/optimize";
import { LEVERS, LEVER_LABELS, type AnalysisResult } from "@/lib/engine/types";
import { formatPct, formatUsd } from "@/lib/format";
import type { Workload } from "@/lib/workload/schema";
import { LeadForm } from "./LeadForm";
import { LeverWaterfall } from "./LeverWaterfall";
import { LineCard } from "./LineCard";
import { ShareBox } from "./ShareBox";
import { FannedReportCards, MarginScrawl } from "./StudioArt";

export function Headline({ result }: { result: AnalysisResult }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rs-card p-4 sm:p-5">
        <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">Today</dt>
        <dd className="rs-serif mt-1.5 text-3xl tabular-nums text-[var(--rs-text)]">{formatUsd(result.currentMonthly)}</dd>
        <dd className="text-xs text-[var(--rs-muted)]">per month at list prices</dd>
      </div>
      <div className="rs-card p-4 sm:p-5">
        <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">Optimized</dt>
        <dd className="rs-serif mt-1.5 text-3xl tabular-nums text-[var(--rs-text)]">{formatUsd(result.optimizedMonthly)}</dd>
        <dd className="text-xs text-[var(--rs-muted)]">per month, same quality bar</dd>
      </div>
      <div className="rounded-[4px] bg-[var(--rs-accent)] p-4 text-white sm:p-5">
        <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/85">Annual savings</dt>
        <dd className="rs-serif mt-1.5 text-3xl tabular-nums">{formatUsd(result.annualSavings)}</dd>
        <dd className="text-xs text-white/90">per year ({formatPct(result.savingsPct)} less)</dd>
      </div>
      <div className="rounded-[4px] border-[1.5px] border-[var(--rs-second)] bg-[var(--rs-second)]/12 p-4 sm:p-5">
        <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-text)]">+ Meterline 20%</dt>
        <dd className="rs-serif mt-1.5 text-3xl tabular-nums text-[var(--rs-text)]">
          {formatUsd(result.meterlineMonthly * 12)}
        </dd>
        <dd className="text-xs text-[var(--rs-muted)]">more per year on committed capacity</dd>
      </div>
    </dl>
  );
}

export function AuditReceipt({ result }: { result: AnalysisResult }) {
  return (
    <aside className="rs-receipt" aria-label="Audit receipt summary">
      <div className="flex items-center justify-between border-b-[1.5px] border-dashed border-black/20 pb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-[#6b6862]">
        <span>Cost audit receipt</span>
        <span>{result.catalogVersion}</span>
      </div>

      <p className="rs-serif mt-5 text-[clamp(44px,5vw,64px)] leading-none tracking-tight tabular-nums text-[#1c1c1e]">
        {formatUsd(result.optimizedMonthly)}
        <small className="ml-2 text-sm font-sans font-normal tracking-normal text-[#6b6862]">/ month</small>
      </p>

      <MarginScrawl pct={result.savingsPct} />

      <div className="mt-5 border-t-[1.5px] border-dashed border-black/20 text-sm tabular-nums">
        <div className="flex justify-between border-b border-black/10 py-2.5">
          <span className="text-[#6b6862]">Today&apos;s baseline</span>
          <b className="font-mono">{formatUsd(result.currentMonthly)}</b>
        </div>
        {LEVERS.map((lever) => (
          <div key={lever} className="flex justify-between border-b border-black/10 py-2.5">
            <span className="text-[#6b6862]">{LEVER_LABELS[lever]}</span>
            <b className={`font-mono ${result.levers[lever] > 0 ? "text-[#ef5a3c]" : "text-[#6b6862]"}`}>
              {result.levers[lever] > 0 ? `−${formatUsd(result.levers[lever])}` : "$0"}
            </b>
          </div>
        ))}
        <div className="flex justify-between border-b border-black/10 py-2.5">
          <span className="text-[#6b6862]">Annual DIY savings</span>
          <b className="font-mono text-[#1c1c1e]">{formatUsd(result.annualSavings)}/yr</b>
        </div>
        <div className="flex justify-between pt-3 text-base font-bold">
          <span>With Meterline (−20%)</span>
          <b className="font-mono text-[#2340b0]">{formatUsd(result.optimizedMonthly * 0.8)}/mo</b>
        </div>
      </div>
    </aside>
  );
}

export function Assumptions() {
  return (
    <details className="rs-card p-5 text-sm text-[var(--rs-muted)]">
      <summary className="cursor-pointer font-semibold text-[var(--rs-text)]">How we worked this out (assumptions &amp; sources)</summary>
      <ul className="mt-3 list-disc space-y-1.5 pl-5">
        {ASSUMPTIONS.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <p className="mt-3">
        Prices checked {CATALOG_VERSION}:{" "}
        {PROVIDER_IDS.map((p, i) => (
          <span key={p}>
            {i > 0 && ", "}
            <a className="underline underline-offset-2 hover:text-[var(--rs-accent)]" href={PROVIDERS[p].pricingUrl} target="_blank" rel="noopener noreferrer">
              {PROVIDERS[p].name}
            </a>
          </span>
        ))}
        . Quality tiers from the{" "}
        <a className="underline underline-offset-2 hover:text-[var(--rs-accent)]" href={BENCHMARK_SOURCE.url} target="_blank" rel="noopener noreferrer">
          {BENCHMARK_SOURCE.name}
        </a>
        .
      </p>
    </details>
  );
}

export function Results({ workload, result }: { workload: Workload; result: AnalysisResult }) {
  const [report, setReport] = useState<{ id: string; url: string } | null>(null);
  const onReport = (id: string, url: string) => setReport({ id, url });

  return (
    <section aria-labelledby="results-heading" className="space-y-8 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--rs-rule)] pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
            03 · Audited Breakdown
          </p>
          <h2 id="results-heading" className="rs-serif mt-1 text-3xl sm:text-4xl text-[var(--rs-text)]">
            Your savings, line by line.
          </h2>
        </div>
        <span className="font-mono text-xs text-[var(--rs-muted)]">Catalogue checked {result.catalogVersion}</span>
      </div>

      <Headline result={result} />

      {/* Signature Longhand Split: Left Waterfall + Right Torn-Edge Paper Receipt */}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="space-y-6">
          <div className="rs-card p-5 sm:p-6">
            <LeverWaterfall result={result} />
          </div>

          {result.verdict === "big" && (
            <div className="rounded-[4px] border-2 border-[var(--rs-accent)] bg-[var(--rs-paper)] p-5 sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
                Over {formatUsd(BIG_SAVINGS_USD)}/month in savings
              </p>
              <h3 className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">
                That&apos;s {formatUsd(result.monthlySavings)} a month. Worth a 20-minute call.
              </h3>
              <p className="mt-1.5 text-sm text-[var(--rs-muted)]">
                Meterline can route your stack to this exact setup and add about {formatUsd(result.meterlineMonthly)}/month on top with 20%-off committed capacity. No pitch deck — just your numbers.
              </p>
              <div className="mt-4">
                <LeadForm kind="meterline_call" workload={workload} reportId={report?.id} onReport={onReport} />
              </div>
            </div>
          )}

          {result.verdict === "efficient" && (
            <div className="rounded-[4px] border-2 border-[var(--rs-second)] bg-[var(--rs-second)]/10 p-5 sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-text)]">
                Honest verdict · Already efficient
              </p>
              <h3 className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">You&apos;re already spending well.</h3>
              <p className="mt-1.5 text-sm text-[var(--rs-muted)]">
                We found under {formatUsd(Math.max(result.monthlySavings, 0))}/month to save, which isn&apos;t worth a migration. Model prices drop often, though — leave an email and we&apos;ll tell you once when a price cut changes your stack.
              </p>
              <div className="mt-4">
                <LeadForm kind="price_alert" workload={workload} reportId={report?.id} onReport={onReport} />
              </div>
            </div>
          )}
        </div>

        <AuditReceipt result={result} />
      </div>

      {/* Per-Line Cards */}
      <div className="space-y-5">
        <h3 className="rs-serif text-2xl text-[var(--rs-text)]">Workload by workload</h3>
        {result.lines.map((line) => {
          const input = workload.lines.find((l) => l.id === line.lineId);
          return input ? <LineCard key={line.lineId} line={line} input={input} /> : null;
        })}
      </div>

      {/* Signature Dark Charcoal Band for Lead Capture + Shareable Growth Loop */}
      <div className="rs-dark-band rounded-[4px] p-6 sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="rs-serif text-3xl italic text-[#f4f2ea] sm:text-4xl">Hold the numbers.</p>
            <h3 className="rs-serif mt-2 text-2xl text-[#f4f2ea] sm:text-3xl">
              Save the report or forward a clean link.
            </h3>
            <p className="mt-2 max-w-[44ch] text-sm text-[#f4f2ea]/75">
              Shareable URLs include a dynamic Open Graph savings card and strip your email and company automatically.
            </p>
            <div className="mt-6">
              <ShareBox workload={workload} annualSavings={result.annualSavings} report={report} onReport={onReport} />
            </div>
          </div>

          <div>
            <FannedReportCards />
            {result.verdict !== "efficient" && (
              <LeadForm kind="save_report" workload={workload} reportId={report?.id} onReport={onReport} />
            )}
          </div>
        </div>
      </div>

      <Assumptions />
    </section>
  );
}
