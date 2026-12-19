"use client";

import type { CSSProperties } from "react";
import { MODELS } from "@/lib/catalog/models";
import { PROVIDERS, PROVIDER_IDS } from "@/lib/catalog/providers";
import {
  LIMITS,
  QUALITY_LABELS,
  QUALITY_REQUIREMENTS,
  TASK_LABELS,
  TASK_TYPES,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/workload/schema";

/** Editable fields of a line. modelId may be null while an AI draft is being reviewed. */
export type LineValues = Omit<WorkloadLine, "id" | "modelId"> & { modelId: string | null };

type Field = keyof LineValues;

interface Props {
  idPrefix: string;
  values: LineValues;
  onChange: (patch: Partial<LineValues>) => void;
  /** Fields the AI estimated rather than read from the description. */
  inferred?: ReadonlySet<string>;
  errors?: Partial<Record<Field, string>>;
}

const MODELS_BY_PROVIDER = PROVIDER_IDS.map((p) => ({
  provider: PROVIDERS[p],
  models: MODELS.filter((m) => m.provider === p),
}));

function Label({ htmlFor, text, inferred }: { htmlFor?: string; text: string; inferred?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="rs-label">
      <span>{text}</span>
      {inferred && (
        <span
          className="rounded-[2px] bg-[var(--rs-accent)]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--rs-accent)]"
          title="Estimated by the AI, not stated in your description"
        >
          AI guess
        </span>
      )}
    </label>
  );
}

export function LineFields({ idPrefix, values, onChange, inferred, errors = {} }: Props) {
  const id = (f: Field) => `${idPrefix}-${f}`;
  const isInferred = (f: Field) => inferred?.has(f) ?? false;
  const errorProps = (f: Field) =>
    errors[f] ? { "aria-invalid": true as const, "aria-describedby": `${id(f)}-error` } : {};
  const error = (f: Field) =>
    errors[f] ? (
      <p id={`${id(f)}-error`} className="mt-1 text-xs font-medium text-red-600">
        {errors[f]}
      </p>
    ) : null;

  const numberField = (
    f: "monthlyRequests" | "inputTokens" | "outputTokens",
    text: string,
    max: number,
    hint?: string,
  ) => (
    <div>
      <Label htmlFor={id(f)} text={text} inferred={isInferred(f)} />
      <input
        id={id(f)}
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        step={1}
        className="rs-input font-mono tabular-nums"
        value={values[f] || ""}
        onChange={(e) => onChange({ [f]: e.target.value === "" ? 0 : Number(e.target.value) })}
        {...errorProps(f)}
      />
      {hint && <p className="mt-1 text-xs text-[var(--rs-muted)]">{hint}</p>}
      {error(f)}
    </div>
  );

  const percentField = (f: "prefixPct" | "batchPct", text: string, hint: string) => (
    <div>
      <div className="rs-label">
        <label htmlFor={id(f)}>{text}</label>
        <span className="flex items-center gap-2 font-mono text-xs text-[var(--rs-text)]">
          {isInferred(f) && (
            <span className="rounded-[2px] bg-[var(--rs-accent)]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--rs-accent)]">
              AI guess
            </span>
          )}
          {values[f]}%
        </span>
      </div>
      <input
        id={id(f)}
        type="range"
        min={0}
        max={100}
        step={5}
        className="rs-range mt-1"
        style={{ "--rs-fill": `${values[f]}%` } as CSSProperties}
        value={values[f]}
        onChange={(e) => onChange({ [f]: Number(e.target.value) })}
      />
      <p className="mt-0.5 text-xs text-[var(--rs-muted)]">{hint}</p>
    </div>
  );

  const approxWords = values.inputTokens > 0 ? Math.round(values.inputTokens * 0.75).toLocaleString("en-US") : "0";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label htmlFor={id("name")} text="Workload name" inferred={isInferred("name")} />
        <input
          id={id("name")}
          className="rs-input"
          maxLength={80}
          value={values.name}
          onChange={(e) => onChange({ name: e.target.value })}
          {...errorProps("name")}
        />
        {error("name")}
      </div>

      <div>
        <Label htmlFor={id("modelId")} text="Current model" inferred={isInferred("modelId")} />
        <select
          id={id("modelId")}
          className="rs-input"
          value={values.modelId ?? ""}
          onChange={(e) => onChange({ modelId: e.target.value || null })}
          {...errorProps("modelId")}
        >
          <option value="">Choose a model…</option>
          {MODELS_BY_PROVIDER.map(({ provider, models }) => (
            <optgroup key={provider.id} label={provider.name}>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.size})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {error("modelId")}
      </div>

      <div>
        <Label htmlFor={id("taskType")} text="Task type" inferred={isInferred("taskType")} />
        <select
          id={id("taskType")}
          className="rs-input"
          value={values.taskType}
          onChange={(e) => onChange({ taskType: e.target.value as TaskType })}
        >
          {TASK_TYPES.map((t) => (
            <option key={t} value={t}>
              {TASK_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="rs-label" id={`${id("quality")}-label`}>
          <span>Quality bar</span>
          {isInferred("quality") && (
            <span className="rounded-[2px] bg-[var(--rs-accent)]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--rs-accent)]">
              AI guess
            </span>
          )}
        </div>
        <div className="rs-seg w-full justify-between" role="group" aria-labelledby={`${id("quality")}-label`}>
          {QUALITY_REQUIREMENTS.map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={values.quality === q}
              onClick={() => onChange({ quality: q as QualityRequirement })}
              className="flex-1 text-center"
            >
              {QUALITY_LABELS[q]}
            </button>
          ))}
        </div>
      </div>

      {numberField("monthlyRequests", "Requests per month", LIMITS.maxMonthlyRequests)}
      <div className="grid grid-cols-2 gap-3">
        {numberField("inputTokens", "Avg input tokens", LIMITS.maxInputTokens, `≈ ${approxWords} words (incl. system)`)}
        {numberField("outputTokens", "Avg output tokens", LIMITS.maxOutputTokens)}
      </div>

      {percentField("prefixPct", "Repeated prefix", "Share of input identical on every call (system prompt, shared context).")}
      {percentField("batchPct", "Can wait 24 hours", "Share of traffic eligible for overnight batch or off-peak pricing.")}
    </div>
  );
}
