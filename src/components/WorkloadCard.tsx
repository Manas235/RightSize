"use client";

import { Copy, Trash2 } from "lucide-react";
import { useId } from "react";
import type { WorkloadLine } from "@/types/workload";
import { getModelsForProvider } from "@/lib/workload-state";
import modelsCatalogue from "@/data/models.json";

type WorkloadCardProps = {
  line: WorkloadLine;
  index: number;
  errors: Record<string, string>;
  onChange: (line: WorkloadLine) => void;
  onDuplicate: () => void;
  onRemove: () => void;
};

const taskOptions = [
  ["chat", "Chat"],
  ["classification-extraction", "Classification and extraction"],
  ["summarisation", "Summarisation"],
  ["code-generation", "Code generation"],
  ["rag-question-answering", "RAG and question answering"],
  ["agentic-multi-step", "Agentic and multi-step tasks"],
] as const;

export function WorkloadCard({
  line,
  index,
  errors,
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadCardProps) {
  const fieldIdPrefix = useId();
  const fieldId = (name: string) => `${fieldIdPrefix}-${name}`;
  const models = getModelsForProvider(line.currentProvider);
  const selectedModel = models.find((model) => model.id === line.currentModel);

  function updateField<Key extends keyof WorkloadLine>(
    key: Key,
    value: WorkloadLine[Key],
  ) {
    onChange({ ...line, [key]: value });
  }

  function updateProvider(provider: WorkloadLine["currentProvider"]) {
    const firstModel = getModelsForProvider(provider)[0];
    onChange({
      ...line,
      currentProvider: provider,
      currentModel: firstModel?.id ?? "",
    });
  }

  const inputWarning =
    selectedModel?.maximumInputTokens &&
    line.averageInputTokens > selectedModel.maximumInputTokens
      ? `This exceeds the model's verified maximum input of ${selectedModel.maximumInputTokens.toLocaleString()} tokens.`
      : null;
  const outputWarning =
    selectedModel?.maximumOutputTokens &&
    line.averageOutputTokens > selectedModel.maximumOutputTokens
      ? `This exceeds the model's verified maximum output of ${selectedModel.maximumOutputTokens.toLocaleString()} tokens.`
      : null;

  const estimatedBaselineMonthly =
    selectedModel &&
    Number.isFinite(line.monthlyRequests) &&
    Number.isFinite(line.averageInputTokens) &&
    Number.isFinite(line.averageOutputTokens)
      ? ((line.monthlyRequests * line.averageInputTokens) / 1_000_000) *
          selectedModel.pricing.inputPerMillion +
        ((line.monthlyRequests * line.averageOutputTokens) / 1_000_000) *
          selectedModel.pricing.outputPerMillion
      : null;

  return (
    <article className="rs-card rs-shadow overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rs-rule)] bg-[var(--rs-paper)]/65 px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--rs-accent)] font-mono text-xs font-bold text-white">
            0{index + 1}
          </span>
          <h2 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
            {line.workloadName.trim() || `Workload ${index + 1}`}
          </h2>
          {estimatedBaselineMonthly !== null && estimatedBaselineMonthly > 0 && (
            <span className="rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-card)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--rs-text)]">
              ~${estimatedBaselineMonthly.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mo baseline
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--rs-muted)] transition-colors hover:bg-[var(--rs-soft)] hover:text-[var(--rs-text)]"
            aria-label={`Duplicate workload ${index + 1}`}
          >
            <Copy aria-hidden="true" size={14} />
            <span className="hidden sm:inline">Duplicate</span>
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--rs-muted)] transition-colors hover:bg-[#dc2626]/10 hover:text-[var(--rs-danger-ink)]"
            aria-label={`Remove workload ${index + 1}`}
          >
            <Trash2 aria-hidden="true" size={14} />
            <span className="hidden sm:inline">Remove</span>
          </button>
        </div>
      </div>

      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-2">
        <Field id={fieldId("workload-name")} label="Workload name" required error={errors.workloadName}>
          <input
            id={fieldId("workload-name")}
            type="text"
            value={line.workloadName}
            maxLength={120}
            aria-invalid={Boolean(errors.workloadName)}
            onChange={(event) => updateField("workloadName", event.target.value)}
            className="form-control"
            placeholder="e.g. Ticket classification"
          />
        </Field>

        <Field id={fieldId("provider")} label="LLM provider" required error={errors.currentProvider}>
          <select
            id={fieldId("provider")}
            value={line.currentProvider}
            aria-invalid={Boolean(errors.currentProvider)}
            onChange={(event) =>
              updateProvider(event.target.value as WorkloadLine["currentProvider"])
            }
            className="form-control"
          >
            {modelsCatalogue.providers.map((provider) => (
              <option key={provider} value={provider}>
                {provider}
              </option>
            ))}
          </select>
        </Field>

        <Field id={fieldId("model")} label="LLM model" required error={errors.currentModel}>
          <select
            id={fieldId("model")}
            value={line.currentModel}
            aria-invalid={Boolean(errors.currentModel)}
            onChange={(event) => updateField("currentModel", event.target.value)}
            className="form-control"
          >
            <option value="">Select a model</option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.officialName} — {model.lifecycle}
              </option>
            ))}
          </select>
          {selectedModel && (
            <p className="mt-2 font-mono text-xs leading-5 text-[var(--rs-muted)]">
              ${selectedModel.pricing.inputPerMillion}/M in · ${selectedModel.pricing.outputPerMillion}/M out
              <span className="ml-2 rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] px-1.5 py-0.5 text-[10px] uppercase">
                {selectedModel.lifecycle}
              </span>
            </p>
          )}
        </Field>

        <Field
          id={fieldId("task-type")}
          label="Task type"
          required
          helper="Choose the primary workload behavior."
          error={errors.taskType}
        >
          <select
            id={fieldId("task-type")}
            value={line.taskType}
            aria-invalid={Boolean(errors.taskType)}
            onChange={(event) => updateField("taskType", event.target.value as WorkloadLine["taskType"])}
            className="form-control"
          >
            {taskOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field id={fieldId("monthly-requests")} label="Monthly requests" required error={errors.monthlyRequests}>
          <input
            id={fieldId("monthly-requests")}
            type="number"
            min={0}
            max={1_000_000_000}
            step={1}
            value={line.monthlyRequests}
            aria-invalid={Boolean(errors.monthlyRequests)}
            onChange={(event) => updateField("monthlyRequests", Number(event.target.value))}
            className="form-control"
          />
        </Field>

        <Field
          id={fieldId("average-input")}
          label="Average input tokens / request"
          required
          helper="0–10,000,000 tokens."
          error={errors.averageInputTokens}
        >
          <input
            id={fieldId("average-input")}
            type="number"
            min={0}
            max={10_000_000}
            step={1}
            value={line.averageInputTokens}
            aria-invalid={Boolean(errors.averageInputTokens)}
            onChange={(event) => updateField("averageInputTokens", Number(event.target.value))}
            className="form-control"
          />
          {inputWarning && <p className="mt-2 text-xs font-medium text-[var(--rs-warn-ink)]">{inputWarning}</p>}
        </Field>

        <Field
          id={fieldId("average-output")}
          label="Average output tokens / request"
          required
          helper="0–10,000,000 tokens."
          error={errors.averageOutputTokens}
        >
          <input
            id={fieldId("average-output")}
            type="number"
            min={0}
            max={10_000_000}
            step={1}
            value={line.averageOutputTokens}
            aria-invalid={Boolean(errors.averageOutputTokens)}
            onChange={(event) => updateField("averageOutputTokens", Number(event.target.value))}
            className="form-control"
          />
          {outputWarning && <p className="mt-2 text-xs font-medium text-[var(--rs-warn-ink)]">{outputWarning}</p>}
        </Field>

        <Field id={fieldId("quality")} label="Quality requirement" required error={errors.qualityRequirement}>
          <div className="rs-seg" role="group" aria-label="Quality requirement">
            {(
              [
                ["frontier", "Frontier"],
                ["good-enough", "Good enough"],
                ["cheapest-that-works", "Cheapest"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={line.qualityRequirement === value}
                onClick={() => updateField("qualityRequirement", value)}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            id={fieldId("quality")}
            value={line.qualityRequirement}
            aria-invalid={Boolean(errors.qualityRequirement)}
            onChange={(event) =>
              updateField("qualityRequirement", event.target.value as WorkloadLine["qualityRequirement"])
            }
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          >
            <option value="frontier">Must stay frontier</option>
            <option value="good-enough">Good enough is fine</option>
            <option value="cheapest-that-works">Cheapest that works</option>
          </select>
        </Field>

        <Field
          id={fieldId("repeated-prefix")}
          label="Repeated prompt prefix"
          required
          helper="A workload estimate from 0–100%; not assumed to equal cache hit rate."
          error={errors.repeatedPromptPrefixPercentage}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="Repeated prompt prefix percentage slider"
              value={Math.min(100, Math.max(0, line.repeatedPromptPrefixPercentage || 0))}
              style={{ "--rs-fill": `${Math.min(100, Math.max(0, line.repeatedPromptPrefixPercentage || 0))}%` } as React.CSSProperties}
              onChange={(event) =>
                updateField("repeatedPromptPrefixPercentage", Number(event.target.value))
              }
              className="rs-range flex-1"
            />
            <div className="relative w-24 shrink-0">
              <input
                id={fieldId("repeated-prefix")}
                type="number"
                min={0}
                max={100}
                step={1}
                value={line.repeatedPromptPrefixPercentage}
                aria-invalid={Boolean(errors.repeatedPromptPrefixPercentage)}
                onChange={(event) =>
                  updateField("repeatedPromptPrefixPercentage", Number(event.target.value))
                }
                className="form-control pr-8 text-right font-mono"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--rs-muted)]">
                %
              </span>
            </div>
          </div>
        </Field>

        <Field
          id={fieldId("batchable-requests")}
          label="Batchable requests"
          required
          helper="Requests that may tolerate asynchronous batch processing, 0–100%."
          error={errors.batchableRequestPercentage}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="Batchable requests percentage slider"
              value={Math.min(100, Math.max(0, line.batchableRequestPercentage || 0))}
              style={{ "--rs-fill": `${Math.min(100, Math.max(0, line.batchableRequestPercentage || 0))}%` } as React.CSSProperties}
              onChange={(event) =>
                updateField("batchableRequestPercentage", Number(event.target.value))
              }
              className="rs-range flex-1"
            />
            <div className="relative w-24 shrink-0">
              <input
                id={fieldId("batchable-requests")}
                type="number"
                min={0}
                max={100}
                step={1}
                value={line.batchableRequestPercentage}
                aria-invalid={Boolean(errors.batchableRequestPercentage)}
                onChange={(event) =>
                  updateField("batchableRequestPercentage", Number(event.target.value))
                }
                className="form-control pr-8 text-right font-mono"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--rs-muted)]">
                %
              </span>
            </div>
          </div>
        </Field>
      </div>
    </article>
  );
}

function Field({
  id,
  label,
  required,
  helper,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="rs-label">
        <span>
          {label}
          {required && (
            <span className="ml-1 text-[var(--rs-accent)]" aria-label="required">
              *
            </span>
          )}
        </span>
      </label>
      {children}
      {helper && <p className="mt-1.5 text-xs leading-5 text-[var(--rs-muted)]">{helper}</p>}
      {error && (
        <p className="mt-1.5 text-xs font-medium text-[var(--rs-danger-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
