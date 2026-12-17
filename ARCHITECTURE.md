# TokenWise architecture

## Phase 6 deterministic cost engine

The pure TypeScript engine lives under `src/lib/engine/`. It consumes validated workload lines, `models.json`, and `model-tiers.json`. It does not call an LLM or network service, mutate the catalogues, or round internal values.

### Modules and calculation flow

1. `index.ts` validates the catalogue/tier pair and provider-model relationships, resolves bounded assumptions, and coordinates each workload analysis.
2. `baseline.ts` prices the selected production model from standard USD-per-million-token rates and applicable context thresholds or time-dependent rates.
3. `eligibility.ts` filters alternatives by production lifecycle, task-specific minimum quality, verified input/context/output limits, catalogue membership, and complete input/output prices.
4. `model-selection.ts` creates a current-model baseline, every eligible full-replacement plan, and quality-compliant routing plans. Replacement candidates are not discarded only because their undiscounted rate is higher; every plan is priced through its supported batch/cache steps. Routing cannot fall below the user's selected task-quality floor.
5. `batch.ts` evaluates verified batch input/output prices on batchable requests for each plan; where a provider documents a batch discount modifier, it applies that modifier to the selected context-tier rates. Unpriced or inapplicable requests keep standard prices.
6. `caching.ts` evaluates verified cache reads, writes, misses, minimum prefixes, and storage charges only on non-batch request shares. An explicit no-separate-storage status is distinct from unknown storage pricing.
7. `meterline.ts` calculates the assignment's assumed Meterline discount as an independent alternative.
8. `recommendations.ts` ranks up to three cheaper eligible models and supplies task tier, source URLs, trade-offs, and limitations.
9. `shared.ts` contains pricing resolution, units, errors, result aggregation, and finite/non-negative cost and savings-reconciliation checks.
10. The Analyze page validates workload input before calling `analyzeWorkload`; it passes the validated analysis into the dedicated Results dashboard.

### Cost formulas

For `R` monthly requests, average input `I`, average output `O`, and applicable prices `Pi` and `Po` per million tokens:

```text
input cost  = R × I × Pi / 1,000,000
output cost = R × O × Po / 1,000,000
baseline    = input cost + output cost
```

The applicable context rate is selected using average input tokens. This is a workload-average assumption, not per-request tiering. For DeepSeek's time-dependent rates, peak is the default conservative proxy because the form does not record request times. Models without time-dependent rates use their standard catalogue prices. Missing prices or an uncovered context tier raise an explicit error; `null` is never treated as zero.

Candidate model cost uses the same workload token totals. Candidates with unknown limits, preview lifecycle, insufficient task quality, or incomplete pricing are excluded. Average input and output are checked separately against known limits and together against the context window; unknown limits are not unlimited.

### Optimization order and allocations

For every candidate plan, the engine:

1. Calculates its full allocated cost before discounts.
2. Applies supported batch pricing to the batchable request share.
3. Applies supported caching to the remaining non-batch share.
4. Records each strategy's incremental contribution against the cost remaining at that step.

It evaluates the current-model plan, every eligible cheaper full replacement, and every eligible routing allocation through those steps; it does not select a model solely by its initial price. It selects the lowest-cost technical plan, then compares that result against a separate Meterline-only plan. Replacement and routing are alternatives, never overlapping savings claims. Batch and cache requests are disjoint, even if a provider may support combined discounts.

```text
technical optimized cost = baseline
                         - model replacement OR routing savings
                         - incremental batch savings
                         - incremental cache savings

final optimized cost = min(best eligible technical plan, standalone Meterline plan)
total savings = baseline - final optimized cost
```

Every per-workload plan must have finite, non-negative cost no higher than its baseline when selected. A selected plan can show a negative contribution for a strategy that raised its intermediate cost (for example, a higher-priced replacement that becomes worthwhile after verified batch pricing); the compensating reductions remain explicit. Aggregate savings must reconcile to the sum of signed strategy contributions within a relative floating-point tolerance of `1e-12`; discrepancies beyond that fail analysis. No cost or savings clamping is used.

### Cache estimate

Repeated-prefix percentage determines only the number of repeated-prefix tokens; it is not the cache-hit rate. Defaults assume 10% of repeated-prefix tokens are cache reads, 1% are writes, and the rest are misses. The configured read/write shares must total no more than 100%. These are conservative engineering assumptions, not measured provider hit rates.

