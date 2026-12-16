import modelsCatalogue from "../data/models.json";
import type { WorkloadLine } from "../types/workload";

export const STORAGE_KEY = "tokenwise-workloads-v1";

export type StoredWorkloads = {
  version: 1;
  workloadLines: WorkloadLine[];
};

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function createLineId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `workload-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createEmptyWorkloadLine(): WorkloadLine {
  return {
    id: createLineId(),
    workloadName: "",
    currentProvider: "OpenAI",
    currentModel: "",
    monthlyRequests: 0,
    averageInputTokens: 0,
    averageOutputTokens: 0,
    taskType: "chat",
    qualityRequirement: "good-enough",
    repeatedPromptPrefixPercentage: 0,
    batchableRequestPercentage: 0,
  };
}

export function createExampleWorkloadLine(): WorkloadLine {
  return {
    id: createLineId(),
    workloadName: "Example: customer support triage",
    currentProvider: "OpenAI",
    currentModel: "gpt-6-luna",
    monthlyRequests: 10000,
    averageInputTokens: 600,
    averageOutputTokens: 180,
    taskType: "classification-extraction",
    qualityRequirement: "cheapest-that-works",
    repeatedPromptPrefixPercentage: 30,
    batchableRequestPercentage: 20,
  };
}

export function addWorkloadLine(lines: WorkloadLine[]): WorkloadLine[] {
  return [...lines, createEmptyWorkloadLine()];
}

export function duplicateWorkloadLine(
  lines: WorkloadLine[],
  lineId: string,
): WorkloadLine[] {
  const sourceIndex = lines.findIndex((line) => line.id === lineId);
  if (sourceIndex === -1) return lines;
  const source = lines[sourceIndex];
  const duplicate: WorkloadLine = {
    ...source,
    id: createLineId(),
    workloadName: `${source.workloadName || "Untitled workload"} (copy)`,
  };
  return [
    ...lines.slice(0, sourceIndex + 1),
    duplicate,
    ...lines.slice(sourceIndex + 1),
  ];
}

export function removeWorkloadLine(
  lines: WorkloadLine[],
  lineId: string,
): WorkloadLine[] {
  return lines.filter((line) => line.id !== lineId);
}

export function serializeWorkloads(lines: WorkloadLine[]): string {
  const payload: StoredWorkloads = { version: 1, workloadLines: lines };
  return JSON.stringify(payload);
}

export function deserializeWorkloads(raw: string | null): {
  lines: WorkloadLine[];
  status: "empty" | "restored" | "invalid";
} {
  if (!raw) return { lines: [], status: "empty" };

  try {
    const payload = JSON.parse(raw) as Partial<StoredWorkloads>;
    if (payload.version !== 1 || !Array.isArray(payload.workloadLines)) {
      return { lines: [], status: "invalid" };
    }
    return { lines: payload.workloadLines, status: "restored" };
  } catch {
    return { lines: [], status: "invalid" };
  }
}

export function loadStoredWorkloads(storage: StorageLike): {
  lines: WorkloadLine[];
  status: "empty" | "restored" | "invalid";
} {
  return deserializeWorkloads(storage.getItem(STORAGE_KEY));
}

export function saveStoredWorkloads(
  storage: StorageLike,
  lines: WorkloadLine[],
): void {
  storage.setItem(STORAGE_KEY, serializeWorkloads(lines));
}

export function clearStoredWorkloads(storage: StorageLike): void {
  storage.removeItem(STORAGE_KEY);
}

export function calculateWorkloadTotals(lines: WorkloadLine[]) {
  return lines.reduce(
    (totals, line) => {
      totals.requests += line.monthlyRequests || 0;
      totals.inputTokens +=
        (line.monthlyRequests || 0) * (line.averageInputTokens || 0);
      totals.outputTokens +=
        (line.monthlyRequests || 0) * (line.averageOutputTokens || 0);
      return totals;
    },
    { workloadCount: lines.length, requests: 0, inputTokens: 0, outputTokens: 0 },
  );
}

export function getModelsForProvider(provider: WorkloadLine["currentProvider"]) {
  return modelsCatalogue.models.filter((model) => model.provider === provider);
}
