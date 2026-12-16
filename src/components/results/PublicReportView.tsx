"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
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
          const message = typeof payload === "object" && payload !== null &&
            "error" in payload && typeof payload.error === "string"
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
    <div className="min-h-screen bg-[#080D19]">
      <header className="border-b border-[#263247]/80 bg-[#080D19]/95">
        <div className="mx-auto flex h-[72px] max-w-[1180px] items-center justify-between px-5 sm:px-8">
          <Brand compact />
          <Link href="/" className="text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]">
            Back to home
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1180px] px-5 py-10 sm:px-8 sm:py-14">
        {state.kind === "loading" ? (
          <p role="status" className="text-sm text-[#94A3B8]">Loading shared report…</p>
        ) : state.kind === "unavailable" ? (
          <section className="surface mx-auto max-w-2xl rounded-2xl p-7 sm:p-10" aria-labelledby="report-unavailable">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#818CF8]">Shared analysis</p>
            <h1 id="report-unavailable" className="mt-3 text-3xl font-semibold text-[#F8FAFC]">Report unavailable</h1>
            <p className="mt-4 leading-7 text-[#94A3B8]">{state.message}</p>
            <p className="mt-3 text-sm leading-6 text-[#64748B]">Shared links expire after 30 days and may be revoked by a link holder.</p>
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
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#818CF8]">Shared TokenWise analysis</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">LLM cost outlook</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-[#94A3B8]">
        Read-only estimate from the pricing catalogue verified on {analysis.catalogueVerifiedOn}. These figures are estimates, not guaranteed savings or provider quotes.
      </p>
      <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Shared financial metrics">
        <Metric label="Current / month" value={formatCurrency(analysis.currentMonthlyCost)} />
        <Metric label="Optimized / month" value={formatCurrency(analysis.optimizedMonthlyCost)} />
        <Metric label="Estimated monthly savings" value={formatCurrency(analysis.monthlySavings)} accent />
        <Metric label="Annual savings projection" value={formatCurrency(analysis.annualSavings)} accent />
        <Metric label="Savings percentage" value={formatPercentage(analysis.savingsPercentage)} accent />
      </section>
      <section className="mt-10" aria-labelledby="shared-strategies">
        <h2 id="shared-strategies" className="text-2xl font-semibold text-[#F8FAFC]">Optimization strategy contributions</h2>
        <p className="mt-2 text-sm leading-6 text-[#94A3B8]">
          Contributions are incremental within the selected plans. Model replacement, routing and the standalone Meterline assumption are not stacked as alternatives.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {analysis.strategyBreakdown.map((strategy) => (
            <article key={strategy.strategy} className="surface rounded-xl p-4">
              <h3 className="font-semibold text-[#F8FAFC]">{strategy.strategy}</h3>
              <p className={`mt-2 text-xl font-semibold ${strategy.monthlySavings < 0 ? "text-[#FBBF24]" : "text-[#10B981]"}`}>
                {formatCurrency(strategy.monthlySavings)}
                <span className="ml-2 text-xs font-normal text-[#94A3B8]">/ month</span>
              </p>
              <p className="mt-2 text-sm leading-6 text-[#CBD5E1]">{strategy.explanation}</p>
              <p className="mt-2 text-xs text-[#94A3B8]">{strategy.applied ? "Selected in at least one plan" : "Not selected"}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-10" aria-labelledby="shared-workloads">
        <h2 id="shared-workloads" className="text-2xl font-semibold text-[#F8FAFC]">Workload details</h2>
        <div className="mt-4 space-y-3">
          {analysis.workloadBreakdown.map((workload) => {
            const input = workloadInput.workloadLines.find((line) => line.id === workload.workloadId);
            if (!input) return null;
            return (
              <details key={workload.workloadId} className="surface rounded-xl p-5">
                <summary className="cursor-pointer break-words font-semibold text-[#F8FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#818CF8]">
                  {workload.workloadName}
                </summary>
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <Data label="Current provider / model" value={`${input.currentProvider} · ${input.currentModel}`} />
                  <Data label="Selected plan" value={planLabels[workload.selectedPlan]} />
                  <Data label="Task / quality requirement" value={`${input.taskType} · ${input.qualityRequirement}`} />
                  <Data label="Current monthly cost" value={formatCurrency(workload.currentMonthlyCost)} />
                  <Data label="Optimized monthly cost" value={formatCurrency(workload.optimizedMonthlyCost)} />
                  <Data label="Monthly savings" value={formatCurrency(workload.monthlySavings)} />
                  <Data label="Monthly requests" value={input.monthlyRequests.toLocaleString()} />
                  <Data label="Average input / output tokens" value={`${input.averageInputTokens.toLocaleString()} / ${input.averageOutputTokens.toLocaleString()}`} />
                  <Data label="Savings percentage" value={formatPercentage(workload.savingsPercentage)} />
                </dl>
                <h3 className="mt-5 font-semibold text-[#F8FAFC]">Selected model allocation</h3>
                <ul className="mt-2 space-y-1 text-sm text-[#CBD5E1]">
                  {workload.selectedModels.map((model) => (
                    <li key={model.modelId}>
                      {model.provider} · {model.modelName} ({formatPercentage(model.requestShare * 100)} of requests)
                    </li>
                  ))}
                </ul>
                <h3 className="mt-5 font-semibold text-[#F8FAFC]">Applied strategies</h3>
                <ul className="mt-2 space-y-1 text-sm text-[#CBD5E1]">
                  {workload.strategyBreakdown.filter((strategy) => strategy.applied).map((strategy) => (
                    <li key={strategy.strategy}>
                      {strategy.strategy}: {strategy.explanation}
                    </li>
                  ))}
                  {workload.strategyBreakdown.every((strategy) => !strategy.applied) && (
                    <li>No cost optimization strategy was selected.</li>
                  )}
                </ul>
                {workload.recommendations.length > 0 && (
                  <>
                    <h3 className="mt-5 font-semibold text-[#F8FAFC]">Eligible model alternatives</h3>
                    <div className="mt-3 grid gap-3 lg:grid-cols-2">
                      {workload.recommendations.map((recommendation, index) => (
                        <article key={recommendation.modelId} className="rounded-lg border border-[#263247] p-4">
                          <h4 className="font-semibold text-[#F8FAFC]">
                            {index === 0 && <span className="mr-2 text-[#10B981]">Best priced alternative</span>}
                            {recommendation.provider} · {recommendation.modelName}
                          </h4>
                          <p className="mt-2 text-sm text-[#CBD5E1]">
                            {formatCurrency(recommendation.estimatedMonthlyCost)} / month · saves {formatCurrency(recommendation.monthlySavings)} ({formatPercentage(recommendation.savingsPercentage)}) · {recommendation.qualityTier}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-[#94A3B8]">{recommendation.qualityTradeoff}</p>
                          <p className="mt-2 text-sm leading-6 text-[#CBD5E1]">{recommendation.reasoning}</p>
                          {recommendation.limitations.length > 0 && (
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-[#FCD34D]">
                              {recommendation.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
                            </ul>
                          )}
                          {recommendation.sourceUrls.length > 0 && (
                            <ul className="mt-3 space-y-1 text-xs">
                              {recommendation.sourceUrls.map((source) => (
                                <li key={source}>
                                  <a href={source} target="_blank" rel="noreferrer" className="break-all text-[#A5B4FC] underline underline-offset-4">
                                    {source}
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
                    <h3 className="mt-5 font-semibold text-[#F8FAFC]">Reasoning</h3>
                    <ul className="mt-2 space-y-2 text-sm leading-6 text-[#CBD5E1]">
                      {workload.reasoning.map((reason) => <li key={reason}>{reason}</li>)}
                    </ul>
                  </>
                )}
                {workload.warnings.length > 0 && (
                  <>
                    <h3 className="mt-5 font-semibold text-[#FCD34D]">Limitations and warnings</h3>
                    <ul className="mt-2 space-y-2 text-sm leading-6 text-[#FCD34D]">
                      {workload.warnings.map((warning) => <li key={warning}>{warning}</li>)}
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
        <ListPanel title="Limitations and warnings" items={[...analysis.limitations, ...analysis.warnings]} />
      </section>
      {analysis.pricingSources.length > 0 && (
        <section className="surface mt-5 rounded-xl p-5" aria-labelledby="shared-sources">
          <h2 id="shared-sources" className="font-semibold text-[#F8FAFC]">Pricing sources</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...new Set(analysis.pricingSources)].map((source) => (
              <li key={source} className="min-w-0">
                <a href={source} target="_blank" rel="noreferrer" className="break-all text-sm text-[#A5B4FC] underline underline-offset-4">
                  {source}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-5 text-xs leading-5 text-[#64748B]">
        This report is a snapshot and does not update when the owner&apos;s local analysis changes. It expires {new Date(report.expiresAt).toLocaleString()}.
      </p>
      <button
        type="button"
        onClick={onRevoke}
        disabled={revoking}
        className="secondary-button mt-4 border-[#EF4444]/40 text-[#FCA5A5] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {revoking ? "Revoking report…" : "Revoke this report"}
      </button>
      <p className="mt-2 text-xs text-[#64748B]">
        Because the bearer link is the access credential, any person with it can revoke this report.
      </p>
      {notice && <p className="mt-3 text-sm text-[#FCA5A5]" role="alert">{notice}</p>}
    </>
  );
}

function Metric({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <article className="surface min-w-0 rounded-xl p-4 sm:p-5">
      <h2 className="text-xs font-medium uppercase leading-5 tracking-[0.08em] text-[#94A3B8]">{label}</h2>
      <p className={`mt-3 break-words text-xl font-semibold text-pretty ${accent ? "text-[#10B981]" : "text-[#F8FAFC]"}`}>{value}</p>
    </article>
  );
}

function Data({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[#94A3B8]">{label}</dt>
      <dd className="mt-1 break-words text-[#F8FAFC]">{value}</dd>
    </div>
  );
}

function ListPanel({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="surface rounded-xl p-5" aria-label={title}>
      <h2 className="font-semibold text-[#F8FAFC]">{title}</h2>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm leading-6 text-[#CBD5E1]">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-[#94A3B8]">None reported.</p>
      )}
    </section>
  );
}
