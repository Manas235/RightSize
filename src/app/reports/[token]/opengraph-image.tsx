import { ImageResponse } from "next/og";
import { getPublicReport } from "@/lib/server/public-reports";
import { isValidPublicReportToken } from "@/lib/report-token";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const alt = "TokenWise public report cost savings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const noStoreHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export default async function Image({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isValidPublicReportToken(token)) {
    return new Response(null, { status: 404, headers: noStoreHeaders });
  }

  try {
    const report = await getPublicReport(token);
    if (report.status !== "available") {
      return new Response(null, { status: 404, headers: noStoreHeaders });
    }

    const monthlySavings = report.analysis.monthlySavings;
    const annualSavings = report.analysis.annualSavings;
    const savingsPercentage = report.analysis.savingsPercentage;
    const currency = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    });

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#080D19",
            color: "#F8FAFC",
            padding: 72,
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: "#5F62E8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              T
            </div>
            <div style={{ fontSize: 34, fontWeight: 700 }}>TokenWise</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ color: "#818CF8", fontSize: 24, fontWeight: 700 }}>
              SHARED COST ANALYSIS
            </div>
            <div style={{ display: "flex", gap: 22 }}>
              <Metric label="Monthly savings" value={currency.format(monthlySavings)} />
              <Metric label="Annual savings" value={currency.format(annualSavings)} />
              <Metric
                label="Savings"
                value={`${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(savingsPercentage)}%`}
              />
            </div>
          </div>

          <div style={{ color: "#94A3B8", fontSize: 18 }}>
            Estimates are not guaranteed savings or provider quotes.
          </div>
        </div>
      ),
      {
        ...size,
        headers: noStoreHeaders,
      },
    );
  } catch {
    return new Response(null, { status: 503, headers: noStoreHeaders });
  }
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        width: 316,
        height: 170,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 10,
        borderRadius: 20,
        border: "2px solid #263247",
        background: "#111827",
        padding: 28,
      }}
    >
      <div style={{ color: "#94A3B8", fontSize: 20 }}>{label}</div>
      <div style={{ color: "#34D399", fontSize: 42, fontWeight: 700 }}>{value}</div>
    </div>
  );
}
