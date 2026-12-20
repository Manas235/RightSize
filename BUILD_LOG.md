## Day 1 — 2026-12-15

**Hours worked:** 0.67

**Shipped today:** Initialized the TokenWise project using
Next.js, TypeScript and Tailwind CSS. Installed dependencies,
configured the project structure and verified the development
server, TypeScript and ESLint checks.

**Learned:** Understood Windows PATH configuration,
PowerShell execution policies and npm dependency resolution.

**Stuck on:** Node.js PATH configuration, PowerShell blocking
npm scripts and a Vitest dependency conflict. Resolved these
by updating PATH, using npm.cmd and updating Node.js type
definitions.

**Tomorrow:** Build the landing page, dynamic workload form,
model pricing catalogue and deterministic cost engine.

## Day 2 — 2026-12-16
**Hours worked:** 3 (approximate)

**Shipped today:**

- Established the TokenWise design system and branding.
- Developed the responsive landing page.
- Created the pricing catalogue covering 23 models across seven providers.
- Implemented task-specific model quality tiers.
- Developed TypeScript types and Zod validation schemas.
- Built the dynamic workload analysis form with localStorage persistence.
- Implemented the deterministic cost optimization engine.
- Integrated model replacement, quality-constrained intelligent routing, prompt caching, batch processing and standalone Meterline discount calculations.
- Added automated tests for validation, workload management and cost calculations.
- Corrected Git remote configuration and outdated GitHub CLI credential helpers.
- Final validation: TypeScript, ESLint, production build, catalogue JSON parsing and `git diff --check` passed; 70 tests passed across four files.
- Connected the Analyze action to a dedicated `/results` experience with versioned localStorage persistence, input/result validation and recalculation from validated workloads.
- Built responsive financial metrics, accessible cost and signed-contribution charts, strategy explanations, workload details, model alternatives, source links and assumptions.
- Added edit, recalculate, new-analysis and non-sensitive summary-copy actions; consultation and price-notification CTAs remain clearly marked as unavailable placeholders.
- Added 17 focused results tests; final TypeScript, ESLint, production build and diff checks passed, with 87 tests passing across five files. Browser checks confirmed refresh restoration and no horizontal overflow at a 390px viewport.
- Added server-side Gemini natural-language workload intake with structured output validation, explicit nulls for unspecified values, production-catalogue model checks and a required human review before adding a workload.
- Added a Supabase migration for private public-report storage and atomic shared rate limits, with server-only credentials and fail-closed API behavior.
- Added consent-based public report creation, server-side workload revalidation and deterministic recalculation, 30-day bearer links, read-only report viewing and link revocation.
- Added 14 focused Phase 8 tests; final TypeScript and ESLint checks passed, the production build included all three API endpoints and `/reports/[token]`, the complete suite passed 101 tests across six files, and `git diff --check` passed. Browser checks confirmed intake layout at a 390px viewport, explicit missing-configuration feedback, and safe handling of an invalid report token.
- Live Gemini and Supabase behavior remains unverified until service credentials are configured and the migration is applied; the backend intentionally fails closed without them.
- Added a global $5-per-UTC-day Gemini intake budget using integer micro-USD, conservative pre-call reservations, usage-based settlement, stale/unknown pricing rejection, and a second atomic Supabase migration. Live enforcement remains unverified until all three migrations are applied to a configured Supabase project.
- Fixed workload form label associations so every input and select has a programmatic accessible name. Lighthouse-reported primary-action contrast was corrected while retaining the indigo palette.
- Final validation after the audit and security remediations: TypeScript, full ESLint, production build and `git diff --check` passed; 109 tests passed across six files.
- Responsive browser checks at 390px, 768px and 1280px found no horizontal overflow on the Analyze and Results routes. Lighthouse 13.8 on the production build reported: Results 90 performance / 100 accessibility / 100 best practices; Analyze 98 / 100 / 100; landing-page accessibility 100. The direct Results Lighthouse run used a fresh browser without a stored analysis, so it measured the empty state.
- The backend security review found that client-controlled forwarded-IP headers could bypass per-address rate limits if the production proxy did not overwrite them. Added timing-safe trusted-proxy authentication, strict canonical IP validation, and production `APP_ORIGIN` checks; direct client-supplied forwarded headers are no longer trusted.
- Added a Supabase Cron migration that purges expired public reports daily and cleans up old rate-limit and daily-budget records. The migration and live proxy integration remain unverified until deployed to a configured Supabase project.
- Added regression tests for forged Host/protocol values, absent origins, spoofed IP headers, invalid addresses and authenticated proxy identity; the final suite passed 109 tests across six files.

**Learned:**

