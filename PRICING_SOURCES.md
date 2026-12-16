## Official pricing sources

Verified 2026-12-16 against public provider pages.

| Provider | Official pricing source | Official model documentation | Verified |
|---|---|---|---|
| OpenAI | https://developers.openai.com/api/docs/pricing | https://developers.openai.com/api/docs/models | 2026-12-16 |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing | https://platform.claude.com/docs/en/models/overview | 2026-12-16 |
| Google Gemini | https://aistudio.google.com/docs/pricing | https://aistudio.google.com/docs/models | 2026-12-16 |
| Mistral AI | https://docs.mistral.ai/inference/pricing | https://docs.mistral.ai/models | 2026-12-16 |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | https://api-docs.deepseek.com/ | 2026-12-16 |
| Together AI | https://www.together.ai/pricing | https://www.together.ai/models | 2026-12-16 |
| Groq | https://console.groq.com/docs/models | https://console.groq.com/docs/model/openai/gpt-oss-120b | 2026-12-16 |

### Verification rules

- Prices are stored as USD per million tokens.
- `null` means unavailable or not verified from the cited official source.
- `caching`, `batch` and `pricingRestrictions` distinguish supported, unsupported and unverified behavior.
- Provider and regional promotions must be reviewed before production use.
- The catalogue is deliberately separate from the calculation engine.

## Individual model verification

Prices below are USD per million tokens. `null` means the provider did not publish or verify the field.

