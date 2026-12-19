import { describe, expect, it } from "vitest";
import { MODELS, getModel } from "@/lib/catalog/models";
import { meetsRequirement, tierFor } from "@/lib/catalog/tiers";
import {
  BIG_SAVINGS_USD,
  METERLINE_DISCOUNT,
  ROUTING_SHARE,
  analyzeLine,
  analyzeWorkload,
} from "@/lib/engine/optimize";
import { LEVERS } from "@/lib/engine/types";
import { QUALITY_REQUIREMENTS, TASK_TYPES, newLine, type WorkloadLine } from "@/lib/workload/schema";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6 * Math.max(1, Math.abs(b)));

/** The brief's example: a support bot plus a nightly tagging job, both on a frontier model. */
const supportBot = newLine("bot", {
  name: "Support bot",
  modelId: "gpt-6.3-astra",
  monthlyRequests: 40_000,
  taskType: "chat",
  inputTokens: 6_000,
  outputTokens: 400,
  prefixPct: 70,
  batchPct: 0,
  quality: "good-enough",
});
const tagging = newLine("tags", {
  name: "Ticket tagging",
  modelId: "gpt-6.3-astra",
  monthlyRequests: 200_000,
  taskType: "classification",
  inputTokens: 900,
  outputTokens: 20,
  prefixPct: 60,
  batchPct: 100,
  quality: "cheapest",
});

/** A broad grid of lines: every model × task × quality bar, with mixed shapes. */
function grid(): WorkloadLine[] {
  const lines: WorkloadLine[] = [];
  let i = 0;
  for (const model of MODELS) {
    for (const taskType of TASK_TYPES) {
      for (const quality of QUALITY_REQUIREMENTS) {
        i++;
        lines.push(
          newLine(`g${i}`, {
            modelId: model.id,
            taskType,
            quality,
            monthlyRequests: [500, 20_000, 3_000_000][i % 3],
            inputTokens: [300, 4_000, 20_000][i % 3],
            outputTokens: [50, 400, 1_500][(i + 1) % 3],
            prefixPct: [0, 50, 90][(i + 2) % 3],
            batchPct: [0, 40, 100][i % 3],
          }),
        );
      }
    }
  }
  return lines;
}

