# TokenWise

**Smarter models. Lower AI costs.**

TokenWise is a workload-based LLM cost analysis application. It helps teams estimate monthly model spend, compare eligible alternatives, and understand potential savings using a deterministic TypeScript engine and a documented pricing catalogue.

## The problem

Choosing an LLM based only on its headline input price can lead to misleading cost comparisons. Real estimates also depend on output tokens, request volume, model limits, task-specific quality requirements, caching, batch eligibility, and provider pricing restrictions. TokenWise makes these assumptions visible and calculates estimates from workload inputs instead of generating savings claims with an LLM.

## Implemented features

- Responsive TokenWise landing page and multi-workload analysis form.
- Workload persistence in browser `localStorage`, with input validation.
- Pricing catalogue of **23 models from seven providers**, with task-specific quality tiers and source/verification metadata.
- Deterministic cost engine covering:
  - Baseline input and output token costs.
  - Quality- and capability-constrained cross-provider model alternatives.
  - Model replacement and configurable intelligent-routing estimates.
  - Provider-supported batch rates and conservative prompt-cache estimates.
  - A standalone, assumed Meterline discount alternative.
- `/results` dashboard with calculated financial metrics, charts, workload details, model alternatives, assumptions, and pricing sources. Restored analyses are recalculated from validated workload inputs.
- Optional Gemini workload-description intake. Gemini proposes structured fields only; users must review and complete them before adding a workload.
- Consent-based public report creation, read-only viewing, and link revocation through Supabase-backed APIs.
- Server-side shared rate limits, a global **$5 per UTC day** Gemini intake budget, and a scheduled expired-data cleanup migration.

Estimates are based on catalogue list prices and workload averages. They are not provider quotes, guaranteed savings, or verified workload-specific model performance.

## Technology

| Area | Technology |
|---|---|
| Application | Next.js 16.5.1 App Router, React 19.3.1, TypeScript |
| Styling and UI | Tailwind CSS 4.3.3, Lucide React |
| Validation | Zod |
| Charts | Recharts |
| AI intake | Google GenAI SDK (`@google/genai`), server-side Gemini Interactions API |
| Persistence and server controls | Supabase JavaScript client and PostgreSQL migrations |
| Tests and linting | Vitest 5.1.2, ESLint 10 |

## Project layout

```text
src/
  app/
    page.tsx                 Landing page
    layout.tsx               Shared application layout
    globals.css              Global design tokens and styles
    analyze/                 Workload analysis route
    api/
      reports/               Public report create/read/revoke APIs
      workloads/interpret/   Gemini workload intake API
    reports/[token]/         Read-only public report route
    results/                 Results dashboard route
  components/                Shared, form, intake, and results UI
  data/
    models.json              Pricing catalogue
    model-tiers.json         Task-specific quality tiers and evidence
  lib/
    engine/                  Deterministic optimization engine
    server/                  Server-only Gemini, Supabase, and API helpers
    ai-budget.ts             Daily-budget pricing and arithmetic
    schemas.ts               Shared Zod schemas
tests/
  fixtures/                  Synthetic cost-engine test data
  cost-engine.test.ts
  phase-eight.test.ts
  production-cost-scenarios.test.ts
  results-state.test.ts
  schemas.test.ts
  workload-state.test.ts
supabase/
  migrations/                Ordered database migrations
```

## Run locally

Prerequisites: a supported Node.js version and npm. In Windows PowerShell, use the `.cmd` shims:

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
# Edit .env.local locally; do not commit it or paste secrets into chat.
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000). The deterministic analysis and local results experience can be explored without configuring Gemini or Supabase. Server-backed features fail closed until configured.

Run the project checks:

```powershell
npx.cmd tsc --noEmit
npx.cmd eslint .
npx.cmd vitest run
npm.cmd run build
git diff --check
```

The equivalent package scripts are `npm.cmd run type-check`, `npm.cmd run lint`, and `npm.cmd test`.

