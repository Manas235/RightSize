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
10. The Analyze page validates workload input before calling `analyzeWorkload`; it reports transparent feedback but does not implement a results dashboard.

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

### Result contract and scope

`AnalysisResult` contains current and optimized costs, monthly and annual savings, per-workload costs and recommendations, per-strategy incremental savings, reasoning, assumptions, warnings, pricing sources, and the catalogue verification date. Results are derived from validated inputs. Phase 6 does not add Gemini integration, persistence, backend services, charts, or the Phase 7 dashboard.
