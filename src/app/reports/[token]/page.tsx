import type { Metadata } from "next";
import { PublicReportView } from "@/components/results/PublicReportView";
import { buildPublicReportMetadata } from "@/lib/report-social";
import { getPublicReport } from "@/lib/server/public-reports";
import { isValidPublicReportToken } from "@/lib/report-token";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const appUrl =
    process.env.PUBLIC_APP_URL?.trim() ||
    process.env.APP_ORIGIN?.trim() ||
    "https://tokenwise-roan.vercel.app";
  if (!isValidPublicReportToken(token)) {
    return buildPublicReportMetadata(token, false, appUrl);
  }
  try {
    const report = await getPublicReport(token);
    return buildPublicReportMetadata(token, report.status === "available", appUrl);
  } catch {
    return buildPublicReportMetadata(token, false, appUrl);
  }
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PublicReportView token={token} />;
}
