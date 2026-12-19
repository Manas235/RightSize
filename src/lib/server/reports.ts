import "server-only";

import { randomBytes } from "node:crypto";
import { analyzeWorkload } from "../engine/optimize";
import type { Workload } from "../workload/schema";
import { getStore, type StoredReport } from "./store";

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REPORT_ID_PATTERN = /^[a-km-zA-HJ-NP-Z2-9]{12}$/;

/** 12 chars from a 56-symbol alphabet ≈ 70 bits: unguessable, still short enough to share. */
export function newReportId(): string {
  const bytes = randomBytes(24);
  let id = "";
  for (const byte of bytes) {
    // Rejection sampling keeps the distribution uniform.
    if (byte < 224) id += ALPHABET[byte % ALPHABET.length];
    if (id.length === 12) return id;
  }
  return newReportId();
}

/**
 * Reports are always recomputed on the server from the validated workload. The
 * client's own numbers are never trusted, so a shared link can't show fake savings.
 */
export async function createReport(workload: Workload): Promise<StoredReport> {
  const report: StoredReport = {
    id: newReportId(),
    createdAt: new Date().toISOString(),
    workload,
    result: analyzeWorkload(workload),
  };
  await getStore().saveReport(report);
  return report;
}
