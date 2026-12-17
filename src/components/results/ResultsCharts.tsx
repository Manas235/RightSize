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

const axisColor = "#94A3B8";
const gridColor = "#263247";
const currentColor = "#64748B";
const optimizedColor = "#818CF8";
const savingsColor = "#10B981";
const costIncreaseColor = "#F59E0B";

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
  const comparisonRows = useMemo(() => [
    { label: "Current monthly cost", amount: result.currentMonthlyCost },
    { label: "Optimized monthly cost", amount: result.optimizedMonthlyCost },
  ], [result.currentMonthlyCost, result.optimizedMonthlyCost]);
  const strategyRows = useMemo(() => result.strategyBreakdown.map((item) => ({
    label: strategyLabels[item.strategy],
    amount: item.monthlySavings,
    contributionPercentage: getContributionPercentage(
      item.monthlySavings,
      result.monthlySavings,
    ),
  })), [result.strategyBreakdown, result.monthlySavings]);
  const workloadRows = useMemo(() => result.workloadBreakdown.map((item) => ({
    label: item.workloadName,
    current: item.currentMonthlyCost,
    optimized: item.optimizedMonthlyCost,
  })), [result.workloadBreakdown]);

  return (
    <section aria-labelledby="visual-analysis-heading">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#818CF8]">
          Cost visualization
        </p>
        <h2
          id="visual-analysis-heading"
          className="mt-2 text-2xl font-semibold text-[#F8FAFC]"
        >
          Compare the estimated spend
        </h2>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <figure className="surface min-w-0 rounded-2xl p-5 sm:p-6">
          <figcaption className="mb-3">
            <h3 className="font-semibold text-[#F8FAFC]">Monthly cost comparison</h3>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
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
                  contentStyle={{
                    backgroundColor: "#111827",
                    border: `1px solid ${gridColor}`,
                    borderRadius: 10,
                    color: "#F8FAFC",
                  }}
                  labelStyle={{ color: "#CBD5E1" }}
                />
                <Legend wrapperStyle={{ color: "#CBD5E1", fontSize: 12 }} />
                <Bar
                  dataKey="amount"
                  name="Monthly cost"
                  radius={[5, 5, 0, 0]}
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

        <figure className="surface min-w-0 rounded-2xl p-5 sm:p-6">
          <figcaption className="mb-3">
            <h3 className="font-semibold text-[#F8FAFC]">Strategy contributions</h3>
            <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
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
                <ReferenceLine x={0} stroke="#CBD5E1" strokeDasharray="3 3" />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: "#111827",
                    border: `1px solid ${gridColor}`,
                    borderRadius: 10,
                    color: "#F8FAFC",
                  }}
                  labelStyle={{ color: "#CBD5E1" }}
                />
                <Bar
                  dataKey="amount"
                  name="Monthly contribution"
                  radius={[0, 4, 4, 0]}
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

      <figure className="surface mt-5 min-w-0 rounded-2xl p-5 sm:p-6">
        <figcaption className="mb-3">
          <h3 className="font-semibold text-[#F8FAFC]">Costs by workload</h3>
          <p className="mt-1 text-sm leading-6 text-[#94A3B8]">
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
                contentStyle={{
                  backgroundColor: "#111827",
                  border: `1px solid ${gridColor}`,
                  borderRadius: 10,
                  color: "#F8FAFC",
                }}
                labelStyle={{ color: "#CBD5E1" }}
              />
              <Legend wrapperStyle={{ color: "#CBD5E1", fontSize: 12 }} />
              <Bar
                dataKey="current"
                name="Current"
                fill={currentColor}
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="optimized"
                name="Optimized"
                fill={optimizedColor}
                radius={[0, 4, 4, 0]}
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
      <summary className="cursor-pointer text-xs font-medium text-[#A5B4FC] underline decoration-[#6366F1]/50 underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#818CF8]">
        View chart data table
      </summary>
      <div className="mt-3 max-w-full overflow-x-auto">
        <table className="w-full min-w-[400px] border-collapse text-left text-xs">
          <caption className="caption-top pb-2 text-left font-medium text-[#CBD5E1]">
            {caption}
          </caption>
          <thead>
            <tr className="border-b border-[#263247] text-[#94A3B8]">
              {columns.map((column) => (
                <th key={column} scope="col" className="px-3 py-2 font-medium">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key ?? row.label} className="border-b border-[#263247]/70 text-[#CBD5E1]">
                <th scope="row" className="px-3 py-2 font-medium">{row.label}</th>
                {row.values.map((value, index) => (
                  <td key={`${index}-${value}`} className="px-3 py-2">{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
