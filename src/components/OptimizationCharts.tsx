"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Info,
  Table2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OptimizationReport } from "../lib/costEngine";
import type { ValidatedWorkloadLine } from "../lib/schema";

interface OptimizationChartsProps {
  report: OptimizationReport;
  lines: ValidatedWorkloadLine[];
}

interface WaterfallDatum {
  name: string;
  base: number;
  amount: number;
  runningSpend: number;
  deltaLabel: string;
  color: string;
  note: string;
}

interface LineComparisonDatum {
  name: string;
  fullLabel: string;
  current: number;
  optimized: number;
  meterline: number;
}

const emptySubscribe = () => () => {};

function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = Math.abs(safe) >= 1000 ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}
function formatDeltaUsd(saving: number): string {
  return saving > 0.004 ? `−${formatUsd(saving)}` : "$0.00";
}
function formatAxisUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  if (Math.abs(value) >= 1000) {
    return `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }
  return `$${Math.round(value)}`;
}

function shortenLabel(label: string, maxLen = 18): string {
  const clean = label.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function WaterfallTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: WaterfallDatum }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{item.name}</p>
      <p className="mt-1 tabular-nums text-slate-700">
        Step: <strong className="text-slate-900">{item.deltaLabel}</strong>
      </p>
      <p className="tabular-nums text-slate-600">
        Spend after step:{" "}
        <strong className="text-slate-900">{formatUsd(item.runningSpend)}</strong>
      </p>
      <p className="mt-1 text-[11px] text-slate-500">{item.note}</p>
    </div>
  );
}

function LineComparisonTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: LineComparisonDatum }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{item.fullLabel}</p>
      <div className="mt-1.5 space-y-0.5 tabular-nums">
        <p className="text-slate-600">
          Current: <strong className="text-slate-900">{formatUsd(item.current)}</strong>
        </p>
        <p className="text-emerald-700">
          Optimized (API levers):{" "}
          <strong>{formatUsd(item.optimized)}</strong>
        </p>
        <p className="text-indigo-700">
          With Meterline (−20%):{" "}
          <strong>{formatUsd(item.meterline)}</strong>
        </p>
      </div>
    </div>
  );
}

function buildMarkdownSummary(report: OptimizationReport): string {
  const lines = [
    "# PromptBill Cost Optimization Summary",
    "",
    `- **Current Monthly Spend:** ${formatUsd(report.currentMonthlySpend)}`,
    `- **Optimized Spend (API Levers):** ${formatUsd(report.optimizedMonthlySpend)}`,
    `- **Final Spend (With Meterline −20%):** ${formatUsd(report.meterlineMonthlySpend)}`,
    `- **Total Monthly Savings:** ${formatUsd(report.totalMonthlySavings)} (${formatUsd(report.annualSavings)}/year projected)`,
    "",
    "## Waterfall Breakdown",
    `| Step | Saving |`,
    `|---|---:|`,
    `| Model Downgrade | ${formatUsd(report.leverTotals.downgrade)} |`,
    `| Smart Routing | ${formatUsd(report.leverTotals.routing)} |`,
    `| Prompt Caching | ${formatUsd(report.leverTotals.caching)} |`,
    `| 24h Batch API | ${formatUsd(report.leverTotals.batch)} |`,
    `| Meterline (−20%) | ${formatUsd(report.leverTotals.committedCapacity)} |`,
    "",
    "## Workload Lines",
    "| Workload | Current → Recommended | Now | Optimized | Meterline | Saving/mo |",
    "|---|---|---:|---:|---:|---:|",
    ...report.lines.map(
      (line) =>
        `| ${line.label} | ${line.currentModel.name} → ${line.recommendedModel.name} | ${formatUsd(line.currentMonthlyCost)} | ${formatUsd(line.optimizedMonthlyCost)} | ${formatUsd(line.meterlineMonthlyCost)} | ${formatUsd(line.totalMonthlySavings)} |`
    ),
    "",
    "_Rates are from the local `src/lib/models.ts` snapshot; verify live provider pricing in `PRICING_SOURCES.md` before budget decisions._",
  ];
  return lines.join("\n");
}

export default function OptimizationCharts({
  report,
  lines,
}: OptimizationChartsProps) {
  const isClient = useIsClient();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const lineById = useMemo(
    () => new Map(lines.map((line) => [line.id, line])),
    [lines]
  );

  const waterfallData: WaterfallDatum[] = useMemo(() => {
    const start = Math.max(0, report.currentMonthlySpend);
    const afterDowngrade = Math.max(0, start - report.leverTotals.downgrade);
    const afterRouting = Math.max(0, afterDowngrade - report.leverTotals.routing);
    const afterCaching = Math.max(0, afterRouting - report.leverTotals.caching);
    const afterBatch = Math.max(0, report.optimizedMonthlySpend);
    const finalSpend = Math.max(0, report.meterlineMonthlySpend);

    const downgradeStep = Math.max(0, start - afterDowngrade);
    const routingStep = Math.max(0, afterDowngrade - afterRouting);
    const cachingStep = Math.max(0, afterRouting - afterCaching);
    const batchStep = Math.max(0, afterCaching - afterBatch);
    const meterlineStep = Math.max(0, afterBatch - finalSpend);

    return [
      {
        name: "Current",
        base: 0,
        amount: start,
        runningSpend: start,
        deltaLabel: formatUsd(start),
        color: "#475569",
        note: "Baseline monthly spend across your active workload lines.",
      },
      {
        name: "Downgrade",
        base: afterDowngrade,
        amount: downgradeStep,
        runningSpend: afterDowngrade,
        deltaLabel: `−${formatDeltaUsd(downgradeStep)}`,
        color: "#10b981",
        note: "Moves to the cheapest eligible model that meets your quality requirement.",
      },
      {
        name: "Routing",
        base: afterRouting,
        amount: routingStep,
        runningSpend: afterRouting,
        deltaLabel: `−${formatDeltaUsd(routingStep)}`,
        color: "#14b8a6",
        note: "Routes 40% simple traffic to the cheapest small model (skipped if already small/cheapest).",
      },
      {
        name: "Caching",
        base: afterCaching,
        amount: cachingStep,
        runningSpend: afterCaching,
        deltaLabel: `−${formatDeltaUsd(cachingStep)}`,
        color: "#0ea5e9",
        note: "Discounted read rate for repeated prefixes (only when the recommended model supports caching).",
      },
      {
        name: "Batch",
        base: afterBatch,
        amount: batchStep,
        runningSpend: afterBatch,
        deltaLabel: `−${formatDeltaUsd(batchStep)}`,
        color: "#3b82f6",
        note: "24h async batch discount applied to the batchable share of remaining spend.",
      },
      {
        name: "Optimized",
        base: 0,
        amount: afterBatch,
        runningSpend: afterBatch,
        deltaLabel: formatUsd(afterBatch),
        color: "#334155",
        note: "Monthly spend after standard API levers (before Meterline).",
      },
      {
        name: "Meterline",
        base: finalSpend,
        amount: meterlineStep,
        runningSpend: finalSpend,
        deltaLabel: `−${formatDeltaUsd(meterlineStep)}`,
        color: "#6366f1",
        note: "Flat 20% committed-capacity discount on post-batch spend.",
      },
      {
        name: "Final Bill",
        base: 0,
        amount: finalSpend,
        runningSpend: finalSpend,
        deltaLabel: formatUsd(finalSpend),
        color: "#4f46e5",
        note: "Projected monthly bill after all 5 sequential waterfall steps.",
      },
    ];
  }, [report]);

  const comparisonData: LineComparisonDatum[] = useMemo(
    () =>
      report.lines.map((item, idx) => ({
        name: shortenLabel(`${idx + 1}. ${item.label}`),
        fullLabel: item.label,
        current: item.currentMonthlyCost,
        optimized: item.optimizedMonthlyCost,
        meterline: item.meterlineMonthlyCost,
      })),
    [report.lines]
  );

  const cachingNullLines = useMemo(() => {
    return report.lines.filter((item) => {
      const inputLine = lineById.get(item.lineId);
      return (
        (inputLine?.repeatedPrefixShare ?? 0) > 0 &&
        item.recommendedModel.cacheReadPer1M === null
      );
    });
  }, [report.lines, lineById]);

  async function handleCopySummary() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(buildMarkdownSummary(report));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
      setTimeout(() => setCopyError(false), 2500);
    }
  }

  return (
    <section id="analytics" className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            Visual Breakdown &amp; Model Comparison Matrix
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Each lever applies sequentially to the remaining spend so savings are never double-counted.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              Copied Markdown Summary
            </>
          ) : copyError ? (
            <>
              <Copy className="h-3.5 w-3.5 text-rose-600" />
              Clipboard Blocked
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Markdown Summary
            </>
          )}
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Waterfall Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Cost Savings Waterfall (Monthly)
            </h3>
            <p className="text-[11px] text-slate-500">
              Hover any bar to inspect exact step savings and remaining spend.
            </p>
          </div>

          <div className="h-72 w-full">
            {isClient ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={waterfallData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={{ stroke: "#cbd5e1" }}
                    tickLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={46}
                  />
                  <YAxis
                    tickFormatter={formatAxisUsd}
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    content={<WaterfallTooltip />}
                    cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                  />
                  <Bar
                    dataKey="base"
                    stackId="waterfall"
                    fill="transparent"
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="amount"
                    stackId="waterfall"
                    radius={[4, 4, 4, 4]}
                    isAnimationActive={false}
                  >
                    {waterfallData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg bg-slate-50 text-xs text-slate-400">
                Loading chart...
              </div>
            )}
          </div>

          <div className="mt-3 overflow-x-auto border-t border-slate-100 pt-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[11px] text-slate-500">
                  <th className="pb-1.5 font-medium">Step</th>
                  <th className="pb-1.5 text-right font-medium">Delta</th>
                  <th className="pb-1.5 text-right font-medium">Spend After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {waterfallData.map((row) => (
                  <tr key={row.name}>
                    <td className="py-1 text-slate-700">
                      <span
                        className="mr-2 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.name}
                    </td>
                    <td className="py-1 text-right font-medium text-slate-900">
                      {row.deltaLabel}
                    </td>
                    <td className="py-1 text-right text-slate-600">
                      {formatUsd(row.runningSpend)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Spend Comparison Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Monthly Spend by Workload Line
            </h3>
            <p className="text-[11px] text-slate-500">
              Side-by-side comparison of current baseline vs optimized spend.
            </p>
          </div>

          <div className="h-72 w-full">
            {isClient ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparisonData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={{ stroke: "#cbd5e1" }}
                    tickLine={false}
                    interval={0}
                    height={36}
                  />
                  <YAxis
                    tickFormatter={formatAxisUsd}
                    tick={{ fontSize: 11, fill: "#475569" }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    content={<LineComparisonTooltip />}
                    cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar
                    dataKey="current"
                    name="Current"
                    fill="#64748b"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="optimized"
                    name="Optimized (API)"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="meterline"
                    name="Meterline (−20%)"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg bg-slate-50 text-xs text-slate-400">
                Loading chart...
              </div>
            )}
          </div>

          {cachingNullLines.length > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <div className="space-y-1">
                <p className="font-semibold">Why is Caching $0.00 here?</p>
                <p className="text-[11px] leading-relaxed">
                  {cachingNullLines
                    .map((item) => `"${item.label}" → ${item.recommendedModel.name}`)
                    .join(", ")}{" "}
                  has a non-zero shared prefix, but the recommended model currently lists{" "}
                  <code>cacheReadPer1M: null</code> in <code>models.ts</code> (no prompt caching rate configured). Because model downgrade picks the lowest base-cost eligible model first, caching savings stay $0.00 on those lines.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top 3 Model Options Matrix */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Table2 className="h-4 w-4 text-slate-600" />
            Top 3 Eligible Models per Workload
          </h3>
          <p className="text-[11px] text-slate-500">
            Base monthly token cost shown below (before routing, caching, batch, and Meterline discounts) so model rates compare apples to apples.
          </p>
        </div>

        <div className="space-y-4">
          {report.lines.map((lineResult, idx) => (
            <div
              key={lineResult.lineId}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
                <span className="font-semibold text-slate-900">
                  {idx + 1}. {lineResult.label}
                </span>
                <span className="text-slate-500">
                  Baseline:{" "}
                  <strong className="text-slate-800">
                    {lineResult.currentModel.name}
                  </strong>{" "}
                  ({formatUsd(lineResult.currentMonthlyCost)}/mo)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-500">
                      <th className="px-4 py-2">Model</th>
                      <th className="px-4 py-2 text-right">Base Cost / mo</th>
                      <th className="px-4 py-2">Quality Tier</th>
                      <th className="px-4 py-2">Cache Read</th>
                      <th className="px-4 py-2">Batch API</th>
                      <th className="px-4 py-2">Trade-off Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lineResult.topOptions.map((option) => {
                      const isRecommended =
                        option.model.id === lineResult.recommendedModel.id;
                      return (
                        <tr
                          key={option.model.id}
                          className={isRecommended ? "bg-indigo-50/40" : "bg-white"}
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 font-medium text-slate-900">
                                  {option.model.name}
                                  {isRecommended && (
                                    <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                                      Recommended
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <span>{option.model.providerName}</span>
                                  <span>·</span>
                                  <a
                                    href={option.model.pricingUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline"
                                  >
                                    Pricing
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                            {formatUsd(option.monthlyCost)}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {option.qualityTierLabel}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600">
                            {option.model.cacheReadPer1M !== null
                              ? `$${option.model.cacheReadPer1M}/1M`
                              : "None"}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600">
                            {option.model.batchDiscount > 0
                              ? `${Math.round(option.model.batchDiscount * 100)}% off`
                              : "None"}
                          </td>
                          <td className="px-4 py-2.5 text-[11px] text-slate-600">
                            {option.tradeOff}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}