# Metrics

Rightsize is a lead-generation tool most people use a few times a year: when the bill jumps, when a model launches, at budgeting time. Daily active users would measure the wrong thing. What matters is whether it finds real savings for people who can act on them, and whether those people raise their hand.

## North Star: qualified reports per week

**Reports showing savings over $1,000/month where the user left an email or booked a call.**

Why: it combines the three things the business needs in one count. It measures **value delivered** (big savings found), **trust** (they gave an email after seeing the result) and **pipeline** (these are exactly the accounts Meterline sells to). It can't be gamed by traffic alone: a viral post that brings hobbyists raises visits, not this number.

## Three input metrics

1. **Completed reports from new visitors (activation).** Visitors who reach a result ÷ visitors. Drives volume into the funnel. The AI box exists to move this number, so split it by "used AI box" vs "manual form" and by intake outcome.
2. **Share rate and visits per share (growth loop).** Reports shared ÷ reports, and new visitors arriving from `/r/<id>` links. A forwarded report lands with someone who has the same problem, often the person who owns the budget.
3. **Capture rate on qualified reports.** Emails + calls ÷ reports with savings over $1,000/month. Measures whether the result is trusted enough to act on.

## What I'd instrument first

A single event stream with the report's savings band attached to each event, so every funnel step can be cut by "would this be a Meterline customer?":

- `landing_view` (with referrer and UTM)
- `intake_submitted` → `intake_result` with outcome (`ok / cached / rate_limited / budget / invalid / upstream`) and latency
- `draft_accepted` with the number of AI guesses the user edited (a proxy for extraction quality)
- `result_viewed` with savings band and verdict
- `share_link_created`, `report_viewed` (with `is_owner`), `og_image_served`
- `lead_submitted` with kind (`save_report / meterline_call / price_alert`)

Server-side, the intake cost per call and daily spend vs cap.

## What would make me change direction

- **< 10% of reports qualify (> $1,000/month savings) after 500 reports.** The audience is too small to matter to Meterline. Move the GTM upmarket: target engineering managers at Series B+ companies, or build a CSV usage import so larger teams can run it in one step.
- **< 5% of qualified reports convert to email or call.** People don't trust the result. Invest in proof: a live spot-check (same prompt, two models, side by side) before anything else.
- **Users edit more than half of the AI's guesses.** The intake isn't saving them work. Fix the prompt or default the form to manual.
