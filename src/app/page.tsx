import { ArrowRight, Play } from "lucide-react";
import Link from "next/link";
import { CostAnalysisPreview } from "@/components/CostAnalysisPreview";
import { Footer } from "@/components/Footer";
import {
  Benefits,
  FAQ,
  FinalCTA,
  HowItWorks,
  ProviderStrip,
  Strategies,
} from "@/components/LandingPageSections";
import { Navbar } from "@/components/Navbar";

export default function Home() {
  return (
    <div className="min-h-screen overflow-hidden">
      <Navbar />
      <main>
        <section className="relative mx-auto grid min-h-[690px] max-w-[1180px] items-center gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:py-24">
          <div className="relative z-10 max-w-[580px]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#263247] bg-[#111827]/70 px-3 py-1.5 text-xs font-medium text-[#CBD5E1]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              Evidence-based LLM cost analysis
            </div>
            <h1 className="text-5xl font-semibold leading-[1.05] tracking-[-0.045em] text-[#F8FAFC] sm:text-6xl lg:text-[66px]">
              Smarter models.
              <span className="mt-1 block text-[#818CF8]">Lower AI costs.</span>
            </h1>
            <p className="mt-6 max-w-[540px] text-base leading-8 text-[#94A3B8] sm:text-lg">
              Compare LLM workloads, model tiers and optimization strategies with transparent,
              deterministic calculations grounded in provider pricing.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/analyze"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#5F62E8] px-5 text-sm font-semibold text-white shadow-[0_14px_36px_rgba(99,102,241,0.22)] transition-all hover:bg-[#5659D8]"
              >
                Analyze my LLM costs
                <ArrowRight aria-hidden="true" size={17} />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-[#263247] bg-[#111827]/55 px-5 text-sm font-semibold text-[#F8FAFC] transition-colors hover:border-[#94A3B8]/60 hover:bg-[#111827]"
              >
                <Play aria-hidden="true" size={15} fill="currentColor" />
                See how it works
              </a>
            </div>
          </div>
          <CostAnalysisPreview />
        </section>

        <ProviderStrip />
        <HowItWorks />
        <Strategies />
        <Benefits />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
