"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, Trash2 } from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { MarginScrawl } from "@/components/StudioArt";
import { formatCurrency, formatPercentage } from "@/lib/results-utils";
import { publicReportResponseSchema } from "@/lib/public-report-schema";
import type { PublicReportResponse } from "@/lib/public-report-schema";

type PublicReportState =
  | { kind: "loading" }
  | { kind: "unavailable"; message: string }
  | { kind: "ready"; report: PublicReportResponse; notice?: string };

const planLabels = {
  "current-model": "Current model",
  "model-replacement": "Model replacement",
  "intelligent-routing": "Intelligent routing",
  meterline: "Standalone Meterline assumption",
} as const;

export function PublicReportView({ token }: { token: string }) {
  const [state, setState] = useState<PublicReportState>({ kind: "loading" });
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadReport() {
      try {
        const response = await fetch(`/api/reports/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        const payload: unknown = await response.json();
        if (!response.ok) {
          const message =
            typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "string"
              ? payload.error
              : "This report is unavailable.";
          throw new Error(message);
        }
        const validated = publicReportResponseSchema.safeParse(payload);
        if (!validated.success) {
          throw new Error("The shared report could not be validated.");
        }
        if (active) setState({ kind: "ready", report: validated.data });
      } catch (error) {
        if (active) {
          setState({
            kind: "unavailable",
            message: error instanceof Error ? error.message : "This report is unavailable.",
          });
        }
      }
    }
    void loadReport();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleRevoke() {
    if (state.kind !== "ready") return;
    const report = state.report;
    if (!window.confirm("Revoke this public report link for everyone? This cannot be undone.")) {
      return;
    }
    setRevoking(true);
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(token)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error("The report could not be revoked. Try again later.");
      }
      setState({ kind: "unavailable", message: "This public report has been revoked." });
    } catch (error) {
      setState({
        kind: "ready",
        report,
        notice: error instanceof Error ? error.message : "The report could not be revoked.",
      });
    } finally {
      setRevoking(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col rs-paper">
      <Navbar />
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
      >
        {state.kind === "loading" ? (
          <p role="status" className="text-sm text-[var(--rs-muted)]">
            Loading shared report…
          </p>
        ) : state.kind === "unavailable" ? (
          <section
            className="rs-card rs-shadow mx-auto max-w-2xl p-7 sm:p-10"
            aria-labelledby="report-unavailable"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
              Shared analysis
            </p>
            <h1
              id="report-unavailable"
              className="rs-serif mt-3 text-3xl font-normal text-[var(--rs-text)] sm:text-4xl"
            >
              Report unavailable
            </h1>
            <p className="mt-4 leading-7 text-[var(--rs-muted)]">{state.message}</p>
            <p className="mt-3 text-sm leading-6 text-[var(--rs-muted)]">
              Shared links expire after 30 days and may be revoked by a link holder.
            </p>
            <Link href="/analyze" className="primary-button mt-7">
              Run your own analysis
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </section>
        ) : (
          <ReportContent
            report={state.report}
            onRevoke={handleRevoke}
            revoking={revoking}
            notice={state.notice}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}

function ReportContent({
  report,
  onRevoke,
  revoking,
  notice,
}: {
  report: PublicReportResponse;
  onRevoke: () => void;
  revoking: boolean;
  notice?: string;
}) {
  const { analysis, workloadInput } = report;
  return (
    <>
      <div className="border-b border-[var(--rs-rule)] pb-7">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
          Shared TokenWise analysis · Read-only snapshot
        </p>
        <h1 className="rs-serif mt-2.5 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-5xl">
          LLM cost outlook
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--rs-muted)]">
          Read-only estimate from the pricing catalogue verified on {analysis.catalogueVerifiedOn}.
          These figures are estimates, not guaranteed savings or provider quotes.
        </p>
      </div>

      <section
        className="mt-8 grid gap-7 lg:grid-cols-[1.15fr_0.85fr] lg:items-start"
        aria-label="Shared financial metrics"
      >
        <div className="grid grid-cols-2 gap-3.5">
          <Metric label="Current / month" value={formatCurrency(analysis.currentMonthlyCost)} />
          <Metric label="Optimized / month" value={formatCurrency(analysis.optimizedMonthlyCost)} />
          <Metric
            label="Estimated monthly savings"
            value={formatCurrency(analysis.monthlySavings)}
            accent
          />
          <Metric
            label="Annual savings projection"
            value={formatCurrency(analysis.annualSavings)}
            accent
          />
          <div className="col-span-2">
            <Metric
              label="Savings percentage"
              value={formatPercentage(analysis.savingsPercentage)}
              accent
            />
          </div>
        </div>

        <aside className="rs-receipt" aria-label="Shared audit receipt summary">
          <MarginScrawl pct={analysis.savingsPercentage} />
          <div className="flex items-center justify-between border-b border-dashed border-black/20 pb-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#1f2b5c]">
                SHARED AUDIT RECEIPT
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#5b5954]">
                Verified · {analysis.catalogueVerifiedOn}
              </p>
            </div>
            <span className="h-2.5 w-2.5 rounded-full bg-[#3ec0bb]" aria-hidden="true" />
          </div>
          <dl className="mt-4 space-y-2 font-mono text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-[#5b5954]">CURRENT MONTHLY</dt>
              <dd className="font-semibold text-[#1c1c1e]">
                {formatCurrency(analysis.currentMonthlyCost)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#5b5954]">MONTHLY SAVINGS</dt>
              <dd className="font-semibold text-[#ef5a3c]">
                -{formatCurrency(analysis.monthlySavings)}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t-2 border-[#1c1c1e] pt-3">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#5b5954]">
              OPTIMIZED / MO
            </span>
            <span className="rs-serif text-3xl text-[#2340b0]">
              {formatCurrency(analysis.optimizedMonthlyCost)}
            </span>
          </div>
        </aside>
      </section>

      <section className="mt-12" aria-labelledby="shared-strategies">
        <h2
          id="shared-strategies"
          className="rs-serif text-2xl font-normal text-[var(--rs-text)] sm:text-3xl"
        >
          Optimization strategy contributions
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--rs-muted)]">
          Contributions are incremental within the selected plans. Model replacement, routing, and
          the standalone Meterline assumption are not stacked as alternatives.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {analysis.strategyBreakdown.map((strategy) => (
            <article key={strategy.strategy} className="rs-card p-5">
              <h3 className="rs-serif text-lg font-normal text-[var(--rs-text)]">
                {strategy.strategy}
              </h3>
              <p
                className={`rs-serif mt-2 text-2xl ${
                  strategy.monthlySavings < 0
                    ? "text-[var(--rs-warn-ink)]"
                    : "text-[var(--rs-accent)]"
                }`}
              >
                {formatCurrency(strategy.monthlySavings)}
                <span className="ml-2 font-sans text-xs text-[var(--rs-muted)]">/ month</span>
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--rs-text)]/85">
                {strategy.explanation}
              </p>
              <p className="mt-2 font-mono text-xs text-[var(--rs-muted)]">
                {strategy.applied ? "Selected in at least one plan" : "Not selected"}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="shared-workloads">
        <h2
          id="shared-workloads"
          className="rs-serif text-2xl font-normal text-[var(--rs-text)] sm:text-3xl"
        >
          Workload details
        </h2>
        <div className="mt-4 space-y-3.5">
          {analysis.workloadBreakdown.map((workload) => {
            const input = workloadInput.workloadLines.find(
              (line) => line.id === workload.workloadId,
            );
            if (!input) return null;
            return (
              <details key={workload.workloadId} className="rs-card p-5">
                <summary className="rs-serif cursor-pointer break-words text-xl font-normal text-[var(--rs-text)]">
                  {workload.workloadName}
                </summary>
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <Data
                    label="Current provider / model"
                    value={`${input.currentProvider} · ${input.currentModel}`}
                  />
                  <Data label="Selected plan" value={planLabels[workload.selectedPlan]} />
                  <Data
                    label="Task / quality requirement"
                    value={`${input.taskType} · ${input.qualityRequirement}`}
                  />
                  <Data
                    label="Current monthly cost"
                    value={formatCurrency(workload.currentMonthlyCost)}
                  />
                  <Data
                    label="Optimized monthly cost"
                    value={formatCurrency(workload.optimizedMonthlyCost)}
                  />
                  <Data label="Monthly savings" value={formatCurrency(workload.monthlySavings)} />
                  <Data label="Monthly requests" value={input.monthlyRequests.toLocaleString()} />
                  <Data
                    label="Average input / output tokens"
                    value={`${input.averageInputTokens.toLocaleString()} / ${input.averageOutputTokens.toLocaleString()}`}
                  />
                  <Data
                    label="Savings percentage"
                    value={formatPercentage(workload.savingsPercentage)}
                  />
                </dl>
                <h3 className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                  Selected model allocation
                </h3>
                <ul className="mt-2 space-y-1 text-sm text-[var(--rs-text)]">
                  {workload.selectedModels.map((model) => (
                    <li key={model.modelId}>
                      • {model.provider} · {model.modelName} (
                      {formatPercentage(model.requestShare * 100)} of requests)
                    </li>
                  ))}
                </ul>
                <h3 className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                  Applied strategies
                </h3>
                <ul className="mt-2 space-y-1 text-sm text-[var(--rs-text)]">
                  {workload.strategyBreakdown
                    .filter((strategy) => strategy.applied)
                    .map((strategy) => (
                      <li key={strategy.strategy}>
                        • {strategy.strategy}: {strategy.explanation}
                      </li>
                    ))}
                  {workload.strategyBreakdown.every((strategy) => !strategy.applied) && (
                    <li>No cost optimization strategy was selected.</li>
                  )}
                </ul>
                {workload.recommendations.length > 0 && (
                  <>
                    <h3 className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                      Eligible model alternatives
                    </h3>
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      {workload.recommendations.map((recommendation, index) => (
                        <article
                          key={recommendation.modelId}
                          className="rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)]/60 p-4"
                        >
                          <h4 className="font-semibold text-[var(--rs-text)]">
                            {index === 0 && (
                              <span className="mr-2 rounded-sm bg-[var(--rs-accent)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">
                                Best priced
                              </span>
                            )}
                            {recommendation.provider} · {recommendation.modelName}
                          </h4>
                          <p className="mt-2 font-mono text-xs text-[var(--rs-text)]">
                            {formatCurrency(recommendation.estimatedMonthlyCost)} / month · saves{" "}
                            {formatCurrency(recommendation.monthlySavings)} (
                            {formatPercentage(recommendation.savingsPercentage)}) ·{" "}
                            {recommendation.qualityTier}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-[var(--rs-muted)]">
                            {recommendation.qualityTradeoff}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-[var(--rs-text)]/85">
                            {recommendation.reasoning}
                          </p>
                          {recommendation.limitations.length > 0 && (
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-[var(--rs-warn-ink)]">
                              {recommendation.limitations.map((limitation) => (
                                <li key={limitation}>{limitation}</li>
                              ))}
                            </ul>
                          )}
                          {recommendation.sourceUrls.length > 0 && (
                            <ul className="mt-3 space-y-1 text-xs">
                              {recommendation.sourceUrls.map((source) => (
                                <li key={source}>
                                  <a
                                    href={source}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 break-all text-[var(--rs-ink-blue)] underline underline-offset-4 hover:text-[var(--rs-accent)]"
                                  >
                                    {source}
                                    <ExternalLink aria-hidden="true" size={11} />
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                        </article>
                      ))}
                    </div>
                  </>
                )}
                {workload.reasoning.length > 0 && (
                  <>
                    <h3 className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                      Reasoning
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[var(--rs-muted)]">
                      {workload.reasoning.map((reason) => (
                        <li key={reason}>• {reason}</li>
                      ))}
                    </ul>
                  </>
                )}
                {workload.warnings.length > 0 && (
                  <>
                    <h3 className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-warn-ink)]">
                      Limitations and warnings
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm leading-6 text-[var(--rs-warn-ink)]">
                      {workload.warnings.map((warning) => (
                        <li key={warning}>! {warning}</li>
                      ))}
                    </ul>
                  </>
                )}
              </details>
            );
          })}
        </div>
      </section>

      <section className="mt-10 grid gap-5 lg:grid-cols-2" aria-label="Shared report assumptions">
        <ListPanel title="Assumptions" items={analysis.assumptions} />
        <ListPanel
          title="Limitations and warnings"
          items={[...analysis.limitations, ...analysis.warnings]}
        />
      </section>

      {analysis.pricingSources.length > 0 && (
        <section className="rs-card mt-5 p-5" aria-labelledby="shared-sources">
          <h2 id="shared-sources" className="rs-serif text-xl font-normal text-[var(--rs-text)]">
            Pricing sources
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...new Set(analysis.pricingSources)].map((source) => (
              <li key={source} className="min-w-0">
                <a
                  href={source}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-sm text-[var(--rs-ink-blue)] underline underline-offset-4 hover:text-[var(--rs-accent)]"
                >
                  {source}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 border-t border-[var(--rs-rule)] pt-6">
        <p className="text-xs leading-5 text-[var(--rs-muted)]">
          This report is a snapshot and does not update when the owner&apos;s local analysis
          changes. It expires {new Date(report.expiresAt).toLocaleString()}.
        </p>
        <button
          type="button"
          onClick={onRevoke}
          disabled={revoking}
          className="secondary-button mt-4 !text-[var(--rs-danger-ink)]"
        >
          <Trash2 aria-hidden="true" size={14} />
          {revoking ? "Revoking report…" : "Revoke this report"}
        </button>
        <p className="mt-2 text-xs text-[var(--rs-muted)]">
          Because the bearer link is the access credential, any person with it can revoke this
          report.
        </p>
        {notice && (
          <p className="mt-3 text-sm text-[var(--rs-danger-ink)]" role="alert">
            {notice}
          </p>
        )}
      </div>
    </>
  );
}

function Metric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <article className="rs-card min-w-0 p-4 sm:p-5">
      <h2 className="text-[11px] font-bold uppercase leading-5 tracking-[0.12em] text-[var(--rs-muted)]">
        {label}
      </h2>
      <p
        className={`rs-serif mt-2.5 break-words text-2xl sm:text-3xl ${
          accent ? "text-[var(--rs-accent)]" : "text-[var(--rs-text)]"
        }`}
      >
        {value}
      </p>
    </article>
  );
}

function Data({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">
        {label}
      </dt>
      <dd className="mt-1 break-words text-[var(--rs-text)]">{value}</dd>
    </div>
  );
}

function ListPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="rs-card p-5" aria-label={title}>
      <h2 className="rs-serif text-xl font-normal text-[var(--rs-text)]">{title}</h2>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--rs-muted)]">
          {items.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-[var(--rs-muted)]">None reported.</p>
      )}
    </section>
  );
}
