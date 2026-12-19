import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeverWaterfall } from "@/components/LeverWaterfall";
import { LineCard } from "@/components/LineCard";
import { Assumptions, AuditReceipt, Headline } from "@/components/Results";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { formatUsd } from "@/lib/format";
import { getReport } from "@/lib/server/report-data";

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  const { id } = await params;
  const report = await getReport(id);
  if (!report) return { title: "Report not found", robots: { index: false } };
  const { annualSavings, savingsPct } = report.result;
  const title = `${formatUsd(annualSavings)}/year less on LLMs`;
  const description = `This LLM workload could cost ${Math.round(savingsPct)}% less at the same quality bar. See the model-by-model plan.`;
  return {
    title,
    description,
    openGraph: {
      type: "article",
      siteName: "Rightsize",
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    // Reports are unlisted: shareable by link, not something search engines should index.
    robots: { index: false, follow: false },
  };
}

async function ReportView({ params }: { params: PageProps<"/r/[id]">["params"] }) {
  const { id } = await params;
  const report = await getReport(id);
  if (!report) notFound();
  const { result, workload } = report;
  const created = new Date(report.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--rs-rule)] pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--rs-accent)]">
          Public Audit Report · Created {created} · Prices as of {result.catalogVersion}
        </p>
        <h1 className="rs-serif mt-2 text-3xl sm:text-5xl leading-[1.06] tracking-tight text-[var(--rs-text)]">
          {formatUsd(result.annualSavings)} a year less on LLMs, same quality bar.
        </h1>
      </header>

      <Headline result={result} />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="rs-card p-5 sm:p-6">
          <LeverWaterfall result={result} />
        </div>
        <AuditReceipt result={result} />
      </div>

      <div className="space-y-5">
        <h2 className="rs-serif text-2xl text-[var(--rs-text)]">Workload by workload</h2>
        {result.lines.map((line) => {
          const input = workload.lines.find((l) => l.id === line.lineId);
          return input ? <LineCard key={line.lineId} line={line} input={input} /> : null;
        })}
      </div>

      <Assumptions />

      <div className="rs-dark-band rounded-[4px] p-7 sm:p-9">
        <h2 className="rs-serif text-2xl sm:text-3xl text-[#f4f2ea]">Run the numbers for your own workloads.</h2>
        <p className="mt-1.5 text-sm text-[#f4f2ea]/75">Two minutes, deterministic pricing, zero sign-up.</p>
        <Link href="/#calculator" className="rs-btn mt-5">
          Open the calculator
        </Link>
      </div>
    </div>
  );
}

export default function ReportPage({ params }: PageProps<"/r/[id]">) {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="rs-paper flex-1 py-10 sm:py-14">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <Suspense fallback={<p className="text-[var(--rs-muted)]">Loading report…</p>}>
            <ReportView params={params} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
