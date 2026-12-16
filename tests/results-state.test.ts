import { describe, expect, it } from "vitest";
import {
  ANALYSIS_STORAGE_KEY,
  clearStoredAnalysis,
  deserializeAnalysis,
  loadStoredAnalysis,
  saveStoredAnalysis,
  serializeAnalysis,
  type AnalysisStorage,
} from "../src/lib/results-state";
import {
  createAnalysisSummary,
  formatCurrency,
  formatPercentage,
  getContributionPercentage,
  getSavingsMessage,
} from "../src/lib/results-utils";
import {
  analyze,
  makeLine,
  makeModel,
} from "./fixtures/cost-models";

function createMemoryStorage(): AnalysisStorage & { value: string | null } {
  return {
    value: null,
    getItem(key) {
      return key === ANALYSIS_STORAGE_KEY ? this.value : null;
    },
    setItem(key, value) {
      if (key === ANALYSIS_STORAGE_KEY) this.value = value;
    },
    removeItem(key) {
      if (key === ANALYSIS_STORAGE_KEY) this.value = null;
    },
  };
}

function createAnalysis(lines = [makeLine()], meterlineDiscountPercent = 0) {
  return {
    workloadInput: { workloadLines: lines },
    analysis: analyze(lines, [makeModel()], {}, { meterlineDiscountPercent }),
  };
}

