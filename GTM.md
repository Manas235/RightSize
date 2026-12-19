# Go-to-market

> Draft built on stated assumptions. Validate against CUSTOMER_CONVERSATIONS.md and replace guesses with what interviewees said.

## Exact target user

**Founding engineer or CTO at a seed-to-Series-A startup (5–40 people) that ships an LLM feature to customers and spends $2k–$30k a month on LLM APIs.** They chose a model at launch (usually a frontier one, because quality mattered for the demo), traffic grew, and nobody has revisited the choice. They own the bill but have no FinOps person and no time for a pricing spreadsheet across seven providers.

Secondary: the engineering manager at a later-stage company who has just been asked to "cut AI spend 30%".

## The moment they need this

One of three things just happened:

1. **The invoice jumped.** The monthly OpenAI or Anthropic bill crossed a round number ($5k, $10k) and the CEO or finance asked "why".
2. **A model launch.** A provider shipped a cheaper model and the team is wondering whether it's good enough to switch to.
3. **Fundraising or budgeting.** Gross margin on the AI feature is under scrutiny.

They search for: "llm api cost calculator", "openai vs claude price per token", "reduce openai api costs", "prompt caching savings", "batch api discount", "cheapest model for classification".

## Where they spend time

- **Hacker News** (Show HN, and comment threads on every model-pricing launch)
- **X:** AI-engineering accounts and lists (people who post model benchmarks, pricing teardowns, and provider changelogs)
- **Newsletters:** Latent Space, TLDR AI, Ben's Bites, The Pragmatic Engineer
- **Communities:** Latent Space Discord, MLOps Community Slack, r/LocalLLaMA, r/OpenAI, r/ClaudeAI, Indie Hackers
- **Provider forums and Discords** (OpenAI developer forum, Anthropic Discord), where "why is my bill so high" threads appear weekly

## First 100 users in 30 days, no paid budget

| Week | Action | Expected users |
| --- | --- | --- |
| 1 | Personally run the tool for 15 founders I can reach (friends, alumni, interviewees). Sit with them while they use it; fix what confuses them. Ask each to share their report link with one peer. | 15–25 |
| 2 | Publish "We priced the same support bot on 21 models" as a blog post and X thread, with the lever-waterfall image. Answer every "my API bill is high" thread in the communities above with a specific, helpful reply and a link to a pre-filled example. | +30 |
| 3 | **Show HN** with the honest framing: deterministic engine, open methodology, public price sources, no sign-up. Be in the thread all day answering pricing questions. | +40–80 |
| 4 | Pitch the three newsletters a data story ("routing 30% of chat traffic to a small model saves X% on average across N reports"), using aggregated anonymised report data. Submit to Product Hunt with the share loop polished. | +20–50 |

The share link is the multiplier: every report someone forwards to a co-founder or finance is a warm visit with the savings figure already in the preview image.

## A channel only Meterline can use

**Meterline's gateway and billing data.** Meterline already sees real traffic across many customers: actual cache-hit rates, actual share of "easy" requests per task, actual price changes. That lets it (a) publish benchmark reports no one else can ("median team over-pays 4.2× on classification"), (b) replace Rightsize's assumed routing shares with measured ones, which makes the tool more accurate than any competitor's, and (c) email every account whose provider just changed prices a pre-filled Rightsize report. Its existing customers are also a referral base: "send this to a founder friend whose bill is too high".

## Good week-1 numbers

Assuming ~1,000 visitors from the launch post and HN:

- 40% start the calculator or AI box (400)
- 50% of those reach a result (200 reports)
- 15% of reports show savings above $1,000/month (30 qualified)
- 8% of all reports leave an email (16), 25% of qualified ones (≈8)
- 2–3 Meterline calls booked
- 10% of reports shared (20 links), bringing ~0.3 new visitors per share

If visitors arrive but fewer than 30% reach a result, the intake is the problem, not distribution.
