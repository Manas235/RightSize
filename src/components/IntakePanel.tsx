"use client";

import { useState } from "react";
import { MAX_DESCRIPTION_CHARS, type DraftLine, type IntakeDraft } from "@/lib/intake/schema";
import { LineFields } from "./LineFields";

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "review"; draft: IntakeDraft; cached: boolean }
  | { kind: "failed"; message: string };

/** Map server error codes to what the user should do next. The manual form always works. */
function failureMessage(code: string | undefined, fallback: string) {
  switch (code) {
    case "rate_limited":
      return "You've used the AI box a lot in a short time. Wait a minute, or fill in the form below.";
    case "ai_budget":
      return "The AI box has hit today's spending cap. The form below works the same, it just needs the numbers typed in.";
    case "ai_disabled":
      return "The AI box is switched off right now. Fill in the form below instead.";
    default:
      return `${fallback} Fill in the form below instead; it gives the same results.`;
  }
}

export function IntakePanel({ onAccept }: { onAccept: (lines: DraftLine[]) => void }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus({ kind: "loading" });
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text }),
        signal: AbortSignal.timeout(25_000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.lines) {
        setStatus({
          kind: "failed",
          message: failureMessage(body?.error?.code, body?.error?.message ?? "The AI box didn't work this time."),
        });
        return;
      }
      setStatus({ kind: "review", draft: { lines: body.lines, notes: body.notes ?? [] }, cached: Boolean(body.cached) });
    } catch {
      setStatus({ kind: "failed", message: failureMessage(undefined, "The AI box timed out.") });
    }
  }

  function updateDraftLine(index: number, patch: Partial<DraftLine>) {
    if (status.kind !== "review") return;
    const lines = status.draft.lines.map((line, i) =>
      i === index ? { ...line, ...patch, inferred: line.inferred.filter((f) => !(f in patch)) } : line,
    );
    setStatus({ ...status, draft: { ...status.draft, lines } });
  }

  const missingModel = status.kind === "review" && status.draft.lines.some((l) => !l.modelId);

  return (
    <section
      aria-labelledby="intake-heading"
      className="rs-paper rounded-[4px] border-[1.5px] border-[var(--rs-rule)] p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)]">
            01 · Plain-English Intake
          </p>
          <h2 id="intake-heading" className="rs-serif mt-1 text-2xl sm:text-3xl text-[var(--rs-text)]">
            Keys in, structured workloads out.
          </h2>
        </div>
        <button
          type="button"
          className="cursor-pointer border-b-[1.5px] border-[var(--rs-accent)] pb-0.5 text-xs font-semibold text-[var(--rs-text)] transition hover:text-[var(--rs-accent)]"
          onClick={() => setText(EXAMPLE)}
        >
          Use the example →
        </button>
      </div>

      <p className="mt-2 max-w-2xl text-sm text-[var(--rs-muted)]">
        No token counts needed. One schema-validated LLM call drafts your workload rows below, badges every guess, and lets you edit before any cost is calculated.
      </p>

      <form onSubmit={submit} className="mt-5">
        <label htmlFor="intake-text" className="rs-label">
          <span>Describe your LLM workloads</span>
          <span className="font-mono tabular-nums tracking-normal">
            {text.length}/{MAX_DESCRIPTION_CHARS}
          </span>
        </label>
        <textarea
          id="intake-text"
          rows={3}
          maxLength={MAX_DESCRIPTION_CHARS}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          className="rs-input resize-none"
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={text.trim().length < 15 || status.kind === "loading"} className="rs-btn">
            {status.kind === "loading" ? "Reading…" : "Fill the form for me"}
          </button>
          <span className="text-xs text-[var(--rs-muted)]">
            Only this step uses an LLM. All pricing math below is 100% deterministic TypeScript.
          </span>
        </div>
      </form>

      <div aria-live="polite" className="mt-4">
        {status.kind === "failed" && (
          <p
            role="alert"
            className="rounded-[4px] border-[1.5px] border-[var(--rs-accent)] bg-[var(--rs-white)] p-3.5 text-sm text-[var(--rs-text)]"
          >
            <strong className="mr-1.5 text-[var(--rs-accent)]">Manual fallback:</strong>
            {status.message}
          </p>
        )}

        {status.kind === "review" && (
          <div className="mt-5 space-y-4 border-t border-[var(--rs-rule)] pt-5">
            <p className="text-sm text-[var(--rs-text)]">
              We found <strong>{status.draft.lines.length}</strong> workload{status.draft.lines.length === 1 ? "" : "s"}. Fields marked{" "}
              <span className="rounded-[2px] bg-[var(--rs-accent)]/15 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--rs-accent)]">
                AI guess
              </span>{" "}
              weren&apos;t in your description — review or adjust them before calculating.
              {status.cached && " (Answered from cache.)"}
            </p>
            {status.draft.notes.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--rs-muted)]">
                {status.draft.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
            {status.draft.lines.map((line, i) => (
              <fieldset key={i} className="rs-card p-4 sm:p-5">
                <legend className="px-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">
                  Draft {i + 1}
                </legend>
                <LineFields
                  idPrefix={`draft-${i}`}
                  values={line}
                  inferred={new Set(line.inferred)}
                  onChange={(patch) => updateDraftLine(i, patch)}
                  errors={line.modelId ? {} : { modelId: "Pick the model this workload runs on." }}
                />
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={missingModel}
                onClick={() => {
                  onAccept(status.draft.lines);
                  setStatus({ kind: "idle" });
                }}
                className="rs-btn"
              >
                Looks right · calculate
              </button>
              <button type="button" onClick={() => setStatus({ kind: "idle" })} className="rs-btn rs-btn-ghost">
                Discard
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
