# Architecture

## System diagram

```mermaid
flowchart LR
    subgraph Browser
        UI[Calculator UI<br/>React client components]
        LS[(localStorage<br/>form state)]
        ENG1[Cost engine<br/>same TS module]
    end

    subgraph Vercel["Next.js 16 on Vercel"]
        INT[POST /api/intake]
        REP[POST /api/reports]
        LEAD[POST /api/leads]
        PAGE["/r/[id] page<br/>'use cache'"]
        OG["/r/[id]/opengraph-image"]
        ENG2[Cost engine<br/>recomputes on save]
    end

    subgraph Services
        CLAUDE[Anthropic API<br/>structured output]
        REDIS[(Upstash Redis<br/>rate limits · daily budget · intake cache)]
        PG[(Neon Postgres<br/>reports · leads)]
        MAIL[Resend<br/>report email]
    end

    UI <--> LS
    UI --> ENG1
    UI -- description --> INT
    INT -- rate limit, budget reserve, cache --> REDIS
    INT -- one call, low effort --> CLAUDE
    INT -- validated draft lines --> UI
    UI -- workload --> REP --> ENG2 --> PG
    UI -- email + workload --> LEAD --> PG
    LEAD --> MAIL
    REP & LEAD --> REDIS
    PAGE --> PG
    OG --> PG
```

## Data flow: plain English to shared report

1. **Describe.** The visitor types a sentence. `POST /api/intake` checks the per-IP rate limit (Redis sliding window: 5/min, 30/day), caps the body (1,500 characters), and looks up the normalised text in the intake cache.
2. **Reserve budget.** On a cache miss the server computes the call's worst-case cost (input bytes as an upper bound on tokens, priced at the cache-write rate, plus the full 3,000-token output cap) and reserves it with one atomic `INCRBY` on today's spend counter. If the total would pass the daily cap, the reservation is returned and the request is refused.
3. **Extract.** One `messages.parse` call with a static, cached system prompt and a JSON-schema output format. No retries; 15 s timeout. Afterwards the reservation is replaced by the real cost from the `usage` block.
4. **Validate.** `normalizeIntake` re-validates the parsed output, drops unknown model ids, fills gaps with task defaults and marks every estimated value as `inferred`. Any failure returns an error code; the UI shows a specific message and the manual form.
5. **Review.** Draft lines appear in the same form component as manual entry, with "AI guess" badges. Nothing is calculated until the user accepts them.
6. **Calculate (in the browser).** `analyzeWorkload` is a pure function shipped to the client, so results update live as the user edits, with no server round trip. Form state persists in `localStorage` (validated with zod on load).
7. **Save / share.** "Get a link" or "Email me" sends only the workload to the server. The server **recomputes** the result (the client's numbers are never trusted, so a shared link can't show fake savings), stores workload + result under a random 12-character id, and returns `/r/<id>`. Email, company and role go to a separate `leads` table and never into the report.
8. **Public page.** `/r/[id]` reads the report through a `'use cache'` function (`cacheLife('days')`: reports are immutable), renders the same result components, and sets title, description and Twitter card tags from the savings. `opengraph-image.tsx` draws the savings figure with `next/og`.

## Why this stack

- **Next.js 16 (App Router) + React + TypeScript.** One deployable for the UI, three API routes, the cached public report page and the generated OG image. The OG image and per-report metadata are the growth loop, and Next has both built in. TypeScript lets one module (the engine) run unchanged in the browser and on the server.
- **Tailwind CSS.** Fast to build a polished, accessible results page without a component library's weight.
- **Neon Postgres.** Reports and leads are relational (a lead belongs to a report; one email per report per kind is a unique constraint) and sales will want SQL. Serverless HTTP driver, no connection pool to manage.
- **Upstash Redis.** Rate limits and the spend counter must be shared across serverless instances and atomic. An in-memory counter would let each instance spend the full budget.
- **Anthropic Claude via the official SDK.** Structured outputs with a zod-derived schema, prompt caching, typed errors.
- **Resend.** Simplest transactional email API with a free tier.
- **Vitest.** Fast, TypeScript-native, no config beyond path aliases.

