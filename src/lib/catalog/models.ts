import type { ProviderId } from "./providers";

/** USD per 1M tokens. */
export interface Rates {
  input: number;
  output: number;
  /** Price of a prefix token served from cache. */
  cacheRead?: number;
  /** Price of a prefix token written to cache (a miss that populates it). */
  cacheWrite?: number;
}

export interface CachingRules {
  /**
   * automatic: the provider caches without any code change, so the user's current
   * bill already reflects it. explicit: the user must opt in (e.g. cache_control).
   */
  mode: "automatic" | "explicit";
  minPrefixTokens: number;
  /** How long an unused prefix stays cached. Reads refresh it on every provider we list. */
  ttlMinutes: number;
  /** Fields we could not find on an official page and had to assume. */
  assumed: string[];
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  name: string;
  /** Exact API model id where the provider publishes one. */
  apiId: string | null;
  size: "flagship" | "mid" | "small";
  openWeight: boolean;
  standard: Rates;
  /** Some providers charge more once a single prompt crosses a size threshold. */
  longContext?: { aboveInputTokens: number; rates: Rates };
  batch?: { kind: "batch-api" | "off-peak"; rates: Rates };
  caching?: CachingRules;
  /** Max input + output tokens per request. null = not published. */
  contextWindow: number | null;
  notes: string[];
}

/**
 * DeepSeek bills peak hours (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri = 35 of 168
 * weekly hours) at 2x the off-peak price. With traffic spread evenly across the
 * week, the effective "standard" price is off-peak * (1 + 35/168).
 */
export const DEEPSEEK_PEAK_SHARE = 35 / 168;
const deepseekBlend = (offPeak: number) => offPeak * (1 + DEEPSEEK_PEAK_SHARE);

const OPENAI_CACHE: CachingRules = { mode: "automatic", minPrefixTokens: 1024, ttlMinutes: 30, assumed: [] };
const ANTHROPIC_CACHE: CachingRules = { mode: "explicit", minPrefixTokens: 512, ttlMinutes: 5, assumed: [] };
const GEMINI4_CACHE: CachingRules = {
  mode: "automatic",
  minPrefixTokens: 4096,
  ttlMinutes: 5,
  assumed: ["ttlMinutes (implicit-cache lifetime is not published; 5 min is our conservative guess)"],
};