Writes use the standard input rate only when implicit-cache billing is explicitly verified; otherwise the configured retention must be covered by a verified duration-priced write rate. Storage is charged as:

```text
cache write tokens × max(configured minimum retention, selected write TTL)
  × storage USD per million token-hours / 1,000,000
```

An explicit `not-separately-billed` status permits a zero separate storage charge. For token-hour storage, the engine uses the selected cache-write TTL, not a shorter requested minimum; if an implicit-write lifetime is unknown, it skips hourly storage estimation. An explicit numeric zero rate is valid; missing or `unverified` cache pricing is not free and skips the cache plan with a warning. Cache output tokens are never discounted. Gemini 4 implicit-cache retention is opportunistic, not guaranteed; the engine's hit share remains an assumption. Its future announced paid-write rate is not applied to the catalogue verified on 2026-12-16.

### Routing, pricing and business assumptions

- The user-selected task tier is a hard floor for every model in a route; frontier requirements cannot be downgraded.
- The routing share and identification of simpler requests are assumptions, not measured workload characteristics. Because the form supplies only one average input/output profile, a mixture of models with those same per-request token averages cannot be cheaper than the best eligible full replacement. Routing therefore may be evaluated but will not be selected absent an actual cost advantage; estimating different request classes requires data the form does not collect.
- The assignment specifies an assumed flat 20% Meterline discount on “applicable list-price usage” but does not specify eligible components or stacking. The engine treats all baseline token list-price spend as the eligible pool and compares a Meterline-only plan against technical optimizations. It does not stack the assumption with model replacement, routing, batch, or caching; this is a conservative interpretation, not a verified Meterline offer.
- Regional surcharges are not applied because the form has no deployment-region input.
- Catalogue quality tiers do not prove workload-specific quality or feature parity. No benchmark outcome is fabricated or inferred by the engine.
- No request-level token variance, latency, throughput, availability, feature parity, infrastructure, negotiated pricing, or provider egress is estimated.
- Unknown cache rates, storage billing, minimum prefixes, duration rates, and model limits are reported or excluded rather than filled with estimates.

### Result contract

`AnalysisResult` contains current and optimized costs, monthly and annual savings, per-workload costs, selected plan and model request allocations, per-workload and aggregate signed strategy contributions, recommendations, reasoning, assumptions, warnings, pricing sources, and the catalogue verification date. Results are derived from validated inputs. Selected allocations are structured data, not inferred from explanation text.

## Phase 7 results dashboard

The Analyze page validates workload input, calculates the deterministic result, saves a versioned analysis envelope to `tokenwise-analysis-v1`, and navigates to `/results`. The envelope contains the workload input and result, but no customer information is added to the URL.

`results-state.ts` validates restored workload and result data with Zod, checks arithmetic and signed strategy-contribution reconciliation, and rejects invalid or outdated payloads. On each results-page load the saved workload is checked against the current catalogue and recalculated with the engine; the saved result is never treated as authoritative. Missing, invalid and unavailable storage/pricing states have explicit page feedback. The recalculated result is not persisted during restoration; explicit recalculation saves it.

`ResultsDashboard.tsx` renders headline financial metrics, conditional savings messaging, strategy summaries, workload details, eligible alternatives, assumptions and sources. The engine's per-workload selected plan and model request shares distinguish the selected overall plan from the independent list of model alternatives. Recharts visualizations compare current/optimized costs and show signed strategy contributions; each chart has a screen-reader-accessible data table. Native expandable details and an expand/collapse-all action expose workload reasoning without hiding warnings.

The original Phase 7 CTA placeholders were replaced by server-backed lead capture, consent-based public reports and transactional email during Day 3.

## Phase 8 natural-language intake

`WorkloadIntake.tsx` sends a bounded description to `POST /api/workloads/interpret`. The route enforces JSON content type, an 8 KiB body limit, a 10–2,000 character description limit, an explicit Origin header matched to the configured canonical `APP_ORIGIN` in production, and a shared Supabase-backed rate limit. Gemini is called only on the server through the installed Google GenAI SDK's Interactions API, with structured JSON output, `store: false`, a 20-second request timeout, and retries disabled.

The model is instructed to extract rather than calculate or optimize. All numeric fields are nullable; the prompt explicitly requires `null` unless the user supplied the value. Provider/model suggestions are matched against the production pricing catalogue, and unknown, mismatched, or preview model suggestions are cleared. Both the server response and client draft are Zod-validated. The UI leaves unknown data blank, requires the user to review and complete every required field, and validates the finished workload line before adding it. The intake never calls or changes the deterministic engine and does not persist the original natural-language description.

