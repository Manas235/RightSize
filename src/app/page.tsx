import { Calculator } from "@/components/Calculator";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { DrawnPlus, HeroAuditStage, HeroBgArt, StepLineArt } from "@/components/StudioArt";
import { CATALOG_VERSION, MODELS } from "@/lib/catalog/models";
import { PROVIDER_IDS } from "@/lib/catalog/providers";

const STEPS = [
  {
    title: "Describe or enter",
    text: "Write a plain-English sentence or fill in your workloads. Every AI guess is badged for you to check before any math runs.",
  },
  {
    title: "Levers run in order",
    text: "Model switch, routing, batch API, and prompt caching apply sequentially on what the prior step left — zero double-counting.",
  },
  {
    title: "Share the receipt",
    text: "Get a public link with a dynamic Open Graph savings card. Contact details are stripped automatically.",
  },
];

const MOCKED_STORIES = [
  {
    quote:
      "We were sending 200k nightly ticket tags to our most expensive frontier model. Rightsize showed us a $2,400/month line item we cut in an afternoon.",
    name: "Head of Engineering",
    role: "Series A support-automation startup (Mocked)",
  },
  {
    quote:
      "The torn-edge audit receipt and lever waterfall was the first time our finance lead understood where the LLM API bill actually goes.",
    name: "CTO",
    role: "Seed-stage legal-tech company (Mocked)",
  },
  {
    quote:
      "Seeing the top 3 models next to their Artificial Analysis tiers and exact trade-offs let us switch our chat bot in one sprint without guessing.",
    name: "Staff AI Engineer",
    role: "Series B developer-tools team (Mocked)",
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
        {/* ---------- Studio Hero Band (Warm Drafting Paper) ---------- */}
        <section className="rs-paper relative overflow-clip border-b border-[var(--rs-rule)]">
          <HeroBgArt />
          <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:px-8 lg:py-20">
            <div className="relative z-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
                LLM Cost Optimizer · Zero Sign-Up
              </p>
              <h1 className="rs-serif mt-3 text-[clamp(42px,5.6vw,78px)] leading-[1.02] tracking-[-0.025em] text-[var(--rs-text)]">
                <span className="block">Same quality.</span>
                <span className="block">
                  Priced <DrawnPlus /> cut.
                </span>
              </h1>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <a href="#calculator" className="rs-btn">
                  Calculate my savings
                </a>
                <svg
                  width={56}
                  height={32}
                  viewBox="0 0 58 34"
                  aria-hidden="true"
                  className="rs-line-art hidden sm:block"
                >
                  <path d="M54 28C42 30 22 26 12 12" />
                  <path d="M8 20L11 10L20 13" />
                </svg>
              </div>
              <p className="mt-5 max-w-[44ch] text-[15.5px] leading-[1.7] text-[var(--rs-muted)]">
                {MODELS.length} models across {PROVIDER_IDS.length} providers, priced from official public pages.
                <br />
                Model switch, routing, batching, and caching — audited with zero double-counting.
              </p>
            </div>

            <div className="relative z-10 lg:-mr-6">
              <HeroAuditStage />
            </div>
          </div>
        </section>

        {/* ---------- Calculator & Audited Receipt Band (Crisp White Surface) ---------- */}
        <section id="calculator" aria-label="LLM cost calculator" className="rs-surface scroll-mt-20 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Calculator />
          </div>
        </section>

        {/* ---------- How It Works Band (Warm Paper + Dashed Flight Path) ---------- */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="rs-paper scroll-mt-20 border-t border-[var(--rs-rule)] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-end gap-4 md:grid-cols-2">
              <h2 id="how-heading" className="rs-serif text-[clamp(32px,4vw,52px)] leading-[1.06] text-[var(--rs-text)]">
                From bloated invoice to audited plan.
              </h2>
              <p className="max-w-[46ch] text-base text-[var(--rs-muted)] md:justify-self-end">
                Every recommendation traces back to a public benchmark threshold and an official per-token price page.
              </p>
            </div>

            <div className="relative mt-12 grid gap-10 md:grid-cols-3">
              <svg
                className="pointer-events-none absolute left-0 top-14 hidden h-32 w-full overflow-visible md:block"
                viewBox="0 0 1200 180"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M150 92C280 20 350 20 430 74S590 150 660 92S810 10 880 70S1000 130 1090 56"
                  className="rs-dash"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {STEPS.map((s, i) => (
                <div key={s.title} className="relative z-10">
                  <div className="mb-4">
                    <StepLineArt step={i as 0 | 1 | 2} />
                  </div>
                  <p className="rs-serif text-base text-[var(--rs-accent)]">0{i + 1}</p>
                  <h3 className="rs-serif mt-1 text-2xl text-[var(--rs-text)]">{s.title}</h3>
                  <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-[var(--rs-muted)]">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Mocked Social Proof Taped Notes (Labeled per Brief) ---------- */}
        <section
          id="stories"
          aria-labelledby="stories-heading"
          className="rs-paper border-t border-[var(--rs-rule)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="stories-heading" className="rs-serif text-[clamp(30px,3.6vw,44px)] text-[var(--rs-text)]">
                Notes from engineering teams.
              </h2>
              <span className="rounded-[2px] border border-[var(--rs-rule)] bg-[var(--rs-white)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--rs-muted)]">
                [Mocked placeholder quotes — labeled per brief]
              </span>
            </div>

            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {MOCKED_STORIES.map((story, idx) => (
                <figure key={story.name} className="flex flex-col gap-4">
                  <div
                    className={`rs-taped flex min-h-[195px] flex-col justify-between p-6 ${
                      idx === 1 ? "md:rotate-[1.2deg]" : "md:-rotate-[1.4deg]"
                    } hover:rotate-0`}
                  >
                    <blockquote className="rs-serif text-lg leading-relaxed text-[#2340b0]">
                      &ldquo;{story.quote}&rdquo;
                    </blockquote>
                    <span className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6b6862]">
                      [MOCKED SOCIAL PROOF]
                    </span>
                  </div>
                  <figcaption className="px-1">
                    <b className="block text-sm font-semibold text-[var(--rs-text)]">{story.name}</b>
                    <span className="text-xs text-[var(--rs-muted)]">{story.role}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- FAQ Accordion + Signature Tilted Sticky Note ---------- */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="rs-surface scroll-mt-20 border-t border-[var(--rs-rule)] py-16 sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:px-8">
            <div>
              <h2 id="faq-heading" className="rs-serif text-[clamp(32px,4vw,50px)] leading-[1.06] text-[var(--rs-text)]">
                Questions, answered plainly.
              </h2>
              <a href="#calculator" className="rs-postit mt-8 w-full max-w-[260px] p-5">
                <p className="rs-serif text-base leading-relaxed text-[#2340b0]">
                  Still skeptical? Drop in your current monthly request count and inspect every formula and source URL yourself.
                </p>
                <span className="mt-3 block text-[11px] font-bold uppercase tracking-[0.12em] text-[#ef5a3c]">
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
      </main>

      <SiteFooter />
    </>
  );
}
