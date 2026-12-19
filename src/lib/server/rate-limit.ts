import "server-only";

import { createHmac } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";
import { getRedis } from "./kv";
import { getSupabase } from "./supabase";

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

class SupabaseLimiter {
  constructor(
    private db: SupabaseClient,
    private prefix: string,
    private rule: Rule,
  ) {}

  async limit(key: string): Promise<LimitResult> {
    const keyHash = createHmac("sha256", env.rateLimitSecret())
      .update(`${this.prefix}:${key}`)
      .digest("hex");
    const { data, error } = await this.db.rpc("consume_rate_limit", {
      p_key_hash: keyHash,
      p_limit: this.rule.limit,
      p_window_seconds: this.rule.windowSeconds,
    });
    if (error) {
      console.error("[rate-limit] supabase RPC failed", error.message);
      return { success: false, reset: Date.now() + 60_000 };
    }
    const row = Array.isArray(data) ? data[0] : data;
    const allowed = Boolean(row?.allowed);
    const retryAfter = Number(row?.retry_after_seconds ?? this.rule.windowSeconds);
    return {
      success: allowed,
      reset: Date.now() + Math.max(1, retryAfter) * 1000,
    };
  }
}

type Limiter = { limit(key: string): Promise<LimitResult> };
const limiters = new Map<LimitScope, Limiter[]>();

function limitersFor(scope: LimitScope): Limiter[] {
  let list = limiters.get(scope);
  if (!list) {
    const redis = getRedis();
    const supabase = redis ? null : getSupabase();
    list = RULES[scope].map((rule, i) =>
      redis
        ? new Ratelimit({
            redis,
            prefix: `rl:${scope}:${i}`,
            limiter: Ratelimit.slidingWindow(rule.limit, `${rule.windowSeconds} s`),
          })
        : supabase
          ? new SupabaseLimiter(supabase, `rl:${scope}:${i}`, rule)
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
