"use client";

import {
  Archive,
  ArrowLeft,
  Boxes,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardCopy,
  ExternalLink,
  Gauge,
  Printer,
  RefreshCw,
  RotateCcw,
  Route,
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
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { MarginScrawl } from "@/components/StudioArt";
import { LazyResultsCharts } from "@/components/results/LazyResultsCharts";
import {
  publicReportCreatedSchema,
  PUBLIC_REPORT_TTL_DAYS,
} from "@/lib/public-report-schema";
import { LeadCaptureForm } from "@/components/results/LeadCaptureForm";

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

const strategyIcons: Record<CostBreakdown["strategy"], typeof Gauge> = {
  "model-replacement": Gauge,
  "intelligent-routing": Route,
  "prompt-caching": Archive,
  "batch-processing": Boxes,
  "committed-capacity": CircleDollarSign,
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
            message:
              "The saved analysis was invalid or outdated and has been cleared. Run a new analysis to continue.",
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
            message:
              "The saved workload no longer matches the verified catalogue and has been cleared. Review the workload and run a new analysis.",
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

  const allExpanded =
    state.kind === "ready" &&
    state.result.workloadBreakdown.length > 0 &&
    state.result.workloadBreakdown.every((workload) => expanded[workload.workloadId]);

  const sourceLinks = useMemo(
    () => (state.kind === "ready" ? [...new Set(state.result.pricingSources)] : []),
    [state],
  );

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
        setNotice(
          "The saved workload is no longer valid for this catalogue. Edit it before recalculating.",
        );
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
      saveStoredWorkloads(window.localStorage, state.stored.workloadInput.workloadLines);
      router.push("/analyze");
    } catch (error) {
      setNotice(`Could not prepare the workload editor: ${messageFromError(error)}`);
    }
  }

  async function handleNewAnalysis() {
    const publicLinkWarning = shareToken
      ? " Your active public report link will also be revoked."
      : "";
    if (
      !window.confirm(
        `Start a new analysis? This clears the saved analysis and workload lines.${publicLinkWarning}`,
      )
    ) {
      return;
    }
    try {
      if (shareToken) {
        const response = await fetch(`/api/reports/${shareToken}`, { method: "DELETE" });
        if (!response.ok && response.status !== 404) {
          throw new Error(
            "The existing public link could not be revoked; the saved analysis was not cleared.",
          );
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
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "The public report could not be created.";
        throw new Error(message);
      }
      const created = publicReportCreatedSchema.safeParse(payload);
      if (!created.success) {
        throw new Error("The server returned an invalid report link.");
      }
      setShareToken(created.data.token);
      setShareNotice(
        `Created a public link that expires ${new Date(created.data.expiresAt).toLocaleString()}.`,
      );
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
      setShareNotice(
        "Public report link copied. Anyone with the link can view this report.",
      );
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
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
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
    setExpanded(
      Object.fromEntries(
        state.result.workloadBreakdown.map((workload) => [workload.workloadId, open]),
      ),
    );
  }

  if (state.kind === "loading") {
    return (
      <PageFrame>
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 sm:px-6 lg:px-8"
          role="status"
          aria-live="polite"
        >
          <p className="text-sm text-[var(--rs-muted)]">
            Restoring and recalculating your analysis…
          </p>
        </main>
      </PageFrame>
    );
  }

  if (state.kind === "missing" || state.kind === "invalid" || state.kind === "error") {
    const heading =
      state.kind === "missing"
        ? "No analysis to show yet"
        : state.kind === "invalid"
          ? "Saved analysis needs attention"
          : "Results could not be loaded";
    const description =
      state.kind === "missing"
        ? "Analyze a workload to see calculated costs, strategy contributions, and eligible model alternatives here."
        : state.message;
    return (
      <PageFrame>
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-14 sm:px-6 lg:px-8"
        >
          <section
            className="rs-card rs-shadow mx-auto max-w-2xl p-7 sm:p-10"
            aria-labelledby="empty-heading"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
              Analysis results
            </p>
            <h1
              id="empty-heading"
              className="rs-serif mt-3 text-3xl font-normal text-[var(--rs-text)] sm:text-4xl"
            >
              {heading}
            </h1>
            <p className="mt-4 leading-7 text-[var(--rs-muted)]">{description}</p>
            <Link href="/analyze" className="primary-button mt-7">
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
  const meterlineSavings =
    result.strategyBreakdown.find((strategy) => strategy.strategy === "committed-capacity")
      ?.monthlySavings ?? 0;
  const technicalSavings = result.monthlySavings - meterlineSavings;

  return (
    <PageFrame>
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12 lg:px-8"
      >
        <div className="flex flex-col gap-6 border-b border-[var(--rs-rule)] pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
              Deterministic LLM cost analysis
            </p>
            <h1 className="rs-serif mt-2.5 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-5xl">
              Your cost outlook
            </h1>
            <p className="mt-3 text-sm leading-7 text-[var(--rs-muted)]">
              Estimates below were recalculated from your validated workload inputs and the current
              local pricing catalogue. They are not guaranteed savings.
            </p>
          </div>
          <div className="print-hide flex flex-wrap gap-2">
            <button type="button" onClick={handleEditWorkloads} className="secondary-button">
              <ArrowLeft aria-hidden="true" size={14} />
              Edit workloads
            </button>
            <button
              type="button"
              onClick={handleRecalculate}
              disabled={busy}
              className="secondary-button"
            >
              <RefreshCw aria-hidden="true" size={14} />
              {busy ? "Recalculating…" : "Recalculate"}
            </button>
            <button type="button" onClick={handleCopySummary} className="secondary-button">
              <ClipboardCopy aria-hidden="true" size={14} />
              Copy summary
            </button>
            <button type="button" onClick={() => window.print()} className="secondary-button">
              <Printer aria-hidden="true" size={14} />
              Print / PDF
            </button>
            <button
              type="button"
              onClick={() => setShareOpen((current) => !current)}
              aria-expanded={shareOpen}
              aria-controls="public-report-sharing"
              className="primary-button"
            >
              <Share2 aria-hidden="true" size={14} />
              Share report
            </button>
            <button type="button" onClick={handleNewAnalysis} className="secondary-button">
              <RotateCcw aria-hidden="true" size={14} />
              New analysis
            </button>
          </div>
        </div>

        {notice && (
          <p
            className="mt-5 rounded-md border border-[var(--rs-rule)] bg-[var(--rs-card)] px-4 py-3 text-sm leading-6 text-[var(--rs-text)]"
            role="status"
            aria-live="polite"
          >
            {notice}
          </p>
        )}

        {shareOpen && (
          <section
            id="public-report-sharing"
            className="rs-card rs-shadow mt-5 p-5 sm:p-6"
            aria-labelledby="share-report-heading"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
              Revocable 30-day link
            </p>
            <h2
              id="share-report-heading"
              className="rs-serif mt-1 text-2xl font-normal text-[var(--rs-text)]"
            >
              Create a public report link
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--rs-muted)]">
              The report includes workload names, providers, models, request and token volumes,
              calculated costs, recommendations, and assumptions. Anyone with the bearer link can
              view it for up to {PUBLIC_REPORT_TTL_DAYS} days. Expired reports are removed when that
              link is next requested or when a later report is created; do not include sensitive or
              customer-identifying information.
            </p>
            <p className="mt-2 text-xs leading-5 text-[var(--rs-muted)]">
              The report is stored by Supabase. Google Gemini descriptions are not included. The
              link can be revoked while it is available; access to the bearer link also permits its
              holder to request revocation.
            </p>
            <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-[var(--rs-text)]">
              <input
                type="checkbox"
                checked={shareConsent}
                onChange={(event) => setShareConsent(event.target.checked)}
                className="mt-1 h-4 w-4 accent-[#ef5a3c]"
              />
              <span>
                I understand the report contents and consent to storing and sharing this analysis
                with anyone who receives its link.
              </span>
            </label>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {!shareToken ? (
                <button
                  type="button"
                  onClick={handleCreatePublicLink}
                  disabled={!shareConsent || shareBusy}
                  className="primary-button"
                >
                  {shareBusy ? "Creating link…" : "Create public link"}
                </button>
              ) : (
                <>
                  <button type="button" onClick={handleCopyPublicLink} className="primary-button">
                    <ClipboardCopy aria-hidden="true" size={14} />
                    Copy public link
                  </button>
                  <button
                    type="button"
                    onClick={handleRevokePublicLink}
                    disabled={shareBusy}
                    className="secondary-button !text-[var(--rs-danger-ink)]"
                  >
                    <Trash2 aria-hidden="true" size={14} />
                    {shareBusy ? "Revoking…" : "Revoke link"}
                  </button>
                </>
              )}
            </div>
            {shareNotice && (
              <p
                className="mt-3 text-sm leading-6 text-[var(--rs-text)]"
                role="status"
                aria-live="polite"
              >
                {shareNotice}
              </p>
            )}
          </section>
        )}

        {/* Headline Metrics + Visual Spend Meter + Torn-Edge Longhand Paper Audit Receipt */}
        <section
          className="mt-8 grid gap-7 lg:grid-cols-[1.15fr_0.85fr] lg:items-start"
          aria-label="Headline financial metrics"
        >
          <div className="space-y-4">
            {/* Visual Spend Reduction Meter */}
            <div className="rs-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                  Monthly spend reduction meter
                </p>
                <span className="rounded-sm bg-[var(--rs-accent)]/12 px-2 py-0.5 font-mono text-xs font-bold text-[var(--rs-accent)]">
                  -{formatPercentage(result.savingsPercentage)} estimated
                </span>
              </div>
              <div className="mt-4 space-y-2.5">
                <div>
                  <div className="mb-1 flex items-center justify-between font-mono text-xs">
                    <span className="text-[var(--rs-muted)]">Current baseline</span>
                    <span className="font-semibold text-[var(--rs-text)]">
                      {formatCurrency(result.currentMonthlyCost)}/mo
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-[var(--rs-paper)]">
                    <div className="h-full w-full rounded-sm bg-[var(--rs-muted)]/45" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between font-mono text-xs">
                    <span className="font-semibold text-[var(--rs-accent)]">Optimized plan</span>
                    <span className="font-semibold text-[var(--rs-accent)]">
                      {formatCurrency(result.optimizedMonthlyCost)}/mo
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-[var(--rs-paper)]">
                    <div
                      className="h-full rounded-sm bg-[var(--rs-accent)] transition-all duration-500"
                      style={{
                        width: `${
                          result.currentMonthlyCost > 0
                            ? Math.max(
                                4,
                                Math.min(
                                  100,
                                  (result.optimizedMonthlyCost / result.currentMonthlyCost) * 100,
                                ),
                              )
                            : 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-2">
              <MetricCard
                label="Current monthly cost"
                value={formatCurrency(result.currentMonthlyCost)}
              />
              <MetricCard
                label="Optimized monthly cost"
                value={formatCurrency(result.optimizedMonthlyCost)}
              />
              <MetricCard
                label="Estimated monthly savings"
                value={formatCurrency(result.monthlySavings)}
                accent
              />
              <MetricCard
                label="Annual savings projection"
                value={formatCurrency(result.annualSavings)}
                accent
                note="Projection, not a guarantee"
              />
            </div>
          </div>

          <aside className="rs-receipt" aria-label="Audit receipt summary">
            <MarginScrawl pct={result.savingsPercentage} />
            <div className="flex items-start justify-between gap-2 border-b border-dashed border-black/20 pb-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#1f2b5c]">
                  RIGHTSIZE AUDIT RECEIPT
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#5b5954]">
                  {result.workloadBreakdown.length} workload
                  {result.workloadBreakdown.length === 1 ? "" : "s"} · {result.catalogueVerifiedOn}
                </p>
              </div>
              <span className="rs-stamp shrink-0">Deterministic</span>
            </div>

            <dl className="mt-4 space-y-2.5 font-mono text-xs">
              <div className="flex items-baseline">
                <dt className="shrink-0 text-[#5b5954]">CURRENT MONTHLY</dt>
                <span className="rs-leader" aria-hidden="true" />
                <dd className="shrink-0 font-semibold text-[#1c1c1e]">
                  {formatCurrency(result.currentMonthlyCost)}
                </dd>
              </div>
              {result.strategyBreakdown
                .filter((item) => item.applied || item.monthlySavings !== 0)
                .map((item) => (
                  <div key={item.strategy} className="flex items-baseline">
                    <dt className="max-w-[60%] truncate text-[#5b5954]">
                      {strategyLabels[item.strategy].toUpperCase()}
                    </dt>
                    <span className="rs-leader" aria-hidden="true" />
                    <dd
                      className={`shrink-0 font-semibold ${
                        item.monthlySavings >= 0 ? "text-[#ef5a3c]" : "text-[#b45309]"
                      }`}
                    >
                      {item.monthlySavings >= 0 ? "-" : "+"}
                      {formatCurrency(Math.abs(item.monthlySavings))}
                    </dd>
                  </div>
                ))}
            </dl>

            <div className="mt-4 flex items-baseline justify-between border-t-2 border-[#1c1c1e] pt-3.5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#5b5954]">
                  EST. OPTIMIZED / MO
                </p>
                <p className="font-mono text-[11px] font-semibold text-[#0f766e]">
                  Saves {formatCurrency(result.annualSavings)}/yr
                </p>
              </div>
              <p className="rs-serif text-3xl font-normal text-[#2340b0]">
                {formatCurrency(result.optimizedMonthlyCost)}
              </p>
            </div>

            {/* Minimal Studio Receipt Barcode Footer */}
            <div className="mt-5 border-t border-dashed border-black/15 pt-3">
              <svg
                viewBox="0 0 260 20"
                className="h-4 w-full opacity-55"
                aria-hidden="true"
              >
                {[
                  2, 7, 11, 16, 19, 25, 30, 33, 39, 44, 49, 52, 58, 63, 68, 74, 78, 83, 88, 92, 99,
                  104, 108, 114, 120, 124, 130, 136, 140, 146, 152, 156, 162, 168, 174, 178, 184,
                  190, 196, 200, 206, 212, 216, 222, 228, 234, 240, 246, 252,
                ].map((x, idx) => (
                  <rect
                    key={x}
                    x={x}
                    y={0}
                    width={idx % 3 === 0 ? 2.6 : idx % 2 === 0 ? 1.5 : 1}
                    height={20}
                    fill="#1c1c1e"
                  />
                ))}
              </svg>
              <p className="mt-1 text-center font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#5b5954]">
                NO DOUBLE-COUNTING · SOURCE-BACKED RATES
              </p>
            </div>
          </aside>
        </section>

        {/* Consultation / Price-Drop Lead Capture Band (Dark Charcoal Studio Band) */}
        <section
          className="rs-dark-band mt-10 rounded-md p-6 sm:p-8"
          aria-labelledby="savings-message-heading"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#3ec0bb]">
            {savingsMessage.kind === "consultation"
              ? "High-impact savings opportunity"
              : savingsMessage.kind === "limited"
                ? "Stay ahead of price drops"
                : "Plan summary"}
          </p>
          <h2
            id="savings-message-heading"
            className="rs-serif mt-2 text-2xl font-normal text-[#f4f2ea] sm:text-3xl"
          >
            {savingsMessage.heading}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#f4f2ea]/80">
            {savingsMessage.description}
          </p>
          {savingsMessage.kind === "consultation" ? (
            <div className="mt-5">
              <dl className="grid gap-4 border-y border-white/15 py-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#f4f2ea]/65">
                    Technical optimization contribution
                  </dt>
                  <dd className="rs-serif mt-1 text-2xl text-[#3ec0bb]">
                    {formatCurrency(technicalSavings)} / month
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#f4f2ea]/65">
                    Standalone Meterline assumption
                  </dt>
                  <dd className="rs-serif mt-1 text-2xl text-[#3ec0bb]">
                    {formatCurrency(meterlineSavings)} / month
                  </dd>
                </div>
              </dl>
              <p className="mt-4 max-w-3xl text-sm leading-6 text-[#f4f2ea]/80">
                Request a follow-up about the estimated consultation opportunity. This is not a
                booking or confirmation, and the Meterline discount remains an unverified assignment
                assumption.
              </p>
              <LeadCaptureForm
                ctaType="meterline-consultation"
                workloadInput={state.stored.workloadInput}
              />
            </div>
          ) : savingsMessage.kind === "limited" ? (
            <div className="mt-4">
              <p className="max-w-3xl text-sm leading-6 text-[#f4f2ea]/80">
                Register for future price-drop updates. Rightsize will send a relevant read-only
                report link where delivery is available; this does not guarantee a discount or
                future price change.
              </p>
              <LeadCaptureForm ctaType="price-drop" workloadInput={state.stored.workloadInput} />
            </div>
          ) : (
            <p className="mt-3 text-xs leading-5 text-[#f4f2ea]/70">
              Estimated total savings include only the selected per-workload plans. Meterline is
              evaluated separately and is not stacked with technical optimizations.
            </p>
          )}
        </section>

        <div className="mt-12">
          <LazyResultsCharts result={result} />
        </div>

        <section className="mt-12" aria-labelledby="strategy-heading">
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

        <section className="mt-12" aria-labelledby="workloads-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="Workload-level results"
              heading="Detailed breakdown"
              id="workloads-heading"
              description="Expand a workload to see its selected plan, applied strategies, and eligible model alternatives."
            />
            <button
              type="button"
              onClick={toggleAllWorkloads}
              className="secondary-button shrink-0"
            >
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
                  onToggle={(open) =>
                    setExpanded((current) => ({
                      ...current,
                      [workload.workloadId]: open,
                    }))
                  }
                />
              );
            })}
          </div>
        </section>

        <section className="mt-12" aria-labelledby="methodology-heading">
          <SectionHeading
            eyebrow="Evidence and assumptions"
            heading="Methodology and limitations"
            id="methodology-heading"
            description={`Catalogue verification date: ${result.catalogueVerifiedOn}. Prices and capabilities may change after verification.`}
          />
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <DisclosureList title="Applied assumptions" items={result.assumptions} />
            <DisclosureList
              title="Limitations and warnings"
              items={[...result.limitations, ...result.warnings]}
            />
            <div className="rs-card p-5 sm:p-6 lg:col-span-2">
              <h3 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
                Pricing and model sources
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--rs-muted)]">
                Source URLs are taken from the pricing catalogue and eligible recommendations.
              </p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {sourceLinks.map((source) => (
                  <li key={source} className="min-w-0">
                    <a
                      href={source}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full items-center gap-2 break-all text-sm text-[var(--rs-ink-blue)] underline underline-offset-4 hover:text-[var(--rs-accent)]"
                    >
                      <span>{source}</span>
                      <ExternalLink aria-hidden="true" size={13} className="shrink-0" />
                    </a>
                  </li>
                ))}
                {sourceLinks.length === 0 && (
                  <li className="text-sm text-[var(--rs-muted)]">
                    No source URLs were included in this analysis.
                  </li>
                )}
              </ul>
            </div>
          </div>
          <p className="mt-4 text-xs leading-5 text-[var(--rs-muted)]">
            Estimates use workload averages and documented catalogue pricing. They are not
            guaranteed savings, provider quotes, or verified workload-specific model performance.
          </p>
        </section>
      </main>
    </PageFrame>
  );
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col rs-paper-grid">
      <Navbar />
      {children}
      <Footer />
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
    <article className="rs-card min-w-0 p-4 sm:p-5">
      <h2 className="text-[11px] font-bold uppercase leading-5 tracking-[0.12em] text-[var(--rs-muted)]">
        {label}
      </h2>
      <p
        className={`rs-serif mt-2.5 break-words text-2xl font-normal tracking-tight sm:text-3xl ${
          accent ? "text-[var(--rs-accent)]" : "text-[var(--rs-text)]"
        }`}
      >
        {value}
      </p>
      {note && <p className="mt-2 text-xs leading-4 text-[var(--rs-muted)]">{note}</p>}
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
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
        {eyebrow}
      </p>
      <h2 id={id} className="rs-serif mt-2 text-2xl font-normal text-[var(--rs-text)] sm:text-3xl">
        {heading}
      </h2>
      <p className="mt-2 text-sm leading-6 text-[var(--rs-muted)]">{description}</p>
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
  const Icon = strategyIcons[strategy.strategy];
  const barWidth =
    percentage === null ? 0 : Math.min(100, Math.max(0, Math.abs(percentage)));
  return (
    <article className="rs-card rs-card-lift p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] text-[var(--rs-accent)]">
            <Icon aria-hidden="true" size={16} />
          </span>
          <h3 className="rs-serif text-lg font-normal text-[var(--rs-text)]">
            {strategyLabels[strategy.strategy]}
          </h3>
        </div>
        <span
          className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
            strategy.applied
              ? "border-[var(--rs-second)]/50 bg-[var(--rs-second)]/15 text-[var(--rs-second-ink)]"
              : "border-[var(--rs-rule)] bg-[var(--rs-paper)] text-[var(--rs-muted)]"
          }`}
        >
          {strategy.applied ? "Selected" : "Not selected"}
        </span>
      </div>
      <p
        className={`rs-serif mt-3 text-2xl font-normal ${
          strategy.monthlySavings < 0 ? "text-[var(--rs-warn-ink)]" : "text-[var(--rs-accent)]"
        }`}
      >
        {formatCurrency(strategy.monthlySavings)}
        <span className="ml-2 font-sans text-xs font-normal text-[var(--rs-muted)]">
          / month contribution
        </span>
      </p>
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-sm bg-[var(--rs-paper)]">
        <div
          className={`h-full rounded-sm ${
            strategy.monthlySavings < 0 ? "bg-[#d97706]" : "bg-[var(--rs-second)]"
          }`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-[var(--rs-muted)]">
        {percentage === null
          ? "Contribution percentage unavailable when total savings are zero."
          : `${formatPercentage(percentage)} of total savings; signed contributions are not clamped.`}
      </p>
      <p className="mt-3.5 text-sm leading-6 text-[var(--rs-text)]/85">{strategy.explanation}</p>
      {relatedWarnings.map((warning) => (
        <p
          key={warning}
          className="mt-3 rounded-sm border border-[var(--rs-warn-ink)]/30 bg-[var(--rs-paper)] px-3 py-2 text-xs leading-5 text-[var(--rs-warn-ink)]"
        >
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
      className="rs-card overflow-hidden"
      open={expanded}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className="group cursor-pointer list-none p-5 transition-colors hover:bg-[var(--rs-soft)] sm:p-6 [&::-webkit-details-marker]:hidden">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,0.6fr))_auto] lg:items-center">
          <div className="min-w-0">
            <h3 className="rs-serif break-words text-xl font-normal text-[var(--rs-text)]">
              {workload.workloadName}
            </h3>
            <p className="mt-1 break-words font-mono text-xs leading-5 text-[var(--rs-muted)]">
              {input.currentProvider} · {currentModel?.officialName ?? input.currentModel} ·{" "}
              {taskLabels[input.taskType] ?? input.taskType}
            </p>
          </div>
          <SummaryMetric label="Current" value={formatCurrency(workload.currentMonthlyCost)} />
          <SummaryMetric
            label="Selected plan"
            value={formatCurrency(workload.optimizedMonthlyCost)}
          />
          <SummaryMetric
            label="Estimated savings"
            value={formatCurrency(workload.monthlySavings)}
            accent
          />
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--rs-muted)]">
            {expanded ? "Hide" : "Inspect"}
            <ChevronDown
              aria-hidden="true"
              size={16}
              className={`transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
            />
          </span>
        </div>
      </summary>
      <div className="border-t border-[var(--rs-rule)] px-5 py-5 sm:px-6 sm:py-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
              Selected overall plan
            </h4>
            <p className="mt-2 text-sm font-medium leading-6 text-[var(--rs-text)]">
              {planLabels[workload.selectedPlan]}
            </p>
            <p className="mt-2 text-xs leading-5 text-[var(--rs-muted)]">
              Task: {taskLabels[input.taskType] ?? input.taskType} · Required quality:{" "}
              {qualityLabels[input.qualityRequirement] ?? input.qualityRequirement} · Savings:{" "}
              {formatPercentage(workload.savingsPercentage)}
            </p>
            <h5 className="mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
              Selected model allocation
            </h5>
            <ul className="mt-2 space-y-2">
              {workload.selectedModels.map((model) => (
                <li
                  key={`${model.modelId}-${model.requestShare}`}
                  className="rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] p-3"
                >
                  <p className="break-words text-sm font-semibold text-[var(--rs-text)]">
                    {model.provider} · {model.modelName}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[var(--rs-muted)]">
                    Estimated request share: {formatPercentage(model.requestShare * 100)}
                  </p>
                </li>
              ))}
            </ul>
            <h5 className="mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
              Applied strategies
            </h5>
            <p className="mt-2 text-sm leading-6 text-[var(--rs-text)]">
              {appliedStrategies.length > 0
                ? appliedStrategies.map((strategy) => strategyLabels[strategy.strategy]).join(", ")
                : "No optimization strategy was selected for this workload."}
            </p>
            <ul className="mt-3 space-y-2">
              {workload.reasoning.map((reason, index) => (
                <li key={`${index}-${reason}`} className="text-xs leading-5 text-[var(--rs-muted)]">
                  • {reason}
                </li>
              ))}
              {workload.warnings.map((warning, index) => (
                <li
                  key={`${index}-${warning}`}
                  className="text-xs font-medium leading-5 text-[var(--rs-warn-ink)]"
                >
                  ! {warning}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h4 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
                  Eligible model alternatives
                </h4>
                <p className="mt-1 text-xs leading-5 text-[var(--rs-muted)]">
                  Best model alternative is distinct from the selected overall plan.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--rs-muted)]">Up to three</span>
            </div>
            {workload.recommendations.length === 0 ? (
              <p className="mt-4 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] p-4 text-sm leading-6 text-[var(--rs-muted)]">
                No eligible model alternatives were returned for this workload. See the limitation
                and warning notes above.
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
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
        {label}
      </p>
      <p
        className={`mt-1 break-words font-mono text-sm font-semibold ${
          accent ? "text-[var(--rs-accent)]" : "text-[var(--rs-text)]"
        }`}
      >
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
    <li
      className={`rounded-sm border p-4 ${
        best
          ? "border-[var(--rs-accent)]/60 bg-[var(--rs-accent)]/[0.04]"
          : "border-[var(--rs-rule)] bg-[var(--rs-paper)]/60"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h5 className="break-words text-sm font-semibold text-[var(--rs-text)]">
              {recommendation.provider} · {recommendation.modelName}
            </h5>
            {best && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[var(--rs-accent)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                <Check aria-hidden="true" size={11} />
                Best alternative
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--rs-muted)]">
            Task quality: {qualityLabels[recommendation.qualityTier] ?? recommendation.qualityTier}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-semibold text-[var(--rs-text)]">
            {formatCurrency(recommendation.estimatedMonthlyCost)} / mo
          </p>
          <p className="mt-1 font-mono text-xs font-semibold text-[var(--rs-second-ink)]">
            {formatCurrency(recommendation.monthlySavings)} est. savings (
            {formatPercentage(recommendation.savingsPercentage)})
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-[var(--rs-text)]/85">{recommendation.reasoning}</p>
      {recommendation.qualityTradeoff && (
        <p className="mt-2 text-xs leading-5 text-[var(--rs-muted)]">
          <span className="font-semibold text-[var(--rs-text)]">Trade-off: </span>
          {recommendation.qualityTradeoff}
        </p>
      )}
      {recommendation.limitations.length > 0 && (
        <ul className="mt-2 space-y-1">
          {recommendation.limitations.map((limitation) => (
            <li key={limitation} className="text-xs leading-5 text-[var(--rs-warn-ink)]">
              • {limitation}
            </li>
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
                className="inline-flex items-center gap-1 text-xs text-[var(--rs-ink-blue)] underline underline-offset-4 hover:text-[var(--rs-accent)]"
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
    <details className="rs-card p-5 sm:p-6" open>
      <summary className="rs-serif cursor-pointer text-xl font-normal text-[var(--rs-text)]">
        {title}{" "}
        <span className="ml-1 font-mono text-xs font-normal text-[var(--rs-muted)]">
          ({items.length})
        </span>
      </summary>
      {items.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {items.map((item, index) => (
            <li key={`${index}-${item}`} className="text-sm leading-6 text-[var(--rs-muted)]">
              • {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[var(--rs-muted)]">No additional items were reported.</p>
      )}
    </details>
  );
}
