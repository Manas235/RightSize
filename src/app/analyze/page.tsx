"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, Info, Plus, RotateCcw, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import modelsCatalogue from "@/data/models.json";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { WorkloadCard } from "@/components/WorkloadCard";
import { WorkloadIntake } from "@/components/WorkloadIntake";
import { saveStoredAnalysis } from "@/lib/results-state";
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
    setStorageNotice(`Added preset "${line.workloadName}" — adjust any value or run analysis.`);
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

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-[var(--rs-rule)] pb-7 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--rs-accent)]">
              LLM cost studio · Deterministic engine
            </p>
            <h1 className="rs-serif mt-2.5 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-5xl">
              Analyze workloads
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--rs-muted)]">
              Estimate monthly usage costs with the verified pricing catalogue. Results are
              deterministic and include explicit assumptions wherever workload details are unknown.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleLoadExample}
              className="secondary-button"
            >
              <Info aria-hidden="true" size={15} />
              Load example
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={lines.length === 0}
              className="secondary-button"
            >
              <RotateCcw aria-hidden="true" size={15} />
              Reset
            </button>
          </div>
        </div>

        {/* Quick-Start Scenario Chips */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
            Quick presets:
          </span>
          <button
            type="button"
            onClick={handleLoadExample}
            className="cursor-pointer rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-medium text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            + Support triage (10k/mo)
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset("rag")}
            className="cursor-pointer rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-medium text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            + Flagship RAG (150k/mo · high spend)
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset("batch")}
            className="cursor-pointer rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-3 py-1.5 text-xs font-medium text-[var(--rs-text)] transition hover:border-[var(--rs-accent)] hover:text-[var(--rs-accent)]"
          >
            + Nightly batch summariser (80k/mo)
          </button>
        </div>

        {storageNotice && (
          <div
            className="mt-6 flex items-start gap-2.5 rounded-md border border-[var(--rs-rule)] bg-[var(--rs-card)] px-4 py-3 text-sm text-[var(--rs-muted)]"
            role="status"
          >
            <Save aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-[var(--rs-accent)]" />
            <span>{storageNotice}</span>
          </div>
        )}

        <WorkloadIntake
          onAdd={(line) => {
            clearAnalysisFeedback();
            setLines((current) => [...current, line]);
          }}
        />

        <section className="mt-8 grid gap-4 sm:grid-cols-3" aria-label="Workload totals">
          <TotalCard label="Workloads" value={totals.workloadCount.toLocaleString()} />
          <TotalCard label="Monthly requests" value={totals.requests.toLocaleString()} />
          <TotalCard
            label="Monthly input / output tokens"
            value={`${totals.inputTokens.toLocaleString()} / ${totals.outputTokens.toLocaleString()}`}
          />
        </section>

        <div className="mt-8 space-y-5">
          {lines.length === 0 ? (
            <div className="rounded-md border-2 border-dashed border-[var(--rs-rule)] bg-[var(--rs-card)]/70 px-6 py-14 text-center">
              <BarChart3 aria-hidden="true" className="mx-auto text-[var(--rs-accent)]" size={28} />
              <h2 className="rs-serif mt-4 text-2xl font-normal text-[var(--rs-text)]">
                No workload lines yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-[var(--rs-muted)]">
                Describe a workload with Gemini above, add a manual workload line, or load the
                clearly labelled example to begin.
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

        <div className="mt-7 flex flex-col gap-3 border-t border-[var(--rs-rule)] pt-6 sm:flex-row sm:items-center sm:justify-between">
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
      </main>

      <Footer />
    </div>
  );
}

function TotalCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rs-card px-5 py-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
        {label}
      </p>
      <p className="rs-serif mt-1.5 text-2xl font-normal text-[var(--rs-text)]">{value}</p>
    </div>
  );
}
