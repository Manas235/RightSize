import { CATALOG_VERSION, MODELS, getModel, type ModelSpec } from "../catalog/models";
import { PROVIDERS } from "../catalog/providers";
import { meetsRequirement, tierFor, type Tier } from "../catalog/tiers";
import {
  QUALITY_LABELS,
  TASK_LABELS,
  type TaskType,
  type Workload,
  type WorkloadLine,
} from "../workload/schema";
import {
  batchCost,
  fitsContext,
  perRequestListCost,
  realtimeCost,
  type RequestShape,
} from "./pricing";
import {
  LEVERS,
  type Allocation,
  type AnalysisResult,
  type Lever,
  type LineResult,
  type ModelOption,
  type Verdict,
} from "./types";

/**
 * Share of requests assumed "easy enough" for a small model, per task. Based on
 * RouteLLM (Ong et al., 2024), where learned routers sent roughly half of
 * MT-Bench traffic to a weaker model while keeping ~95% of GPT-4 quality. We use
 * well under half because we can't see the user's traffic, and less still for
 * code and agentic work, where a weak step breaks the whole task.
 */
export const ROUTING_SHARE: Record<TaskType, number> = {
  chat: 0.3,
  classification: 0.3,
  summarisation: 0.25,
  rag: 0.3,
  code: 0.15,
  agentic: 0.1,
};

/** Assignment assumption: Meterline sells committed capacity at a flat 20% off list price. */
export const METERLINE_DISCOUNT = 0.2;
export const BIG_SAVINGS_USD = 1_000;
export const EFFICIENT_SAVINGS_USD = 50;
export const EFFICIENT_SAVINGS_PCT = 5;

const TIER_ORDER: Record<Tier, number> = { unsuitable: 0, basic: 1, strong: 2, frontier: 3 };

function shapeOf(line: WorkloadLine): RequestShape {
  return {
    inputTokens: line.inputTokens,
    outputTokens: line.outputTokens,
    prefixTokens: Math.round((line.inputTokens * line.prefixPct) / 100),
  };
}

interface Choice {
  batchShare: number;
  explicitCache: boolean;
}

function allocationCost(model: ModelSpec, requests: number, shape: RequestShape, choice: Choice) {
  const batched = requests * choice.batchShare;
  const realtime = requests - batched;
  const withCache = model.caching?.mode === "automatic" || choice.explicitCache;
  const rt = realtimeCost(model, realtime, shape, withCache);
  return { cost: rt.cost + batchCost(model, batched, shape), hitRate: rt.hitRate };
}

const NO_LEVERS: Choice = { batchShare: 0, explicitCache: false };

/**
 * For one allocation, decide whether to batch the waitable share and whether to
 * turn on explicit caching, by comparing the final cost of every combination.
 * Batching moves traffic off the real-time path, which lowers the cache-hit rate
 * of what stays, so the two are decided together rather than greedily.
 */
function bestChoice(model: ModelSpec, requests: number, shape: RequestShape, batchPct: number): Choice {
  const batchOptions = model.batch && batchPct > 0 ? [0, batchPct / 100] : [0];
  const cacheOptions = model.caching?.mode === "explicit" ? [false, true] : [false];
  let best = NO_LEVERS;
  let bestCost = allocationCost(model, requests, shape, NO_LEVERS).cost;
  for (const batchShare of batchOptions) {
    for (const explicitCache of cacheOptions) {
      const choice = { batchShare, explicitCache };
      const cost = allocationCost(model, requests, shape, choice).cost;
      if (cost < bestCost - 1e-12) {
        best = choice;
        bestCost = cost;
      }
    }
  }
  return best;
}

interface Pipeline {
  primary: ModelSpec;
  routeTarget: ModelSpec | null;
  routeShare: number;
  stages: number[];
  levers: Record<Lever, number>;
  allocations: Allocation[];
}

