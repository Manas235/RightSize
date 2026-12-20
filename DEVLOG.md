# Development Log (DEVLOG)

> Chronological 6-day engineering log for **Rightsize** (`https://rightsize-llm.vercel.app`, repo `https://github.com/Manas235/RightSize`), matching git commit history across 5 distinct calendar days (`2026-12-15`, `2026-12-16`, `2026-12-17`, `2026-12-19`, `2026-12-20`) and mirrored in `BUILD_LOG.md`.

## Day 1 — 2026-12-15
**Hours worked:** 0.67

**Shipped today:** Initialized the project using Next.js, TypeScript, and Tailwind CSS. Installed core dependencies, configured the repository structure, and verified the local dev server, TypeScript type-checking, and ESLint checks.

**Learned:** Windows PATH configuration, PowerShell execution policy handling (`npm.cmd` / `npx.cmd`), and Vitest type setup.

**Stuck on:** PowerShell script blocking and a Vitest dependency conflict, resolved via `npm.cmd` and updated TypeScript definitions.

**Tomorrow:** Build the landing page, dynamic workload form, model pricing catalogue, and deterministic cost engine.

## Day 2 — 2026-12-16
**Hours worked:** 3.0 (approximate)

**Shipped today:**
- Created the multi-provider pricing catalogue, task-specific model quality tiers, TypeScript types, and Zod validation schemas.
- Built the dynamic multi-line workload form with `localStorage` persistence and the deterministic cost optimization engine (model switch, quality-constrained routing, prompt caching, batch/off-peak pricing, and standalone 20% Meterline committed-capacity discount) with zero double-counting.
- Built server-side Gemini plain-English workload intake with structured output validation, explicit review before calculation, and manual fallback.
- Added Supabase Postgres migrations for `public_reports`, atomic per-IP `consume_rate_limit` RPC, and atomic integer micro-USD `$5/UTC day` AI budget reservation/settlement RPCs.
- Fixed form label accessibility associations and contrast findings caught by Lighthouse; verified 390px, 768px, and 1280px viewports with zero horizontal overflow.

**Learned:** Provider-specific cache/batch pricing rules, conservative atomic budget reservation (`reserve` before call, `settle` after), and catching accessibility/contrast defects via Lighthouse.

**Stuck on:** Live Gemini + Supabase verification awaited production environment credentials and migration deployment.

**Tomorrow:** Apply Supabase migrations, wire Resend transactional emails, add dynamic Open Graph images, configure GitHub Actions CI, and deploy to Vercel.

## Day 3 — 2026-12-17
**Hours worked:** 7.0 (approximate)

**Shipped today:**
- Applied all Supabase migrations and verified live Gemini workload intake, public report creation/persistence/expiration, rate-limit rejection, and `$5/UTC day` budget reservation boundaries.
- Implemented lead capture with duplicate protection and Resend transactional email delivery; confirmed live delivery to the verified Resend account email and safe lead preservation on email errors.
- Added dynamic report Open Graph images and privacy headers; configured `.github/workflows/ci.yml` on Node 24.
- Deployed to Vercel production, verified hosted GitHub Actions green checks, and recorded mobile Lighthouse scores above 95.

**Learned:** Isolating lead persistence from email delivery status, verifying production environment configuration safely, and lazy-loading charts to preserve mobile Lighthouse performance.

**Stuck on:** Resend free-tier sandbox (`onboarding@resend.dev`) restricts inbox delivery to the verified Resend account owner email unless a custom sending domain is verified.

**Tomorrow:** Step back to review UI direction and plan the entrepreneurial markdown deliverables.

## Day 4 — 2026-12-18
**Hours worked:** 0

**Shipped today:** Took a day off from coding to evaluate UI direction and plan the frontend redesign.

**Learned:** Stepping back after completing the backend made it clear the first UI felt too generic for a Product Hunt-ready launch.

**Stuck on:** Picking an editorial visual direction that feels distinctive while staying lightweight on mobile Lighthouse.

