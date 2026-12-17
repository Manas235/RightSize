import type { Metadata } from "next";

export const PUBLIC_REPORT_OG_SIZE = {
  width: 1200,
  height: 630,
} as const;

export function publicReportImagePath(token: string): string {
  return `/reports/${encodeURIComponent(token)}/opengraph-image`;
}

export function buildPublicReportMetadata(
  token: string,
  available: boolean,
  appUrl: string,
): Metadata {
  const base = new URL(appUrl);
  const imageUrl = new URL(publicReportImagePath(token), base).toString();
  if (!available) {
    return {
      title: "Shared TokenWise report",
      description: "This report is unavailable.",
      robots: { index: false, follow: false, noarchive: true },
      referrer: "no-referrer",
    };
  }

  return {
    title: "Shared TokenWise report",
    description: "A read-only TokenWise cost analysis shared by its owner.",
    robots: { index: false, follow: false, noarchive: true },
    referrer: "no-referrer",
    openGraph: {
      type: "website",
      title: "TokenWise shared cost analysis",
      description: "Estimated monthly and annual LLM cost savings.",
      images: [{
        url: imageUrl,
        width: PUBLIC_REPORT_OG_SIZE.width,
        height: PUBLIC_REPORT_OG_SIZE.height,
        alt: "TokenWise public report cost savings",
      }],
    },
    twitter: {
      card: "summary_large_image",
      title: "TokenWise shared cost analysis",
      description: "Estimated monthly and annual LLM cost savings.",
      images: [imageUrl],
    },
  };
}
