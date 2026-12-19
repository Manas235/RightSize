"use client";

import {
  Archive,
  ArrowDownRight,
  ArrowLeft,
  Boxes,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardCopy,
  ExternalLink,
  Gauge,
  Layers,
  Printer,
  RefreshCw,
  RotateCcw,
  Route,
  Share2,
  Sparkles,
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
import { AnimatedCurrency } from "@/components/AnimatedCurrency";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { Reveal } from "@/components/Reveal";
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

type HorizonMode = "monthly" | "annual" | "three-year";
type StrategyFilter = "all" | "selected" | "unselected";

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
  const [horizon, setHorizon] = useState<HorizonMode>("annual");
  const [strategyFilter, setStrategyFilter] = useState<StrategyFilter>("all");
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
        // Auto-expand the first workload so the user immediately sees model comparison bars
        const initialExpanded: Record<string, boolean> = {};
        if (result.workloadBreakdown[0]) {
          initialExpanded[result.workloadBreakdown[0].workloadId] = true;
        }
        setExpanded(initialExpanded);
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

  const horizonMultiplier = horizon === "monthly" ? 1 : horizon === "annual" ? 12 : 36;
  const horizonSuffix = horizon === "monthly" ? "/mo" : horizon === "annual" ? "/yr" : " / 3 yrs";
  const horizonLabel =
    horizon === "monthly"
      ? "Monthly savings"
      : horizon === "annual"
        ? "Projected annual savings"
        : "3-year cumulative savings";

  const heroSavings = result.monthlySavings * horizonMultiplier;
  const heroCurrent = result.currentMonthlyCost * horizonMultiplier;
  const heroOptimized = result.optimizedMonthlyCost * horizonMultiplier;

  const sortedStrategies = [...result.strategyBreakdown].sort(
    (a, b) => b.monthlySavings - a.monthlySavings,
  );
  const topStrategyId = sortedStrategies[0]?.applied ? sortedStrategies[0].strategy : null;
  const filteredStrategies = sortedStrategies.filter((item) => {
    if (strategyFilter === "selected") return item.applied;
    if (strategyFilter === "unselected") return !item.applied;
    return true;
  });

  const activeLevers = result.strategyBreakdown.filter(
    (item) => item.applied || item.monthlySavings !== 0,
  );

  return (
    <PageFrame>
      {/* EXECUTIVE DARK CHARCOAL STUDIO MASTHEAD */}
      <section className="rs-dark-band relative overflow-hidden border-b border-white/10">
        {/* Subtle Editorial Ambient Spotlight */}
        <div
          className="rs-glow-live pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#ef5a3c]/18 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="rs-glow-live pointer-events-none absolute -bottom-24 right-12 h-80 w-80 rounded-full bg-[#3ec0bb]/14 blur-3xl"
          style={{ animationDelay: "2s" }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
          {/* Top Breadcrumb + Action Toolbar */}
          <div className="flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#3ec0bb]/35 bg-[#3ec0bb]/10 px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#3ec0bb]">
                <span className="rs-pulse-dot h-1.5 w-1.5 rounded-full bg-[#3ec0bb]" aria-hidden="true" />
                Deterministic audit
              </span>
              <span className="font-mono text-xs text-[#f4f2ea]/60">
                Catalogue verified {result.catalogueVerifiedOn} · {result.workloadBreakdown.length}{" "}
                workload{result.workloadBreakdown.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="print-hide flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleEditWorkloads}
                className="secondary-button !min-h-[36px] !px-3.5 !text-[11px]"
              >
                <ArrowLeft aria-hidden="true" size={13} />
                Edit workloads
              </button>
              <button
                type="button"
                onClick={handleRecalculate}
                disabled={busy}
                className="secondary-button !min-h-[36px] !px-3.5 !text-[11px]"
              >
                <RefreshCw aria-hidden="true" size={13} />
                {busy ? "Recalculating…" : "Recalculate"}
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="secondary-button !min-h-[36px] !px-3.5 !text-[11px]"
              >
                <ClipboardCopy aria-hidden="true" size={13} />
                Copy summary
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="secondary-button !min-h-[36px] !px-3.5 !text-[11px]"
              >
                <Printer aria-hidden="true" size={13} />
                Print / PDF
              </button>
              <button
                type="button"
                onClick={() => setShareOpen((current) => !current)}
                aria-expanded={shareOpen}
                aria-controls="public-report-sharing"
                className="primary-button !min-h-[36px] !px-4 !text-[11px]"
              >
                <Share2 aria-hidden="true" size={13} />
                Share report
              </button>
              <button
                type="button"
                onClick={handleNewAnalysis}
                className="secondary-button !min-h-[36px] !px-3.5 !text-[11px]"
              >
                <RotateCcw aria-hidden="true" size={13} />
                New
              </button>
            </div>
          </div>

          {/* Main Asymmetric Masthead Grid: Hero Savings + Gauge Left | Floating Paper Audit Receipt Right */}
          <div className="mt-8 grid gap-10 lg:grid-cols-[1.18fr_0.82fr] lg:items-center">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#ef5a3c]">
                  {horizonLabel}
                </p>
                {/* Interactive Horizon Switcher */}
                <div
                  className="print-hide inline-flex rounded-sm border border-white/15 bg-white/[0.04] p-0.5 font-mono text-[11px]"
                  role="group"
                  aria-label="Projection horizon"
                >
                  {(
                    [
                      ["monthly", "Monthly"],
                      ["annual", "Annual"],
                      ["three-year", "3-Year"],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setHorizon(value)}
                      aria-pressed={horizon === value}
                      className={`cursor-pointer rounded-sm px-2.5 py-1 transition ${
                        horizon === value
                          ? "bg-[#ef5a3c] font-bold text-white"
                          : "text-[#f4f2ea]/70 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rs-anim-up mt-4 flex flex-wrap items-center gap-6">
                <div>
                  <h1 className="rs-serif text-[clamp(44px,5.8vw,68px)] font-normal leading-[0.98] tracking-[-0.02em] text-[#f4f2ea]">
                    <AnimatedCurrency value={heroSavings} durationMs={520} />
                    <span className="ml-2 font-mono text-base font-normal text-[#f4f2ea]/55">
                      {horizonSuffix}
                    </span>
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-[#f4f2ea]/75">
                    From{" "}
                    <span className="font-mono font-semibold text-[#f4f2ea]">
                      <AnimatedCurrency value={heroCurrent} durationMs={460} />
                    </span>{" "}
                    down to{" "}
                    <span className="font-mono font-semibold text-[#3ec0bb]">
                      <AnimatedCurrency value={heroOptimized} durationMs={460} />
                    </span>{" "}
                    using verified provider rates with zero discount double-counting.
                  </p>
                </div>

                {/* Circular SVG Savings Gauge */}
                <SavingsRingGauge percentage={result.savingsPercentage} />
              </div>

              {/* Executive Hairline Metric Strip */}
              <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/10 pt-6 sm:grid-cols-4">
                <DarkKpi
                  label="Current / mo"
                  value={formatCurrency(result.currentMonthlyCost)}
                />
                <DarkKpi
                  label="Optimized / mo"
                  value={formatCurrency(result.optimizedMonthlyCost)}
                  tone="teal"
                />
                <DarkKpi
                  label="Monthly savings"
                  value={formatCurrency(result.monthlySavings)}
                  tone="coral"
                />
                <DarkKpi
                  label="Annual projection"
                  value={formatCurrency(result.annualSavings)}
                  tone="coral"
                />
              </div>

              {/* Visual Spend Reduction Waterfall Strip */}
              <div className="mt-6 rounded-md border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#f4f2ea]/65">
                  <span>Spend reduction bar</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#3ec0bb]">
                    <ArrowDownRight aria-hidden="true" size={14} />
                    -{formatPercentage(result.savingsPercentage)} cost reduction
                  </span>
                </div>
                <div className="mt-3 h-3 w-full overflow-hidden rounded-sm bg-white/10">
                  <div className="rs-bar-anim flex h-full w-full">
                    <div
                      className="h-full bg-[#3ec0bb] transition-all duration-500"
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
                      title={`Optimized spend: ${formatCurrency(result.optimizedMonthlyCost)}/mo`}
                    />
                    <div
                      className="h-full bg-[#ef5a3c]/85 transition-all duration-500"
                      style={{
                        width: `${
                          result.currentMonthlyCost > 0
                            ? Math.max(
                                0,
                                Math.min(
                                  100,
                                  (result.monthlySavings / result.currentMonthlyCost) * 100,
                                ),
                              )
                            : 0
                        }%`,
                      }}
                      title={`Estimated savings: ${formatCurrency(result.monthlySavings)}/mo`}
                    />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#f4f2ea]/70">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#3ec0bb]" aria-hidden="true" />
                    Retained: {formatCurrency(result.optimizedMonthlyCost)}/mo
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#ef5a3c]" aria-hidden="true" />
                    Reclaimed: {formatCurrency(result.monthlySavings)}/mo
                  </span>
                </div>
              </div>
            </div>

            {/* Floating Crisp Paper Audit Receipt inside Dark Charcoal Studio */}
            <aside
              className="rs-receipt rs-receipt-enter !shadow-[0_26px_65px_-16px_rgba(0,0,0,0.65)]"
              aria-label="Audit receipt summary"
            >
              <MarginScrawl pct={result.savingsPercentage} />
              <div className="flex items-start justify-between gap-2 border-b border-dashed border-black/20 pb-3">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#1f2b5c]">
                    RIGHTSIZE AUDIT RECEIPT
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#5b5954]">
                    {result.workloadBreakdown.length} workload
                    {result.workloadBreakdown.length === 1 ? "" : "s"} ·{" "}
                    {result.catalogueVerifiedOn}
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
                {activeLevers.map((item) => (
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
                <svg viewBox="0 0 260 20" className="h-4 w-full opacity-55" aria-hidden="true">
                  {[
                    2, 7, 11, 16, 19, 25, 30, 33, 39, 44, 49, 52, 58, 63, 68, 74, 78, 83, 88, 92,
                    99, 104, 108, 114, 120, 124, 130, 136, 140, 146, 152, 156, 162, 168, 174, 178,
                    184, 190, 196, 200, 206, 212, 216, 222, 228, 234, 240, 246, 252,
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
          </div>
        </div>
      </section>

      {/* STICKY SECTION JUMP PILL BAR */}
      <nav
        aria-label="Report sections"
        className="print-hide sticky top-[68px] z-30 border-b border-[var(--rs-rule)] bg-[var(--rs-paper)]/95 backdrop-blur-md"
      >
        <div className="rs-no-scrollbar mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8">
          <a
            href="#strategy-heading"
            className="shrink-0 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-semibold text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            Strategies ({result.strategyBreakdown.length})
          </a>
          <a
            href="#visual-analysis-heading"
            className="shrink-0 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-semibold text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            Spend charts
          </a>
          <a
            href="#workloads-heading"
            className="shrink-0 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-semibold text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            Workloads ({result.workloadBreakdown.length})
          </a>
          <a
            href="#savings-message-heading"
            className="shrink-0 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-semibold text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            Email & consultation
          </a>
          <a
            href="#methodology-heading"
            className="shrink-0 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-semibold text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            Assumptions & sources
          </a>
        </div>
      </nav>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        {notice && (
          <p
            className="mb-6 rounded-md border border-[var(--rs-accent)]/40 bg-[var(--rs-card)] px-4 py-3 text-sm leading-6 text-[var(--rs-text)]"
            role="status"
            aria-live="polite"
          >
            {notice}
          </p>
        )}

        {shareOpen && (
          <section
            id="public-report-sharing"
            className="rs-card rs-shadow mb-8 border-[var(--rs-accent)]/45 p-5 sm:p-6"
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

        {/* STRATEGY BENTO GRID WITH INTERACTIVE FILTER PILLS */}
        <section className="scroll-mt-32" aria-labelledby="strategy-heading">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="Optimization levers"
              heading="Where the savings come from"
              id="strategy-heading"
              description="Signed contributions are incremental within each selected workload plan. Replacement, routing, and the Meterline assumption are never stacked."
            />
            <div
              className="print-hide inline-flex shrink-0 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] p-0.5 text-xs"
              role="group"
              aria-label="Filter optimization strategies"
            >
              {(
                [
                  ["all", "All"],
                  ["selected", "Selected"],
                  ["unselected", "Not selected"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStrategyFilter(value)}
                  aria-pressed={strategyFilter === value}
                  className={`cursor-pointer rounded-sm px-3 py-1.5 font-medium transition ${
                    strategyFilter === value
                      ? "bg-[var(--rs-text)] text-[var(--rs-white)]"
                      : "text-[var(--rs-muted)] hover:text-[var(--rs-text)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredStrategies.map((strategy, index) => (
              <Reveal
                key={strategy.strategy}
                delayMs={index * 70}
                className={
                  strategyFilter === "all" && strategy.strategy === topStrategyId
                    ? "md:col-span-2 xl:col-span-2"
                    : ""
                }
              >
                <StrategyCard
                  strategy={strategy}
                  totalSavings={result.monthlySavings}
                  warnings={result.warnings}
                  featured={strategyFilter === "all" && strategy.strategy === topStrategyId}
                />
              </Reveal>
            ))}
            {filteredStrategies.length === 0 && (
              <div className="rs-card col-span-full p-6 text-center text-sm text-[var(--rs-muted)]">
                No strategies match this filter.
              </div>
            )}
          </div>
        </section>

        {/* RECHARTS VISUALIZATIONS */}
        <div className="mt-14 scroll-mt-32">
          <LazyResultsCharts result={result} />
        </div>

        {/* WORKLOAD DEEP-DIVE WITH VISUAL MODEL COMPARISON BARS */}
        <section className="mt-14 scroll-mt-32" aria-labelledby="workloads-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              eyebrow="Workload-level audit"
              heading="Per-workload plans & model comparisons"
              id="workloads-heading"
              description="Inspect each workload's selected model split, applied optimizations, and top eligible alternatives ranked by verified cost."
            />
            <button
              type="button"
              onClick={toggleAllWorkloads}
              className="secondary-button print-hide shrink-0"
            >
              <Layers aria-hidden="true" size={14} />
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          </div>
          <div className="mt-6 space-y-4">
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

        {/* CONSULTATION / PRICE-DROP LEAD CAPTURE BAND */}
        <section
          className="rs-dark-band mt-14 scroll-mt-32 rounded-md p-6 sm:p-8"
          aria-labelledby="savings-message-heading"
        >
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#3ec0bb]">
            <Sparkles aria-hidden="true" size={13} />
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

        {/* METHODOLOGY, ASSUMPTIONS & SOURCES DOSSIER */}
        <section className="mt-14 scroll-mt-32" aria-labelledby="methodology-heading">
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
                Verified pricing & model sources
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--rs-muted)]">
                Source URLs come directly from the maintained pricing catalogue and eligible model
                recommendations.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2.5">
                {sourceLinks.map((source) => (
                  <li key={source} className="min-w-0">
                    <a
                      href={source}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full items-center gap-2 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] px-3 py-1.5 text-xs font-medium text-[var(--rs-ink-blue)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
                    >
                      <span className="truncate">{source.replace(/^https?:\/\//, "")}</span>
                      <ExternalLink aria-hidden="true" size={12} className="shrink-0" />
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

function SavingsRingGauge({ percentage }: { percentage: number }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;
  const [dashOffset, setDashOffset] = useState(circumference);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDashOffset(targetOffset));
    return () => cancelAnimationFrame(id);
  }, [targetOffset]);

  return (
    <div
      className="relative flex h-24 w-24 shrink-0 items-center justify-center"
      aria-label={`${formatPercentage(clamped)} estimated cost reduction`}
    >
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle
          cx={44}
          cy={44}
          r={radius}
          fill="none"
          stroke="rgba(244,242,234,0.14)"
          strokeWidth={7}
        />
        <circle
          cx={44}
          cy={44}
          r={radius}
          fill="none"
          stroke="#ef5a3c"
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-base font-bold leading-none text-[#f4f2ea]">
          -{Math.round(clamped)}%
        </span>
        <span className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-[#f4f2ea]/60">
          saved
        </span>
      </div>
    </div>
  );
}

function DarkKpi({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "coral" | "teal";
}) {
  const valueClass =
    tone === "coral"
      ? "text-[#ef5a3c]"
      : tone === "teal"
        ? "text-[#3ec0bb]"
        : "text-[#f4f2ea]";
  return (
    <div className="min-w-0">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#f4f2ea]/55">
        {label}
      </p>
      <p className={`rs-serif mt-1.5 break-words text-xl sm:text-2xl ${valueClass}`}>{value}</p>
    </div>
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
      <h2 id={id} className="rs-serif mt-2 text-2xl font-normal text-[var(--rs-text)] sm:text-4xl">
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
  featured = false,
}: {
  strategy: CostBreakdown;
  totalSavings: number;
  warnings: string[];
  featured?: boolean;
}) {
  const percentage = getContributionPercentage(strategy.monthlySavings, totalSavings);
  const relatedWarnings = getRelatedWarnings(strategy.strategy, warnings);
  const Icon = strategyIcons[strategy.strategy];
  const barWidth = percentage === null ? 0 : Math.min(100, Math.max(0, Math.abs(percentage)));
  return (
    <article
      className={`rs-card rs-card-lift flex h-full flex-col justify-between p-5 sm:p-6 ${
        featured ? "border-[var(--rs-accent)]/60 bg-[var(--rs-card)]" : ""
      }`}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border ${
                featured
                  ? "border-[var(--rs-accent)] bg-[var(--rs-accent)] text-white"
                  : "border-[var(--rs-rule)] bg-[var(--rs-paper)] text-[var(--rs-accent)]"
              }`}
            >
              <Icon aria-hidden="true" size={17} />
            </span>
            <div>
              {featured && (
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
                  Primary savings driver
                </p>
              )}
              <h3 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
                {strategyLabels[strategy.strategy]}
              </h3>
            </div>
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

        <div className="mt-4 flex flex-wrap items-baseline gap-3">
          <p
            className={`rs-serif font-normal ${featured ? "text-3xl sm:text-4xl" : "text-2xl"} ${
              strategy.monthlySavings < 0
                ? "text-[var(--rs-warn-ink)]"
                : "text-[var(--rs-accent)]"
            }`}
          >
            {formatCurrency(strategy.monthlySavings)}
          </p>
          <span className="font-mono text-xs text-[var(--rs-muted)]">/ month contribution</span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-[var(--rs-paper)]">
          <div
            className={`rs-bar-anim h-full rounded-sm transition-all duration-500 ${
              strategy.monthlySavings < 0
                ? "bg-[#d97706]"
                : featured
                  ? "bg-[var(--rs-accent)]"
                  : "bg-[var(--rs-second)]"
            }`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <p className="mt-2 font-mono text-[11px] text-[var(--rs-muted)]">
          {percentage === null
            ? "Contribution percentage unavailable when total savings are zero."
            : `${formatPercentage(percentage)} of total savings`}
        </p>
        <p className="mt-3.5 text-sm leading-6 text-[var(--rs-text)]/85">{strategy.explanation}</p>
      </div>

      {relatedWarnings.length > 0 && (
        <div className="mt-4 space-y-2">
          {relatedWarnings.map((warning) => (
            <p
              key={warning}
              className="rounded-sm border border-[var(--rs-warn-ink)]/30 bg-[var(--rs-paper)] px-3 py-2 text-xs leading-5 text-[var(--rs-warn-ink)]"
            >
              {warning}
            </p>
          ))}
        </div>
      )}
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
  const totalTokens = input.averageInputTokens + input.averageOutputTokens;
  const inputSharePct = totalTokens > 0 ? Math.round((input.averageInputTokens / totalTokens) * 100) : 50;

  return (
    <details
      className="rs-card rs-shadow overflow-hidden"
      open={expanded}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className="group cursor-pointer list-none p-5 transition-colors hover:bg-[var(--rs-soft)] sm:p-6 [&::-webkit-details-marker]:hidden">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.58fr))_auto] lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="rs-serif break-words text-xl font-normal text-[var(--rs-text)]">
                {workload.workloadName}
              </h3>
              <span className="rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--rs-muted)]">
                {qualityLabels[input.qualityRequirement] ?? input.qualityRequirement}
              </span>
            </div>
            <p className="mt-1 break-words font-mono text-xs leading-5 text-[var(--rs-muted)]">
              {input.currentProvider} · {currentModel?.officialName ?? input.currentModel} ·{" "}
              {input.monthlyRequests.toLocaleString()} req/mo
            </p>
          </div>
          <SummaryMetric label="Current" value={formatCurrency(workload.currentMonthlyCost)} />
          <SummaryMetric
            label="Selected plan"
            value={formatCurrency(workload.optimizedMonthlyCost)}
          />
          <SummaryMetric
            label={`Saves (${formatPercentage(workload.savingsPercentage)})`}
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
      <div className="border-t border-[var(--rs-rule)] bg-[var(--rs-paper)]/45 px-5 py-6 sm:px-6">
        <div className="grid gap-7 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
          <div className="space-y-5">
            <div className="rs-card p-4">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
                Selected overall plan
              </h4>
              <p className="mt-1.5 text-sm font-semibold leading-6 text-[var(--rs-text)]">
                {planLabels[workload.selectedPlan]}
              </p>
              <p className="mt-1.5 text-xs leading-5 text-[var(--rs-muted)]">
                Task: {taskLabels[input.taskType] ?? input.taskType} · Quality:{" "}
                {qualityLabels[input.qualityRequirement] ?? input.qualityRequirement}
              </p>
              {/* Token I/O Ratio Strip */}
              <div className="mt-4 border-t border-[var(--rs-rule)] pt-3">
                <div className="flex justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--rs-muted)]">
                  <span>Input tokens ({inputSharePct}%)</span>
                  <span>Output tokens ({100 - inputSharePct}%)</span>
                </div>
                <div className="mt-1.5 flex h-2 overflow-hidden rounded-sm bg-[var(--rs-paper)]">
                  <div className="bg-[var(--rs-text)]/70" style={{ width: `${inputSharePct}%` }} />
                  <div
                    className="bg-[var(--rs-second)]"
                    style={{ width: `${100 - inputSharePct}%` }}
                  />
                </div>
              </div>
            </div>

            <div>
              <h5 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                Selected model allocation
              </h5>
              <ul className="mt-2 space-y-2">
                {workload.selectedModels.map((model) => (
                  <li
                    key={`${model.modelId}-${model.requestShare}`}
                    className="rs-card flex items-center justify-between gap-3 p-3"
                  >
                    <p className="break-words text-sm font-semibold text-[var(--rs-text)]">
                      {model.provider} · {model.modelName}
                    </p>
                    <span className="shrink-0 rounded-sm bg-[var(--rs-second)]/15 px-2 py-0.5 font-mono text-xs font-bold text-[var(--rs-second-ink)]">
                      {formatPercentage(model.requestShare * 100)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h5 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                Applied strategies & notes
              </h5>
              <p className="mt-1.5 text-sm font-medium leading-6 text-[var(--rs-text)]">
                {appliedStrategies.length > 0
                  ? appliedStrategies.map((strategy) => strategyLabels[strategy.strategy]).join(" + ")
                  : "No optimization strategy was selected for this workload."}
              </p>
              <ul className="mt-2.5 space-y-1.5">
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
          </div>

          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h4 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
                  Ranked model alternatives
                </h4>
                <p className="mt-0.5 text-xs leading-5 text-[var(--rs-muted)]">
                  Compared directly against your current {formatCurrency(workload.currentMonthlyCost)}/mo baseline.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--rs-muted)]">
                Top {workload.recommendations.length} eligible
              </span>
            </div>
            {workload.recommendations.length === 0 ? (
              <p className="rs-card mt-4 p-4 text-sm leading-6 text-[var(--rs-muted)]">
                No eligible model alternatives were returned for this workload. See the limitation
                and warning notes on the left.
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {workload.recommendations.map((recommendation, index) => (
                  <RecommendationCard
                    key={recommendation.modelId}
                    recommendation={recommendation}
                    rank={index + 1}
                    baselineCost={workload.currentMonthlyCost}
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
  rank,
  baselineCost,
}: {
  recommendation: Recommendation;
  rank: number;
  baselineCost: number;
}) {
  const best = rank === 1;
  const costRatioPct =
    baselineCost > 0
      ? Math.max(4, Math.min(100, (recommendation.estimatedMonthlyCost / baselineCost) * 100))
      : 100;

  return (
    <li
      className={`rs-card p-4 transition ${
        best ? "border-[var(--rs-accent)]/65 shadow-sm" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-sm font-mono text-[10px] font-bold ${
                best
                  ? "bg-[var(--rs-accent)] text-white"
                  : "bg-[var(--rs-paper)] text-[var(--rs-muted)]"
              }`}
            >
              #{rank}
            </span>
            <h5 className="break-words text-sm font-semibold text-[var(--rs-text)]">
              {recommendation.provider} · {recommendation.modelName}
            </h5>
            {best && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-[var(--rs-accent)]/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--rs-accent)]">
                <Check aria-hidden="true" size={11} />
                Best alternative
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--rs-muted)]">
            Quality tier: {qualityLabels[recommendation.qualityTier] ?? recommendation.qualityTier}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-bold text-[var(--rs-text)]">
            {formatCurrency(recommendation.estimatedMonthlyCost)} / mo
          </p>
          <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--rs-second-ink)]">
            -{formatCurrency(recommendation.monthlySavings)} (
            {formatPercentage(recommendation.savingsPercentage)})
          </p>
        </div>
      </div>

      {/* Visual Cost vs Baseline Bar */}
      <div className="mt-3">
        <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[var(--rs-paper)]">
          <div
            className={`rs-bar-anim h-full rounded-sm ${best ? "bg-[var(--rs-accent)]" : "bg-[var(--rs-second)]"}`}
            style={{ width: `${costRatioPct}%` }}
          />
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
