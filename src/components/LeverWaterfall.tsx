import { formatUsd } from "@/lib/format";
import { LEVERS, LEVER_LABELS, type AnalysisResult } from "@/lib/engine/types";

/**
 * Waterfall from today's spend down to the optimized spend, one bar per lever,
 * then Meterline's discount as a separate, dashed teal step. Plain HTML so it
 * is responsive, needs no chart library, and reads cleanly with a screen reader.
 */
export function LeverWaterfall({ result }: { result: AnalysisResult }) {
  const max = result.currentMonthly || 1;
  const rows: Array<{ label: string; start: number; amount: number; kind: "total" | "lever" | "meterline" }> = [
    { label: "Today", start: 0, amount: result.currentMonthly, kind: "total" },
  ];
  let running = result.currentMonthly;
  for (const lever of LEVERS) {
    const saving = result.levers[lever];
    running -= saving;
    rows.push({ label: LEVER_LABELS[lever], start: running, amount: saving, kind: "lever" });
  }
  rows.push({ label: "Optimized", start: 0, amount: result.optimizedMonthly, kind: "total" });
  rows.push({
    label: "+ Meterline 20%",
    start: result.optimizedMonthly - result.meterlineMonthly,
    amount: result.meterlineMonthly,
    kind: "meterline",
  });

  return (
    <figure>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="rs-serif text-xl text-[var(--rs-text)]">Where the savings come from</figcaption>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">
          Monthly · Applied in order
        </span>
      </div>
      <ul className="mt-4 space-y-2.5">
        {rows.map((row) => (
          <li key={row.label} className="grid grid-cols-[8.5rem_1fr_5.5rem] items-center gap-3 text-sm">
            <span className={row.kind === "total" ? "font-semibold text-[var(--rs-text)]" : "text-[var(--rs-muted)]"}>
              {row.label}
            </span>
            <span className="relative h-5 rounded-[2px] bg-[var(--rs-soft)]" aria-hidden="true">
              <span
                className={
                  row.kind === "total"
                    ? "absolute inset-y-0 rounded-[2px] bg-[var(--rs-line)]"
                    : row.kind === "lever"
                      ? "absolute inset-y-0 rounded-[2px] bg-[var(--rs-accent)]"
                      : "absolute inset-y-0 rounded-[2px] border-[1.5px] border-dashed border-[var(--rs-second)] bg-[var(--rs-second)]/25"
                }
                style={{
                  left: `${(row.start / max) * 100}%`,
                  width: `${Math.max((row.amount / max) * 100, row.amount > 0 ? 0.8 : 0)}%`,
                }}
              />
            </span>
            <span
              className={`text-right font-mono tabular-nums ${
                row.kind === "total"
                  ? "font-bold text-[var(--rs-text)]"
                  : row.kind === "lever"
                    ? "font-semibold text-[var(--rs-accent)]"
                    : "font-semibold text-[var(--rs-text)]"
              }`}
            >
              {row.kind === "total" ? "" : "−"}
              {formatUsd(row.amount)}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
