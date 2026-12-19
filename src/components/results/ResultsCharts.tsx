"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalysisResult, CostBreakdown } from "@/types/analysis";
import {
  formatCurrency,
  getContributionPercentage,
} from "@/lib/results-utils";
import { useStudioTheme } from "@/components/ThemeProvider";

const strategyLabels: Record<CostBreakdown["strategy"], string> = {
  "model-replacement": "Model replacement",
  "intelligent-routing": "Intelligent routing",
  "prompt-caching": "Prompt caching",
  "batch-processing": "Batch processing",
  "committed-capacity": "Meterline",
};

function formatAxisCurrency(value: number): string {
  return formatCurrency(value);
}

function formatShortName(value: string | number): string {
  const name = String(value);
  return name.length > 22 ? `${name.slice(0, 19)}…` : name;
}

export function ResultsCharts({ result }: { result: AnalysisResult }) {
  const { dark } = useStudioTheme();

  const axisColor = dark ? "#aaa7a0" : "#5b5954";
  const gridColor = dark ? "rgba(241, 239, 233, 0.14)" : "rgba(28, 28, 30, 0.14)";
  const currentColor = dark ? "#71717a" : "#4b5563";
  const optimizedColor = "#ef5a3c";
  const savingsColor = "#3ec0bb";
  const costIncreaseColor = "#d97706";
  const tooltipStyle = {
    backgroundColor: dark ? "#1a1b1f" : "#ffffff",
    border: `1.5px solid ${dark ? "rgba(241,239,233,0.18)" : "rgba(28,28,30,0.16)"}`,
    borderRadius: 6,
    color: dark ? "#f1efe9" : "#1c1c1e",
  };
  const labelStyle = { color: dark ? "#aaa7a0" : "#5b5954", fontWeight: 600 };

  const comparisonRows = useMemo(
    () => [
      { label: "Current monthly cost", amount: result.currentMonthlyCost },
      { label: "Optimized monthly cost", amount: result.optimizedMonthlyCost },
    ],
    [result.currentMonthlyCost, result.optimizedMonthlyCost],
  );
  const strategyRows = useMemo(
    () =>
      result.strategyBreakdown.map((item) => ({
        label: strategyLabels[item.strategy],
        amount: item.monthlySavings,
        contributionPercentage: getContributionPercentage(
          item.monthlySavings,
          result.monthlySavings,
        ),
      })),
    [result.strategyBreakdown, result.monthlySavings],
  );
  const workloadRows = useMemo(
    () =>
      result.workloadBreakdown.map((item) => ({
        label: item.workloadName,
        current: item.currentMonthlyCost,
        optimized: item.optimizedMonthlyCost,
      })),
    [result.workloadBreakdown],
  );

  return (
    <section aria-labelledby="visual-analysis-heading">
      <div className="mb-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--rs-accent)]">
          Cost visualization
        </p>
        <h2
          id="visual-analysis-heading"
          className="rs-serif mt-2 text-2xl font-normal text-[var(--rs-text)] sm:text-3xl"
        >
          Compare the estimated spend
        </h2>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <figure className="rs-card min-w-0 p-5 sm:p-6">
          <figcaption className="mb-3">
            <h3 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
              Monthly cost comparison
            </h3>
            <p className="mt-1 text-sm leading-6 text-[var(--rs-muted)]">
              Current and selected-plan costs calculated by the engine.
            </p>
          </figcaption>
          <div
            role="img"
            aria-label="Bar chart comparing current and optimized monthly costs"
            className="h-[270px] w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonRows}
                margin={{ top: 12, right: 12, bottom: 8, left: 12 }}
                accessibilityLayer
              >
                <CartesianGrid stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: gridColor }}
                  interval={0}
                />
                <YAxis
                  tickFormatter={formatAxisCurrency}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={82}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={tooltipStyle}
                  labelStyle={labelStyle}
                />
                <Legend wrapperStyle={{ color: axisColor, fontSize: 12 }} />
                <Bar
                  dataKey="amount"
                  name="Monthly cost"
                  fill={optimizedColor}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                >
                  {comparisonRows.map((row) => (
                    <Cell
                      key={row.label}
                      fill={row.label.startsWith("Current") ? currentColor : optimizedColor}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ChartDataTable
            caption="Monthly cost comparison data"
            columns={["Cost type", "Monthly amount"]}
            rows={comparisonRows.map((row) => ({
              label: row.label,
              values: [formatCurrency(row.amount)],
            }))}
          />
        </figure>

        <figure className="rs-card min-w-0 p-5 sm:p-6">
          <figcaption className="mb-3">
            <h3 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
              Strategy contributions
            </h3>
            <p className="mt-1 text-sm leading-6 text-[var(--rs-muted)]">
              Signed incremental contributions; a negative value means that strategy increased cost.
            </p>
          </figcaption>
          <div
            role="img"
            aria-label="Bar chart of signed monthly savings contributions by strategy"
            className="h-[270px] w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={strategyRows}
                layout="vertical"
                margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
                accessibilityLayer
              >
                <CartesianGrid stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={formatAxisCurrency}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: gridColor }}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={142}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatShortName}
                />
                <ReferenceLine x={0} stroke={axisColor} strokeDasharray="3 3" />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={tooltipStyle}
                  labelStyle={labelStyle}
                />
                <Bar
                  dataKey="amount"
                  name="Monthly contribution"
                  radius={[0, 3, 3, 0]}
                  isAnimationActive={false}
                >
                  {strategyRows.map((row) => (
                    <Cell
                      key={row.label}
                      fill={row.amount < 0 ? costIncreaseColor : savingsColor}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ChartDataTable
            caption="Signed strategy contribution data"
            columns={["Strategy", "Monthly contribution", "Percentage of total savings"]}
            rows={strategyRows.map((row) => ({
              label: row.label,
              values: [
                formatCurrency(row.amount),
                row.contributionPercentage === null
                  ? "Not available because total savings are zero"
                  : `${row.contributionPercentage}%`,
              ],
            }))}
          />
        </figure>
      </div>

      <figure className="rs-card mt-5 min-w-0 p-5 sm:p-6">
        <figcaption className="mb-3">
          <h3 className="rs-serif text-xl font-normal text-[var(--rs-text)]">
            Costs by workload
          </h3>
          <p className="mt-1 text-sm leading-6 text-[var(--rs-muted)]">
            Each row compares the current model against the selected overall plan.
          </p>
        </figcaption>
        <div
          role="img"
          aria-label="Grouped bar chart comparing current and optimized costs for each workload"
          className="w-full"
          style={{ height: Math.max(260, workloadRows.length * 52 + 72) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={workloadRows}
              layout="vertical"
              margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
              barGap={4}
              accessibilityLayer
            >
              <CartesianGrid stroke={gridColor} horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={formatAxisCurrency}
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: gridColor }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={150}
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={formatShortName}
              />
              <Tooltip
                formatter={(value) => formatCurrency(Number(value ?? 0))}
                contentStyle={tooltipStyle}
                labelStyle={labelStyle}
              />
              <Legend wrapperStyle={{ color: axisColor, fontSize: 12 }} />
              <Bar
                dataKey="current"
                name="Current"
                fill={currentColor}
                radius={[0, 3, 3, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="optimized"
                name="Optimized"
                fill={optimizedColor}
                radius={[0, 3, 3, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartDataTable
          caption="Per-workload current and optimized cost data"
          columns={["Workload", "Current monthly cost", "Optimized monthly cost"]}
          rows={workloadRows.map((row, index) => ({
            key: `${row.label}-${index}`,
            label: row.label,
            values: [formatCurrency(row.current), formatCurrency(row.optimized)],
          }))}
        />
      </figure>
    </section>
  );
}

function ChartDataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: Array<{ key?: string; label: string; values: string[] }>;
}) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-[var(--rs-ink-blue)] underline underline-offset-4 hover:text-[var(--rs-accent)]">
        View chart data table
      </summary>
      <div className="mt-3 max-w-full overflow-x-auto">
        <table className="w-full min-w-[400px] border-collapse text-left text-xs">
          <caption className="caption-top pb-2 text-left font-medium text-[var(--rs-text)]">
            {caption}
          </caption>
          <thead>
            <tr className="border-b border-[var(--rs-rule)] text-[var(--rs-muted)]">
              {columns.map((column) => (
                <th key={column} scope="col" className="px-3 py-2 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.key ?? row.label}
                className="border-b border-[var(--rs-rule)]/70 text-[var(--rs-text)]"
              >
                <th scope="row" className="px-3 py-2 font-medium">
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <td key={`${index}-${value}`} className="px-3 py-2 font-mono">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
