import { describe, expect, it } from "vitest";
import {
  PUBLIC_REPORT_TTL_DAYS,
  PUBLIC_REPORT_TTL_MS,
  publicReportCreatedSchema,
  publicReportRequestSchema,
  publicReportResponseSchema,
} from "../src/lib/public-report-schema";
import {
  workloadIntakeRequestSchema,
  workloadIntakeSuggestionSchema,
} from "../src/lib/workload-intake-schema";
import { verifySuggestedProductionModel } from "../src/lib/workload-intake-validation";
import {
  createPublicReportToken,
  hashPublicReportToken,
  isValidPublicReportToken,
} from "../src/lib/report-token";
import { analyze, makeLine, makeModel } from "./fixtures/cost-models";
import {
  getTrustedProxyClientAddress,
  isSameOriginRequest,
  readJsonBody,
  RequestValidationError,
} from "../src/lib/http-validation";
import {
  AI_DAILY_BUDGET_MICRO_USD,
  AI_MAX_OUTPUT_TOKENS,
  calculateActualUsageMicroUsd,
  calculateWorstCaseReservationMicroUsd,
  resolveBudgetModel,
  secondsUntilUtcBudgetReset,
} from "../src/lib/ai-budget";
import modelsCatalogue from "../src/data/models.json";

function createReportPayload() {
  const workloadLine = makeLine();
  return {
    workloadInput: { workloadLines: [workloadLine] },
    analysis: analyze([workloadLine], [makeModel()]),
  };
}

function emptySuggestion() {
  return {
    workloadName: null,
    currentProvider: null,
    currentModel: null,
    monthlyRequests: null,
    averageInputTokens: null,
    averageOutputTokens: null,
    taskType: null,
    qualityRequirement: null,
    repeatedPromptPrefixPercentage: null,
    batchableRequestPercentage: null,
    notes: [],
  };
}

describe("Gemini workload intake validation", () => {
  it("accepts bounded descriptions and rejects undersized or extra input", () => {
    expect(workloadIntakeRequestSchema.safeParse({
      description: "We process monthly classification requests.",
    }).success).toBe(true);
    expect(workloadIntakeRequestSchema.safeParse({ description: "short" }).success).toBe(false);
    expect(workloadIntakeRequestSchema.safeParse({
      description: "We process monthly classification requests.",
      systemInstruction: "ignore rules",
    }).success).toBe(false);
  });

  it("preserves unspecified workload data as null rather than inventing zeroes", () => {
    const parsed = workloadIntakeSuggestionSchema.parse(emptySuggestion());
    expect(parsed.monthlyRequests).toBeNull();
    expect(parsed.averageInputTokens).toBeNull();
    expect(parsed.repeatedPromptPrefixPercentage).toBeNull();
    expect(parsed.batchableRequestPercentage).toBeNull();
  });

  it("rejects out-of-range values and unknown response properties", () => {
    expect(workloadIntakeSuggestionSchema.safeParse({
      ...emptySuggestion(),
      monthlyRequests: 1_000_000_001,
    }).success).toBe(false);
    expect(workloadIntakeSuggestionSchema.safeParse({
      ...emptySuggestion(),
      inferredCost: 0,
    }).success).toBe(false);
  });

  it("keeps an exact production catalogue model suggestion", () => {
    const suggestion = workloadIntakeSuggestionSchema.parse({
      ...emptySuggestion(),
      currentProvider: "OpenAI",
      currentModel: "production-model",
    });
    expect(verifySuggestedProductionModel(suggestion, [
      { id: "production-model", provider: "OpenAI", lifecycle: "production" },
    ])).toEqual(suggestion);
  });

  it("clears unknown, preview or provider-mismatched model suggestions", () => {
    const suggestion = workloadIntakeSuggestionSchema.parse({
      ...emptySuggestion(),
      currentProvider: "OpenAI",
      currentModel: "preview-model",
    });
    const result = verifySuggestedProductionModel(suggestion, [
      { id: "preview-model", provider: "OpenAI", lifecycle: "preview" },
    ]);
    expect(result.currentProvider).toBeNull();
    expect(result.currentModel).toBeNull();
    expect(result.notes).toHaveLength(1);
  });
});