Everything has a local fallback (in-memory store, in-memory limiter, email skipped, AI off), so `npm run dev` works with zero configuration. In production the store refuses to run without `DATABASE_URL`, and the AI box refuses to run without Redis, so a misconfigured deploy fails closed instead of silently losing data or overspending.

## Keeping LLM cost and latency bounded

| Control | Where | Effect |
| --- | --- | --- |
| Hard daily cap, max $5, reserved before each call | `src/lib/server/budget.ts` | Concurrent requests can't jointly overshoot: each reserves its worst case atomically first. Failed calls keep their reservation (they may have been billed). |
| Worst-case cost bound per call | `worstCaseCostUsd` | ~$0.09 on Opus 5.5, ~$0.002 on Haiku 5.5. The cap therefore allows at least ~50 Opus calls a day. |
| Per-IP rate limit | `src/lib/server/rate-limit.ts` | 5/min and 30/day on intake; one person can't drain the budget. |
| Input length cap | zod schema + byte-capped body reader | 1,500 characters; body over 6 KB is refused before parsing. |
| Output cap and effort | `max_tokens: 3000`, `effort: "low"` | Bounded output spend and latency. |
| No retries, 15 s timeout | SDK client options | Worst-case wait is 15 s, then the form takes over. |
| Prompt caching | `cache_control` on the static system prompt | Repeated system prompt is billed at the cache-read rate. |
| Response cache | Redis, 7 days | Identical descriptions (e.g. the example) cost nothing after the first call. |
| Kill switch | `INTAKE_ENABLED=false` | Turns the AI box off; the app works fully without it. |

**When the cap is hit:** `/api/intake` returns `503 ai_budget`. The UI says the AI box has hit today's spending cap and points to the manual form, which gives identical results. The counter key is per UTC day, so the box comes back at 00:00 UTC. As a second line of defence, set a monthly spend limit on the API key in the Anthropic Console.

**Model choice:** `INTAKE_MODEL` defaults to Claude Opus 5.5. Haiku 5.5 is roughly 40× cheaper per call and is likely enough for this extraction task. Switch once a set of real descriptions confirms it extracts as well.

## What I'd change for 10,000 reports a day

10,000 reports/day is ~0.1 writes/second on average, so Postgres is nowhere near its limits. The pressure points are elsewhere:

1. **LLM spend, not throughput.** If even 30% of those users use the AI box, that's 3,000 calls/day: ~$7/day on Haiku, far more on Opus, and above the $5 cap either way. I'd default to Haiku, raise the cap deliberately with alerting at 50/80/100%, keep the response cache, and add a semantic cache (embedding similarity) for near-identical descriptions.
2. **Bots.** At that scale the per-IP limit is not enough. Add Vercel BotID or Turnstile on the intake and lead endpoints, and a global per-minute ceiling on intake.
3. **Report reads.** Shared links get far more reads than writes. They are already served from the `'use cache'` layer; add a CDN cache header on the OG image and move to a shared cache handler (`'use cache: remote'`) so every instance shares entries.
4. **Leads pipeline.** Send emails from a queue (Vercel Queues / QStash) with retries instead of inline in the request, and push qualified leads (savings > $1,000/month) to the CRM by webhook.
5. **Price freshness.** Prices change monthly. Move the catalogue from code to a table with a reviewed update flow, keep `catalog_version` on every report (already stored), and re-run saved reports when prices change (the "price-drop alert" signup already captures who wants this).
6. **Observability.** Structured logs with the intake outcome (`ok / cached / budget / invalid / upstream`), per-call cost and latency, plus a dashboard for the funnel in METRICS.md.

## Security notes

- No secrets in the client bundle: every key is read in `server-only` modules.
- Public reports contain no contact details by construction (separate table, never joined into the public page).
- Report ids are ~70 bits of randomness from `crypto.randomBytes`, so links can't be enumerated.
- The lead form has a honeypot field; bots get a fake success.
- `clientIp` trusts `x-real-ip` / `x-forwarded-for`, which Vercel sets at its edge. Behind another proxy, this must be revisited.
