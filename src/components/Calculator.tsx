"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeWorkload } from "@/lib/engine/optimize";
import type { DraftLine } from "@/lib/intake/schema";
import { LIMITS, newLine, workloadLineSchema, workloadSchema, type Workload, type WorkloadLine } from "@/lib/workload/schema";
import { IntakePanel } from "./IntakePanel";
import { LineFields, type LineValues } from "./LineFields";
import { Results } from "./Results";

const STORAGE_KEY = "rightsize:workload:v1";

/** The brief's own example: a support bot plus a nightly tagging job, both on a frontier model. */
const DEFAULT_WORKLOAD: Workload = {
  sameProviderOnly: false,
  lines: [
    newLine("line-1", {
      name: "Support bot",
      modelId: "gpt-6.3-astra",
      monthlyRequests: 40_000,
      taskType: "chat",
      inputTokens: 6_000,
      outputTokens: 400,
      prefixPct: 70,
      batchPct: 0,
      quality: "good-enough",
    }),
    newLine("line-2", {
      name: "Nightly ticket tagging",
      modelId: "gpt-6.3-astra",
      monthlyRequests: 200_000,
      taskType: "classification",
      inputTokens: 900,
      outputTokens: 20,
      prefixPct: 60,
      batchPct: 100,
      quality: "cheapest",
    }),
  ],
};

const PRESETS: Record<string, { label: string; workload: Workload }> = {
  support: { label: "Support bot + 200k tagger", workload: DEFAULT_WORKLOAD },
  rag: {
    label: "Enterprise RAG copilot",
    workload: {
      sameProviderOnly: false,
      lines: [
        newLine("rag-1", {
          name: "Docs RAG assistant",
          modelId: "claude-fable-5-2",
          monthlyRequests: 75_000,
          taskType: "rag",
          inputTokens: 8_500,
          outputTokens: 500,
          prefixPct: 55,
          batchPct: 0,
          quality: "good-enough",
        }),
        newLine("rag-2", {
          name: "Nightly knowledge digest",
          modelId: "claude-opus-5-5",
          monthlyRequests: 25_000,
          taskType: "summarisation",
          inputTokens: 4_500,
          outputTokens: 450,
          prefixPct: 20,
          batchPct: 100,
          quality: "good-enough",
        }),
      ],
    },
  },
  efficient: {
    label: "Already-efficient stack (<$50)",
    workload: {
      sameProviderOnly: false,
      lines: [
        newLine("lean-1", {
          name: "Webhook intent classifier",
          modelId: "gpt-6-luna",
          monthlyRequests: 80_000,
          taskType: "classification",
          inputTokens: 600,
          outputTokens: 20,
          prefixPct: 60,
          batchPct: 80,
          quality: "cheapest",
        }),
      ],
    },
  },
};

type FieldErrors = Partial<Record<keyof LineValues, string>>;

function lineErrors(line: WorkloadLine): FieldErrors {
  const parsed = workloadLineSchema.safeParse(line);
  if (parsed.success) return {};
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof LineValues;
    if (errors[field]) continue;
    errors[field] =
      field === "modelId"
        ? "Pick the model this workload runs on."
        : field === "name"
          ? "Give it a short name."
          : field === "monthlyRequests"
            ? `Enter a whole number from 1 to ${LIMITS.maxMonthlyRequests.toLocaleString("en-US")}.`
            : field === "inputTokens"
              ? `Enter a whole number from 1 to ${LIMITS.maxInputTokens.toLocaleString("en-US")}.`
              : field === "outputTokens"
                ? `Enter a whole number from 1 to ${LIMITS.maxOutputTokens.toLocaleString("en-US")}.`
                : "Check this value.";
  }
  return errors;
}

let counter = 0;
const nextId = () => `line-${Date.now().toString(36)}-${(counter++).toString(36)}`;

