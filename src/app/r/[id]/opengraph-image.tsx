import { ImageResponse } from "next/og";
import { getPublicReportById, isSupabaseConfigured } from "../../../lib/supabaseRest";

export const alt = "PromptBill LLM Cost Optimization Report";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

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

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  let report = null;
  try {
    const { id } = await params;
    if (isSupabaseConfigured()) {
      report = await getPublicReportById(id);
    }
  } catch {
    report = null;
  }

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px",
            background: "linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #312e81 100%)",
            color: "#ffffff",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "#4f46e5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 700,
              }}
            >
              P
            </div>
            <div style={{ display: "flex", fontSize: "34px", fontWeight: 700 }}>
              PromptBill
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", fontSize: "58px", fontWeight: 700, lineHeight: 1.1 }}>
              Deterministic LLM API Cost Optimizer
            </div>
            <div style={{ display: "flex", fontSize: "28px", color: "#cbd5e1" }}>
              Downgrade · Smart Routing · Caching · 24h Batch · Meterline −20%
            </div>
          </div>

          <div style={{ display: "flex", fontSize: "22px", color: "#94a3b8" }}>
            18 models across 6 providers · Sequential waterfall math
          </div>
        </div>
      ),
      { ...size }
    );
  }

  const summary = report.summary_json;
  const savingsPct =
    summary.currentMonthlySpend > 0
      ? Math.max(
          0,
          Math.min(100, (summary.totalMonthlySavings / summary.currentMonthlySpend) * 100)
        )
      : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 64px",
          background: "linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #312e81 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                background: "#4f46e5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 700,
              }}
            >
              P
            </div>
            <div style={{ display: "flex", fontSize: "30px", fontWeight: 700 }}>
              PromptBill Report
            </div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "20px",
              color: "#c7d2fe",
              background: "rgba(99, 102, 241, 0.25)",
              border: "1px solid rgba(165, 180, 252, 0.4)",
              borderRadius: "999px",
              padding: "8px 18px",
            }}
          >
            {report.is_price_drop_alert
              ? "Already Efficient"
              : `${summary.lines.length} Workload Line${summary.lines.length === 1 ? "" : "s"}`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", fontSize: "24px", color: "#94a3b8" }}>
            {report.is_price_drop_alert
              ? "Baseline Monthly Spend (Already Lean)"
              : "Projected Savings (Incl. Meterline −20%)"}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: "24px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "88px",
                fontWeight: 800,
                color: report.is_price_drop_alert ? "#e2e8f0" : "#34d399",
                lineHeight: 1,
              }}
            >
              {report.is_price_drop_alert
                ? formatUsd(summary.currentMonthlySpend)
                : formatUsd(summary.totalMonthlySavings)}
            </div>
            <div style={{ display: "flex", fontSize: "34px", color: "#cbd5e1", fontWeight: 600 }}>
              {report.is_price_drop_alert ? "/mo" : `/mo (${savingsPct.toFixed(1)}%)`}
            </div>
          </div>
          {!report.is_price_drop_alert && (
            <div style={{ display: "flex", fontSize: "28px", color: "#a7f3d0" }}>
              {formatUsd(summary.annualSavings)} / year projected
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: "24px",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "20px", fontSize: "26px" }}>
            <div style={{ display: "flex", color: "#cbd5e1" }}>
              Current: {formatUsd(summary.currentMonthlySpend)}/mo
            </div>
            <div style={{ display: "flex", color: "#818cf8" }}>→</div>
            <div style={{ display: "flex", color: "#ffffff", fontWeight: 700 }}>
              Optimized: {formatUsd(summary.optimizedMonthlySpend)}/mo
            </div>
          </div>
          <div style={{ display: "flex", fontSize: "19px", color: "#94a3b8" }}>
            Email &amp; company stripped
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
