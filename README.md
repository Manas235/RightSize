# Rightsize

Rightsize is a free LLM cost calculator for engineers and founders whose API bill keeps growing. Describe your workloads in a sentence or a form, and it shows, line by line, the cheapest model that still clears your quality bar for that task, plus exactly how much model switching, routing, batching and prompt caching each save. The result is a shareable report with its own link preview. Teams with big savings are offered a call with Meterline.

**Live:** [https://rightsize-llm.vercel.app](https://rightsize-llm.vercel.app) · **Repo:** [https://github.com/Manas235/RightSize](https://github.com/Manas235/RightSize) · **Demo video:** [Watch 2-min walkthrough](https://drive.google.com/file/d/1O8f8tRzG_NyEvh15-wMA92C1EU85PiRl/view?usp=sharing)

| Landing hero | Plain-English intake | Torn-edge audit receipt | Per-line plan & top-3 models |
| --- | --- | --- | --- |
| ![Rightsize studio landing hero](docs/screenshots/hero.png) | ![Plain-English intake with AI guesses marked](docs/screenshots/intake.png) | ![Results with lever waterfall and torn-edge audit receipt](docs/screenshots/results.png) | ![Per-line workload breakdown and top-3 comparison](docs/screenshots/report.png) |

## What it does

1. **Workload input:** up to 10 lines, each with model (21 models from OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq and Together), requests/month, input and output tokens, task type, quality bar, repeated-prefix share and batchable share. Form state survives reloads.
2. **Plain-English intake:** one LLM call turns "a support bot on GPT-4-class models, 40k chats a month…" into draft lines. Every estimated value is marked "AI guess" and must be reviewed before anything is calculated. If the AI is off, over budget, slow or wrong, the manual form still works.
3. **Deterministic cost engine:** current cost from list prices, then four levers in a fixed order (model switch → routing → batch → caching), each measured on what the previous step left, so savings never double-count. Meterline's 20% committed-capacity discount is shown on top.
4. **Results:** headline numbers, a lever waterfall, a per-line plan with a one-sentence reason, a top-3 model comparison with trade-offs, and an honest verdict (big savings → Meterline call; tiny savings → "you're already efficient" plus a price-drop alert).
5. **Lead capture:** email (plus optional company, role, spend band) after results are shown, stored in Postgres, report link sent via Resend. Rate limits per IP, input caps, and a hard $5/day LLM budget.
6. **Shareable URL:** `/r/<id>` with no contact details, dynamic Open Graph image showing the savings, and Twitter card tags.

## Quick start

```bash
npm ci
cp .env.example .env.local   # optional: everything works without it, AI box off
npm run dev                  # http://localhost:3000
```

Without any environment variables the app uses in-memory storage, skips emails, and turns the AI box off. Add `ANTHROPIC_API_KEY` to try the intake locally.

```bash
npm test            # 57 tests, no network
npm run lint
npm run type-check
npm run build
```

### Environment variables

| Variable | Needed for | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` | AI intake | Uses Gemini (`GEMINI_MODEL_ID`) when set, else Anthropic (`INTAKE_MODEL`). Without either, the AI box is off and the form still works. |
| `INTAKE_ENABLED` | AI intake | `false` is a kill switch. |
| `DAILY_LLM_BUDGET_USD` | AI intake | Default and maximum 5. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Reports, leads, rate limits, $5/day budget | Primary production adapter (Postgres tables + atomic RPCs). |
| `DATABASE_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Reports, leads, Redis budget/limits | Optional Neon Postgres + Upstash Redis backend adapter. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` / `EMAIL_FROM` | Report emails | Use a sender on a verified domain; `onboarding@resend.dev` only delivers to your own account. |
| `PUBLIC_APP_URL` / `APP_URL` / `APP_ORIGIN` | Links, OG tags | e.g. `https://rightsize-llm.vercel.app` |

### Deploy (Vercel)

1. Create a Neon database and run `DATABASE_URL=… npm run db:migrate` (applies `db/schema.sql`; safe to re-run).
2. Create an Upstash Redis database (REST URL and token).
3. Create a Resend API key and verify a sending domain.
4. Import the repo in Vercel, set the variables above, deploy.
5. In the Anthropic Console, set a monthly spend limit on the key as a second safeguard.

## Decisions

1. **The LLM only extracts; code does every calculation.** The model fills a form. Prices, tiers, recommendations and savings come from a pure TypeScript function with tests. A cost tool that gives a different answer on refresh, or can be talked into a number, isn't trustworthy. It also means the whole app works with the AI turned off.
2. **Levers apply in a fixed order, each on what the previous one left.** Model switch first (it changes every later price), then routing (moves a share to a small model), then batch, then caching. Each lever's saving is the drop between two stages, so they add up exactly to the total. Batch and caching are chosen together per model, because a batched request can't also count a real-time cache hit. A test checks the sum for every model × task × quality combination.
3. **Quality tiers come from one public index with per-task thresholds.** Every model gets its Artificial Analysis Intelligence Index score; each task type has its own cut-offs because easy tasks saturate early. One source means comparable numbers and no cherry-picking. The cost: the index doesn't see latency or tool-calling reliability, so those show up as trade-offs instead. See MODEL_TIERS.md.
4. **The engine runs in the browser; the server recomputes on save.** Live results with no round trip, no server cost per calculation, and no data leaves the browser until the user asks for a link. Saved reports are recomputed server-side from the validated workload, so a shared link can't show forged savings.
5. **Reserve-then-settle budget instead of counting after the fact.** Each AI call atomically reserves its worst-case cost before it runs and settles to the real cost after. Counting after the call lets concurrent requests overshoot together; reserving can't. Failed calls keep their reservation because they may have been billed. The trade-off is that a busy minute can refuse calls that would have fit.

Also considered: automatic caching on OpenAI and Gemini is assumed to be in the user's current bill already, so it's never claimed as a new saving. DeepSeek's "batch" lever means scheduling waitable work into its off-peak window. Routing shares per task (10–30%) are an assumption, stated on every report.

## Repository map

```text
src/lib/catalog     models, prices, providers, quality tiers (single source of truth)
src/lib/engine      pure cost engine: pricing maths + optimizer
src/lib/intake      prompt, output schema + validation, the LLM call
src/lib/server      env, Redis, rate limits, budget, Postgres store, email
src/app             pages, API routes, OG images
src/components      calculator, intake panel, results, lead form, share box
tests               engine, pricing, intake, server, docs-drift tests
db/schema.sql       Postgres schema (npm run db:migrate)
```

More: [ARCHITECTURE.md](ARCHITECTURE.md) · [TESTS.md](TESTS.md) · [PRICING_SOURCES.md](PRICING_SOURCES.md) · [MODEL_TIERS.md](MODEL_TIERS.md) · [PROMPTS.md](PROMPTS.md)
