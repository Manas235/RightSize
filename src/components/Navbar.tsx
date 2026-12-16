import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#263247]/80 bg-[#080D19]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1180px] items-center justify-between px-5 sm:px-8">
        <Brand compact />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
          <a className="text-sm text-[#94A3B8] transition-colors hover:text-[#F8FAFC]" href="#how-it-works">
            How it works
          </a>
          <a className="text-sm text-[#94A3B8] transition-colors hover:text-[#F8FAFC]" href="#strategies">
            Strategies
          </a>
          <a className="text-sm text-[#94A3B8] transition-colors hover:text-[#F8FAFC]" href="#faq">
            FAQ
          </a>
        </nav>
        <Link
          href="/analyze"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#6366F1]/70 bg-[#6366F1]/10 px-4 text-sm font-semibold text-[#F8FAFC] transition-all hover:border-[#818CF8] hover:bg-[#6366F1]/20"
        >
          Open analyzer
          <ArrowUpRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </header>
  );
}
