"use client";

import { useState } from "react";
import modelsCatalogue from "@/data/models.json";
import { workloadIntakeSuggestionSchema } from "@/lib/workload-intake-schema";
import { createLineId } from "@/lib/workload-state";
import {
  providerSchema,
  qualityRequirementSchema,
  taskTypeSchema,
  workloadLineSchema,
} from "@/lib/schemas";
import type { WorkloadLine } from "@/types/workload";

type Draft = ReturnType<typeof workloadIntakeSuggestionSchema.parse>;
type WorkloadIntakeProps = {
  onAdd: (line: WorkloadLine) => void;
};

const taskOptions = [
  ["chat", "Chat"],
  ["classification-extraction", "Classification and extraction"],
  ["summarisation", "Summarisation"],
  ["code-generation", "Code generation"],
  ["rag-question-answering", "RAG and question answering"],
  ["agentic-multi-step", "Agentic and multi-step tasks"],
] as const;
type NumericDraftKey =
  | "monthlyRequests"
  | "averageInputTokens"
  | "averageOutputTokens"
  | "repeatedPromptPrefixPercentage"
  | "batchableRequestPercentage";

export function WorkloadIntake({ onAdd }: WorkloadIntakeProps) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSuggest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDraft(null);
    try {
      const response = await fetch("/api/workloads/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = typeof payload === "object" && payload !== null &&
          "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The workload description could not be interpreted.";
        throw new Error(message);
      }

      const suggestion = typeof payload === "object" && payload !== null &&
        "suggestion" in payload
        ? workloadIntakeSuggestionSchema.safeParse(payload.suggestion)
        : null;
      if (!suggestion?.success) {
        throw new Error("The server returned an invalid workload suggestion.");
      }
      setDraft(suggestion.data);
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : "Workload intake could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  function updateDraft<Key extends keyof Draft>(key: Key, value: Draft[Key]) {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  }

  function updateNumber(key: NumericDraftKey, raw: string) {
    const value = raw === "" ? null : Number(raw);
    setDraft((current) => current ? { ...current, [key]: value } : current);
  }

  function handleAdd() {
    if (!draft) return;
    const selectedModel = modelsCatalogue.models.find(
      (model) =>
        model.id === draft.currentModel &&
        model.provider === draft.currentProvider &&
        model.lifecycle === "production",
    );
    if (
      !draft.workloadName ||
      !draft.currentProvider ||
      !selectedModel ||
      draft.monthlyRequests === null ||
      draft.averageInputTokens === null ||
      draft.averageOutputTokens === null ||
      !draft.taskType ||
      !draft.qualityRequirement ||
      draft.repeatedPromptPrefixPercentage === null ||
      draft.batchableRequestPercentage === null
    ) {
      setError("Complete every required field, including values the description did not specify, before adding this workload.");
      return;
    }

    const candidate = workloadLineSchema.safeParse({
      id: createLineId(),
      workloadName: draft.workloadName,
      currentProvider: draft.currentProvider,
      currentModel: selectedModel.id,
      monthlyRequests: draft.monthlyRequests,
      averageInputTokens: draft.averageInputTokens,
      averageOutputTokens: draft.averageOutputTokens,
      taskType: draft.taskType,
      qualityRequirement: draft.qualityRequirement,
      repeatedPromptPrefixPercentage: draft.repeatedPromptPrefixPercentage,
      batchableRequestPercentage: draft.batchableRequestPercentage,
    });
    if (!candidate.success) {
      setError("One or more values are outside the workload form's supported range. Review the fields and try again.");
      return;
    }
    onAdd(candidate.data);
    setDescription("");
    setDraft(null);
    setOpen(false);
    setError(null);
  }

  const models = modelsCatalogue.models.filter(
    (model) =>
      model.provider === draft?.currentProvider &&
      model.lifecycle === "production",
  );
  const complete = draft !== null &&
    Boolean(draft.workloadName && draft.currentProvider && draft.currentModel &&
      draft.taskType && draft.qualityRequirement) &&
    draft.monthlyRequests !== null &&
    draft.averageInputTokens !== null &&
    draft.averageOutputTokens !== null &&
    draft.repeatedPromptPrefixPercentage !== null &&
    draft.batchableRequestPercentage !== null;

  return (
    <section className="mt-7 surface rounded-2xl p-5 sm:p-6" aria-labelledby="intake-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="intake-heading" className="font-semibold text-[#F8FAFC]">
            Describe a workload
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
            Gemini can draft fields from your description. You review and confirm every value before it enters the analysis.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls="workload-intake"
          className="secondary-button shrink-0"
        >
          {open ? "Close intake" : "Open AI intake"}
        </button>
      </div>

      {open && (
        <div id="workload-intake" className="mt-5 border-t border-[#263247] pt-5">
          <form onSubmit={handleSuggest} className="space-y-4">
            <label htmlFor="workload-description" className="block text-sm font-medium text-[#CBD5E1]">
              Describe the workload; include exact monthly request, token and percentage values where known.
            </label>
            <textarea
              id="workload-description"
              value={description}
              minLength={10}
              maxLength={2000}
              required
              onChange={(event) => setDescription(event.target.value)}
              className="form-control min-h-28 resize-y"
              placeholder="Example: We process 12,000 support messages per month using GPT-6 Luna. Average 700 input and 180 output tokens per request. Around 20% have a repeated prefix; 10% can run asynchronously in batch. Quality can be good-enough."
            />
            <p className="text-xs text-[#64748B]">
              The description is sent to Google Gemini for extraction. Avoid including names, credentials or sensitive customer data.
            </p>
            <button type="submit" disabled={busy || description.trim().length < 10} className="primary-button disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? "Extracting workload fields…" : "Draft fields with Gemini"}
            </button>
          </form>

          {error && (
            <p className="mt-4 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/[0.06] px-4 py-3 text-sm text-[#FCA5A5]" role="alert">
              {error}
            </p>
          )}

          {draft && (
            <div className="mt-6 border-t border-[#263247] pt-5">
              <h3 className="font-semibold text-[#F8FAFC]">Review and complete the draft</h3>
              <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
                Blank values were not stated or could not be verified. No costs are calculated by Gemini.
              </p>
              {draft.notes.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-[#FCD34D]" aria-label="Intake notes">
                  {draft.notes.map((note) => <li key={note}>• {note}</li>)}
                </ul>
              )}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <DraftTextField
                  label="Workload name"
                  value={draft.workloadName ?? ""}
                  onChange={(value) => updateDraft("workloadName", value || null)}
                />
                <label className="block text-sm font-medium text-[#CBD5E1]">
                  Provider
                  <select
                    value={draft.currentProvider ?? ""}
                    onChange={(event) => setDraft((current) => current ? {
                      ...current,
                      currentProvider: providerSchema.safeParse(event.target.value).success
                        ? providerSchema.parse(event.target.value)
                        : null,
                      currentModel: null,
                    } : current)}
                    className="form-control mt-2"
                  >
                    <option value="">Select a provider</option>
                    {modelsCatalogue.providers.map((provider) => (
                      <option key={provider} value={provider}>{provider}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-[#CBD5E1]">
                  Production model
                  <select
                    value={draft.currentModel ?? ""}
                    onChange={(event) => updateDraft("currentModel", event.target.value || null)}
                    className="form-control mt-2"
                    disabled={!draft.currentProvider}
                  >
                    <option value="">Select a production model</option>
                    {models.map((model) => (
                      <option key={model.id} value={model.id}>{model.officialName}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-[#CBD5E1]">
                  Task type
                  <select
                    value={draft.taskType ?? ""}
                    onChange={(event) => {
                      const parsed = taskTypeSchema.safeParse(event.target.value);
                      updateDraft("taskType", parsed.success ? parsed.data : null);
                    }}
                    className="form-control mt-2"
                  >
                    <option value="">Select a task type</option>
                    {taskOptions.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium text-[#CBD5E1]">
                  Quality requirement
                  <select
                    value={draft.qualityRequirement ?? ""}
                    onChange={(event) => {
                      const parsed = qualityRequirementSchema.safeParse(event.target.value);
                      updateDraft("qualityRequirement", parsed.success ? parsed.data : null);
                    }}
                    className="form-control mt-2"
                  >
                    <option value="">Select a quality requirement</option>
                    <option value="frontier">Must stay frontier</option>
                    <option value="good-enough">Good enough</option>
                    <option value="cheapest-that-works">Cheapest that works</option>
                  </select>
                </label>
                <DraftNumberField label="Monthly requests" value={draft.monthlyRequests} max={1_000_000_000} onChange={(value) => updateNumber("monthlyRequests", value)} />
                <DraftNumberField label="Average input tokens / request" value={draft.averageInputTokens} max={10_000_000} onChange={(value) => updateNumber("averageInputTokens", value)} />
                <DraftNumberField label="Average output tokens / request" value={draft.averageOutputTokens} max={10_000_000} onChange={(value) => updateNumber("averageOutputTokens", value)} />
                <DraftNumberField label="Repeated prompt prefix (%)" value={draft.repeatedPromptPrefixPercentage} max={100} onChange={(value) => updateNumber("repeatedPromptPrefixPercentage", value)} />
                <DraftNumberField label="Batchable requests (%)" value={draft.batchableRequestPercentage} max={100} onChange={(value) => updateNumber("batchableRequestPercentage", value)} />
              </div>
              <button
                type="button"
                onClick={handleAdd}
                disabled={!complete}
                className="primary-button mt-5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add reviewed workload
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function DraftTextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium text-[#CBD5E1]">
      {label}
      <input
        type="text"
        maxLength={120}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="form-control mt-2"
      />
    </label>
  );
}

function DraftNumberField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number | null;
  max: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium text-[#CBD5E1]">
      {label}
      <input
        type="number"
        min={0}
        max={max}
        step={1}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        className="form-control mt-2"
      />
    </label>
  );
}
