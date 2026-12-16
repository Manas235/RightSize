import { describe, expect, it } from "vitest";
import {
  STORAGE_KEY,
  addWorkloadLine,
  calculateWorkloadTotals,
  clearStoredWorkloads,
  createEmptyWorkloadLine,
  deserializeWorkloads,
  duplicateWorkloadLine,
  loadStoredWorkloads,
  removeWorkloadLine,
  saveStoredWorkloads,
  serializeWorkloads,
  type StorageLike,
} from "../src/lib/workload-state";

function createMemoryStorage(): StorageLike & { value: string | null } {
  return {
    value: null,
    getItem(key: string) {
      return key === STORAGE_KEY ? this.value : null;
    },
    setItem(key: string, value: string) {
      if (key === STORAGE_KEY) this.value = value;
    },
    removeItem(key: string) {
      if (key === STORAGE_KEY) this.value = null;
    },
  };
}

describe("workload management", () => {
  it("adds a workload line", () => {
    const empty = createEmptyWorkloadLine();
    expect(addWorkloadLine([empty])).toHaveLength(2);
  });

  it("duplicates a workload with a stable unique ID", () => {
    const source = createEmptyWorkloadLine();
    source.workloadName = "Original";
    const result = duplicateWorkloadLine([source], source.id);
    expect(result).toHaveLength(2);
    expect(result[1].id).not.toBe(source.id);
    expect(result[1].workloadName).toBe("Original (copy)");
  });

  it("removes a workload line", () => {
    const first = createEmptyWorkloadLine();
    const second = createEmptyWorkloadLine();
    expect(removeWorkloadLine([first, second], first.id)).toEqual([second]);
  });

  it("calculates dynamic workload totals", () => {
    const totals = calculateWorkloadTotals([
      {
        ...createEmptyWorkloadLine(),
        monthlyRequests: 100,
        averageInputTokens: 50,
        averageOutputTokens: 20,
      },
      {
        ...createEmptyWorkloadLine(),
        monthlyRequests: 25,
        averageInputTokens: 40,
        averageOutputTokens: 10,
      },
    ]);
    expect(totals).toEqual({
      workloadCount: 2,
      requests: 125,
      inputTokens: 6000,
      outputTokens: 2250,
    });
  });
});

describe("workload persistence", () => {
  it("serializes and deserializes a versioned payload", () => {
    const line = createEmptyWorkloadLine();
    const storage = createMemoryStorage();
    saveStoredWorkloads(storage, [line]);
    expect(storage.value).toContain('"version":1');
    expect(deserializeWorkloads(storage.value)).toEqual({
      lines: [line],
      status: "restored",
    });
  });

  it("loads stored workloads", () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, serializeWorkloads([createEmptyWorkloadLine()]));
    expect(loadStoredWorkloads(storage).status).toBe("restored");
  });

  it("handles corrupted stored data", () => {
    expect(deserializeWorkloads("{broken")).toEqual({
      lines: [],
      status: "invalid",
    });
  });

  it("handles outdated storage versions", () => {
    expect(deserializeWorkloads(JSON.stringify({ version: 0, workloadLines: [] }))).toEqual({
      lines: [],
      status: "invalid",
    });
  });

  it("clears stored data", () => {
    const storage = createMemoryStorage();
    saveStoredWorkloads(storage, [createEmptyWorkloadLine()]);
    clearStoredWorkloads(storage);
    expect(storage.value).toBeNull();
  });
});
