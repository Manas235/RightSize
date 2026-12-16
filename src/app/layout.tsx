import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tokenwise.app"),
  title: {
    default: "TokenWise — Smarter models. Lower AI costs.",
    template: "%s | TokenWise",
  },
  description:
    "Analyze LLM workloads and identify evidence-based model, caching, batching, routing and capacity strategies to lower AI costs.",
  applicationName: "TokenWise",
  keywords: [
    "LLM cost optimization",
    "AI cost analysis",
    "token pricing",
    "model routing",
    "prompt caching",
  ],
  authors: [{ name: "TokenWise" }],
  creator: "TokenWise",
  publisher: "TokenWise",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    title: "TokenWise — Smarter models. Lower AI costs.",
    description:
      "A transparent LLM cost analysis workspace for comparing models and optimization strategies.",
    siteName: "TokenWise",
  },
  icons: {
    icon: "/tokenwise-mark.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
