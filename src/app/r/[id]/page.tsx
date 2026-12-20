import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ArrowLeft, Bell, Layers, ShieldCheck } from "lucide-react";
import { getPublicReportById, isSupabaseConfigured } from "../../../lib/supabaseRest";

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

function formatCreatedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().slice(0, 10);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  await connection();
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return {
      title: "PromptBill Report",
      description: "Shareable deterministic LLM API cost optimization report.",
      openGraph: {
        title: "PromptBill Report",
        description: "Shareable deterministic LLM API cost optimization report.",
        type: "article",
      },
      twitter: {
        card: "summary_large_image",
        title: "PromptBill Report",
        description: "Shareable deterministic LLM API cost optimization report.",
      },
    };
  }

  let report = null;
  try {
    report = await getPublicReportById(id);
  } catch {
    report = null;
  }

  if (!report) {
    return {
      title: "Report Not Found | PromptBill",
      description: "This PromptBill report could not be found.",
    };
  }

  const summary = report.summary_json;
  const title = report.is_price_drop_alert
    ? `Already Efficient (${formatUsd(summary.currentMonthlySpend)}/mo) | PromptBill`
    : `Save ${formatUsd(summary.totalMonthlySavings)}/mo (${formatUsd(summary.annualSavings)}/yr) | PromptBill`;
  const description = `Modeled LLM spend drops from ${formatUsd(summary.currentMonthlySpend)}/mo to ${formatUsd(summary.optimizedMonthlySpend)}/mo via API levers (${formatUsd(summary.meterlineMonthlySpend)}/mo with Meterline −20%).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function ReportContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
        <h2 className="text-base font-semibold">Database Not Configured</h2>
        <p className="mt-2 text-xs leading-relaxed text-amber-900">
          This deployment does not have <code>SUPABASE_URL</code> and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> configured yet, so saved reports cannot be loaded.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Run your own estimate
        </Link>
      </div>
    );
  }

  const report = await getPublicReportById(id);
  if (!report) {
    notFound();
  }

  const summary = report.summary_json;
  const savingsPct =
    summary.currentMonthlySpend > 0
      ? Math.max(
          0,
          Math.min(100, (summary.totalMonthlySavings / summary.currentMonthlySpend) * 100)
        )
      : 0;

  const afterDowngrade = Math.max(0, summary.currentMonthlySpend - summary.leverTotals.downgrade);
  const afterRouting = Math.max(0, afterDowngrade - summary.leverTotals.routing);
  const afterCaching = Math.max(0, afterRouting - summary.leverTotals.caching);

  const waterfallRows = [
    {
      step: "Current Baseline",
      delta: formatUsd(summary.currentMonthlySpend),
      after: formatUsd(summary.currentMonthlySpend),
    },
    {
      step: "1. Model Downgrade",
      delta: formatDeltaUsd(summary.leverTotals.downgrade),
      after: formatUsd(afterDowngrade),
    },
    {
      step: "2. Smart Routing (40%)",
      delta: formatDeltaUsd(summary.leverTotals.routing),
      after: formatUsd(afterRouting),
    },
    {
      step: "3. Prompt Caching",
      delta: formatDeltaUsd(summary.leverTotals.caching),
      after: formatUsd(afterCaching),
    },
    {
      step: "4. 24h Batch API",
      delta: formatDeltaUsd(summary.leverTotals.batch),
      after: formatUsd(summary.optimizedMonthlySpend),
    },
    {
      step: "5. Meterline (−20%)",
      delta: formatDeltaUsd(summary.leverTotals.committedCapacity),
      after: formatUsd(summary.meterlineMonthlySpend),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Shared Optimization Report
            </h2>
            {report.is_price_drop_alert && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                <Bell className="h-3 w-3" />
                Already Efficient · Price-Drop Watch
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Report ID: <code className="text-slate-700">{report.id}</code> · Saved{" "}
            {formatCreatedDate(report.created_at)} · {summary.lines.length} workload line(s)
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
        >
          Run your own estimate
        </Link>
      </div>

      {/* Headline KPIs */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Current Monthly Spend</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {formatUsd(summary.currentMonthlySpend)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Optimized Spend (API Levers)</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {formatUsd(summary.optimizedMonthlySpend)}
          </p>
          <p className="mt-1 text-xs text-indigo-700">
            {formatUsd(summary.meterlineMonthlySpend)}/mo with Meterline (−20%)
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
          <p className="text-xs font-medium text-emerald-800">Projected Annual Savings</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-emerald-950">
            {formatUsd(summary.annualSavings)}
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            {formatUsd(summary.totalMonthlySavings)}/mo ({savingsPct.toFixed(1)}%)
          </p>
        </div>
      </section>

      {/* Waterfall Breakdown Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Sequential Waterfall Breakdown (Monthly)
          </h3>
          <p className="text-[11px] text-slate-500">
            Each lever runs on the remaining spend after the previous step so discounts are never double-counted.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                <th className="px-4 py-2 font-medium">Step</th>
                <th className="px-4 py-2 text-right font-medium">Delta</th>
                <th className="px-4 py-2 text-right font-medium">Spend After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {waterfallRows.map((row) => (
                <tr key={row.step}>
                  <td className="px-4 py-2.5 font-medium text-slate-800">{row.step}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                    {row.delta}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{row.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-Line Breakdown */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">Workload Line Breakdown</h3>
        <div className="space-y-3">
          {summary.lines.map((line, index) => (
            <article
              key={line.lineId}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {index + 1}. {line.label}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    <span className="font-medium">{line.currentModel.name}</span> →{" "}
                    <span className="font-semibold text-indigo-700">
                      {line.recommendedModel.name}
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-800">
                  Save {formatUsd(line.totalMonthlySavings)}/mo
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-600">{line.reason}</p>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-2.5 text-xs tabular-nums text-slate-600">
                <span>
                  Current: <strong className="text-slate-900">{formatUsd(line.currentMonthlyCost)}</strong>
                </span>
                <span>
                  Optimized: <strong className="text-slate-900">{formatUsd(line.optimizedMonthlyCost)}</strong>
                </span>
                <span className="text-indigo-700">
                  Meterline (−20%): <strong>{formatUsd(line.meterlineMonthlyCost)}</strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Privacy Notice */}
      <footer className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>
          Email and company details are stripped from public reports. All numbers were computed server-side from the PromptBill pricing catalog snapshot; verify live provider rates before production migrations.
        </p>
      </footer>
    </div>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight text-slate-900">
                PromptBill
              </h1>
              <p className="text-[11px] text-slate-500">
                Deterministic LLM cost waterfall
              </p>
            </div>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Estimator
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <Suspense
          fallback={
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
              Loading shared report...
            </div>
          }
        >
          <ReportContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
