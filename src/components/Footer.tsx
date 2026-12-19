import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";

export function Footer() {
  return (
    <footer className="rs-paper mt-auto border-t border-[var(--rs-rule)] py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <Brand compact />
            <p className="rs-serif mt-2.5 max-w-[28ch] text-base text-[var(--rs-muted)]">
              The engine checks every verified list price. You keep the margin.
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
              Workspace
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--rs-text)]">
              <li>
                <Link href="/analyze" className="hover:text-[var(--rs-accent)]">
                  Workload analyzer
                </Link>
              </li>
              <li>
                <Link href="/results" className="hover:text-[var(--rs-accent)]">
                  Latest analysis report
                </Link>
              </li>
              <li>
                <Link href="/#strategies" className="hover:text-[var(--rs-accent)]">
                  Optimization strategies
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-[var(--rs-accent)]">
                  Frequently asked questions
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">
              Methodology & Source
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--rs-muted)]">
              Calculations are deterministic TypeScript grounded in official provider pricing with visible assumptions and verification dates.
            </p>
            <a
              href="https://github.com/Manas235/Tokenwise"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--rs-text)] underline decoration-[var(--rs-accent)] underline-offset-4 hover:text-[var(--rs-accent)]"
            >
              GitHub repository
              <ExternalLink aria-hidden="true" size={14} />
            </a>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rs-rule)] pt-5 text-xs text-[var(--rs-muted)]">
          <span>TokenWise · LLM Cost Intelligence</span>
          <span>Deterministic TypeScript cost engine · Zero sign-up required</span>
        </div>
      </div>
    </footer>
  );
}