export const MODELS: ModelSpec[] = [
  // ---------------------------------------------------------------- OpenAI
  {
    id: "gpt-6.3-astra", provider: "openai", name: "GPT-6.3 Astra", apiId: "gpt-6.3-astra",
    size: "flagship", openWeight: false,
    standard: { input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10 },
    longContext: { aboveInputTokens: 272_000, rates: { input: 16, output: 60, cacheRead: 0.8, cacheWrite: 20 } },
    batch: { kind: "batch-api", rates: { input: 4, output: 20 } },
    caching: OPENAI_CACHE, contextWindow: null, notes: [],
  },
  {
    id: "gpt-6.2-sol", provider: "openai", name: "GPT-6.2 Sol", apiId: "gpt-6.2-sol",
    size: "mid", openWeight: false,
    standard: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    longContext: { aboveInputTokens: 272_000, rates: { input: 4, output: 15, cacheRead: 0.2, cacheWrite: 5 } },
    batch: { kind: "batch-api", rates: { input: 1, output: 5 } },
    caching: OPENAI_CACHE, contextWindow: null, notes: [],
  },
  {
    id: "gpt-6-luna", provider: "openai", name: "GPT-6 Luna", apiId: "gpt-6-luna",
    size: "small", openWeight: false,
    standard: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    longContext: { aboveInputTokens: 272_000, rates: { input: 0.2, output: 0.75, cacheRead: 0.02, cacheWrite: 0.25 } },
    batch: { kind: "batch-api", rates: { input: 0.05, output: 0.25 } },
    caching: OPENAI_CACHE, contextWindow: null, notes: [],
  },
  // ------------------------------------------------------------- Anthropic
  {
    id: "claude-fable-5-2", provider: "anthropic", name: "Claude Fable 5.2", apiId: "claude-fable-5-2",
    size: "flagship", openWeight: false,
    standard: { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 },
    batch: { kind: "batch-api", rates: { input: 4, output: 20 } },
    caching: ANTHROPIC_CACHE, contextWindow: 1_000_000, notes: [],
  },
  {
    id: "claude-opus-5-5", provider: "anthropic", name: "Claude Opus 5.5", apiId: "claude-opus-5-5",
    size: "flagship", openWeight: false,
    standard: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
    batch: { kind: "batch-api", rates: { input: 2, output: 10 } },
    caching: ANTHROPIC_CACHE, contextWindow: 1_000_000, notes: [],
  },
  {
    id: "claude-sonnet-5-5", provider: "anthropic", name: "Claude Sonnet 5.5", apiId: "claude-sonnet-5-5",
    size: "mid", openWeight: false,
    standard: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    batch: { kind: "batch-api", rates: { input: 1, output: 5 } },
    caching: ANTHROPIC_CACHE, contextWindow: 1_000_000, notes: [],
  },
  {
    id: "claude-haiku-5-5", provider: "anthropic", name: "Claude Haiku 5.5", apiId: "claude-haiku-5-5",
    size: "small", openWeight: false,
    standard: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    longContext: { aboveInputTokens: 100_000, rates: { input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 } },
    batch: { kind: "batch-api", rates: { input: 0.05, output: 0.25 } },
    caching: ANTHROPIC_CACHE, contextWindow: 1_000_000, notes: [],
  },
  // ---------------------------------------------------------------- Google
  {
    id: "gemini-4-carbon", provider: "google", name: "Gemini 4 Carbon", apiId: "gemini-4-carbon",
    size: "flagship", openWeight: false,
    standard: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 4 },
    batch: { kind: "batch-api", rates: { input: 2, output: 10 } },
    caching: GEMINI4_CACHE, contextWindow: 1_000_000,
    notes: ["From 2027-01-12 Gemini 4 cache writes cost 1.25x input; this catalogue uses today's price."],
  },
  {
    id: "gemini-4-neon", provider: "google", name: "Gemini 4 Neon", apiId: "gemini-4-neon",
    size: "flagship", openWeight: false,
    standard: { input: 3, output: 15, cacheRead: 0.15, cacheWrite: 3 },
    batch: { kind: "batch-api", rates: { input: 1.5, output: 7.5 } },
    caching: GEMINI4_CACHE, contextWindow: 1_000_000,
    notes: ["From 2027-01-12 Gemini 4 cache writes cost 1.25x input; this catalogue uses today's price."],
  },
  {
    id: "gemini-4-hydrogen", provider: "google", name: "Gemini 4 Hydrogen", apiId: "gemini-4-hydrogen",
    size: "mid", openWeight: false,
    standard: { input: 1.5, output: 7.5, cacheRead: 0.075, cacheWrite: 1.5 },
    batch: { kind: "batch-api", rates: { input: 0.75, output: 3.75 } },
    caching: GEMINI4_CACHE, contextWindow: 1_000_000,
    notes: ["From 2027-01-12 Gemini 4 cache writes cost 1.25x input; this catalogue uses today's price."],
  },
  {
    id: "gemini-3.5-flash-lite", provider: "google", name: "Gemini 3.5 Flash-Lite", apiId: "gemini-3.5-flash-lite",
    size: "small", openWeight: false,
    standard: { input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.3 },
    batch: { kind: "batch-api", rates: { input: 0.15, output: 1.25 } },
    caching: {
      mode: "automatic", minPrefixTokens: 4096, ttlMinutes: 5,
      assumed: ["minPrefixTokens (not published for this model; we use the Gemini 4 minimum)", "ttlMinutes"],
    },
    contextWindow: null, notes: [],
  },
  // --------------------------------------------------------------- Mistral
  {
    id: "mistral-large-4", provider: "mistral", name: "Mistral Large 4", apiId: "mistral-large-4-0",
    size: "flagship", openWeight: false,
    standard: { input: 0.7, output: 2.1, cacheRead: 0.07, cacheWrite: 0.7 },
    batch: { kind: "batch-api", rates: { input: 0.35, output: 1.05 } },
    caching: {
      mode: "automatic", minPrefixTokens: 1024, ttlMinutes: 5,
      assumed: ["mode", "minPrefixTokens", "ttlMinutes", "cacheWrite (assumed billed at the normal input price)"],
    },
    contextWindow: 1_000_000, notes: ["Batch price = the 50% batch discount stated on mistral.ai/pricing."],
  },
  {
    id: "mistral-small-4", provider: "mistral", name: "Mistral Small 4", apiId: "mistral-small-4-0-26-03",
    size: "mid", openWeight: true,
    standard: { input: 0.15, output: 0.6 },
    batch: { kind: "batch-api", rates: { input: 0.075, output: 0.3 } },
    contextWindow: 256_000, notes: ["Apache 2.0 weights. No cached-input price is published, so no caching is modelled."],
  },
  {
    id: "ministral-3-3b", provider: "mistral", name: "Ministral 3 3B", apiId: null,
    size: "small", openWeight: true,
    standard: { input: 0.1, output: 0.1 },
    batch: { kind: "batch-api", rates: { input: 0.05, output: 0.05 } },
    contextWindow: null, notes: ["API id not shown on the pricing page (docs slug: ministral-3-3b-25-12)."],
  },
  // -------------------------------------------------------------- DeepSeek
  {
    id: "deepseek-v4-pro", provider: "deepseek", name: "DeepSeek V4 Pro", apiId: "deepseek-v4-pro",
    size: "flagship", openWeight: true,
    standard: { input: deepseekBlend(0.66), output: deepseekBlend(1.98), cacheRead: deepseekBlend(0.022), cacheWrite: deepseekBlend(0.66) },
    batch: { kind: "off-peak", rates: { input: 0.66, output: 1.98 } },
    caching: {
      mode: "automatic", minPrefixTokens: 1024, ttlMinutes: 5,
      assumed: ["minPrefixTokens (not published)", "ttlMinutes (disk cache is best-effort; 5 min is conservative)"],
    },
    contextWindow: 1_000_000, notes: ["Standard price blends peak (2x) and off-peak hours; see DEEPSEEK_PEAK_SHARE."],
  },
  {
    id: "deepseek-flash", provider: "deepseek", name: "DeepSeek V4.1 Flash", apiId: "deepseek-flash",
    size: "small", openWeight: true,
    standard: { input: deepseekBlend(0.15), output: deepseekBlend(0.6), cacheRead: deepseekBlend(0.003), cacheWrite: deepseekBlend(0.15) },
    batch: { kind: "off-peak", rates: { input: 0.15, output: 0.6 } },
    caching: {
      mode: "automatic", minPrefixTokens: 1024, ttlMinutes: 5,
      assumed: ["minPrefixTokens (not published)", "ttlMinutes (disk cache is best-effort; 5 min is conservative)"],
    },
    contextWindow: 1_000_000, notes: ["Standard price blends peak (2x) and off-peak hours; see DEEPSEEK_PEAK_SHARE."],
  },
  // ------------------------------------------------------------------ Groq
  {
    id: "groq-gpt-oss-120b", provider: "groq", name: "gpt-oss-120b (Groq)", apiId: "openai/gpt-oss-120b",
    size: "flagship", openWeight: true,
    standard: { input: 0.33, output: 0.71 },
    contextWindow: 131_072, notes: ["Llama models on Groq are 'contact sales' with no public price, so they are excluded."],
  },
  {
    id: "groq-gpt-oss-20b", provider: "groq", name: "gpt-oss-20b (Groq)", apiId: "openai/gpt-oss-20b",
    size: "small", openWeight: true,
    standard: { input: 0.17, output: 0.36 },
    contextWindow: 131_072, notes: [],
  },
  // -------------------------------------------------------------- Together
  {
    id: "together-qwen4-max", provider: "together", name: "Qwen4 Max (Together)", apiId: null,
    size: "flagship", openWeight: true,
    standard: { input: 1.5, output: 4.5, cacheRead: 0.075, cacheWrite: 1.5 },
    caching: {
      mode: "automatic", minPrefixTokens: 1024, ttlMinutes: 5,
      assumed: ["mode", "minPrefixTokens", "ttlMinutes", "cacheWrite"],
    },
    contextWindow: null, notes: ["Together's pricing page shows page slugs, not API ids (slug: qwen4-max)."],
  },
  {
    id: "together-deepseek-v4-1-flash", provider: "together", name: "DeepSeek V4.1 Flash (Together)", apiId: null,
    size: "mid", openWeight: true,
    standard: { input: 0.24, output: 0.96, cacheRead: 0.0048, cacheWrite: 0.24 },
    caching: {
      mode: "automatic", minPrefixTokens: 1024, ttlMinutes: 5,
      assumed: ["mode", "minPrefixTokens", "ttlMinutes", "cacheWrite"],
    },
    contextWindow: null, notes: ["Slug: deepseek-v4-1-flash-1214."],
  },
  {
    id: "together-qwen3-5-9b", provider: "together", name: "Qwen3.5 9B (Together)", apiId: null,
    size: "small", openWeight: true,
    standard: { input: 0.17, output: 0.25 },
    contextWindow: null, notes: ["Slug: qwen3-5-9b."],
  },
];

/** Used when a provider does not publish a context window. Deliberately small. */
export const UNKNOWN_CONTEXT_WINDOW = 32_768;

export const CATALOG_VERSION = "2026-12-18";

const BY_ID = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id: string): ModelSpec {
  const model = BY_ID.get(id);
  if (!model) throw new Error(`Unknown model id: ${id}`);
  return model;
}

export function findModel(id: string): ModelSpec | undefined {
  return BY_ID.get(id);
}

export const MODEL_IDS = MODELS.map((m) => m.id) as [string, ...string[]];
