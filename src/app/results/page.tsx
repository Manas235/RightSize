import type { Metadata } from "next";
import { ResultsDashboard } from "@/components/results/ResultsDashboard";

export const metadata: Metadata = {
  title: "Analysis results",
  description: "Review deterministic LLM cost estimates, optimization strategies and eligible model alternatives.",
};

export default function ResultsPage() {
  return <ResultsDashboard />;
}