describe("analyzeLine invariants (every model × task × quality)", () => {
  const lines = grid();

  it("levers add up exactly to the saving: no double counting", () => {
    for (const line of lines) {
      const r = analyzeLine(line, false);
      close(sum(LEVERS.map((l) => r.levers[l])), r.currentMonthly - r.optimizedMonthly);
    }
  });

  it("every stage is no more expensive than the one before", () => {
    for (const line of lines) {
      const { stages } = analyzeLine(line, false);
      expect(stages).toHaveLength(5);
      for (let s = 1; s < stages.length; s++) expect(stages[s]).toBeLessThanOrEqual(stages[s - 1] + 1e-9);
    }
  });

  it("never recommends something that costs more than today", () => {
    for (const line of lines) {
      const r = analyzeLine(line, false);
      expect(r.optimizedMonthly).toBeLessThanOrEqual(r.currentMonthly + 1e-9);
      for (const lever of LEVERS) expect(r.levers[lever]).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it("the primary model always meets the quality bar (or is the current model)", () => {
    for (const line of lines) {
      const r = analyzeLine(line, false);
      if (r.primaryModelId === line.modelId) continue;
      expect(meetsRequirement(tierFor(r.primaryModelId, line.taskType), line.quality)).toBe(true);
    }
  });

  it("routed traffic only goes to models that are at least basic for the task", () => {
    for (const line of lines) {
      const r = analyzeLine(line, false);
      for (const a of r.allocations) {
        if (a.modelId === r.primaryModelId) continue;
        expect(tierFor(a.modelId, line.taskType)).not.toBe("unsuitable");
        expect(a.share).toBeCloseTo(ROUTING_SHARE[line.taskType], 9);
      }
    }
  });

  it("allocation shares sum to 1", () => {
    for (const line of lines) {
      close(sum(analyzeLine(line, false).allocations.map((a) => a.share)), 1);
    }
  });

  it("nothing is batched when no traffic can wait", () => {
    for (const line of lines.filter((l) => l.batchPct === 0)) {
      const r = analyzeLine(line, false);
      expect(r.levers.batch).toBe(0);
      for (const a of r.allocations) expect(a.batchShare).toBe(0);
    }
  });

  it("'same provider only' keeps every allocation on the current provider", () => {
    for (const line of lines) {
      const provider = getModel(line.modelId).provider;
      for (const a of analyzeLine(line, true).allocations) expect(getModel(a.modelId).provider).toBe(provider);
    }
  });

  it("offers at most three options, sorted cheapest first, with exactly one pick", () => {
    for (const line of lines) {
      const { options } = analyzeLine(line, false);
      expect(options.length).toBeGreaterThan(0);
      expect(options.length).toBeLessThanOrEqual(3);
      expect(options.filter((o) => o.isRecommended)).toHaveLength(1);
      for (let i = 1; i < options.length; i++) expect(options[i].optimizedMonthly).toBeGreaterThanOrEqual(options[i - 1].optimizedMonthly - 1e-9);
    }
  });
});

describe("specific recommendations", () => {
  it("moves a good-enough support bot off a frontier model and saves most of the bill", () => {
    const r = analyzeLine(supportBot, false);
    expect(r.primaryModelId).not.toBe("gpt-6.3-astra");
    expect(r.optimizedMonthly).toBeLessThan(r.currentMonthly * 0.2);
    expect(r.levers.downgrade).toBeGreaterThan(0);
  });

  it("measures caching on the new model, not the one being replaced", () => {
    // Astra caches automatically, so its baseline already includes caching. Whatever
    // replaces it must earn its caching saving on its own rules.
    const r = analyzeLine(supportBot, false);
    const primary = r.allocations.find((a) => a.modelId === r.primaryModelId)!;
    const model = getModel(r.primaryModelId);
    if (model.caching?.mode === "explicit") {
      expect(primary.caching).toBe("explicit");
      expect(r.levers.caching).toBeGreaterThan(0);
    } else {
      expect(r.levers.caching).toBe(0);
    }
  });

  it("uses the batch lever for a fully batchable cheapest-bar job", () => {
    const r = analyzeLine(tagging, false);
    expect(r.levers.batch).toBeGreaterThan(0);
    expect(r.allocations.some((a) => a.batchShare > 0)).toBe(true);
  });

  it("keeps a frontier agentic workload on a frontier-tier model", () => {
    const agent = newLine("agent", { modelId: "claude-fable-5-2", taskType: "agentic", quality: "frontier", monthlyRequests: 50_000 });
    const r = analyzeLine(agent, false);
    expect(tierFor(r.primaryModelId, "agentic")).toBe("frontier");
  });

  it("leaves an already-cheapest model alone", () => {
    const tiny = newLine("tiny", { modelId: "ministral-3-3b", taskType: "classification", quality: "cheapest", monthlyRequests: 1_000, batchPct: 0 });
    const r = analyzeLine(tiny, false);
    expect(r.primaryModelId).toBe("ministral-3-3b");
    expect(r.levers.downgrade).toBe(0);
  });

  it("doesn't pick a model whose context window can't hold the request", () => {
    const huge = newLine("huge", { modelId: "claude-opus-5-5", taskType: "rag", quality: "cheapest", inputTokens: 400_000, outputTokens: 2_000 });
    const r = analyzeLine(huge, false);
    for (const a of r.allocations) {
      const window = getModel(a.modelId).contextWindow;
      expect(window).not.toBeNull();
      expect(window!).toBeGreaterThanOrEqual(402_000);
    }
  });
});

describe("analyzeWorkload", () => {
  it("totals equal the sum of the lines and annual is 12× monthly", () => {
    const r = analyzeWorkload({ lines: [supportBot, tagging], sameProviderOnly: false });
    close(r.currentMonthly, sum(r.lines.map((l) => l.currentMonthly)));
    close(r.optimizedMonthly, sum(r.lines.map((l) => l.optimizedMonthly)));
    close(r.annualSavings, 12 * r.monthlySavings);
    close(sum(LEVERS.map((l) => r.levers[l])), r.monthlySavings);
  });

  it("stacks Meterline on top of the optimized bill, not instead of it", () => {
    const r = analyzeWorkload({ lines: [supportBot, tagging], sameProviderOnly: false });
    close(r.meterlineMonthly, r.optimizedMonthly * METERLINE_DISCOUNT);
  });

  it("calls the brief's example a big saving", () => {
    const r = analyzeWorkload({ lines: [supportBot, tagging], sameProviderOnly: false });
    expect(r.monthlySavings).toBeGreaterThan(BIG_SAVINGS_USD);
    expect(r.verdict).toBe("big");
  });

  it("calls a tiny, already-cheap workload efficient", () => {
    const tiny = newLine("tiny", { modelId: "ministral-3-3b", taskType: "classification", quality: "cheapest", monthlyRequests: 1_000 });
    expect(analyzeWorkload({ lines: [tiny], sameProviderOnly: false }).verdict).toBe("efficient");
  });
});
