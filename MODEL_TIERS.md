# Model tiers

Rightsize only recommends a model if its quality tier for the task meets the user's bar:

| User's bar | Minimum tier |
| --- | --- |
| Must stay frontier | frontier |
| Good enough is fine | strong |
| Cheapest that works | basic |

Routed "easy" traffic can go to any model that is at least **basic** for the task. A model that is **unsuitable** is never used for that task.

## How a model gets a tier

1. **One public benchmark for every model:** the [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/leaderboards/models). It covers all seven providers in the catalogue, it is updated as models ship, and it combines several public evals (reasoning, knowledge, maths, coding, agentic tasks) into one number. Using a single source means two models are always compared on the same scale. Mixing leaderboards would let me pick whichever made a model look best.
2. **Per-task thresholds on that index** (table below). Easy tasks saturate early: a mid-40s model tags tickets as well as a 65, so the bar for "frontier" classification is low. Code and agentic work keep separating models all the way up, so those bars are high and close together.
3. **The engine reads the same numbers.** The table at the bottom is generated from `src/lib/catalog/tiers.ts`, and `tests/docs.test.ts` fails if this file and the code disagree.

## Where I used judgment

- **The thresholds themselves.** No benchmark publishes "good enough for classification". I set them so that, for each task, the current flagships land in frontier, mid models (Sonnet, Gemini Hydrogen) land in strong or frontier, small paid models (Haiku, DeepSeek Flash) land in strong for chat, summarisation and RAG, and the smallest models land in basic. For code and agentic I made the bars strict on purpose (a mid model is only strong if it scores ≥ 50 / ≥ 54), because a bad code or agent step costs more than the tokens it saves.
- **Unscored small models** (gpt-oss-20b on Groq, Ministral 3 3B, Qwen3.5 9B on Together) are listed on the leaderboard without an index score. I placed them as **basic** for chat, classification, summarisation and RAG, and **unsuitable** for code and agentic. They are only ever recommended under "cheapest that works" or as routing targets. This creates one visible inconsistency: unscored gpt-oss-20b ranks above gpt-oss-120b (scored 4) for chat. I left it because the alternative, guessing a score, would hide the judgment instead of showing it.
- **Variants.** Where the leaderboard lists several reasoning-effort variants of one model, I used the best listed variant, because that is what a team would configure for quality-sensitive work. This flatters models whose best variant is expensive to run; the cost engine prices output tokens at the published rate but doesn't model extra reasoning tokens.
- **Scores that looked odd.** A few index values are lower than the model's reputation suggests (for example gpt-oss-120b and Mistral Small 4 at 4, DeepSeek V4 Pro below DeepSeek Flash). I kept the published numbers rather than overriding them. The effect is conservative: those models are recommended less often, never more. **Spot-check these on the leaderboard before relying on them.**
- **What the index can't see.** Latency, rate limits, data-residency rules and tool-calling reliability are not in the score. The results page lists these as trade-offs per option rather than folding them into the tier.

## Tier table

<!-- tier-table:begin (generated) -->
Source: [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/leaderboards/models), checked 2026-12-18.

### Thresholds

| Task | Frontier ≥ | Strong ≥ | Basic ≥ |
| --- | --- | --- | --- |
| Chat / assistant | 55 | 35 | 10 |
| Classification / extraction | 35 | 20 | 0 |
| Summarisation | 50 | 25 | 5 |
| Code generation | 57 | 50 | 37 |
| RAG / Q&A | 52 | 30 | 10 |
| Agentic / multi-step | 59 | 54 | 41 |

### Resulting tiers

| Model | Provider | Index | Chat / assistant | Classification / extraction | Summarisation | Code generation | RAG / Q&A | Agentic / multi-step |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GPT-6.3 Astra | OpenAI | 64 | frontier | frontier | frontier | frontier | frontier | frontier |
| GPT-6.2 Sol | OpenAI | 57 | frontier | frontier | frontier | frontier | frontier | strong |
| GPT-6 Luna | OpenAI | 28 | basic | strong | strong | unsuitable | basic | unsuitable |
| Claude Fable 5.2 | Anthropic | 65 | frontier | frontier | frontier | frontier | frontier | frontier |
| Claude Opus 5.5 | Anthropic | 59 | frontier | frontier | frontier | frontier | frontier | frontier |
| Claude Sonnet 5.5 | Anthropic | 55 | frontier | frontier | frontier | strong | frontier | strong |
| Claude Haiku 5.5 | Anthropic | 37 | strong | frontier | strong | basic | strong | unsuitable |
| Gemini 4 Carbon | Google Gemini | 60 | frontier | frontier | frontier | frontier | frontier | frontier |
| Gemini 4 Neon | Google Gemini | 62 | frontier | frontier | frontier | frontier | frontier | frontier |
| Gemini 4 Hydrogen | Google Gemini | 54 | strong | frontier | frontier | strong | frontier | strong |
| Gemini 3.5 Flash-Lite | Google Gemini | 12 | basic | basic | basic | unsuitable | basic | unsuitable |
| Mistral Large 4 | Mistral | 26 | basic | strong | strong | unsuitable | basic | unsuitable |
| Mistral Small 4 | Mistral | 4 | unsuitable | basic | unsuitable | unsuitable | unsuitable | unsuitable |
| Ministral 3 3B | Mistral | not scored | basic | basic | basic | unsuitable | basic | unsuitable |
| DeepSeek V4 Pro | DeepSeek | 23 | basic | strong | basic | unsuitable | basic | unsuitable |
| DeepSeek V4.1 Flash | DeepSeek | 41 | strong | frontier | strong | basic | strong | basic |
| gpt-oss-120b (Groq) | Groq | 4 | unsuitable | basic | unsuitable | unsuitable | unsuitable | unsuitable |
| gpt-oss-20b (Groq) | Groq | not scored | basic | basic | basic | unsuitable | basic | unsuitable |
| Qwen4 Max (Together) | Together AI | 43 | strong | frontier | strong | basic | strong | basic |
| DeepSeek V4.1 Flash (Together) | Together AI | 41 | strong | frontier | strong | basic | strong | basic |
| Qwen3.5 9B (Together) | Together AI | not scored | basic | basic | basic | unsuitable | basic | unsuitable |
<!-- tier-table:end -->
