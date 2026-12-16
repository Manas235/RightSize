"use client";

import {
  ArrowLeft,
  Check,
  ClipboardCopy,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Share2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import modelsCatalogue from "@/data/models.json";
import { analyzeWorkload } from "@/lib/engine";
import {
  clearStoredAnalysis,
  loadStoredAnalysis,
  saveStoredAnalysis,
  type StoredAnalysis,
} from "@/lib/results-state";
import {
  clearStoredWorkloads,
  saveStoredWorkloads,
} from "@/lib/workload-state";
import {
  createAnalysisSummary,
  formatCurrency,
  formatPercentage,
  getContributionPercentage,
  getSavingsMessage,
} from "@/lib/results-utils";
import { validateWorkloadAgainstCatalogue } from "@/lib/schemas";
import type {
  AnalysisResult,
  CostBreakdown,
  Recommendation,
  WorkloadCostBreakdown,
} from "@/types/analysis";
import { Brand } from "@/components/Brand";
import { ResultsCharts } from "@/components/results/ResultsCharts";
import {
  publicReportCreatedSchema,
  PUBLIC_REPORT_TTL_DAYS,
} from "@/lib/public-report-schema";

type DashboardState =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "invalid"; message: string }
  | { kind: "error"; message: string }
  | { kind: "ready"; stored: StoredAnalysis; result: AnalysisResult };

const strategyLabels: Record<CostBreakdown["strategy"], string> = {
  "model-replacement": "Model replacement",
  "intelligent-routing": "Intelligent routing",
  "prompt-caching": "Prompt caching",
  "batch-processing": "Batch processing",
  "committed-capacity": "Meterline discount assumption",
};

const planLabels: Record<WorkloadCostBreakdown["selectedPlan"], string> = {
  "current-model": "Current model with applicable technical optimizations",
  "model-replacement": "Full-workload model replacement",
  "intelligent-routing": "Intelligent model routing",
  meterline: "Standalone Meterline discount assumption",
};

const taskLabels: Record<string, string> = {
  chat: "Chat",
  "classification-extraction": "Classification and extraction",
  summarisation: "Summarisation",
  "code-generation": "Code generation",
  "rag-question-answering": "RAG and question answering",
  "agentic-multi-step": "Agentic and multi-step tasks",
};

const qualityLabels: Record<string, string> = {
  frontier: "Frontier",
  "good-enough": "Good enough",
  "cheapest-that-works": "Cheapest that works",
};

function messageFromError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "An unexpected browser or calculation error occurred.";
}

