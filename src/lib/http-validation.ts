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

  return canonicalizeIpAddress(headers.get("x-real-ip"));
}

export function getVercelClientAddress(headers: Headers): string | null {
  const vercelForwarded = headers.get("x-vercel-forwarded-for")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.trim();

  if (!vercelForwarded && !forwarded) return null;
  if ((vercelForwarded?.includes(",") ?? false) ||
      (forwarded?.includes(",") ?? false)) return null;

  const candidates = [vercelForwarded, forwarded]
    .filter((value): value is string => Boolean(value))
    .map((value) => canonicalizeIpAddress(value));
  if (candidates.some((value) => value === null)) return null;
  if (new Set(candidates).size > 1) return null;
  return candidates[0];
}

export type VercelIpDiagnosticCode =
  | "missing_ip_headers"
  | "comma_separated_ip_header"
  | "malformed_ip_header"
  | "conflicting_ip_headers";

export type VercelIpResolution =
  | { address: string; code: null }
  | { address: null; code: VercelIpDiagnosticCode };

export function inspectVercelClientAddress(
  headers: Headers,
): VercelIpResolution {
  const vercelForwarded = headers.get("x-vercel-forwarded-for")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.trim();

  if (!vercelForwarded && !forwarded) {
    return { address: null, code: "missing_ip_headers" };
  }
  if ((vercelForwarded?.includes(",") ?? false) ||
      (forwarded?.includes(",") ?? false)) {
    return { address: null, code: "comma_separated_ip_header" };
  }

  const candidates = [vercelForwarded, forwarded]
    .filter((value): value is string => Boolean(value))
    .map((value) => canonicalizeIpAddress(value));
  if (candidates.some((value) => value === null)) {
    return { address: null, code: "malformed_ip_header" };
  }
  if (new Set(candidates).size > 1) {
    return { address: null, code: "conflicting_ip_headers" };
  }
  return { address: candidates[0] as string, code: null };
}

export class ClientIpResolutionError extends Error {
  constructor(
    readonly code:
      | "missing_ip_headers"
      | "malformed_ip_header"
      | "comma_separated_ip_header"
      | "conflicting_ip_headers"
      | "vercel_marker_missing"
      | "vercel_mode_outside_vercel"
      | "unsupported_client_ip_mode"
      | "missing_proxy_auth"
      | "invalid_proxy_auth"
      | "missing_proxy_ip"
      | "malformed_proxy_ip",
  ) {
    super("Client IP could not be resolved.");
    this.name = "ClientIpResolutionError";
  }
}

export function canonicalizeIpAddress(value: string | null): string | null {
  const address = value?.trim();
  if (!address || address.includes(",") || /\s/.test(address)) return null;
  if (isIP(address) === 4) return address;
  if (isIP(address) !== 6) return null;

  let normalized = address.toLowerCase();
  const dottedTail = normalized.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (dottedTail) {
    const octets = dottedTail[1].split(".").map((part) => Number(part));
    if (octets.some((octet) => octet > 255)) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    const prefix = normalized.slice(0, normalized.length - dottedTail[1].length);
    normalized = `${prefix}${high}:${low}`;
  }

  let hextets: string[];
  if (normalized.includes("::")) {
    const halves = normalized.split("::");
    if (halves.length !== 2) return null;
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves[1] ? halves[1].split(":") : [];
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    hextets = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    hextets = normalized.split(":");
    if (hextets.length !== 8) return null;
  }
  if (hextets.some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;

  const expanded = hextets.map((part) => Number.parseInt(part, 16).toString());
  let bestStart = -1;
  let bestLength = 0;
  for (let start = 0; start < expanded.length;) {
    if (expanded[start] !== "0") {
      start += 1;
      continue;
    }
    let end = start;
    while (end < expanded.length && expanded[end] === "0") end += 1;
    if (end - start > bestLength && end - start >= 2) {
      bestStart = start;
      bestLength = end - start;
    }
    start = end;
  }

  const canonicalHextets = hextets.map((part) =>
    Number.parseInt(part, 16).toString(16),
  );
  if (bestStart < 0) return canonicalHextets.join(":");
  const left = canonicalHextets.slice(0, bestStart).join(":");
  const right = canonicalHextets.slice(bestStart + bestLength).join(":");
  if (left && right) return `${left}::${right}`;
  if (left) return `${left}::`;
  if (right) return `::${right}`;
  return "::";
}

export function resolveRequestClientAddress(
  request: Request,
  env: NodeJS.ProcessEnv,
): string {
  if (env.NODE_ENV === "development") return "local-development";

  const clientIpMode = env.CLIENT_IP_MODE?.trim().toLowerCase();
  if (clientIpMode === "vercel") {
    if (env.VERCEL !== "1") {
      throw new ClientIpResolutionError(
        env.VERCEL ? "vercel_mode_outside_vercel" : "vercel_marker_missing",
      );
    }
    const resolved = inspectVercelClientAddress(request.headers);
    if (resolved.address) return resolved.address;
    if (resolved.code) throw new ClientIpResolutionError(resolved.code);
    throw new ClientIpResolutionError("missing_ip_headers");
  }

  if (clientIpMode && clientIpMode !== "reverse-proxy") {
    throw new ClientIpResolutionError("unsupported_client_ip_mode");
  }

  const expectedSecret = env.TRUSTED_PROXY_SECRET?.trim() ?? "";
  const suppliedSecret = request.headers
    .get("x-tokenwise-proxy-auth")?.trim() ?? "";
  if (!expectedSecret) {
    throw new ClientIpResolutionError("missing_proxy_auth");
  }
  if (!suppliedSecret) {
    throw new ClientIpResolutionError("missing_proxy_auth");
  }
  const proxyIpHeader = request.headers.get("x-real-ip");
  if (!proxyIpHeader?.trim()) {
    throw new ClientIpResolutionError("missing_proxy_ip");
  }
  if (!canonicalizeIpAddress(proxyIpHeader)) {
    throw new ClientIpResolutionError("malformed_proxy_ip");
  }
  const address = getTrustedProxyClientAddress(
    request.headers,
    expectedSecret,
  );
  if (!address) throw new ClientIpResolutionError("invalid_proxy_auth");
  return address;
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
