const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Whole dollars above $100, cents below, so small workloads don't all read "$0". */
export function formatUsd(value: number): string {
  return Math.abs(value) >= 100 ? usd0.format(value) : usd2.format(value);
}

export function formatCompact(value: number): string {
  return compact.format(value);
}

export function formatPct(value: number): string {
  return `${Math.round(value)}%`;
}
