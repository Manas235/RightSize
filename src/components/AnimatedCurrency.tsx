"use client";

import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/results-utils";

type AnimatedCurrencyProps = {
  value: number;
  durationMs?: number;
  className?: string;
};

export function AnimatedCurrency({
  value,
  durationMs = 520,
  className,
}: AnimatedCurrencyProps) {
  const [display, setDisplay] = useState(value);
  const previousRef = useRef(value);

  useEffect(() => {
    const startValue = previousRef.current;
    previousRef.current = value;

    if (
      typeof window === "undefined" ||
      startValue === value ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      queueMicrotask(() => setDisplay(value));
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startValue + (value - startValue) * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  return <span className={className}>{formatCurrency(display)}</span>;
}
