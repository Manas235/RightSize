import "server-only";

import { cacheLife } from "next/cache";
import { REPORT_ID_PATTERN } from "./reports";
import { getStore, type StoredReport } from "./store";

/**
 * Reports never change once written, so a found report is cached for days.
 * A miss is cached only briefly, so a link opened a moment too early still works soon after.
 */
export async function getReport(id: string): Promise<StoredReport | null> {
  "use cache";
  if (!REPORT_ID_PATTERN.test(id)) {
    cacheLife("max");
    return null;
  }
  const report = await getStore().getReport(id);
  if (report) cacheLife("days");
  else cacheLife("seconds");
  return report;
}
