# Landing copy

## Hero

**Headline (9 words):** Find the cheaper model that does the same job.

**Subheadline (25 words):** Tell us what your LLM workloads do. We price them across 21 models, keep only those that clear your quality bar, and show every saving.

**Primary CTA:** Calculate my savings

**Secondary CTA (AI box):** Fill the form for me

## How it works (three steps)

1. **Describe:** a sentence is enough, or fill in the numbers.
2. **Check:** we show what we guessed; you correct it.
3. **Save:** per-workload plan, top 3 options, a link you can forward to whoever owns the bill.

## Social proof block (MOCKED: placeholder copy, not real customers)

> **[MOCKED]** "We were sending ticket tagging to our most expensive model. Rightsize showed us a $2,400/month line item we could cut in an afternoon." (Head of Engineering, Series A support-automation startup)
>
> **[MOCKED]** "The lever chart was the first time our finance lead understood where the LLM bill goes." (CTO, seed-stage legal-tech company)
>
> **[MOCKED]** 1,200+ workloads priced · $3.1M/year in savings found

Replace these with real quotes (with permission) from CUSTOMER_CONVERSATIONS.md and real counts once the tool is live. Until then they are not shown on the site.

## FAQ

**Is my data stored?**
Not while you use the calculator: it runs in your browser and remembers your inputs in local storage only. We save a report only when you ask for a link or leave your email, and the report holds workload numbers and results, never your email. If you use the plain-English box, that text is sent to an LLM to fill in the form, so don't paste secrets.

**How accurate is this?**
Prices are the exact public list prices, checked on the date shown on every report. Savings are an estimate: your real token counts, cache-hit rates and how much traffic is truly "easy" will differ. Treat the result as a shortlist of models worth testing on your own data, not a guarantee.

**How do you decide a cheaper model is "good enough"?**
Each model has a quality tier per task type, based on the Artificial Analysis Intelligence Index. You pick the bar and we only recommend models at or above it. The thresholds are public in MODEL_TIERS.md.

**Why don't the savings add up to more than my bill?**
Because we apply levers in order (model switch, routing, batch, caching), each on what the previous one left. Caching savings on a model you're about to replace aren't real, so we don't count them.

**What is Meterline and do I have to talk to anyone?**
Meterline sells committed LLM capacity below list price. The calculator is free with no sign-up. We only suggest a call when the savings are over $1,000 a month, and it's optional.