| Model ID | Provider | Input | Output | Cache read | Cache write | Batch input | Batch output | Official source | Verified |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| `gpt-6.3-astra` | OpenAI | 8.00 | 40.00 | 0.40 | 10.00/30m; 20.00/12h | 4.00 | 20.00 | https://developers.openai.com/api/docs/models/gpt-6.3-astra | 2026-12-16 |
| `gpt-6.2-sol` | OpenAI | 2.00 | 10.00 | 0.10 | 2.50/30m; 5.00/12h | 1.00 | 5.00 | https://developers.openai.com/api/docs/pricing | 2026-12-16 |
| `gpt-6-luna` | OpenAI | 0.10 | 0.50 | 0.01 | 0.125/30m; 0.25/12h | 0.05 | 0.25 | https://developers.openai.com/api/docs/models/gpt-6-luna | 2026-12-16 |
| `claude-fable-5-2` | Anthropic | 8.00 | 40.00 | 0.20 | 10.00/5m; 16.00/1h | 4.00 | 20.00 | https://platform.claude.com/docs/en/models/fable-5-2/overview | 2026-12-16 |
| `claude-opus-5-5` | Anthropic | 4.00 | 20.00 | 0.20 | 5.00/5m; 8.00/1h | 2.00 | 10.00 | https://platform.claude.com/docs/en/models/opus-5-5/overview | 2026-12-16 |
| `claude-sonnet-5-5` | Anthropic | 2.00 | 10.00 | 0.10 | 2.50/5m; 4.00/1h | 1.00 | 5.00 | https://platform.claude.com/docs/en/models/sonnet-5-5/overview | 2026-12-16 |
| `claude-haiku-5-5` | Anthropic | 0.10 <=100k; 0.50 >100k | 0.50 <=100k; 2.50 >100k | 0.01 <=100k; 0.05 >100k | 0.125 <=100k/5m; 0.625 >100k/5m; 0.20 <=100k/1h; 1.00 >100k/1h | 0.05 <=100k; 0.25 >100k | 0.25 <=100k; 1.25 >100k | https://platform.claude.com/docs/en/models/haiku-5-5/overview | 2026-12-16 |
| `gemini-4-carbon` | Google Gemini | 4.00 | 20.00 | 0.20 implicit | null | 2.00 | 10.00 | https://aistudio.google.com/docs/models/gemini-4-carbon | 2026-12-16 |
| `gemini-4-neon` | Google Gemini | 3.00 | 15.00 | 0.15 implicit | null | 1.50 | 7.50 | https://aistudio.google.com/docs/models/gemini-4-neon | 2026-12-16 |
| `gemini-4-hydrogen` | Google Gemini | 1.50 | 7.50 | 0.075 implicit | null | 0.75 | 3.75 | https://aistudio.google.com/docs/models/gemini-4-hydrogen | 2026-12-16 |
| `gemini-3.5-flash-lite` | Google Gemini | 0.30 | 2.50 | 0.03 | null; storage $1.00/M/hour | 0.15 | 1.25 | https://aistudio.google.com/docs/models/gemini-3.5-flash-lite | 2026-12-16 |
| `mistral-large-4` | Mistral AI | 0.70 | 2.10 | 0.07 | null | null | null | https://docs.mistral.ai/models/mistral-large-4-0 | 2026-12-16 |
| `mistral-small-4` | Mistral AI | 0.15 | 0.60 | null | null | null | null | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | 2026-12-16 |
| `ministral-3-3b` | Mistral AI | 0.10 | 0.10 | null | null | null | null | https://docs.mistral.ai/models/ministral-3-3b-25-12 | 2026-12-16 |
| `magistral-medium` | Mistral AI | 2.00 | 5.00 | null | null | null | null | https://docs.mistral.ai/inference/pricing | 2026-12-16 |
| `deepseek-flash` | DeepSeek | 0.15 off-peak miss; 0.30 peak miss | 0.60 off-peak; 1.20 peak | 0.003 off-peak; 0.006 peak | 0.15 off-peak miss; 0.30 peak miss | null | null | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-16 |
| `deepseek-v4-pro` | DeepSeek | 0.66 off-peak miss; 1.32 peak miss | 1.98 off-peak; 3.96 peak | 0.022 off-peak; 0.044 peak | 0.66 off-peak miss; 1.32 peak miss | null | null | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-16 |
| `openai/gpt-oss-120b` | Groq | 0.33 | 0.71 | 0.17 | null | null | null | https://console.groq.com/docs/model/openai/gpt-oss-120b | 2026-12-16 |
| `openai/gpt-oss-20b` | Groq | 0.17 | 0.36 | 0.09 | null | null | null | https://console.groq.com/docs/model/openai/gpt-oss-20b | 2026-12-16 |
| `qwen/qwen3.8-27b` | Groq | 0.80 | 4.00 | null | null | null | null | https://console.groq.com/docs/model/qwen/qwen3.8-27b | 2026-12-16 |
| `deepseek-ai/DeepSeek-V4.1-Flash-1214` | Together AI | 0.24 | 0.96 | 0.0048 | null | null | null | https://www.together.ai/models/deepseek-v4-1-flash-1214 | 2026-12-16 |
| `Qwen/Qwen4-Max` | Together AI | 1.50 | 4.50 | 0.075 | null | null | null | https://www.together.ai/models/qwen4-max | 2026-12-16 |
| `Qwen/Qwen3.5-9B` | Together AI | 0.17 | 0.25 | null | null | null | null | https://www.together.ai/models/qwen3-5-9b | 2026-12-16 |

## Structured pricing limitations

- OpenAI: 272,000 input tokens is a pricing threshold, not the model context limit. Current model pages list a 1,050,000 context window and 128,000 maximum output; maximum input is 922,000.
- Anthropic: cache writes differ by 5-minute and 1-hour duration. Batch prices are 50% of standard input/output rates. Context-window and regional modifiers are separate.
- Gemini: current Gemini 4 model pages specify implicit-only caching and 1,048,576 context. Default synchronous output is 65,536; long decode can raise output to 1,048,576.
- Mistral: Batching is documented as a feature, but the official pricing table does not publish model-specific batch input/output rates.
- DeepSeek: only `deepseek-flash` and `deepseek-v4-pro` are distinct models in the official API table. Legacy names and retired aliases are not separate catalogue entries.
- Groq: cache-read prices are published for GPT-OSS 120B and 20B. Batch and cache-write prices are unresolved.
- Together AI: cache-read prices are published for some models. Cache-write, batch and exact context limits are unresolved for most hosted entries.