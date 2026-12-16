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

  return (
    <article className="rounded-2xl border border-[#263247] bg-[#111827]/75 shadow-[0_18px_50px_rgba(0,0,0,0.16)]">
      <div className="flex items-center justify-between border-b border-[#263247] px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#6366F1]/12 text-xs font-semibold text-[#818CF8]">
            {index + 1}
          </span>
          <h2 className="font-semibold text-[#F8FAFC]">Workload {index + 1}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm text-[#94A3B8] transition-colors hover:bg-[#263247]/50 hover:text-[#F8FAFC]"
            aria-label={`Duplicate workload ${index + 1}`}
          >
            <Copy aria-hidden="true" size={15} />
            <span className="hidden sm:inline">Duplicate</span>
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm text-[#94A3B8] transition-colors hover:bg-[#EF4444]/10 hover:text-[#FCA5A5]"
            aria-label={`Remove workload ${index + 1}`}
          >
            <Trash2 aria-hidden="true" size={15} />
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
            onChange={(event) => updateField("workloadName", event.target.value)}
            className="form-control"
            placeholder="e.g. Ticket classification"
          />
        </Field>

        <Field id={fieldId("provider")} label="LLM provider" required error={errors.currentProvider}>
          <select
            id={fieldId("provider")}
            value={line.currentProvider}
            onChange={(event) =>
              updateProvider(event.target.value as WorkloadLine["currentProvider"])
            }
            className="form-control"
          >
            {modelsCatalogue.providers.map((provider) => (
              <option key={provider} value={provider}>{provider}</option>
            ))}
          </select>
        </Field>

        <Field id={fieldId("model")} label="LLM model" required error={errors.currentModel}>
          <select
            id={fieldId("model")}
            value={line.currentModel}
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
            <p className="mt-2 text-xs leading-5 text-[#94A3B8]">
              ${selectedModel.pricing.inputPerMillion}/M input · ${selectedModel.pricing.outputPerMillion}/M output
              <span className="ml-2 rounded border border-[#263247] px-1.5 py-0.5 uppercase">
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
            onChange={(event) => updateField("taskType", event.target.value as WorkloadLine["taskType"])}
            className="form-control"
          >
            {taskOptions.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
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
            onChange={(event) => updateField("monthlyRequests", Number(event.target.value))}
            className="form-control"
          />
        </Field>

        <Field id={fieldId("average-input")} label="Average input tokens / request" required helper="0–10,000,000 tokens." error={errors.averageInputTokens}>
          <input
            id={fieldId("average-input")}
            type="number"
            min={0}
            max={10_000_000}
            step={1}
            value={line.averageInputTokens}
            onChange={(event) => updateField("averageInputTokens", Number(event.target.value))}
            className="form-control"
          />
          {inputWarning && <p className="mt-2 text-xs text-[#F59E0B]">{inputWarning}</p>}
        </Field>

        <Field id={fieldId("average-output")} label="Average output tokens / request" required helper="0–10,000,000 tokens." error={errors.averageOutputTokens}>
          <input
            id={fieldId("average-output")}
            type="number"
            min={0}
            max={10_000_000}
            step={1}
            value={line.averageOutputTokens}
            onChange={(event) => updateField("averageOutputTokens", Number(event.target.value))}
            className="form-control"
          />
          {outputWarning && <p className="mt-2 text-xs text-[#F59E0B]">{outputWarning}</p>}
        </Field>

        <Field id={fieldId("quality")} label="Quality requirement" required error={errors.qualityRequirement}>
          <select
            id={fieldId("quality")}
            value={line.qualityRequirement}
            onChange={(event) => updateField("qualityRequirement", event.target.value as WorkloadLine["qualityRequirement"])}
            className="form-control"
          >
            <option value="frontier">Must stay frontier</option>
            <option value="good-enough">Good enough is fine</option>
            <option value="cheapest-that-works">Cheapest that works</option>
          </select>
        </Field>

        <Field id={fieldId("repeated-prefix")} label="Repeated prompt prefix" required helper="A workload estimate from 0–100%; not assumed to equal cache hit rate." error={errors.repeatedPromptPrefixPercentage}>
          <div className="relative">
            <input
              id={fieldId("repeated-prefix")}
              type="number"
              min={0}
              max={100}
              step={1}
              value={line.repeatedPromptPrefixPercentage}
              onChange={(event) => updateField("repeatedPromptPrefixPercentage", Number(event.target.value))}
              className="form-control pr-10"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#94A3B8]">%</span>
          </div>
        </Field>

        <Field id={fieldId("batchable-requests")} label="Batchable requests" required helper="Requests that may tolerate asynchronous batch processing, 0–100%." error={errors.batchableRequestPercentage}>
          <div className="relative">
            <input
              id={fieldId("batchable-requests")}
              type="number"
              min={0}
              max={100}
              step={1}
              value={line.batchableRequestPercentage}
              onChange={(event) => updateField("batchableRequestPercentage", Number(event.target.value))}
              className="form-control pr-10"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#94A3B8]">%</span>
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
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-[#CBD5E1]">
        {label}
        {required && <span className="ml-1 text-[#F59E0B]" aria-label="required">*</span>}
      </label>
      {children}
      {helper && <p className="mt-2 text-xs leading-5 text-[#94A3B8]">{helper}</p>}
      {error && <p className="mt-2 text-xs font-medium text-[#FCA5A5]" role="alert">{error}</p>}
    </div>
  );
}