## Environment configuration

Copy `.env.example` to `.env.local` for local work. Keep all values server-side; never rename secrets with a `NEXT_PUBLIC_` prefix, commit secret values, or put them in URLs.

| Variable | Purpose |
|---|---|
| `APP_ORIGIN` | Exact canonical production origin, including scheme and host, e.g. `https://app.example.com`; no path or trailing route. Required by production same-origin mutation checks. |
| `GEMINI_API_KEY` | Server-only Google Gemini API key. |
| `GEMINI_MODEL_ID` | Model ID to use for intake; must resolve to a production Google Gemini catalogue entry with current verified prices and limits. |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase service-role key. It bypasses row-level security and must never reach the browser. |
| `RATE_LIMIT_SECRET` | Server-only HMAC key used to hash rate-limit identities. |
| `TRUSTED_PROXY_SECRET` | Shared secret used to authenticate the ingress proxy's canonical client-IP header. |

Use the deployment platform's secret manager in production. Do not copy real values into this README.

### Supabase setup and production ingress

Apply the migrations in chronological order to the target Supabase project:

1. [`202612160001_phase8_backend.sql`](supabase/migrations/202612160001_phase8_backend.sql) — private public-report and rate-limit tables; atomic fixed-window rate-limit RPC.
2. [`202612160002_ai_daily_budget.sql`](supabase/migrations/202612160002_ai_daily_budget.sql) — private daily AI budget and reservation tables; atomic reservation and settlement RPCs.
3. [`202612160003_scheduled_cleanup.sql`](supabase/migrations/202612160003_scheduled_cleanup.sql) — enables Supabase Cron (`pg_cron`) and schedules the daily expired-data purge.

Before production exposure, configure an ingress proxy that **overwrites** incoming `x-real-ip` with one validated client IP and sets `x-tokenwise-proxy-auth` to the same secret as `TRUSTED_PROXY_SECRET`. The application validates that secret in constant time, accepts only a valid IP address, and does not trust `x-forwarded-for`. The proxy must not pass through a client-supplied proxy-auth header. Configure `APP_ORIGIN` to the exact public origin; production mutation endpoints reject missing or mismatched `Origin` headers and do not derive trust from request-controlled `Host` or forwarded-protocol headers.

The migrations and production proxy configuration have not been verified against a live Supabase project or deployed ingress. Supabase service configuration and an applied migration set are required for Gemini intake, public reports, shared rate limits, the daily budget, and scheduled cleanup.

## Cost methodology

The engine calculates monthly baseline spend from requests and average per-request tokens:

```text
input cost  = monthly requests × average input tokens × input USD/MTok ÷ 1,000,000
output cost = monthly requests × average output tokens × output USD/MTok ÷ 1,000,000
baseline    = input cost + output cost
```

It uses the production pricing catalogue and model-tier evidence. Applicable context pricing is selected from average input length, and DeepSeek time-dependent pricing uses the peak rate as a conservative proxy because the form does not capture request times. Unknown required prices or limits are not treated as zero or unlimited; unsupported estimates are skipped or fail explicitly.

### Optimization strategies

- **Model replacement:** Evaluate production alternatives that satisfy the task-specific quality floor, workload token/context limits, and verified pricing requirements. Cross-provider alternatives are allowed; preview, incompatible, or unknown-limit models are excluded.
- **Intelligent routing:** Evaluate a configurable share assumed to contain simpler requests. This share is an engineering assumption, not measured workload complexity. Every route must respect the user's minimum task-specific quality tier.
- **Prompt caching:** Repeated-prefix percentage estimates eligible prefix volume; it is not automatically a cache-hit rate. The default cache estimate assumes 10% of repeated-prefix tokens are reads, 1% are writes, and the rest are misses. Verified read/write prices, minimum prefix, storage billing, and duration restrictions are required; output tokens are not cached.
- **Batch processing:** Apply verified batch prices only to the workload's eligible batchable-request share. Remaining requests use applicable standard rates. Unknown or unsupported batch prices are not estimated.
- **Meterline:** Compare a standalone plan applying the assignment's assumed flat 20% discount to baseline list-price usage. This is a Meterline business assumption, not a verified provider or Meterline offer.

