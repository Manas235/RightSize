import type { Metadata } from "next";
import { PublicReportView } from "@/components/results/PublicReportView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared TokenWise report",
  description: "A read-only TokenWise cost analysis shared by its owner.",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PublicReportView token={token} />;
}
