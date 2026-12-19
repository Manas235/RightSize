import { describe, expect, it } from "vitest";
import { BudgetExceededError, DailyBudget } from "@/lib/server/budget";
import { BadJsonError, PayloadTooLargeError, clientIp, readJson } from "@/lib/server/http";
import { MemoryKeyValue } from "@/lib/server/kv";
import { MemoryLimiter } from "@/lib/server/rate-limit";
import { REPORT_ID_PATTERN, newReportId } from "@/lib/server/reports";
import { leadRequestSchema } from "@/lib/leads/schema";
import { newLine } from "@/lib/workload/schema";

describe("DailyBudget", () => {
  const day = (d: string) => () => new Date(`${d}T12:00:00Z`);

  it("reserves, then settles to the real cost", async () => {
    const budget = new DailyBudget(new MemoryKeyValue(), 5, day("2026-12-18"));
    const r = await budget.reserve(0.3);
    expect(await budget.spentUsd()).toBeCloseTo(0.3, 6);
    await budget.settle(r, 0.02);
    expect(await budget.spentUsd()).toBeCloseTo(0.02, 6);
  });

  it("refuses past the cap and gives the reservation back", async () => {
    const budget = new DailyBudget(new MemoryKeyValue(), 1, day("2026-12-18"));
    await budget.reserve(0.8);
    await expect(budget.reserve(0.3)).rejects.toBeInstanceOf(BudgetExceededError);
    expect(await budget.spentUsd()).toBeCloseTo(0.8, 6);
  });

  it("never lets concurrent requests overshoot the cap together", async () => {
    const budget = new DailyBudget(new MemoryKeyValue(), 1, day("2026-12-18"));
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => budget.reserve(0.3)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect(await budget.spentUsd()).toBeLessThanOrEqual(1);
  });

  it("starts a fresh counter each UTC day", async () => {
    const kv = new MemoryKeyValue();
    await new DailyBudget(kv, 1, day("2026-12-18")).reserve(0.9);
    await expect(new DailyBudget(kv, 1, day("2026-12-19")).reserve(0.9)).resolves.toBeDefined();
  });
});

describe("MemoryLimiter", () => {
  it("allows the limit, blocks the next, and recovers after the window", async () => {
    let now = 0;
    const limiter = new MemoryLimiter({ limit: 3, windowSeconds: 60 }, () => now);
    for (let i = 0; i < 3; i++) expect((await limiter.limit("ip")).success).toBe(true);
    expect((await limiter.limit("ip")).success).toBe(false);
    expect((await limiter.limit("other-ip")).success).toBe(true);
    now = 61_000;
    expect((await limiter.limit("ip")).success).toBe(true);
  });
});

describe("http helpers", () => {
  it("prefers the platform's x-real-ip over x-forwarded-for", () => {
    const req = new Request("http://x", { headers: { "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2, 3.3.3.3" } });
    expect(clientIp(req)).toBe("1.1.1.1");
    expect(clientIp(new Request("http://x", { headers: { "x-forwarded-for": "2.2.2.2, 3.3.3.3" } }))).toBe("2.2.2.2");
  });

  it("refuses oversized and malformed bodies", async () => {
    const big = new Request("http://x", { method: "POST", body: JSON.stringify({ a: "x".repeat(2_000) }) });
    await expect(readJson(big, 1_000)).rejects.toBeInstanceOf(PayloadTooLargeError);
    const bad = new Request("http://x", { method: "POST", body: "{nope" });
    await expect(readJson(bad, 1_000)).rejects.toBeInstanceOf(BadJsonError);
  });
});

describe("report ids", () => {
  it("are 12 unambiguous characters and don't repeat", () => {
    const ids = Array.from({ length: 2_000 }, newReportId);
    for (const id of ids) expect(id).toMatch(REPORT_ID_PATTERN);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("lead requests", () => {
  const workload = { lines: [newLine("a", { modelId: "claude-haiku-5-5" })], sameProviderOnly: false };

  it("accepts a valid lead and rejects a bad email", () => {
    expect(leadRequestSchema.safeParse({ kind: "save_report", email: "a@b.co", workload }).success).toBe(true);
    expect(leadRequestSchema.safeParse({ kind: "save_report", email: "not-an-email", workload }).success).toBe(false);
  });

  it("rejects unknown kinds and invalid workloads", () => {
    expect(leadRequestSchema.safeParse({ kind: "spam", email: "a@b.co", workload }).success).toBe(false);
    const broken = { ...workload, lines: [{ ...workload.lines[0], monthlyRequests: -1 }] };
    expect(leadRequestSchema.safeParse({ kind: "save_report", email: "a@b.co", workload: broken }).success).toBe(false);
  });
});
