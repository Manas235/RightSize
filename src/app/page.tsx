import { Calculator } from "@/components/Calculator";
import { HeroFinOpsVisual } from "@/components/HeroFinOpsVisual";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { CATALOG_VERSION, MODELS } from "@/lib/catalog/models";
import { PROVIDERS, PROVIDER_IDS } from "@/lib/catalog/providers";

const PROVIDER_SUMMARY = PROVIDER_IDS.map((id) => {
  const list = MODELS.filter((m) => m.provider === id);
  const minInput = Math.min(...list.map((m) => m.standard.input));
  return {
    id,
    name: PROVIDERS[id].name,
    count: list.length,
    minInput: minInput < 1 ? `$${minInput.toFixed(2)}` : `$${minInput.toFixed(0)}`,
  };
});

const LEVER_CARDS = [
  {
    step: "01",
    tag: "Biggest win first",
    title: "Model right-sizing",
    body: "Match each workload to the cheapest production model that clears your Artificial Analysis Intelligence Index quality floor for that task type.",
    rule: "Re-prices every token before any other lever runs.",
  },
  {
    step: "02",
    tag: "10–30% easy traffic",
    title: "Intelligent routing",
    body: "Split predictable, simple queries to a fast small tier while routing complex edge cases to your chosen anchor model.",
    rule: "Assumed task split is disclosed explicitly on every report.",
  },
  {
    step: "03",
    tag: "Up to 50% off",
    title: "Batch & off-peak API",
    body: "Apply real provider batch pricing (or DeepSeek off-peak windows) strictly to the traffic share that can wait up to 24 hours.",
    rule: "Never claimed for real-time interactive chat traffic.",
  },
  {
    step: "04",
    tag: "Up to 90% read cut",
    title: "Prompt caching",
    body: "Price repeated system prompts and shared RAG context using each provider's real cache read/write rates — never stacked onto batched calls.",
    rule: "Automatic caching already on OpenAI/Gemini isn't double-counted.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Describe or enter",
    text: "Type a plain-English description of your stack or fill in the workload sheet directly. Every AI-estimated field is badged as an AI guess for you to review.",
  },
  {
    num: "02",
    title: "Audit every lever",
    text: "Our deterministic TypeScript engine runs all 4 levers sequentially against 21 official provider price sheets — zero LLM guesswork in the math.",
  },
  {
    num: "03",
    title: "Share with your team",
    text: "Generate a clean shareable report URL with a dynamic Open Graph savings card for Slack, finance, or engineering review. Contact info is never exposed publicly.",
  },
];

const WORKLOAD_SCENARIOS = [
  {
    tag: "Support Chat Bot",
    detail: "40k chats/mo · 1,500 in / 400 out · 40% repeated prefix",
    body: "Moving from a flagship model to a good-enough tier with 30% easy-query routing and explicit prefix caching cuts monthly spend by over 95%.",
    foot: "Model switch + routing + caching",
  },
  {
    tag: "Nightly Ticket Tagger",
    detail: "200k jobs/mo · 600 in / 100 out · 100% batchable",
    body: "Classification saturates early on quality benchmarks. Pairing a small open-weight or flash model with 24-hour batch/off-peak pricing eliminates most of the invoice.",
    foot: "Small-tier switch + 24h batch",
  },
  {
    tag: "RAG Knowledge Assistant",
    detail: "80k queries/mo · 3,000 in / 500 out · shared context",
    body: "Long system prompts and shared retrieval prefixes benefit immediately from provider cache read pricing — measured only on non-batched traffic so savings stay real.",
    foot: "Right-sized tier + prompt caching",
  },
];

