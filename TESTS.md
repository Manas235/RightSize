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

## Final audit validation

- `npx.cmd tsc --noEmit`: passed.
- `npx.cmd eslint .`: passed without warnings.
- `npx.cmd vitest run`: passed, **70 tests across 4 files**.
- `npm.cmd run build`: passed; `/`, `/_not-found`, and `/analyze` were statically generated.
- `git diff --check`: passed.