describe("results formatting and savings messages", () => {
  it("formats zero, negative and large USD values consistently", () => {
    expect(formatCurrency(0)).toBe("$0.00");
    expect(formatCurrency(-12.5)).toBe("-$12.50");
    expect(formatCurrency(1_234_567.89)).toBe("$1,234,567.89");
  });

  it("formats percentages without forcing integer precision", () => {
    expect(formatPercentage(0)).toBe("0%");
    expect(formatPercentage(12.56)).toBe("12.6%");
    expect(formatPercentage(-12.56)).toBe("-12.6%");
  });

  it("rejects non-finite display values", () => {
    expect(() => formatCurrency(Number.NaN)).toThrow(RangeError);
    expect(() => formatPercentage(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("selects low-savings messaging below $50, including zero savings", () => {
    expect(getSavingsMessage(0).kind).toBe("limited");
    expect(getSavingsMessage(49.99).kind).toBe("limited");
    expect(getSavingsMessage(50).kind).toBe("summary");
  });

  it("selects the consultation placeholder only above $1,000", () => {
    expect(getSavingsMessage(1_000).kind).toBe("summary");
    expect(getSavingsMessage(1_000.01).kind).toBe("consultation");
  });

  it("rejects invalid savings when choosing threshold messaging", () => {
    expect(() => getSavingsMessage(-1)).toThrow(RangeError);
    expect(() => getSavingsMessage(Number.NaN)).toThrow(RangeError);
  });

  it("preserves negative strategy contribution percentages", () => {
    expect(getContributionPercentage(-2, 10)).toBe(-20);
    expect(getContributionPercentage(12, 10)).toBe(120);
    expect(getContributionPercentage(0, 0)).toBeNull();
  });
});

describe("analysis persistence and restoration", () => {
  it("saves and restores validated workload input with its analysis", () => {
    const data = createAnalysis();
    const storage = createMemoryStorage();
    saveStoredAnalysis(storage, data.workloadInput, data.analysis);
    const restored = loadStoredAnalysis(storage);
    expect(restored.status).toBe("restored");
    if (restored.status === "restored") {
      expect(restored.data.workloadInput).toEqual(data.workloadInput);
      expect(restored.data.analysis).toEqual(data.analysis);
    }
  });

  it("reports missing saved analysis explicitly", () => {
    expect(deserializeAnalysis(null)).toEqual({ status: "empty" });
    expect(loadStoredAnalysis(createMemoryStorage())).toEqual({ status: "empty" });
  });

  it("handles malformed and outdated stored payloads", () => {
    expect(deserializeAnalysis("{broken")).toEqual({ status: "invalid" });
    expect(deserializeAnalysis(JSON.stringify({ version: 0 }))).toEqual({
      status: "invalid",
    });
  });

  it("rejects corrupted totals instead of trusting a saved result", () => {
    const data = createAnalysis();
    const payload = JSON.parse(serializeAnalysis(data.workloadInput, data.analysis)) as {
      analysis: { monthlySavings: number };
    };
    payload.analysis.monthlySavings += 4;
    expect(deserializeAnalysis(JSON.stringify(payload))).toEqual({
      status: "invalid",
    });
  });

  it("rejects signed strategy contributions that fail savings reconciliation", () => {
    const data = createAnalysis([makeLine()], 20);
    const payload = JSON.parse(serializeAnalysis(data.workloadInput, data.analysis)) as {
      analysis: { strategyBreakdown: Array<{ monthlySavings: number }> };
    };
    payload.analysis.strategyBreakdown[0].monthlySavings += 0.25;
    expect(deserializeAnalysis(JSON.stringify(payload)).status).toBe("invalid");
  });

  it("rejects saved analysis that does not match the saved workload", () => {
    const data = createAnalysis();
    const payload = JSON.parse(serializeAnalysis(data.workloadInput, data.analysis)) as {
      workloadInput: { workloadLines: Array<{ workloadName: string }> };
    };
    payload.workloadInput.workloadLines[0].workloadName = "Different workload";
    expect(deserializeAnalysis(JSON.stringify(payload)).status).toBe("invalid");
  });

  it("clears saved analysis on request", () => {
    const data = createAnalysis();
    const storage = createMemoryStorage();
    saveStoredAnalysis(storage, data.workloadInput, data.analysis);
    clearStoredAnalysis(storage);
    expect(storage.value).toBeNull();
    expect(loadStoredAnalysis(storage)).toEqual({ status: "empty" });
  });

  it("supports zero-cost and zero-savings analyses", () => {
    const zero = createAnalysis([
      makeLine({
        monthlyRequests: 0,
        averageInputTokens: 0,
        averageOutputTokens: 0,
      }),
    ]);
    expect(zero.analysis.currentMonthlyCost).toBe(0);
    expect(zero.analysis.optimizedMonthlyCost).toBe(0);
    expect(zero.analysis.savingsPercentage).toBe(0);
    expect(deserializeAnalysis(serializeAnalysis(zero.workloadInput, zero.analysis)).status)
      .toBe("restored");
  });

  it("persists the selected model plan and allocated request share", () => {
    const line = makeLine();
    const lowerCostModel = makeModel({
      id: "lower-cost-model",
      provider: "Anthropic",
      officialName: "Synthetic lower-cost model",
      pricing: {
        inputPerMillion: 1,
        outputPerMillion: 2,
        cacheReadPerMillion: null,
        cacheWritePerMillion: null,
        batchInputPerMillion: null,
        batchOutputPerMillion: null,
      },
    });
    const data = {
      workloadInput: { workloadLines: [line] },
      analysis: analyze([line], [makeModel(), lowerCostModel]),
    };
    const saved = deserializeAnalysis(serializeAnalysis(data.workloadInput, data.analysis));
    expect(saved.status).toBe("restored");
    if (saved.status === "restored") {
      expect(saved.data.analysis.workloadBreakdown[0].selectedPlan)
        .toBe("model-replacement");
      expect(saved.data.analysis.workloadBreakdown[0].selectedModels).toEqual([
        {
          modelId: "lower-cost-model",
          provider: "Anthropic",
          modelName: "Synthetic lower-cost model",
          requestShare: 1,
        },
      ]);
    }
  });

  it("summarizes multiple workloads without copying workload names", () => {
    const lines = [
      makeLine({ id: "workload-a", workloadName: "Private account label A" }),
      makeLine({ id: "workload-b", workloadName: "Private account label B" }),
    ];
    const data = createAnalysis(lines, 20);
    const summary = createAnalysisSummary(data.analysis);
    expect(summary).toContain("Workloads analyzed: 2");
    expect(summary).not.toContain("Private account label");
    expect(summary).toContain("Projected annual savings:");
    const restored = deserializeAnalysis(serializeAnalysis(data.workloadInput, data.analysis));
    expect(restored.status).toBe("restored");
    if (restored.status === "restored") {
      expect(restored.data.analysis.workloadBreakdown).toHaveLength(2);
    }
  });
});