function loadSaved(): Workload | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = workloadSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function Calculator() {
  const [workload, setWorkload] = useState<Workload>(DEFAULT_WORKLOAD);
  const [submitted, setSubmitted] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = loadSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from an external store after mount
    if (saved) setWorkload(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workload));
    } catch {
      // Private mode or full storage: the calculator still works, it just won't remember.
    }
  }, [workload, loaded]);

  const errors = useMemo(() => workload.lines.map(lineErrors), [workload.lines]);
  const valid = errors.every((e) => Object.keys(e).length === 0);

  const analysis = useMemo(() => {
    if (!submitted || !valid) return null;
    try {
      return { ok: true as const, result: analyzeWorkload(workload) };
    } catch (error) {
      console.error(error);
      return { ok: false as const };
    }
  }, [submitted, valid, workload]);

  function updateLine(index: number, patch: Partial<LineValues>) {
    setWorkload((w) => ({
      ...w,
      lines: w.lines.map((line, i) => (i === index ? ({ ...line, ...patch } as WorkloadLine) : line)),
    }));
  }

  function addLine() {
    setWorkload((w) => ({ ...w, lines: [...w.lines, newLine(nextId(), { name: `Workload ${w.lines.length + 1}` })] }));
  }

  function removeLine(index: number) {
    setWorkload((w) => ({ ...w, lines: w.lines.filter((_, i) => i !== index) }));
  }

  function acceptDraft(lines: DraftLine[]) {
    setWorkload((w) => ({
      ...w,
      lines: lines.slice(0, LIMITS.maxLines).map((draft) => {
        const { inferred: _inferred, ...rest } = draft;
        void _inferred;
        return { ...rest, id: nextId(), modelId: draft.modelId ?? "" } as WorkloadLine;
      }),
    }));
    setSubmitted(true);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function applyPreset(key: string) {
    const preset = PRESETS[key];
    if (!preset) return;
    setWorkload(preset.workload);
    setSubmitted(true);
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function calculate(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (valid) requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const showErrors = submitted;

  return (
    <div className="space-y-10">
      <IntakePanel onAccept={acceptDraft} />

      <form
        onSubmit={calculate}
        noValidate
        aria-labelledby="calc-heading"
        className="rs-card p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--rs-rule)] pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
              02 · Workload Sheet
            </p>
            <h2 id="calc-heading" className="rs-serif mt-1 text-2xl sm:text-3xl text-[var(--rs-text)]">
              Or dial in the numbers yourself.
            </h2>
            <p className="mt-1 text-sm text-[var(--rs-muted)]">
              One card per workload. Your inputs stay in this browser until you create a link.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(PRESETS).map(([key, item]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className="cursor-pointer rounded-full border-[1.5px] border-[var(--rs-rule)] px-3.5 py-1.5 text-xs font-medium text-[var(--rs-text)] transition hover:border-[var(--rs-line)] hover:bg-[var(--rs-soft)]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {workload.lines.map((line, i) => (
            <fieldset key={line.id} className="rs-paper rounded-[4px] border-[1.5px] border-[var(--rs-rule)] p-4 sm:p-5">
              <legend className="flex items-center gap-3 px-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--rs-text)]">
                <span>0{i + 1} · Workload</span>
                {workload.lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(i)}
                    className="cursor-pointer border-b border-[var(--rs-accent)] text-[11px] font-semibold normal-case tracking-normal text-[var(--rs-accent)]"
                    aria-label={`Remove ${line.name || `workload ${i + 1}`}`}
                  >
                    Remove
                  </button>
                )}
              </legend>
              <LineFields
                idPrefix={line.id}
                values={line}
                onChange={(patch) => updateLine(i, patch)}
                errors={showErrors ? errors[i] : {}}
              />
            </fieldset>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-5 border-t border-[var(--rs-rule)] pt-5">
          <button
            type="button"
            onClick={addLine}
            disabled={workload.lines.length >= LIMITS.maxLines}
            className="rs-btn rs-btn-ghost"
          >
            + Add workload
          </button>

          <label className="relative flex cursor-pointer items-center gap-3 text-sm text-[var(--rs-text)]">
            <input
              type="checkbox"
              className="sr-only"
              checked={workload.sameProviderOnly}
              onChange={(e) => setWorkload((w) => ({ ...w, sameProviderOnly: e.target.checked }))}
            />
            <span className="rs-switch" aria-hidden="true" />
            <span>
              Same provider only
              <small className="block text-xs text-[var(--rs-muted)]">No new vendor account or SDK key</small>
            </span>
          </label>

          <button type="submit" className="rs-btn ml-auto">
            Update audit receipt
          </button>
        </div>

        {showErrors && !valid && (
          <p role="alert" className="mt-4 text-sm font-medium text-red-600">
            Some fields need fixing before we can calculate. They&apos;re marked above.
          </p>
        )}
      </form>

      <div ref={resultsRef} className="scroll-mt-24">
        {analysis?.ok && <Results key={JSON.stringify(workload)} workload={workload} result={analysis.result} />}
        {analysis && !analysis.ok && (
          <p role="alert" className="rounded-[4px] border-[1.5px] border-red-500 bg-red-50 p-4 text-sm text-red-900">
            Something went wrong in the calculation. Please change a value and try again.
          </p>
        )}
      </div>
    </div>
  );
}
