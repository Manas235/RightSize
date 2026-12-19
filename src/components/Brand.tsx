import Link from "next/link";

type BrandProps = {
  compact?: boolean;
};

export function Brand({ compact = false }: BrandProps) {
  return (
    <Link
      href="/"
      className="inline-flex items-baseline gap-2 rounded-sm text-[var(--rs-text)]"
      aria-label="Rightsize home"
    >
      <span className={`rs-serif italic tracking-tight ${compact ? "text-[24px]" : "text-[28px]"}`}>
        rightsize
      </span>
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--rs-accent)]" aria-hidden="true" />
      <span className="hidden whitespace-nowrap text-xs font-medium text-[var(--rs-muted)] lg:inline">
        LLM cost studio
      </span>
    </Link>
  );
}
