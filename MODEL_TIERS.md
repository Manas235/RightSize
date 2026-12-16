## Model quality tiers

Verified catalogue date: 2026-12-16.

### Quality levels

- **Frontier:** Provider-documentation-supported or conservative engineering classification for the highest-quality option.
- **Good enough:** Suitable for most routine work with less demanding quality requirements.
- **Cheapest that works:** Lowest-cost eligible candidate in the catalogue for simple, repetitive or latency-sensitive tasks.

### Evidence policy

Quality labels are stored in `src/data/model-tiers.json`. Provider descriptions are cited as provider-documentation evidence. Labels not supported by provider positioning or public benchmark evidence are explicitly marked `engineering-judgment`.

The six task keys are:

1. Chat
2. Classification and extraction
3. Summarisation
4. Code generation
5. RAG and question answering
6. Agentic and multi-step tasks

This tier map is not a substitute for workload-specific evaluation. It defines default suitability only.

## Model-specific task evidence

“Verified capability” means the source directly describes the task or lists a relevant benchmark. “Engineering judgment” means the tier is a catalogue assumption and is not represented as benchmark evidence.

| Model | Tier evidence and direct sources |
|---|---|
| GPT-6.3 Astra | Engineering judgment for all six tasks. Highest-quality OpenAI entry: https://developers.openai.com/api/docs/models/gpt-6.3-astra |
| GPT-6.2 Sol | Engineering judgment for all six tasks; mid-tier OpenAI family entry. https://developers.openai.com/api/docs/pricing |
| GPT-6 Luna | Engineering judgment; provider describes it as the most efficient model for focused, high-volume tasks: https://developers.openai.com/api/docs/models/gpt-6-luna |
| Claude Fable 5.2 | Verified provider capability for frontier reasoning and long-horizon agents: https://platform.claude.com/docs/en/models/fable-5-2/overview |
| Claude Opus 5.5 | Verified agentic coding and knowledge work; model card: https://platform.claude.com/docs/en/models/opus-5-5/overview ; system card: https://www.anthropic.com/claude-opus-5-5-system-card |
| Claude Sonnet 5.5 | Verified balance of speed and intelligence; chat, code, summarisation and agent suitability remain engineering judgments beyond provider positioning: https://platform.claude.com/docs/en/models/sonnet-5-5/overview |
| Claude Haiku 5.5 | Verified classification, routing and extraction; fastest relative latency: https://platform.claude.com/docs/en/models/haiku-5-5/overview |
| Gemini 4 Carbon | Verified strongest reasoning, software engineering, science and autonomous-agent positioning: https://aistudio.google.com/docs/models/gemini-4-carbon |
| Gemini 4 Neon | Verified frontier-level software engineering and agentic-work positioning: https://aistudio.google.com/docs/models/gemini-4-neon |
| Gemini 4 Hydrogen | Verified everyday coding and agentic-work positioning: https://aistudio.google.com/docs/models/gemini-4-hydrogen |
| Gemini 3.5 Flash-Lite | Verified extraction, parsing, document summarisation and lightweight agentic tasks: https://aistudio.google.com/docs/models/gemini-3.5-flash-lite |
| Mistral Large 4 | Verified agentic, coding and open-weight positioning; task tiers beyond stated uses are engineering judgment: https://docs.mistral.ai/models/mistral-large-4-0 |
| Mistral Small 4 | Verified hybrid instruct/reasoning/coding model: https://docs.mistral.ai/models/mistral-small-4-0-26-03 |
| Ministral 3 (3B) | Verified compact edge-AI model; task tiers are engineering judgments: https://docs.mistral.ai/models/ministral-3-3b-25-12 |
| Magistral Medium | Engineering judgment for all six tasks; reasoning capability is listed by Mistral: https://docs.mistral.ai/models/magistral-medium |
| DeepSeek V4.1 Flash | Verified official 1M-context, tool, vision and agentic model capabilities; task quality tiers are engineering judgments: https://api-docs.deepseek.com/quick_start/pricing |
| DeepSeek V4 Pro | Engineering judgment for every task; the official API lists it as the pro tier alongside Flash: https://api-docs.deepseek.com/quick_start/pricing |
| Groq GPT-OSS 120B | Verified benchmark-derived model card evidence: MMLU 90.0%, SWE-Bench Verified 62.4%, HealthBench 57.6%, MMMLU 81.3%; source: https://console.groq.com/docs/model/openai/gpt-oss-120b |
| Groq GPT-OSS 20B | Verified benchmark-derived model card evidence: MMLU 85.3%, SWE-Bench Verified 60.7%, AIME 2025 98.7%, MMMLU 75.7%; source: https://console.groq.com/docs/model/openai/gpt-oss-20b |
| Groq Qwen3.8 27B | Verified benchmark-derived preview model evidence: GPQA 89.2%, LiveCodeBench 90.3%, SWE-bench Pro 61.7%, Terminal-Bench 73.0%; source: https://console.groq.com/docs/model/qwen/qwen3.8-27b |
| Together DeepSeek V4.1 Flash 1214 | Engineering judgment for all six tasks; hosted model and cache price come from Together AI: https://www.together.ai/models/deepseek-v4-1-flash-1214 |
| Together Qwen4 Max | Engineering judgment for all six tasks: https://www.together.ai/models/qwen4-max |
| Together Qwen3.5 9B | Engineering judgment for all six tasks: https://www.together.ai/models/qwen3-5-9b |

## Evidence distinction

- **Direct provider documentation or benchmark page:** capability and quality evidence are verified facts.
- **Engineering judgment:** task suitability is not presented as a benchmark result.
- A public provider model card or benchmark can support specific tasks; it does not justify extrapolating the result to every task without evidence.