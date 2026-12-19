import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "./kv";

export interface LimitResult {
  success: boolean;
  /** Unix ms when the caller may retry. */
  reset: number;
}

interface Rule {
  limit: number;
  windowSeconds: number;
}

/**
 * Per-IP limits. Each endpoint gets a burst rule and a daily rule; both must pass.
 * Intake is the only endpoint that spends money, so it is the tightest.
 */
export const RULES = {
  intake: [
    { limit: 5, windowSeconds: 60 },
    { limit: 30, windowSeconds: 86_400 },
  ],
  reports: [
    { limit: 10, windowSeconds: 60 },
    { limit: 100, windowSeconds: 86_400 },
  ],
  leads: [
    { limit: 3, windowSeconds: 60 },
    { limit: 20, windowSeconds: 86_400 },
  ],
} satisfies Record<string, Rule[]>;

export type LimitScope = keyof typeof RULES;

/** Sliding-log limiter for local development and tests. */
export class MemoryLimiter {
  private hits = new Map<string, number[]>();

  constructor(private rule: Rule, private now: () => number = Date.now) {}

  async limit(key: string): Promise<LimitResult> {
    const now = this.now();
    const windowStart = now - this.rule.windowSeconds * 1000;
    const recent = (this.hits.get(key) ?? []).filter((t) => t > windowStart);
    if (recent.length >= this.rule.limit) {
      this.hits.set(key, recent);
      return { success: false, reset: recent[0] + this.rule.windowSeconds * 1000 };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { success: true, reset: now + this.rule.windowSeconds * 1000 };
  }
}

type Limiter = { limit(key: string): Promise<LimitResult> };
const limiters = new Map<LimitScope, Limiter[]>();

function limitersFor(scope: LimitScope): Limiter[] {
  let list = limiters.get(scope);
  if (!list) {
    const redis = getRedis();
    list = RULES[scope].map((rule, i) =>
      redis
        ? new Ratelimit({
            redis,
            prefix: `rl:${scope}:${i}`,
            limiter: Ratelimit.slidingWindow(rule.limit, `${rule.windowSeconds} s`),
          })
        : new MemoryLimiter(rule),
    );
    limiters.set(scope, list);
  }
  return list;
}

export async function checkRateLimit(scope: LimitScope, ip: string): Promise<LimitResult> {
  let latestReset = 0;
  for (const limiter of limitersFor(scope)) {
    const result = await limiter.limit(ip);
    if (!result.success) return result;
    latestReset = Math.max(latestReset, result.reset);
  }
  return { success: true, reset: latestReset };
}
