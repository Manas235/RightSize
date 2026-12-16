import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  Archive,
  ChevronDown,
  CircleDollarSign,
  Gauge,
  GitBranch,
  Layers3,
  Route,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

const providers = ["OpenAI", "Anthropic", "Google Gemini", "Mistral AI", "DeepSeek", "Groq"];

const strategies = [
  {
    number: "01",
    icon: Gauge,
    title: "Model selection and downgrade",
    text: "Compare eligible models by task quality and price. Replace overqualified models only when the benchmark and engineering criteria support it.",
  },
  {
    number: "02",
    icon: Archive,
    title: "Prompt caching",
    text: "Estimate savings from repeated prompt prefixes using each provider’s actual cache pricing, eligibility and support.",
  },
  {
    number: "03",
    icon: Boxes,
    title: "Batch processing",
    text: "Apply batch discounts only to eligible traffic and only when the provider exposes real batch input and output pricing.",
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
    text: "Explore an assignment-assumed 20% flat discount on applicable spend. This is not presented as a verified commercial offer.",
  },
];

const faqs = [
  {
    question: "Does TokenWise use AI to calculate costs?",
    answer: "No. Cost calculations use deterministic TypeScript logic, your workload inputs and the maintained pricing catalogue.",
  },
  {
    question: "Where does the pricing data come from?",
    answer: "The catalogue links to official provider pricing and documentation and records verification dates. Unsupported values remain null.",
  },
  {
    question: "Will it recommend a weaker model?",
    answer: "Only if the selected quality requirement permits it. Alternatives are filtered by task suitability and quality level.",
  },
  {
    question: "Can strategies be stacked?",
    answer: "Not automatically. The engine documents the applied order and avoids unsupported discount combinations or double-counting.",
  },
  {
    question: "Does the analyzer send my workload to an LLM?",
    answer: "The current manual workflow does not use a language model. Workload analysis runs locally in the application logic.",
  },
];

