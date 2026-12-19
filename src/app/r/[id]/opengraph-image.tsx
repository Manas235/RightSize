import { ImageResponse } from "next/og";
import { formatUsd } from "@/lib/format";
import { getReport } from "@/lib/server/report-data";

export const alt = "LLM savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await getReport(id);
  const result = report?.result;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 68,
          background: "#f2f1ec",
          color: "#1c1c1e",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 36, fontStyle: "italic", fontWeight: 600 }}>rightsize</div>
          <div
            style={{
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#ef5a3c",
            }}
          >
            AUDITED LLM COST REPORT
          </div>
        </div>

        {result ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: "#fdfcf8",
              border: "2px solid rgba(28,28,30,0.14)",
              padding: 48,
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
              <div style={{ fontSize: 108, fontWeight: 700, lineHeight: 1, color: "#1c1c1e" }}>
                {`${formatUsd(result.annualSavings)}/yr`}
              </div>
              <div
                style={{
                  fontSize: 34,
                  fontWeight: 700,
                  background: "#ef5a3c",
                  color: "#ffffff",
                  padding: "8px 20px",
                }}
              >
                {`-${Math.round(result.savingsPct)}%`}
              </div>
            </div>
            <div style={{ fontSize: 30, color: "#5b5954", marginTop: 18 }}>
              {`${formatUsd(result.currentMonthly)}/mo → ${formatUsd(result.optimizedMonthly)}/mo at the same quality bar`}
            </div>
            <div style={{ display: "flex", gap: 20, marginTop: 26, fontSize: 20, color: "#1c1c1e" }}>
              <div>{`Switch: -${formatUsd(result.levers.downgrade)}/mo`}</div>
              <div>{`Route: -${formatUsd(result.levers.routing)}/mo`}</div>
              <div>{`Batch: -${formatUsd(result.levers.batch)}/mo`}</div>
              <div>{`Cache: -${formatUsd(result.levers.caching)}/mo`}</div>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: "#fdfcf8",
              border: "2px solid rgba(28,28,30,0.14)",
              padding: 52,
            }}
          >
            <div style={{ fontSize: 66, fontWeight: 700, lineHeight: 1.08 }}>
              Find the cheaper model that does the same job.
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 21, color: "#5b5954" }}>
          <div>Rightsize by Meterline · Public list prices</div>
          <div style={{ color: "#3ec0bb", fontWeight: 700 }}>
            {result ? `+ ${formatUsd(result.meterlineMonthly * 12)}/yr on Meterline (-20%)` : "Run your own stack free"}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
