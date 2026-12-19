# Unit economics

> Every number below is an assumption, stated so it can be argued with. Replace them as real data arrives.

## What a converted customer is worth

Assumptions about Meterline's model:

- Meterline resells committed capacity at **20% below list** and buys it at **~30% below list** (volume commitments with providers), so its gross margin is **10 points of list price**, i.e. **12.5% of what the customer pays**.
- A typical converted customer is the GTM target: **$20k/month list-price spend** before Rightsize.
- After following the Rightsize plan, their list-equivalent spend drops ~40% to **$12k/month**. (We should be honest that the tool shrinks the bill: Meterline earns on what remains, and wins trust by doing that.)
- Contract: **12 months**, typical life **24 months**.

| | Per month | Per year |
| --- | --- | --- |
| Customer pays Meterline (12k × 0.8) | $9,600 | $115,200 (ACV) |
| Meterline's capacity cost (12k × 0.7) | $8,400 | $100,800 |
| **Gross profit** | **$1,200** | **$14,400** |

**Lifetime gross profit ≈ $28,800** (24 months). With a 3:1 LTV:CAC target, Meterline can spend up to **~$9,600 to acquire one customer**.

## CAC by channel

Rightsize itself costs almost nothing to run: hosting is on free tiers, and the AI box is capped at $5/day (≤ $150/month). The real cost is people's time, valued at $75/hour for marketing work and $150/hour for a sales call (prep, call, follow-up ≈ 2 hours = $300 per call).

| Channel (from GTM.md) | Cost to run | Reports produced (assumed) | Cost per report |
| --- | --- | --- | --- |
| Founder outreach (week 1) | 15 h = $1,125 | 25 | $45 |
| Content + community replies | 20 h = $1,500 | 150 | $10 |
| Show HN / Product Hunt | 10 h = $750 | 300 | $2.50 |
| Newsletter data stories | 12 h = $900 | 100 | $9 |
| Meterline billing-data emails (existing accounts) | ~$0 marginal | 50 | ~$0 |

Blended over the first 600 reports: **≈ $7 per report**, plus $150/month for the AI cap.

## Conversion rates needed

Funnel: **report → call booked → paying customer**.

CAC per customer = (cost per report ÷ report→call rate + cost per call) ÷ call→close rate.

With $7 per report and $300 per call:

| report → call | call → close | CAC per customer | Within $9,600? |
| --- | --- | --- | --- |
| 2% | 20% | ($7 / 0.02 + $300) / 0.2 = **$3,250** | Yes, comfortably |
| 1% | 15% | ($700 + $300) / 0.15 = **$6,667** | Yes |
| 0.5% | 10% | ($1,400 + $300) / 0.1 = **$17,000** | No |

**Break-even line:** roughly **1% of reports booking a call and 15% of calls closing**. Since only ~15% of reports are expected to show savings over $1,000/month, that means **~7% of qualified reports must book a call**. That is the number to watch.

## What must be true for $1M ARR in 18 months

Counting ARR as Meterline revenue from customers sourced by Rightsize:

- $1,000,000 ÷ $115,200 ACV ≈ **9 customers** at the typical size. Allowing for a mix of smaller accounts (average ACV $50k), **20 customers**.
- At 1% report→call and 15% call→close, each customer needs ~670 reports: **20 × 670 ≈ 13,400 reports in 18 months ≈ 750 per month**, about 25 a day.
- At ~50% visitor→report, that's ~1,500 visitors a month: achievable with a launch spike, the share loop, and one data-story post a month. It does **not** need paid acquisition.

So $1M ARR requires: (1) roughly 750 reports a month sustained, (2) qualified users actually booking calls (≥ 7% of qualified reports), (3) Meterline closing 15%+ of those calls, and (4) customers averaging ≥ $50k ACV, i.e. still spending ≥ $5k/month at list after optimizing.

If ARR is counted as **gross profit** instead, the same 20 customers make ~$125k/year; reaching $1M of gross profit would need ~160 customers, which is a different, sales-led business. The tool is a lead source, not the whole engine.