export function ResultsDashboard() {
  const router = useRouter();
  const [state, setState] = useState<DashboardState>({ kind: "loading" });
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [shareOpen, setShareOpen] = useState(false);
  const [shareConsent, setShareConsent] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = loadStoredAnalysis(window.localStorage);
        if (saved.status === "empty") {
          setState({ kind: "missing" });
          return;
        }
        if (saved.status === "invalid") {
          clearStoredAnalysis(window.localStorage);
          setState({
            kind: "invalid",
            message: "The saved analysis was invalid or outdated and has been cleared. Run a new analysis to continue.",
          });
          return;
        }

        const inputValidation = validateWorkloadAgainstCatalogue(
          saved.data.workloadInput,
          modelsCatalogue,
        );
        if (!inputValidation.success) {
          clearStoredAnalysis(window.localStorage);
          setState({
            kind: "invalid",
            message: "The saved workload no longer matches the verified catalogue and has been cleared. Review the workload and run a new analysis.",
          });
          return;
        }

        const stored: StoredAnalysis = {
          ...saved.data,
          workloadInput: inputValidation.data,
        };
        const result = analyzeWorkload(stored.workloadInput);
        setState({ kind: "ready", stored, result });
      } catch (error) {
        setState({ kind: "error", message: messageFromError(error) });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const allExpanded = state.kind === "ready" &&
    state.result.workloadBreakdown.length > 0 &&
    state.result.workloadBreakdown.every((workload) => expanded[workload.workloadId]);

  const sourceLinks = useMemo(() => (
    state.kind === "ready" ? [...new Set(state.result.pricingSources)] : []
  ), [state]);

  function handleRecalculate() {
    if (state.kind !== "ready") return;
    setBusy(true);
    setNotice(null);
    try {
      const validation = validateWorkloadAgainstCatalogue(
        state.stored.workloadInput,
        modelsCatalogue,
      );
      if (!validation.success) {
        setNotice("The saved workload is no longer valid for this catalogue. Edit it before recalculating.");
        return;
      }
      const result = analyzeWorkload(validation.data);
      saveStoredAnalysis(window.localStorage, validation.data, result);
      setState({
        kind: "ready",
        stored: { ...state.stored, workloadInput: validation.data, analysis: result },
        result,
      });
      setNotice("Analysis recalculated from the validated saved workload.");
    } catch (error) {
      setNotice(`Recalculation failed: ${messageFromError(error)}`);
    } finally {
      setBusy(false);
    }
  }

  function handleEditWorkloads() {
    if (state.kind !== "ready") {
      router.push("/analyze");
      return;
    }
    try {
      saveStoredWorkloads(
        window.localStorage,
        state.stored.workloadInput.workloadLines,
      );
      router.push("/analyze");
    } catch (error) {
      setNotice(`Could not prepare the workload editor: ${messageFromError(error)}`);
    }
  }

  async function handleNewAnalysis() {
    const publicLinkWarning = shareToken
      ? " Your active public report link will also be revoked."
      : "";
    if (!window.confirm(`Start a new analysis? This clears the saved analysis and workload lines.${publicLinkWarning}`)) {
      return;
    }
    try {
      if (shareToken) {
        const response = await fetch(`/api/reports/${shareToken}`, { method: "DELETE" });
        if (!response.ok && response.status !== 404) {
          throw new Error("The existing public link could not be revoked; the saved analysis was not cleared.");
        }
      }
      clearStoredAnalysis(window.localStorage);
      clearStoredWorkloads(window.localStorage);
      router.push("/analyze");
    } catch (error) {
      setNotice(`Could not start a new analysis: ${messageFromError(error)}`);
    }
  }

  async function handleCopySummary() {
    if (state.kind !== "ready") return;
    if (!navigator.clipboard?.writeText) {
      setNotice("Copying is unavailable in this browser context.");
      return;
    }
    try {
      await navigator.clipboard.writeText(createAnalysisSummary(state.result));
      setNotice("Non-sensitive analysis summary copied to the clipboard.");
    } catch (error) {
      setNotice(`Could not copy the summary: ${messageFromError(error)}`);
    }
  }

  async function handleCreatePublicLink() {
    if (state.kind !== "ready" || !shareConsent) return;
    setShareBusy(true);
    setShareNotice(null);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consent: true,
          workloadInput: state.stored.workloadInput,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = typeof payload === "object" && payload !== null &&
          "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The public report could not be created.";
        throw new Error(message);
      }
      const created = publicReportCreatedSchema.safeParse(payload);
      if (!created.success) {
        throw new Error("The server returned an invalid report link.");
      }
      setShareToken(created.data.token);
      setShareNotice(`Created a public link that expires ${new Date(created.data.expiresAt).toLocaleString()}.`);
    } catch (error) {
      setShareNotice(`Could not create public report: ${messageFromError(error)}`);
    } finally {
      setShareBusy(false);
    }
  }

  async function handleCopyPublicLink() {
    if (!shareToken) return;
    if (!navigator.clipboard?.writeText) {
      setShareNotice("Copying is unavailable in this browser context.");
      return;
    }
    const url = `${window.location.origin}/reports/${shareToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareNotice("Public report link copied. Anyone with the link can view this report.");
    } catch (error) {
      setShareNotice(`Could not copy the report link: ${messageFromError(error)}`);
    }
  }

  async function handleRevokePublicLink() {
    if (!shareToken) return;
    setShareBusy(true);
    setShareNotice(null);
    try {
      const response = await fetch(`/api/reports/${shareToken}`, { method: "DELETE" });
      if (!response.ok) {
        const payload: unknown = await response.json();
        const message = typeof payload === "object" && payload !== null &&
          "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The report link could not be revoked.";
        throw new Error(message);
      }
      setShareToken(null);
      setShareConsent(false);
      setShareNotice("The public link was revoked.");
    } catch (error) {
      setShareNotice(`Could not revoke the report link: ${messageFromError(error)}`);
    } finally {
      setShareBusy(false);
    }
  }

  function toggleAllWorkloads() {
    if (state.kind !== "ready") return;
    const open = !allExpanded;
    setExpanded(Object.fromEntries(
      state.result.workloadBreakdown.map((workload) => [workload.workloadId, open]),
    ));
  }

  if (state.kind === "loading") {
    return (
      <PageFrame>
        <main className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8" role="status" aria-live="polite">
          <p className="text-sm text-[#94A3B8]">Restoring and recalculating your analysis…</p>
        </main>
      </PageFrame>
    );
  }

  if (state.kind === "missing" || state.kind === "invalid" || state.kind === "error") {
    const heading = state.kind === "missing"
      ? "No analysis to show yet"
      : state.kind === "invalid"
        ? "Saved analysis needs attention"
        : "Results could not be loaded";
    const description = state.kind === "missing"
      ? "Analyze a workload to see calculated costs, strategy contributions and model alternatives here."
      : state.message;
    return (
      <PageFrame>
        <main className="mx-auto max-w-[1180px] px-5 py-14 sm:px-8">
          <section className="surface mx-auto max-w-2xl rounded-2xl p-7 sm:p-10" aria-labelledby="empty-heading">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#818CF8]">
              Analysis results
            </p>
            <h1 id="empty-heading" className="mt-3 text-3xl font-semibold text-[#F8FAFC]">
              {heading}
            </h1>
            <p className="mt-4 leading-7 text-[#94A3B8]">{description}</p>
            <Link
              href="/analyze"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-lg bg-[#5F62E8] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#5659D8]"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Go to workload analysis
            </Link>
          </section>
        </main>
      </PageFrame>
    );
  }

  const { result } = state;
  const savingsMessage = getSavingsMessage(result.monthlySavings);
  const meterlineSavings = result.strategyBreakdown.find(
    (strategy) => strategy.strategy === "committed-capacity",
  )?.monthlySavings ?? 0;
  const technicalSavings = result.monthlySavings - meterlineSavings;

  return (
    <PageFrame>
      <main className="mx-auto max-w-[1180px] px-5 py-9 sm:px-8 sm:py-12">
        <div className="flex flex-col gap-6 border-b border-[#263247] pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#818CF8]">
              Deterministic LLM cost analysis
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
              Your cost outlook
            </h1>
            <p className="mt-3 text-sm leading-7 text-[#94A3B8]">
              Estimates below were recalculated from your validated workload inputs and the current local pricing catalogue. They are not guaranteed savings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleEditWorkloads} className="secondary-button">
              <ArrowLeft aria-hidden="true" size={15} />
              Edit workloads
            </button>
            <button
              type="button"
              onClick={handleRecalculate}
              disabled={busy}
              className="secondary-button"
            >
              <RefreshCw aria-hidden="true" size={15} />
              {busy ? "Recalculating…" : "Recalculate"}
            </button>
            <button type="button" onClick={handleCopySummary} className="secondary-button">
              <ClipboardCopy aria-hidden="true" size={15} />
              Copy summary
            </button>
            <button
              type="button"
              onClick={() => setShareOpen((current) => !current)}
              aria-expanded={shareOpen}
              aria-controls="public-report-sharing"
              className="secondary-button"
            >
              <Share2 aria-hidden="true" size={15} />
              Share report
            </button>
            <button type="button" onClick={handleNewAnalysis} className="secondary-button">
              <RotateCcw aria-hidden="true" size={15} />
              New analysis
            </button>
          </div>
        </div>

        {notice && (
          <p className="mt-5 rounded-lg border border-[#263247] bg-[#111827] px-4 py-3 text-sm leading-6 text-[#CBD5E1]" role="status" aria-live="polite">
            {notice}
          </p>
        )}

        {shareOpen && (
          <section
            id="public-report-sharing"
            className="mt-5 rounded-2xl border border-[#263247] bg-[#111827]/75 p-5 sm:p-6"
            aria-labelledby="share-report-heading"
          >
            <h2 id="share-report-heading" className="text-lg font-semibold text-[#F8FAFC]">
              Create a public report link
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#CBD5E1]">
              The report includes workload names, providers, models, request and token volumes, calculated costs, recommendations and assumptions. Anyone with the bearer link can view it for up to {PUBLIC_REPORT_TTL_DAYS} days. Expired reports are removed when that link is next requested or when a later report is created; do not include sensitive or customer-identifying information.
            </p>
            <p className="mt-2 text-xs leading-5 text-[#94A3B8]">
              The report is stored by Supabase. Google Gemini descriptions are not included. The link can be revoked while it is available; access to the bearer link also permits its holder to request revocation.
            </p>
            <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-[#CBD5E1]">
              <input
                type="checkbox"
                checked={shareConsent}
                onChange={(event) => setShareConsent(event.target.checked)}
                className="mt-1 h-4 w-4 accent-[#6366F1]"
              />
              <span>I understand the report contents and consent to storing and sharing this analysis with anyone who receives its link.</span>
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              {!shareToken ? (
                <button
                  type="button"
                  onClick={handleCreatePublicLink}
                  disabled={!shareConsent || shareBusy}
                  className="primary-button disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {shareBusy ? "Creating link…" : "Create public link"}
                </button>
              ) : (
                <>
                  <button type="button" onClick={handleCopyPublicLink} className="secondary-button">
                    <ClipboardCopy aria-hidden="true" size={15} />
                    Copy public link
                  </button>
                  <button
                    type="button"
                    onClick={handleRevokePublicLink}
                    disabled={shareBusy}
                    className="secondary-button border-[#EF4444]/40 text-[#FCA5A5]"
                  >
                    <Trash2 aria-hidden="true" size={15} />
                    {shareBusy ? "Revoking…" : "Revoke link"}
                  </button>
                </>
              )}
            </div>
            {shareNotice && (
              <p className="mt-3 text-sm leading-6 text-[#CBD5E1]" role="status" aria-live="polite">
                {shareNotice}
              </p>
            )}
          </section>
        )}

        <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Headline financial metrics">
          <MetricCard label="Current monthly cost" value={formatCurrency(result.currentMonthlyCost)} />
          <MetricCard label="Optimized monthly cost" value={formatCurrency(result.optimizedMonthlyCost)} />
          <MetricCard label="Estimated monthly savings" value={formatCurrency(result.monthlySavings)} accent />
          <MetricCard label="Annual savings projection" value={formatCurrency(result.annualSavings)} accent note="Projection, not a guarantee" />
          <MetricCard label="Savings percentage" value={formatPercentage(result.savingsPercentage)} accent />
        </section>

        <section className={`mt-6 rounded-2xl border px-5 py-5 sm:px-6 ${
          savingsMessage.kind === "consultation"
            ? "border-[#10B981]/35 bg-[#10B981]/[0.06]"
            : savingsMessage.kind === "limited"
              ? "border-[#263247] bg-[#111827]/75"
              : "border-[#6366F1]/30 bg-[#6366F1]/[0.06]"
        }`} aria-labelledby="savings-message-heading">
          <h2 id="savings-message-heading" className="text-lg font-semibold text-[#F8FAFC]">
            {savingsMessage.heading}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#CBD5E1]">
            {savingsMessage.description}
          </p>
          {savingsMessage.kind === "consultation" ? (
            <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-[#94A3B8]">Technical optimization contribution</dt>
                  <dd className="mt-1 font-semibold text-[#10B981]">{formatCurrency(technicalSavings)} / month</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-[#94A3B8]">Standalone Meterline assumption</dt>
                  <dd className="mt-1 font-semibold text-[#10B981]">{formatCurrency(meterlineSavings)} / month</dd>
                </div>
              </dl>
              <div>
                <button type="button" disabled className="secondary-button cursor-not-allowed opacity-60">
                  Meterline consultation booking unavailable
                </button>
                <p className="mt-2 max-w-md text-xs leading-5 text-[#94A3B8]">
                  This placeholder does not collect contact details or submit a lead. The assumed discount is not a verified Meterline or provider offer.
                </p>
              </div>
            </div>
          ) : savingsMessage.kind === "limited" ? (
            <div className="mt-4">
              <button type="button" disabled className="secondary-button cursor-not-allowed opacity-60">
                Price-drop notifications unavailable
              </button>
              <p className="mt-2 text-xs text-[#94A3B8]">Notification signup is not implemented and no personal information is collected.</p>
            </div>
          ) : (
            <p className="mt-3 text-xs leading-5 text-[#94A3B8]">
              Estimated total savings include only the selected per-workload plans. Meterline is evaluated separately and is not stacked with technical optimizations.
            </p>
          )}
        </section>

        <div className="mt-10">
          <ResultsCharts result={result} />
        </div>

        <section className="mt-11" aria-labelledby="strategy-heading">
          <SectionHeading
            eyebrow="Transparent calculations"
            heading="Optimization strategy breakdown"
            id="strategy-heading"
            description="Signed contributions are incremental within each selected workload plan. Replacement and routing are alternatives; the Meterline assumption is a standalone alternative."
          />
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.strategyBreakdown.map((strategy) => (
              <StrategyCard
                key={strategy.strategy}
                strategy={strategy}
                totalSavings={result.monthlySavings}
                warnings={result.warnings}
              />
            ))}
          </div>
        </section>

        <section className="mt-11" aria-labelledby="workloads-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="Workload-level results"
              heading="Detailed breakdown"
              id="workloads-heading"
              description="Expand a workload to see its selected plan, applied strategies and eligible model alternatives."
            />
            <button type="button" onClick={toggleAllWorkloads} className="secondary-button shrink-0">
              {allExpanded ? "Collapse all workloads" : "Expand all workloads"}
            </button>
          </div>
          <div className="mt-5 space-y-4">
            {result.workloadBreakdown.map((workload) => {
              const input = state.stored.workloadInput.workloadLines.find(
                (line) => line.id === workload.workloadId,
              );
              if (!input) return null;
              return (
                <WorkloadDetail
                  key={workload.workloadId}
                  workload={workload}
                  input={input}
                  expanded={expanded[workload.workloadId] ?? false}
                  onToggle={(open) => setExpanded((current) => ({
                    ...current,
                    [workload.workloadId]: open,
                  }))}
                />
              );
            })}
          </div>
        </section>

        <section className="mt-11" aria-labelledby="methodology-heading">
          <SectionHeading
            eyebrow="Evidence and assumptions"
            heading="Methodology and limitations"
            id="methodology-heading"
            description={`Catalogue verification date: ${result.catalogueVerifiedOn}. Prices and capabilities may change after verification.`}
          />
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <DisclosureList title="Applied assumptions" items={result.assumptions} />
            <DisclosureList title="Limitations and warnings" items={[...result.limitations, ...result.warnings]} />
            <div className="surface rounded-2xl p-5 sm:p-6 lg:col-span-2">
              <h3 className="font-semibold text-[#F8FAFC]">Pricing and model sources</h3>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
                Source URLs are taken from the pricing catalogue and eligible recommendations.
              </p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {sourceLinks.map((source) => (
                  <li key={source} className="min-w-0">
                    <a
                      href={source}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full items-center gap-2 break-all text-sm text-[#A5B4FC] underline decoration-[#6366F1]/50 underline-offset-4 hover:text-[#C7D2FE]"
                    >
                      <span>{source}</span>
                      <ExternalLink aria-hidden="true" size={13} className="shrink-0" />
                    </a>
                  </li>
                ))}
                {sourceLinks.length === 0 && (
                  <li className="text-sm text-[#94A3B8]">No source URLs were included in this analysis.</li>
                )}
              </ul>
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-[#64748B]">
            Estimates use workload averages and documented catalogue pricing. They are not guaranteed savings, provider quotes, or verified workload-specific model performance.
          </p>
        </section>
      </main>
    </PageFrame>
  );
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#080D19]">
      <header className="border-b border-[#263247]/80 bg-[#080D19]/95">
        <div className="mx-auto flex h-[72px] max-w-[1180px] items-center justify-between px-5 sm:px-8">
          <Brand compact />
          <Link
            href="/"
            className="text-sm font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
          >
            Back to home
          </Link>
        </div>
      </header>
      {children}
    </div>
  );
}

function MetricCard({
  label,
  value,
  accent = false,
  note,
}: {
  label: string;
  value: string;
  accent?: boolean;
  note?: string;
}) {
  return (
    <article className="surface min-w-0 rounded-xl p-4 sm:p-5">
      <h2 className="text-xs font-medium uppercase leading-5 tracking-[0.08em] text-[#94A3B8]">{label}</h2>
      <p className={`mt-3 break-words text-xl font-semibold tracking-tight sm:text-2xl ${accent ? "text-[#10B981]" : "text-[#F8FAFC]"}`}>
        {value}
      </p>
      {note && <p className="mt-2 text-[11px] leading-4 text-[#64748B]">{note}</p>}
    </article>
  );
}

function SectionHeading({
  eyebrow,
  heading,
  id,
  description,
}: {
  eyebrow: string;
  heading: string;
  id: string;
  description: string;
}) {
  return (
    <div className="max-w-3xl">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#818CF8]">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-2xl font-semibold text-[#F8FAFC]">{heading}</h2>
      <p className="mt-2 text-sm leading-6 text-[#94A3B8]">{description}</p>
    </div>
  );
}

function StrategyCard({
  strategy,
  totalSavings,
  warnings,
}: {
  strategy: CostBreakdown;
  totalSavings: number;
  warnings: string[];
}) {
  const percentage = getContributionPercentage(strategy.monthlySavings, totalSavings);
  const relatedWarnings = getRelatedWarnings(strategy.strategy, warnings);
  return (
    <article className="surface rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-semibold text-[#F8FAFC]">{strategyLabels[strategy.strategy]}</h3>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
          strategy.applied
            ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#6EE7B7]"
            : "border-[#263247] bg-[#080D19]/60 text-[#94A3B8]"
        }`}>
          {strategy.applied ? "Selected" : "Not selected"}
        </span>
      </div>
      <p className={`mt-4 text-2xl font-semibold ${strategy.monthlySavings < 0 ? "text-[#FBBF24]" : "text-[#10B981]"}`}>
        {formatCurrency(strategy.monthlySavings)}
        <span className="ml-2 text-xs font-normal text-[#94A3B8]">/ month contribution</span>
      </p>
      <p className="mt-1 text-xs text-[#94A3B8]">
        {percentage === null
          ? "Contribution percentage unavailable when total savings are zero."
          : `${formatPercentage(percentage)} of total savings; signed contributions are not clamped.`}
      </p>
      <p className="mt-4 text-sm leading-6 text-[#CBD5E1]">{strategy.explanation}</p>
      {relatedWarnings.map((warning) => (
        <p key={warning} className="mt-3 rounded-lg border border-[#F59E0B]/20 bg-[#F59E0B]/[0.04] px-3 py-2 text-xs leading-5 text-[#FCD34D]">
          {warning}
        </p>
      ))}
    </article>
  );
}

