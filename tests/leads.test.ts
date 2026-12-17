import { describe, expect, it } from "vitest";
import {
  isLeadDuplicateDatabaseError,
  isCtaEligibleForSavings,
  leadRequestSchema,
  normalizeLeadEmail,
} from "../src/lib/lead-schema";
import { deliverLeadEmail } from "../src/lib/server/lead-email";

const workloadInput = {
  workloadLines: [{
    id: "workload-1",
    workloadName: "Support triage",
    currentProvider: "OpenAI",
    currentModel: "gpt-6-luna",
    monthlyRequests: 100,
    averageInputTokens: 100,
    averageOutputTokens: 50,
    taskType: "classification-extraction",
    qualityRequirement: "cheapest-that-works",
    repeatedPromptPrefixPercentage: 10,
    batchableRequestPercentage: 20,
  }],
};

describe("lead capture validation", () => {
  it("accepts valid lead fields and explicit consent", () => {
    expect(leadRequestSchema.safeParse({
      email: "person@example.com",
      company: "Example",
      role: "Engineering",
      monthlySpendBand: "1k-10k",
      consent: true,
      reportConsent: true,
      ctaType: "meterline-consultation",
      workloadInput,
    }).success).toBe(true);
  });

  it("rejects invalid email, missing consent and unknown fields", () => {
    expect(leadRequestSchema.safeParse({
      email: "not-an-email",
      consent: true,
      reportConsent: true,
      ctaType: "price-drop",
      workloadInput,
    }).success).toBe(false);
    expect(leadRequestSchema.safeParse({
      email: "person@example.com",
      consent: false,
      reportConsent: true,
      ctaType: "price-drop",
      workloadInput,
    }).success).toBe(false);
    expect(leadRequestSchema.safeParse({
      email: "person@example.com",
      consent: true,
      reportConsent: true,
      ctaType: "price-drop",
      workloadInput,
      unexpected: true,
    }).success).toBe(false);
  });

  it("normalizes email for duplicate protection", () => {
    expect(normalizeLeadEmail("  Person@Example.COM ")).toBe("person@example.com");
  });

  it("recognizes a database unique-constraint duplicate", () => {
    expect(isLeadDuplicateDatabaseError({ code: "23505" })).toBe(true);
    expect(isLeadDuplicateDatabaseError({ code: "23503" })).toBe(false);
  });

  it("derives CTA eligibility from server-calculated savings thresholds", () => {
    expect(isCtaEligibleForSavings("meterline-consultation", 1000)).toBe(false);
    expect(isCtaEligibleForSavings("meterline-consultation", 1000.01)).toBe(true);
    expect(isCtaEligibleForSavings("price-drop", 49.99)).toBe(true);
    expect(isCtaEligibleForSavings("price-drop", 50)).toBe(false);
  });
});

describe("lead transactional email", () => {
  it("returns delivered status only when the provider accepts the send", async () => {
    const result = await deliverLeadEmail({
      email: "person@example.com",
      ctaType: "price-drop",
      reportUrl: "https://example.test/reports/token",
    }, async () => ({ data: { id: "message-id" } }), "TokenWise <reports@example.test>");
    expect(result).toEqual({ delivered: true });
  });

  it("keeps email failure separate and does not claim delivery", async () => {
    const rejected = await deliverLeadEmail({
      email: "person@example.com",
      ctaType: "meterline-consultation",
      reportUrl: "https://example.test/reports/token",
    }, async () => ({ error: new Error("provider failure") }), "TokenWise <reports@example.test>");
    expect(rejected.delivered).toBe(false);

    const thrown = await deliverLeadEmail({
      email: "person@example.com",
      ctaType: "meterline-consultation",
      reportUrl: "https://example.test/reports/token",
    }, async () => { throw new Error("network failure"); }, "TokenWise <reports@example.test>");
    expect(thrown.delivered).toBe(false);
  });
});