- Handling provider-specific LLM pricing structures.
- Designing deterministic cost optimization algorithms.
- Preventing double-counted savings.
- Implementing schema validation and persistent client-side state.
- Testing financial calculations using synthetic fixtures.
- Handling incomplete pricing information conservatively.
- Separating model-assisted extraction from deterministic calculations and requiring user review of extracted values.
- Protecting bearer-link reports with explicit consent, hashed random tokens, expiry and shared server-side rate limits.
- Reserving worst-case model usage atomically before generation and reconciling actual provider usage against a global daily budget.
- Using Lighthouse and accessible-name inspection to catch contrast and form-label issues missed by unit tests.

**Stuck on:**

- Initial TypeScript and Vitest errors.
- Provider-specific caching and batch pricing limitations.
- Incomplete model context and output limits.
- GitHub CLI credential configuration issues.
- Ensuring optimization strategies do not produce overlapping savings.
- Live Gemini and Supabase validation requires project credentials and migration setup that were not available in this workspace.
- Live integration still requires a production proxy to set `x-real-ip` and `x-tokenwise-proxy-auth`, a configured canonical `APP_ORIGIN`, and the Supabase migrations to be applied.

**Tomorrow:**
- Configure Gemini and Supabase server-side credentials.
- Apply all required Supabase migrations.
- Verify production trusted-proxy compatibility and canonical-origin configuration.
- Test live AI workload intake, public report creation, revocation, rate limiting, daily budget enforcement and scheduled cleanup.
- Implement lead capture and transactional email functionality.
- Implement dynamic Open Graph images and social sharing metadata.
- Configure GitHub Actions CI and prepare Vercel deployment.
- Complete remaining responsive checks and Lighthouse testing with populated results.

## Day 3 — 2026-12-17
**Hours worked:** 7.0 (approximate)

**Shipped today:**

- Implemented and verified live Gemini workload interpretation with editable structured drafts.
- Applied four Supabase migrations and completed public-report creation, persistence, expiration and revocation work.
- Manually cleaned up expired report data.
- Verified public-report creation rate-limit rejection and database-level $5 exact/over-limit reservation behavior using rollback.
- Implemented lead capture for consultation and price-drop CTAs, duplicate-record prevention and Resend email failure handling.
- Verified successful Resend delivery to the registered recipient and lead preservation after email failure.
- Added dynamic report OG images and privacy headers for valid, invalid, revoked and expired report states.
- Vercel client-IP compatibility and IPv6 canonicalization passed local automated tests; production spoofing verification remains pending.
- Configured GitHub Actions CI using Node.js 24.
- Automated validation: 135 tests across 10 files, TypeScript, ESLint, Next.js typegen, production build and `git diff --check` passed.
- Incognito landing, analyzer, empty and populated Results pages rendered without visible hydration warnings; populated Results browser console showed no errors.
- Shared public report was verified in Incognito mode with no visible console errors or hydration warnings.

- Deployed TokenWise to Vercel production.
- Resolved production environment configuration and API failures using secure diagnostics.
- Verified hosted GitHub Actions: 135 tests across 10 files.
- Implemented lazy-loaded Results charts and improved accessibility contrast.
- Recorded production mobile Lighthouse performance scores of 95, 100 and 98 for Landing, Analyzer and Results respectively.
- Confirmed production lead storage and Resend connectivity.
- Identified Resend testing-domain recipient restrictions.

**Learned:**

- Debugging production environment configuration.
- Separating database storage from email delivery outcomes.
- Using Lighthouse metrics to identify main-thread blocking.
- Deferring expensive chart rendering without removing functionality.
- Validating report and lead flows independently.
- Testing database budget boundaries using transactional rollback.

**Stuck on:**

- Resend requires a verified sending domain for unrestricted delivery.
- Production spoofing, scheduled cleanup and concurrent budget checks remain pending.
- Remaining chart interactions and external social crawler behavior require verification.

**Tomorrow:**

- Complete GTM.md and UNIT_ECONOMICS.md.
- Conduct three genuine customer interviews and document them.
- Complete LANDING_COPY.md and METRICS.md.
- Verify scheduled database cleanup.
- Complete remaining production verification.
- Review pricing sources and assignment compliance.

## Day 4 — 2026-12-18
**Hours worked:** 0

**Shipped today:** Took a day off from coding to review UI design direction and reset before the frontend overhaul.

**Learned:** Stepping back after backend completion made it clear the initial dark-template UI felt too generic for a Product Hunt-style launch.

**Stuck on:** Selecting a visual direction that stays fast on mobile Lighthouse without adding heavy UI libraries.

**Tomorrow:** Redesign the frontend with a cohesive editorial design system, verify backend wiring end to end, and run responsive checks.

## Day 5 — 2026-12-19
**Hours worked:** 4.5 (approximate)

**Shipped today:**

