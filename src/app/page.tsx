import { ArrowRight } from "lucide-react";
import Link from "next/link";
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
import { DrawnPlus, HeroAuditStage, HeroBgArt } from "@/components/StudioArt";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        {/* Hero — Warm drafting paper grid, serif headline with drawn coral +, and studio drafting arm stage */}
        <section className="rs-paper-grid relative overflow-hidden border-b border-[var(--rs-rule)]">
          <HeroBgArt />
          <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 sm:pt-20 sm:pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-10 lg:px-8 lg:pt-24 lg:pb-32">
            <div className="max-w-[540px]">
              <p className="rs-anim-up inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-muted)]">
                <span className="rs-pulse-dot h-2 w-2 rounded-full bg-[var(--rs-second)]" aria-hidden="true" />
                Evidence-based LLM cost audit · Zero sign-up
              </p>
              <h1 className="rs-serif rs-anim-up rs-delay-1 mt-4 text-[clamp(40px,5.2vw,66px)] font-normal leading-[1.03] tracking-[-0.02em] text-[var(--rs-text)]">
                Smarter models
                <DrawnPlus />
                lower AI costs.
              </h1>
              <p className="rs-anim-up rs-delay-2 mt-5 max-w-[46ch] text-[16.5px] leading-relaxed text-[var(--rs-muted)]">
                Compare LLM workloads, model tiers, prompt caching, batching, and routing with
                deterministic calculations grounded in official provider pricing.
              </p>
              <div className="rs-anim-up rs-delay-3 mt-8 flex flex-wrap items-center gap-3">
                <Link href="/analyze" className="rs-btn">
                  Analyze my LLM costs
                  <ArrowRight aria-hidden="true" size={15} />
                </Link>
                <a href="#how-it-works" className="rs-btn rs-btn-ghost">
                  See how it works
                </a>
              </div>
              <p className="rs-anim-up rs-delay-4 mt-6 text-xs text-[var(--rs-muted)]">
                Optional plain-English AI intake · Deterministic math · Shareable 30-day reports
              </p>
            </div>

            <div className="rs-anim-up rs-delay-2 mx-auto w-full max-w-[640px]">
              <HeroAuditStage />
            </div>
          </div>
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