/**
 * Apply levers in a fixed order, each on top of the previous stage:
 *   0 current  -> 1 model switch -> 2 routing -> 3 batch -> 4 caching
 * A lever's saving is the drop from the previous stage, so savings sum exactly
 * to (current - optimized) and nothing is counted twice. Caching goes last
 * because its value depends on which model and which (real-time) traffic remains.
 */
function runPipeline(
  line: WorkloadLine,
  current: ModelSpec,
  primary: ModelSpec,
  routeTarget: ModelSpec | null,
): Pipeline {
  const shape = shapeOf(line);
  const total = line.monthlyRequests;

  const c0 = allocationCost(current, total, shape, NO_LEVERS).cost;
  const c1 = allocationCost(primary, total, shape, NO_LEVERS).cost;

  let mix: Array<{ model: ModelSpec; share: number }> = [{ model: primary, share: 1 }];
  let c2 = c1;
  let routeShare = 0;
  if (routeTarget) {
    const r = ROUTING_SHARE[line.taskType];
    const routed = [
      { model: primary, share: 1 - r },
      { model: routeTarget, share: r },
    ];
    const routedCost = routed.reduce(
      (sum, a) => sum + allocationCost(a.model, total * a.share, shape, NO_LEVERS).cost,
      0,
    );
    if (routedCost < c1) {
      mix = routed;
      c2 = routedCost;
      routeShare = r;
    }
  }

  const choices = mix.map((a) => bestChoice(a.model, total * a.share, shape, line.batchPct));
  const c3 = mix.reduce(
    (sum, a, i) => sum + allocationCost(a.model, total * a.share, shape, { ...choices[i], explicitCache: false }).cost,
    0,
  );
  const finalParts = mix.map((a, i) => allocationCost(a.model, total * a.share, shape, choices[i]));
  const c4 = finalParts.reduce((sum, p) => sum + p.cost, 0);

  const stages = [c0, c1, c2, c3, c4];
  const levers = {} as Record<Lever, number>;
  LEVERS.forEach((lever, i) => {
    const saving = stages[i] - stages[i + 1];
    if (saving < -1e-9) throw new Error(`Lever ${lever} increased cost for line ${line.id}`);
    levers[lever] = Math.max(0, saving);
  });

  const allocations: Allocation[] = mix.map((a, i) => ({
    modelId: a.model.id,
    share: a.share,
    batchShare: choices[i].batchShare,
    caching:
      a.model.caching?.mode === "automatic" && finalParts[i].hitRate !== null
        ? "automatic"
        : choices[i].explicitCache && finalParts[i].hitRate !== null
          ? "explicit"
          : "none",
    cacheHitRate: finalParts[i].hitRate,
  }));

  return { primary, routeTarget: routeShare > 0 ? routeTarget : null, routeShare, stages, levers, allocations };
}

function eligible(model: ModelSpec, line: WorkloadLine, current: ModelSpec, sameProviderOnly: boolean): boolean {
  if (sameProviderOnly && model.provider !== current.provider) return false;
  return fitsContext(model, shapeOf(line));
}

/** Cheapest model that is at least "basic" for the task, to receive the easy share. */
function pickRouteTarget(line: WorkloadLine, primary: ModelSpec, current: ModelSpec, sameProviderOnly: boolean) {
  const shape = shapeOf(line);
  const primaryCost = perRequestListCost(primary, shape);
  let best: ModelSpec | null = null;
  for (const m of MODELS) {
    if (m.id === primary.id || !eligible(m, line, current, sameProviderOnly)) continue;
    if (!meetsRequirement(tierFor(m.id, line.taskType), "cheapest")) continue;
    const cost = perRequestListCost(m, shape);
    if (cost < primaryCost && (!best || cost < perRequestListCost(best, shape))) best = m;
  }
  return best;
}