export function ProviderStrip() {
  return (
    <section aria-label="Supported LLM providers" className="border-y border-[#263247]/70">
      <div className="mx-auto max-w-[1180px] px-5 py-7 sm:px-8">
        <p className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.18em] text-[#94A3B8]">
          Provider coverage
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {providers.map((provider) => (
            <div
              key={provider}
              className="flex h-12 items-center justify-center rounded-lg border border-[#263247] bg-[#111827]/55 text-sm font-medium text-[#CBD5E1]"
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
  const steps = [
    {
      icon: SlidersHorizontal,
      title: "Describe your workload",
      text: "Add request volume, token estimates and quality needs for each workload line.",
    },
    {
      icon: ScanSearch,
      title: "Compare eligible models",
      text: "Filter the catalogue by provider, task, quality and actual model capabilities.",
    },
    {
      icon: GitBranch,
      title: "Choose transparent savings",
      text: "Review strategy assumptions, trade-offs and source-backed cost comparisons.",
    },
  ];

  return (
    <section id="how-it-works" className="mx-auto max-w-[1180px] scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <div className="max-w-2xl">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[#818CF8]">How it works</p>
        <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
          From workload data to a defensible cost plan.
        </h2>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <article key={step.title} className="surface relative rounded-xl p-6">
              <div className="mb-8 flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#6366F1]/12 text-[#818CF8]">
                  <Icon aria-hidden="true" size={20} />
                </span>
                <span className="text-xs font-semibold text-[#94A3B8]">0{index + 1}</span>
              </div>
              <h3 className="text-lg font-semibold text-[#F8FAFC]">{step.title}</h3>
              <p className="mt-3 text-sm leading-7 text-[#94A3B8]">{step.text}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Strategies() {
  return (
    <section id="strategies" className="scroll-mt-24 border-y border-[#263247]/70 bg-[#111827]/35">
      <div className="mx-auto max-w-[1180px] px-5 py-24 sm:px-8 sm:py-32">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[#818CF8]">
              Optimization strategies
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
              Cost reductions with clear boundaries.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-7 text-[#94A3B8]">
            Every estimate separates provider evidence, engineering judgment and unsupported assumptions.
          </p>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-[#263247] bg-[#263247] md:grid-cols-2 lg:grid-cols-3">
          {strategies.map((strategy) => {
            const Icon = strategy.icon;
            return (
              <article key={strategy.title} className="bg-[#111827] p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#263247] text-[#818CF8]">
                    <Icon aria-hidden="true" size={18} />
                  </span>
                  <span className="font-mono text-xs text-[#64748B]">{strategy.number}</span>
                </div>
                <h3 className="mt-6 text-lg font-semibold leading-7 text-[#F8FAFC]">{strategy.title}</h3>
                <p className="mt-3 text-sm leading-7 text-[#94A3B8]">{strategy.text}</p>
              </article>
            );
          })}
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
      text: "State whether you need frontier quality, good-enough output or the cheapest usable model.",
    },
    {
      icon: Layers3,
      title: "No strategy stacking",
      text: "The calculation order prevents assumptions from being combined or savings from being counted twice.",
    },
    {
      icon: BadgeCheck,
      title: "Source-aware results",
      text: "Pricing references and verification dates remain visible alongside the recommendation.",
    },
  ];

  return (
    <section className="mx-auto max-w-[1180px] px-5 py-24 sm:px-8 sm:py-32">
      <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[#818CF8]">Built for clarity</p>
          <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
            Savings you can inspect, not promises you have to trust.
          </h2>
          <p className="mt-5 max-w-xl text-base leading-8 text-[#94A3B8]">
            TokenWise is designed around deterministic inputs and visible limitations, so you can understand what changed and why.
          </p>
        </div>
        <div className="grid gap-4">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <article key={benefit.title} className="flex gap-4 rounded-xl border border-[#263247] bg-[#111827]/55 p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/10 text-[#10B981]">
                  <Icon aria-hidden="true" size={19} />
                </span>
                <div>
                  <h3 className="font-semibold text-[#F8FAFC]">{benefit.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-[#94A3B8]">{benefit.text}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function FAQ() {
  return (
    <section id="faq" className="scroll-mt-24 border-t border-[#263247]/70">
      <div className="mx-auto max-w-[800px] px-5 py-24 sm:px-8 sm:py-32">
        <div className="text-center">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-[#818CF8]">FAQ</p>
          <h2 className="text-3xl font-semibold tracking-tight text-[#F8FAFC]">Questions about the analysis</h2>
        </div>
        <div className="mt-10 divide-y divide-[#263247] border-y border-[#263247]">
          {faqs.map((faq) => (
            <details key={faq.question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-medium text-[#F8FAFC] [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-[#94A3B8] transition-transform group-open:rotate-180" />
              </summary>
              <p className="max-w-[680px] pb-5 pr-8 text-sm leading-7 text-[#94A3B8]">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCTA() {
  return (
    <section className="px-5 pb-20 sm:px-8 sm:pb-24">
      <div className="relative mx-auto max-w-[1180px] overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#111827] px-6 py-12 text-center sm:px-10 sm:py-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.16),transparent_22rem)]" aria-hidden="true" />
        <div className="relative">
          <Sparkles aria-hidden="true" className="mx-auto text-[#818CF8]" size={22} />
          <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold tracking-tight text-[#F8FAFC] sm:text-4xl">
            Understand before you optimize.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#94A3B8]">
            Bring your workload structure, model choices and quality requirements into one transparent analysis.
          </p>
          <Link
            href="/analyze"
            className="mt-8 inline-flex h-12 items-center gap-2 rounded-lg bg-[#6366F1] px-5 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(99,102,241,0.22)] transition-all hover:bg-[#818CF8]"
          >
            Analyze my LLM costs
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
      </div>
    </section>
  );
}
