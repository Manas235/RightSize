"use client";

import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import type { AnalysisResult } from "@/types/analysis";

const ResultsCharts = lazy(async () => {
  const chartsModule = await import("./ResultsCharts");
  return { default: chartsModule.ResultsCharts };
});

export function LazyResultsCharts({ result }: { result: AnalysisResult }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || visible) return;

    if (!("IntersectionObserver" in window)) {
      queueMicrotask(() => setVisible(true));
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef}>
      {visible ? (
        <Suspense fallback={<ChartsPlaceholder />}>
          <ResultsCharts result={result} />
        </Suspense>
      ) : (
        <ChartsPlaceholder />
      )}
    </div>
  );
}

function ChartsPlaceholder() {
  return (
    <section
      className="h-[1260px] lg:h-[850px]"
      aria-label="Loading cost visualizations"
      aria-busy="true"
    >
      <div className="mb-5">
        <div className="h-3 w-32 rounded bg-[var(--rs-rule)]" />
        <div className="mt-3 h-8 w-64 max-w-full rounded bg-[var(--rs-rule)]" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rs-card h-[390px]" />
        <div className="rs-card h-[390px]" />
      </div>
      <div className="rs-card mt-5 h-[360px]" />
    </section>
  );
}
