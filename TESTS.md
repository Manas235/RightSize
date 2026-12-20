# Tests

Run everything with:

```bash
npm ci
npm test            # vitest run: all files below
npm run lint
npm run type-check
```

Run one file with `npx vitest run tests/engine.test.ts`. CI (`.github/workflows/ci.yml`) runs lint, type-check, tests and a production build on every push to `main`.

None of the tests call a paid API, a database or the network.

## `tests/engine.test.ts`: cost engine (19 tests)

The invariant tests run on a grid of **every catalogue model × every task type × every quality bar** (378 lines with mixed volumes, prompt sizes, prefix and batch shares), so they cover the whole catalogue, not a handpicked example.

| Test | What it proves |
| --- | --- |
| levers add up exactly to the saving: no double counting | For every line, downgrade + routing + batch + caching = current − optimized (to 1e-6). This is the double-counting test. |
| every stage is no more expensive than the one before | The lever waterfall never goes up; `runPipeline` also throws in code if it would. |
| never recommends something that costs more than today | optimized ≤ current and no lever is negative. |
| the primary model always meets the quality bar | A recommended model's tier for the task satisfies the user's requirement. |
| routed traffic only goes to models that are at least basic for the task | Routing never sends work to an "unsuitable" model, and uses the documented share for the task. |
| allocation shares sum to 1 | No traffic lost or double-counted across models. |
| nothing is batched when no traffic can wait | batchPct = 0 ⇒ batch lever is 0. |
| 'same provider only' keeps every allocation on the current provider | The provider-lock toggle is respected. |
| offers at most three options, sorted cheapest first, with exactly one pick | Top-3 comparison table is well-formed. |
| moves a good-enough support bot off a frontier model | The brief's example gets a real downgrade. |
| measures caching on the new model, not the one being replaced | Caching savings come from the recommended model's own cache rules; an automatically-cached baseline is not counted as new savings. |
| uses the batch lever for a fully batchable cheapest-bar job | Nightly tagging gets batch pricing. |
| keeps a frontier agentic workload on a frontier-tier model | "Must stay frontier" is never downgraded below frontier. |
| leaves an already-cheapest model alone | No invented savings. |
| doesn't pick a model whose context window can't hold the request | 400k-token RAG requests only go to models with a big enough window. |
| totals equal the sum of the lines and annual is 12× monthly | Workload totals are consistent. |
| stacks Meterline on top of the optimized bill | Meterline = 20% of the optimized spend, not an alternative to it. |
| calls the brief's example a big saving / calls a tiny workload efficient | Verdict thresholds ($1,000 and $50 / 5%). |

## `tests/pricing.test.ts`: pricing maths and catalogue sanity (11 tests)

Cache-hit formula (1 − e^(−λ·ttl)) and its edge cases; long-context rate switch; batch rates for long requests; DeepSeek peak/off-peak blend; context-window check including output tokens; every model has a benchmark entry; every provider has an official pricing URL and check date; cache reads and batch are always cheaper than standard; explicit-cache models publish write and read prices; model ids are unique.

## `tests/intake.test.ts`: validating LLM output (14 tests)

| Test | What it proves |
| --- | --- |
| passes clean output through untouched | Valid model output becomes a draft unchanged. |
| rejects output that doesn't match the schema | Wrong types or a plain string throw `InvalidIntakeError`, so the UI falls back to the form. |
| rejects output with no lines | An empty answer (e.g. an off-topic description) falls back to the form. |
| turns an unknown model id into a blank the user must fill | A hallucinated id (`gpt-4o`) is never passed to the engine; the user picks the model. |
| carries a single stack model onto sibling drafts that omitted modelId | When a prompt names one model for the stack, Draft 2 inherits it and marks `modelId` as an AI guess. |
| fills missing values with task defaults and marks them as guesses | Every value the model didn't give is marked "AI guess" in the UI. |
| keeps the model's own 'inferred' marks | |
| clamps out-of-range numbers, rounds fractions and replaces negatives | Absurd numbers can't reach the engine. |
| caps the number of draft lines | At most 5 lines from one description. |
| wraps the description and strips attempts to close the delimiter | Prompt-injection hardening of the user message. |
| lists every catalogue id | The model is shown every valid id, so it never has to guess one. |
| is static, so prompt caching works | No timestamps or per-request data in the system prompt. |
| refuses descriptions that are too short or too long | 15–1,500 characters. |
| bounds the worst-case cost of one call | The budget reservation is positive, scales with model price and stays under $0.25 even on Opus. |

## `tests/server.test.ts`: abuse protection and storage helpers (10 tests)

Daily budget: reserve then settle to real cost; refuse past the cap and refund; 20 concurrent reservations never overshoot the cap together; a new UTC day starts a fresh counter. Rate limiter: allows the limit, blocks the next, per-IP, recovers after the window. HTTP: trusts `x-real-ip` before `x-forwarded-for`; refuses oversized and malformed bodies. Report ids: 12 unambiguous characters, no repeats in 2,000. Lead schema: valid lead accepted, bad email, unknown kind and invalid workload rejected.

## `tests/docs.test.ts`: docs can't drift from the code (3 tests)

`PRICING_SOURCES.md`, the tier table in `MODEL_TIERS.md` and the prompt block in `PROMPTS.md` are generated from the code. These tests fail if anyone edits one side only. Regenerate with `npm run docs:generate`.
