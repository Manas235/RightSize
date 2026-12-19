# Rightsize

**Smarter models + lower AI costs.**

Rightsize is a free, zero-login LLM cost optimizer built for engineering leads, founders, and AI product teams who want to audit their API spend without guesswork. Describe your workloads in plain English (via optional Gemini intake) or model them directly in a live workbench to see verified cross-provider alternatives, prompt caching, batch pricing, routing, and Meterline committed-capacity savings — calculated deterministically in TypeScript with zero discount double-counting.

- **Live deployment:** [https://tokenwise-roan.vercel.app](https://tokenwise-roan.vercel.app)
- **Repository:** [https://github.com/Manas235/RightSize](https://github.com/Manas235/RightSize)

---

## Screenshots & Demo Video

### Screenshots
- **Landing page:** _Pending — capture from deployed URL after Day 5 Vercel deploy._
- **Live analyzer workbench (`/analyze`):** _Pending — capture from deployed URL._
- **Executive audit results (`/results`):** _Pending — capture from deployed URL._

### Demo video
- _Pending — add 2–3 minute walkthrough link before Day 6 submission._

---

## The problem

Most teams pick a frontier LLM at launch and never revisit it — sending simple classification, extraction, and nightly batch jobs to expensive flagship models without prompt caching or batch pricing. Choosing a replacement based only on headline input price is misleading because real spend depends on output tokens, context limits, task-specific quality tiers, and provider pricing restrictions. Rightsize keeps all cost math deterministic and makes every pricing source and assumption visible on the report.

---

## Implemented features

- **Editorial studio UI & Light/Dark themes:** Warm drafting-paper and dark-charcoal studio design system with zero-dependency SVG illustrations, count-up savings transitions, scroll reveals (`prefers-reduced-motion` compliant), and print/PDF export.
- **Live two-column analyzer workbench (`/analyze`):** Multi-workload editor with quick-start presets, live baseline spend badges, segmented quality controls, coral range sliders, `localStorage` persistence, and a real-time sticky draft receipt powered directly by the deterministic engine.
- **Optional plain-English AI intake (`POST /api/workloads/interpret`):** Server-side Google Gemini extraction with strict Zod schema validation, explicit nulls for unspecified values, required human review before adding a workload, automatic fallback to the manual form, and a global **$5/UTC day** atomic Supabase spend cap.
- **Verified multi-provider catalogue:** **23 production models across 7 providers** (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Groq, Together AI) with task-specific quality tiers (`MODEL_TIERS.md`) and official pricing sources (`PRICING_SOURCES.md`).
- **Deterministic cost engine (`src/lib/engine/`):**
  - Baseline input + output token cost with context-window pricing thresholds.
  - Quality- and capability-constrained cross-provider model replacement.
  - Configurable intelligent routing respecting minimum task quality floors.
  - Conservative prompt-caching estimates and provider-verified batch rates kept strictly disjoint (zero double-counting).
  - Standalone Meterline 20% committed-capacity comparison (clearly labeled as an assignment assumption).
- **Executive results dashboard (`/results`):** Dark charcoal savings masthead with Monthly / Annual / 3-Year horizon toggle, circular SVG savings gauge, retained-vs-reclaimed spend meter, torn-edge audit receipt, lazy-loaded Recharts visualizations, featured strategy bento grid with filters, ranked model alternatives with visual cost-comparison bars, and full assumptions/sources disclosure.
- **Lead capture & transactional email (`POST /api/leads`):** High-savings (`>$1,000/mo`) Meterline consultation CTA and low-savings (`<$50/mo`) price-drop watch CTA with explicit dual consent, server-side eligibility checks, Supabase persistence, duplicate protection, and Resend email delivery.
- **Shareable public reports & dynamic OG cards (`/reports/[token]`):** Consent-based 30-day revocable bearer links (stripping email/company PII) with dynamic `1200×630` Open Graph & Twitter card images (`opengraph-image.tsx`), privacy headers (`noindex, nofollow, no-store`), and scheduled `pg_cron` cleanup.
- **CI & automated testing:** GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) running `next typegen`, `tsc --noEmit`, `eslint`, **135 Vitest tests across 10 files**, and `next build` on every push to `main`.

> Estimates are based on verified catalogue list prices and workload averages. They are not provider quotes, guaranteed savings, or verified workload-specific model performance.

---

## Technology

| Area | Technology |
|---|---|
| Framework | Next.js 16.5.1 App Router, React 19.3.1, TypeScript |
| Styling & Motion | Tailwind CSS 4.3.3, Lucide React, zero-dependency CSS keyframes & SVG art |
| Validation | Zod |
| Visualizations | Recharts (lazy-loaded via `IntersectionObserver`) + custom SVG gauges |
| AI intake | Google GenAI SDK (`@google/genai`), server-side Gemini Interactions API |
| Backend & Persistence | Supabase PostgreSQL (4 ordered migrations), Resend transactional email |
| Testing & CI | Vitest 5.1.2 (135 tests), ESLint 10, GitHub Actions (Node.js 24) |

---

## Project layout

```text
src/
  app/
    page.tsx                 Landing page
    layout.tsx               Shared layout, ThemeProvider, metadata
    globals.css              Editorial studio tokens, print CSS, animations
    analyze/                 Live two-column workload workbench
    results/                 Executive results dashboard
    reports/[token]/         Read-only shared report & dynamic OG image
    api/
      workloads/interpret/   Server-side Gemini intake + $5/day budget guard
      reports/               Consent-based public report create/read/revoke APIs
      leads/                 Lead capture + Resend transactional email API
  components/
    Brand.tsx, Navbar.tsx, Footer.tsx, ThemeProvider.tsx
    StudioArt.tsx, AnimatedCurrency.tsx, Reveal.tsx
    LandingPageSections.tsx, WorkloadCard.tsx, WorkloadIntake.tsx
    results/                 ResultsDashboard, LazyResultsCharts, ResultsCharts,
                             LeadCaptureForm, PublicReportView
  data/
    models.json              23-model verified pricing catalogue
    model-tiers.json         Task-specific quality tiers & benchmark evidence
  lib/
    engine/                  Deterministic optimization engine
    server/                  Server-only Gemini, Supabase, Resend, IP/rate-limit helpers
    ai-budget.ts             Integer micro-USD daily budget math
    schemas.ts               Shared Zod schemas
tests/                       135 automated Vitest tests across 10 test files
supabase/migrations/         4 ordered PostgreSQL + pg_cron migrations
```

---

## Quick start

### 1. Install and run locally

Prerequisites: Node.js 20+ (CI uses Node 24) and npm. On Windows PowerShell, use `npm.cmd` / `npx.cmd`.

```bash
git clone https://github.com/Manas235/RightSize.git
cd RightSize
npm ci
cp .env.example .env.local
# Edit .env.local with your own keys (never commit .env.local)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The landing page, live `/analyze` workbench, deterministic cost engine, and `/results` dashboard work offline without any API keys. Server-backed routes (Gemini intake, public report links, lead capture) intentionally fail closed (`503`) until configured.

### 2. Run checks

```bash
npm run type-check
npm run lint
npm test
npm run build
```

### 3. Deploy (Vercel + Supabase)

1. Apply all four migrations in [`supabase/migrations/`](supabase/migrations/) in chronological order (`202612160001_phase8_backend.sql`, `202612160002_ai_daily_budget.sql`, `202612160003_scheduled_cleanup.sql`, `202612170001_lead_capture.sql`).
2. Connect `Manas235/RightSize` to Vercel and configure the server-only environment variables below.
3. Set `CLIENT_IP_MODE=vercel` for direct Vercel deployments (or `CLIENT_IP_MODE=reverse-proxy` with `TRUSTED_PROXY_SECRET` behind a custom ingress proxy).

### Environment variables

Copy `.env.example` to `.env.local`. Keep every secret server-side (never prefix secrets with `NEXT_PUBLIC_`).

| Variable | Purpose |
|---|---|
| `APP_ORIGIN` | Exact canonical production origin (e.g. `https://tokenwise-roan.vercel.app`) for same-origin mutation checks. |
| `PUBLIC_APP_URL` | Exact public app origin used for report URLs in transactional emails and social metadata. |
| `GEMINI_API_KEY` | Server-only Google Gemini API key for optional plain-English workload intake. |
| `GEMINI_MODEL_ID` | Production Google Gemini catalogue model ID used for intake extraction. |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase service-role key (never exposed to the browser). |
| `RATE_LIMIT_SECRET` | Server-only HMAC key used to hash per-IP rate-limit identifiers. |
| `CLIENT_IP_MODE` | `vercel` for direct Vercel deployments or `reverse-proxy` for authenticated custom ingress. |
| `TRUSTED_PROXY_SECRET` | Required only in `reverse-proxy` mode to authenticate the ingress proxy's `x-tokenwise-proxy-auth` header. |
| `RESEND_API_KEY` | Server-only Resend API key for transactional report emails. |
| `RESEND_FROM_EMAIL` | Verified Resend sender address, e.g. `Rightsize <reports@example.com>`. |

---

## Decisions

1. **Keep all financial math deterministic and isolate Gemini to optional field extraction.**
   Cost breakdowns, model filtering, and strategy attribution run in pure TypeScript (`src/lib/engine/`) so every dollar figure is reproducible, unit-tested, and instantaneous (enabling live previews on `/analyze`). Gemini is used strictly to draft structured fields from plain English, with mandatory user review before calculation.
2. **Fail closed on missing prices, unknown limits, and unsupported discount metadata.**
   Unknown prices or context limits are never silently treated as `$0` or unlimited. Skipping unverified optimizations yields fewer aggressive claims, but guarantees engineers can defend every number in front of finance.
3. **Keep model replacement, intelligent routing, and Meterline non-stacking; keep batch and cache traffic disjoint.**
   Within technical plans, batch pricing applies only to the batchable share and prompt caching applies only to the disjoint non-batch share. Replacement and routing are evaluated as mutually exclusive alternatives, and Meterline's assumed 20% discount is evaluated as a standalone comparison — eliminating double-counted savings.
4. **Enforce a global, atomic, worst-case `$5/UTC day` Gemini budget reservation in Postgres before calling the LLM.**
   Pre-reserving worst-case token spend in integer micro-USD via a Supabase RPC prevents race conditions or missing usage metadata from blowing past the daily cap, even though conservative reservations may reject edge-case requests earlier than actual token usage would require.
5. **Zero-login `localStorage` workflow + explicit dual-consent revocable bearer links for sharing.**
   Removing authentication eliminates onboarding friction for cold visitors arriving from social links while keeping raw workloads local by default. Public sharing and lead emails require explicit opt-in consent, strip PII from `/reports/[token]`, and allow immediate link revocation.

---

## Validation summary

- **Latest automated suite (2026-12-19, Day 5):** `eslint` (0 errors, 0 warnings), `tsc --noEmit` (0 errors), **135/135 Vitest tests** across 10 files, and `next build` passed.
- **Production Mobile Lighthouse (recorded Day 3 on `https://tokenwise-roan.vercel.app`):**

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| Landing (`/`) | 95 | 100 | 100 | 100 |
| Analyzer (`/analyze`) | 100 | 100 | 100 | 100 |
| Populated Results (`/results`) | 98 | 100 | 100 | 100 |

*(Fresh mobile Lighthouse re-verification on the Day 5 Rightsize UI deploy is scheduled for Day 6.)*

---

## Known limitations

- Catalogue pricing and quality tiers reflect their recorded verification date (`2026-12-16`) and should be re-verified as providers adjust rates.
- Meterline's flat 20% committed-capacity discount is an assignment assumption, not a verified commercial quote.
- Public report URLs act as revocable 30-day bearer credentials without user accounts.
- Unrestricted Resend delivery to arbitrary external recipients requires a verified custom sending domain; lead persistence is tracked independently from email delivery status.
