import { NextResponse } from "next/server";
import { IntakeUnavailableError, extractWorkload } from "@/lib/intake/service";
import { MAX_DESCRIPTION_CHARS, intakeRequestSchema } from "@/lib/intake/schema";
import { jsonError, rateLimitOrNull, readJson } from "@/lib/server/http";

const STATUS: Record<IntakeUnavailableError["code"], number> = {
  disabled: 503,
  budget: 503,
  upstream: 502,
  invalid: 502,
};

export async function POST(request: Request) {
  const limited = await rateLimitOrNull("intake", request);
  if (limited) return limited;

  let description: string;
  try {
    const parsed = intakeRequestSchema.safeParse(await readJson(request, 4 * MAX_DESCRIPTION_CHARS));
    if (!parsed.success) {
      return jsonError(400, "bad_request", `Describe your workload in 15–${MAX_DESCRIPTION_CHARS} characters.`);
    }
    description = parsed.data.description;
  } catch {
    return jsonError(400, "bad_request", "Request body must be JSON.");
  }

  try {
    const draft = await extractWorkload(description);
    return NextResponse.json(draft);
  } catch (error) {
    if (error instanceof IntakeUnavailableError) {
      return jsonError(STATUS[error.code], `ai_${error.code}`, error.message);
    }
    console.error("[intake] unexpected error", error);
    return jsonError(500, "ai_error", "Something went wrong reading your description.");
  }
}