const FAQ = [
  {
    q: "Is my data stored?",
    a: "Not while you use the calculator: it runs in your browser and remembers your last inputs in local storage only. A report is saved on our server only when you ask for a shareable link or leave your email, and it contains the workload numbers and results, never your email. If you use the plain-English box, your description is sent to an LLM to fill in the form; don't paste anything secret into it.",
  },
  {
    q: "How accurate is this?",
    a: "The prices are exact public list prices, checked on the date shown under every report. The savings are an estimate: your real token counts, cache-hit rate and how much traffic is truly 'easy' will differ. Treat the result as a shortlist of models worth testing on your own data, not a guarantee.",
  },
  {
    q: "How do you decide a cheaper model is 'good enough'?",
    a: "Each model gets a quality tier per task type from the Artificial Analysis Intelligence Index. You choose the bar (must stay frontier, good enough, or cheapest that works) and we only recommend models at or above it. The thresholds are published in MODEL_TIERS.md in the repo.",
  },
  {
    q: "Why don't the levers double-count savings?",
    a: "We apply them in a fixed order (model switch, routing, batch, caching) and each one is measured on what the previous step left. Nothing is counted twice, and a lever that wouldn't save money isn't used.",
  },
  {
    q: "What is Meterline and do I have to talk to anyone?",
    a: "Meterline sells committed LLM capacity at 20% below list price and runs a routing gateway. The calculator is free with no sign-up. We show Meterline's effect separately and only suggest a call when savings exceed $1,000 a month.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      <main id="main-content" className="flex-1">
        {/* ---------- Relevant LLM Cost Hero Band ---------- */}
        <section className="rs-paper-grid relative overflow-clip border-b border-[var(--rs-rule)]">
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-24 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-10 lg:px-8 lg:pt-20 lg:pb-24">
            <div className="relative z-10">
              <p className="rs-anim-up inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
                <span className="rs-pulse-dot h-2 w-2 rounded-full bg-[var(--rs-second)]" aria-hidden="true" />
                Free LLM Cost Audit · Zero Login Required
              </p>

              <h1 className="rs-serif rs-anim-up rs-delay-1 mt-4 text-[clamp(38px,4.9vw,64px)] leading-[1.03] tracking-[-0.025em] text-[var(--rs-text)]">
                Find the cheaper model that does the{" "}
                <span className="italic text-[var(--rs-accent)]">same job.</span>
              </h1>

              <p className="rs-anim-up rs-delay-2 mt-5 max-w-[48ch] text-[16px] leading-[1.7] text-[var(--rs-muted)]">
                Tell us what your LLM workloads do. We price them across {MODELS.length} verified
                models from {PROVIDER_IDS.length} providers, keep only those that clear your quality
                bar, and show every saving without double-counting.
              </p>

              <div className="rs-anim-up rs-delay-3 mt-8 flex flex-wrap items-center gap-3">
                <a href="#calculator" className="rs-btn">
                  Calculate my savings
                </a>
                <a href="#levers" className="rs-btn rs-btn-ghost">
                  See the 4 levers
                </a>
              </div>

              {/* Crisp Proof Bar */}
              <dl className="rs-anim-up rs-delay-3 mt-9 grid grid-cols-2 gap-4 border-t border-[var(--rs-rule)] pt-6 sm:grid-cols-4">
                <div>
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                    Catalogue
                  </dt>
                  <dd className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">{MODELS.length} models</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                    Providers
                  </dt>
                  <dd className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">{PROVIDER_IDS.length} live</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                    Math engine
                  </dt>
                  <dd className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">100% code</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
                    Sign-up
                  </dt>
                  <dd className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">None</dd>
                </div>
              </dl>
            </div>

            <div className="relative z-10 pb-2 sm:pb-6">
              <HeroFinOpsVisual />
            </div>
          </div>
        </section>

        {/* ---------- Live Multi-Provider Price Coverage Strip ---------- */}
        <section
          aria-label="Supported LLM providers and verified starting prices"
          className="rs-surface border-b border-[var(--rs-rule)] py-7"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-muted)]">
                Official public list prices across {PROVIDER_IDS.length} providers
              </p>
              <span className="font-mono text-[11px] text-[var(--rs-muted)]">
                Catalogue verified {CATALOG_VERSION}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
              {PROVIDER_SUMMARY.map((p) => (
                <a
                  key={p.id}
                  href="#calculator"
                  className="rs-card rs-card-lift flex flex-col justify-between px-3.5 py-3"
                >
                  <span className="text-sm font-semibold text-[var(--rs-text)]">{p.name}</span>
                  <span className="mt-1 font-mono text-[11px] text-[var(--rs-muted)]">
                    {p.count} models · from {p.minInput}/1M
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- 4 Sequential Cost Levers Band ---------- */}
        <section
          id="levers"
          aria-labelledby="levers-heading"
          className="rs-paper scroll-mt-20 border-b border-[var(--rs-rule)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
                  Deterministic Lever Order
                </p>
                <h2
                  id="levers-heading"
                  className="rs-serif mt-2 text-[clamp(30px,3.8vw,48px)] leading-[1.06] text-[var(--rs-text)]"
                >
                  Four levers in strict sequence. Zero double-counting.
                </h2>
              </div>
              <p className="max-w-[44ch] text-sm leading-relaxed text-[var(--rs-muted)]">
                Each lever is measured strictly on what the previous step left behind — so caching
                savings on a model you just replaced are never counted twice.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {LEVER_CARDS.map((card) => (
                <article
                  key={card.step}
                  className="rs-card rs-card-lift flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold tracking-widest text-[var(--rs-accent)]">
                        LEVER {card.step}
                      </span>
                      <span className="rounded-[2px] bg-[var(--rs-paper)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--rs-muted)]">
                        {card.tag}
                      </span>
                    </div>
                    <h3 className="rs-serif mt-4 text-2xl text-[var(--rs-text)]">{card.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--rs-muted)]">
                      {card.body}
                    </p>
                  </div>
                  <p className="mt-5 border-t border-[var(--rs-rule)] pt-3 font-mono text-[11px] text-[var(--rs-text)]/80">
                    {card.rule}
                  </p>
                </article>
              ))}
            </div>

            {/* Standalone Meterline Strip */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-[var(--rs-rule)] bg-[var(--rs-card)] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="rounded-[2px] bg-[var(--rs-second)]/20 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--rs-text)]">
                  + Meterline 20%
                </span>
                <p className="text-sm text-[var(--rs-muted)]">
                  Shown separately on top of your optimized DIY bill as an assumed committed-capacity
                  discount — only surfaced for a call when savings exceed $1,000/month.
                </p>
              </div>
              <a
                href="#calculator"
                className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)] underline underline-offset-4 hover:opacity-80"
              >
                Try with your traffic →
              </a>
            </div>
          </div>
        </section>

        {/* ---------- Interactive Calculator & Audited Receipt Band ---------- */}
        <section
          id="calculator"
          aria-label="LLM cost calculator"
          className="rs-surface scroll-mt-20 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Calculator />
          </div>
        </section>

        {/* ---------- How It Works Band ---------- */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="rs-paper scroll-mt-20 border-t border-[var(--rs-rule)] py-16 sm:py-22"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-end gap-4 md:grid-cols-2">
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
                  Workflow
                </p>
                <h2
                  id="how-heading"
                  className="rs-serif mt-2 text-[clamp(30px,3.8vw,48px)] leading-[1.06] text-[var(--rs-text)]"
                >
                  From bloated API bill to defensible plan in 60 seconds.
                </h2>
              </div>
              <p className="max-w-[46ch] text-sm leading-relaxed text-[var(--rs-muted)] md:justify-self-end">
                Every recommendation traces directly to a published Artificial Analysis benchmark
                tier and an official provider price page.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((s) => (
                <article key={s.num} className="rs-card rs-card-lift p-6">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-[var(--rs-accent)] font-mono text-xs font-bold text-white">
                    {s.num}
                  </span>
                  <h3 className="rs-serif mt-4 text-2xl text-[var(--rs-text)]">{s.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--rs-muted)]">{s.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Common Workload Playbooks (Taped Studio Notes) ---------- */}
        <section
          id="stories"
          aria-labelledby="stories-heading"
          className="rs-paper border-t border-[var(--rs-rule)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="stories-heading"
                className="rs-serif text-[clamp(28px,3.4vw,42px)] text-[var(--rs-text)]"
              >
                Where teams find the biggest cuts.
              </h2>
              <a
                href="#calculator"
                className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[var(--rs-accent)] underline underline-offset-4 hover:opacity-80"
              >
                Test your own numbers →
              </a>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {WORKLOAD_SCENARIOS.map((item, idx) => (
                <figure key={item.tag} className="flex flex-col gap-4">
                  <div
                    className={`rs-taped flex min-h-[190px] flex-col justify-between p-6 ${
                      idx === 1 ? "md:rotate-[1deg]" : "md:-rotate-[1.1deg]"
                    } hover:rotate-0`}
                  >
                    <p className="rs-serif text-lg leading-relaxed text-[#2340b0]">{item.body}</p>
                    <span className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b6862]">
                      {item.foot}
                    </span>
                  </div>
                  <figcaption className="px-1">
                    <b className="block text-sm font-semibold text-[var(--rs-text)]">{item.tag}</b>
                    <span className="font-mono text-xs text-[var(--rs-muted)]">{item.detail}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- FAQ Accordion + Sticky Note ---------- */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="rs-surface scroll-mt-20 border-t border-[var(--rs-rule)] py-16 sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:px-8">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
                FAQ
              </p>
              <h2
                id="faq-heading"
                className="rs-serif mt-2 text-[clamp(30px,3.8vw,48px)] leading-[1.06] text-[var(--rs-text)]"
              >
                Questions, answered plainly.
              </h2>
              <a href="#calculator" className="rs-postit mt-8 w-full max-w-[270px] p-5">
                <p className="rs-serif text-base leading-relaxed text-[#2340b0]">
                  Still skeptical? Drop in your current monthly request count and inspect every
                  formula and source URL yourself.
                </p>
                <span className="mt-3 block font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#ef5a3c]">
                  Jump to calculator →
                </span>
              </a>
              <p className="mt-6 font-mono text-xs text-[var(--rs-muted)]">
                Price catalogue version {CATALOG_VERSION}.
              </p>
            </div>

            <div className="border-t border-[var(--rs-rule)]">
              {FAQ.map(({ q, a }) => (
                <details key={q} className="group border-b border-[var(--rs-rule)]">
                  <summary className="rs-serif flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-xl text-[var(--rs-text)] sm:text-[22px]">
                    <span>{q}</span>
                    <svg
                      viewBox="0 0 22 22"
                      className="h-5 w-5 shrink-0 fill-none stroke-[var(--rs-accent)] transition-transform duration-300 group-open:rotate-45"
                      strokeWidth={2.3}
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M11 3.5v15M3.5 11h15" />
                    </svg>
                  </summary>
                  <p className="pb-5 pr-8 text-sm leading-relaxed text-[var(--rs-muted)]">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Dark Charcoal Final CTA Band ---------- */}
        <section className="rs-dark-band border-t border-white/10 py-16 sm:py-20">
          <div className="mx-auto flex max-w-4xl flex-col items-center px-4 text-center sm:px-6 lg:px-8">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3ec0bb]">
              Deterministic LLM Cost Optimizer
            </p>
            <h2 className="rs-serif mt-3 text-[clamp(30px,4vw,50px)] leading-[1.06] text-[#f4f2ea]">
              Audit your API bill before your next invoice.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#f4f2ea]/75 sm:text-base">
              No login, no API keys, no credit card. Paste your traffic volume and get a
              source-backed optimization plan in under a minute.
            </p>
            <a href="#calculator" className="rs-btn mt-8">
              Calculate my savings now
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
