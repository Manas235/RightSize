import { TASK_LABELS, TASK_TYPES } from "../workload/schema";
import { CATALOG_VERSION, DEEPSEEK_PEAK_SHARE, MODELS, type ModelSpec } from "./models";
import { PROVIDERS, PROVIDER_IDS } from "./providers";
import { BENCHMARK_SOURCE, INTELLIGENCE_INDEX, TIER_THRESHOLDS, tierFor } from "./tiers";

/**
 * PRICING_SOURCES.md and the tier table in MODEL_TIERS.md are rendered from the
 * catalogue, and a test fails if the committed files drift from it. So every price
 * the engine uses is, by construction, a price the docs cite.
 */

const usd = (n: number) => `$${Number(n.toFixed(4))}`;

function priceLine(m: ModelSpec, url: string, checked: string): string[] {
  const lines: string[] = [];
  if (m.provider === "deepseek" && m.batch?.kind === "off-peak") {
    const off = m.batch.rates;
    lines.push(
      `- ${m.name} (\`${m.apiId}\`): input ${usd(off.input)} / output ${usd(off.output)} per 1M tokens off-peak, 2x at peak; engine uses the blend input ${usd(m.standard.input)} / output ${usd(m.standard.output)} (peak share ${35}/${168} = ${(DEEPSEEK_PEAK_SHARE * 100).toFixed(1)}%) -- ${url} -- checked ${checked}`,
    );
  } else {
    lines.push(`- ${m.name} (\`${m.apiId ?? "no public API id"}\`): input ${usd(m.standard.input)} / output ${usd(m.standard.output)} per 1M tokens -- ${url} -- checked ${checked}`);
  }
  if (m.longContext) {
    const r = m.longContext.rates;
    lines.push(`  - Above ${m.longContext.aboveInputTokens.toLocaleString("en-US")} input tokens: input ${usd(r.input)} / output ${usd(r.output)} per 1M tokens -- ${url} -- checked ${checked}`);
  }
  if (m.caching && m.standard.cacheRead !== undefined) {
    const write = m.standard.cacheWrite ?? m.standard.input;
    const mode = m.caching.mode === "automatic" ? "automatic" : "explicit opt-in";
    lines.push(
      `  - Prompt caching (${mode}, min ${m.caching.minPrefixTokens} tokens, ${m.caching.ttlMinutes} min lifetime): write ${usd(write)} / read ${usd(m.standard.cacheRead)} per 1M tokens -- ${PROVIDERS[m.provider].docsUrls[0] ?? url} -- checked ${checked}`,
    );
    for (const a of m.caching.assumed) lines.push(`    - Assumed, not published: ${a}`);
  }
  if (m.batch && m.batch.kind === "batch-api") {
    lines.push(`  - Batch API: input ${usd(m.batch.rates.input)} / output ${usd(m.batch.rates.output)} per 1M tokens -- ${url} -- checked ${checked}`);
  }
  for (const note of m.notes) lines.push(`  - Note: ${note}`);
  return lines;
}

export function renderPricingSources(): string {
  const out = [
    "# Pricing sources",
    "",
    `Every price the cost engine uses, generated from \`src/lib/catalog/models.ts\` (catalogue version ${CATALOG_VERSION}).`,
    "`tests/docs.test.ts` fails if this file and the catalogue disagree; regenerate with `npm run docs:generate`.",
    "All prices are USD per 1M tokens, standard (non-priority) tier, as listed on the official page on the date shown.",
    "",
  ];
  for (const p of PROVIDER_IDS) {
    const provider = PROVIDERS[p];
    out.push(`## ${provider.name}`);
    for (const m of MODELS.filter((m) => m.provider === p)) out.push(...priceLine(m, provider.pricingUrl, provider.checkedOn));
    for (const d of provider.docsUrls) out.push(`- Caching / batch rules: ${d} -- checked ${provider.checkedOn}`);
    out.push("");
  }
  return out.join("\n");
}

export function renderTierTable(): string {
  const header = `| Model | Provider | Index | ${TASK_TYPES.map((t) => TASK_LABELS[t]).join(" | ")} |`;
  const sep = `|${" --- |".repeat(3 + TASK_TYPES.length)}`;
  const rows = MODELS.map((m) => {
    const index = INTELLIGENCE_INDEX[m.id];
    return `| ${m.name} | ${PROVIDERS[m.provider].name} | ${index ?? "not scored"} | ${TASK_TYPES.map((t) => tierFor(m.id, t)).join(" | ")} |`;
  });
  const thresholds = [
    `| Task | Frontier ≥ | Strong ≥ | Basic ≥ |`,
    `| --- | --- | --- | --- |`,
    ...TASK_TYPES.map((t) => `| ${TASK_LABELS[t]} | ${TIER_THRESHOLDS[t].frontier} | ${TIER_THRESHOLDS[t].strong} | ${TIER_THRESHOLDS[t].basic} |`),
  ];
  return [
    `Source: [${BENCHMARK_SOURCE.name}](${BENCHMARK_SOURCE.url}), checked ${BENCHMARK_SOURCE.checkedOn}.`,
    "",
    "### Thresholds",
    "",
    ...thresholds,
    "",
    "### Resulting tiers",
    "",
    header,
    sep,
    ...rows,
  ].join("\n");
}
