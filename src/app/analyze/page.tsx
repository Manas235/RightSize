"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Info, Plus, RotateCcw, Save } from "lucide-react";
import Link from "next/link";
import modelsCatalogue from "@/data/models.json";
import { Brand } from "@/components/Brand";
import { WorkloadCard } from "@/components/WorkloadCard";
import {
  addWorkloadLine,
  calculateWorkloadTotals,
  clearStoredWorkloads,
  createExampleWorkloadLine,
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
      const appliedStrategies = analysis.strategyBreakdown.filter((strategy) => strategy.applied);
      const strategySummary = appliedStrategies.length > 0
        ? appliedStrategies.map((strategy) => strategy.explanation).join(" ")
        : "No lower-cost strategy was applicable.";
      setSubmittedNotice(
        `Analysis complete. Estimated monthly cost: ${formatCurrency(analysis.currentMonthlyCost)} before optimization and ${formatCurrency(analysis.optimizedMonthlyCost)} after; estimated savings: ${formatCurrency(analysis.monthlySavings)} monthly (${formatCurrency(analysis.annualSavings)} annual). ${strategySummary} ${analysis.warnings.length > 0 ? `${analysis.warnings.length} pricing or optimization limitation${analysis.warnings.length === 1 ? "" : "s"} noted.` : "No pricing limitations were noted."}`,
      );
    } catch (error) {
      if (error instanceof CostEngineError) {
        setSubmittedNotice(`Analysis could not be completed: ${error.message}`);
        return;
      }
      throw error;
    }
  }

  return (
    <div className="min-h-screen bg-[#080D19]">
      <header className="border-b border-[#263247]/80 bg-[#080D19]/95">
        <div className="mx-auto flex h-[72px] max-w-[1180px] items-center justify-between px-5 sm:px-8">
          <Brand compact />
          <Link
            href="/"
            className="text-sm font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
          >
            Back to landing page
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-5 py-10 sm:px-8 sm:py-14">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#818CF8]">
              LLM cost analysis
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
              Analyze workloads
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#94A3B8]">
              Estimate monthly usage costs with the verified pricing catalogue. Results are deterministic and include explicit assumptions where workload details are unknown.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLoadExample}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#263247] px-4 text-sm font-semibold text-[#CBD5E1] transition-colors hover:border-[#94A3B8]/60 hover:text-[#F8FAFC]"
            >
              <Info aria-hidden="true" size={16} />
              Load example
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={lines.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#263247] px-4 text-sm font-semibold text-[#94A3B8] transition-colors hover:border-[#EF4444]/50 hover:text-[#FCA5A5] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw aria-hidden="true" size={16} />
              Reset
            </button>
          </div>
        </div>

        {storageNotice && (
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-[#263247] bg-[#111827]/60 px-4 py-3 text-sm text-[#94A3B8]" role="status">
            <Save aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-[#818CF8]" />
            {storageNotice}
          </div>
        )}

        <section className="mt-8 grid gap-3 sm:grid-cols-3" aria-label="Workload totals">
          <TotalCard label="Workloads" value={totals.workloadCount.toLocaleString()} />
          <TotalCard label="Monthly requests" value={totals.requests.toLocaleString()} />
          <TotalCard label="Monthly input / output tokens" value={`${totals.inputTokens.toLocaleString()} / ${totals.outputTokens.toLocaleString()}`} />
        </section>

        <div className="mt-8 space-y-5">
          {lines.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#263247] bg-[#111827]/35 px-6 py-14 text-center">
              <BarChart3 aria-hidden="true" className="mx-auto text-[#818CF8]" size={28} />
              <h2 className="mt-4 font-semibold text-[#F8FAFC]">No workload lines yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[#94A3B8]">
                Add a workload line or load the clearly labelled example to begin.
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

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => {
              clearAnalysisFeedback();
              setLines((current) => addWorkloadLine(current));
            }}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#6366F1]/60 bg-[#6366F1]/10 px-4 text-sm font-semibold text-[#E0E7FF] transition-colors hover:bg-[#6366F1]/20"
          >
            <Plus aria-hidden="true" size={17} />
            Add workload
          </button>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!canAnalyze}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-5 text-sm font-semibold text-white shadow-[0_14px_36px_rgba(99,102,241,0.22)] transition-colors hover:bg-[#818CF8] disabled:cursor-not-allowed disabled:bg-[#263247] disabled:text-[#94A3B8] disabled:shadow-none"
          >
            Analyze my LLM costs
          </button>
        </div>

        {submittedNotice && (
          <div className="mt-5 rounded-lg border border-[#10B981]/25 bg-[#10B981]/5 px-4 py-3 text-sm leading-6 text-[#CBD5E1]" role="status">
            {submittedNotice}
          </div>
        )}
      </main>
    </div>
  );
}

function TotalCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface rounded-xl px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#94A3B8]">{label}</p>
      <p className="mt-2 text-xl font-semibold text-[#F8FAFC]">{value}</p>
    </div>
  );
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}
