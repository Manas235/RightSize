# Pricing sources

Every price the cost engine uses, generated from `src/lib/catalog/models.ts` (catalogue version 2026-12-18).
`tests/docs.test.ts` fails if this file and the catalogue disagree; regenerate with `npm run docs:generate`.
All prices are USD per 1M tokens, standard (non-priority) tier, as listed on the official page on the date shown.

## OpenAI
- GPT-6.3 Astra (`gpt-6.3-astra`): input $8 / output $40 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
  - Above 272,000 input tokens: input $16 / output $60 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 30 min lifetime): write $10 / read $0.4 per 1M tokens -- https://developers.openai.com/api/docs/guides/prompt-caching -- checked 2026-12-18
  - Batch API: input $4 / output $20 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2 / output $10 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
  - Above 272,000 input tokens: input $4 / output $15 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 30 min lifetime): write $2.5 / read $0.1 per 1M tokens -- https://developers.openai.com/api/docs/guides/prompt-caching -- checked 2026-12-18
  - Batch API: input $1 / output $5 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
- GPT-6 Luna (`gpt-6-luna`): input $0.1 / output $0.5 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
  - Above 272,000 input tokens: input $0.2 / output $0.75 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 30 min lifetime): write $0.125 / read $0.01 per 1M tokens -- https://developers.openai.com/api/docs/guides/prompt-caching -- checked 2026-12-18
  - Batch API: input $0.05 / output $0.25 per 1M tokens -- https://developers.openai.com/api/docs/pricing -- checked 2026-12-18
- Caching / batch rules: https://developers.openai.com/api/docs/guides/prompt-caching -- checked 2026-12-18

## Anthropic
- Claude Fable 5.2 (`claude-fable-5-2`): input $8 / output $40 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
  - Prompt caching (explicit opt-in, min 512 tokens, 5 min lifetime): write $10 / read $0.2 per 1M tokens -- https://platform.claude.com/docs/en/build-with-claude/prompt-caching -- checked 2026-12-18
  - Batch API: input $4 / output $20 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
- Claude Opus 5.5 (`claude-opus-5-5`): input $4 / output $20 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
  - Prompt caching (explicit opt-in, min 512 tokens, 5 min lifetime): write $5 / read $0.2 per 1M tokens -- https://platform.claude.com/docs/en/build-with-claude/prompt-caching -- checked 2026-12-18
  - Batch API: input $2 / output $10 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2 / output $10 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
  - Prompt caching (explicit opt-in, min 512 tokens, 5 min lifetime): write $2.5 / read $0.1 per 1M tokens -- https://platform.claude.com/docs/en/build-with-claude/prompt-caching -- checked 2026-12-18
  - Batch API: input $1 / output $5 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.1 / output $0.5 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
  - Above 100,000 input tokens: input $0.5 / output $2.5 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
  - Prompt caching (explicit opt-in, min 512 tokens, 5 min lifetime): write $0.125 / read $0.01 per 1M tokens -- https://platform.claude.com/docs/en/build-with-claude/prompt-caching -- checked 2026-12-18
  - Batch API: input $0.05 / output $0.25 per 1M tokens -- https://platform.claude.com/docs/en/about-claude/pricing -- checked 2026-12-18
- Caching / batch rules: https://platform.claude.com/docs/en/build-with-claude/prompt-caching -- checked 2026-12-18

## Google Gemini
- Gemini 4 Carbon (`gemini-4-carbon`): input $4 / output $20 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 4096 tokens, 5 min lifetime): write $4 / read $0.2 per 1M tokens -- https://ai.google.dev/gemini-api/docs/caching -- checked 2026-12-18
    - Assumed, not published: ttlMinutes (implicit-cache lifetime is not published; 5 min is our conservative guess)
  - Batch API: input $2 / output $10 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Note: From 2027-01-12 Gemini 4 cache writes cost 1.25x input; this catalogue uses today's price.
- Gemini 4 Neon (`gemini-4-neon`): input $3 / output $15 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 4096 tokens, 5 min lifetime): write $3 / read $0.15 per 1M tokens -- https://ai.google.dev/gemini-api/docs/caching -- checked 2026-12-18
    - Assumed, not published: ttlMinutes (implicit-cache lifetime is not published; 5 min is our conservative guess)
  - Batch API: input $1.5 / output $7.5 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Note: From 2027-01-12 Gemini 4 cache writes cost 1.25x input; this catalogue uses today's price.
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.5 / output $7.5 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 4096 tokens, 5 min lifetime): write $1.5 / read $0.075 per 1M tokens -- https://ai.google.dev/gemini-api/docs/caching -- checked 2026-12-18
    - Assumed, not published: ttlMinutes (implicit-cache lifetime is not published; 5 min is our conservative guess)
  - Batch API: input $0.75 / output $3.75 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Note: From 2027-01-12 Gemini 4 cache writes cost 1.25x input; this catalogue uses today's price.
- Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`): input $0.3 / output $2.5 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 4096 tokens, 5 min lifetime): write $0.3 / read $0.03 per 1M tokens -- https://ai.google.dev/gemini-api/docs/caching -- checked 2026-12-18
    - Assumed, not published: minPrefixTokens (not published for this model; we use the Gemini 4 minimum)
    - Assumed, not published: ttlMinutes
  - Batch API: input $0.15 / output $1.25 per 1M tokens -- https://ai.google.dev/gemini-api/docs/pricing -- checked 2026-12-18
- Caching / batch rules: https://ai.google.dev/gemini-api/docs/caching -- checked 2026-12-18

## Mistral
- Mistral Large 4 (`mistral-large-4-0`): input $0.7 / output $2.1 per 1M tokens -- https://docs.mistral.ai/inference/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 5 min lifetime): write $0.7 / read $0.07 per 1M tokens -- https://mistral.ai/pricing -- checked 2026-12-18
    - Assumed, not published: mode
    - Assumed, not published: minPrefixTokens
    - Assumed, not published: ttlMinutes
    - Assumed, not published: cacheWrite (assumed billed at the normal input price)
  - Batch API: input $0.35 / output $1.05 per 1M tokens -- https://docs.mistral.ai/inference/pricing -- checked 2026-12-18
  - Note: Batch price = the 50% batch discount stated on mistral.ai/pricing.
- Mistral Small 4 (`mistral-small-4-0-26-03`): input $0.15 / output $0.6 per 1M tokens -- https://docs.mistral.ai/inference/pricing -- checked 2026-12-18
  - Batch API: input $0.075 / output $0.3 per 1M tokens -- https://docs.mistral.ai/inference/pricing -- checked 2026-12-18
  - Note: Apache 2.0 weights. No cached-input price is published, so no caching is modelled.
- Ministral 3 3B (`no public API id`): input $0.1 / output $0.1 per 1M tokens -- https://docs.mistral.ai/inference/pricing -- checked 2026-12-18
  - Batch API: input $0.05 / output $0.05 per 1M tokens -- https://docs.mistral.ai/inference/pricing -- checked 2026-12-18
  - Note: API id not shown on the pricing page (docs slug: ministral-3-3b-25-12).
- Caching / batch rules: https://mistral.ai/pricing -- checked 2026-12-18

## DeepSeek
- DeepSeek V4 Pro (`deepseek-v4-pro`): input $0.66 / output $1.98 per 1M tokens off-peak, 2x at peak; engine uses the blend input $0.7975 / output $2.3925 (peak share 35/168 = 20.8%) -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 5 min lifetime): write $0.7975 / read $0.0266 per 1M tokens -- https://api-docs.deepseek.com/guides/kv_cache -- checked 2026-12-18
    - Assumed, not published: minPrefixTokens (not published)
    - Assumed, not published: ttlMinutes (disk cache is best-effort; 5 min is conservative)
  - Note: Standard price blends peak (2x) and off-peak hours; see DEEPSEEK_PEAK_SHARE.
- DeepSeek V4.1 Flash (`deepseek-flash`): input $0.15 / output $0.6 per 1M tokens off-peak, 2x at peak; engine uses the blend input $0.1812 / output $0.725 (peak share 35/168 = 20.8%) -- https://api-docs.deepseek.com/quick_start/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 5 min lifetime): write $0.1812 / read $0.0036 per 1M tokens -- https://api-docs.deepseek.com/guides/kv_cache -- checked 2026-12-18
    - Assumed, not published: minPrefixTokens (not published)
    - Assumed, not published: ttlMinutes (disk cache is best-effort; 5 min is conservative)
  - Note: Standard price blends peak (2x) and off-peak hours; see DEEPSEEK_PEAK_SHARE.
- Caching / batch rules: https://api-docs.deepseek.com/guides/kv_cache -- checked 2026-12-18

## Groq
- gpt-oss-120b (Groq) (`openai/gpt-oss-120b`): input $0.33 / output $0.71 per 1M tokens -- https://console.groq.com/docs/models -- checked 2026-12-18
  - Note: Llama models on Groq are 'contact sales' with no public price, so they are excluded.
- gpt-oss-20b (Groq) (`openai/gpt-oss-20b`): input $0.17 / output $0.36 per 1M tokens -- https://console.groq.com/docs/models -- checked 2026-12-18
- Caching / batch rules: https://groq.com/pricing -- checked 2026-12-18

## Together AI
- Qwen4 Max (Together) (`no public API id`): input $1.5 / output $4.5 per 1M tokens -- https://www.together.ai/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 5 min lifetime): write $1.5 / read $0.075 per 1M tokens -- https://www.together.ai/pricing -- checked 2026-12-18
    - Assumed, not published: mode
    - Assumed, not published: minPrefixTokens
    - Assumed, not published: ttlMinutes
    - Assumed, not published: cacheWrite
  - Note: Together's pricing page shows page slugs, not API ids (slug: qwen4-max).
- DeepSeek V4.1 Flash (Together) (`no public API id`): input $0.24 / output $0.96 per 1M tokens -- https://www.together.ai/pricing -- checked 2026-12-18
  - Prompt caching (automatic, min 1024 tokens, 5 min lifetime): write $0.24 / read $0.0048 per 1M tokens -- https://www.together.ai/pricing -- checked 2026-12-18
    - Assumed, not published: mode
    - Assumed, not published: minPrefixTokens
    - Assumed, not published: ttlMinutes
    - Assumed, not published: cacheWrite
  - Note: Slug: deepseek-v4-1-flash-1214.
- Qwen3.5 9B (Together) (`no public API id`): input $0.17 / output $0.25 per 1M tokens -- https://www.together.ai/pricing -- checked 2026-12-18
  - Note: Slug: qwen3-5-9b.
