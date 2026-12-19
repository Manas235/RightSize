"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, Info, Plus, RotateCcw, Save, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import modelsCatalogue from "@/data/models.json";
import { AnimatedCurrency } from "@/components/AnimatedCurrency";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { WorkloadCard } from "@/components/WorkloadCard";
import { WorkloadIntake } from "@/components/WorkloadIntake";
import { saveStoredAnalysis } from "@/lib/results-state";
import { formatPercentage } from "@/lib/results-utils";
import {
  addWorkloadLine,
  calculateWorkloadTotals,
  clearStoredWorkloads,
  createExampleWorkloadLine,
  createLineId,
  duplicateWorkloadLine,
  loadStoredWorkloads,
  removeWorkloadLine,
  saveStoredWorkloads,
} from "@/lib/workload-state";
import {
  analyzeWorkload,
  CostEngineError,
} from "@/lib/engine";
import {
  validateWorkloadAgainstCatalogue,
  workloadInputSchema,
  workloadLineSchema,
} from "@/lib/schemas";
import type { WorkloadLine } from "@/types/workload";

export default function AnalyzePage() {
  const router = useRouter();
  const [lines, setLines] = useState<WorkloadLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      const stored = loadStoredWorkloads(window.localStorage);
      if (stored.status === "restored") {
        const validation = validateWorkloadAgainstCatalogue(
          { workloadLines: stored.lines },
          modelsCatalogue,
        );
        if (validation.success) {
          setLines(stored.lines);
          setStorageNotice("Restored your previously saved workload lines.");
        } else {
          clearStoredWorkloads(window.localStorage);
          setLines([]);
          setStorageNotice("Saved data was invalid or outdated and has been cleared.");
        }
      } else if (stored.status === "invalid") {
        clearStoredWorkloads(window.localStorage);
        setStorageNotice("Corrupted saved data was cleared.");
      }
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredWorkloads(window.localStorage, lines);
  }, [hydrated, lines]);

  const totals = useMemo(() => calculateWorkloadTotals(lines), [lines]);
  const workloadValidation = workloadInputSchema.safeParse({ workloadLines: lines });
  const catalogueValidation = validateWorkloadAgainstCatalogue(
    { workloadLines: lines },
    modelsCatalogue,
  );
  const canAnalyze = lines.length > 0 && workloadValidation.success && catalogueValidation.success;

  // Real-time deterministic preview for the sticky Studio Draft Receipt
  const livePreview = useMemo(() => {
    if (!canAnalyze || !catalogueValidation.success) return null;
    try {
      return analyzeWorkload(catalogueValidation.data);
    } catch {
      return null;
    }
  }, [canAnalyze, catalogueValidation]);

  function fieldErrors(line: WorkloadLine): Record<string, string> {
    const errors: Record<string, string> = {};
    const result = workloadLineValidation(line);
    if (!result.success) {
      for (const issue of result.error.issues) {
        if (typeof issue.path[0] === "string") {
          errors[issue.path[0]] = issue.message;
        }
      }
    }

    const model = modelsCatalogue.models.find((item) => item.id === line.currentModel);
    if (line.currentModel && !model) {
      errors.currentModel = "This model is not in the verified pricing catalogue.";
    } else if (model && model.provider !== line.currentProvider) {
      errors.currentModel = `This model belongs to ${model.provider}, not ${line.currentProvider}.`;
    }
    return errors;
  }

  function workloadLineValidation(line: WorkloadLine) {
    return workloadLineSchema.safeParse(line);
  }

  function updateLine(updated: WorkloadLine) {
    setLines((current) =>
      current.map((line) => (line.id === updated.id ? updated : line)),
    );
    setSubmittedNotice(null);
  }

  function clearAnalysisFeedback() {
    setSubmittedNotice(null);
  }

  function handleReset() {
    if (!window.confirm("Reset all workload lines and clear saved data?")) return;
    clearStoredWorkloads(window.localStorage);
    setLines([]);
    setStorageNotice("All workload lines and saved data were cleared.");
    setSubmittedNotice(null);
  }

  function handleLoadExample() {
    clearAnalysisFeedback();
    setLines((current) => [...current, createExampleWorkloadLine()]);
    setStorageNotice("A clearly labelled example workload was added.");
  }

  function handleLoadPreset(preset: "rag" | "batch") {
    clearAnalysisFeedback();
    const line: WorkloadLine =
      preset === "rag"
        ? {
            id: createLineId(),
            workloadName: "Example: flagship RAG assistant",
            currentProvider: "OpenAI",
            currentModel: "gpt-6.3-astra",
            monthlyRequests: 150000,
            averageInputTokens: 2400,
            averageOutputTokens: 450,
            taskType: "rag-question-answering",
            qualityRequirement: "good-enough",
            repeatedPromptPrefixPercentage: 65,
            batchableRequestPercentage: 15,
          }
        : {
            id: createLineId(),
            workloadName: "Example: nightly batch summariser",
            currentProvider: "OpenAI",
            currentModel: "gpt-6.2-sol",
            monthlyRequests: 80000,
            averageInputTokens: 3200,
            averageOutputTokens: 600,
            taskType: "summarisation",
            qualityRequirement: "cheapest-that-works",
            repeatedPromptPrefixPercentage: 40,
            batchableRequestPercentage: 85,
          };
    setLines((current) => [...current, line]);
    setStorageNotice(`Added preset "${line.workloadName}" — live savings preview updated.`);
  }

  function handleAnalyze() {
    const result = validateWorkloadAgainstCatalogue(
      { workloadLines: lines },
      modelsCatalogue,
    );
    if (!result.success) {
      setSubmittedNotice("Please correct the highlighted workload information.");
      return;
    }
    try {
      const analysis = analyzeWorkload(result.data);
      try {
        saveStoredAnalysis(window.localStorage, result.data, analysis);
      } catch (error) {
        const detail = error instanceof Error
          ? error.message
          : "Browser storage did not accept the saved analysis.";
        setSubmittedNotice(`Analysis was calculated but could not be saved for the results page: ${detail}`);
        return;
      }
      router.push("/results");
    } catch (error) {
      if (error instanceof CostEngineError) {
        setSubmittedNotice(`Analysis could not be completed: ${error.message}`);
        return;
      }
      throw error;
    }
  }

  return (
    <div className="flex min-h-screen flex-col rs-paper-grid">
      <Navbar />

      {/* Dark Charcoal Workbench Header */}
      <section className="rs-dark-band border-b border-white/10 py-8 sm:py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3ec0bb]">
              <Zap aria-hidden="true" size={13} />
              Live cost workbench · Deterministic engine
            </p>
            <h1 className="rs-serif mt-2 text-3xl font-normal tracking-tight text-[#f4f2ea] sm:text-5xl">
              Model your LLM stack
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-6 text-[#f4f2ea]/75">
              Drag sliders, load a preset, or paste plain English. Your live audit receipt updates
              in real time from verified provider list rates.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleLoadExample} className="secondary-button">
              <Info aria-hidden="true" size={14} />
              Load example
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={lines.length === 0}
              className="secondary-button"
            >
              <RotateCcw aria-hidden="true" size={14} />
              Reset
            </button>
          </div>
        </div>
      </section>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
      >
        {/* Quick-Start Scenario Cards */}
        <div className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => handleLoadPreset("rag")}
            className="rs-card rs-card-lift cursor-pointer p-4 text-left"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
              + Preset · High spend
            </p>
            <p className="rs-serif mt-1 text-lg text-[var(--rs-text)]">Flagship RAG Assistant</p>
            <p className="mt-1 font-mono text-xs text-[var(--rs-muted)]">
              GPT-6.3 Astra · 150k req/mo · 65% prefix
            </p>
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset("batch")}
            className="rs-card rs-card-lift cursor-pointer p-4 text-left"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-second-ink)]">
              + Preset · Async batch
            </p>
            <p className="rs-serif mt-1 text-lg text-[var(--rs-text)]">Nightly Batch Summariser</p>
            <p className="mt-1 font-mono text-xs text-[var(--rs-muted)]">
              GPT-6.2 Sol · 80k req/mo · 85% batchable
            </p>
          </button>
          <button
            type="button"
            onClick={handleLoadExample}
            className="rs-card rs-card-lift cursor-pointer p-4 text-left"
          >
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
              + Preset · Starter
            </p>
            <p className="rs-serif mt-1 text-lg text-[var(--rs-text)]">Customer Support Triage</p>
            <p className="mt-1 font-mono text-xs text-[var(--rs-muted)]">
              GPT-6 Luna · 10k req/mo · 30% prefix
            </p>
          </button>
        </div>

        {storageNotice && (
          <div
            className="mt-5 flex items-start gap-2.5 rounded-md border border-[var(--rs-rule)] bg-[var(--rs-card)] px-4 py-3 text-sm text-[var(--rs-muted)]"
            role="status"
          >
            <Save aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-[var(--rs-accent)]" />
            <span>{storageNotice}</span>
          </div>
        )}

        {/* Two-Column Split Workbench: Editor Left | Live Sticky Paper Receipt Right */}
        <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(290px,0.75fr)] lg:items-start">
          <div>
            <WorkloadIntake
              onAdd={(line) => {
                clearAnalysisFeedback();
                setLines((current) => [...current, line]);
              }}
            />

            <div className="mt-7 space-y-5">
              {lines.length === 0 ? (
                <div className="rounded-md border-2 border-dashed border-[var(--rs-rule)] bg-[var(--rs-card)]/75 px-6 py-14 text-center">
                  <BarChart3 aria-hidden="true" className="mx-auto text-[var(--rs-accent)]" size={28} />
                  <h2 className="rs-serif mt-4 text-2xl font-normal text-[var(--rs-text)]">
                    No workload lines yet
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[var(--rs-muted)]">
                    Click any preset card above, open Gemini AI intake, or add a blank workload line
                    to start modelling your spend.
                  </p>
                </div>
              ) : (
                lines.map((line, index) => (
                  <WorkloadCard
                    key={line.id}
                    line={line}
                    index={index}
                    errors={fieldErrors(line)}
                    onChange={updateLine}
                    onDuplicate={() => {
                      clearAnalysisFeedback();
                      setLines((current) => duplicateWorkloadLine(current, line.id));
                    }}
                    onRemove={() => {
                      clearAnalysisFeedback();
                      setLines((current) => removeWorkloadLine(current, line.id));
                    }}
                  />
                ))
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rs-rule)] pt-5">
              <button
                type="button"
                onClick={() => {
                  clearAnalysisFeedback();
                  setLines((current) => addWorkloadLine(current));
                }}
                className="secondary-button"
              >
                <Plus aria-hidden="true" size={16} />
                Add workload
              </button>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!canAnalyze}
                className="primary-button"
              >
                Analyze my LLM costs
                <ArrowRight aria-hidden="true" size={16} />
              </button>
            </div>

            {submittedNotice && (
              <div
                className="mt-5 rounded-md border border-[var(--rs-accent)]/40 bg-[var(--rs-card)] px-4 py-3 text-sm leading-6 text-[var(--rs-text)]"
                role="status"
              >
                {submittedNotice}
              </div>
            )}
          </div>

          {/* STICKY LIVE DRAFT RECEIPT & TOTALS SIDEBAR */}
          <aside className="space-y-4 lg:sticky lg:top-[88px]" aria-label="Live estimate preview">
            <div className="rs-receipt rs-receipt-enter">
              <div className="flex items-start justify-between gap-2 border-b border-dashed border-black/20 pb-3">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#1f2b5c]">
                    LIVE DRAFT ESTIMATE
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#5b5954]">
                    {totals.workloadCount} workload{totals.workloadCount === 1 ? "" : "s"} ·{" "}
                    {totals.requests.toLocaleString()} req/mo
                  </p>
                </div>
                <span className="rs-stamp inline-flex shrink-0 items-center gap-1.5">
                  <span className="rs-pulse-dot h-1.5 w-1.5 rounded-full bg-[#0f766e]" aria-hidden="true" />
                  Live
                </span>
              </div>

              {livePreview ? (
                <>
                  <dl className="mt-4 space-y-2.5 font-mono text-xs">
                    <div className="flex items-baseline">
                      <dt className="text-[#5b5954]">CURRENT / MO</dt>
                      <span className="rs-leader" aria-hidden="true" />
                      <dd className="font-semibold text-[#1c1c1e]">
                        <AnimatedCurrency value={livePreview.currentMonthlyCost} durationMs={420} />
                      </dd>
                    </div>
                    <div className="flex items-baseline">
                      <dt className="text-[#5b5954]">EST. SAVINGS</dt>
                      <span className="rs-leader" aria-hidden="true" />
                      <dd className="font-bold text-[#ef5a3c]">
                        -<AnimatedCurrency value={livePreview.monthlySavings} durationMs={420} /> (
                        {formatPercentage(livePreview.savingsPercentage)})
                      </dd>
                    </div>
                    <div className="flex items-baseline">
                      <dt className="text-[#5b5954]">ANNUAL IMPACT</dt>
                      <span className="rs-leader" aria-hidden="true" />
                      <dd className="font-semibold text-[#0f766e]">
                        <AnimatedCurrency value={livePreview.annualSavings} durationMs={460} />/yr
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex items-baseline justify-between border-t-2 border-[#1c1c1e] pt-3">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5b5954]">
                      OPTIMIZED / MO
                    </span>
                    <span className="rs-serif text-3xl text-[#2340b0]">
                      <AnimatedCurrency value={livePreview.optimizedMonthlyCost} durationMs={460} />
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAnalyze}
                    className="primary-button mt-5 w-full"
                  >
                    Open full audit report
                    <ArrowRight aria-hidden="true" size={15} />
                  </button>
                </>
              ) : (
                <div className="py-6 text-center">
                  <p className="rs-serif text-lg italic text-[#5b5954]">
                    Add or complete a workload to preview live savings here.
                  </p>
                </div>
              )}
            </div>

            <div className="rs-card p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                Monthly token volume
              </p>
              <dl className="mt-2.5 space-y-1.5 font-mono text-xs">
                <div className="flex justify-between">
                  <dt className="text-[var(--rs-muted)]">Input tokens</dt>
                  <dd className="font-semibold text-[var(--rs-text)]">
                    {totals.inputTokens.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--rs-muted)]">Output tokens</dt>
                  <dd className="font-semibold text-[var(--rs-text)]">
                    {totals.outputTokens.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
