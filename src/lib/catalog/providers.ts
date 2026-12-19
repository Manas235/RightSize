export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "together",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface Provider {
  id: ProviderId;
  name: string;
  /** Official pricing page every price for this provider traces back to. */
  pricingUrl: string;
  /** Extra official pages used for caching / batch rules. */
  docsUrls: string[];
  checkedOn: string;
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    docsUrls: ["https://developers.openai.com/api/docs/guides/prompt-caching"],
    checkedOn: "2026-12-18",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    docsUrls: ["https://platform.claude.com/docs/en/build-with-claude/prompt-caching"],
    checkedOn: "2026-12-18",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    docsUrls: ["https://ai.google.dev/gemini-api/docs/caching"],
    checkedOn: "2026-12-18",
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    docsUrls: ["https://mistral.ai/pricing"],
    checkedOn: "2026-12-18",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    docsUrls: ["https://api-docs.deepseek.com/guides/kv_cache"],
    checkedOn: "2026-12-18",
  },
  groq: {
    id: "groq",
    name: "Groq",
    pricingUrl: "https://console.groq.com/docs/models",
    docsUrls: ["https://groq.com/pricing"],
    checkedOn: "2026-12-18",
  },
  together: {
    id: "together",
    name: "Together AI",
    pricingUrl: "https://www.together.ai/pricing",
    docsUrls: [],
    checkedOn: "2026-12-18",
  },
};
