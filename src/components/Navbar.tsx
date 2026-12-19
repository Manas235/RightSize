"use client";

import Link from "next/link";
import { useState } from "react";
import { Brand } from "@/components/Brand";
import { useStudioTheme } from "@/components/ThemeProvider";

export function Navbar() {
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
        <Brand compact />

        <nav className="hidden items-center gap-2 whitespace-nowrap md:flex" aria-label="Primary navigation">
          <Link className="rs-nav-link whitespace-nowrap" href="/#how-it-works">
            How it works
          </Link>
          <Link className="rs-nav-link whitespace-nowrap" href="/#strategies">
            Strategies
          </Link>
          <Link className="rs-nav-link whitespace-nowrap" href="/#faq">
            Questions
          </Link>
          <Link className="rs-nav-link whitespace-nowrap" href="/results">
            Last report
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={toggle}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[var(--rs-text)] transition hover:bg-[var(--rs-soft)]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[18px] w-[18px] fill-none stroke-current"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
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

          <Link
            href="/analyze"
            className="rs-btn hidden !min-h-[38px] whitespace-nowrap !px-4 !text-[11.5px] sm:inline-flex"
          >
            Open analyzer
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full text-[var(--rs-text)] hover:bg-[var(--rs-soft)] md:hidden"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 fill-none stroke-current"
              strokeWidth={1.8}
              strokeLinecap="round"
              aria-hidden="true"
            >
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-[var(--rs-rule)] bg-[var(--rs-paper)] px-6 py-5 md:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            <Link
              href="/#how-it-works"
              onClick={() => setMenuOpen(false)}
              className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl text-[var(--rs-text)]"
            >
              How it works
            </Link>
            <Link
              href="/#strategies"
              onClick={() => setMenuOpen(false)}
              className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl text-[var(--rs-text)]"
            >
              Strategies
            </Link>
            <Link
              href="/#faq"
              onClick={() => setMenuOpen(false)}
              className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl text-[var(--rs-text)]"
            >
              Questions
            </Link>
            <Link
              href="/results"
              onClick={() => setMenuOpen(false)}
              className="rs-serif border-b border-[var(--rs-rule)] pb-2 text-2xl text-[var(--rs-text)]"
            >
              Last report
            </Link>
            <Link href="/analyze" onClick={() => setMenuOpen(false)} className="rs-btn mt-2 w-full">
              Open analyzer
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