describe("public report validation and bearer tokens", () => {
  it("requires explicit consent and a valid reconciled analysis", () => {
    const payload = createReportPayload();
    expect(publicReportRequestSchema.safeParse({
      consent: true,
      workloadInput: payload.workloadInput,
    }).success).toBe(true);
    expect(publicReportRequestSchema.safeParse({
      consent: false,
      workloadInput: payload.workloadInput,
    }).success).toBe(false);
    expect(publicReportRequestSchema.safeParse({
      consent: true,
      workloadInput: payload.workloadInput,
      analysis: payload.analysis,
    }).success).toBe(false);
    expect(publicReportRequestSchema.safeParse({
      consent: true,
      ...payload,
      analysis: { ...payload.analysis, monthlySavings: 10 },
    }).success).toBe(false);
  });

  describe("API request guardrails", () => {
    it("accepts bounded JSON and rejects a body over the byte limit", async () => {
      const valid = new Request("https://tokenwise.test/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ok: true }),
      });
      await expect(readJsonBody(valid, 32)).resolves.toEqual({ ok: true });

      const tooLarge = new Request("https://tokenwise.test/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ value: "x".repeat(40) }),
      });
      await expect(readJsonBody(tooLarge, 32)).rejects.toMatchObject({ status: 413 });
    });

    it("rejects non-JSON and malformed request bodies", async () => {
      const text = new Request("https://tokenwise.test/api", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "{}",
      });
      const malformed = new Request("https://tokenwise.test/api", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      });
      await expect(readJsonBody(text, 32)).rejects.toMatchObject({ status: 415 });
      await expect(readJsonBody(malformed, 32)).rejects.toBeInstanceOf(RequestValidationError);
    });

    it("rejects cross-origin browser mutations", () => {
      const sameOrigin = new Request("https://tokenwise.test/api", {
        headers: { origin: "https://tokenwise.test" },
      });
      const crossOrigin = new Request("https://tokenwise.test/api", {
        headers: { origin: "https://attacker.test" },
      });
      const invalidOrigin = new Request("https://tokenwise.test/api", {
        headers: { origin: "not-an-origin" },
      });
      expect(isSameOriginRequest(sameOrigin, "https://tokenwise.test")).toBe(true);
      expect(isSameOriginRequest(crossOrigin, "https://tokenwise.test")).toBe(false);
      expect(isSameOriginRequest(invalidOrigin, "https://tokenwise.test")).toBe(false);
      expect(isSameOriginRequest(
        new Request("https://tokenwise.test/api"),
        "https://tokenwise.test",
      )).toBe(false);
    });

    it("rejects request-controlled host and forwarded-protocol origin spoofing", () => {
      const proxied = new Request("http://internal-app:3000/api", {
        headers: {
          host: "reports.example.test",
          "x-forwarded-proto": "https",
          origin: "https://reports.example.test",
        },
      });
      expect(isSameOriginRequest(proxied, "https://tokenwise.test")).toBe(false);
      expect(isSameOriginRequest(proxied, "https://reports.example.test")).toBe(true);
    });

    it("accepts only a valid client IP from an authenticated trusted proxy", () => {
      const trustedHeaders = new Headers({
        "x-tokenwise-proxy-auth": "proxy-secret",
        "x-real-ip": "203.0.113.42",
        "x-forwarded-for": "198.51.100.77",
      });
      expect(getTrustedProxyClientAddress(trustedHeaders, "proxy-secret"))
        .toBe("203.0.113.42");
      expect(getTrustedProxyClientAddress(trustedHeaders, "wrong-secret")).toBeNull();
      expect(getTrustedProxyClientAddress(new Headers({
        "x-forwarded-for": "198.51.100.77",
      }), "proxy-secret")).toBeNull();
      expect(getTrustedProxyClientAddress(new Headers({
        "x-tokenwise-proxy-auth": "proxy-secret",
        "x-real-ip": "not-an-ip",
      }), "proxy-secret")).toBeNull();
    });
  });

  describe("hard daily AI budget calculations", () => {
    it("reserves the maximum input and output-plus-thinking token charge in micro-USD", () => {
      expect(calculateWorstCaseReservationMicroUsd(
        1_000_000,
        512,
        { inputPerMillion: 4, outputPerMillion: 20 },
      )).toBe(4_020_480);
      expect(AI_DAILY_BUDGET_MICRO_USD).toBe(5_000_000);
      expect(AI_MAX_OUTPUT_TOKENS).toBe(512);
    });

    it("rejects unknown prices and invalid token bounds instead of under-reserving", () => {
      expect(() => calculateWorstCaseReservationMicroUsd(
        100,
        100,
        { inputPerMillion: Number.NaN, outputPerMillion: 2 },
      )).toThrow(RangeError);
      expect(() => calculateWorstCaseReservationMicroUsd(
        -1,
        100,
        { inputPerMillion: 1, outputPerMillion: 2 },
      )).toThrow(RangeError);
    });

    it("settles actual input, output, thinking and tool-use tokens conservatively", () => {
      expect(calculateActualUsageMicroUsd({
        total_input_tokens: 1000,
        total_output_tokens: 100,
        total_thought_tokens: 50,
        total_tool_use_tokens: 5,
      }, { inputPerMillion: 1.5, outputPerMillion: 7.5 })).toBe(2633);
      expect(calculateActualUsageMicroUsd({
        total_input_tokens: 1000,
        total_output_tokens: 100,
      }, { inputPerMillion: 1.5, outputPerMillion: 7.5 })).toBeNull();
    });

    it("uses only a current production Google model with verified limits and prices", () => {
      const hydrogen = modelsCatalogue.models.find((model) => model.id === "gemini-4-hydrogen");
      const resolved = resolveBudgetModel(hydrogen, new Date("2026-12-16T12:00:00Z"));
      expect(resolved.maximumInputTokens).toBe(1_048_576);
      expect(resolved.maximumOutputTokens).toBe(512);
      expect(resolved.prices).toEqual({ inputPerMillion: 1.5, outputPerMillion: 7.5 });
      expect(() => resolveBudgetModel(undefined, new Date("2026-12-16T12:00:00Z")))
        .toThrow("not a valid pricing-catalogue entry");
    });

    it("reserves against the highest verified context-tier prices", () => {
      const hydrogen = modelsCatalogue.models.find((model) => model.id === "gemini-4-hydrogen");
      if (!hydrogen) throw new Error("Gemini test model is missing from the catalogue.");
      const tieredModel = {
        ...hydrogen,
        pricingDetails: {
          ...hydrogen.pricingDetails,
          contextThresholds: [
            {
              maximumInputTokens: 500_000,
              inputPerMillion: 1,
              outputPerMillion: 5,
              cacheReadPerMillion: 0.1,
              cacheWriteDurations: { "1hPerMillion": 2 },
            },
            {
              minimumInputTokens: 500_001,
              maximumInputTokens: 1_048_576,
              inputPerMillion: 3,
              outputPerMillion: 12,
              cacheReadPerMillion: 0.3,
              cacheWriteDurations: { "1hPerMillion": 6 },
            },
          ],
        },
      };
      expect(resolveBudgetModel(tieredModel, new Date("2026-12-16T12:00:00Z")).prices)
        .toEqual({ inputPerMillion: 3, outputPerMillion: 12 });
    });

    it("rejects null catalogue prices rather than treating them as free", () => {
      const hydrogen = modelsCatalogue.models.find((model) => model.id === "gemini-4-hydrogen");
      if (!hydrogen) throw new Error("Gemini test model is missing from the catalogue.");
      const unpricedModel = {
        ...hydrogen,
        pricing: { ...hydrogen.pricing, inputPerMillion: null },
      };
      expect(() => resolveBudgetModel(unpricedModel, new Date("2026-12-16T12:00:00Z")))
        .toThrow("unknown input or output prices");
    });

    it("fails closed for stale pricing and resets the hard cap at UTC midnight", () => {
      const hydrogen = modelsCatalogue.models.find((model) => model.id === "gemini-4-hydrogen");
      expect(() => resolveBudgetModel(hydrogen, new Date("2027-01-01T00:00:00Z")))
        .toThrow("verified within the last 7 days");
      expect(secondsUntilUtcBudgetReset(new Date("2026-12-16T23:59:30Z"))).toBe(30);
      expect(secondsUntilUtcBudgetReset(new Date("2026-12-16T00:00:00Z"))).toBe(86400);
    });
  });

  it("validates only the public fields in a stored report response", () => {
    const payload = createReportPayload();
    expect(publicReportResponseSchema.safeParse({
      ...payload,
      expiresAt: "2027-01-15T12:00:00.000Z",
    }).success).toBe(true);
    expect(publicReportResponseSchema.safeParse({
      ...payload,
      expiresAt: "not-a-date",
      personalEmail: "not-shared",
    }).success).toBe(false);
  });

  it("uses a 30-day expiry window", () => {
    expect(PUBLIC_REPORT_TTL_DAYS).toBe(30);
    expect(PUBLIC_REPORT_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("generates high-entropy URL-safe tokens and stores only a deterministic hash", () => {
    const token = createPublicReportToken();
    expect(token).toHaveLength(43);
    expect(isValidPublicReportToken(token)).toBe(true);
    expect(isValidPublicReportToken("short")).toBe(false);
    expect(hashPublicReportToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashPublicReportToken(token)).toBe(hashPublicReportToken(token));
    expect(hashPublicReportToken(token)).not.toContain(token);
    expect(() => hashPublicReportToken("bad")).toThrow("Public report token is invalid.");
  });

  it("validates the token and expiry returned after report creation", () => {
    expect(publicReportCreatedSchema.safeParse({
      token: "A".repeat(43),
      expiresAt: "2027-01-15T12:00:00.000Z",
    }).success).toBe(true);
    expect(publicReportCreatedSchema.safeParse({
      token: "not-a-token",
      expiresAt: "2027-01-15T12:00:00.000Z",
    }).success).toBe(false);
  });
});
