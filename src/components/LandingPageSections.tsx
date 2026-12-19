import {
  Archive,
  ArrowRight,
  BadgeCheck,
  Boxes,
  ChevronDown,
  CircleDollarSign,
  Gauge,
  Layers3,
  Route,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { FannedReportCards, StepLineArt } from "@/components/StudioArt";

const providers = ["OpenAI", "Anthropic", "Google Gemini", "Mistral AI", "DeepSeek", "Groq"];

const strategies = [
  {
    number: "01",
    icon: Gauge,
    title: "Model selection & downgrade",
    text: "Compare eligible models by task quality and price. Replace overqualified models only when benchmark and quality criteria support it.",
  },
  {
    number: "02",
    icon: Archive,
    title: "Prompt caching",
    text: "Estimate savings from repeated prompt prefixes using each provider’s actual cache pricing, minimum thresholds, and support.",
  },
  {
    number: "03",
    icon: Boxes,
    title: "Batch processing",
    text: "Apply batch discounts only to eligible async traffic and only when the provider exposes real batch input and output pricing.",
  },
  {
    number: "04",
    icon: Route,
    title: "Intelligent model routing",
    text: "Send explicitly selected easy requests to a cheaper qualifying model while preserving higher-quality handling for demanding work.",
  },
  {
    number: "05",
    icon: CircleDollarSign,
    title: "Meterline committed capacity",
    text: "Explore an assignment-assumed 20% flat discount on applicable spend. Clearly labeled as an assumption, not a verified commercial quote.",
  },
];

const faqs = [
  {
    question: "Does Rightsize use AI to calculate costs?",
    answer:
      "No. Every cost, savings, and strategy number is calculated in deterministic TypeScript using your workload inputs and our maintained pricing catalogue.",
  },
  {
    question: "Does the analyzer send my workload to an LLM?",
    answer:
      "The manual calculator runs 100% locally in your browser with zero LLM calls. Only if you choose the optional plain-English AI intake does the server call Google Gemini to extract structured fields — never to calculate prices or savings.",
  },
  {
    question: "Where does the pricing data come from?",
    answer:
      "The catalogue links directly to official provider pricing and documentation pages and records verification dates. Unsupported values remain null rather than guessed.",
  },
  {
    question: "Will it recommend a weaker model?",
    answer:
      "Only if the selected quality requirement permits it. Alternatives are strictly filtered by task suitability, context limits, and your chosen quality tier.",
  },
  {
    question: "Can strategies be stacked?",
    answer:
      "Never blindly. The engine enforces an explicit evaluation order and blocks unsupported discount combinations so savings are never double-counted.",
  },
];

const mockedStories = [
  {
    quote:
      "We were running frontier models on 4M monthly support tickets just because nobody had checked whether prefix caching plus a smaller tier held quality.",
    author: "Eng Lead, B2B Support SaaS",
    tag: "[MOCKED] Illustrative scenario",
    tilt: "-rotate-1",
  },
  {
    quote:
      "Having source links and exact assumptions printed right on the audit receipt made it a five-minute sign-off with finance instead of a three-week debate.",
    author: "VP Engineering, Workflow AI",
    tag: "[MOCKED] Illustrative scenario",
    tilt: "rotate-1",
  },
  {
    quote:
      "Separating real provider batch pricing from speculative routing meant our team shipped the zero-risk caching win the same afternoon.",
    author: "Staff ML Engineer, FinOps Tooling",
    tag: "[MOCKED] Illustrative scenario",
    tilt: "-rotate-[0.6deg]",
  },
];

export function ProviderStrip() {
  return (
    <section
      aria-label="Supported LLM providers"
      className="rs-surface border-b border-[var(--rs-rule)]"
    >
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="mb-5 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--rs-muted)]">
          Verified list pricing across six providers
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {providers.map((provider) => (
            <div
              key={provider}
              className="rs-card flex h-12 items-center justify-center px-3 text-sm font-medium text-[var(--rs-text)]"
            >
              {provider}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps: Array<{ num: string; title: string; text: string; art: 0 | 1 | 2 }> = [
    {
      num: "01",
      title: "Describe your workload",
      text: "Type a plain-English summary for optional AI field extraction, or enter request volume, token averages, and quality bounds directly.",
      art: 0,
    },
    {
      num: "02",
      title: "Compare eligible models",
      text: "Filter the catalogue by provider, task fit, context limits, and quality tier — then inspect caching, batching, and routing rules.",
      art: 1,
    },
    {
      num: "03",
      title: "Export a defensible plan",
      text: "Review transparent assumptions, print or share a revocable 30-day report link, and email the breakdown to your team.",
      art: 2,
    },
  ];

  return (
    <section
      id="how-it-works"
      className="rs-surface relative scroll-mt-20 border-b border-[var(--rs-rule)] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
            How it works
          </p>
          <h2 className="rs-serif mt-3 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-5xl">
            From raw token volume to an auditable cost plan.
          </h2>
        </div>

        <div className="relative mt-14 grid gap-8 md:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.title} delayMs={index * 90}>
              <article className="rs-card rs-card-lift flex h-full flex-col justify-between p-6 sm:p-7">
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold tracking-widest text-[var(--rs-accent)]">
                      STEP {step.num}
                    </span>
                    <span className="h-2 w-2 rounded-full bg-[var(--rs-second)]" aria-hidden="true" />
                  </div>
                  <div className="my-4 flex justify-center">
                    <StepLineArt step={step.art} />
                  </div>
                  <h3 className="rs-serif mt-4 text-2xl font-normal text-[var(--rs-text)]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-7 text-[var(--rs-muted)]">{step.text}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Strategies() {
  return (
    <section
      id="strategies"
      className="rs-paper scroll-mt-20 border-b border-[var(--rs-rule)] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
              Optimization strategies
            </p>
            <h2 className="rs-serif mt-3 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-5xl">
              Five levers with clear engineering boundaries.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-[var(--rs-muted)]">
            Every estimate separates verified provider rates, workload assumptions, and unsupported
            discounts so nothing is hidden or double-counted.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {strategies.map((strategy, index) => {
            const Icon = strategy.icon;
            return (
              <Reveal key={strategy.title} delayMs={index * 70}>
                <article className="rs-card rs-card-lift h-full p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] text-[var(--rs-accent)]">
                      <Icon aria-hidden="true" size={18} />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[var(--rs-muted)]">
                      {strategy.number}
                    </span>
                  </div>
                  <h3 className="rs-serif mt-5 text-xl font-normal text-[var(--rs-text)]">
                    {strategy.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-7 text-[var(--rs-muted)]">{strategy.text}</p>
                </article>
              </Reveal>
            );
          })}
          <Reveal delayMs={350}>
            <article className="rs-postit flex h-full flex-col justify-between p-6 sm:p-7">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#ef5a3c]">
                Studio rule
              </p>
              <h3 className="rs-serif mt-3 text-2xl italic leading-snug text-[#1c1c1e]">
                “Never stack discounts a provider won’t honor on your invoice.”
              </h3>
              <p className="mt-3 text-sm leading-6 text-[#5b5954]">
                Rightsize evaluates strategies in a documented order and flags every limitation next
                to the number.
              </p>
            </div>
            <Link
              href="/analyze"
              className="mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#1c1c1e] underline decoration-[#ef5a3c] decoration-2 underline-offset-4 hover:text-[#ef5a3c]"
            >
              Run your own workload
              <ArrowRight aria-hidden="true" size={14} />
            </Link>
          </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function Benefits() {
  const benefits = [
    {
      icon: ShieldCheck,
      title: "Quality stays explicit",
      text: "State whether each workload requires frontier quality, good-enough output, or the cheapest usable model.",
    },
    {
      icon: Layers3,
      title: "No double-counting",
      text: "The deterministic engine enforces evaluation order and blocks invalid discount stacking.",
    },
    {
      icon: BadgeCheck,
      title: "Source-aware results",
      text: "Official provider pricing links and verification dates stay attached to every recommendation.",
    },
  ];

  return (
    <section className="rs-surface border-b border-[var(--rs-rule)] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:items-start">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
              Built for clarity
            </p>
            <h2 className="rs-serif mt-3 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-5xl">
              Savings you can inspect, not promises you have to trust.
            </h2>
            <p className="mt-5 max-w-xl text-base leading-8 text-[var(--rs-muted)]">
              Rightsize is built around deterministic math and visible limitations, so engineering
              and finance can agree on what changed and why.
            </p>
          </div>
          <div className="grid gap-4">
            {benefits.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <article key={benefit.title} className="rs-card flex gap-4 p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[var(--rs-second)]/15 text-[var(--rs-second-ink)]">
                    <Icon aria-hidden="true" size={19} />
                  </span>
                  <div>
                    <h3 className="font-semibold text-[var(--rs-text)]">{benefit.title}</h3>
                    <p className="mt-1.5 text-sm leading-7 text-[var(--rs-muted)]">
                      {benefit.text}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Taped Editorial Notes (Explicitly labeled [MOCKED] per assignment spec) */}
        <div className="mt-20 border-t border-[var(--rs-rule)] pt-16">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-muted)]">
                Illustrative engineering notes · [MOCKED]
              </p>
              <h3 className="rs-serif mt-2 text-2xl font-normal text-[var(--rs-text)] sm:text-3xl">
                Where teams usually find immediate margin
              </h3>
            </div>
            <span className="rounded-sm border border-[var(--rs-rule)] bg-[var(--rs-paper)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--rs-muted)]">
              [MOCKED] Sample scenarios
            </span>
          </div>
          <div className="grid gap-7 md:grid-cols-3">
            {mockedStories.map((story, index) => (
              <Reveal key={story.author} delayMs={index * 90}>
                <figure
                  className={`rs-taped ${story.tilt} flex h-full flex-col justify-between p-6 pt-8 hover:rotate-0`}
                >
                  <blockquote className="rs-serif text-[17px] leading-relaxed text-[#1c1c1e]">
                    “{story.quote}”
                  </blockquote>
                  <figcaption className="mt-6 border-t border-black/10 pt-3">
                    <p className="text-xs font-semibold text-[#1c1c1e]">{story.author}</p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#5b5954]">
                      {story.tag}
                    </p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FAQ() {
  return (
    <section
      id="faq"
      className="rs-paper scroll-mt-20 border-b border-[var(--rs-rule)] py-20 sm:py-28"
    >
      <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_0.45fr] lg:px-8">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
            Questions
          </p>
          <h2 className="rs-serif mt-3 text-3xl font-normal tracking-tight text-[var(--rs-text)] sm:text-4xl">
            How the numbers are produced
          </h2>
          <div className="mt-8 divide-y divide-[var(--rs-rule)] border-y border-[var(--rs-rule)]">
            {faqs.map((faq) => (
              <details key={faq.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-medium text-[var(--rs-text)] [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <ChevronDown
                    aria-hidden="true"
                    size={18}
                    className="shrink-0 text-[var(--rs-muted)] transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="max-w-[65ch] pb-5 pr-6 text-sm leading-7 text-[var(--rs-muted)]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>

        <aside className="flex items-start lg:pt-16">
          <div className="rs-postit w-full p-6">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#ef5a3c]">
              Ready in 60 seconds
            </p>
            <p className="rs-serif mt-2.5 text-xl italic leading-snug text-[#1c1c1e]">
              No account, no API keys, no credit card.
            </p>
            <p className="mt-2.5 text-sm leading-6 text-[#5b5954]">
              Paste a rough description of your LLM traffic or load a sample workload to inspect a
              full report immediately.
            </p>
            <Link href="/analyze" className="rs-btn mt-5 w-full">
              Start free audit
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}

export function FinalCTA() {
  return (
    <section className="rs-dark-band py-20 sm:py-24">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <FannedReportCards />
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#3ec0bb]">
          Deterministic cost studio
        </p>
        <h2 className="rs-serif mx-auto mt-3 max-w-2xl text-3xl font-normal tracking-tight text-[#f4f2ea] sm:text-5xl">
          Understand before you optimize.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#f4f2ea]/75 sm:text-base">
          Bring your workload structure, model choices, and quality requirements into one
          transparent, shareable analysis.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/analyze" className="rs-btn">
            Analyze my LLM costs
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
          <Link href="/results" className="rs-btn rs-btn-ghost">
            View latest report
          </Link>
        </div>
      </div>
    </section>
  );
}
