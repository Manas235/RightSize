import "server-only";

import { Redis } from "@upstash/redis";
import { env } from "./env";

/**
 * The few key-value operations we need: an atomic counter (daily LLM spend) and a
 * TTL'd JSON cache (intake responses). Upstash in production; an in-process map
 * for local development and tests, so the app runs with zero configuration.
 */
export interface KeyValue {
  incrBy(key: string, amount: number, ttlSeconds: number): Promise<number>;
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown, ttlSeconds: number): Promise<void>;
}

export class MemoryKeyValue implements KeyValue {
  private store = new Map<string, { value: unknown; expiresAt: number }>();

  private live(key: string) {
    const entry = this.store.get(key);
    if (entry && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry;
  }

  async incrBy(key: string, amount: number, ttlSeconds: number) {
    const current = Number(this.live(key)?.value ?? 0);
    const next = current + amount;
    this.store.set(key, { value: next, expiresAt: Date.now() + ttlSeconds * 1000 });
    return next;
  }

  async getJson<T>(key: string) {
    return (this.live(key)?.value as T | undefined) ?? null;
  }

  async setJson(key: string, value: unknown, ttlSeconds: number) {
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
}

class UpstashKeyValue implements KeyValue {
  constructor(private redis: Redis) {}

  async incrBy(key: string, amount: number, ttlSeconds: number) {
    const [value] = await this.redis.pipeline().incrby(key, amount).expire(key, ttlSeconds).exec<[number, number]>();
    return value;
  }

  async getJson<T>(key: string) {
    return (await this.redis.get<T>(key)) ?? null;
  }

  async setJson(key: string, value: unknown, ttlSeconds: number) {
    await this.redis.set(key, value, { ex: ttlSeconds });
  }
}

let redis: Redis | null | undefined;
let kv: KeyValue | undefined;

export function getRedis(): Redis | null {
  if (redis === undefined) {
    const url = env.redisUrl();
    const token = env.redisToken();
    redis = url && token ? new Redis({ url, token }) : null;
  }
  return redis;
}

export function getKeyValue(): KeyValue {
  if (!kv) {
    const client = getRedis();
    if (!client && env.isProduction()) {
      console.warn("[kv] UPSTASH_REDIS_REST_URL not set: using in-memory store (not shared across instances)");
    }
    kv = client ? new UpstashKeyValue(client) : new MemoryKeyValue();
  }
  return kv;
}
