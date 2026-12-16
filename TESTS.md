# Tests and validation

## Commands

Run from the repository root:

```powershell
npx.cmd tsc --noEmit
npx.cmd eslint .
npx.cmd vitest run
npm.cmd run build
git diff --check
```

The deterministic engine's synthetic arithmetic fixtures are in `tests/fixtures/cost-models.ts`; they are not production prices. Engine regression cases live in `tests/cost-engine.test.ts`. Production-catalogue scenarios exercise the actual data in `src/data/models.json` and `src/data/model-tiers.json`.

## Engine coverage

The synthetic engine suite contains 45 tests and covers:

- Input/output baseline arithmetic, multiple workloads, zero-token workloads, and monthly/annual reconciliation.
- Replacement eligibility, task-quality floors, frontier protection, provider/model mismatch, preview exclusion, unknown limits, and best-final-plan selection, including candidates whose higher base prices are offset by verified batch rates.
- Cache reads, writes, explicit zero prices, implicit standard-rate writes, storage charges/no-separate-storage, unsupported/unverified caching, minimum-prefix and retention restrictions.
- Partial batch optimization, unknown batch prices, and context-specific batch ineligibility.
- Peak/off-peak pricing, context thresholds, unknown prices, finite arithmetic, recommendation ranking and source URLs.
- Meterline as a non-stacked alternative; signed strategy contributions, savings bounds, contribution reconciliation, and determinism.

Three production-catalogue tests exercise six hypothetical workloads across OpenAI, Anthropic, Google Gemini, and DeepSeek, plus OpenAI and Anthropic context-dependent cache rates. The test suite also retains Phase 4 schema and Phase 5 workload/persistence tests.

### Production-catalogue calculation examples

The following are reproducible estimates for explicitly hypothetical workload inputs using the catalogue verified on 2026-12-16. They are not observed customer results.

| Workload | Baseline/month | Optimized/month | Selected plan | Notes |
|---|---:|---:|---|---|
| Frontier coding, OpenAI GPT-6.3 Astra | $86.40 | $69.12 | Standalone Meterline assumption | No cheaper frontier alternative met verified limit requirements; warning emitted. |
| Good-enough summarization, Anthropic Claude Fable 5.2 | $720.00 | $9.00 | Full replacement with GPT-6 Luna | Current Fable token limits are incompletely verified; emitted as a warning. |
| High-volume classification, Anthropic Claude Fable 5.2 | $800.00 | $10.00 | Full replacement with GPT-6 Luna | Hypothetical 100,000 requests/month; current Fable token limits warning retained. |
| Repeated prefixes, Google Gemini 4 Carbon | $1,500.00 | $1,200.00 | Standalone Meterline assumption | Cache-only technical plan: $1,424.00 (estimated $76.00 savings); Meterline is cheaper and is not stacked. |
| 100%-batchable classification, Google Gemini 4 Carbon | $300.00 | $150.00 | Verified batch rates | Batch applies to this workload's eligible requests; no cache discount is stacked. |
| DeepSeek Flash during peak proxy period | $12.00 | $9.60 | Standalone Meterline assumption | Peak is used because request timing is unknown; limits warning retained. |

Across those six workloads, the calculated baseline is **$3,418.40/month**, selected optimized cost is **$1,447.72/month**, and savings are **$1,970.68/month**. Contributions reconcile: $1,501.00 from replacement, $150.00 from batch, and $319.68 from standalone Meterline. No customer data or measured savings are implied.

Production threshold regressions also verified:

- GPT-6.3 Astra at 300,000 average input tokens: baseline **$480.60/month**, cache-optimized **$436.20/month**, using its verified Long rates and 30-minute cache-write rate.
- Claude Haiku 5.5 at 150,000 average input tokens: baseline **$7.50/month**, cache-optimized **$6.90/month**. The 15-minute configured retention selects the documented 1-hour cache-write rate, not the shorter/cheaper 5-minute rate.
- The same Haiku high-context workload with 100% batchability costs **$3.75/month** after the verified 50% batch modifier is applied to its over-100K input price.

Model-limit metadata is incomplete for several production records. The engine prices a selected existing model when its prices are known but warns about unknown limits and excludes such models from automatic recommendations; it does not treat unknown limits as unlimited.

## Calculation example

For 100 monthly requests with 1,000 input tokens each, no output tokens, and a synthetic input rate of `$10 / 1M tokens`:

```text
baseline = 100 × 1,000 × $10 / 1,000,000 = $1.00/month
```

An eligible synthetic alternative at `$2 / 1M input tokens` costs `$0.20/month`, saving `$0.80/month` or 80%. These values demonstrate the formula only; they are not production prices or a customer forecast.

## Phase 6 final audit validation (before Phase 7)

