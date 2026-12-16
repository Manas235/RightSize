import Image from "next/image";
import Link from "next/link";

type BrandProps = {
  compact?: boolean;
};

export function Brand({ compact = false }: BrandProps) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 rounded-md text-[#F8FAFC]"
      aria-label="TokenWise home"
    >
      <Image
        src="/tokenwise-mark.svg"
        alt=""
        width={compact ? 32 : 36}
        height={compact ? 32 : 36}
        priority
      />
      <span className="text-lg font-semibold tracking-tight">TokenWise</span>
    </Link>
  );
}