function getRelatedWarnings(
  strategy: CostBreakdown["strategy"],
  warnings: string[],
): string[] {
  const patterns: Record<CostBreakdown["strategy"], RegExp[]> = {
    "model-replacement": [/No cheaper production alternative/i],
    "intelligent-routing": [/routing is disabled/i, /quality tier/i],
    "prompt-caching": [/prompt caching/i, /cache/i],
    "batch-processing": [/batch/i],
    "committed-capacity": [],
  };
  return warnings.filter((warning) =>
    patterns[strategy].some((pattern) => pattern.test(warning)),
  );
}

function WorkloadDetail({
  workload,
  input,
  expanded,
  onToggle,
}: {
  workload: WorkloadCostBreakdown;
  input: StoredAnalysis["workloadInput"]["workloadLines"][number];
  expanded: boolean;
  onToggle: (open: boolean) => void;
}) {
  const currentModel = modelsCatalogue.models.find((model) => model.id === input.currentModel);
  const appliedStrategies = workload.strategyBreakdown.filter((strategy) => strategy.applied);
  return (
    <details
      className="surface overflow-hidden rounded-2xl"
      open={expanded}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className="cursor-pointer list-none p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#818CF8] sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,0.65fr))] lg:items-center">
          <div className="min-w-0">
            <h3 className="break-words font-semibold text-[#F8FAFC]">{workload.workloadName}</h3>
            <p className="mt-1 break-words text-xs leading-5 text-[#94A3B8]">
              {input.currentProvider} · {currentModel?.officialName ?? input.currentModel} · {taskLabels[input.taskType] ?? input.taskType}
            </p>
          </div>
          <SummaryMetric label="Current" value={formatCurrency(workload.currentMonthlyCost)} />
          <SummaryMetric label="Selected plan" value={formatCurrency(workload.optimizedMonthlyCost)} />
          <SummaryMetric label="Estimated savings" value={formatCurrency(workload.monthlySavings)} accent />
        </div>
        <span className="sr-only">{expanded ? "Collapse" : "Expand"} workload details</span>
      </summary>
      <div className="border-t border-[#263247] px-5 py-5 sm:px-6 sm:py-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div>
            <h4 className="text-sm font-semibold text-[#F8FAFC]">Selected overall plan</h4>
            <p className="mt-2 text-sm leading-6 text-[#CBD5E1]">{planLabels[workload.selectedPlan]}</p>
            <p className="mt-3 text-xs leading-5 text-[#94A3B8]">
              Task: {taskLabels[input.taskType] ?? input.taskType} · Required quality: {qualityLabels[input.qualityRequirement] ?? input.qualityRequirement} · Savings: {formatPercentage(workload.savingsPercentage)}
            </p>
            <h5 className="mt-5 text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
              Selected model allocation
            </h5>
            <ul className="mt-2 space-y-2">
              {workload.selectedModels.map((model) => (
                <li key={`${model.modelId}-${model.requestShare}`} className="rounded-lg border border-[#263247] bg-[#080D19]/55 p-3">
                  <p className="break-words text-sm font-medium text-[#F8FAFC]">{model.provider} · {model.modelName}</p>
                  <p className="mt-1 text-xs text-[#94A3B8]">Estimated request share: {formatPercentage(model.requestShare * 100)}</p>
                </li>
              ))}
            </ul>
            <h5 className="mt-5 text-xs font-semibold uppercase tracking-wide text-[#94A3B8]">
              Applied strategies
            </h5>
            <p className="mt-2 text-sm leading-6 text-[#CBD5E1]">
              {appliedStrategies.length > 0
                ? appliedStrategies.map((strategy) => strategyLabels[strategy.strategy]).join(", ")
                : "No optimization strategy was selected for this workload."}
            </p>
            <ul className="mt-3 space-y-2">
              {workload.reasoning.map((reason, index) => (
                <li key={`${index}-${reason}`} className="text-xs leading-5 text-[#94A3B8]">{reason}</li>
              ))}
              {workload.warnings.map((warning, index) => (
                <li key={`${index}-${warning}`} className="text-xs leading-5 text-[#FCD34D]">{warning}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#F8FAFC]">Eligible model alternatives</h4>
                <p className="mt-1 text-xs leading-5 text-[#94A3B8]">
                  Best model alternative is distinct from the selected overall plan.
                </p>
              </div>
              <span className="text-xs text-[#94A3B8]">Up to three</span>
            </div>
            {workload.recommendations.length === 0 ? (
              <p className="mt-4 rounded-lg border border-[#263247] bg-[#080D19]/50 p-4 text-sm leading-6 text-[#94A3B8]">
                No eligible model alternatives were returned for this workload. See the limitation and warning notes above.
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {workload.recommendations.map((recommendation, index) => (
                  <RecommendationCard
                    key={recommendation.modelId}
                    recommendation={recommendation}
                    best={index === 0}
                  />
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </details>
  );
}

function SummaryMetric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-[#64748B]">{label}</p>
      <p className={`mt-1 break-words text-sm font-semibold ${accent ? "text-[#10B981]" : "text-[#F8FAFC]"}`}>
        {value}
      </p>
    </div>
  );
}

function RecommendationCard({
  recommendation,
  best,
}: {
  recommendation: Recommendation;
  best: boolean;
}) {
  return (
    <li className={`rounded-xl border p-4 ${
      best ? "border-[#6366F1]/55 bg-[#6366F1]/[0.07]" : "border-[#263247] bg-[#080D19]/55"
    }`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h5 className="break-words text-sm font-semibold text-[#F8FAFC]">
              {recommendation.provider} · {recommendation.modelName}
            </h5>
            {best && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#6366F1]/20 px-2 py-0.5 text-[10px] font-semibold text-[#C7D2FE]">
                <Check aria-hidden="true" size={11} />
                Best model alternative
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Task quality: {qualityLabels[recommendation.qualityTier] ?? recommendation.qualityTier}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-[#F8FAFC]">{formatCurrency(recommendation.estimatedMonthlyCost)} / mo</p>
          <p className="mt-1 text-xs text-[#10B981]">
            {formatCurrency(recommendation.monthlySavings)} estimated savings ({formatPercentage(recommendation.savingsPercentage)})
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#CBD5E1]">{recommendation.reasoning}</p>
      {recommendation.qualityTradeoff && (
        <p className="mt-2 text-xs leading-5 text-[#94A3B8]">
          <span className="font-medium text-[#CBD5E1]">Trade-off: </span>
          {recommendation.qualityTradeoff}
        </p>
      )}
      {recommendation.limitations.length > 0 && (
        <ul className="mt-2 space-y-1">
          {recommendation.limitations.map((limitation) => (
            <li key={limitation} className="text-xs leading-5 text-[#FCD34D]">{limitation}</li>
          ))}
        </ul>
      )}
      {recommendation.sourceUrls.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          {recommendation.sourceUrls.map((source) => (
            <li key={source}>
              <a
                href={source}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#A5B4FC] underline underline-offset-4 hover:text-[#C7D2FE]"
              >
                Pricing source
                <ExternalLink aria-hidden="true" size={11} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function DisclosureList({ title, items }: { title: string; items: string[] }) {
  return (
    <details className="surface rounded-2xl p-5 sm:p-6" open>
      <summary className="cursor-pointer font-semibold text-[#F8FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#818CF8]">
        {title} <span className="ml-1 text-xs font-normal text-[#94A3B8]">({items.length})</span>
      </summary>
      {items.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {items.map((item, index) => (
            <li key={`${index}-${item}`} className="text-sm leading-6 text-[#CBD5E1]">{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[#94A3B8]">No additional items were reported.</p>
      )}
    </details>
  );
}
