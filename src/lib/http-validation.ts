import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export class RequestValidationError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "RequestValidationError";
  }
}

export async function readJsonBody(
  request: Request,
  maximumBytes: number,
): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw new RequestValidationError("Content-Type must be application/json.", 415);
  }

  const statedLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(statedLength) && statedLength > maximumBytes) {
    throw new RequestValidationError("Request body is too large.", 413);
  }

  const body = await request.arrayBuffer();
  if (body.byteLength > maximumBytes) {
    throw new RequestValidationError("Request body is too large.", 413);
  }

  try {
    return JSON.parse(new TextDecoder().decode(body)) as unknown;
  } catch {
    throw new RequestValidationError("Request body must contain valid JSON.");
  }
}

export function isSameOriginRequest(
  request: Request,
  configuredOrigin = process.env.APP_ORIGIN,
): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const requestUrl = new URL(request.url);
    const expectedOrigin = configuredOrigin?.trim()
      ? parseHttpOrigin(configuredOrigin)
      : process.env.NODE_ENV === "development"
        ? parseHttpOrigin(requestUrl.origin)
        : null;
    const requestOrigin = parseHttpOrigin(origin);
    return expectedOrigin !== null && requestOrigin === expectedOrigin;
  } catch {
    return false;
  }
}

export function getTrustedProxyClientAddress(
  headers: Headers,
  sharedSecret: string,
): string | null {
  const expectedSecret = Buffer.from(sharedSecret, "utf8");
  const suppliedSecret = Buffer.from(
    headers.get("x-tokenwise-proxy-auth") ?? "",
    "utf8",
  );
  if (
    expectedSecret.length === 0 ||
    expectedSecret.length !== suppliedSecret.length ||
    !timingSafeEqual(expectedSecret, suppliedSecret)
  ) {
    return null;
  }

  const address = headers.get("x-real-ip")?.trim();
  return address && isIP(address) !== 0 ? address : null;
}

function parseHttpOrigin(value: string): string | null {
  const url = new URL(value);
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    return null;
  }
  return url.origin;
}
