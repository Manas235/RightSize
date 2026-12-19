import "server-only";

import { NextResponse } from "next/server";
import { checkRateLimit, type LimitScope } from "./rate-limit";

/**
 * Client IP for rate limiting. On Vercel, `x-real-ip` / the first `x-forwarded-for`
 * entry are set by the platform edge and can't be spoofed by the caller. Behind a
 * different proxy this must be revisited (see ARCHITECTURE.md).
 */
export function clientIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

export function jsonError(status: number, code: string, message: string, headers?: HeadersInit) {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export async function rateLimitOrNull(scope: LimitScope, request: Request) {
  const result = await checkRateLimit(scope, clientIp(request));
  if (result.success) return null;
  const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
  return jsonError(429, "rate_limited", "Too many requests. Please wait a moment and try again.", {
    "Retry-After": String(retryAfter),
  });
}

/** Parse a JSON body with a hard byte cap, so oversized payloads are refused before parsing. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > maxBytes) throw new PayloadTooLargeError();
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new PayloadTooLargeError();
  try {
    return JSON.parse(text);
  } catch {
    throw new BadJsonError();
  }
}

export class PayloadTooLargeError extends Error {}
export class BadJsonError extends Error {}