For technical plans, the engine prices allocated usage, applies supported batch prices, then estimates caching only on the disjoint non-batch share. It evaluates each full replacement/routing plan together with its applicable discounts before selecting the lowest-cost technical plan. Replacement and routing are alternatives. The Meterline-only plan is compared separately; it is not stacked with technical discounts. This prevents the same requests from receiving overlapping savings.

Savings are the baseline minus the selected plan. Internal values retain precision; signed strategy contributions must reconcile with total savings within the engine's floating-point tolerance. These estimates do not model request-level token distributions, provider egress, regional surcharges, negotiated prices, latency, throughput, availability, infrastructure, or verified model quality for an individual workload.

## Validation results

The latest recorded final QA run completed with:

- TypeScript check — passed.
- ESLint — passed.
- Production build — passed.
- `git diff --check` — passed.
- **Vitest: 109 tests passed across six test files.**

Responsive browser checks of Analyze and Results at 390px, 768px, and 1280px found no horizontal overflow. Lighthouse 13.8 on the production build reported Results **90 performance / 100 accessibility / 100 best practices**, Analyze **98 / 100 / 100**, and landing-page accessibility **100**. The Results audit was run in a fresh browser without a stored analysis, so it measured the empty state. Live Gemini, Supabase, proxy, and scheduled-cleanup integration is still pending.

## Engineering decisions and trade-offs

1. **Keep financial calculations deterministic and separate from Gemini.** This makes estimates reproducible and testable, but means the AI intake only extracts user-stated fields and cannot interpret results as a financial authority.
2. **Fail closed on unknown prices, limits, and unsupported discount metadata.** This avoids false savings from treating missing values as free or unlimited, at the cost of fewer recommendations and skipped optimizations.
3. **Treat replacement and routing as alternative plans and keep batch/cache allocations disjoint.** This makes savings attribution auditable and avoids double-counting, but does not estimate unverified discount stacking even where a provider integration might allow it.
4. **Use a global, atomic, worst-case Gemini reservation before generation.** This protects the app-level daily budget against concurrent requests and missing usage data; pricing the full model input limit is conservative and may reject intake earlier than actual usage would require.
5. **Use local browser storage for the analysis workflow and explicit bearer-link consent for public reports.** This avoids requiring accounts for the current experience, but local analyses are browser-specific and possession of a public report URL grants access until expiry or revocation.

## Known limitations

- The model catalogue and quality tiers reflect their recorded verification date and must be reviewed as providers change models and prices.
- Quality tiers and catalogue metadata are not proof of workload-specific quality or provider feature parity.
- Meterline's assumed discount is not an independently verified offer; actual eligible charges and stacking terms are unknown.
- Gemini extraction, Supabase persistence, atomic rate limiting/budget enforcement, trusted-proxy headers, and scheduled cleanup have not been live-verified in a configured deployment.
- The `$5` cap covers this application's Gemini intake calls, not other clients sharing a provider account, taxes, price changes, or charges outside reported usage.
- Public report links are bearer credentials. There are no user accounts, email-based recovery, or private access controls.
- Lead capture, transactional email, deployment, and live service configuration remain pending.

## Project presentation — pending

### Screenshots

- **Landing page:** _Pending — add a real project screenshot._
- **Workload analysis:** _Pending — add a real project screenshot._
- **Results dashboard:** _Pending — add a real project screenshot._

### Demo video

_Pending — add a real recording after capture; no demo video is included yet._

### Live deployment

_Pending — no live deployment URL is available yet._