function tradeoffsFor(model: ModelSpec, current: ModelSpec, line: WorkloadLine): string[] {
  const notes: string[] = [];
  const currentTier = tierFor(current.id, line.taskType);
  const tier = tierFor(model.id, line.taskType);
  if (model.id === current.id) notes.push("What you run today");
  else if (model.provider === current.provider) notes.push("Same provider: no new account or SDK");
  else notes.push(`Switch to ${PROVIDERS[model.provider].name}: new key, re-test prompts`);
  if (TIER_ORDER[tier] < TIER_ORDER[currentTier]) notes.push("Lower benchmark tier than today: spot-check outputs");
  if (line.batchPct > 0 && !model.batch) notes.push("No batch pricing");
  if (line.prefixPct > 0 && !model.caching) notes.push("No prompt-cache pricing");
  if (model.contextWindow === null) notes.push("Context window not published");
  if (model.openWeight) notes.push("Open weights: can self-host later");
  return notes.slice(0, 4);
}

const pct = (x: number) => Math.round(x * 100);

function reasonFor(line: WorkloadLine, current: ModelSpec, p: Pipeline, currentMeetsBar: boolean): string {
  const total = p.stages[0] - p.stages[4];
  if (total <= p.stages[0] * 0.01) {
    return currentMeetsBar
      ? `${current.name} is already the cheapest setup we found that meets the "${QUALITY_LABELS[line.quality]}" bar for ${TASK_LABELS[line.taskType].toLowerCase()}.`
      : `No cheaper model meets the bar you set, so ${current.name} stays.`;
  }
  const top = LEVERS.reduce((a, b) => (p.levers[b] > p.levers[a] ? b : a));
  const shape = shapeOf(line);
  switch (top) {
    case "downgrade": {
      const cheaper = 1 - perRequestListCost(p.primary, shape) / perRequestListCost(current, shape);
      return `${p.primary.name} is ${tierFor(p.primary.id, line.taskType)}-tier for ${TASK_LABELS[line.taskType].toLowerCase()} and ${pct(cheaper)}% cheaper per request, so ${current.name} is more model than "${QUALITY_LABELS[line.quality]}" needs.`;
    }
    case "routing":
      return `Send the easiest ~${pct(p.routeShare)}% of requests to ${p.routeTarget!.name} and keep the rest on ${p.primary.name}.`;
    case "batch": {
      const batched = p.allocations.find((a) => a.batchShare > 0)!;
      const model = getModel(batched.modelId);
      const how = model.batch!.kind === "off-peak" ? "off-peak pricing" : "batch API";
      return `${line.batchPct}% of these requests can wait, and ${PROVIDERS[model.provider].name}'s ${how} cuts their price roughly in half.`;
    }
    case "caching": {
      const cached = p.allocations.find((a) => a.caching === "explicit")!;
      const model = getModel(cached.modelId);
      return `Turn on ${PROVIDERS[model.provider].name} prompt caching: at this volume your ${line.prefixPct}% shared prefix would be served from cache ~${pct(cached.cacheHitRate ?? 0)}% of the time.`;
    }
  }
}

