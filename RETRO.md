# Retro

## 1. The hardest bug I hit, and how I found it

The trickiest issue I ran into was a combination of production environment mismatches and silent failure paths across rate-limiting, IP extraction, and transactional email delivery. Early in the week, local tests all passed because development used permissive fallbacks, but once deployed to Vercel, API mutations failed with 403/503 errors and Resend rejected recipients with HTTP 403.

At first I suspected broken CORS or bad request payloads in the frontend fetch calls. Checking the Vercel runtime logs and reading the server helpers line by line revealed two separate root causes: first, trusting client-controlled forwarded-IP headers created a rate-limit spoofing hole while strict reverse-proxy headers weren't set by Vercel; second, Resend's sandbox sender restricts delivery to the account owner's address, and any email error was previously tangled with lead persistence.

I fixed this by cleanly separating database storage from email delivery outcomes, documenting exact production environment requirements (`APP_URL`, `DATABASE_URL`, Upstash Redis, Resend verified sender), and keeping local development usable with graceful in-memory fallbacks while failing closed in production when required credentials are missing. Adding targeted server tests in `tests/server.test.ts` caught regressions before deployment.

## 2. A decision I reversed during the week, and what changed my mind

Halfway through the week I completely reversed my initial visual design and multi-page calculator architecture. My Day 2–3 build used a dark indigo SaaS template with separate `/analyze` and `/results` routes and generic bordered cards. Even though the underlying cost engine and backend worked, stepping back on Day 4 and previewing it on desktop and mobile made it obvious the UI felt generic — not something an engineer would screenshot and share from Hacker News or Product Hunt.

I switched to a tactile editorial studio design system (warm drafting paper `#f2f1ec`, coral `#ef5a3c`, teal `#3ec0bb`, serif headlines paired with tabular monospace numbers, custom zero-dependency SVG line-art illustrations, a torn-edge audit receipt, and a Light/Dark theme toggle) and consolidated the experience so visitors see live deterministic savings immediately on the same page as they edit workloads, with `/r/[id]` dedicated to clean shareable reports. I also moved the backend to the streamlined Rightsize architecture (`Neon Postgres + Upstash Redis + Anthropic + Resend`) so the single-source-of-truth catalog (`src/lib/catalog/*`) stays automatically synchronized with `PRICING_SOURCES.md` and `MODEL_TIERS.md` via `tests/docs.test.ts`.

## 3. How my intake prompt evolved

The plain-English intake prompt went through several strict iterations because real user descriptions are messy and omit half the numbers a cost calculator needs. An early version broke on inputs like:

> "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."

Early iterations failed in two dangerous ways: the model either hallucinated arbitrary token counts and presented them as user facts, or emitted informal model strings like `"gpt-4"` or `"claude-sonnet"` that didn't match any entry in the pricing catalogue, crashing downstream calculations.

I fixed this in `src/lib/intake/prompt.ts` and `src/lib/intake/schema.ts` by embedding the exact valid catalogue model IDs into the system prompt, enforcing structured JSON output validated with Zod in code, and requiring the model to explicitly flag every estimated field (`inferred`) so the UI renders an **AI guess** badge on each inferred value. Users must review and confirm every extracted workload before it enters the calculator, and if the LLM times out, hits the `$5/day` reserve-then-settle cap, or returns invalid JSON, the UI falls back cleanly to the manual form.

## 4. How I used AI coding tools

I used AI coding assistants (Antigravity / Gemini) heavily throughout the week for Next.js App Router scaffolding, Tailwind v4 styling, refactoring components into the editorial studio design system, drafting test cases, and running visual browser audits across `390px`, `794px`, and `1280px` viewports.

What I deliberately did not trust AI with: pricing accuracy, strategy double-counting rules, and production security boundaries. Every model price had to be traced back to official provider pages in `PRICING_SOURCES.md`, and every optimization lever interaction had to be verified by deterministic tests (`tests/engine.test.ts` and `tests/pricing.test.ts`) proving that model switch, routing, batch, and prompt caching reconcile exactly to total savings.

One concrete time AI got it wrong and we caught it: an automated UI refactor referenced a `.primary-button` CSS class that didn't exist in `globals.css`, left a stale FAQ answer claiming no LLM was used anywhere, and caused the Quality bar segmented pill (`"Good enough is fine"`) to wrap onto three lines inside its oval. Running real browser checks across light/dark modes and mobile widths caught all of those before shipping.

## 5. Self-rating (1-10)

- **Discipline:** 7 — I started on Day 1 and built steadily across the week, though I took Day 4 off to rethink the UI direction and still need to finish live production env setup and real customer interviews on Day 6.
- **Code quality:** 8 — Clean TypeScript separation between the pure deterministic engine, single-source-of-truth catalog, server guards, and UI, backed by 56 passing Vitest tests and green CI.
- **Design sense:** 8 — Catching that the first dark-template UI felt generic and rebuilding it into a distinctive warm drafting-paper studio experience with a torn-edge audit receipt made the product far more memorable.
- **Problem-solving:** 8 — Worked through Windows PowerShell/Vitest friction, strict daily LLM budget reservation, non-double-counting lever order, and live responsive layout bugs systematically.
- **Product thinking:** 8 — Kept zero-login friction, exposed trade-offs and assumptions transparently, separated honest low-savings messaging from high-savings Meterline CTAs, and treated the shareable `/r/[id]` report + OG card as the core growth loop.