- `npx.cmd tsc --noEmit`: passed.
- `npx.cmd eslint .`: passed without warnings.
- `npx.cmd vitest run`: passed, **70 tests across 4 files**.
- `npm.cmd run build`: passed; `/`, `/_not-found`, and `/analyze` were statically generated.
- `git diff --check`: passed.

## Phase 7 results dashboard coverage

`tests/results-state.test.ts` contains 17 focused cases covering USD and percentage formatting, exact savings-message thresholds, non-finite display input, signed strategy contribution percentages, versioned result persistence, missing/corrupted/outdated data, workload/result mismatch, storage clearing, zero-cost and zero-savings results, selected model allocations, multiple-workload summaries, contribution reconciliation, and avoiding workload names in copied summaries.

The dashboard recalculates restored results from validated workload inputs. Chart tables expose the underlying current/optimized workload costs and signed strategy contributions to assistive technology. See the final validation results below.

## Phase 7 final validation

- `npx.cmd tsc --noEmit`: passed after the production build generated the current Next.js route types; the earlier concurrent invocation raced with type generation and was rerun successfully.
- `npx.cmd eslint .`: passed.
- `npx.cmd vitest run`: passed, **87 tests across 5 files**.
- `npm.cmd run build`: passed; `/`, `/_not-found`, `/analyze`, and `/results` were statically generated.
- `git diff --check`: passed.
- Browser verification: direct `/results` navigation showed the empty state; Analyze-to-results flow, refresh restoration, workload editing, expand/collapse, recalculation, and summary copying worked. At a 390px viewport, the rendered document had no horizontal overflow.

## Phase 8 backend and public-report coverage

`tests/phase-eight.test.ts` initially contained 14 focused tests covering bounded/strict intake requests, explicit nulls for unprovided workload values, numeric bounds, production-model matching and rejection of unknown/preview/mismatched model suggestions, explicit public-report consent, strict report payloads, the 30-day expiry interval, bearer-token shape and hashing, report creation response validation, JSON body size/content-type/parsing guards, same-origin mutation checks, and trusted external-origin comparison behind a reverse proxy.

The public report API intentionally accepts workload input rather than a client-provided `AnalysisResult`; report creation revalidates the input against the production catalogue and recalculates through the deterministic engine before storing. Retrieval revalidates the stored envelope and expiry. The test suite does not call Gemini or Supabase; live service behavior requires server credentials and the Phase 8 SQL migration to be configured.


### Phase 8 configuration and execution

Copy the blank keys from `.env.example` into a local server-only environment file. Configure `GEMINI_API_KEY`, `GEMINI_MODEL_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RATE_LIMIT_SECRET`, `APP_ORIGIN`, and `TRUSTED_PROXY_SECRET`.

Never commit actual credentials or use `NEXT_PUBLIC_` prefixes for secrets. Apply all three Supabase migrations in chronological order. Configure the production proxy to authenticate trusted client-IP headers and enable host-level rate limiting.
Run the same five validation commands listed above. Without configured credentials and migration, the backend routes intentionally fail closed; unit tests exercise deterministic schemas and guards, not live upstream services or the deployed Postgres migration.

### Phase 8 final validation

- `npx.cmd tsc --noEmit`: passed.
- `npx.cmd eslint .`: passed without warnings.
- `npx.cmd vitest run`: passed, **101 tests across 6 files**.
- `npm.cmd run build`: passed; `/api/reports`, `/api/reports/[token]`, `/api/workloads/interpret`, and `/reports/[token]` were included as dynamic routes.
- Browser verification: `/analyze` displayed the intake and required the description; a test request returned the expected explicit missing-configuration response (`RATE_LIMIT_SECRET`) before any Gemini request. At a 390px viewport, the page had no horizontal overflow. An invalid public token showed the unavailable state without exposing report data.
- The Supabase migration and live Gemini/Supabase interactions were not executed because this workspace has no configured service credentials/project.

## Final QA audit — 2026-12-16

- TypeScript, ESLint, production build and Git diff checks passed.
- Vitest: 109 tests passed across six test files.
- Added regression coverage for daily AI budget calculations, stale and unknown pricing, proxy authentication, canonical-origin validation and spoofed-header rejection.
- Analyze and Results responsive checks at 390px, 768px and 1280px showed no horizontal overflow.
- Production Lighthouse 13.8 results:
  - Analyze: Performance 98, Accessibility 100, Best Practices 100.
  - Results empty state: Performance 90, Accessibility 100, Best Practices 100.
  - Landing page: Accessibility 100.
- Implemented atomic daily AI budget reservations with a $5 UTC daily limit.
- Improved workload form accessibility and CTA color contrast.
- Live Gemini, Supabase migrations, trusted-proxy configuration and scheduled cleanup remain unverified pending deployment.
- Full responsive coverage and populated Results Lighthouse verification remain pending.