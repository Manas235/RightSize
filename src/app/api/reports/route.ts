import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/server/env";
import { jsonError, rateLimitOrNull, readJson } from "@/lib/server/http";
import { createReport } from "@/lib/server/reports";
import { workloadSchema } from "@/lib/workload/schema";

const bodySchema = z.object({ workload: workloadSchema });

export async function POST(request: Request) {
  const limited = await rateLimitOrNull("reports", request);
  if (limited) return limited;

  let body;
  try {
    body = bodySchema.safeParse(await readJson(request, 32_000));
  } catch {
    return jsonError(400, "bad_request", "Request body must be JSON.");
  }
  if (!body.success) return jsonError(400, "bad_request", "That workload isn't valid.");

  try {
    const report = await createReport(body.data.workload);
    return NextResponse.json({ id: report.id, url: `${env.appUrl()}/r/${report.id}` }, { status: 201 });
  } catch (error) {
    console.error("[reports] create failed", error);
    return jsonError(503, "storage_unavailable", "We couldn't save the report right now.");
  }
}