- Audited all four backend API routes (`/api/workloads/interpret`, `/api/reports`, `/api/reports/[token]`, `/api/leads`) and verified all 135 existing Vitest tests pass before UI changes.
- Replaced the initial dark template with an editorial studio design system (warm drafting paper, dark charcoal executive bands, coral/teal accents, torn-edge audit receipt, custom zero-dependency SVG illustrations, and Light/Dark theme persistence).
- Rebranded the application, metadata, shared reports, emails, OG cards, and GitHub repository from TokenWise to Rightsize (`Manas235/RightSize`).
- Upgraded `/analyze` into a two-column live workbench with quick-start presets, live baseline estimates, segmented quality toggles, coral range sliders, and a real-time sticky draft receipt powered by the deterministic engine.
- Upgraded `/results` with a dark charcoal executive masthead, interactive Monthly / Annual / 3-Year horizon toggle, circular SVG savings gauge, retained-vs-reclaimed spend bar, strategy filter pills, ranked model comparison bars, and print-ready PDF styling.
- Added zero-dependency CSS animations, count-up currency transitions, and scroll reveals respecting `prefers-reduced-motion`.
- Migrated the application stack to the Rightsize backend architecture (Next.js 16.5.3 App Router, Anthropic plain-English intake with reserve-then-settle $5/day Upstash Redis budget, Neon Postgres report/lead store, Resend report emails, and graceful in-memory fallback when env vars are unset) paired with the Longhand editorial studio frontend.
- Verified `npm ci`, `eslint`, `type-check`, all Vitest unit & docs-drift tests, and production `next build`.

**Learned:**

- Pure synchronous execution of the deterministic engine makes real-time live cost previews on `/analyze` effortless without server latency or AI spend.
- Visual browser testing at 390px, ~794px, and 1280px catches chart label collisions, navbar bleed-through, and SVG overlap that unit tests never see.
- Zero-dependency CSS keyframes and `requestAnimationFrame` count-up hooks add tactile polish while preserving strong mobile Lighthouse performance.

**Stuck on:**

- Local testing of Gemini intake, public report creation, and Resend email returns 503 without `.env.local`; live API verification must run against Vercel production.
- Still need to finish the entrepreneurial and reflection markdown deliverables (`GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `RETRO.md`, and three real `CUSTOMER_CONVERSATIONS.md` interviews).

**Tomorrow:**

- Complete `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `RETRO.md`, and document three real interviews in `CUSTOMER_CONVERSATIONS.md`.
- Update `README.md` and `LANDING_COPY.md` with Rightsize branding, fresh screenshots, and the demo video link.
- Run final production Mobile Lighthouse and live API smoke tests on Vercel and push Day 6 commits.

## Day 6 — 2026-12-20
**Hours worked:** 2.0 (approximate)

**Shipped today:**

- Wired the Rightsize server adapters to production Gemini (`@google/genai`), Supabase (`public_reports`, `leads`, atomic `consume_rate_limit` and `$5/UTC day` `reserve_ai_daily_budget` / `settle_ai_daily_budget` RPCs), and Resend; fixed `SupabaseStore.saveLead()` to upsert on `normalized_email` so returning visitors receive fresh report links via email.
- Replaced mocked testimonial cards on the live landing page with factual deterministic workload savings playbooks (retaining the explicitly labeled `[MOCKED]` block in `LANDING_COPY.md` per spec).
- Fixed multi-workload plain-English intake (`src/lib/intake/prompt.ts` v4 and `src/lib/intake/schema.ts`) so sibling drafts without a repeated model name inherit the stack's model and display an `AI guess` badge instead of leaving Draft 2 blank; synced `PROMPTS.md` and added a regression test (57/57 Vitest tests passing across 5 files).
- Renamed the Vercel project to `rightsize` and migrated the live production domain to `https://rightsize-llm.vercel.app` (with automatic redirect from `tokenwise-roan.vercel.app`), updated `PUBLIC_APP_URL` / `APP_ORIGIN`, and synced `README.md`.

**Learned:**

- Multi-workload natural-language prompts frequently state a model once ("on GPT-4-class models") for several clauses; handling single-model inheritance cleanly in both the extraction prompt and deterministic normalizer avoids dead-end validation errors without guessing when no model was mentioned.
- Keeping an automated docs-drift test (`tests/docs.test.ts`) immediately catches stale prompt versions in `PROMPTS.md` before pushing to `main`.

**Stuck on:**

- Resend free-tier sandbox (`onboarding@resend.dev`) limits live inbox delivery to the verified account owner email; kept free-tier behavior while ensuring lead storage and `/r/[id]` shareable links succeed for all visitors.
- Still need to paste the hosted demo video URL into `README.md` and finalize real interview notes in `CUSTOMER_CONVERSATIONS.md` before final submission.

**Tomorrow:**

- Submission deadline (`2026-12-20, 11:59 PM IST`): complete `CUSTOMER_CONVERSATIONS.md`, add demo video URL to `README.md`, and run final Mobile Lighthouse verification on `https://rightsize-llm.vercel.app`.


