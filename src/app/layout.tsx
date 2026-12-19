import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.PUBLIC_APP_URL?.trim() ||
  process.env.APP_ORIGIN?.trim() ||
  "https://tokenwise-roan.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Rightsize — Smarter models. Lower AI costs.",
    template: "%s | Rightsize",
  },
  description:
    "Analyze LLM workloads and identify evidence-based model, caching, batching, routing and capacity strategies to lower AI costs.",
  applicationName: "Rightsize",
  keywords: [
    "LLM cost optimization",
    "AI cost analysis",
    "token pricing",
    "model routing",
    "prompt caching",
  ],
  authors: [{ name: "Rightsize" }],
  creator: "Rightsize",
  publisher: "Rightsize",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    title: "Rightsize — Smarter models. Lower AI costs.",
    description:
      "A transparent LLM cost analysis workspace for comparing models and optimization strategies.",
    siteName: "Rightsize",
  },
  icons: {
    icon: "/tokenwise-mark.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
