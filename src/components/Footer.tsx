import { ExternalLink } from "lucide-react";
import { Brand } from "@/components/Brand";

export function Footer() {
  return (
    <footer className="border-t border-[#263247]/70">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
        <Brand compact />
        <div className="flex flex-col gap-4 text-sm text-[#94A3B8] sm:flex-row sm:items-center sm:gap-6">
          <span>LLM cost intelligence</span>
          <a
            href="https://github.com/Manas235/Tokenwise"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 transition-colors hover:text-[#F8FAFC]"
          >
            <ExternalLink aria-hidden="true" size={16} />
            GitHub repository
          </a>
        </div>
      </div>
    </footer>
  );
}