The description is sent to Google for processing. The UI warns users not to include credentials, names, or sensitive customer data. `GEMINI_API_KEY` and `GEMINI_MODEL_ID` are server-only variables; neither is exposed through a `NEXT_PUBLIC_` variable. The endpoint returns an explicit unavailable response if required configuration or shared rate limiting is unavailable.

### Hard daily AI spending limit

Gemini workload intake is guarded by a global `$5 USD` per-UTC-day budget, represented in integer micro-USD. Before generation, the server resolves `GEMINI_MODEL_ID` to a production Google model in the pricing catalogue and requires verified input/output prices, context/output limits, and a pricing verification date no more than seven days old. Missing or stale pricing fails closed.

The maximum charge is reserved before the provider call through the atomic `reserve_ai_daily_budget` Supabase RPC. The reservation prices the full verified input limit and twice the configured 512-token output ceiling (a conservative allowance for separately reported thinking tokens), using the highest applicable verified context/time-dependent list rates and rounding up to micro-USD. Requests whose maximum charge exceeds the daily limit are rejected. Because the form does not provide a Gemini token count, this deliberately over-reserves against the model context window; successful calls settle the reservation using provider usage metadata and release the difference. Missing/incomplete usage metadata or a failed generation consumes the full reservation. Unsafe or over-reservation usage blocks further app generation for that UTC day.

`supabase/migrations/202612160002_ai_daily_budget.sql` creates the private budget and reservation tables and atomic reserve/settle RPCs. The UTC date is validated in the database, and concurrent requests serialize through the daily budget row. Apply both Phase 8 migrations before enabling the configured intake; an unavailable budget database prevents Gemini generation. This cap governs only requests made through this application's workload-intake endpoint. It cannot constrain other clients using the same provider project/API key, provider-side billing changes, taxes, or charges outside the measured usage fields, and therefore is not a guarantee of total Google Cloud billing.

## Phase 8 Supabase and public reports

`src/lib/server/` contains server-only configuration, service-role client, request guards, database rate limiting, Gemini extraction, and report persistence. API handlers use the Node runtime. Apply migrations `202612160001_phase8_backend.sql`, `202612160002_ai_daily_budget.sql`, `202612160003_scheduled_cleanup.sql`, and `202612170001_lead_capture.sql` in order. They create private report, rate-limit, daily-budget and lead tables, atomic rate-limit/budget RPCs, and a daily Supabase Cron cleanup. Row-level security is enabled, direct table access is revoked from `anon` and `authenticated`, and only the server-side service role is granted table access. Keep the Supabase service-role key, rate-limit HMAC secret, trusted-proxy secret, Resend credentials and canonical app origin on the server.

Rate-limit windows are shared across application instances using Supabase: intake is limited to 12 requests/minute/address, report creation to 5/hour/address, report reads to 60/minute/address, and revocation to 5/minute/address. In production, the ingress proxy must overwrite `x-real-ip` with one canonical client IP and add `x-tokenwise-proxy-auth` with the server-only `TRUSTED_PROXY_SECRET`; the app compares the secret in constant time and accepts only a valid IP address. It ignores `x-forwarded-for`. Missing or incorrect proxy authentication, canonical origin, rate-limit configuration, or database availability fails closed. Local development uses one shared local bucket identity. Configure equivalent host-level protections as defense in depth.

For direct Vercel deployment, set server-side `CLIENT_IP_MODE=vercel` and rely on Vercel's platform-provided `x-vercel-forwarded-for`/`x-forwarded-for` headers. The app requires Vercel's `VERCEL=1` platform environment marker, rejects missing/malformed/conflicting/comma-separated addresses, validates the address with Node.js `isIP`, and does not trust `x-real-ip`, `x-forwarded-for` alone, or request headers attempting to change the mode. Where both Vercel headers are present, they must agree. `TRUSTED_PROXY_SECRET` is only required for `reverse-proxy` mode. This direct-ingress trust assumes Vercel overwrites and supplies those headers correctly; custom proxy behavior and Enterprise trusted-proxy arrangements require deployment-specific verification.

