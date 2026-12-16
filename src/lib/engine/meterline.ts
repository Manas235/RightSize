export function calculateMeterlineAlternative(
  baselineListPriceCost: number,
  discountPercent: number,
): { cost: number; savings: number } {
  const cost = baselineListPriceCost * (1 - discountPercent / 100);
  return {
    cost,
    savings: baselineListPriceCost - cost,
  };
}
