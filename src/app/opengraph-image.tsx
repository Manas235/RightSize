import { ImageResponse } from "next/og";

export const alt = "Rightsize: find the cheaper LLM that does the same job";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#f2f1ec",
          color: "#1c1c1e",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 38, fontStyle: "italic", fontWeight: 600 }}>rightsize</div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#ef5a3c",
            }}
          >
            BY METERLINE · LLM COST OPTIMIZER
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#fdfcf8",
            border: "2px solid rgba(28,28,30,0.14)",
            padding: 52,
          }}
        >
          <div style={{ fontSize: 70, fontWeight: 700, lineHeight: 1.06 }}>
            Same quality. Priced + cut.
          </div>
          <div style={{ fontSize: 28, color: "#5b5954", marginTop: 22 }}>
            21 models across 7 providers · Model switch, routing, batch &amp; prompt caching
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#5b5954" }}>
          <div>Zero sign-up · Deterministic pricing math</div>
          <div style={{ color: "#3ec0bb", fontWeight: 700 }}>+ 20% Meterline committed capacity</div>
        </div>
      </div>
    ),
    size,
  );
}