export function analyzeLine(line: WorkloadLine, sameProviderOnly: boolean): LineResult {
  const current = getModel(line.modelId);
  const shape = shapeOf(line);
  const currentTier = tierFor(current.id, line.taskType);
  const currentMeetsBar = meetsRequirement(currentTier, line.quality);
  const baseline = allocationCost(current, line.monthlyRequests, shape, NO_LEVERS).cost;

  const candidates = MODELS.filter(
    (m) =>
      m.id === current.id ||
      (eligible(m, line, current, sameProviderOnly) &&
        meetsRequirement(tierFor(m.id, line.taskType), line.quality) &&
        allocationCost(m, line.monthlyRequests, shape, NO_LEVERS).cost < baseline),
  );

  const pipelines = candidates.map((m) =>
    runPipeline(line, current, m, pickRouteTarget(line, m, current, sameProviderOnly)),
  );
  // Cheapest final cost wins; ties keep the current model, then the current provider.
  pipelines.sort(
    (a, b) =>
      a.stages[4] - b.stages[4] ||
      Number(b.primary.id === current.id) - Number(a.primary.id === current.id) ||
      Number(b.primary.provider === current.provider) - Number(a.primary.provider === current.provider),
  );
  const best = pipelines[0];

  const options: ModelOption[] = pipelines.slice(0, 3).map((p) => ({
    modelId: p.primary.id,
    tier: tierFor(p.primary.id, line.taskType),
    listMonthly: p.stages[1],
    optimizedMonthly: p.stages[4],
    isCurrent: p.primary.id === current.id,
    isRecommended: p === best,
    tradeoffs: tradeoffsFor(p.primary, current, line),
  }));

  const warnings: string[] = [];
  if (!currentMeetsBar) {
    warnings.push(
      `By our tiers ${current.name} is "${currentTier}" for this task, below the bar you picked. We only recommend cheaper models, so check whether the bar is right.`,
    );
  }
  if (!fitsContext(current, shape)) {
    warnings.push(`${current.name}'s published context window is smaller than ${shape.inputTokens + shape.outputTokens} tokens per request.`);
  }
  if (current.caching && line.prefixPct > 0 && shape.prefixTokens < current.caching.minPrefixTokens) {
    warnings.push(
      `Your shared prefix (~${shape.prefixTokens} tokens) is below ${current.name}'s caching minimum of ${current.caching.minPrefixTokens} tokens, so it can't be cached.`,
    );
  }

  return {
    lineId: line.id,
    name: line.name,
    currentModelId: current.id,
    currentTier,
    currentMonthly: best.stages[0],
    optimizedMonthly: best.stages[4],
    stages: best.stages,
    levers: best.levers,
    primaryModelId: best.primary.id,
    allocations: best.allocations,
    reason: reasonFor(line, current, best, currentMeetsBar),
    options,
    warnings,
  };
}

function verdictFor(savings: number, savingsPct: number): Verdict {
  if (savings > BIG_SAVINGS_USD) return "big";
  if (savings < EFFICIENT_SAVINGS_USD || savingsPct < EFFICIENT_SAVINGS_PCT) return "efficient";
  return "normal";
}

export function analyzeWorkload(workload: Workload): AnalysisResult {
  const lines = workload.lines.map((l) => analyzeLine(l, workload.sameProviderOnly));
  const sum = (f: (l: LineResult) => number) => lines.reduce((s, l) => s + f(l), 0);
  const currentMonthly = sum((l) => l.currentMonthly);
  const optimizedMonthly = sum((l) => l.optimizedMonthly);
  const monthlySavings = currentMonthly - optimizedMonthly;
  const savingsPct = currentMonthly > 0 ? (monthlySavings / currentMonthly) * 100 : 0;
  const levers = {} as Record<Lever, number>;
  for (const lever of LEVERS) levers[lever] = sum((l) => l.levers[lever]);

  return {
    catalogVersion: CATALOG_VERSION,
    lines,
    currentMonthly,
    optimizedMonthly,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPct,
    levers,
    meterlineMonthly: optimizedMonthly * METERLINE_DISCOUNT,
    verdict: verdictFor(monthlySavings, savingsPct),
  };
}

/** Human-readable assumptions, shown under every report. */
export const ASSUMPTIONS: string[] = [
  "Prices are public list prices (USD) checked on the date shown; negotiated discounts are ignored.",
  "Levers apply in order: model switch, routing, batch, caching. Each saving is measured on what the previous step left, so they never double-count.",
  "Only models at or above your quality bar for the task (see MODEL_TIERS.md) are recommended; we never suggest a more expensive model.",
  "Routing sends a fixed share of the easiest requests (10-30% depending on task) to the cheapest model that is at least 'basic' for the task. The share is an assumption, not a measurement.",
  "Cache-hit rate = 1 − e^(−requests per minute × cache lifetime), assuming one shared prefix and evenly spread traffic. Providers that cache automatically are assumed to already be doing so in your current bill.",
  "Batched requests are not also cached. Batch is only used where it beats keeping those requests real-time with caching.",
  "DeepSeek's standard price blends its 2x peak window (35 of 168 hours a week); its 'batch' lever means scheduling waitable work off-peak.",
  "Meterline: a flat 20% off list price, applied on top of the optimized spend.",
];