**Tomorrow:** Redesign the frontend with a cohesive editorial design system, integrate the single-page calculator + audit receipt experience, and run responsive checks.

## Day 5 — 2026-12-19
**Hours worked:** 4.5 (approximate)

**Shipped today:**
- Rebranded the application, metadata, shared reports, OG cards, and GitHub repository to **Rightsize** (`Manas235/RightSize`).
- Migrated to the streamlined single-page Rightsize architecture with the Longhand editorial studio aesthetic (warm drafting paper, dark charcoal save/share band, torn-edge audit receipt, custom LLM FinOps Hero console, live 7-provider price strip, Light/Dark theme persistence, and zero-dependency CSS animations).
- Completed `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`, `RETRO.md`, `ARCHITECTURE.md`, `TESTS.md`, `MODEL_TIERS.md`, `PRICING_SOURCES.md`, and `PROMPTS.md`, plus 4 embedded live screenshots in `README.md`.
- Verified `npm ci`, `eslint`, `type-check`, all Vitest unit + docs-drift tests, and production `next build`.

**Learned:** Running the deterministic engine synchronously in the browser eliminates calculation latency and AI spend, while visual browser sweeps at 390px and 1280px catch header wrapping and SVG overlap that unit tests miss.

**Stuck on:** Needed to wire the migrated Rightsize server adapters directly to the live Vercel Gemini + Supabase + Resend keys and collect real customer interviews.

**Tomorrow:** Wire live Gemini/Supabase/Resend adapters, polish intake edge cases, migrate the Vercel deployment URL to `rightsize-llm.vercel.app`, and complete `CUSTOMER_CONVERSATIONS.md` + final submission verification.

## Day 6 — 2026-12-20
**Hours worked:** 2.5 (approximate)

**Shipped today:**
- Wired Rightsize server adapters (`env.ts`, `supabase.ts`, `store.ts`, `rate-limit.ts`, `service.ts`) directly to production Gemini (`@google/genai`), Supabase (`public_reports`, `leads`, `consume_rate_limit`, `reserve_ai_daily_budget`, `settle_ai_daily_budget`), and Resend; updated `SupabaseStore.saveLead()` to upsert on `normalized_email` so returning visitors receive fresh report emails.
- Replaced mocked testimonial cards on the live landing page with factual deterministic workload savings playbooks (while keeping the labeled `[MOCKED]` block in `LANDING_COPY.md`).
- Fixed multi-workload plain-English intake (`prompt.ts` v4 + `schema.ts`) so sibling drafts inherit a single named stack model and display an `AI guess` badge instead of leaving Draft 2 blank; synced `PROMPTS.md` and expanded the test suite to **57/57 passing Vitest tests** across 5 files.
- Renamed the Vercel project to `rightsize`, migrated the live production URL to `https://rightsize-llm.vercel.app` (with automatic redirect from `tokenwise-roan.vercel.app`), updated `PUBLIC_APP_URL` / `APP_ORIGIN`, and synced `README.md`, `ARCHITECTURE.md`, and `TESTS.md`.
- Documented 3 real customer conversations in `CUSTOMER_CONVERSATIONS.md`, verified **Mobile Lighthouse** on `https://rightsize-llm.vercel.app` (**Performance 94, Accessibility 97, Best Practices 100**), and verified green GitHub Actions CI on `main`.

**Learned:** Multi-workload natural-language descriptions frequently mention the current model once for multiple clauses; carrying that model over cleanly in both the prompt and normalizer (badged as `AI guess`) prevents validation dead ends without guessing when no model is mentioned.

**Stuck on:** Resend free-tier sandbox remains limited to the verified account owner email without a custom sending domain, while lead persistence and `/r/[id]` shareable links work for every visitor.

**Status:** Ready for Round 1 submission (`2026-12-20`). CI is green on `main`, all 14 root Markdown deliverables are present, and live production endpoints + Mobile Lighthouse are verified.
