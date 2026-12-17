export function boundedRetryAfterSeconds(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.ceil(value)) : 1;
}

export function isRequestWithinLimit(requestCount: number, limit: number): boolean {
  return Number.isSafeInteger(requestCount) &&
    Number.isSafeInteger(limit) &&
    requestCount >= 0 &&
    limit > 0 &&
    requestCount <= limit;
}

export function safeRateLimitDiagnostic(
  code: string,
  scope: string,
  mode: string,
) {
  const allowedModes = [
    "vercel",
    "reverse-proxy",
    "default-reverse-proxy",
  ];

  return {
    code,
    scope,
    mode: allowedModes.includes(mode) ? mode : "unknown",
  };
}