"use client";

import Link from "next/link";
import { useState } from "react";
import { useStudioTheme } from "./ThemeProvider";

export function SiteHeader() {
  const { dark, toggle } = useStudioTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="rs-nav">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-[var(--rs-accent)] focus:px-3.5 focus:py-2 focus:text-xs focus:font-bold focus:uppercase focus:tracking-widest focus:text-white"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-baseline gap-2 whitespace-nowrap">
          <span className="rs-serif text-[26px] italic tracking-tight text-[var(--rs-text)]">rightsize</span>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rs-accent)]" aria-hidden="true" />
          <span className="hidden whitespace-nowrap text-xs text-[var(--rs-muted)] lg:inline">by Meterline</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-2 whitespace-nowrap md:flex">
          <Link href="/#calculator" className="rs-nav-link whitespace-nowrap">
            Calculator
          </Link>
          <Link href="/#levers" className="rs-nav-link whitespace-nowrap">
            4 Levers
          </Link>
          <Link href="/#how-it-works" className="rs-nav-link whitespace-nowrap">
            How it works
          </Link>
          <Link href="/#faq" className="rs-nav-link whitespace-nowrap">
            FAQ
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={toggle}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[var(--rs-text)] transition hover:bg-[var(--rs-soft)]"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-none stroke-current" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {dark ? (
                <g>
                  <circle cx={12} cy={12} r={4.2} />
                  <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
                </g>
              ) : (
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
              )}
            </svg>
          </button>

          <Link href="/#calculator" className="rs-btn hidden !min-h-[38px] whitespace-nowrap !px-4 !text-[11.5px] sm:inline-flex">
            Price my stack
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[var(--rs-text)] hover:bg-[var(--rs-soft)] md:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-[var(--rs-rule)] bg-[var(--rs-paper)] px-6 py-5 md:hidden">
          <nav className="flex flex-col gap-3">
            <Link href="/#calculator" onClick={() => setMenuOpen(false)} className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl">
              Calculator
            </Link>
            <Link href="/#levers" onClick={() => setMenuOpen(false)} className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl">
              4 Levers
            </Link>
            <Link href="/#how-it-works" onClick={() => setMenuOpen(false)} className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl">
              How it works
            </Link>
            <Link href="/#faq" onClick={() => setMenuOpen(false)} className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl">
              FAQ
            </Link>
            <Link href="/#calculator" onClick={() => setMenuOpen(false)} className="rs-btn mt-2 w-full">
              Price my stack
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="rs-paper mt-auto border-t border-[var(--rs-rule)] py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <span className="rs-serif text-2xl italic text-[var(--rs-text)]">rightsize</span>
            <p className="rs-serif mt-2 max-w-[26ch] text-base text-[var(--rs-muted)]">
              The engine checks every list price. You keep the margin.
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">Tool</p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--rs-text)]">
              <li>
                <Link href="/#calculator" className="hover:text-[var(--rs-accent)]">
                  Workload calculator
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[var(--rs-accent)]">
                  Lever methodology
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
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--rs-muted)]">Methodology</p>
            <p className="mt-3 text-sm leading-relaxed text-[var(--rs-muted)]">
              Estimates use published public list prices and Artificial Analysis Intelligence Index tiers. Always spot-check outputs on your own evals before switching models.
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rs-rule)] pt-5 text-xs text-[var(--rs-muted)]">
          <span>Rightsize by Meterline</span>
          <span>Deterministic TypeScript cost engine · Zero sign-up required</span>
        </div>
      </div>
    </footer>
  );
}
