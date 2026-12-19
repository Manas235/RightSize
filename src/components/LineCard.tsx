import { getModel } from "@/lib/catalog/models";
import { PROVIDERS } from "@/lib/catalog/providers";
import { formatCompact, formatUsd } from "@/lib/format";
import type { LineResult } from "@/lib/engine/types";
import type { WorkloadLine } from "@/lib/workload/schema";
import { TASK_LABELS } from "@/lib/workload/schema";

const pct = (x: number) => `${Math.round(x * 100)}%`;

function planSummary(line: LineResult): string {
  const parts = line.allocations.map((a) => {
    const m = getModel(a.modelId);
    const bits = [`${pct(a.share)} → ${m.name}`];
    if (a.batchShare > 0) bits.push(`${pct(a.batchShare)} ${m.batch?.kind === "off-peak" ? "off-peak" : "batched"}`);
    if (a.caching === "explicit") bits.push(`caching on, ~${pct(a.cacheHitRate ?? 0)} hits`);
    if (a.caching === "automatic") bits.push(`auto-cached, ~${pct(a.cacheHitRate ?? 0)} hits`);
    return bits.join(", ");
  });
  return parts.join(" · ");
}

export function LineCard({ line, input }: { line: LineResult; input: WorkloadLine }) {
  const current = getModel(line.currentModelId);
  const saving = line.currentMonthly - line.optimizedMonthly;
  const changed = saving > line.currentMonthly * 0.01;

  return (
    <article className="rs-card p-5 sm:p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--rs-rule)] pb-3.5">
        <h3 className="rs-serif text-xl sm:text-2xl text-[var(--rs-text)]">{line.name}</h3>
        <p className="font-mono text-xs text-[var(--rs-muted)]">
          {TASK_LABELS[input.taskType]} · {formatCompact(input.monthlyRequests)} req/mo · {formatCompact(input.inputTokens)} in /{" "}
          {formatCompact(input.outputTokens)} out
        </p>
      </header>

      <ol className="mt-4 grid gap-3 sm:grid-cols-3" aria-label="Current, change, saving">
        <li className="rs-paper rounded-[3px] border border-[var(--rs-rule)] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">Today</p>
          <p className="mt-1 font-semibold text-[var(--rs-text)]">{current.name}</p>
          <p className="font-mono text-sm tabular-nums text-[var(--rs-muted)]">{formatUsd(line.currentMonthly)}/mo</p>
        </li>
        <li className="rs-paper rounded-[3px] border border-[var(--rs-rule)] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">Recommended change</p>
          <p className="mt-1 text-sm font-medium text-[var(--rs-text)]">{changed ? planSummary(line) : "Keep as is"}</p>
        </li>
        <li className="rounded-[3px] border-[1.5px] border-[var(--rs-accent)]/45 bg-[var(--rs-accent)]/10 p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-accent)]">Monthly saving</p>
          <p className="rs-serif mt-0.5 text-2xl tabular-nums text-[var(--rs-text)]">{formatUsd(saving)}/mo</p>
          <p className="font-mono text-xs tabular-nums text-[var(--rs-muted)]">→ {formatUsd(line.optimizedMonthly)}/mo</p>
        </li>
      </ol>

      <p className="mt-4 text-sm leading-relaxed text-[var(--rs-text)]">{line.reason}</p>

      {line.warnings.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs font-medium text-[var(--rs-accent)]">
          {line.warnings.map((w) => (
            <li key={w}>⚠ {w}</li>
          ))}
        </ul>
      )}

      {line.options.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="mb-2 text-left text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">
              Top 3 model options at your quality bar
            </caption>
            <thead className="border-b border-[var(--rs-rule)] text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--rs-muted)]">
              <tr>
                <th scope="col" className="py-2 pr-3">Model</th>
                <th scope="col" className="py-2 pr-3">Tier</th>
                <th scope="col" className="py-2 pr-3 text-right">List</th>
                <th scope="col" className="py-2 pr-3 text-right">Optimized</th>
                <th scope="col" className="py-2">Trade-off</th>
              </tr>
            </thead>
            <tbody>
              {line.options.map((o) => {
                const m = getModel(o.modelId);
                return (
                  <tr
                    key={o.modelId}
                    className={`border-b border-[var(--rs-rule)] align-top ${
                      o.isRecommended ? "bg-[var(--rs-accent)]/[0.06]" : ""
                    }`}
                  >
                    <th scope="row" className="py-2.5 pr-3 font-semibold text-[var(--rs-text)]">
                      {m.name}
                      <span className="block text-xs font-normal text-[var(--rs-muted)]">{PROVIDERS[m.provider].name}</span>
                      {o.isRecommended && (
                        <span className="mt-1 inline-block rounded-[2px] bg-[var(--rs-accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Pick
                        </span>
                      )}
                    </th>
                    <td className="py-2.5 pr-3 capitalize text-[var(--rs-text)]">{o.tier}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[var(--rs-muted)]">
                      {formatUsd(o.listMonthly)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold tabular-nums text-[var(--rs-text)]">
                      {formatUsd(o.optimizedMonthly)}
                    </td>
                    <td className="py-2.5 text-xs leading-relaxed text-[var(--rs-muted)]">{o.tradeoffs.join(" · ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
