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
            background: "#f2f1ec",
            color: "#1c1c1e",
            padding: 64,
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <div style={{ fontSize: 42, fontStyle: "italic", fontFamily: "serif" }}>
                tokenwise
              </div>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 99,
                  background: "#ef5a3c",
                }}
              />
            </div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: "0.18em",
                color: "#5b5954",
              }}
            >
              SHARED COST AUDIT
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 24,
              alignItems: "stretch",
            }}
          >
            <Metric label="MONTHLY SAVINGS" value={currency.format(monthlySavings)} highlight />
            <Metric label="ANNUAL PROJECTION" value={currency.format(annualSavings)} />
            <Metric
              label="SAVINGS"
              value={`${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(savingsPercentage)}%`}
            />
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              borderTop: "2px solid rgba(28,28,30,0.14)",
              paddingTop: 20,
              color: "#5b5954",
              fontSize: 18,
            }}
          >
            <div>Deterministic LLM cost engine · Verified list pricing</div>
            <div>Estimates are not guaranteed savings or provider quotes.</div>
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

function Metric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      style={{
        flex: 1,
        height: 210,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 12,
        borderRadius: 6,
        border: highlight ? "none" : "2px solid rgba(28,28,30,0.14)",
        background: highlight ? "#ef5a3c" : "#fdfcf8",
        padding: 32,
      }}
    >
      <div
        style={{
          color: highlight ? "rgba(255,255,255,0.88)" : "#5b5954",
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: "0.14em",
        }}
      >
        {label}
      </div>
      <div
        style={{
          color: highlight ? "#ffffff" : "#2340b0",
          fontSize: 44,
          fontWeight: 700,
          fontFamily: "serif",
        }}
      >
        {value}
      </div>
    </div>
  );
}