`POST /api/reports` accepts only explicit consent and validated workload input. It deliberately does not accept a client-calculated result: the server revalidates the workload against the catalogue and reruns the deterministic engine before storage. A cryptographically random 256-bit bearer token is returned once; only its SHA-256 hash is stored. The token is placed in the public report path, never alongside workload data in query parameters. Possession of this bearer link grants read and revoke access.

## Lead capture and transactional email

The results dashboard derives consultation/price-drop CTA eligibility from the recalculated `AnalysisResult`: consultation is shown above $1,000 monthly savings and price-drop signup below $50. The lead API is authoritative and revalidates/recalculates workload input before accepting a CTA, so client-supplied CTA or savings values cannot establish eligibility.

`POST /api/leads` uses the existing JSON size, same-origin, trusted-proxy rate-limit, Zod validation and fail-closed configuration patterns. It stores only the lead fields and server-calculated estimated savings in Supabase; public report payloads contain workload and analysis data, not lead PII. `202612170001_lead_capture.sql` enables RLS, revokes table access from `public`, `anon`, and `authenticated`, grants access to `service_role`, and enforces a unique normalized email. A lead remains stored if public-report or email operations fail.

When explicit report consent is present, the API creates a normal 30-day bearer-link public report and constructs `${PUBLIC_APP_URL}/reports/<token>`. Resend delivery uses server-only `RESEND_API_KEY` and `RESEND_FROM_EMAIL`; provider rejection or transport failure is stored as email failure and returned separately. The API is allowed to return lead storage success with `emailDelivered: false` (202) and must never claim email success unless provider delivery is reported successful. Live lead storage and registered-recipient Resend delivery were verified on 2026-12-17; unrestricted delivery with a verified domain and duplicate-email delivery remain pending.

Reports are read-only snapshots, expire after 30 days, and include workload names, providers/models, usage values, calculated costs, recommendations, assumptions, and warnings. Creation requires a separate disclosure and checked consent. The client does not persist bearer tokens. Public retrieval is rate-limited, validated again against the stored-analysis contract, sent with `Cache-Control: no-store`, and marked `noindex`/`nofollow` with a `no-referrer` policy. Expired links are removed on access or creation, and the `202612160003_scheduled_cleanup.sql` migration schedules a daily 03:17 UTC purge of expired reports and stale rate-limit/daily-budget rows using Supabase Cron (`pg_cron`). Anyone holding the bearer link can view or revoke it. The public page includes a revocation action; if the link is lost, the owner cannot recover it without an account or stored token.

## Day 3 dynamic report social cards

Valid public report pages use `generateMetadata()` to set report-specific Open Graph and Twitter summary-large-image metadata. The 1200×630 sibling `opengraph-image.tsx` route calls the server-side public-report validator and only renders calculated monthly savings, annual savings and savings percentage for available reports. Invalid, expired and revoked reports receive unavailable/no-store responses and do not render report data. The route and report metadata are force-dynamic/no-store so revocation or expiry cannot remain usable through stale image caching. Report image generation uses Supabase report data only and does not call Gemini or consume the AI budget. Metadata and image payloads exclude lead email, company, role and spend-band fields.

Current verification results and remaining checks are documented in TESTS.md.

`/reports/[token]` renders only validated stored results and is read-only. Report creation, retrieval, and revocation return explicit errors; no public report is created when consent, configuration, rate limiting, validation, or persistence fails. Accounts and private access control remain outside the current implementation. Email, scheduled retention and production ingress are described in their respective sections.

## Day 3 production deployment

- Hosting: Vercel, connected to the GitHub main branch.
- Canonical origin: https://tokenwise-roan.vercel.app
- APP_ORIGIN and PUBLIC_APP_URL use the canonical origin.
- Direct Vercel ingress uses CLIENT_IP_MODE=vercel.
- Credentials remain server-side.
- Supabase provides persistent reports, leads, rate limits and AI budget accounting.
- Resend provides transactional email integration.
- Unrestricted email requires a verified sending domain.
- GitHub Actions validates TypeScript, ESLint, tests and production builds.

## Results rendering performance

LazyResultsCharts.tsx defers expensive chart rendering
until needed. ResultsDashboard.tsx retains the financial
summary and workload analysis experience, while
ResultsCharts.tsx provides the visualizations.

The optimization preserves deterministic calculations,
pricing, recommendations, chart data and backend behavior.
Production mobile Results performance reached 98,
compared with an earlier score of 84. The workloads
differed between audits.

See TESTS.md for recorded results and outstanding checks.
