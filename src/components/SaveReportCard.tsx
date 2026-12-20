"use client";

import { FormEvent, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Share2,
} from "lucide-react";
import type { OptimizationReport } from "../lib/costEngine";
import { SPEND_BANDS } from "../lib/reportSchema";
import type { ValidatedWorkloadLine } from "../lib/schema";

interface SaveReportCardProps {
  report: OptimizationReport;
  lines: ValidatedWorkloadLine[];
}

interface SaveSuccessState {
  id: string;
  url: string;
  emailStatus: "sent" | "skipped" | "failed";
  emailDetail?: string;
  isPriceDropAlert: boolean;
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

export default function SaveReportCard({ report, lines }: SaveReportCardProps) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<SaveSuccessState | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const isEfficient = report.isAlreadyEfficient;
  const heading = isEfficient
    ? "Already Efficient — Notify Me When Prices Drop"
    : "Email & Share This Report";
  const submitLabel = isEfficient ? "Track Price Drops" : "Save & Get Shareable Link";

  const fullShareUrl =
    result && typeof window !== "undefined"
      ? `${window.location.origin}${result.url}`
      : result?.url ?? "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setResult(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Please enter an email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          company: company.trim() || undefined,
          role: role.trim() || undefined,
          spendBand: spendBand || undefined,
          lines,
        }),
      });

      const data = (await response.json()) as {
        id?: string;
        url?: string;
        emailStatus?: "sent" | "skipped" | "failed";
        emailDetail?: string;
        isPriceDropAlert?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          data.error || `Could not save report (HTTP ${response.status}).`
        );
        return;
      }

      if (!data.id || !data.url || !data.emailStatus) {
        setErrorMessage("Unexpected server response while saving report.");
        return;
      }

      setResult({
        id: data.id,
        url: data.url,
        emailStatus: data.emailStatus,
        emailDetail: data.emailDetail,
        isPriceDropAlert: Boolean(data.isPriceDropAlert),
      });
    } catch {
      setErrorMessage("Network error while reaching /api/leads. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyLink() {
    if (!fullShareUrl) return;
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
      setTimeout(() => setCopyError(false), 2500);
    }
  }

  return (
    <section
      aria-labelledby="save-report-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="space-y-4">
        {report.showMeterlineCta && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-950">
            <p className="font-semibold">
              Meterline Committed Capacity Upside (+{formatUsd(report.leverTotals.committedCapacity)}/mo)
            </p>
            <p className="mt-1 leading-relaxed text-indigo-900">
              Your modeled savings exceed <strong>$1,000/mo</strong>. Meterline&apos;s flat{" "}
              <strong>20% committed-capacity discount</strong> applies strictly on top of your post-batch optimized spend. Note: Meterline is a fictional provider for this demo (no external booking link).
            </p>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <h2
            id="save-report-heading"
            className="flex items-center gap-2 text-base font-semibold text-slate-900"
          >
            {isEfficient ? (
              <Bell className="h-4 w-4 text-emerald-600" />
            ) : (
              <Share2 className="h-4 w-4 text-indigo-600" />
            )}
            {heading}
          </h2>
          <p className="text-xs text-slate-600">
            {isEfficient
              ? "Your current setup has under $50/mo in modeled savings. Save a public snapshot link and register for future price-drop notices."
              : "Generates a private-to-link shareable report with your KPIs, waterfall breakdown, and per-line plan. Your email, company, and role are never shown on the public link."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="lead-email"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Email <span className="text-rose-600">*</span>
            </label>
            <input
              id="lead-email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label
              htmlFor="lead-company"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Company <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="lead-company"
              name="company"
              type="text"
              maxLength={120}
              autoComplete="organization"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Acme AI"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label
              htmlFor="lead-role"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Role <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="lead-role"
              name="role"
              type="text"
              maxLength={120}
              autoComplete="organization-title"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Staff Engineer / CTO"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label
              htmlFor="lead-spend-band"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Monthly LLM Spend <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <select
              id="lead-spend-band"
              name="spendBand"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="">Select band...</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {band}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
            <p className="text-[11px] text-slate-500">
              Server recomputes all savings deterministically before saving. Public links omit email, company, and role.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                isEfficient
                  ? "bg-emerald-700 hover:bg-emerald-800 focus:ring-emerald-500"
                  : "bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500"
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : isEfficient ? (
                <>
                  <Bell className="h-3.5 w-3.5" />
                  {submitLabel}
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5" />
                  {submitLabel}
                </>
              )}
            </button>
          </div>
        </form>

        <div aria-live="polite" className="space-y-2">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <p>{errorMessage}</p>
            </div>
          )}

          {result && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {result.isPriceDropAlert
                        ? "Price-drop snapshot saved."
                        : "Shareable report saved."}
                    </p>
                    <p className="break-all text-emerald-900">
                      Link:{" "}
                      <a
                        href={result.url}
                        className="inline-flex items-center gap-1 font-medium text-indigo-700 underline hover:text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {result.url}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Email status:{" "}
                      <strong className="uppercase">{result.emailStatus}</strong>
                      {result.emailStatus === "sent" && " — report link sent to your inbox."}
                      {result.emailStatus === "skipped" &&
                        " — email provider not configured on this server; use the share link above."}
                      {result.emailStatus === "failed" &&
                        ` — could not deliver email (${result.emailDetail || "upstream error"}), but your report link is live.`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied Link
                    </>
                  ) : copyError ? (
                    <>
                      <Copy className="h-3.5 w-3.5 text-rose-600" />
                      Clipboard Blocked
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
