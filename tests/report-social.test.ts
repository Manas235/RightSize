import { describe, expect, it } from "vitest";
import {
  buildPublicReportMetadata,
  publicReportImagePath,
  PUBLIC_REPORT_OG_SIZE,
} from "../src/lib/report-social";

describe("public report social metadata", () => {
  it("uses the 1200x630 report image and both card formats", () => {
    const metadata = buildPublicReportMetadata(
      "A".repeat(43),
      true,
      "https://tokenwise.example",
    );
    expect(PUBLIC_REPORT_OG_SIZE).toEqual({ width: 1200, height: 630 });
    expect(metadata.openGraph?.images).toEqual([{
      url: `https://tokenwise.example/reports/${"A".repeat(43)}/opengraph-image`,
      width: 1200,
      height: 630,
      alt: "TokenWise public report cost savings",
    }]);
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: [`https://tokenwise.example/reports/${"A".repeat(43)}/opengraph-image`],
    });
  });

  it("does not add a social image for unavailable reports", () => {
    const metadata = buildPublicReportMetadata(
      "A".repeat(43),
      false,
      "https://tokenwise.example",
    );
    expect(metadata.openGraph).toBeUndefined();
    expect(metadata.twitter).toBeUndefined();
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });

  it("does not include lead or report PII fields in social metadata", () => {
    const metadata = buildPublicReportMetadata(
      "A".repeat(43),
      true,
      "https://tokenwise.example",
    );
    const serialized = JSON.stringify(metadata);
    expect(serialized).not.toMatch(/email|company|role|monthlySpendBand/i);
  });

  it("constructs a report image path", () => {
    expect(publicReportImagePath("token/value")).toBe(
      "/reports/token%2Fvalue/opengraph-image",
    );
  });
});
